'use strict'
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')

const isDev = process.env.NODE_ENV === 'development'
let mainWindow = null

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1024,
        minHeight: 768,
        webPreferences: {
            preload: path.join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        },
        title: 'BillPro — Billing & Inventory',
        show: false,
        backgroundColor: '#0f172a'
    })

    if (isDev) {
        mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL || 'http://localhost:5173')
        // mainWindow.webContents.openDevTools()
    } else {
        mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
    }

    mainWindow.once('ready-to-show', () => mainWindow.show())
    mainWindow.on('closed', () => { mainWindow = null })
}

async function initializeApp() {
    const db = require('../database/db')
    await db.initialize()
    require('../utils/ipc-router')
}

app.whenReady().then(async () => {
    await initializeApp()
    createWindow()
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('dialog:open-file', async (event, options) => dialog.showOpenDialog(mainWindow, options))
ipcMain.handle('dialog:save-file', async (event, options) => dialog.showSaveDialog(mainWindow, options))
ipcMain.handle('shell:open-external', async (event, url) => shell.openExternal(url))
ipcMain.handle('app:get-path', (event, name) => app.getPath(name))
