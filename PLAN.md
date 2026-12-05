# Leger — Offline-First Business Account Management Desktop App

> **Architecture & Database Implementation Plan**
> Stack: **Tauri v2** · **React** · **TypeScript** · **Tailwind CSS** · **SQLite (`@tauri-apps/plugin-sql`)** · **Lucide React** · **Recharts**
> Primary Target: **Windows (`.exe` / `.msi`)** · Development Host: **macOS**

---

## 0. Current Workspace Inspection

- Inspected `/Users/macroom/Documents/Leger`: the directory is currently empty (no `package.json`, `src/`, or `src-tauri/` exists yet).
- **Phase 1 Step 1** will scaffold the Tauri v2 + React + TypeScript + Vite project in this directory, configure cross-platform path APIs (`appDataDir`, `join`), and set up Windows (`Ctrl+*`) + macOS (`Cmd+*`) keyboard shortcut bindings.

---

## 1. Exact Folder & File Architecture

```text
Leger/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── PLAN.md
├── src/
│   ├── main.tsx                          # React entry point
│   ├── App.tsx                           # Root router/view switcher, Theme & Setup gate
│   ├── index.css                         # Tailwind CSS v4 import, theme tokens, tabular-nums utilities
│   ├── types/
│   │   ├── models.ts                     # TypeScript interfaces matching SQLite tables
│   │   ├── ledger.ts                     # Transaction types, directions, void/reversal DTOs
│   │   └── reports.ts                    # P&L, Day Book, Aging, Reconciliation types
│   ├── lib/
│   │   ├── db.ts                         # Tauri SQLite singleton, path via appDataDir + join, atomic tx helper
│   │   ├── migrations.ts                 # Versioned SQLite schema & seed migrations
│   │   ├── currency.ts                   # Integer minor-unit math, formatting, safe decimal-to-int parser
│   │   ├── dates.ts                      # ISO-8601 local date/timestamp helpers & range presets
│   │   ├── shortcuts.ts                  # Cross-platform Ctrl/Cmd shortcut registry (Ctrl+N, Ctrl+K, Esc, Enter)
│   │   ├── paths.ts                      # Cross-platform Tauri path helpers (receipts, backups)
│   │   └── export.ts                     # Phase 5: CSV/Excel & A4 PDF export helpers
│   ├── context/
│   │   └── AppContext.tsx                # Global settings, currency config, theme, active modals, refresh triggers
│   ├── hooks/
│   │   ├── useKeyboardShortcuts.ts       # Global shortcut listener hook
│   │   ├── useCurrency.ts                # Formatting & parsing bound to current settings
│   │   └── useDebounce.ts                # Search input debouncing
│   ├── components/
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Select.tsx
│   │   │   ├── Modal.tsx                 # Supports Esc to close, Enter to submit
│   │   │   ├── DataTable.tsx             # Dense scannable table with tabular-nums alignment
│   │   │   ├── Badge.tsx
│   │   │   ├── MoneyDisplay.tsx          # Enforces font-variant-numeric: tabular-nums
│   │   │   ├── MoneyInput.tsx            # Converts user decimal input cleanly into INTEGER minor units
│   │   │   ├── ConfirmVoidModal.tsx      # Soft-delete / void confirmation with required reason
│   │   │   └── EmptyState.tsx
│   │   ├── layout/
│   │   │   ├── AppShell.tsx              # Fixed collapsible left sidebar + top bar + main content
│   │   │   ├── Sidebar.tsx               # Navigation links + collapse toggle
│   │   │   ├── TopBar.tsx                # Global Search trigger (Ctrl+K), Quick Expense, Quick Sale, Theme toggle
│   │   │   └── CommandPalette.tsx        # Ctrl+K / Cmd+K global search across clients, invoices, products, accounts
│   │   ├── onboarding/
│   │   │   └── SetupModal.tsx            # First-launch business name, currency (PKR/USD/EUR/custom), opening cash
│   │   ├── dashboard/
│   │   │   ├── KpiCard.tsx               # Today's Cash In/Out, Monthly Net Profit, Receivables, Balances
│   │   │   ├── CashFlowChart.tsx         # Recharts area/bar chart (Cash In vs Cash Out)
│   │   │   ├── AccountBalancesCard.tsx   # Live balances across Cash Drawer, Banks, Wallets
│   │   │   └── RecentTransactionsCard.tsx
│   │   ├── accounts/
│   │   │   ├── AccountModal.tsx          # Create/edit payment account
│   │   │   ├── TransferModal.tsx         # Account-to-account transfer (excluded from P&L)
│   │   │   └── AccountLedgerDrawer.tsx   # Running balance history for a single account
│   │   ├── expenses/
│   │   │   ├── ExpenseModal.tsx          # Quick Add / Edit expense + optional receipt attachment path
│   │   │   ├── CategoryManagerModal.tsx  # Custom expense/income categories
│   │   │   └── CashReconciliationView.tsx# Day-End Cash Reconciliation (expected vs counted)
│   │   ├── clients/
│   │   │   ├── ClientModal.tsx           # Create/edit client + opening balance
│   │   │   └── ClientLedgerView.tsx      # Dedicated Client Ledger (invoices, payments, credit notes, running balance)
│   │   ├── products/
│   │   │   └── ProductModal.tsx          # Cost price, selling price, tax bps, service/goods toggle
│   │   ├── sales/
│   │   │   ├── InvoiceBuilder.tsx        # Itemized lines, discounts, taxes, partial/full payment
│   │   │   ├── InvoicePrintModal.tsx     # Clean printable A4 PDF invoice preview
│   │   │   ├── SalePaymentModal.tsx      # Record payment against an existing unpaid/partial invoice
│   │   │   └── CreditNoteModal.tsx       # Phase 4: Sales return / credit note
│   │   ├── suppliers/
│   │   │   ├── SupplierModal.tsx         # Create/edit supplier + opening payable
│   │   │   ├── PurchaseBillModal.tsx     # Record supplier purchase bill
│   │   │   ├── SupplierPaymentModal.tsx  # Record payment to supplier
│   │   │   └── SupplierLedgerView.tsx    # Dedicated Supplier Payable Ledger
│   │   ├── reports/
│   │   │   ├── ProfitAndLossView.tsx     # Date-filtered P&L (excludes transfers)
│   │   │   ├── DayBookView.tsx           # Daily Cashbook (Day Book)
│   │   │   ├── ExpenseBreakdownView.tsx  # Category breakdown chart + table
│   │   │   └── ReceivablesAgingView.tsx  # Client receivables & aging buckets
│   │   └── settings/
│   │       ├── GeneralSettings.tsx       # Business info, currency, theme
│   │       └── BackupRestorePanel.tsx    # Phase 5: Export/import .db snapshot via Tauri dialog/fs
│   └── pages/
│       ├── DashboardPage.tsx
│       ├── AccountsPage.tsx
│       ├── ExpensesPage.tsx
│       ├── ClientsPage.tsx
│       ├── ProductsPage.tsx
│       ├── SalesPage.tsx
│       ├── SuppliersPage.tsx
│       ├── ReportsPage.tsx
│       └── SettingsPage.tsx
└── src-tauri/
    ├── Cargo.toml                        # Rust dependencies & Tauri plugins
    ├── build.rs
    ├── tauri.conf.json                   # Window config, bundle targets (nsis/msi for Windows), app identifier
    ├── capabilities/
    │   └── default.json                  # Permissions for sql, dialog, fs, core
    ├── icons/                            # App icons (.ico for Windows, .icns for macOS, .png)
    └── src/
        ├── main.rs                       # Windows subsystem entry point
        └── lib.rs                        # Tauri builder, plugin registration (sql, dialog, fs)
```

---

## 2. Complete SQLite Schema (`CREATE TABLE`, Foreign Keys & Indexes)

### Financial & Integrity Conventions
1. **Zero Floating-Point Math**: Every monetary column uses `INTEGER` in the smallest currency unit (e.g., `100` = `1.00`, `15050` = `150.50`).
2. **Basis Points & Milli-Units**: Tax rates use basis points (`tax_rate_bps INTEGER`, e.g., `1700` = `17.00%`). Quantities use milli-units (`quantity_milli INTEGER`, e.g., `1000` = `1.000`, `1500` = `1.500`).
3. **Soft Deletes & Reversals**: No financial record is ever hard-deleted. Entities use `deleted_at TEXT` (ISO-8601) and financial documents/entries use `is_void INTEGER NOT NULL DEFAULT 0` + `void_reason` + `voided_at` + reversing entries in `transactions`.
4. **Unified Ledger**: Every money movement writes atomically to `transactions` and updates the corresponding `accounts.current_balance_minor` (and `clients.current_balance_minor` / `suppliers.current_balance_minor` where applicable) inside a single SQLite transaction.

```sql
PRAGMA foreign_keys = ON;

-- 1. Application & Currency Settings (single-row config table, id = 1)
CREATE TABLE IF NOT EXISTS settings (
    id                      INTEGER PRIMARY KEY CHECK (id = 1),
    business_name           TEXT    NOT NULL DEFAULT 'My Business',
    business_phone          TEXT    NOT NULL DEFAULT '',
    business_email          TEXT    NOT NULL DEFAULT '',
    business_address        TEXT    NOT NULL DEFAULT '',
    tax_registration_no     TEXT    NOT NULL DEFAULT '',
    currency_code           TEXT    NOT NULL DEFAULT 'USD',
    currency_symbol         TEXT    NOT NULL DEFAULT '$',
    currency_decimals       INTEGER NOT NULL DEFAULT 2 CHECK (currency_decimals IN (0, 2, 3)),
    symbol_position         TEXT    NOT NULL DEFAULT 'before' CHECK (symbol_position IN ('before', 'after')),
    thousand_separator      TEXT    NOT NULL DEFAULT ',',
    decimal_separator       TEXT    NOT NULL DEFAULT '.',
    theme                   TEXT    NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
    fiscal_year_start_month INTEGER NOT NULL DEFAULT 1 CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
    invoice_prefix          TEXT    NOT NULL DEFAULT 'INV-',
    next_invoice_number     INTEGER NOT NULL DEFAULT 1,
    is_setup_complete       INTEGER NOT NULL DEFAULT 0 CHECK (is_setup_complete IN (0, 1)),
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 2. Payment Accounts (Cash Drawer, Bank Accounts, Digital Wallets)
CREATE TABLE IF NOT EXISTS accounts (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    name                    TEXT    NOT NULL,
    account_type            TEXT    NOT NULL CHECK (account_type IN ('cash', 'bank', 'wallet', 'other')),
    account_number          TEXT    NOT NULL DEFAULT '',
    opening_balance_minor   INTEGER NOT NULL DEFAULT 0,
    current_balance_minor   INTEGER NOT NULL DEFAULT 0,
    is_default              INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    is_active               INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    notes                   TEXT    NOT NULL DEFAULT '',
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    deleted_at              TEXT
);

-- 3. Categories (Expense & Income)
CREATE TABLE IF NOT EXISTS categories (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    name                    TEXT    NOT NULL,
    type                    TEXT    NOT NULL CHECK (type IN ('expense', 'income')),
    color                   TEXT    NOT NULL DEFAULT '#64748b',
    is_system               INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    deleted_at              TEXT
);

-- 4. Clients (Receivables CRM)
CREATE TABLE IF NOT EXISTS clients (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    name                    TEXT    NOT NULL,
    company_name            TEXT    NOT NULL DEFAULT '',
    phone                   TEXT    NOT NULL DEFAULT '',
    email                   TEXT    NOT NULL DEFAULT '',
    address                 TEXT    NOT NULL DEFAULT '',
    tax_id                  TEXT    NOT NULL DEFAULT '',
    opening_balance_minor   INTEGER NOT NULL DEFAULT 0,
    current_balance_minor   INTEGER NOT NULL DEFAULT 0,
    notes                   TEXT    NOT NULL DEFAULT '',
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    deleted_at              TEXT
);

-- 5. Suppliers (Payables)
CREATE TABLE IF NOT EXISTS suppliers (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    name                    TEXT    NOT NULL,
    company_name            TEXT    NOT NULL DEFAULT '',
    phone                   TEXT    NOT NULL DEFAULT '',
    email                   TEXT    NOT NULL DEFAULT '',
    address                 TEXT    NOT NULL DEFAULT '',
    tax_id                  TEXT    NOT NULL DEFAULT '',
    opening_balance_minor   INTEGER NOT NULL DEFAULT 0,
    current_balance_minor   INTEGER NOT NULL DEFAULT 0,
    notes                   TEXT    NOT NULL DEFAULT '',
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    deleted_at              TEXT
);

-- 6. Products & Services Catalog
CREATE TABLE IF NOT EXISTS products (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    sku                     TEXT    NOT NULL DEFAULT '',
    name                    TEXT    NOT NULL,
    description             TEXT    NOT NULL DEFAULT '',
    unit                    TEXT    NOT NULL DEFAULT 'pcs',
    cost_price_minor        INTEGER NOT NULL DEFAULT 0 CHECK (cost_price_minor >= 0),
    selling_price_minor     INTEGER NOT NULL DEFAULT 0 CHECK (selling_price_minor >= 0),
    tax_rate_bps            INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bps >= 0),
    is_service              INTEGER NOT NULL DEFAULT 0 CHECK (is_service IN (0, 1)),
    is_active               INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    deleted_at              TEXT
);

-- 7. Sales / Invoices
CREATE TABLE IF NOT EXISTS sales (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number          TEXT    NOT NULL UNIQUE,
    client_id               INTEGER REFERENCES clients(id) ON DELETE RESTRICT,
    sale_date               TEXT    NOT NULL,
    due_date                TEXT,
    subtotal_minor          INTEGER NOT NULL DEFAULT 0,
    discount_minor          INTEGER NOT NULL DEFAULT 0,
    tax_minor               INTEGER NOT NULL DEFAULT 0,
    total_minor             INTEGER NOT NULL DEFAULT 0,
    paid_minor              INTEGER NOT NULL DEFAULT 0,
    cost_of_goods_minor     INTEGER NOT NULL DEFAULT 0,
    status                  TEXT    NOT NULL DEFAULT 'unpaid' CHECK (status IN ('draft', 'unpaid', 'partial', 'paid', 'void')),
    notes                   TEXT    NOT NULL DEFAULT '',
    is_void                 INTEGER NOT NULL DEFAULT 0 CHECK (is_void IN (0, 1)),
    void_reason             TEXT,
    voided_at               TEXT,
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 8. Sale Line Items
CREATE TABLE IF NOT EXISTS sale_items (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id                 INTEGER NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
    product_id              INTEGER REFERENCES products(id) ON DELETE RESTRICT,
    description             TEXT    NOT NULL,
    quantity_milli          INTEGER NOT NULL DEFAULT 1000 CHECK (quantity_milli > 0),
    unit_cost_minor         INTEGER NOT NULL DEFAULT 0,
    unit_price_minor        INTEGER NOT NULL DEFAULT 0,
    discount_minor          INTEGER NOT NULL DEFAULT 0,
    tax_rate_bps            INTEGER NOT NULL DEFAULT 0,
    tax_minor               INTEGER NOT NULL DEFAULT 0,
    line_total_minor        INTEGER NOT NULL DEFAULT 0
);

-- 9. Daily & Business Expenses
CREATE TABLE IF NOT EXISTS expenses (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id             INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    account_id              INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    expense_date            TEXT    NOT NULL,
    vendor_name             TEXT    NOT NULL DEFAULT '',
    description             TEXT    NOT NULL DEFAULT '',
    amount_minor            INTEGER NOT NULL CHECK (amount_minor > 0),
    receipt_path            TEXT,
    reference_no            TEXT    NOT NULL DEFAULT '',
    is_void                 INTEGER NOT NULL DEFAULT 0 CHECK (is_void IN (0, 1)),
    void_reason             TEXT,
    voided_at               TEXT,
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 10. Account-to-Account Transfers (Excluded from P&L)
CREATE TABLE IF NOT EXISTS transfers (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    from_account_id         INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    to_account_id           INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    amount_minor            INTEGER NOT NULL CHECK (amount_minor > 0),
    transfer_date           TEXT    NOT NULL,
    notes                   TEXT    NOT NULL DEFAULT '',
    is_void                 INTEGER NOT NULL DEFAULT 0 CHECK (is_void IN (0, 1)),
    void_reason             TEXT,
    voided_at               TEXT,
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CHECK (from_account_id <> to_account_id)
);

-- 11. Day-End Cash Reconciliation (Phase 2)
CREATE TABLE IF NOT EXISTS cash_reconciliations (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id              INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    reconciliation_date     TEXT    NOT NULL,
    expected_balance_minor  INTEGER NOT NULL,
    counted_balance_minor   INTEGER NOT NULL,
    variance_minor          INTEGER NOT NULL,
    notes                   TEXT    NOT NULL DEFAULT '',
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 12. Supplier Purchase Bills (Phase 4)
CREATE TABLE IF NOT EXISTS purchases (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    bill_number             TEXT    NOT NULL,
    supplier_id             INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    purchase_date           TEXT    NOT NULL,
    due_date                TEXT,
    subtotal_minor          INTEGER NOT NULL DEFAULT 0,
    discount_minor          INTEGER NOT NULL DEFAULT 0,
    tax_minor               INTEGER NOT NULL DEFAULT 0,
    total_minor             INTEGER NOT NULL DEFAULT 0,
    paid_minor              INTEGER NOT NULL DEFAULT 0,
    status                  TEXT    NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'void')),
    notes                   TEXT    NOT NULL DEFAULT '',
    is_void                 INTEGER NOT NULL DEFAULT 0 CHECK (is_void IN (0, 1)),
    void_reason             TEXT,
    voided_at               TEXT,
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS purchase_items (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    purchase_id             INTEGER NOT NULL REFERENCES purchases(id) ON DELETE RESTRICT,
    product_id              INTEGER REFERENCES products(id) ON DELETE RESTRICT,
    description             TEXT    NOT NULL,
    quantity_milli          INTEGER NOT NULL DEFAULT 1000 CHECK (quantity_milli > 0),
    unit_cost_minor         INTEGER NOT NULL DEFAULT 0,
    tax_minor               INTEGER NOT NULL DEFAULT 0,
    line_total_minor        INTEGER NOT NULL DEFAULT 0
);

-- 13. Sales Returns / Credit Notes (Phase 4)
CREATE TABLE IF NOT EXISTS credit_notes (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    credit_note_number      TEXT    NOT NULL UNIQUE,
    sale_id                 INTEGER REFERENCES sales(id) ON DELETE RESTRICT,
    client_id               INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    account_id              INTEGER REFERENCES accounts(id) ON DELETE RESTRICT,
    return_date             TEXT    NOT NULL,
    total_minor             INTEGER NOT NULL CHECK (total_minor > 0),
    refunded_minor          INTEGER NOT NULL DEFAULT 0,
    reason                  TEXT    NOT NULL DEFAULT '',
    is_void                 INTEGER NOT NULL DEFAULT 0 CHECK (is_void IN (0, 1)),
    void_reason             TEXT,
    voided_at               TEXT,
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 14. Unified Central Transactions Ledger (Every money movement)
CREATE TABLE IF NOT EXISTS transactions (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_date        TEXT    NOT NULL,
    account_id              INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    txn_type                TEXT    NOT NULL CHECK (
                                txn_type IN (
                                    'opening_balance',
                                    'sale_payment',
                                    'expense',
                                    'supplier_payment',
                                    'transfer_out',
                                    'transfer_in',
                                    'sales_return',
                                    'adjustment',
                                    'reversal'
                                )
                            ),
    direction               TEXT    NOT NULL CHECK (direction IN ('in', 'out')),
    amount_minor            INTEGER NOT NULL CHECK (amount_minor > 0),
    balance_after_minor     INTEGER NOT NULL,
    reference_type          TEXT    CHECK (reference_type IN ('sale', 'expense', 'transfer', 'purchase', 'credit_note', 'client', 'supplier', 'account')),
    reference_id            INTEGER,
    client_id               INTEGER REFERENCES clients(id) ON DELETE RESTRICT,
    supplier_id             INTEGER REFERENCES suppliers(id) ON DELETE RESTRICT,
    category_id             INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
    description             TEXT    NOT NULL DEFAULT '',
    is_void                 INTEGER NOT NULL DEFAULT 0 CHECK (is_void IN (0, 1)),
    reversed_transaction_id INTEGER REFERENCES transactions(id) ON DELETE RESTRICT,
    created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_accounts_active_deleted
    ON accounts(is_active, deleted_at);

CREATE INDEX IF NOT EXISTS idx_categories_type_deleted
    ON categories(type, deleted_at);

CREATE INDEX IF NOT EXISTS idx_clients_name_deleted
    ON clients(name, deleted_at);

CREATE INDEX IF NOT EXISTS idx_suppliers_name_deleted
    ON suppliers(name, deleted_at);

CREATE INDEX IF NOT EXISTS idx_products_name_sku_deleted
    ON products(name, sku, deleted_at);

CREATE INDEX IF NOT EXISTS idx_sales_client_date_void
    ON sales(client_id, sale_date, is_void);

CREATE INDEX IF NOT EXISTS idx_sales_status_due
    ON sales(status, due_date) WHERE is_void = 0;

CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id
    ON sale_items(sale_id);

CREATE INDEX IF NOT EXISTS idx_expenses_date_cat_void
    ON expenses(expense_date, category_id, is_void);

CREATE INDEX IF NOT EXISTS idx_expenses_account_id
    ON expenses(account_id);

CREATE INDEX IF NOT EXISTS idx_transfers_date_void
    ON transfers(transfer_date, is_void);

CREATE INDEX IF NOT EXISTS idx_purchases_supplier_date_void
    ON purchases(supplier_id, purchase_date, is_void);

CREATE INDEX IF NOT EXISTS idx_credit_notes_client_sale
    ON credit_notes(client_id, sale_id, is_void);

CREATE INDEX IF NOT EXISTS idx_transactions_date_void
    ON transactions(transaction_date, is_void);

CREATE INDEX IF NOT EXISTS idx_transactions_account_date
    ON transactions(account_id, transaction_date);

CREATE INDEX IF NOT EXISTS idx_transactions_reference
    ON transactions(reference_type, reference_id);

CREATE INDEX IF NOT EXISTS idx_transactions_client_id
    ON transactions(client_id) WHERE client_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_supplier_id
    ON transactions(supplier_id) WHERE supplier_id IS NOT NULL;
```

---

## 3. Exact Packages & Tauri Plugins to Install in Phase 1

### A. Project Scaffolding (Empty Directory)
```bash
npm create tauri-app@latest . -- --template react-ts --manager npm
```

### B. Frontend npm Packages
| Package | Purpose |
|---|---|
| `@tauri-apps/api` | Cross-platform path APIs (`appDataDir`, `join`), window/core APIs |
| `@tauri-apps/plugin-sql` | Local SQLite database access from React/TypeScript |
| `@tauri-apps/plugin-dialog` | Native OS file/folder picker (receipts, `.db` backup/restore) |
| `@tauri-apps/plugin-fs` | Cross-platform file read/write/copy for receipts & backups |
| `tailwindcss` + `@tailwindcss/vite` | Utility-first styling, Light/Dark mode, crisp 1px borders |
| `lucide-react` | Minimalist desktop iconography |
| `recharts` | Dashboard cashflow & expense breakdown charts |

Install command (Phase 1):
```bash
npm install @tauri-apps/plugin-sql @tauri-apps/plugin-dialog @tauri-apps/plugin-fs lucide-react recharts
npm install -D tailwindcss @tailwindcss/vite
```

### C. Tauri Rust Plugins (`src-tauri/Cargo.toml`)
| Crate | Features / Version | Purpose |
|---|---|---|
| `tauri-plugin-sql` | `v2`, `features = ["sqlite"]` | SQLite driver & connection pool |
| `tauri-plugin-dialog` | `v2` | Native file dialogs |
| `tauri-plugin-fs` | `v2` | Sandboxed filesystem access |

### D. Tauri Capabilities (`src-tauri/capabilities/default.json`)
Enable permissions:
- `core:default`
- `sql:default`, `sql:allow-load`, `sql:allow-execute`, `sql:allow-select`, `sql:allow-close`
- `dialog:default`
- `fs:default`

---

## 4. Five-Phase Delivery Roadmap

1. **Phase 1 — Foundation, Database & Dashboard Shell**: Scaffold Tauri v2 + React + TS + Tailwind v4, initialize SQLite via `appDataDir` + `join` with automatic migrations & default seed categories, build `AppShell` (collapsible sidebar, top quick-action bar, `Ctrl+K`/`Cmd+K` search modal, theme toggle, first-launch business/currency `SetupModal`), and wire live Dashboard KPIs + Cash Flow chart.
2. **Phase 2 — Accounts, Transfers & Daily Expenses**: Account CRUD (`Cash Drawer`, `Bank`, `Wallet`), atomic account-to-account transfers (excluded from P&L), fast Daily Expenses with category management, date/search filters, receipt path attachment, and Day-End Cash Reconciliation.
3. **Phase 3 — Clients (CRM), Products & Sales/Invoicing**: Client directory + dedicated **Client Ledger** view, Products/Services catalog (cost & selling price), itemized Sales/Invoice builder with discounts, taxes, partial/full payments, and printable A4 PDF invoice generation.
4. **Phase 4 — Suppliers (Payables) & Returns**: Supplier directory, purchase bills, supplier payments, payable ledgers, and Sales Returns / Credit Notes that adjust client balances and accounts with reversing ledger entries.
5. **Phase 5 — Reports, Exports & Data Safety**: Date-filtered Profit & Loss, Daily Cashbook (Day Book), Expense Breakdown, Client Receivables Aging, CSV/Excel & PDF export, and local `.db` Backup & Restore to any user-chosen folder.
