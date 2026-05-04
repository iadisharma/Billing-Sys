const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const { v4: uuidv4 } = require('uuid')

ipcMain.handle('customers:list', async (event, filters = {}) => {
    try {
        const db = getDb()
        let query = `
      SELECT c.*,
        COALESCE((SELECT SUM(amount_credit) FROM invoices WHERE customer_id=c.id AND status='FINAL'),0) as total_credit,
        COALESCE((SELECT SUM(amount_paid) FROM invoices WHERE customer_id=c.id AND payment_mode='CREDIT' AND status='FINAL'),0) as total_paid
      FROM customers c WHERE c.is_active=1
    `
        const params = []
        if (filters.search) {
            query += ' AND (c.name LIKE ? OR c.mobile LIKE ?)'
            const s = `%${filters.search}%`
            params.push(s, s)
        }
        query += ' ORDER BY c.name'
        return { success: true, data: db.prepare(query).all(...params) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('customers:get', async (event, id) => {
    try {
        const db = getDb()
        const customer = db.prepare('SELECT * FROM customers WHERE id=?').get(id)
        return { success: true, data: customer }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('customers:create', async (event, data) => {
    try {
        const db = getDb()
        const id = uuidv4()
        db.prepare(`
      INSERT INTO customers (id, name, mobile, email, address, city, state, state_code, gstin, credit_limit)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.name, data.mobile || '', data.email || '', data.address || '',
            data.city || '', data.state || 'Gujarat', data.stateCode || '24',
            data.gstin || '', data.creditLimit || 0)
        return { success: true, id }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('customers:update', async (event, data) => {
    try {
        const db = getDb()
        db.prepare(`
      UPDATE customers SET name=?, mobile=?, email=?, address=?, city=?, state=?,
        state_code=?, gstin=?, credit_limit=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(data.name, data.mobile || '', data.email || '', data.address || '',
            data.city || '', data.state || 'Gujarat', data.stateCode || '24',
            data.gstin || '', data.creditLimit || 0, data.id)
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('customers:ledger', async (event, customerId) => {
    try {
        const db = getDb()
        const invoices = db.prepare(`
      SELECT id, invoice_no, invoice_date, total, amount_paid, amount_credit, payment_mode, status
      FROM invoices WHERE customer_id=? AND status='FINAL' ORDER BY invoice_date DESC
    `).all(customerId)
        const customer = db.prepare('SELECT * FROM customers WHERE id=?').get(customerId)
        return { success: true, data: { customer, invoices } }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
