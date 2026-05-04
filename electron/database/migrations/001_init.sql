-- ============================================================
-- Migration 001: Initial Schema
-- Billing & Inventory Management System
-- ============================================================

-- ROLES
CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  permissions TEXT NOT NULL DEFAULT '{}',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- USERS
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role_id TEXT NOT NULL REFERENCES roles(id),
  is_active INTEGER DEFAULT 1,
  must_change_password INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- SETTINGS (key-value store)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- CATEGORIES
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  parent_id TEXT REFERENCES categories(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- PRODUCTS
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT UNIQUE,
  barcode TEXT,
  category_id TEXT REFERENCES categories(id),
  brand TEXT,
  uom TEXT DEFAULT 'pcs',
  hsn_code TEXT,
  gst_rate REAL DEFAULT 0,
  cess_rate REAL DEFAULT 0,
  mrp REAL DEFAULT 0,
  selling_price REAL DEFAULT 0,
  purchase_price REAL DEFAULT 0,
  reorder_level INTEGER DEFAULT 0,
  track_batch INTEGER DEFAULT 0,
  track_serial INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- PRODUCT BATCHES
CREATE TABLE IF NOT EXISTS product_batches (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  batch_no TEXT,
  expiry_date DATE,
  purchase_price REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- CUSTOMERS
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mobile TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'Gujarat',
  state_code TEXT DEFAULT '24',
  gstin TEXT,
  credit_limit REAL DEFAULT 0,
  loyalty_points INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- SUPPLIERS
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  gstin TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  state_code TEXT,
  contact_person TEXT,
  mobile TEXT,
  email TEXT,
  payment_terms TEXT DEFAULT 'Immediate',
  opening_balance REAL DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- INVOICES (Sales Bills)
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  invoice_no TEXT NOT NULL UNIQUE,
  invoice_date DATE NOT NULL,
  invoice_type TEXT DEFAULT 'B2C',  -- B2C, B2B, PROFORMA, QUOTATION
  customer_id TEXT REFERENCES customers(id),
  customer_name TEXT,
  customer_mobile TEXT,
  customer_gstin TEXT,
  cashier_id TEXT REFERENCES users(id),
  payment_mode TEXT DEFAULT 'CASH',  -- CASH, UPI, CARD, CREDIT, SPLIT
  payment_ref TEXT,
  subtotal REAL DEFAULT 0,
  discount_amount REAL DEFAULT 0,
  taxable_value REAL DEFAULT 0,
  cgst REAL DEFAULT 0,
  sgst REAL DEFAULT 0,
  igst REAL DEFAULT 0,
  cess REAL DEFAULT 0,
  round_off REAL DEFAULT 0,
  total REAL DEFAULT 0,
  amount_paid REAL DEFAULT 0,
  amount_credit REAL DEFAULT 0,
  notes TEXT,
  status TEXT DEFAULT 'FINAL',  -- DRAFT, FINAL, CANCELLED
  irn TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- INVOICE LINES
CREATE TABLE IF NOT EXISTS invoice_lines (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id),
  batch_id TEXT REFERENCES product_batches(id),
  product_name TEXT NOT NULL,
  hsn_code TEXT,
  qty REAL DEFAULT 1,
  uom TEXT DEFAULT 'pcs',
  rate REAL DEFAULT 0,
  mrp REAL DEFAULT 0,
  discount_pct REAL DEFAULT 0,
  discount_amount REAL DEFAULT 0,
  taxable_amount REAL DEFAULT 0,
  gst_rate REAL DEFAULT 0,
  cgst REAL DEFAULT 0,
  sgst REAL DEFAULT 0,
  igst REAL DEFAULT 0,
  cess REAL DEFAULT 0,
  line_total REAL DEFAULT 0,
  sort_order INTEGER DEFAULT 0
);

-- STOCK LEDGER
CREATE TABLE IF NOT EXISTS stock_ledger (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  batch_id TEXT REFERENCES product_batches(id),
  transaction_type TEXT NOT NULL,  -- SALE, PURCHASE, RETURN, ADJUST, OPENING
  reference_id TEXT,
  reference_no TEXT,
  qty_in REAL DEFAULT 0,
  qty_out REAL DEFAULT 0,
  balance REAL DEFAULT 0,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_by TEXT REFERENCES users(id)
);

-- PURCHASE ORDERS
CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  po_no TEXT NOT NULL UNIQUE,
  po_date DATE NOT NULL,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  expected_date DATE,
  status TEXT DEFAULT 'OPEN',  -- OPEN, PARTIAL, RECEIVED, CANCELLED
  subtotal REAL DEFAULT 0,
  gst_amount REAL DEFAULT 0,
  total REAL DEFAULT 0,
  notes TEXT,
  created_by TEXT REFERENCES users(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- PURCHASE ORDER LINES
CREATE TABLE IF NOT EXISTS po_lines (
  id TEXT PRIMARY KEY,
  po_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT,
  hsn_code TEXT,
  qty_ordered REAL DEFAULT 0,
  qty_received REAL DEFAULT 0,
  uom TEXT DEFAULT 'pcs',
  rate REAL DEFAULT 0,
  gst_rate REAL DEFAULT 0,
  amount REAL DEFAULT 0
);

-- GOODS RECEIVED NOTES
CREATE TABLE IF NOT EXISTS grn (
  id TEXT PRIMARY KEY,
  grn_no TEXT NOT NULL UNIQUE,
  grn_date DATE NOT NULL,
  po_id TEXT REFERENCES purchase_orders(id),
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  supplier_invoice_no TEXT,
  supplier_invoice_date DATE,
  subtotal REAL DEFAULT 0,
  cgst REAL DEFAULT 0,
  sgst REAL DEFAULT 0,
  igst REAL DEFAULT 0,
  total REAL DEFAULT 0,
  status TEXT DEFAULT 'FINAL',
  notes TEXT,
  created_by TEXT REFERENCES users(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- GRN LINES
CREATE TABLE IF NOT EXISTS grn_lines (
  id TEXT PRIMARY KEY,
  grn_id TEXT NOT NULL REFERENCES grn(id) ON DELETE CASCADE,
  po_line_id TEXT REFERENCES po_lines(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT,
  batch_no TEXT,
  expiry_date DATE,
  qty_received REAL DEFAULT 0,
  uom TEXT DEFAULT 'pcs',
  rate REAL DEFAULT 0,
  gst_rate REAL DEFAULT 0,
  cgst REAL DEFAULT 0,
  sgst REAL DEFAULT 0,
  igst REAL DEFAULT 0,
  amount REAL DEFAULT 0
);

-- EXPENSES
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  expense_date DATE NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  amount REAL DEFAULT 0,
  payment_mode TEXT DEFAULT 'CASH',
  reference TEXT,
  created_by TEXT REFERENCES users(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- AUDIT LOG
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  table_name TEXT,
  record_id TEXT,
  old_value TEXT,
  new_value TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- SYNC QUEUE (for future cloud sync)
CREATE TABLE IF NOT EXISTS sync_queue (
  id TEXT PRIMARY KEY,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  operation TEXT NOT NULL,  -- INSERT, UPDATE, DELETE
  payload TEXT,
  retry_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'PENDING',  -- PENDING, SUCCESS, FAILED
  error_message TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  attempted_at DATETIME
);

-- INDEXES for performance
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(invoice_date);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice ON invoice_lines(invoice_id);
CREATE INDEX IF NOT EXISTS idx_stock_ledger_product ON stock_ledger(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_ledger_date ON stock_ledger(created_at);
CREATE INDEX IF NOT EXISTS idx_customers_mobile ON customers(mobile);
CREATE INDEX IF NOT EXISTS idx_grn_supplier ON grn(supplier_id);
