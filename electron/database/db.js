// Uses sql.js (WebAssembly SQLite) — no native compilation required, works in Electron
const initSqlJs = require('sql.js')
const path = require('path')
const fs = require('fs')
const { app } = require('electron')

let rawDb = null  // the actual sql.js Database instance
let dbPath = null

async function initialize() {
    const userDataPath = app.getPath('userData')
    dbPath = path.join(userDataPath, 'billing.db')

    if (!fs.existsSync(userDataPath)) {
        fs.mkdirSync(userDataPath, { recursive: true })
    }

    // Initialize sql.js with the bundled WASM file
    const sqlJs = await initSqlJs({
        locateFile: file => path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', file)
    })

    // Load existing database or create new one
    if (fs.existsSync(dbPath)) {
        const fileBuffer = fs.readFileSync(dbPath)
        rawDb = new sqlJs.Database(fileBuffer)
    } else {
        rawDb = new sqlJs.Database()
    }

    rawDb.run('PRAGMA foreign_keys = ON')
    rawDb.run('PRAGMA synchronous = NORMAL')

    runMigrations()

    const seed = require('./seed')
    seed.run(getDb())

    saveToDisk()

    // Auto-save every 30 seconds to persist data
    setInterval(saveToDisk, 30000)

    console.log(`Database initialized at: ${dbPath}`)
}

function saveToDisk() {
    if (!rawDb || !dbPath) return
    try {
        const data = rawDb.export()
        fs.writeFileSync(dbPath, Buffer.from(data))
    } catch (e) {
        console.error('DB save error:', e.message)
    }
}

function runMigrations() {
    const migrationsDir = path.join(__dirname, 'migrations')

    rawDb.run(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT UNIQUE NOT NULL,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)

    const appliedResult = rawDb.exec('SELECT filename FROM _migrations')
    const applied = appliedResult[0] ? appliedResult[0].values.map(r => r[0]) : []

    const files = fs.readdirSync(migrationsDir)
        .filter(f => f.endsWith('.sql'))
        .sort()

    for (const file of files) {
        if (!applied.includes(file)) {
            const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
            rawDb.run(sql)
            rawDb.run('INSERT INTO _migrations (filename) VALUES (?)', [file])
            console.log(`Migration applied: ${file}`)
        }
    }
}

// ============================================================
// better-sqlite3 compatible proxy — wraps sql.js API
// so all handler files work without modification
// ============================================================
function makeRow(columns, values) {
    const row = {}
    columns.forEach((col, i) => { row[col] = values[i] })
    return row
}

function getDb() {
    if (!rawDb) throw new Error('Database not initialized')

    return {
        prepare(sql) {
            return {
                all(...params) {
                    // Flatten if called as (param1, param2) or ([array])
                    const args = params.length === 1 && Array.isArray(params[0]) ? params[0] : params
                    try {
                        const result = rawDb.exec(sql, args.length ? args : undefined)
                        if (!result || !result[0]) return []
                        return result[0].values.map(vals => makeRow(result[0].columns, vals))
                    } catch (e) {
                        console.error('SQL .all() error:', e.message, sql)
                        throw e
                    }
                },
                get(...params) {
                    const args = params.length === 1 && Array.isArray(params[0]) ? params[0] : params
                    try {
                        const result = rawDb.exec(sql, args.length ? args : undefined)
                        if (!result || !result[0] || !result[0].values[0]) return undefined
                        return makeRow(result[0].columns, result[0].values[0])
                    } catch (e) {
                        console.error('SQL .get() error:', e.message, sql)
                        throw e
                    }
                },
                run(...params) {
                    const args = params.length === 1 && Array.isArray(params[0]) ? params[0] : params
                    try {
                        rawDb.run(sql, args.length ? args : undefined)
                        saveToDisk()
                        return { changes: rawDb.getRowsModified(), lastInsertRowid: rawDb.exec('SELECT last_insert_rowid()')[0]?.values[0]?.[0] }
                    } catch (e) {
                        console.error('SQL .run() error:', e.message, sql)
                        throw e
                    }
                }
            }
        },

        exec(sql) {
            rawDb.run(sql)
            return this
        },

        // Transaction support (simplified — sql.js is synchronous)
        transaction(fn) {
            return function (...args) {
                rawDb.run('BEGIN')
                try {
                    const result = fn(...args)
                    rawDb.run('COMMIT')
                    saveToDisk()
                    return result
                } catch (e) {
                    rawDb.run('ROLLBACK')
                    throw e
                }
            }
        }
    }
}

module.exports = { initialize, getDb, saveToDisk }
