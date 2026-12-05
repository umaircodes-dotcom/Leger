export type ThemeMode = 'light' | 'dark' | 'system';
export type AppLanguage = 'en' | 'ur' | 'ur-Latn' | 'ar';
export type AccentColor =
  | 'slate'
  | 'indigo'
  | 'blue'
  | 'emerald'
  | 'teal'
  | 'violet'
  | 'amber'
  | 'rose';
export type SymbolPosition = 'before' | 'after';
export type AccountType = 'cash' | 'bank' | 'wallet' | 'other';
export type CategoryType = 'expense' | 'income';
export type SaleStatus = 'draft' | 'unpaid' | 'partial' | 'paid' | 'void';
export type TransactionType =
  | 'opening_balance'
  | 'sale_payment'
  | 'expense'
  | 'supplier_payment'
  | 'transfer_out'
  | 'transfer_in'
  | 'sales_return'
  | 'adjustment'
  | 'reversal';
export type TransactionDirection = 'in' | 'out';

export interface Settings {
  id: number;
  business_name: string;
  business_phone: string;
  business_email: string;
  business_address: string;
  tax_registration_no: string;
  currency_code: string;
  currency_symbol: string;
  currency_decimals: number;
  symbol_position: SymbolPosition;
  thousand_separator: string;
  decimal_separator: string;
  theme: ThemeMode;
  accent_color: AccentColor;
  language: AppLanguage;
  fiscal_year_start_month: number;
  invoice_prefix: string;
  next_invoice_number: number;
  is_setup_complete: number;
  auto_backup_enabled: number;
  auto_backup_retention: number;
  auto_backup_dir: string;
  last_auto_backup_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: number;
  name: string;
  account_type: AccountType;
  account_number: string;
  opening_balance_minor: number;
  current_balance_minor: number;
  is_default: number;
  is_active: number;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Category {
  id: number;
  name: string;
  type: CategoryType;
  color: string;
  is_system: number;
  created_at: string;
  deleted_at: string | null;
}

export interface Client {
  id: number;
  name: string;
  company_name: string;
  phone: string;
  email: string;
  address: string;
  tax_id: string;
  opening_balance_minor: number;
  current_balance_minor: number;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Supplier {
  id: number;
  name: string;
  company_name: string;
  phone: string;
  email: string;
  address: string;
  tax_id: string;
  opening_balance_minor: number;
  current_balance_minor: number;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  unit: string;
  cost_price_minor: number;
  selling_price_minor: number;
  tax_rate_bps: number;
  gauge: string;
  thickness_mm: string;
  weight_milli: number;
  weight_unit: string;
  is_service: number;
  is_active: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Transaction {
  id: number;
  transaction_date: string;
  account_id: number;
  txn_type: TransactionType;
  direction: TransactionDirection;
  amount_minor: number;
  balance_after_minor: number;
  reference_type: string | null;
  reference_id: number | null;
  client_id: number | null;
  supplier_id: number | null;
  category_id: number | null;
  description: string;
  is_void: number;
  reversed_transaction_id: number | null;
  created_at: string;
  // Optional joined fields for UI display
  account_name?: string;
  category_name?: string;
  client_name?: string;
}

export interface Expense {
  id: number;
  category_id: number;
  account_id: number;
  expense_date: string;
  vendor_name: string;
  description: string;
  amount_minor: number;
  receipt_path: string | null;
  reference_no: string;
  is_void: number;
  void_reason: string | null;
  voided_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined display fields
  category_name?: string;
  category_color?: string;
  account_name?: string;
}

export interface Transfer {
  id: number;
  from_account_id: number;
  to_account_id: number;
  amount_minor: number;
  transfer_date: string;
  notes: string;
  is_void: number;
  void_reason: string | null;
  voided_at: string | null;
  created_at: string;
  // Joined display fields
  from_account_name?: string;
  to_account_name?: string;
}

export interface CashReconciliation {
  id: number;
  account_id: number;
  reconciliation_date: string;
  expected_balance_minor: number;
  counted_balance_minor: number;
  variance_minor: number;
  notes: string;
  created_at: string;
  account_name?: string;
}

export interface Sale {
  id: number;
  invoice_number: string;
  client_id: number | null;
  sale_date: string;
  due_date: string | null;
  subtotal_minor: number;
  discount_minor: number;
  tax_minor: number;
  total_minor: number;
  paid_minor: number;
  cost_of_goods_minor: number;
  status: SaleStatus;
  notes: string;
  is_void: number;
  void_reason: string | null;
  voided_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  client_name?: string;
}

export interface SaleItem {
  id: number;
  sale_id: number;
  product_id: number | null;
  description: string;
  quantity_milli: number;
  unit_cost_minor: number;
  unit_price_minor: number;
  discount_minor: number;
  tax_rate_bps: number;
  tax_minor: number;
  line_total_minor: number;
}

export interface ClientLedgerEntry {
  id: string;
  date: string;
  type: 'opening' | 'invoice' | 'payment' | 'credit_note' | 'void';
  reference: string;
  description: string;
  debit_minor: number;
  credit_minor: number;
  running_balance_minor: number;
}

export type PurchaseStatus = 'unpaid' | 'partial' | 'paid' | 'void';

export interface Purchase {
  id: number;
  bill_number: string;
  supplier_id: number;
  purchase_date: string;
  due_date: string | null;
  subtotal_minor: number;
  discount_minor: number;
  tax_minor: number;
  total_minor: number;
  paid_minor: number;
  status: PurchaseStatus;
  notes: string;
  is_void: number;
  void_reason: string | null;
  voided_at: string | null;
  created_at: string;
  updated_at: string;
  supplier_name?: string;
}

export interface PurchaseItem {
  id: number;
  purchase_id: number;
  product_id: number | null;
  description: string;
  quantity_milli: number;
  unit_cost_minor: number;
  tax_minor: number;
  line_total_minor: number;
}

export interface CreditNote {
  id: number;
  credit_note_number: string;
  sale_id: number | null;
  client_id: number;
  account_id: number | null;
  return_date: string;
  total_minor: number;
  refunded_minor: number;
  reason: string;
  is_void: number;
  void_reason: string | null;
  voided_at: string | null;
  created_at: string;
  client_name?: string;
  invoice_number?: string;
  account_name?: string;
}

export interface SupplierLedgerEntry {
  id: string;
  date: string;
  type: 'opening' | 'bill' | 'payment';
  reference: string;
  description: string;
  credit_minor: number;
  debit_minor: number;
  running_balance_minor: number;
}

export interface DashboardMetrics {
  todayCashInMinor: number;
  todayCashOutMinor: number;
  monthlyRevenueMinor: number;
  monthlyExpensesMinor: number;
  monthlyNetProfitMinor: number;
  totalReceivablesMinor: number;
  totalBalanceMinor: number;
}

export interface DailyCashFlowPoint {
  date: string;
  label: string;
  cashIn: number;
  cashOut: number;
}

export type AppRoute =
  | 'dashboard'
  | 'accounts'
  | 'expenses'
  | 'clients'
  | 'products'
  | 'sales'
  | 'suppliers'
  | 'reports'
  | 'settings';
