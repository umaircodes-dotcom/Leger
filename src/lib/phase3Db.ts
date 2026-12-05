import { getDb, runInTransaction } from './db';
import { getLocalDateString } from './dates';
import type {
  Account,
  Client,
  ClientLedgerEntry,
  Product,
  Sale,
  SaleItem,
  SaleStatus,
  Settings,
  Transaction,
} from '../types/models';

// ============================================================================
// INTEGER MATH HELPERS FOR QUANTITIES & BASIS POINTS (NO FLOATS)
// ============================================================================

/**
 * Parses a decimal quantity string (e.g. "1.5") into integer milli-units (1500).
 */
export function parseQuantityToMilli(raw: string): number {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return 0;
  const match = cleaned.match(/^(\d*)(?:\.(\d*))?$/);
  if (!match) return 0;
  const whole = match[1] || '0';
  const frac = (match[2] || '').slice(0, 3).padEnd(3, '0');
  const parsed = Number.parseInt(`${whole}${frac}`, 10);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

export function formatMilliQuantity(milli: number): string {
  const whole = Math.floor(milli / 1000);
  const frac = milli % 1000;
  if (frac === 0) return String(whole);
  return `${whole}.${String(frac).padStart(3, '0').replace(/0+$/, '')}`;
}

/**
 * Computes line amounts using pure integer arithmetic.
 * unit_price_minor * quantity_milli / 1000, rounded half-up.
 */
export function computeSaleLineAmounts(input: {
  quantity_milli: number;
  unit_cost_minor: number;
  unit_price_minor: number;
  discount_minor: number;
  tax_rate_bps: number;
}) {
  const qty = Math.max(0, Math.trunc(input.quantity_milli));
  const unitPrice = Math.max(0, Math.trunc(input.unit_price_minor));
  const unitCost = Math.max(0, Math.trunc(input.unit_cost_minor));
  const discount = Math.max(0, Math.trunc(input.discount_minor));
  const taxBps = Math.max(0, Math.trunc(input.tax_rate_bps));

  const grossLine = Math.round((unitPrice * qty) / 1000);
  const netBeforeTax = Math.max(0, grossLine - discount);
  const taxMinor = Math.round((netBeforeTax * taxBps) / 10000);
  const lineTotalMinor = netBeforeTax + taxMinor;
  const lineCostMinor = Math.round((unitCost * qty) / 1000);

  return {
    grossLine,
    netBeforeTax,
    taxMinor,
    lineTotalMinor,
    lineCostMinor,
  };
}

// ============================================================================
// CLIENTS (CRM)
// ============================================================================

export async function listClients(search = ''): Promise<Client[]> {
  const db = await getDb();
  const trimmed = search.trim();
  if (trimmed) {
    const p = `%${trimmed}%`;
    return db.select<Client[]>(
      `SELECT * FROM clients
       WHERE deleted_at IS NULL AND (name LIKE $1 OR company_name LIKE $1 OR phone LIKE $1 OR email LIKE $1)
       ORDER BY name ASC;`,
      [p]
    );
  }
  return db.select<Client[]>(
    'SELECT * FROM clients WHERE deleted_at IS NULL ORDER BY name ASC;'
  );
}

export async function createClient(input: {
  name: string;
  company_name?: string;
  phone?: string;
  email?: string;
  address?: string;
  tax_id?: string;
  opening_balance_minor: number;
  notes?: string;
}): Promise<number> {
  const db = await getDb();
  const opening = Math.trunc(input.opening_balance_minor);
  const res = await db.execute(
    `INSERT INTO clients (
       name, company_name, phone, email, address, tax_id,
       opening_balance_minor, current_balance_minor, notes
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8);`,
    [
      input.name.trim(),
      (input.company_name ?? '').trim(),
      (input.phone ?? '').trim(),
      (input.email ?? '').trim(),
      (input.address ?? '').trim(),
      (input.tax_id ?? '').trim(),
      opening,
      (input.notes ?? '').trim(),
    ]
  );
  return Number(res.lastInsertId);
}

export async function updateClient(
  id: number,
  input: {
    name: string;
    company_name?: string;
    phone?: string;
    email?: string;
    address?: string;
    tax_id?: string;
    notes?: string;
  }
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE clients
     SET name = $1, company_name = $2, phone = $3, email = $4,
         address = $5, tax_id = $6, notes = $7,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = $8 AND deleted_at IS NULL;`,
    [
      input.name.trim(),
      (input.company_name ?? '').trim(),
      (input.phone ?? '').trim(),
      (input.email ?? '').trim(),
      (input.address ?? '').trim(),
      (input.tax_id ?? '').trim(),
      (input.notes ?? '').trim(),
      id,
    ]
  );
}

export async function softDeleteClient(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE clients SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1;`,
    [id]
  );
}

export async function getClientLedger(clientId: number): Promise<{
  client: Client;
  entries: ClientLedgerEntry[];
}> {
  const db = await getDb();
  const [client] = await db.select<Client[]>('SELECT * FROM clients WHERE id = $1;', [clientId]);
  if (!client) throw new Error('Client not found.');

  const [sales, payments, creditNotes] = await Promise.all([
    db.select<Sale[]>(
      `SELECT * FROM sales WHERE client_id = $1 AND is_void = 0 AND status <> 'draft' ORDER BY sale_date ASC, id ASC;`,
      [clientId]
    ),
    db.select<Transaction[]>(
      `SELECT t.*, a.name AS account_name
       FROM transactions t
       LEFT JOIN accounts a ON a.id = t.account_id
       WHERE t.client_id = $1 AND t.is_void = 0 AND t.txn_type = 'sale_payment'
       ORDER BY t.transaction_date ASC, t.id ASC;`,
      [clientId]
    ),
    db.select<{ id: number; credit_note_number: string; return_date: string; total_minor: number; reason: string }[]>(
      `SELECT id, credit_note_number, return_date, total_minor, reason
       FROM credit_notes WHERE client_id = $1 AND is_void = 0 ORDER BY return_date ASC, id ASC;`,
      [clientId]
    ),
  ]);

  type RawItem = {
    id: string;
    date: string;
    sortOrder: number;
    type: ClientLedgerEntry['type'];
    reference: string;
    description: string;
    debit_minor: number;
    credit_minor: number;
  };

  const raw: RawItem[] = [];

  if (client.opening_balance_minor !== 0) {
    raw.push({
      id: `open-${client.id}`,
      date: client.created_at.slice(0, 10),
      sortOrder: 0,
      type: 'opening',
      reference: 'OPENING',
      description: 'Opening receivable balance',
      debit_minor: client.opening_balance_minor > 0 ? client.opening_balance_minor : 0,
      credit_minor: client.opening_balance_minor < 0 ? Math.abs(client.opening_balance_minor) : 0,
    });
  }

  for (const s of sales) {
    raw.push({
      id: `sale-${s.id}`,
      date: s.sale_date,
      sortOrder: 1,
      type: 'invoice',
      reference: s.invoice_number,
      description: s.notes || 'Sales Invoice',
      debit_minor: s.total_minor,
      credit_minor: 0,
    });
  }

  for (const p of payments) {
    raw.push({
      id: `pay-${p.id}`,
      date: p.transaction_date,
      sortOrder: 2,
      type: 'payment',
      reference: p.account_name || 'Payment',
      description: p.description || 'Payment Received',
      debit_minor: 0,
      credit_minor: p.amount_minor,
    });
  }

  for (const cn of creditNotes) {
    raw.push({
      id: `cn-${cn.id}`,
      date: cn.return_date,
      sortOrder: 3,
      type: 'credit_note',
      reference: cn.credit_note_number,
      description: cn.reason || 'Sales Return / Credit Note',
      debit_minor: 0,
      credit_minor: cn.total_minor,
    });
  }

  raw.sort((a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder);

  let running = 0;
  const entries: ClientLedgerEntry[] = raw.map((item) => {
    running += item.debit_minor - item.credit_minor;
    return {
      id: item.id,
      date: item.date,
      type: item.type,
      reference: item.reference,
      description: item.description,
      debit_minor: item.debit_minor,
      credit_minor: item.credit_minor,
      running_balance_minor: running,
    };
  });

  return { client, entries };
}

// ============================================================================
// PRODUCTS & SERVICES
// ============================================================================

export async function listProducts(search = '', activeOnly = false): Promise<Product[]> {
  const db = await getDb();
  const conds = ['deleted_at IS NULL'];
  const params: unknown[] = [];

  if (activeOnly) conds.push('is_active = 1');
  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    const p = `$${params.length}`;
    conds.push(`(name LIKE ${p} OR sku LIKE ${p} OR description LIKE ${p} OR gauge LIKE ${p} OR thickness_mm LIKE ${p})`);
  }

  return db.select<Product[]>(
    `SELECT * FROM products WHERE ${conds.join(' AND ')} ORDER BY name ASC;`,
    params
  );
}

export async function createProduct(input: {
  sku?: string;
  name: string;
  description?: string;
  unit?: string;
  cost_price_minor: number;
  selling_price_minor: number;
  tax_rate_bps?: number;
  gauge?: string;
  thickness_mm?: string;
  weight_milli?: number;
  weight_unit?: string;
  is_service?: boolean;
}): Promise<number> {
  const db = await getDb();
  const res = await db.execute(
    `INSERT INTO products (
       sku, name, description, unit, cost_price_minor, selling_price_minor,
       tax_rate_bps, gauge, thickness_mm, weight_milli, weight_unit, is_service, is_active
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 1);`,
    [
      (input.sku ?? '').trim(),
      input.name.trim(),
      (input.description ?? '').trim(),
      (input.unit ?? 'pcs').trim() || 'pcs',
      Math.max(0, Math.trunc(input.cost_price_minor)),
      Math.max(0, Math.trunc(input.selling_price_minor)),
      Math.max(0, Math.trunc(input.tax_rate_bps ?? 0)),
      (input.gauge ?? '').trim(),
      (input.thickness_mm ?? '').trim(),
      Math.max(0, Math.trunc(input.weight_milli ?? 0)),
      (input.weight_unit ?? 'kg').trim() || 'kg',
      input.is_service ? 1 : 0,
    ]
  );
  return Number(res.lastInsertId);
}

export async function updateProduct(
  id: number,
  input: {
    sku?: string;
    name: string;
    description?: string;
    unit?: string;
    cost_price_minor: number;
    selling_price_minor: number;
    tax_rate_bps?: number;
    gauge?: string;
    thickness_mm?: string;
    weight_milli?: number;
    weight_unit?: string;
    is_service?: boolean;
    is_active?: boolean;
  }
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE products
     SET sku = $1, name = $2, description = $3, unit = $4,
         cost_price_minor = $5, selling_price_minor = $6, tax_rate_bps = $7,
         gauge = $8, thickness_mm = $9, weight_milli = $10, weight_unit = $11,
         is_service = $12, is_active = $13,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = $14 AND deleted_at IS NULL;`,
    [
      (input.sku ?? '').trim(),
      input.name.trim(),
      (input.description ?? '').trim(),
      (input.unit ?? 'pcs').trim() || 'pcs',
      Math.max(0, Math.trunc(input.cost_price_minor)),
      Math.max(0, Math.trunc(input.selling_price_minor)),
      Math.max(0, Math.trunc(input.tax_rate_bps ?? 0)),
      (input.gauge ?? '').trim(),
      (input.thickness_mm ?? '').trim(),
      Math.max(0, Math.trunc(input.weight_milli ?? 0)),
      (input.weight_unit ?? 'kg').trim() || 'kg',
      input.is_service ? 1 : 0,
      input.is_active === false ? 0 : 1,
      id,
    ]
  );
}

export async function softDeleteProduct(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE products SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1;`,
    [id]
  );
}

// ============================================================================
// SALES & INVOICES
// ============================================================================

export async function getNextInvoiceNumber(): Promise<string> {
  const db = await getDb();
  const [settings] = await db.select<Settings[]>('SELECT * FROM settings WHERE id = 1;');
  const prefix = settings?.invoice_prefix || 'INV-';
  const num = settings?.next_invoice_number || 1;
  return `${prefix}${String(num).padStart(4, '0')}`;
}

export async function listSales(filters?: {
  search?: string;
  status?: SaleStatus | 'all';
}): Promise<Sale[]> {
  const db = await getDb();
  const conds: string[] = [];
  const params: unknown[] = [];

  if (filters?.status && filters.status !== 'all') {
    params.push(filters.status);
    conds.push(`s.status = $${params.length}`);
  }
  if (filters?.search?.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const p = `$${params.length}`;
    conds.push(`(s.invoice_number LIKE ${p} OR COALESCE(c.name, '') LIKE ${p})`);
  }

  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  return db.select<Sale[]>(
    `SELECT s.*, COALESCE(c.name, 'Walk-in Customer') AS client_name
     FROM sales s
     LEFT JOIN clients c ON c.id = s.client_id
     ${where}
     ORDER BY s.sale_date DESC, s.id DESC
     LIMIT 200;`,
    params
  );
}

export async function getSaleWithItems(saleId: number): Promise<{
  sale: Sale;
  items: SaleItem[];
  client: Client | null;
}> {
  const db = await getDb();
  const [sale] = await db.select<Sale[]>(
    `SELECT s.*, COALESCE(c.name, 'Walk-in Customer') AS client_name
     FROM sales s
     LEFT JOIN clients c ON c.id = s.client_id
     WHERE s.id = $1;`,
    [saleId]
  );
  if (!sale) throw new Error('Invoice not found.');

  const items = await db.select<SaleItem[]>(
    'SELECT * FROM sale_items WHERE sale_id = $1 ORDER BY id ASC;',
    [saleId]
  );

  let client: Client | null = null;
  if (sale.client_id) {
    const [c] = await db.select<Client[]>('SELECT * FROM clients WHERE id = $1;', [sale.client_id]);
    client = c ?? null;
  }

  return { sale, items, client };
}

export interface CreateSaleItemInput {
  product_id: number | null;
  description: string;
  quantity_milli: number;
  unit_cost_minor: number;
  unit_price_minor: number;
  discount_minor: number;
  tax_rate_bps: number;
}

export interface CreateSaleInput {
  invoice_number: string;
  client_id: number | null;
  sale_date: string;
  due_date: string | null;
  invoice_discount_minor: number;
  paid_minor: number;
  payment_account_id: number | null;
  notes: string;
  items: CreateSaleItemInput[];
}

export async function createSale(input: CreateSaleInput): Promise<number> {
  if (input.items.length === 0) {
    throw new Error('Add at least one line item to create an invoice.');
  }

  return runInTransaction(async (db) => {
    let subtotalMinor = 0;
    let totalTaxMinor = 0;
    let totalCogsMinor = 0;

    const computedLines = input.items.map((item) => {
      const calc = computeSaleLineAmounts(item);
      subtotalMinor += calc.netBeforeTax;
      totalTaxMinor += calc.taxMinor;
      totalCogsMinor += calc.lineCostMinor;
      return { ...item, ...calc };
    });

    const invoiceDiscount = Math.max(0, Math.trunc(input.invoice_discount_minor));
    const totalMinor = Math.max(0, subtotalMinor - invoiceDiscount + totalTaxMinor);
    const paidMinor = Math.min(totalMinor, Math.max(0, Math.trunc(input.paid_minor)));

    if (paidMinor > 0 && !input.payment_account_id) {
      throw new Error('Select a payment account for the initial payment.');
    }

    const status: SaleStatus =
      paidMinor >= totalMinor && totalMinor > 0
        ? 'paid'
        : paidMinor > 0
          ? 'partial'
          : 'unpaid';

    const saleRes = await db.execute(
      `INSERT INTO sales (
         invoice_number, client_id, sale_date, due_date, subtotal_minor,
         discount_minor, tax_minor, total_minor, paid_minor, cost_of_goods_minor,
         status, notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);`,
      [
        input.invoice_number.trim(),
        input.client_id,
        input.sale_date,
        input.due_date || null,
        subtotalMinor,
        invoiceDiscount,
        totalTaxMinor,
        totalMinor,
        paidMinor,
        totalCogsMinor,
        status,
        input.notes.trim(),
      ]
    );

    const saleId = Number(saleRes.lastInsertId);

    for (const line of computedLines) {
      await db.execute(
        `INSERT INTO sale_items (
           sale_id, product_id, description, quantity_milli, unit_cost_minor,
           unit_price_minor, discount_minor, tax_rate_bps, tax_minor, line_total_minor
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);`,
        [
          saleId,
          line.product_id,
          line.description.trim(),
          line.quantity_milli,
          line.unit_cost_minor,
          line.unit_price_minor,
          line.discount_minor,
          line.tax_rate_bps,
          line.taxMinor,
          line.lineTotalMinor,
        ]
      );
    }

    // Increment next_invoice_number
    await db.execute(
      `UPDATE settings SET next_invoice_number = next_invoice_number + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = 1;`
    );

    // Update client receivable balance by unpaid amount
    const unpaidMinor = totalMinor - paidMinor;
    if (input.client_id && unpaidMinor !== 0) {
      await db.execute(
        `UPDATE clients
         SET current_balance_minor = current_balance_minor + $1,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = $2;`,
        [unpaidMinor, input.client_id]
      );
    }

    // Record initial payment atomically in account + central ledger
    if (paidMinor > 0 && input.payment_account_id) {
      const [acc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
        input.payment_account_id,
      ]);
      if (!acc) throw new Error('Payment account not found.');
      const newBalance = acc.current_balance_minor + paidMinor;

      await db.execute(
        `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [newBalance, acc.id]
      );

      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, client_id, description
         ) VALUES ($1, $2, 'sale_payment', 'in', $3, $4, 'sale', $5, $6, $7);`,
        [
          input.sale_date,
          acc.id,
          paidMinor,
          newBalance,
          saleId,
          input.client_id,
          `Payment for ${input.invoice_number.trim()}`,
        ]
      );
    }

    return saleId;
  });
}

export async function recordSalePayment(input: {
  sale_id: number;
  account_id: number;
  amount_minor: number;
  payment_date: string;
  notes?: string;
}): Promise<void> {
  const amount = Math.trunc(input.amount_minor);
  if (amount <= 0) throw new Error('Payment amount must be greater than zero.');

  await runInTransaction(async (db) => {
    const [sale] = await db.select<Sale[]>(
      'SELECT * FROM sales WHERE id = $1 AND is_void = 0;',
      [input.sale_id]
    );
    if (!sale) throw new Error('Invoice not found or voided.');

    const remaining = sale.total_minor - sale.paid_minor;
    if (amount > remaining) {
      throw new Error('Payment exceeds remaining invoice balance.');
    }

    const [acc] = await db.select<Account[]>(
      'SELECT * FROM accounts WHERE id = $1 AND deleted_at IS NULL;',
      [input.account_id]
    );
    if (!acc) throw new Error('Payment account not found.');

    const newPaid = sale.paid_minor + amount;
    const newStatus: SaleStatus = newPaid >= sale.total_minor ? 'paid' : 'partial';
    const newAccBal = acc.current_balance_minor + amount;

    await db.execute(
      `UPDATE sales SET paid_minor = $1, status = $2, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $3;`,
      [newPaid, newStatus, sale.id]
    );

    if (sale.client_id) {
      await db.execute(
        `UPDATE clients SET current_balance_minor = current_balance_minor - $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [amount, sale.client_id]
      );
    }

    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [newAccBal, acc.id]
    );

    await db.execute(
      `INSERT INTO transactions (
         transaction_date, account_id, txn_type, direction, amount_minor,
         balance_after_minor, reference_type, reference_id, client_id, description
       ) VALUES ($1, $2, 'sale_payment', 'in', $3, $4, 'sale', $5, $6, $7);`,
      [
        input.payment_date,
        acc.id,
        amount,
        newAccBal,
        sale.id,
        sale.client_id,
        input.notes?.trim()
          ? `Payment for ${sale.invoice_number}: ${input.notes.trim()}`
          : `Payment for ${sale.invoice_number}`,
      ]
    );
  });
}

export async function voidSale(saleId: number, reason: string): Promise<void> {
  await runInTransaction(async (db) => {
    const [sale] = await db.select<Sale[]>(
      'SELECT * FROM sales WHERE id = $1 AND is_void = 0;',
      [saleId]
    );
    if (!sale) throw new Error('Invoice not found or already voided.');

    // Void the sale
    await db.execute(
      `UPDATE sales
       SET is_void = 1, status = 'void', void_reason = $1,
           voided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = $2;`,
      [reason.trim() || 'Voided', saleId]
    );

    // Adjust client receivable by removing unpaid portion
    const unpaid = sale.total_minor - sale.paid_minor;
    if (sale.client_id && unpaid !== 0) {
      await db.execute(
        `UPDATE clients SET current_balance_minor = current_balance_minor - $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [unpaid, sale.client_id]
      );
    }

    // Reverse any sale_payment transactions for this sale
    const origTxns = await db.select<Transaction[]>(
      `SELECT * FROM transactions WHERE reference_type = 'sale' AND reference_id = $1 AND is_void = 0;`,
      [saleId]
    );
    await db.execute(
      `UPDATE transactions SET is_void = 1 WHERE reference_type = 'sale' AND reference_id = $1;`,
      [saleId]
    );

    const today = getLocalDateString();
    for (const orig of origTxns) {
      const [acc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
        orig.account_id,
      ]);
      if (!acc) continue;
      const restoredBal = acc.current_balance_minor - orig.amount_minor;
      await db.execute(
        `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [restoredBal, acc.id]
      );
      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, client_id,
           description, is_void, reversed_transaction_id
         ) VALUES ($1, $2, 'reversal', 'out', $3, $4, 'sale', $5, $6, $7, 1, $8);`,
        [
          today,
          acc.id,
          orig.amount_minor,
          restoredBal,
          saleId,
          sale.client_id,
          `Reversal (${reason.trim() || 'Voided'}): ${orig.description}`,
          orig.id,
        ]
      );
    }
  });
}
