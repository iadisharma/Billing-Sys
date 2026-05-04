const { v4: uuidv4 } = require('uuid')
const bcrypt = require('bcryptjs')

function run(db) {
    // Seed roles
    const roles = [
        {
            id: 'role-admin',
            name: 'Admin',
            permissions: JSON.stringify({ all: true })
        },
        {
            id: 'role-manager',
            name: 'Manager',
            permissions: JSON.stringify({
                products: ['read', 'write'], inventory: ['read', 'write'],
                purchases: ['read', 'write'], reports: ['read'], customers: ['read', 'write'],
                suppliers: ['read', 'write'], invoices: ['read', 'write']
            })
        },
        {
            id: 'role-cashier',
            name: 'Cashier',
            permissions: JSON.stringify({
                products: ['read'], invoices: ['read', 'write'], customers: ['read', 'write'],
                inventory: ['read']
            })
        },
        {
            id: 'role-accountant',
            name: 'Accountant',
            permissions: JSON.stringify({
                reports: ['read'], invoices: ['read'], customers: ['read'],
                suppliers: ['read'], purchases: ['read']
            })
        }
    ]

    const insertRole = db.prepare(`
    INSERT OR IGNORE INTO roles (id, name, permissions) VALUES (?, ?, ?)
  `)
    for (const role of roles) {
        insertRole.run(role.id, role.name, role.permissions)
    }

    // Seed admin user
    const existingAdmin = db.prepare("SELECT id FROM users WHERE username = 'admin'").get()
    if (!existingAdmin) {
        const passwordHash = bcrypt.hashSync('admin123', 10)
        db.prepare(`
      INSERT INTO users (id, username, full_name, password_hash, role_id, must_change_password)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), 'admin', 'Administrator', passwordHash, 'role-admin', 1)
    }

    // Seed default categories
    const defaultCategories = [
        'General', 'Grocery', 'Beverages', 'Dairy', 'Electronics',
        'Clothing', 'Medicines', 'FMCG', 'Stationery', 'Hardware'
    ]
    const insertCat = db.prepare(`INSERT OR IGNORE INTO categories (id, name) VALUES (?, ?)`)
    for (const cat of defaultCategories) {
        insertCat.run(uuidv4(), cat)
    }

    // Seed default settings
    const defaultSettings = [
        ['setup_complete', '0'],
        ['business_name', ''],
        ['business_address', ''],
        ['business_city', ''],
        ['business_state', 'Gujarat'],
        ['business_state_code', '24'],
        ['business_gstin', ''],
        ['business_mobile', ''],
        ['business_email', ''],
        ['financial_year_start', '2025-04-01'],
        ['invoice_prefix', 'INV'],
        ['invoice_counter', '1'],
        ['po_prefix', 'PO'],
        ['po_counter', '1'],
        ['grn_prefix', 'GRN'],
        ['grn_counter', '1'],
        ['currency_symbol', '₹'],
        ['default_gst_type', 'INTRASTATE'],
        ['seller_state', 'Gujarat'],
        ['seller_state_code', '24'],
        ['auto_backup', '1'],
        ['theme', 'dark'],
        ['language', 'en'],
    ]
    const insertSetting = db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`)
    for (const [key, value] of defaultSettings) {
        insertSetting.run(key, value)
    }

    // Seed a walk-in customer
    const existingWalkIn = db.prepare("SELECT id FROM customers WHERE name = 'Walk-in Customer'").get()
    if (!existingWalkIn) {
        db.prepare(`
      INSERT INTO customers (id, name, mobile, state, state_code)
      VALUES (?, ?, ?, ?, ?)
    `).run(uuidv4(), 'Walk-in Customer', '', 'Gujarat', '24')
    }
}

module.exports = { run }
