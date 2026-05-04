const { ipcMain } = require('electron')
const { getDb } = require('../database/db')
const bcrypt = require('bcryptjs')
const { v4: uuidv4 } = require('uuid')

ipcMain.handle('auth:login', async (event, { username, password }) => {
    try {
        const db = getDb()
        const user = db.prepare(`
      SELECT u.*, r.name as role_name, r.permissions 
      FROM users u JOIN roles r ON u.role_id = r.id
      WHERE u.username = ? AND u.is_active = 1
    `).get(username)

        if (!user) return { success: false, error: 'Invalid username or password' }

        const valid = bcrypt.compareSync(password, user.password_hash)
        if (!valid) return { success: false, error: 'Invalid username or password' }

        return {
            success: true,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.full_name,
                roleId: user.role_id,
                roleName: user.role_name,
                permissions: JSON.parse(user.permissions),
                mustChangePassword: !!user.must_change_password
            }
        }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('auth:change-password', async (event, { userId, oldPassword, newPassword }) => {
    try {
        const db = getDb()
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)
        if (!user) return { success: false, error: 'User not found' }

        if (oldPassword) {
            const valid = bcrypt.compareSync(oldPassword, user.password_hash)
            if (!valid) return { success: false, error: 'Current password is incorrect' }
        }

        const hash = bcrypt.hashSync(newPassword, 10)
        db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(hash, userId)

        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('auth:get-users', async () => {
    try {
        const db = getDb()
        const users = db.prepare(`
      SELECT u.id, u.username, u.full_name, u.is_active, u.created_at,
             r.name as role_name, u.role_id
      FROM users u JOIN roles r ON u.role_id = r.id
      ORDER BY u.full_name
    `).all()
        return { success: true, data: users }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('auth:create-user', async (event, data) => {
    try {
        const db = getDb()
        const hash = bcrypt.hashSync(data.password || 'billing@123', 10)
        const id = uuidv4()
        db.prepare(`
      INSERT INTO users (id, username, full_name, password_hash, role_id, must_change_password)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(id, data.username, data.fullName, hash, data.roleId)
        return { success: true, id }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('auth:update-user', async (event, data) => {
    try {
        const db = getDb()
        db.prepare(`
      UPDATE users SET full_name = ?, role_id = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(data.fullName, data.roleId, data.isActive ? 1 : 0, data.id)
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})

ipcMain.handle('auth:delete-user', async (event, id) => {
    try {
        const db = getDb()
        db.prepare("UPDATE users SET is_active = 0 WHERE id = ?").run(id)
        return { success: true }
    } catch (err) {
        return { success: false, error: err.message }
    }
})
