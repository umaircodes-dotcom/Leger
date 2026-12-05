import { getDb } from './db';
import { getLocalDateString } from './dates';
import type { Transaction } from '../types/models';

export interface ProfitAndLossReport {
  grossSalesMinor: number;
  salesReturnsMinor: number;
  netSalesMinor: number;
  cogsMinor: number;
  grossProfitMinor: number;
  expensesByCategory: { category_name: string; color: string; total_minor: number }[];
  totalExpensesMinor: number;
  netProfitMinor: number;
}

export async function getProfitAndLoss(
  startDate: string,
  endDate: string
): Promise<ProfitAndLossReport> {
  const db = await getDb();

  const [salesRows, returnRows, expenseRows] = await Promise.all([
    db.select<{ gross_sales: number; cogs: number }[]>(
      `SELECT
         COALESCE(SUM(total_minor), 0) AS gross_sales,
         COALESCE(SUM(cost_of_goods_minor), 0) AS cogs
       FROM sales
       WHERE is_void = 0 AND status <> 'draft'
         AND sale_date >= $1 AND sale_date <= $2;`,
      [startDate, endDate]
    ),
    db.select<{ returns_total: number }[]>(
      `SELECT COALESCE(SUM(total_minor), 0) AS returns_total
       FROM credit_notes
       WHERE is_void = 0 AND return_date >= $1 AND return_date <= $2;`,
      [startDate, endDate]
    ),
    db.select<{ category_name: string; color: string; total_minor: number }[]>(
      `SELECT
         c.name AS category_name,
         c.color AS color,
         COALESCE(SUM(e.amount_minor), 0) AS total_minor
       FROM expenses e
       JOIN categories c ON c.id = e.category_id
       WHERE e.is_void = 0 AND e.expense_date >= $1 AND e.expense_date <= $2
       GROUP BY c.id, c.name, c.color
       ORDER BY total_minor DESC;`,
      [startDate, endDate]
    ),
  ]);

  const grossSalesMinor = salesRows[0]?.gross_sales ?? 0;
  const salesReturnsMinor = returnRows[0]?.returns_total ?? 0;
  const netSalesMinor = grossSalesMinor - salesReturnsMinor;
  const cogsMinor = salesRows[0]?.cogs ?? 0;
  const grossProfitMinor = netSalesMinor - cogsMinor;
  const totalExpensesMinor = expenseRows.reduce((s, r) => s + r.total_minor, 0);
  const netProfitMinor = grossProfitMinor - totalExpensesMinor;

  return {
    grossSalesMinor,
    salesReturnsMinor,
    netSalesMinor,
    cogsMinor,
    grossProfitMinor,
    expensesByCategory: expenseRows,
    totalExpensesMinor,
    netProfitMinor,
  };
}

export async function getDayBookTransactions(
  startDate: string,
  endDate: string,
  accountId?: number | null
): Promise<Transaction[]> {
  const db = await getDb();
  const conds = ['t.is_void = 0', 't.transaction_date >= $1', 't.transaction_date <= $2'];
  const params: unknown[] = [startDate, endDate];

  if (accountId) {
    params.push(accountId);
    conds.push(`t.account_id = $${params.length}`);
  }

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
     WHERE ${conds.join(' AND ')}
     ORDER BY t.transaction_date ASC, t.id ASC;`,
    params
  );
}

export interface ClientAgingRow {
  client_id: number;
  client_name: string;
  company_name: string;
  phone: string;
  total_receivable_minor: number;
  current_0_30_minor: number;
  days_31_60_minor: number;
  days_61_90_minor: number;
  days_over_90_minor: number;
}

export async function getReceivablesAging(): Promise<ClientAgingRow[]> {
  const db = await getDb();
  const today = getLocalDateString();
  const todayMs = new Date(`${today}T00:00:00`).getTime();

  const clients = await db.select<
    { id: number; name: string; company_name: string; phone: string; current_balance_minor: number }[]
  >(
    `SELECT id, name, company_name, phone, current_balance_minor
     FROM clients
     WHERE deleted_at IS NULL AND current_balance_minor > 0
     ORDER BY current_balance_minor DESC;`
  );

  const openSales = await db.select<
    { client_id: number; sale_date: string; due_date: string | null; total_minor: number; paid_minor: number }[]
  >(
    `SELECT client_id, sale_date, due_date, total_minor, paid_minor
     FROM sales
     WHERE is_void = 0 AND status IN ('unpaid', 'partial') AND client_id IS NOT NULL;`
  );

  const salesByClient = new Map<number, typeof openSales>();
  for (const s of openSales) {
    const arr = salesByClient.get(s.client_id) ?? [];
    arr.push(s);
    salesByClient.set(s.client_id, arr);
  }

  return clients.map((c) => {
    let current0_30 = 0;
    let d31_60 = 0;
    let d61_90 = 0;
    let over90 = 0;

    const invs = salesByClient.get(c.id) ?? [];
    let allocated = 0;

    for (const inv of invs) {
      const rem = Math.max(0, inv.total_minor - inv.paid_minor);
      if (rem === 0) continue;
      allocated += rem;
      const refDate = inv.due_date || inv.sale_date;
      const refMs = new Date(`${refDate}T00:00:00`).getTime();
      const ageDays = Math.max(0, Math.floor((todayMs - refMs) / 86400000));

      if (ageDays <= 30) current0_30 += rem;
      else if (ageDays <= 60) d31_60 += rem;
      else if (ageDays <= 90) d61_90 += rem;
      else over90 += rem;
    }

    // Any remaining opening balance not tied to an invoice goes into 0-30
    const unallocated = Math.max(0, c.current_balance_minor - allocated);
    current0_30 += unallocated;

    return {
      client_id: c.id,
      client_name: c.name,
      company_name: c.company_name,
      phone: c.phone,
      total_receivable_minor: c.current_balance_minor,
      current_0_30_minor: current0_30,
      days_31_60_minor: d31_60,
      days_61_90_minor: d61_90,
      days_over_90_minor: over90,
    };
  });
}
