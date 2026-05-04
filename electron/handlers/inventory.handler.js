const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const { v4: uuidv4 } = require('uuid')

ipcMain.handle('inventory:stock-summary', async (event, filters = {}) => {
    try {
        const db = getDb()
        let query = `
      SELECT p.id, p.name, p.sku, p.barcode, p.uom, p.reorder_level,
             p.mrp, p.selling_price, p.purchase_price, c.name as category_name,
             COALESCE(sl.balance, 0) as current_stock,
             COALESCE(sl.balance, 0) * p.purchase_price as stock_value
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN (
        SELECT product_id, SUM(qty_in)-SUM(qty_out) as balance
        FROM stock_ledger GROUP BY product_id
      ) sl ON sl.product_id = p.id
      WHERE p.is_active = 1
    `
        const params = []
        if (filters.search) {
            query += ' AND (p.name LIKE ? OR p.sku LIKE ?)'
            const s = `%${filters.search}%`
            params.push(s, s)
        }
        if (filters.lowStock) query += ' AND COALESCE(sl.balance, 0) <= p.reorder_level'
        query += ' ORDER BY p.name'
        return { success: true, data: db.prepare(query).all(...params) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('inventory:stock-ledger', async (event, productId) => {
    try {
        const db = getDb()
        const ledger = db.prepare(`
      SELECT sl.*, p.name as product_name
      FROM stock_ledger sl
      JOIN products p ON p.id = sl.product_id
      WHERE sl.product_id = ?
      ORDER BY sl.created_at DESC LIMIT 200
    `).all(productId)
        return { success: true, data: ledger }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('inventory:adjust', async (event, data) => {
    try {
        const db = getDb()
        const currentBal = (db.prepare('SELECT COALESCE(SUM(qty_in)-SUM(qty_out),0) as bal FROM stock_ledger WHERE product_id=?').get(data.productId) || {}).bal || 0
        const isIn = data.adjustmentType === 'ADD'
        const newBal = isIn ? currentBal + data.qty : currentBal - data.qty

        db.prepare(`
      INSERT INTO stock_ledger (id, product_id, transaction_type, reference_no, qty_in, qty_out, balance, notes, created_by)
      VALUES (?, ?, 'ADJUST', ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), data.productId, `ADJ-${Date.now()}`,
            isIn ? data.qty : 0, isIn ? 0 : data.qty,
            newBal, data.reason || '', data.userId)

        return { success: true, newBalance: newBal }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('inventory:low-stock', async () => {
    try {
        const db = getDb()
        const products = db.prepare(`
      SELECT p.id, p.name, p.sku, p.uom, p.reorder_level,
             COALESCE(SUM(sl.qty_in)-SUM(sl.qty_out),0) as current_stock
      FROM products p LEFT JOIN stock_ledger sl ON sl.product_id=p.id
      WHERE p.is_active=1
      GROUP BY p.id
      HAVING current_stock <= p.reorder_level
      ORDER BY current_stock ASC
    `).all()
        return { success: true, data: products }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
