const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const { v4: uuidv4 } = require('uuid')
const fs = require('fs')
const path = require('path')
const Papa = require('papaparse')

ipcMain.handle('products:list', async (event, filters = {}) => {
    try {
        const db = getDb()
        let query = `
      SELECT p.*, c.name as category_name,
             COALESCE((
               SELECT SUM(qty_in) - SUM(qty_out) FROM stock_ledger WHERE product_id = p.id
             ), 0) as current_stock
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
    `
        const params = []
        if (filters.categoryId) {
            query += ' AND p.category_id = ?'
            params.push(filters.categoryId)
        }
        if (filters.search) {
            query += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)'
            const s = `%${filters.search}%`
            params.push(s, s, s)
        }
        query += ' ORDER BY p.name'
        if (filters.limit) {
            query += ` LIMIT ${parseInt(filters.limit)}`
        }
        return { success: true, data: db.prepare(query).all(...params) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:get', async (event, id) => {
    try {
        const db = getDb()
        const product = db.prepare(`
      SELECT p.*, c.name as category_name,
             COALESCE((SELECT SUM(qty_in)-SUM(qty_out) FROM stock_ledger WHERE product_id=p.id),0) as current_stock
      FROM products p LEFT JOIN categories c ON p.category_id=c.id
      WHERE p.id=?
    `).get(id)
        return { success: true, data: product }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:search', async (event, query) => {
    try {
        const db = getDb()
        const s = `%${query}%`
        const products = db.prepare(`
      SELECT p.id, p.name, p.sku, p.barcode, p.uom, p.mrp, p.selling_price, p.gst_rate, p.hsn_code,
             COALESCE((SELECT SUM(qty_in)-SUM(qty_out) FROM stock_ledger WHERE product_id=p.id),0) as current_stock
      FROM products p
      WHERE p.is_active=1 AND (p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)
      ORDER BY p.name LIMIT 20
    `).all(s, s, s)
        return { success: true, data: products }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:create', async (event, data) => {
    try {
        const db = getDb()
        const id = uuidv4()
        db.prepare(`
      INSERT INTO products (id, name, sku, barcode, category_id, brand, uom, hsn_code,
        gst_rate, cess_rate, mrp, selling_price, purchase_price, reorder_level, track_batch, track_serial)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.name, data.sku || null, data.barcode || null, data.categoryId || null,
            data.brand || null, data.uom || 'pcs', data.hsnCode || null,
            data.gstRate || 0, data.cessRate || 0, data.mrp || 0,
            data.sellingPrice || 0, data.purchasePrice || 0,
            data.reorderLevel || 0, data.trackBatch ? 1 : 0, data.trackSerial ? 1 : 0)
        return { success: true, id }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:update', async (event, data) => {
    try {
        const db = getDb()
        db.prepare(`
      UPDATE products SET name=?, sku=?, barcode=?, category_id=?, brand=?, uom=?,
        hsn_code=?, gst_rate=?, cess_rate=?, mrp=?, selling_price=?, purchase_price=?,
        reorder_level=?, track_batch=?, track_serial=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(data.name, data.sku || null, data.barcode || null, data.categoryId || null,
            data.brand || null, data.uom || 'pcs', data.hsnCode || null,
            data.gstRate || 0, data.cessRate || 0, data.mrp || 0,
            data.sellingPrice || 0, data.purchasePrice || 0,
            data.reorderLevel || 0, data.trackBatch ? 1 : 0, data.trackSerial ? 1 : 0, data.id)
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:delete', async (event, id) => {
    try {
        const db = getDb()
        db.prepare('UPDATE products SET is_active=0, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(id)
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:get-categories', async () => {
    try {
        const db = getDb()
        return { success: true, data: db.prepare('SELECT * FROM categories ORDER BY name').all() }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:create-category', async (event, data) => {
    try {
        const db = getDb()
        const id = uuidv4()
        db.prepare('INSERT INTO categories (id, name) VALUES (?, ?)').run(id, data.name)
        return { success: true, id }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('products:import-csv', async (event, filePath) => {
    try {
        const db = getDb()
        const content = fs.readFileSync(filePath, 'utf-8')
        const { data } = Papa.parse(content, { header: true, skipEmptyLines: true })

        let imported = 0
        let errors = []

        const insert = db.prepare(`
      INSERT OR IGNORE INTO products (id, name, sku, barcode, uom, hsn_code,
        gst_rate, mrp, selling_price, purchase_price, reorder_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

        const tx = db.transaction(() => {
            for (const row of data) {
                if (!row.name) continue
                try {
                    insert.run(uuidv4(), row.name, row.sku || null, row.barcode || null,
                        row.uom || 'pcs', row.hsn_code || null, parseFloat(row.gst_rate) || 0,
                        parseFloat(row.mrp) || 0, parseFloat(row.selling_price) || 0,
                        parseFloat(row.purchase_price) || 0, parseInt(row.reorder_level) || 0)
                    imported++
                } catch (e) {
                    errors.push({ row: row.name, error: e.message })
                }
            }
        })
        tx()

        return { success: true, imported, errors }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
