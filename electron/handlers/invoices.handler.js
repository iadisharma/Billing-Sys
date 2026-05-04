const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const { v4: uuidv4 } = require('uuid')

function getNextInvoiceNumber(db) {
    const prefix = (db.prepare("SELECT value FROM settings WHERE key='invoice_prefix'").get() || {}).value || 'INV'
    const counter = parseInt((db.prepare("SELECT value FROM settings WHERE key='invoice_counter'").get() || {}).value || '1')
    const fy = getFY()
    const invoiceNo = `${prefix}/${fy}/${String(counter).padStart(5, '0')}`
    db.prepare("UPDATE settings SET value=? WHERE key='invoice_counter'").run(String(counter + 1))
    return invoiceNo
}

function getFY() {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const startYear = month >= 4 ? year : year - 1
    return `${String(startYear).slice(2)}${String(startYear + 1).slice(2)}`
}

ipcMain.handle('invoices:get-next-number', async () => {
    try {
        const db = getDb()
        const prefix = (db.prepare("SELECT value FROM settings WHERE key='invoice_prefix'").get() || {}).value || 'INV'
        const counter = parseInt((db.prepare("SELECT value FROM settings WHERE key='invoice_counter'").get() || {}).value || '1')
        const fy = getFY()
        return { success: true, number: `${prefix}/${fy}/${String(counter).padStart(5, '0')}` }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('invoices:create', async (event, data) => {
    try {
        const db = getDb()
        const id = uuidv4()
        const invoiceNo = getNextInvoiceNumber(db)

        const tx = db.transaction(() => {
            // Insert invoice header
            db.prepare(`
        INSERT INTO invoices (id, invoice_no, invoice_date, invoice_type, customer_id,
          customer_name, customer_mobile, customer_gstin, cashier_id, payment_mode, payment_ref,
          subtotal, discount_amount, taxable_value, cgst, sgst, igst, cess, round_off, total,
          amount_paid, amount_credit, notes, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
                id, invoiceNo, data.invoiceDate, data.invoiceType || 'B2C',
                data.customerId || null, data.customerName || 'Walk-in Customer',
                data.customerMobile || '', data.customerGstin || '',
                data.cashierId, data.paymentMode || 'CASH', data.paymentRef || '',
                data.subtotal, data.discountAmount || 0, data.taxableValue,
                data.cgst, data.sgst, data.igst, data.cess || 0, data.roundOff || 0,
                data.total, data.amountPaid || data.total,
                data.paymentMode === 'CREDIT' ? data.total : 0,
                data.notes || '', 'FINAL'
            )

            // Insert line items + update stock
            for (let i = 0; i < data.lines.length; i++) {
                const line = data.lines[i]
                const lineId = uuidv4()
                db.prepare(`
          INSERT INTO invoice_lines (id, invoice_id, product_id, batch_id, product_name, hsn_code,
            qty, uom, rate, mrp, discount_pct, discount_amount, taxable_amount, gst_rate,
            cgst, sgst, igst, cess, line_total, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
                    lineId, id, line.productId || null, line.batchId || null,
                    line.productName, line.hsnCode || '',
                    line.qty, line.uom || 'pcs', line.rate, line.mrp || line.rate,
                    line.discountPct || 0, line.discountAmount || 0, line.taxableAmount,
                    line.gstRate, line.cgst, line.sgst, line.igst, line.cess || 0,
                    line.lineTotal, i
                )

                // Update stock ledger
                if (line.productId) {
                    const prevBalance = (db.prepare(`
            SELECT COALESCE(SUM(qty_in)-SUM(qty_out),0) as bal FROM stock_ledger WHERE product_id=?
          `).get(line.productId) || {}).bal || 0

                    db.prepare(`
            INSERT INTO stock_ledger (id, product_id, transaction_type, reference_id, reference_no, qty_in, qty_out, balance)
            VALUES (?, ?, 'SALE', ?, ?, 0, ?, ?)
          `).run(uuidv4(), line.productId, id, invoiceNo, line.qty, prevBalance - line.qty)
                }
            }
        })
        tx()

        return { success: true, id, invoiceNo }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('invoices:list', async (event, filters = {}) => {
    try {
        const db = getDb()
        let query = `
      SELECT i.id, i.invoice_no, i.invoice_date, i.customer_name, i.customer_mobile,
             i.payment_mode, i.total, i.amount_paid, i.amount_credit, i.status,
             i.invoice_type, i.created_at
      FROM invoices i WHERE 1=1
    `
        const params = []
        if (filters.status) { query += ' AND i.status=?'; params.push(filters.status) }
        if (filters.fromDate) { query += ' AND i.invoice_date>=?'; params.push(filters.fromDate) }
        if (filters.toDate) { query += ' AND i.invoice_date<=?'; params.push(filters.toDate) }
        if (filters.search) {
            query += ' AND (i.invoice_no LIKE ? OR i.customer_name LIKE ? OR i.customer_mobile LIKE ?)'
            const s = `%${filters.search}%`
            params.push(s, s, s)
        }
        query += ' ORDER BY i.invoice_date DESC, i.created_at DESC'
        if (filters.limit) query += ` LIMIT ${parseInt(filters.limit)}`
        return { success: true, data: db.prepare(query).all(...params) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('invoices:get', async (event, id) => {
    try {
        const db = getDb()
        const invoice = db.prepare('SELECT * FROM invoices WHERE id=?').get(id)
        const lines = db.prepare('SELECT * FROM invoice_lines WHERE invoice_id=? ORDER BY sort_order').all(id)
        return { success: true, data: { ...invoice, lines } }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('invoices:cancel', async (event, id) => {
    try {
        const db = getDb()
        const invoice = db.prepare('SELECT * FROM invoices WHERE id=?').get(id)
        if (!invoice) return { success: false, error: 'Invoice not found' }
        if (invoice.status === 'CANCELLED') return { success: false, error: 'Already cancelled' }

        const tx = db.transaction(() => {
            db.prepare("UPDATE invoices SET status='CANCELLED', updated_at=CURRENT_TIMESTAMP WHERE id=?").run(id)
            // Reverse stock
            const lines = db.prepare('SELECT * FROM invoice_lines WHERE invoice_id=?').all(id)
            for (const line of lines) {
                if (!line.product_id) continue
                const prevBal = (db.prepare('SELECT COALESCE(SUM(qty_in)-SUM(qty_out),0) as bal FROM stock_ledger WHERE product_id=?').get(line.product_id) || {}).bal || 0
                db.prepare(`
          INSERT INTO stock_ledger (id, product_id, transaction_type, reference_id, reference_no, qty_in, qty_out, balance)
          VALUES (?, ?, 'RETURN', ?, ?, ?, 0, ?)
        `).run(uuidv4(), line.product_id, id, invoice.invoice_no, line.qty, prevBal + line.qty)
            }
        })
        tx()
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
