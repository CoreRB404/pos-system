const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { initDatabase, seedDatabase, query, getDb } = require('./database');

// Data storage paths
const DATA_DIR = path.join(app.getPath('userData'), 'pos-data');

// Ensure data directory exists
function ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1200,
        minHeight: 700,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        frame: false,
        titleBarStyle: 'hidden',
        backgroundColor: '#0f0f1a',
        icon: path.join(__dirname, 'assets', 'icon.png')
    });

    mainWindow.loadFile('index.html');
}

app.whenReady().then(async () => {
    ensureDataDir();
    try {
        await initDatabase(DATA_DIR);
        await seedDatabase();
        createWindow();
    } catch (err) {
        console.error('Failed to initialize app:', err);
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// ========================================
// IPC Handlers (SQLite Implementation)
// ========================================

ipcMain.handle('window:minimize', () => mainWindow.minimize());
ipcMain.handle('window:maximize', () => {
    if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
    } else {
        mainWindow.maximize();
    }
});
ipcMain.handle('window:close', () => mainWindow.close());

// Products
ipcMain.handle('products:getAll', async () => {
    return await query.all('SELECT * FROM products');
});

ipcMain.handle('products:save', async (event, products) => {
    for (const item of products) {
        await query.run(
            'INSERT OR REPLACE INTO products (id, name, price, category, stock, barcode, image) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [item.id, item.name, item.price, item.category, item.stock, item.barcode, item.image]
        );
    }
    return true;
});

ipcMain.handle('products:add', async (event, product) => {
    const result = await query.run(
        'INSERT INTO products (name, price, category, stock, barcode, image) VALUES (?, ?, ?, ?, ?, ?)',
        [product.name, product.price, product.category, product.stock, product.barcode, product.image]
    );
    return { ...product, id: result.lastID };
});

ipcMain.handle('products:update', async (event, product) => {
    await query.run(
        'UPDATE products SET name = ?, price = ?, category = ?, stock = ?, barcode = ?, image = ? WHERE id = ?',
        [product.name, product.price, product.category, product.stock, product.barcode, product.image, product.id]
    );
    return product;
});

ipcMain.handle('products:delete', async (event, id) => {
    await query.run('DELETE FROM products WHERE id = ?', [id]);
    return true;
});

// Transactions
ipcMain.handle('transactions:getAll', async () => {
    const transactions = await query.all('SELECT * FROM transactions ORDER BY timestamp DESC');
    for (const tx of transactions) {
        tx.items = await query.all('SELECT * FROM transaction_items WHERE transactionId = ?', [tx.id]);
    }
    return transactions;
});

ipcMain.handle('transactions:add', async (event, tx) => {
    const timestamp = new Date().toISOString();

    // Manual transaction handling since sqlite3 doesn't have a simple transaction helper like better-sqlite3
    await query.run('BEGIN TRANSACTION');
    try {
        const result = await query.run(
            'INSERT INTO transactions (timestamp, customerId, customerName, subtotal, tax, total, paymentMethod) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [timestamp, tx.customerId, tx.customerName, tx.subtotal, tx.tax, tx.total, tx.paymentMethod]
        );

        const txId = result.lastID;

        for (const item of tx.items) {
            await query.run(
                'INSERT INTO transaction_items (transactionId, productId, name, price, quantity) VALUES (?, ?, ?, ?, ?)',
                [txId, item.productId, item.name, item.price, item.quantity]
            );
            await query.run('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.productId]);
        }

        // Update customer points
        if (tx.customerId && tx.customerId > 1) {
            const setting = await query.get('SELECT value FROM settings WHERE key = ?', ['loyaltyPointsPerDollar']);
            const pointsPerDollar = setting ? JSON.parse(setting.value) : 1;
            const pointsToAdd = Math.floor(tx.total * pointsPerDollar);
            await query.run('UPDATE customers SET points = points + ?, totalSpent = totalSpent + ? WHERE id = ?', [pointsToAdd, tx.total, tx.customerId]);
        }

        await query.run('COMMIT');
        return { ...tx, id: txId, timestamp: timestamp };
    } catch (err) {
        await query.run('ROLLBACK');
        throw err;
    }
});

// Customers
ipcMain.handle('customers:getAll', async () => {
    return await query.all('SELECT * FROM customers');
});

ipcMain.handle('customers:add', async (event, customer) => {
    const result = await query.run(
        'INSERT INTO customers (name, email, phone, points, totalSpent) VALUES (?, ?, ?, ?, ?)',
        [customer.name, customer.email, customer.phone, 0, 0]
    );
    return { ...customer, id: result.lastID, points: 0, totalSpent: 0 };
});

ipcMain.handle('customers:update', async (event, customer) => {
    await query.run(
        'UPDATE customers SET name = ?, email = ?, phone = ?, points = ?, totalSpent = ? WHERE id = ?',
        [customer.name, customer.email, customer.phone, customer.points, customer.totalSpent, customer.id]
    );
    return customer;
});

ipcMain.handle('customers:delete', async (event, id) => {
    await query.run('DELETE FROM customers WHERE id = ?', [id]);
    return true;
});

// Settings
ipcMain.handle('settings:get', async () => {
    const rows = await query.all('SELECT * FROM settings');
    const settings = {};
    for (const row of rows) {
        settings[row.key] = JSON.parse(row.value);
    }
    return settings;
});

ipcMain.handle('settings:save', async (event, settings) => {
    await query.run('BEGIN TRANSACTION');
    try {
        for (const [key, value] of Object.entries(settings)) {
            await query.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
        }
        await query.run('COMMIT');
        return true;
    } catch (err) {
        await query.run('ROLLBACK');
        throw err;
    }
});

// Reports
ipcMain.handle('reports:getSalesData', async (event, { startDate, endDate }) => {
    const filtered = await query.all(`
        SELECT * FROM transactions 
        WHERE datetime(timestamp) BETWEEN datetime(?) AND datetime(?)
    `, [startDate, endDate]);

    for (const tx of filtered) {
        tx.items = await query.all('SELECT * FROM transaction_items WHERE transactionId = ?', [tx.id]);
    }

    const totalSales = filtered.reduce((sum, t) => sum + t.total, 0);
    const totalTransactions = filtered.length;
    const totalItems = filtered.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.quantity, 0), 0);

    const salesByDate = {};
    filtered.forEach(t => {
        const date = t.timestamp.split('T')[0];
        if (!salesByDate[date]) salesByDate[date] = { sales: 0, transactions: 0 };
        salesByDate[date].sales += t.total;
        salesByDate[date].transactions += 1;
    });

    const productSales = {};
    filtered.forEach(t => {
        t.items.forEach(item => {
            if (!productSales[item.name]) productSales[item.name] = { quantity: 0, revenue: 0 };
            productSales[item.name].quantity += item.quantity;
            productSales[item.name].revenue += item.price * item.quantity;
        });
    });

    const topProducts = Object.entries(productSales)
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

    return {
        totalSales,
        totalTransactions,
        totalItems,
        averageTransaction: totalTransactions > 0 ? totalSales / totalTransactions : 0,
        salesByDate,
        topProducts
    };
});

// Authentication
ipcMain.handle('auth:login', async (event, { username, password }) => {
    const user = await query.get(
        'SELECT * FROM users WHERE LOWER(username) = LOWER(?) AND password = ?',
        [username, password]
    );

    if (user) {
        const { password: _, ...userData } = user;
        return { success: true, user: userData };
    }
    return { success: false, error: 'Invalid username or password' };
});

ipcMain.handle('auth:getUsers', async () => {
    return await query.all('SELECT id, username, name, role, createdAt FROM users');
});

ipcMain.handle('auth:addUser', async (event, userData) => {
    try {
        const result = await query.run(
            'INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)',
            [userData.username, userData.password, userData.name, userData.role]
        );
        const newUser = await query.get('SELECT id, username, name, role, createdAt FROM users WHERE id = ?', [result.lastID]);
        return { success: true, user: newUser };
    } catch (error) {
        if (error.message.includes('UNIQUE constraint failed')) {
            return { success: false, error: 'Username already exists' };
        }
        return { success: false, error: error.message };
    }
});

ipcMain.handle('auth:updateUser', async (event, userData) => {
    try {
        if (userData.password) {
            await query.run(
                'UPDATE users SET username = ?, password = ?, name = ?, role = ? WHERE id = ?',
                [userData.username, userData.password, userData.name, userData.role, userData.id]
            );
        } else {
            await query.run(
                'UPDATE users SET username = ?, name = ?, role = ? WHERE id = ?',
                [userData.username, userData.name, userData.role, userData.id]
            );
        }
        const updatedUser = await query.get('SELECT id, username, name, role, createdAt FROM users WHERE id = ?', [userData.id]);
        return { success: true, user: updatedUser };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

ipcMain.handle('auth:deleteUser', async (event, id) => {
    const adminCountRow = await query.get('SELECT COUNT(*) as count FROM users WHERE role = ?', ['admin']);
    const userToDelete = await query.get('SELECT role FROM users WHERE id = ?', [id]);

    if (userToDelete?.role === 'admin' && adminCountRow.count <= 1) {
        return { success: false, error: 'Cannot delete the last admin user' };
    }

    await query.run('DELETE FROM users WHERE id = ?', [id]);
    return { success: true };
});
