import Database from '@tauri-apps/plugin-sql';
import { appDataDir } from '@tauri-apps/api/path';
import { mkdir } from '@tauri-apps/plugin-fs';
import { getDatabasePath } from './paths';
import { runMigrations } from './migrations';
import { formatShortDate, getDaysAgoString, getLocalDateString, getMonthStartString } from './dates';
import type {
  Account,
  DailyCashFlowPoint,
  DashboardMetrics,
  Settings,
  Transaction,
} from '../types/models';

let dbInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;
let writeChain: Promise<unknown> = Promise.resolve();

/**
 * Returns the initialized SQLite Database singleton.
 */
export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const dir = await appDataDir();
    await mkdir(dir, { recursive: true });
    const dbPath = await getDatabasePath();
    const db = await Database.load(`sqlite:${dbPath}`);
    await runMigrations(db);
    dbInstance = db;
    return db;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

/**
 * Closes the active SQLite connection pool (required on Windows before replacing .db file).
 */
export async function closeDb(): Promise<void> {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
    initPromise = null;
  }
}

/**
 * Serializes multi-step database writes through an async mutex.
 * Note: @tauri-apps/plugin-sql uses a pooled sqlx::SqlitePool where separate
 * execute() calls may hit different pool connections, so BEGIN/COMMIT across
 * separate JS calls would deadlock. Serializing writes in JS + WAL mode avoids
 * SQLITE_BUSY (code 5) while keeping all multi-step updates ordered.
 */
export async function runInTransaction<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  const run = writeChain.then(async () => {
    const db = await getDb();
    await db.execute('PRAGMA foreign_keys = ON;');
    return fn(db);
  });
  writeChain = run.catch(() => undefined);
  return run;
}

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.select<Settings[]>('SELECT * FROM settings WHERE id = 1 LIMIT 1;');
  if (!rows.length) {
    throw new Error('Settings row missing from database.');
  }
  return rows[0];
}

export async function updateSettings(
  patch: Partial<Omit<Settings, 'id' | 'created_at' | 'updated_at'>>
): Promise<Settings> {
  const db = await getDb();
  const keys = Object.keys(patch) as (keyof typeof patch)[];
  if (keys.length === 0) return getSettings();

  const setClauses = keys.map((k, idx) => `${String(k)} = $${idx + 1}`);
  setClauses.push(`updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`);

  const values = keys.map((k) => patch[k]);
  await db.execute(`UPDATE settings SET ${setClauses.join(', ')} WHERE id = 1;`, values);
  return getSettings();
}

export interface InitialSetupPayload {
  business_name: string;
  currency_code: string;
  currency_symbol: string;
  currency_decimals: number;
  symbol_position: 'before' | 'after';
  opening_cash_minor: number;
}

/**
 * Completes first-launch setup: saves business & currency settings and creates
 * the default "Cash Drawer" account atomically with an opening balance ledger entry if > 0.
 */
export async function completeInitialSetup(payload: InitialSetupPayload): Promise<Settings> {
  await runInTransaction(async (db) => {
    await db.execute(
      `UPDATE settings
       SET business_name = $1,
           currency_code = $2,
           currency_symbol = $3,
           currency_decimals = $4,
           symbol_position = $5,
           is_setup_complete = 1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = 1;`,
      [
        payload.business_name.trim() || 'My Business',
        payload.currency_code,
        payload.currency_symbol,
        payload.currency_decimals,
        payload.symbol_position,
      ]
    );

    const existingAccounts = await db.select<{ cnt: number }[]>(
      'SELECT COUNT(*) AS cnt FROM accounts WHERE deleted_at IS NULL;'
    );

    if ((existingAccounts[0]?.cnt ?? 0) === 0) {
      const openingMinor = Math.max(0, Math.trunc(payload.opening_cash_minor));
      const res = await db.execute(
        `INSERT INTO accounts (name, account_type, opening_balance_minor, current_balance_minor, is_default, is_active)
         VALUES ($1, 'cash', $2, $2, 1, 1);`,
        ['Cash Drawer', openingMinor]
      );

      if (openingMinor > 0 && res.lastInsertId) {
        const today = getLocalDateString();
        await db.execute(
          `INSERT INTO transactions (
            transaction_date, account_id, txn_type, direction, amount_minor,
            balance_after_minor, reference_type, reference_id, description
          ) VALUES ($1, $2, 'opening_balance', 'in', $3, $3, 'account', $2, 'Opening cash balance');`,
          [today, res.lastInsertId, openingMinor]
        );
      }
    }
  });

  return getSettings();
}

export async function getActiveAccounts(): Promise<Account[]> {
  const db = await getDb();
  return db.select<Account[]>(
    'SELECT * FROM accounts WHERE deleted_at IS NULL AND is_active = 1 ORDER BY is_default DESC, id ASC;'
  );
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const db = await getDb();
  const today = getLocalDateString();
  const monthStart = getMonthStartString();

  const [todayCashRows, monthExpenseRows, monthSalesRows, receivablesRows, balanceRows] =
    await Promise.all([
      db.select<{ cash_in: number; cash_out: number }[]>(
        `SELECT
           COALESCE(SUM(CASE WHEN direction = 'in' AND txn_type NOT IN ('transfer_in', 'opening_balance') THEN amount_minor ELSE 0 END), 0) AS cash_in,
           COALESCE(SUM(CASE WHEN direction = 'out' AND txn_type <> 'transfer_out' THEN amount_minor ELSE 0 END), 0) AS cash_out
         FROM transactions
         WHERE is_void = 0 AND transaction_date = $1;`,
        [today]
      ),
      db.select<{ total_exp: number }[]>(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total_exp
         FROM expenses
         WHERE is_void = 0 AND expense_date >= $1 AND expense_date <= $2;`,
        [monthStart, today]
      ),
      db.select<{ total_rev: number; total_cogs: number }[]>(
        `SELECT
           COALESCE(SUM(total_minor), 0) AS total_rev,
           COALESCE(SUM(cost_of_goods_minor), 0) AS total_cogs
         FROM sales
         WHERE is_void = 0 AND status <> 'draft' AND sale_date >= $1 AND sale_date <= $2;`,
        [monthStart, today]
      ),
      db.select<{ total_rec: number }[]>(
        `SELECT COALESCE(SUM(CASE WHEN current_balance_minor > 0 THEN current_balance_minor ELSE 0 END), 0) AS total_rec
         FROM clients
         WHERE deleted_at IS NULL;`
      ),
      db.select<{ total_bal: number }[]>(
        `SELECT COALESCE(SUM(current_balance_minor), 0) AS total_bal
         FROM accounts
         WHERE deleted_at IS NULL AND is_active = 1;`
      ),
    ]);

  const todayCashInMinor = todayCashRows[0]?.cash_in ?? 0;
  const todayCashOutMinor = todayCashRows[0]?.cash_out ?? 0;
  const monthlyRevenueMinor = monthSalesRows[0]?.total_rev ?? 0;
  const monthlyCogsMinor = monthSalesRows[0]?.total_cogs ?? 0;
  const monthlyExpensesMinor = monthExpenseRows[0]?.total_exp ?? 0;
  const monthlyNetProfitMinor = monthlyRevenueMinor - monthlyCogsMinor - monthlyExpensesMinor;
  const totalReceivablesMinor = receivablesRows[0]?.total_rec ?? 0;
  const totalBalanceMinor = balanceRows[0]?.total_bal ?? 0;

  return {
    todayCashInMinor,
    todayCashOutMinor,
    monthlyRevenueMinor,
    monthlyExpensesMinor,
    monthlyNetProfitMinor,
    totalReceivablesMinor,
    totalBalanceMinor,
  };
}

export async function getDailyCashFlow(days = 14): Promise<DailyCashFlowPoint[]> {
  const db = await getDb();
  const endDate = getLocalDateString();
  const startDate = getDaysAgoString(days - 1);

  const rows = await db.select<{ dt: string; cash_in: number; cash_out: number }[]>(
    `SELECT
       transaction_date AS dt,
       COALESCE(SUM(CASE WHEN direction = 'in' AND txn_type NOT IN ('transfer_in', 'opening_balance') THEN amount_minor ELSE 0 END), 0) AS cash_in,
       COALESCE(SUM(CASE WHEN direction = 'out' AND txn_type <> 'transfer_out' THEN amount_minor ELSE 0 END), 0) AS cash_out
     FROM transactions
     WHERE is_void = 0 AND transaction_date >= $1 AND transaction_date <= $2
     GROUP BY transaction_date
     ORDER BY transaction_date ASC;`,
    [startDate, endDate]
  );

  const map = new Map(rows.map((r) => [r.dt, r]));
  const points: DailyCashFlowPoint[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const dt = getDaysAgoString(i);
    const row = map.get(dt);
    points.push({
      date: dt,
      label: formatShortDate(dt),
      cashIn: row?.cash_in ?? 0,
      cashOut: row?.cash_out ?? 0,
    });
  }

  return points;
}

export async function getRecentTransactions(limit = 8): Promise<Transaction[]> {
  const db = await getDb();
  return db.select<Transaction[]>(
    `SELECT
       t.*,
       a.name AS account_name,
       c.name AS category_name,
       cl.name AS client_name
     FROM transactions t
     LEFT JOIN accounts a ON a.id = t.account_id
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN clients cl ON cl.id = t.client_id
     WHERE t.is_void = 0
     ORDER BY t.transaction_date DESC, t.id DESC
     LIMIT $1;`,
    [limit]
  );
}

export interface GlobalSearchResult {
  type: 'account' | 'client' | 'product' | 'sale';
  id: number;
  title: string;
  subtitle: string;
}

export async function searchGlobal(query: string): Promise<GlobalSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const db = await getDb();
  const pattern = `%${trimmed}%`;

  const [accounts, clients, products, sales] = await Promise.all([
    db.select<{ id: number; name: string; account_type: string }[]>(
      `SELECT id, name, account_type FROM accounts
       WHERE deleted_at IS NULL AND name LIKE $1 LIMIT 5;`,
      [pattern]
    ),
    db.select<{ id: number; name: string; phone: string }[]>(
      `SELECT id, name, phone FROM clients
       WHERE deleted_at IS NULL AND (name LIKE $1 OR phone LIKE $1) LIMIT 5;`,
      [pattern]
    ),
    db.select<{ id: number; name: string; sku: string }[]>(
      `SELECT id, name, sku FROM products
       WHERE deleted_at IS NULL AND (name LIKE $1 OR sku LIKE $1) LIMIT 5;`,
      [pattern]
    ),
    db.select<{ id: number; invoice_number: string; sale_date: string }[]>(
      `SELECT id, invoice_number, sale_date FROM sales
       WHERE is_void = 0 AND invoice_number LIKE $1 LIMIT 5;`,
      [pattern]
    ),
  ]);

  return [
    ...accounts.map((a) => ({
      type: 'account' as const,
      id: a.id,
      title: a.name,
      subtitle: `Account · ${a.account_type}`,
    })),
    ...clients.map((c) => ({
      type: 'client' as const,
      id: c.id,
      title: c.name,
      subtitle: c.phone ? `Client · ${c.phone}` : 'Client',
    })),
    ...products.map((p) => ({
      type: 'product' as const,
      id: p.id,
      title: p.name,
      subtitle: p.sku ? `Product · ${p.sku}` : 'Product',
    })),
    ...sales.map((s) => ({
      type: 'sale' as const,
      id: s.id,
      title: s.invoice_number,
      subtitle: `Invoice · ${s.sale_date}`,
    })),
  ];
}
