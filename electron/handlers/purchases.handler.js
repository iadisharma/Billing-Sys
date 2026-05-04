const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const { v4: uuidv4 } = require('uuid')

function getNextCounter(db, prefixKey, counterKey, defaultPrefix = 'PO') {
    const prefix = (db.prepare(`SELECT value FROM settings WHERE key=?`).get(prefixKey) || {}).value || defaultPrefix
    const counter = parseInt((db.prepare(`SELECT value FROM settings WHERE key=?`).get(counterKey) || {}).value || '1')
    const fy = getFY()
    const no = `${prefix}/${fy}/${String(counter).padStart(4, '0')}`
    db.prepare(`UPDATE settings SET value=? WHERE key=?`).run(String(counter + 1), counterKey)
    return no
}

function getFY() {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const startYear = month >= 4 ? year : year - 1
    return `${String(startYear).slice(2)}${String(startYear + 1).slice(2)}`
}

// Purchase Orders
ipcMain.handle('purchases:create-po', async (event, data) => {
    try {
        const db = getDb()
        const id = uuidv4()
        const poNo = getNextCounter(db, 'po_prefix', 'po_counter', 'PO')

        db.prepare(`
      INSERT INTO purchase_orders (id, po_no, po_date, supplier_id, expected_date, status, subtotal, gst_amount, total, notes, created_by)
      VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?, ?, ?, ?)
    `).run(id, poNo, data.poDate, data.supplierId, data.expectedDate || null,
            data.subtotal || 0, data.gstAmount || 0, data.total || 0, data.notes || '', data.createdBy)

        const insertLine = db.prepare(`
      INSERT INTO po_lines (id, po_id, product_id, product_name, hsn_code, qty_ordered, uom, rate, gst_rate, amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
        for (const line of data.lines) {
            insertLine.run(uuidv4(), id, line.productId, line.productName, line.hsnCode || '',
                line.qty, line.uom || 'pcs', line.rate, line.gstRate || 0, line.amount)
        }

        return { success: true, id, poNo }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('purchases:list-po', async (event, filters = {}) => {
    try {
        const db = getDb()
        let query = `
      SELECT po.*, s.name as supplier_name FROM purchase_orders po
      JOIN suppliers s ON s.id=po.supplier_id WHERE 1=1
    `
        const params = []
        if (filters.status) { query += ' AND po.status=?'; params.push(filters.status) }
        if (filters.supplierId) { query += ' AND po.supplier_id=?'; params.push(filters.supplierId) }
        query += ' ORDER BY po.po_date DESC'
        return { success: true, data: db.prepare(query).all(...params) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('purchases:get-po', async (event, id) => {
    try {
        const db = getDb()
        const po = db.prepare('SELECT po.*, s.name as supplier_name FROM purchase_orders po JOIN suppliers s ON s.id=po.supplier_id WHERE po.id=?').get(id)
        const lines = db.prepare('SELECT pol.*, p.name as product_name FROM po_lines pol LEFT JOIN products p ON p.id=pol.product_id WHERE pol.po_id=?').all(id)
        return { success: true, data: { ...po, lines } }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

// GRN
ipcMain.handle('purchases:create-grn', async (event, data) => {
    try {
        const db = getDb()
        const id = uuidv4()
        const grnNo = getNextCounter(db, 'grn_prefix', 'grn_counter', 'GRN')

        const tx = db.transaction(() => {
            db.prepare(`
        INSERT INTO grn (id, grn_no, grn_date, po_id, supplier_id, supplier_invoice_no, supplier_invoice_date, subtotal, cgst, sgst, igst, total, notes, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, grnNo, data.grnDate, data.poId || null, data.supplierId,
                data.supplierInvoiceNo || '', data.supplierInvoiceDate || null,
                data.subtotal || 0, data.cgst || 0, data.sgst || 0, data.igst || 0,
                data.total || 0, data.notes || '', data.createdBy)

            for (const line of data.lines) {
                const grnLineId = uuidv4()
                db.prepare(`
          INSERT INTO grn_lines (id, grn_id, po_line_id, product_id, product_name, batch_no, expiry_date, qty_received, uom, rate, gst_rate, cgst, sgst, igst, amount)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(grnLineId, id, line.poLineId || null, line.productId, line.productName,
                    line.batchNo || '', line.expiryDate || null, line.qtyReceived,
                    line.uom || 'pcs', line.rate, line.gstRate || 0,
                    line.cgst || 0, line.sgst || 0, line.igst || 0, line.amount || 0)

                // Update stock ledger
                const prevBal = (db.prepare('SELECT COALESCE(SUM(qty_in)-SUM(qty_out),0) as bal FROM stock_ledger WHERE product_id=?').get(line.productId) || {}).bal || 0
                db.prepare(`
          INSERT INTO stock_ledger (id, product_id, transaction_type, reference_id, reference_no, qty_in, qty_out, balance, notes)
          VALUES (?, ?, 'PURCHASE', ?, ?, ?, 0, ?, ?)
        `).run(uuidv4(), line.productId, id, grnNo, line.qtyReceived, prevBal + line.qtyReceived, `GRN: ${grnNo}`)

                // Update PO line qty_received
                if (line.poLineId) {
                    db.prepare('UPDATE po_lines SET qty_received=qty_received+? WHERE id=?').run(line.qtyReceived, line.poLineId)
                }
            }

            // Update PO status
            if (data.poId) {
                const poLines = db.prepare('SELECT * FROM po_lines WHERE po_id=?').all(data.poId)
                const allReceived = poLines.every(l => l.qty_received >= l.qty_ordered)
                const anyReceived = poLines.some(l => l.qty_received > 0)
                const status = allReceived ? 'RECEIVED' : anyReceived ? 'PARTIAL' : 'OPEN'
                db.prepare('UPDATE purchase_orders SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(status, data.poId)
            }
        })
        tx()

        return { success: true, id, grnNo }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('purchases:list-grn', async (event, filters = {}) => {
    try {
        const db = getDb()
        let query = `SELECT g.*, s.name as supplier_name FROM grn g JOIN suppliers s ON s.id=g.supplier_id WHERE 1=1`
        const params = []
        if (filters.supplierId) { query += ' AND g.supplier_id=?'; params.push(filters.supplierId) }
        if (filters.fromDate) { query += ' AND g.grn_date>=?'; params.push(filters.fromDate) }
        if (filters.toDate) { query += ' AND g.grn_date<=?'; params.push(filters.toDate) }
        query += ' ORDER BY g.grn_date DESC'
        return { success: true, data: db.prepare(query).all(...params) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
