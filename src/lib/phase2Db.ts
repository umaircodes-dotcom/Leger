import { getDb, runInTransaction } from './db';
import { getLocalDateString } from './dates';
import type {
  Account,
  AccountType,
  CashReconciliation,
  Category,
  CategoryType,
  Expense,
  Transaction,
  Transfer,
} from '../types/models';

// ============================================================================
// ACCOUNTS
// ============================================================================

export async function listAccounts(includeInactive = false): Promise<Account[]> {
  const db = await getDb();
  const where = includeInactive
    ? 'deleted_at IS NULL'
    : 'deleted_at IS NULL AND is_active = 1';
  return db.select<Account[]>(
    `SELECT * FROM accounts WHERE ${where} ORDER BY is_default DESC, id ASC;`
  );
}

export interface CreateAccountInput {
  name: string;
  account_type: AccountType;
  account_number?: string;
  opening_balance_minor: number;
  is_default?: boolean;
  notes?: string;
}

export async function createAccount(input: CreateAccountInput): Promise<number> {
  const openingMinor = Math.trunc(input.opening_balance_minor);
  const today = getLocalDateString();

  return runInTransaction(async (db) => {
    if (input.is_default) {
      await db.execute('UPDATE accounts SET is_default = 0 WHERE deleted_at IS NULL;');
    }

    const res = await db.execute(
      `INSERT INTO accounts (
         name, account_type, account_number, opening_balance_minor,
         current_balance_minor, is_default, is_active, notes
       ) VALUES ($1, $2, $3, $4, $4, $5, 1, $6);`,
      [
        input.name.trim(),
        input.account_type,
        (input.account_number ?? '').trim(),
        openingMinor,
        input.is_default ? 1 : 0,
        (input.notes ?? '').trim(),
      ]
    );

    const accountId = Number(res.lastInsertId);
    if (openingMinor !== 0 && accountId) {
      const direction = openingMinor >= 0 ? 'in' : 'out';
      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, description
         ) VALUES ($1, $2, 'opening_balance', $3, $4, $5, 'account', $2, $6);`,
        [
          today,
          accountId,
          direction,
          Math.abs(openingMinor),
          openingMinor,
          `Opening balance for ${input.name.trim()}`,
        ]
      );
    }

    return accountId;
  });
}

export async function updateAccount(
  id: number,
  input: {
    name: string;
    account_type: AccountType;
    account_number?: string;
    is_default?: boolean;
    is_active?: boolean;
    notes?: string;
  }
): Promise<void> {
  await runInTransaction(async (db) => {
    if (input.is_default) {
      await db.execute('UPDATE accounts SET is_default = 0 WHERE deleted_at IS NULL;');
    }
    await db.execute(
      `UPDATE accounts
       SET name = $1,
           account_type = $2,
           account_number = $3,
           is_default = $4,
           is_active = $5,
           notes = $6,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = $7 AND deleted_at IS NULL;`,
      [
        input.name.trim(),
        input.account_type,
        (input.account_number ?? '').trim(),
        input.is_default ? 1 : 0,
        input.is_active === false ? 0 : 1,
        (input.notes ?? '').trim(),
        id,
      ]
    );
  });
}

export async function getAccountLedger(accountId: number, limit = 100): Promise<Transaction[]> {
  const db = await getDb();
  return db.select<Transaction[]>(
    `SELECT t.*, c.name AS category_name, cl.name AS client_name
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN clients cl ON cl.id = t.client_id
     WHERE t.account_id = $1
     ORDER BY t.transaction_date DESC, t.id DESC
     LIMIT $2;`,
    [accountId, limit]
  );
}

// ============================================================================
// TRANSFERS (Excluded from P&L)
// ============================================================================

export async function listTransfers(limit = 50): Promise<Transfer[]> {
  const db = await getDb();
  return db.select<Transfer[]>(
    `SELECT
       tr.*,
       fa.name AS from_account_name,
       ta.name AS to_account_name
     FROM transfers tr
     JOIN accounts fa ON fa.id = tr.from_account_id
     JOIN accounts ta ON ta.id = tr.to_account_id
     ORDER BY tr.transfer_date DESC, tr.id DESC
     LIMIT $1;`,
    [limit]
  );
}

export async function createTransfer(input: {
  from_account_id: number;
  to_account_id: number;
  amount_minor: number;
  transfer_date: string;
  notes?: string;
}): Promise<number> {
  const amount = Math.trunc(input.amount_minor);
  if (amount <= 0) throw new Error('Transfer amount must be greater than zero.');
  if (input.from_account_id === input.to_account_id) {
    throw new Error('Source and destination accounts must be different.');
  }

  return runInTransaction(async (db) => {
    const [fromAcc] = await db.select<Account[]>(
      'SELECT * FROM accounts WHERE id = $1 AND deleted_at IS NULL;',
      [input.from_account_id]
    );
    const [toAcc] = await db.select<Account[]>(
      'SELECT * FROM accounts WHERE id = $1 AND deleted_at IS NULL;',
      [input.to_account_id]
    );
    if (!fromAcc || !toAcc) throw new Error('Selected account not found.');

    const newFromBal = fromAcc.current_balance_minor - amount;
    const newToBal = toAcc.current_balance_minor + amount;

    const trRes = await db.execute(
      `INSERT INTO transfers (from_account_id, to_account_id, amount_minor, transfer_date, notes)
       VALUES ($1, $2, $3, $4, $5);`,
      [
        input.from_account_id,
        input.to_account_id,
        amount,
        input.transfer_date,
        (input.notes ?? '').trim(),
      ]
    );
    const transferId = Number(trRes.lastInsertId);

    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [newFromBal, fromAcc.id]
    );
    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [newToBal, toAcc.id]
    );

    const desc = (input.notes ?? '').trim();
    await db.execute(
      `INSERT INTO transactions (
         transaction_date, account_id, txn_type, direction, amount_minor,
         balance_after_minor, reference_type, reference_id, description
       ) VALUES ($1, $2, 'transfer_out', 'out', $3, $4, 'transfer', $5, $6);`,
      [
        input.transfer_date,
        fromAcc.id,
        amount,
        newFromBal,
        transferId,
        desc ? `Transfer to ${toAcc.name}: ${desc}` : `Transfer to ${toAcc.name}`,
      ]
    );

    await db.execute(
      `INSERT INTO transactions (
         transaction_date, account_id, txn_type, direction, amount_minor,
         balance_after_minor, reference_type, reference_id, description
       ) VALUES ($1, $2, 'transfer_in', 'in', $3, $4, 'transfer', $5, $6);`,
      [
        input.transfer_date,
        toAcc.id,
        amount,
        newToBal,
        transferId,
        desc ? `Transfer from ${fromAcc.name}: ${desc}` : `Transfer from ${fromAcc.name}`,
      ]
    );

    return transferId;
  });
}

export async function voidTransfer(transferId: number, reason: string): Promise<void> {
  await runInTransaction(async (db) => {
    const [tr] = await db.select<Transfer[]>(
      'SELECT * FROM transfers WHERE id = $1 AND is_void = 0;',
      [transferId]
    );
    if (!tr) throw new Error('Transfer not found or already voided.');

    const [fromAcc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
      tr.from_account_id,
    ]);
    const [toAcc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
      tr.to_account_id,
    ]);
    if (!fromAcc || !toAcc) throw new Error('Linked account missing.');

    const restoredFromBal = fromAcc.current_balance_minor + tr.amount_minor;
    const restoredToBal = toAcc.current_balance_minor - tr.amount_minor;

    await db.execute(
      `UPDATE transfers
       SET is_void = 1, void_reason = $1, voided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = $2;`,
      [reason.trim() || 'Voided', transferId]
    );

    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [restoredFromBal, fromAcc.id]
    );
    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [restoredToBal, toAcc.id]
    );

    const origTxns = await db.select<Transaction[]>(
      `SELECT * FROM transactions WHERE reference_type = 'transfer' AND reference_id = $1 AND is_void = 0;`,
      [transferId]
    );

    await db.execute(
      `UPDATE transactions SET is_void = 1 WHERE reference_type = 'transfer' AND reference_id = $1;`,
      [transferId]
    );

    const today = getLocalDateString();
    for (const orig of origTxns) {
      const reverseDir = orig.direction === 'in' ? 'out' : 'in';
      const balAfter = orig.account_id === fromAcc.id ? restoredFromBal : restoredToBal;
      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, description,
           is_void, reversed_transaction_id
         ) VALUES ($1, $2, 'reversal', $3, $4, $5, 'transfer', $6, $7, 1, $8);`,
        [
          today,
          orig.account_id,
          reverseDir,
          orig.amount_minor,
          balAfter,
          transferId,
          `Reversal (${reason.trim() || 'Voided'}): ${orig.description}`,
          orig.id,
        ]
      );
    }
  });
}

// ============================================================================
// CATEGORIES
// ============================================================================

export async function listCategories(type?: CategoryType): Promise<Category[]> {
  const db = await getDb();
  if (type) {
    return db.select<Category[]>(
      'SELECT * FROM categories WHERE deleted_at IS NULL AND type = $1 ORDER BY is_system DESC, name ASC;',
      [type]
    );
  }
  return db.select<Category[]>(
    'SELECT * FROM categories WHERE deleted_at IS NULL ORDER BY type ASC, is_system DESC, name ASC;'
  );
}

export async function createCategory(input: {
  name: string;
  type: CategoryType;
  color: string;
}): Promise<number> {
  const db = await getDb();
  const res = await db.execute(
    'INSERT INTO categories (name, type, color, is_system) VALUES ($1, $2, $3, 0);',
    [input.name.trim(), input.type, input.color]
  );
  return Number(res.lastInsertId);
}

export async function softDeleteCategory(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE categories SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = $1 AND is_system = 0;`,
    [id]
  );
}

// ============================================================================
// EXPENSES
// ============================================================================

export interface ExpenseFilters {
  search?: string;
  categoryId?: number | null;
  accountId?: number | null;
  startDate?: string;
  endDate?: string;
  includeVoid?: boolean;
}

export async function listExpenses(filters: ExpenseFilters = {}): Promise<Expense[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!filters.includeVoid) {
    conditions.push('e.is_void = 0');
  }
  if (filters.categoryId) {
    params.push(filters.categoryId);
    conditions.push(`e.category_id = $${params.length}`);
  }
  if (filters.accountId) {
    params.push(filters.accountId);
    conditions.push(`e.account_id = $${params.length}`);
  }
  if (filters.startDate) {
    params.push(filters.startDate);
    conditions.push(`e.expense_date >= $${params.length}`);
  }
  if (filters.endDate) {
    params.push(filters.endDate);
    conditions.push(`e.expense_date <= $${params.length}`);
  }
  if (filters.search?.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const p = `$${params.length}`;
    conditions.push(`(e.description LIKE ${p} OR e.vendor_name LIKE ${p} OR e.reference_no LIKE ${p})`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  return db.select<Expense[]>(
    `SELECT
       e.*,
       c.name AS category_name,
       c.color AS category_color,
       a.name AS account_name
     FROM expenses e
     JOIN categories c ON c.id = e.category_id
     JOIN accounts a ON a.id = e.account_id
     ${whereClause}
     ORDER BY e.expense_date DESC, e.id DESC
     LIMIT 200;`,
    params
  );
}

export async function createExpense(input: {
  category_id: number;
  account_id: number;
  expense_date: string;
  vendor_name?: string;
  description: string;
  amount_minor: number;
  receipt_path?: string | null;
  reference_no?: string;
}): Promise<number> {
  const amount = Math.trunc(input.amount_minor);
  if (amount <= 0) throw new Error('Expense amount must be greater than zero.');

  return runInTransaction(async (db) => {
    const [acc] = await db.select<Account[]>(
      'SELECT * FROM accounts WHERE id = $1 AND deleted_at IS NULL;',
      [input.account_id]
    );
    if (!acc) throw new Error('Payment account not found.');

    const newBalance = acc.current_balance_minor - amount;

    const expRes = await db.execute(
      `INSERT INTO expenses (
         category_id, account_id, expense_date, vendor_name, description,
         amount_minor, receipt_path, reference_no
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
      [
        input.category_id,
        input.account_id,
        input.expense_date,
        (input.vendor_name ?? '').trim(),
        input.description.trim(),
        amount,
        input.receipt_path ?? null,
        (input.reference_no ?? '').trim(),
      ]
    );
    const expenseId = Number(expRes.lastInsertId);

    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [newBalance, acc.id]
    );

    const vendorPrefix = input.vendor_name?.trim() ? `${input.vendor_name.trim()} — ` : '';
    await db.execute(
      `INSERT INTO transactions (
         transaction_date, account_id, txn_type, direction, amount_minor,
         balance_after_minor, reference_type, reference_id, category_id, description
       ) VALUES ($1, $2, 'expense', 'out', $3, $4, 'expense', $5, $6, $7);`,
      [
        input.expense_date,
        acc.id,
        amount,
        newBalance,
        expenseId,
        input.category_id,
        `${vendorPrefix}${input.description.trim()}`.trim() || 'Business Expense',
      ]
    );

    return expenseId;
  });
}

export async function voidExpense(expenseId: number, reason: string): Promise<void> {
  await runInTransaction(async (db) => {
    const [exp] = await db.select<Expense[]>(
      'SELECT * FROM expenses WHERE id = $1 AND is_void = 0;',
      [expenseId]
    );
    if (!exp) throw new Error('Expense not found or already voided.');

    const [acc] = await db.select<Account[]>('SELECT * FROM accounts WHERE id = $1;', [
      exp.account_id,
    ]);
    if (!acc) throw new Error('Linked account missing.');

    const restoredBalance = acc.current_balance_minor + exp.amount_minor;

    await db.execute(
      `UPDATE expenses
       SET is_void = 1, void_reason = $1, voided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = $2;`,
      [reason.trim() || 'Voided', expenseId]
    );

    await db.execute(
      `UPDATE accounts SET current_balance_minor = $1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $2;`,
      [restoredBalance, acc.id]
    );

    const origTxns = await db.select<Transaction[]>(
      `SELECT * FROM transactions WHERE reference_type = 'expense' AND reference_id = $1 AND is_void = 0;`,
      [expenseId]
    );

    await db.execute(
      `UPDATE transactions SET is_void = 1 WHERE reference_type = 'expense' AND reference_id = $1;`,
      [expenseId]
    );

    const today = getLocalDateString();
    for (const orig of origTxns) {
      await db.execute(
        `INSERT INTO transactions (
           transaction_date, account_id, txn_type, direction, amount_minor,
           balance_after_minor, reference_type, reference_id, category_id,
           description, is_void, reversed_transaction_id
         ) VALUES ($1, $2, 'reversal', 'in', $3, $4, 'expense', $5, $6, $7, 1, $8);`,
        [
          today,
          acc.id,
          orig.amount_minor,
          restoredBalance,
          expenseId,
          exp.category_id,
          `Reversal (${reason.trim() || 'Voided'}): ${orig.description}`,
          orig.id,
        ]
      );
    }
  });
}

// ============================================================================
// DAY-END CASH RECONCILIATION
// ============================================================================

export async function listCashReconciliations(limit = 30): Promise<CashReconciliation[]> {
  const db = await getDb();
  return db.select<CashReconciliation[]>(
    `SELECT cr.*, a.name AS account_name
     FROM cash_reconciliations cr
     JOIN accounts a ON a.id = cr.account_id
     ORDER BY cr.reconciliation_date DESC, cr.id DESC
     LIMIT $1;`,
    [limit]
  );
}

export async function saveCashReconciliation(input: {
  account_id: number;
  reconciliation_date: string;
  expected_balance_minor: number;
  counted_balance_minor: number;
  notes?: string;
}): Promise<number> {
  const db = await getDb();
  const expected = Math.trunc(input.expected_balance_minor);
  const counted = Math.trunc(input.counted_balance_minor);
  const variance = counted - expected;

  const res = await db.execute(
    `INSERT INTO cash_reconciliations (
       account_id, reconciliation_date, expected_balance_minor,
       counted_balance_minor, variance_minor, notes
     ) VALUES ($1, $2, $3, $4, $5, $6);`,
    [
      input.account_id,
      input.reconciliation_date,
      expected,
      counted,
      variance,
      (input.notes ?? '').trim(),
    ]
  );
  return Number(res.lastInsertId);
}
