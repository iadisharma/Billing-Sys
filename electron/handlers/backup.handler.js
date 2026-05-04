const { ipcMain } = require('electron')
const { app } = require('electron')
const path = require('path')
const fs = require('fs')

ipcMain.handle('backup:create', async () => {
    try {
        const userData = app.getPath('userData')
        const dbPath = path.join(userData, 'billing.db')
        const backupDir = path.join(userData, 'Backups')

        if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true })

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
        const backupPath = path.join(backupDir, `billing_backup_${timestamp}.db`)

        fs.copyFileSync(dbPath, backupPath)

        // Keep only last 30 backups
        const files = fs.readdirSync(backupDir)
            .filter(f => f.startsWith('billing_backup_') && f.endsWith('.db'))
            .sort()
        if (files.length > 30) {
            files.slice(0, files.length - 30).forEach(f => {
                try { fs.unlinkSync(path.join(backupDir, f)) } catch { }
            })
        }

        return { success: true, path: backupPath }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('backup:list', async () => {
    try {
        const backupDir = path.join(app.getPath('userData'), 'Backups')
        if (!fs.existsSync(backupDir)) return { success: true, data: [] }

        const files = fs.readdirSync(backupDir)
            .filter(f => f.endsWith('.db'))
            .map(f => {
                const stat = fs.statSync(path.join(backupDir, f))
                return { name: f, path: path.join(backupDir, f), size: stat.size, created: stat.birthtime }
            })
            .sort((a, b) => new Date(b.created) - new Date(a.created))

        return { success: true, data: files }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('backup:restore', async (event, filePath) => {
    try {
        const dbPath = path.join(app.getPath('userData'), 'billing.db')
        fs.copyFileSync(filePath, dbPath)
        return { success: true, message: 'Restore complete. Please restart the application.' }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
