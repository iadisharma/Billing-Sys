const { ipcMain } = require('electron')
const { getDb } = require('../database/db')

ipcMain.handle('settings:get', async (event, key) => {
    try {
        const db = getDb()
        const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
        return { success: true, value: row ? row.value : null }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('settings:get-all', async () => {
    try {
        const db = getDb()
        const rows = db.prepare('SELECT key, value FROM settings').all()
        const result = {}
        for (const row of rows) result[row.key] = row.value
        return { success: true, data: result }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('settings:set', async (event, key, value) => {
    try {
        const db = getDb()
        db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
    `).run(key, String(value))
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('settings:set-bulk', async (event, data) => {
    try {
        const db = getDb()
        const upsert = db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
    `)
        const tx = db.transaction((items) => {
            for (const [key, value] of Object.entries(items)) {
                upsert.run(key, value == null ? '' : String(value))
            }
        })
        tx(data)
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('settings:is-setup-complete', async () => {
    try {
        const db = getDb()
        const row = db.prepare("SELECT value FROM settings WHERE key = 'setup_complete'").get()
        return { success: true, complete: row && row.value === '1' }
    } catch (err) {
        return { success: false, complete: false }
    }
})
