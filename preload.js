const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Window controls
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),

    // Authentication
    login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
    getUsers: () => ipcRenderer.invoke('auth:getUsers'),
    addUser: (user) => ipcRenderer.invoke('auth:addUser', user),
    updateUser: (user) => ipcRenderer.invoke('auth:updateUser', user),
    deleteUser: (id) => ipcRenderer.invoke('auth:deleteUser', id),

    // Products
    getProducts: () => ipcRenderer.invoke('products:getAll'),
    saveProducts: (products) => ipcRenderer.invoke('products:save', products),
    addProduct: (product) => ipcRenderer.invoke('products:add', product),
    updateProduct: (product) => ipcRenderer.invoke('products:update', product),
    deleteProduct: (id) => ipcRenderer.invoke('products:delete', id),

    // Transactions
    getTransactions: () => ipcRenderer.invoke('transactions:getAll'),
    addTransaction: (transaction) => ipcRenderer.invoke('transactions:add', transaction),

    // Customers
    getCustomers: () => ipcRenderer.invoke('customers:getAll'),
    addCustomer: (customer) => ipcRenderer.invoke('customers:add', customer),
    updateCustomer: (customer) => ipcRenderer.invoke('customers:update', customer),
    deleteCustomer: (id) => ipcRenderer.invoke('customers:delete', id),

    // Settings
    getSettings: () => ipcRenderer.invoke('settings:get'),
    saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

    // Reports
    getSalesData: (dateRange) => ipcRenderer.invoke('reports:getSalesData', dateRange),
});
