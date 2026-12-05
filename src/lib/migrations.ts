import type Database from '@tauri-apps/plugin-sql';

interface Migration {
  version: number;
  name: string;
  statements: string[];
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    statements: [
      `CREATE TABLE IF NOT EXISTS settings (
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
      );`,

      `CREATE TABLE IF NOT EXISTS accounts (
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
      );`,

      `CREATE TABLE IF NOT EXISTS categories (
        id                      INTEGER PRIMARY KEY AUTOINCREMENT,
        name                    TEXT    NOT NULL,
        type                    TEXT    NOT NULL CHECK (type IN ('expense', 'income')),
        color                   TEXT    NOT NULL DEFAULT '#64748b',
        is_system               INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
        created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        deleted_at              TEXT
      );`,

      `CREATE TABLE IF NOT EXISTS clients (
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
      );`,

      `CREATE TABLE IF NOT EXISTS suppliers (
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
      );`,

      `CREATE TABLE IF NOT EXISTS products (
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
      );`,

      `CREATE TABLE IF NOT EXISTS sales (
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
      );`,

      `CREATE TABLE IF NOT EXISTS sale_items (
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
      );`,

      `CREATE TABLE IF NOT EXISTS expenses (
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
      );`,

      `CREATE TABLE IF NOT EXISTS transfers (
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
      );`,

      `CREATE TABLE IF NOT EXISTS cash_reconciliations (
        id                      INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id              INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
        reconciliation_date     TEXT    NOT NULL,
        expected_balance_minor  INTEGER NOT NULL,
        counted_balance_minor   INTEGER NOT NULL,
        variance_minor          INTEGER NOT NULL,
        notes                   TEXT    NOT NULL DEFAULT '',
        created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );`,

      `CREATE TABLE IF NOT EXISTS purchases (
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
      );`,

      `CREATE TABLE IF NOT EXISTS purchase_items (
        id                      INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id             INTEGER NOT NULL REFERENCES purchases(id) ON DELETE RESTRICT,
        product_id              INTEGER REFERENCES products(id) ON DELETE RESTRICT,
        description             TEXT    NOT NULL,
        quantity_milli          INTEGER NOT NULL DEFAULT 1000 CHECK (quantity_milli > 0),
        unit_cost_minor         INTEGER NOT NULL DEFAULT 0,
        tax_minor               INTEGER NOT NULL DEFAULT 0,
        line_total_minor        INTEGER NOT NULL DEFAULT 0
      );`,

      `CREATE TABLE IF NOT EXISTS credit_notes (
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
      );`,

      `CREATE TABLE IF NOT EXISTS transactions (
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
      );`,

      // Indexes
      `CREATE INDEX IF NOT EXISTS idx_accounts_active_deleted ON accounts(is_active, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_categories_type_deleted ON categories(type, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_clients_name_deleted ON clients(name, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_suppliers_name_deleted ON suppliers(name, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_products_name_sku_deleted ON products(name, sku, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_sales_client_date_void ON sales(client_id, sale_date, is_void);`,
      `CREATE INDEX IF NOT EXISTS idx_sales_status_due ON sales(status, due_date) WHERE is_void = 0;`,
      `CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON sale_items(sale_id);`,
      `CREATE INDEX IF NOT EXISTS idx_expenses_date_cat_void ON expenses(expense_date, category_id, is_void);`,
      `CREATE INDEX IF NOT EXISTS idx_expenses_account_id ON expenses(account_id);`,
      `CREATE INDEX IF NOT EXISTS idx_transfers_date_void ON transfers(transfer_date, is_void);`,
      `CREATE INDEX IF NOT EXISTS idx_purchases_supplier_date_void ON purchases(supplier_id, purchase_date, is_void);`,
      `CREATE INDEX IF NOT EXISTS idx_credit_notes_client_sale ON credit_notes(client_id, sale_id, is_void);`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_date_void ON transactions(transaction_date, is_void);`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_account_date ON transactions(account_id, transaction_date);`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_reference ON transactions(reference_type, reference_id);`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_client_id ON transactions(client_id) WHERE client_id IS NOT NULL;`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_supplier_id ON transactions(supplier_id) WHERE supplier_id IS NOT NULL;`,

      // Seed default settings row (id = 1)
      `INSERT OR IGNORE INTO settings (id, business_name, currency_code, currency_symbol, is_setup_complete)
       VALUES (1, 'My Business', 'USD', '$', 0);`,

      // Seed default expense & income categories
      `INSERT INTO categories (name, type, color, is_system) VALUES
        ('Rent & Utilities', 'expense', '#ef4444', 1),
        ('Salaries & Wages', 'expense', '#f97316', 1),
        ('Office Supplies', 'expense', '#eab308', 1),
        ('Travel & Fuel', 'expense', '#3b82f6', 1),
        ('Marketing', 'expense', '#8b5cf6', 1),
        ('Maintenance & Repairs', 'expense', '#ec4899', 1),
        ('Miscellaneous', 'expense', '#64748b', 1),
        ('Sales Revenue', 'income', '#10b981', 1),
        ('Other Income', 'income', '#06b6d4', 1);`,
    ],
  },
  {
    version: 2,
    name: 'auto_backup_settings',
    statements: [
      `ALTER TABLE settings ADD COLUMN auto_backup_enabled INTEGER NOT NULL DEFAULT 1 CHECK (auto_backup_enabled IN (0, 1));`,
      `ALTER TABLE settings ADD COLUMN auto_backup_retention INTEGER NOT NULL DEFAULT 14 CHECK (auto_backup_retention BETWEEN 1 AND 365);`,
      `ALTER TABLE settings ADD COLUMN auto_backup_dir TEXT NOT NULL DEFAULT '';`,
      `ALTER TABLE settings ADD COLUMN last_auto_backup_date TEXT;`,
    ],
  },
  {
    version: 3,
    name: 'accent_color_setting',
    statements: [
      `ALTER TABLE settings ADD COLUMN accent_color TEXT NOT NULL DEFAULT 'indigo';`,
    ],
  },
  {
    version: 4,
    name: 'product_steel_specs',
    statements: [
      `ALTER TABLE products ADD COLUMN gauge TEXT NOT NULL DEFAULT '';`,
      `ALTER TABLE products ADD COLUMN thickness_mm TEXT NOT NULL DEFAULT '';`,
      `ALTER TABLE products ADD COLUMN weight_milli INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE products ADD COLUMN weight_unit TEXT NOT NULL DEFAULT 'kg';`,
    ],
  },
  {
    version: 5,
    name: 'app_language_setting',
    statements: [
      `ALTER TABLE settings ADD COLUMN language TEXT NOT NULL DEFAULT 'en';`,
    ],
  },
];

export async function runMigrations(db: Database): Promise<void> {
  await db.execute('PRAGMA journal_mode = WAL;');
  await db.execute('PRAGMA busy_timeout = 5000;');
  await db.execute('PRAGMA foreign_keys = ON;');
  await db.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    INTEGER PRIMARY KEY,
      name       TEXT    NOT NULL,
      applied_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  const appliedRows = await db.select<{ version: number }[]>(
    'SELECT version FROM schema_migrations ORDER BY version ASC;'
  );
  const applied = new Set(appliedRows.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;

    for (const stmt of migration.statements) {
      await db.execute(stmt);
    }
    await db.execute(
      'INSERT INTO schema_migrations (version, name) VALUES ($1, $2);',
      [migration.version, migration.name]
    );
  }
}
