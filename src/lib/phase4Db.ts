import { getDb, runInTransaction } from './db';
import { getLocalDateString } from './dates';
import type {
  Account,
  CreditNote,
  Purchase,
  PurchaseStatus,
  Sale,
  Supplier,
  SupplierLedgerEntry,
  Transaction,
} from '../types/models';

// ============================================================================
// SUPPLIERS (PAYABLES)
// ============================================================================

export async function listSuppliers(search = ''): Promise<Supplier[]> {
  const db = await getDb();
  const trimmed = search.trim();
  if (trimmed) {
    const p = `%${trimmed}%`;
    return db.select<Supplier[]>(
      `SELECT * FROM suppliers
       WHERE deleted_at IS NULL AND (name LIKE $1 OR company_name LIKE $1 OR phone LIKE $1 OR email LIKE $1)
       ORDER BY name ASC;`,
      [p]
    );
  }
  return db.select<Supplier[]>(
    'SELECT * FROM suppliers WHERE deleted_at IS NULL ORDER BY name ASC;'
  );
}

export async function createSupplier(input: {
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
    `INSERT INTO suppliers (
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

export async function updateSupplier(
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
    `UPDATE suppliers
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

export async function softDeleteSupplier(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE suppliers SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1;`,
    [id]
  );
}

export async function getSupplierLedger(supplierId: number): Promise<{
  supplier: Supplier;
  entries: SupplierLedgerEntry[];
}> {
  const db = await getDb();
  const [supplier] = await db.select<Supplier[]>('SELECT * FROM suppliers WHERE id = $1;', [
    supplierId,
  ]);
  if (!supplier) throw new Error('Supplier not found.');

  const [purchases, payments] = await Promise.all([
    db.select<Purchase[]>(
      `SELECT * FROM purchases WHERE supplier_id = $1 AND is_void = 0 ORDER BY purchase_date ASC, id ASC;`,
      [supplierId]
    ),
    db.select<Transaction[]>(
      `SELECT t.*, a.name AS account_name
       FROM transactions t
       LEFT JOIN accounts a ON a.id = t.account_id
       WHERE t.supplier_id = $1 AND t.is_void = 0 AND t.txn_type = 'supplier_payment'
       ORDER BY t.transaction_date ASC, t.id ASC;`,
      [supplierId]
    ),
  ]);

  type RawItem = {
    id: string;
    date: string;
    sortOrder: number;
    type: SupplierLedgerEntry['type'];
    reference: string;
    description: string;
    credit_minor: number;
    debit_minor: number;
  };

  const raw: RawItem[] = [];

  if (supplier.opening_balance_minor !== 0) {
    raw.push({
      id: `open-${supplier.id}`,
      date: supplier.created_at.slice(0, 10),
      sortOrder: 0,
      type: 'opening',
      reference: 'OPENING',
      description: 'Opening payable balance',
      credit_minor: supplier.opening_balance_minor > 0 ? supplier.opening_balance_minor : 0,
      debit_minor:
        supplier.opening_balance_minor < 0 ? Math.abs(supplier.opening_balance_minor) : 0,
    });
  }

  for (const p of purchases) {
    raw.push({
      id: `bill-${p.id}`,
      date: p.purchase_date,
      sortOrder: 1,
      type: 'bill',
      reference: p.bill_number,
      description: p.notes || 'Purchase Bill',
      credit_minor: p.total_minor,
      debit_minor: 0,
    });
  }

  for (const pay of payments) {
    raw.push({
      id: `pay-${pay.id}`,
      date: pay.transaction_date,
      sortOrder: 2,
      type: 'payment',
      reference: pay.account_name || 'Payment',
      description: pay.description || 'Supplier Payment',
      credit_minor: 0,
      debit_minor: pay.amount_minor,
    });
  }

  raw.sort((a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder);

  let running = 0;
  const entries: SupplierLedgerEntry[] = raw.map((item) => {
    running += item.credit_minor - item.debit_minor;
    return {
      id: item.id,
      date: item.date,
      type: item.type,
      reference: item.reference,
      description: item.description,
      credit_minor: item.credit_minor,
      debit_minor: item.debit_minor,
      running_balance_minor: running,
    };
  });

  return { supplier, entries };
}

// ============================================================================
// PURCHASE BILLS & SUPPLIER PAYMENTS
// ============================================================================

export async function listPurchases(filters?: {
  search?: string;
  status?: PurchaseStatus | 'all';
}): Promise<Purchase[]> {
  const db = await getDb();
  const conds: string[] = [];
  const params: unknown[] = [];

  if (filters?.status && filters.status !== 'all') {
    params.push(filters.status);
    conds.push(`p.status = $${params.length}`);
  }
  if (filters?.search?.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const p = `$${params.length}`;
    conds.push(`(p.bill_number LIKE ${p} OR s.name LIKE ${p})`);
  }

  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  return db.select<Purchase[]>(
    `SELECT p.*, s.name AS supplier_name
     FROM purchases p
     JOIN suppliers s ON s.id = p.supplier_id
     ${where}
     ORDER BY p.purchase_date DESC, p.id DESC
     LIMIT 200;`,
    params
  );
}

export async function createPurchaseBill(input: {
  bill_number: string;
  supplier_id: number;
  purchase_date: string;
  due_date: string | null;
  items: {
    product_id: number | null;
    description: string;
    quantity_milli: number;
    unit_cost_minor: number;
  }[];
  discount_minor: number;
  tax_minor: number;
  paid_minor: number;
  payment_account_id: number | null;
  notes: string;
}): Promise<number> {
  if (input.items.length === 0) {
    throw new Error('Add at least one line item to the purchase bill.');
  }

  return runInTransaction(async (db) => {
    let subtotalMinor = 0;
    const computed = input.items.map((item) => {
      const qty = Math.max(0, Math.trunc(item.quantity_milli));
      const cost = Math.max(0, Math.trunc(item.unit_cost_minor));
      const lineTotal = Math.round((cost * qty) / 1000);
      subtotalMinor += lineTotal;
      return { ...item, qty, cost, lineTotal };
    });

    const discount = Math.max(0, Math.trunc(input.discount_minor));
    const tax = Math.max(0, Math.trunc(input.tax_minor));
    const totalMinor = Math.max(0, subtotalMinor - discount + tax);
    const paidMinor = Math.min(totalMinor, Math.max(0, Math.trunc(input.paid_minor)));

    if (paidMinor > 0 && !input.payment_account_id) {
      throw new Error('Select a payment account for the initial payment.');
    }

    const status: PurchaseStatus =
      paidMinor >= totalMinor && totalMinor > 0
        ? 'paid'
        : paidMinor > 0
          ? 'partial'
          : 'unpaid';

    const res = await db.execute(
      `INSERT INTO purchases (
         bill_number, supplier_id, purchase_date, due_date, subtotal_minor,
         discount_minor, tax_minor, total_minor, paid_minor, status, notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);`,
      [
        input.bill_number.trim(),
        input.supplier_id,
        input.purchase_date,
        input.due_date || null,
        subtotalMinor,
        discount,
        tax,
        totalMinor,
        paidMinor,
        status,
        input.notes.trim(),
      ]
    );

    const purchaseId = Number(res.lastInsertId);

    for (const line of computed) {
      await db.execute(
        `INSERT INTO purchase_items (
           purchase_id, product_id, description, quantity_milli, unit_cost_minor, tax_minor, line_total_minor
         ) VALUES ($1, $2, $3, $4, $5, 0, $6);`,
        [
          purchaseId,
          line.product_id,
          line.description.trim(),
          line.qty,
          line.cost,
          line.lineTotal,
        ]
      );
    }

    const unpaidMinor = totalMinor - paidMinor;
    if (unpaidMinor !== 0) {
      await db.execute(
        `UPDATE suppliers
         SET current_balance_minor = current_balance_minor + $1,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = $2;`,
        [unpaidMinor, input.supplier_id]
      );
    }

    if (paidMinor > 0 && input.payment_account_id) {
      const [acc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
        input.payment_account_id,
      ]);
      if (!acc) throw new Error('Payment account not found.');
      const newAccBal = acc.current_balance_minor - paidMinor;

      await db.execute(
        `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [newAccBal, acc.id]
      );

      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, supplier_id, description
         ) VALUES ($1, $2, 'supplier_payment', 'out', $3, $4, 'purchase', $5, $6, $7);`,
        [
          input.purchase_date,
          acc.id,
          paidMinor,
          newAccBal,
          purchaseId,
          input.supplier_id,
          `Payment for Bill ${input.bill_number.trim()}`,
        ]
      );
    }

    return purchaseId;
  });
}

export async function recordSupplierPayment(input: {
  purchase_id: number;
  account_id: number;
  amount_minor: number;
  payment_date: string;
  notes?: string;
}): Promise<void> {
  const amount = Math.trunc(input.amount_minor);
  if (amount <= 0) throw new Error('Payment amount must be greater than zero.');

  await runInTransaction(async (db) => {
    const [bill] = await db.select<Purchase[]>(
      'SELECT * FROM purchases WHERE id = $1 AND is_void = 0;',
      [input.purchase_id]
    );
    if (!bill) throw new Error('Purchase bill not found or voided.');

    const remaining = bill.total_minor - bill.paid_minor;
    if (amount > remaining) {
      throw new Error('Payment exceeds remaining bill balance.');
    }

    const [acc] = await db.select<Account[]>(
      'SELECT * FROM accounts WHERE id = $1 AND deleted_at IS NULL;',
      [input.account_id]
    );
    if (!acc) throw new Error('Payment account not found.');

    const newPaid = bill.paid_minor + amount;
    const newStatus: PurchaseStatus = newPaid >= bill.total_minor ? 'paid' : 'partial';
    const newAccBal = acc.current_balance_minor - amount;

    await db.execute(
      `UPDATE purchases SET paid_minor = $1, status = $2, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $3;`,
      [newPaid, newStatus, bill.id]
    );

    await db.execute(
      `UPDATE suppliers SET current_balance_minor = current_balance_minor - $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [amount, bill.supplier_id]
    );

    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [newAccBal, acc.id]
    );

    await db.execute(
      `INSERT INTO transactions (
         transaction_date, account_id, txn_type, direction, amount_minor,
         balance_after_minor, reference_type, reference_id, supplier_id, description
       ) VALUES ($1, $2, 'supplier_payment', 'out', $3, $4, 'purchase', $5, $6, $7);`,
      [
        input.payment_date,
        acc.id,
        amount,
        newAccBal,
        bill.id,
        bill.supplier_id,
        input.notes?.trim()
          ? `Payment for Bill ${bill.bill_number}: ${input.notes.trim()}`
          : `Payment for Bill ${bill.bill_number}`,
      ]
    );
  });
}

export async function voidPurchaseBill(purchaseId: number, reason: string): Promise<void> {
  await runInTransaction(async (db) => {
    const [bill] = await db.select<Purchase[]>(
      'SELECT * FROM purchases WHERE id = $1 AND is_void = 0;',
      [purchaseId]
    );
    if (!bill) throw new Error('Purchase bill not found or already voided.');

    await db.execute(
      `UPDATE purchases
       SET is_void = 1, status = 'void', void_reason = $1,
           voided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = $2;`,
      [reason.trim() || 'Voided', purchaseId]
    );

    const unpaid = bill.total_minor - bill.paid_minor;
    if (unpaid !== 0) {
      await db.execute(
        `UPDATE suppliers SET current_balance_minor = current_balance_minor - $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [unpaid, bill.supplier_id]
      );
    }

    const origTxns = await db.select<Transaction[]>(
      `SELECT * FROM transactions WHERE reference_type = 'purchase' AND reference_id = $1 AND is_void = 0;`,
      [purchaseId]
    );
    await db.execute(
      `UPDATE transactions SET is_void = 1 WHERE reference_type = 'purchase' AND reference_id = $1;`,
      [purchaseId]
    );

    const today = getLocalDateString();
    for (const orig of origTxns) {
      const [acc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
        orig.account_id,
      ]);
      if (!acc) continue;
      const restoredBal = acc.current_balance_minor + orig.amount_minor;
      await db.execute(
        `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [restoredBal, acc.id]
      );
      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, supplier_id,
           description, is_void, reversed_transaction_id
         ) VALUES ($1, $2, 'reversal', 'in', $3, $4, 'purchase', $5, $6, $7, 1, $8);`,
        [
          today,
          acc.id,
          orig.amount_minor,
          restoredBal,
          purchaseId,
          bill.supplier_id,
          `Reversal (${reason.trim() || 'Voided'}): ${orig.description}`,
          orig.id,
        ]
      );
    }
  });
}

// ============================================================================
// SALES RETURNS / CREDIT NOTES
// ============================================================================

export async function listCreditNotes(): Promise<CreditNote[]> {
  const db = await getDb();
  return db.select<CreditNote[]>(
    `SELECT
       cn.*,
       c.name AS client_name,
       s.invoice_number AS invoice_number,
       a.name AS account_name
     FROM credit_notes cn
     JOIN clients c ON c.id = cn.client_id
     LEFT JOIN sales s ON s.id = cn.sale_id
     LEFT JOIN accounts a ON a.id = cn.account_id
     ORDER BY cn.return_date DESC, cn.id DESC
     LIMIT 200;`
  );
}

export async function getNextCreditNoteNumber(): Promise<string> {
  const db = await getDb();
  const [row] = await db.select<{ cnt: number }[]>(
    'SELECT COUNT(*) AS cnt FROM credit_notes;'
  );
  const next = (row?.cnt ?? 0) + 1;
  return `CN-${String(next).padStart(4, '0')}`;
}

export async function createCreditNote(input: {
  credit_note_number: string;
  sale_id: number | null;
  client_id: number;
  account_id: number | null;
  return_date: string;
  total_minor: number;
  refunded_minor: number;
  reason: string;
}): Promise<number> {
  const totalMinor = Math.trunc(input.total_minor);
  const refundedMinor = Math.min(totalMinor, Math.max(0, Math.trunc(input.refunded_minor)));

  if (totalMinor <= 0) throw new Error('Return total must be greater than zero.');
  if (refundedMinor > 0 && !input.account_id) {
    throw new Error('Select an account for the cash/bank refund.');
  }

  return runInTransaction(async (db) => {
    const res = await db.execute(
      `INSERT INTO credit_notes (
         credit_note_number, sale_id, client_id, account_id,
         return_date, total_minor, refunded_minor, reason
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
      [
        input.credit_note_number.trim(),
        input.sale_id,
        input.client_id,
        refundedMinor > 0 ? input.account_id : null,
        input.return_date,
        totalMinor,
        refundedMinor,
        input.reason.trim(),
      ]
    );
    const cnId = Number(res.lastInsertId);

    // Reduce client receivable balance by the non-refunded credit applied to their account
    const creditAppliedToBalance = totalMinor - refundedMinor;
    if (creditAppliedToBalance !== 0) {
      await db.execute(
        `UPDATE clients
         SET current_balance_minor = current_balance_minor - $1,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = $2;`,
        [creditAppliedToBalance, input.client_id]
      );
    }

    // If cash/bank was refunded, deduct from account & write sales_return ledger entry
    if (refundedMinor > 0 && input.account_id) {
      const [acc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
        input.account_id,
      ]);
      if (!acc) throw new Error('Refund account not found.');
      const newBal = acc.current_balance_minor - refundedMinor;

      await db.execute(
        `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [newBal, acc.id]
      );

      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, client_id, description
         ) VALUES ($1, $2, 'sales_return', 'out', $3, $4, 'credit_note', $5, $6, $7);`,
        [
          input.return_date,
          acc.id,
          refundedMinor,
          newBal,
          cnId,
          input.client_id,
          `Refund for ${input.credit_note_number.trim()}: ${input.reason.trim()}`,
        ]
      );
    }

    return cnId;
  });
}

export async function voidCreditNote(cnId: number, reason: string): Promise<void> {
  await runInTransaction(async (db) => {
    const [cn] = await db.select<CreditNote[]>(
      'SELECT * FROM credit_notes WHERE id = $1 AND is_void = 0;',
      [cnId]
    );
    if (!cn) throw new Error('Credit note not found or already voided.');

    await db.execute(
      `UPDATE credit_notes
       SET is_void = 1, void_reason = $1, voided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = $2;`,
      [reason.trim() || 'Voided', cnId]
    );

    const creditApplied = cn.total_minor - cn.refunded_minor;
    if (creditApplied !== 0) {
      await db.execute(
        `UPDATE clients SET current_balance_minor = current_balance_minor + $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [creditApplied, cn.client_id]
      );
    }

    const origTxns = await db.select<Transaction[]>(
      `SELECT * FROM transactions WHERE reference_type = 'credit_note' AND reference_id = $1 AND is_void = 0;`,
      [cnId]
    );
    await db.execute(
      `UPDATE transactions SET is_void = 1 WHERE reference_type = 'credit_note' AND reference_id = $1;`,
      [cnId]
    );

    const today = getLocalDateString();
    for (const orig of origTxns) {
      const [acc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
        orig.account_id,
      ]);
      if (!acc) continue;
      const restoredBal = acc.current_balance_minor + orig.amount_minor;
      await db.execute(
        `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
        [restoredBal, acc.id]
      );
      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, client_id,
           description, is_void, reversed_transaction_id
         ) VALUES ($1, $2, 'reversal', 'in', $3, $4, 'credit_note', $5, $6, $7, 1, $8);`,
        [
          today,
          acc.id,
          orig.amount_minor,
          restoredBal,
          cnId,
          cn.client_id,
          `Reversal (${reason.trim() || 'Voided'}): ${orig.description}`,
          orig.id,
        ]
      );
    }
  });
}

export async function listNonVoidSalesForClient(clientId: number): Promise<Sale[]> {
  const db = await getDb();
  return db.select<Sale[]>(
    `SELECT * FROM sales WHERE client_id = $1 AND is_void = 0 ORDER BY sale_date DESC, id DESC;`,
    [clientId]
  );
}
