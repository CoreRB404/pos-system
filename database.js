const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

let db;

function initDatabase(dataDir) {
    return new Promise((resolve, reject) => {
        const dbPath = path.join(dataDir, 'pos.db');
        db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error('Database connection error:', err);
                reject(err);
                return;
            }

            // Create tables
            db.serialize(() => {
                db.run(`
                    CREATE TABLE IF NOT EXISTS products (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        name TEXT NOT NULL,
                        price REAL NOT NULL,
                        category TEXT,
                        stock INTEGER DEFAULT 0,
                        barcode TEXT,
                        image TEXT
                    )
                `);

                db.run(`
                    CREATE TABLE IF NOT EXISTS customers (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        name TEXT NOT NULL,
                        email TEXT,
                        phone TEXT,
                        points INTEGER DEFAULT 0,
                        totalSpent REAL DEFAULT 0
                    )
                `);

                db.run(`
                    CREATE TABLE IF NOT EXISTS transactions (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
                        customerId INTEGER,
                        customerName TEXT,
                        subtotal REAL,
                        tax REAL,
                        total REAL,
                        paymentMethod TEXT,
                        FOREIGN KEY (customerId) REFERENCES customers (id)
                    )
                `);

                db.run(`
                    CREATE TABLE IF NOT EXISTS transaction_items (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        transactionId INTEGER,
                        productId INTEGER,
                        name TEXT,
                        price REAL,
                        quantity INTEGER,
                        FOREIGN KEY (transactionId) REFERENCES transactions (id)
                    )
                `);

                db.run(`
                    CREATE TABLE IF NOT EXISTS users (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        username TEXT UNIQUE NOT NULL,
                        password TEXT NOT NULL,
                        name TEXT,
                        role TEXT,
                        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
                    )
                `);

                db.run(`
                    CREATE TABLE IF NOT EXISTS settings (
                        key TEXT PRIMARY KEY,
                        value TEXT
                    )
                `, (err) => {
                    if (err && !err.message.includes('already exists')) {
                        reject(err);
                    } else {
                        resolve(db);
                    }
                });
            });
        });
    });
}

function seedDatabase() {
    return new Promise((resolve, reject) => {
        db.get('SELECT COUNT(*) as count FROM products', (err, row) => {
            if (err) { reject(err); return; }
            if (row.count > 0) { resolve(); return; }

            db.serialize(() => {
                // Sample Products
                const sampleProducts = [
                    ['Coffee', 4.99, 'Beverages', 100, '1234567890', '☕'],
                    ['Sandwich', 8.50, 'Food', 50, '1234567891', '🥪'],
                    ['Salad', 12.00, 'Food', 30, '1234567892', '🥗'],
                    ['Juice', 3.50, 'Beverages', 75, '1234567893', '🧃'],
                    ['Pastry', 5.25, 'Bakery', 40, '1234567894', '🥐'],
                    ['Tea', 3.99, 'Beverages', 80, '1234567895', '🍵'],
                    ['Burger', 10.99, 'Food', 45, '1234567896', '🍔'],
                    ['Pizza Slice', 4.50, 'Food', 60, '1234567897', '🍕'],
                    ['Ice Cream', 6.00, 'Desserts', 35, '1234567898', '🍦'],
                    ['Smoothie', 7.50, 'Beverages', 25, '1234567899', '🥤'],
                    ['Cookie', 2.50, 'Bakery', 100, '1234567800', '🍪'],
                    ['Cake Slice', 8.00, 'Desserts', 20, '1234567801', '🍰']
                ];

                const stmtProduct = db.prepare('INSERT INTO products (name, price, category, stock, barcode, image) VALUES (?, ?, ?, ?, ?, ?)');
                for (const p of sampleProducts) stmtProduct.run(p);
                stmtProduct.finalize();

                // Sample Customers
                const sampleCustomers = [
                    ['Walk-in Customer', '', '', 0, 0],
                    ['John Smith', 'john@email.com', '555-0101', 150, 450.00],
                    ['Sarah Johnson', 'sarah@email.com', '555-0102', 320, 890.50]
                ];

                const stmtCustomer = db.prepare('INSERT INTO customers (name, email, phone, points, totalSpent) VALUES (?, ?, ?, ?, ?)');
                for (const c of sampleCustomers) stmtCustomer.run(c);
                stmtCustomer.finalize();

                // Default Users
                const defaultUsers = [
                    ['admin', 'admin123', 'Administrator', 'admin'],
                    ['cashier', 'cashier123', 'Cashier', 'cashier']
                ];

                const stmtUser = db.prepare('INSERT OR IGNORE INTO users (username, password, name, role) VALUES (?, ?, ?, ?)');
                for (const u of defaultUsers) stmtUser.run(u);
                stmtUser.finalize();

                // Default Settings
                const defaultSettings = {
                    businessName: 'My Business',
                    currency: '$',
                    taxRate: 10,
                    receiptFooter: 'Thank you for your business!',
                    loyaltyPointsPerDollar: 1,
                };

                const stmtSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
                for (const [key, value] of Object.entries(defaultSettings)) {
                    stmtSetting.run(key, JSON.stringify(value));
                }
                stmtSetting.finalize(() => {
                    resolve();
                });
            });
        });
    });
}

// Promisified helpers
const query = {
    all: (sql, params = []) => new Promise((res, rej) => db.all(sql, params, (err, rows) => err ? rej(err) : res(rows))),
    get: (sql, params = []) => new Promise((res, rej) => db.get(sql, params, (err, row) => err ? rej(err) : res(row))),
    run: (sql, params = []) => new Promise((res, rej) => db.run(sql, params, function (err) { err ? rej(err) : res(this) })),
    exec: (sql) => new Promise((res, rej) => db.exec(sql, (err) => err ? rej(err) : res()))
};

module.exports = {
    initDatabase,
    seedDatabase,
    query,
    getDb: () => db
};
