const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
    // Auth
    auth: {
        login: (creds) => ipcRenderer.invoke('auth:login', creds),
        logout: () => ipcRenderer.invoke('auth:logout'),
        changePassword: (data) => ipcRenderer.invoke('auth:change-password', data),
        getUsers: () => ipcRenderer.invoke('auth:get-users'),
        createUser: (data) => ipcRenderer.invoke('auth:create-user', data),
        updateUser: (data) => ipcRenderer.invoke('auth:update-user', data),
        deleteUser: (id) => ipcRenderer.invoke('auth:delete-user', id),
    },

    // Settings
    settings: {
        get: (key) => ipcRenderer.invoke('settings:get', key),
        getAll: () => ipcRenderer.invoke('settings:get-all'),
        set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
        setBulk: (data) => ipcRenderer.invoke('settings:set-bulk', data),
        isSetupComplete: () => ipcRenderer.invoke('settings:is-setup-complete'),
    },

    // Products
    products: {
        list: (filters) => ipcRenderer.invoke('products:list', filters),
        get: (id) => ipcRenderer.invoke('products:get', id),
        create: (data) => ipcRenderer.invoke('products:create', data),
        update: (data) => ipcRenderer.invoke('products:update', data),
        delete: (id) => ipcRenderer.invoke('products:delete', id),
        search: (query) => ipcRenderer.invoke('products:search', query),
        importCSV: (filePath) => ipcRenderer.invoke('products:import-csv', filePath),
        getCategories: () => ipcRenderer.invoke('products:get-categories'),
        createCategory: (data) => ipcRenderer.invoke('products:create-category', data),
    },

    // Customers
    customers: {
        list: (filters) => ipcRenderer.invoke('customers:list', filters),
        get: (id) => ipcRenderer.invoke('customers:get', id),
        create: (data) => ipcRenderer.invoke('customers:create', data),
        update: (data) => ipcRenderer.invoke('customers:update', data),
        ledger: (id) => ipcRenderer.invoke('customers:ledger', id),
    },

    // Suppliers
    suppliers: {
        list: (filters) => ipcRenderer.invoke('suppliers:list', filters),
        get: (id) => ipcRenderer.invoke('suppliers:get', id),
        create: (data) => ipcRenderer.invoke('suppliers:create', data),
        update: (data) => ipcRenderer.invoke('suppliers:update', data),
    },

    // Invoices
    invoices: {
        create: (data) => ipcRenderer.invoke('invoices:create', data),
        list: (filters) => ipcRenderer.invoke('invoices:list', filters),
        get: (id) => ipcRenderer.invoke('invoices:get', id),
        cancel: (id) => ipcRenderer.invoke('invoices:cancel', id),
        getNextNumber: () => ipcRenderer.invoke('invoices:get-next-number'),
    },

    // Inventory
    inventory: {
        stockSummary: (filters) => ipcRenderer.invoke('inventory:stock-summary', filters),
        stockLedger: (productId) => ipcRenderer.invoke('inventory:stock-ledger', productId),
        adjust: (data) => ipcRenderer.invoke('inventory:adjust', data),
        lowStock: () => ipcRenderer.invoke('inventory:low-stock'),
    },

    // Purchases
    purchases: {
        createPO: (data) => ipcRenderer.invoke('purchases:create-po', data),
        listPO: (filters) => ipcRenderer.invoke('purchases:list-po', filters),
        getPO: (id) => ipcRenderer.invoke('purchases:get-po', id),
        createGRN: (data) => ipcRenderer.invoke('purchases:create-grn', data),
        listGRN: (filters) => ipcRenderer.invoke('purchases:list-grn', filters),
    },

    // Reports
    reports: {
        dailySales: (filters) => ipcRenderer.invoke('reports:daily-sales', filters),
        itemWiseSales: (filters) => ipcRenderer.invoke('reports:item-wise-sales', filters),
        stockReport: () => ipcRenderer.invoke('reports:stock-report'),
        gstSummary: (filters) => ipcRenderer.invoke('reports:gst-summary', filters),
        gstr1Json: (filters) => ipcRenderer.invoke('reports:gstr1-json', filters),
        customerReceivables: () => ipcRenderer.invoke('reports:customer-receivables'),
        exportExcel: (type, filters) => ipcRenderer.invoke('reports:export-excel', type, filters),
    },

    // Backup
    backup: {
        create: () => ipcRenderer.invoke('backup:create'),
        restore: (filePath) => ipcRenderer.invoke('backup:restore', filePath),
        listBackups: () => ipcRenderer.invoke('backup:list'),
    },

    // Dialogs
    dialog: {
        openFile: (options) => ipcRenderer.invoke('dialog:open-file', options),
        saveFile: (options) => ipcRenderer.invoke('dialog:save-file', options),
    },

    // App
    app: {
        getPath: (name) => ipcRenderer.invoke('app:get-path', name),
        openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
    }
})
