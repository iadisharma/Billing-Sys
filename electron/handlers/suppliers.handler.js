const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const { v4: uuidv4 } = require('uuid')

ipcMain.handle('suppliers:list', async (event, filters = {}) => {
    try {
        const db = getDb()
        let query = 'SELECT * FROM suppliers WHERE is_active=1'
        const params = []
        if (filters.search) {
            query += ' AND (name LIKE ? OR gstin LIKE ? OR mobile LIKE ?)'
            const s = `%${filters.search}%`
            params.push(s, s, s)
        }
        query += ' ORDER BY name'
        return { success: true, data: db.prepare(query).all(...params) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('suppliers:get', async (event, id) => {
    try {
        const db = getDb()
        return { success: true, data: db.prepare('SELECT * FROM suppliers WHERE id=?').get(id) }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('suppliers:create', async (event, data) => {
    try {
        const db = getDb()
        const id = uuidv4()
        db.prepare(`
      INSERT INTO suppliers (id, name, gstin, address, city, state, state_code, contact_person, mobile, email, payment_terms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.name, data.gstin || '', data.address || '', data.city || '',
            data.state || 'Gujarat', data.stateCode || '24', data.contactPerson || '',
            data.mobile || '', data.email || '', data.paymentTerms || 'Immediate')
        return { success: true, id }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('suppliers:update', async (event, data) => {
    try {
        const db = getDb()
        db.prepare(`
      UPDATE suppliers SET name=?, gstin=?, address=?, city=?, state=?, state_code=?,
        contact_person=?, mobile=?, email=?, payment_terms=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(data.name, data.gstin || '', data.address || '', data.city || '',
            data.state || 'Gujarat', data.stateCode || '24', data.contactPerson || '',
            data.mobile || '', data.email || '', data.paymentTerms || 'Immediate', data.id)
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
