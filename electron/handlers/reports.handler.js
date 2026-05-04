const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const ExcelJS = require('exceljs')
const path = require('path')
const { app } = require('electron')
const fs = require('fs')

ipcMain.handle('reports:daily-sales', async (event, filters = {}) => {
    try {
        const db = getDb()
        const fromDate = filters.fromDate || new Date().toISOString().slice(0, 10)
        const toDate = filters.toDate || fromDate
        const data = db.prepare(`
      SELECT invoice_date as date,
        COUNT(*) as transaction_count,
        SUM(total) as gross_total,
        SUM(discount_amount) as total_discount,
        SUM(taxable_value) as taxable_value,
        SUM(cgst) as total_cgst, SUM(sgst) as total_sgst, SUM(igst) as total_igst,
        SUM(total) as net_total,
        SUM(CASE WHEN payment_mode='CASH' THEN amount_paid ELSE 0 END) as cash_collected,
        SUM(CASE WHEN payment_mode='UPI' THEN amount_paid ELSE 0 END) as upi_collected,
        SUM(CASE WHEN payment_mode='CARD' THEN amount_paid ELSE 0 END) as card_collected,
        SUM(CASE WHEN payment_mode='CREDIT' THEN total ELSE 0 END) as credit_sales
      FROM invoices
      WHERE invoice_date BETWEEN ? AND ? AND status='FINAL'
      GROUP BY invoice_date ORDER BY invoice_date
    `).all(fromDate, toDate)
        return { success: true, data }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('reports:item-wise-sales', async (event, filters = {}) => {
    try {
        const db = getDb()
        const fromDate = filters.fromDate || new Date().toISOString().slice(0, 10)
        const toDate = filters.toDate || fromDate
        const data = db.prepare(`
      SELECT il.product_name, il.hsn_code, il.uom,
        SUM(il.qty) as total_qty, SUM(il.taxable_amount) as taxable_value,
        SUM(il.cgst) as cgst, SUM(il.sgst) as sgst, SUM(il.igst) as igst,
        SUM(il.line_total) as gross_total
      FROM invoice_lines il
      JOIN invoices i ON i.id=il.invoice_id
      WHERE i.invoice_date BETWEEN ? AND ? AND i.status='FINAL'
      GROUP BY il.product_id, il.product_name ORDER BY gross_total DESC
    `).all(fromDate, toDate)
        return { success: true, data }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('reports:stock-report', async () => {
    try {
        const db = getDb()
        const data = db.prepare(`
      SELECT p.name, p.sku, p.uom, c.name as category_name,
        p.purchase_price, p.selling_price, p.mrp, p.reorder_level,
        COALESCE(SUM(sl.qty_in)-SUM(sl.qty_out),0) as current_stock,
        COALESCE(SUM(sl.qty_in)-SUM(sl.qty_out),0) * p.purchase_price as stock_value
      FROM products p
      LEFT JOIN categories c ON c.id=p.category_id
      LEFT JOIN stock_ledger sl ON sl.product_id=p.id
      WHERE p.is_active=1
      GROUP BY p.id ORDER BY p.name
    `).all()
        return { success: true, data }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('reports:gst-summary', async (event, filters = {}) => {
    try {
        const db = getDb()
        const fromDate = filters.fromDate || new Date().toISOString().slice(0, 10)
        const toDate = filters.toDate || fromDate
        const data = db.prepare(`
      SELECT il.gst_rate,
        SUM(il.taxable_amount) as taxable_value,
        SUM(il.cgst) as cgst, SUM(il.sgst) as sgst, SUM(il.igst) as igst,
        SUM(il.cgst+il.sgst+il.igst) as total_gst
      FROM invoice_lines il
      JOIN invoices i ON i.id=il.invoice_id
      WHERE i.invoice_date BETWEEN ? AND ? AND i.status='FINAL'
      GROUP BY il.gst_rate ORDER BY il.gst_rate
    `).all(fromDate, toDate)
        return { success: true, data }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('reports:gstr1-json', async (event, filters = {}) => {
    try {
        const db = getDb()
        const fromDate = filters.fromDate || new Date().toISOString().slice(0, 10)
        const toDate = filters.toDate || fromDate
        const gstin = (db.prepare("SELECT value FROM settings WHERE key='business_gstin'").get() || {}).value || ''

        const b2cs = db.prepare(`
      SELECT il.gst_rate, il.uom, SUM(il.taxable_amount) as value,
             SUM(il.cgst) as cgst, SUM(il.sgst) as sgst, SUM(il.igst) as igst
      FROM invoice_lines il JOIN invoices i ON i.id=il.invoice_id
      WHERE i.invoice_date BETWEEN ? AND ? AND i.status='FINAL' AND i.invoice_type='B2C'
      GROUP BY il.gst_rate
    `).all(fromDate, toDate)

        const b2b = db.prepare(`
      SELECT i.customer_gstin, i.invoice_no, i.invoice_date, i.taxable_value,
             i.cgst, i.sgst, i.igst, i.total
      FROM invoices i
      WHERE i.invoice_date BETWEEN ? AND ? AND i.status='FINAL'
      AND i.invoice_type='B2B' AND i.customer_gstin IS NOT NULL AND i.customer_gstin!=''
    `).all(fromDate, toDate)

        const gstr1 = {
            gstin,
            fp: fromDate.slice(0, 7).replace('-', ''),
            b2cs: b2cs.map(r => ({ typ: 'OE', rt: r.gst_rate, txval: r.value, iamt: r.igst, camt: r.cgst, samt: r.sgst })),
            b2b: b2b.map(r => ({ ctin: r.customer_gstin, inv: [{ inum: r.invoice_no, idt: r.invoice_date, val: r.total, txval: r.taxable_value }] }))
        }
        return { success: true, data: gstr1 }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('reports:customer-receivables', async () => {
    try {
        const db = getDb()
        const data = db.prepare(`
      SELECT c.id, c.name, c.mobile,
        COALESCE(SUM(CASE WHEN i.payment_mode='CREDIT' AND i.status='FINAL' THEN i.total ELSE 0 END),0) as total_credit,
        COALESCE(SUM(CASE WHEN i.payment_mode='CREDIT' AND i.status='FINAL' THEN i.amount_paid ELSE 0 END),0) as total_paid,
        COALESCE(SUM(CASE WHEN i.payment_mode='CREDIT' AND i.status='FINAL' THEN i.amount_credit ELSE 0 END),0) as outstanding
      FROM customers c
      LEFT JOIN invoices i ON i.customer_id=c.id
      WHERE c.is_active=1 AND c.name != 'Walk-in Customer'
      GROUP BY c.id HAVING outstanding > 0 ORDER BY outstanding DESC
    `).all()
        return { success: true, data }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('reports:export-excel', async (event, type, filters = {}) => {
    try {
        return { success: true, message: 'Use reports data from frontend for export' }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
