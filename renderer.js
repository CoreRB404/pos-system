// ========================================
// POS Pro - Renderer Process
// ========================================

// App State
let products = [];
let customers = [];
let transactions = [];
let settings = {};
let cart = [];
let selectedPaymentMethod = 'cash';
let currentUser = null;

// Initialize App
document.addEventListener('DOMContentLoaded', async () => {
    initializeLogin();
    initializeLoginWindowControls();

    // Check for remembered user
    const rememberedUser = localStorage.getItem('rememberedUser');
    if (rememberedUser) {
        try {
            const user = JSON.parse(rememberedUser);
            currentUser = user;
            await showMainApp();
        } catch (e) {
            localStorage.removeItem('rememberedUser');
        }
    }
});

// ========================================
// Login System
// ========================================
function initializeLogin() {
    const loginForm = document.getElementById('login-form');
    const togglePassword = document.getElementById('toggle-password');
    const passwordInput = document.getElementById('login-password');
    const loginBtn = document.getElementById('btn-login');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', () => {
            const type = passwordInput.type === 'password' ? 'text' : 'password';
            passwordInput.type = type;
            document.getElementById('eye-icon').textContent = type === 'password' ? '👁️' : '🙈';
        });
    }

    // Ensure button is reset on start
    if (loginBtn) {
        loginBtn.disabled = false;
        loginBtn.innerHTML = `
            <span>Sign In</span>
            <svg class="login-arrow" viewBox="0 0 24 24" width="20" height="20">
                <path fill="currentColor" d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z" />
            </svg>
        `;
    }
}

function initializeLoginWindowControls() {
    const minimizeBtn = document.getElementById('login-btn-minimize');
    const maximizeBtn = document.getElementById('login-btn-maximize');
    const closeBtn = document.getElementById('login-btn-close');

    if (minimizeBtn) {
        minimizeBtn.addEventListener('click', () => window.electronAPI.minimize());
    }
    if (maximizeBtn) {
        maximizeBtn.addEventListener('click', () => window.electronAPI.maximize());
    }
    if (closeBtn) {
        closeBtn.addEventListener('click', () => window.electronAPI.close());
    }
}

async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const rememberMe = document.getElementById('remember-me').checked;
    const errorEl = document.getElementById('login-error');
    const loginBtn = document.getElementById('btn-login');

    if (!username || !password) {
        errorEl.textContent = 'Please enter username and password';
        return;
    }

    // Show loading state
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span>Signing in...</span>';

    try {
        const result = await window.electronAPI.login({ username, password });

        if (result.success) {
            currentUser = result.user;

            if (rememberMe) {
                localStorage.setItem('rememberedUser', JSON.stringify(result.user));
            }

            await showMainApp();
        } else {
            errorEl.textContent = result.error || 'Invalid credentials';
            loginBtn.disabled = false;
            loginBtn.innerHTML = '<span>Sign In</span><svg class="login-arrow" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/></svg>';
        }
    } catch (error) {
        console.error('Login error:', error);
        errorEl.textContent = 'An error occurred. Please try again.';
        loginBtn.disabled = false;
        loginBtn.innerHTML = '<span>Sign In</span><svg class="login-arrow" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/></svg>';
    }
}

async function showMainApp() {
    // Hide login screen
    const loginScreen = document.getElementById('login-screen');
    const mainApp = document.getElementById('main-app');

    if (loginScreen) loginScreen.style.display = 'none';
    if (mainApp) mainApp.style.display = 'flex';

    // Initialize UI first so it's responsive
    initializeWindowControls();
    initializeNavigation();
    initializeModals();
    initializePaymentModal();

    // Then load data
    await loadInitialData();

    // Initialize modules that depend on data
    initializePOS();
    initializeProducts();
    initializeCustomers();
    initializeTransactions();
    initializeReports();
    initializeSettings();
    setDefaultDates();
}

function logout() {
    currentUser = null;
    localStorage.removeItem('rememberedUser');

    // Show login screen
    const loginScreen = document.getElementById('login-screen');
    const mainApp = document.getElementById('main-app');

    if (loginScreen) loginScreen.style.display = 'flex';
    if (mainApp) mainApp.style.display = 'none';

    // Reset login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) loginForm.reset();

    const errorEl = document.getElementById('login-error');
    if (errorEl) errorEl.textContent = '';

    // Reset login button state
    const loginBtn = document.getElementById('btn-login');
    if (loginBtn) {
        loginBtn.disabled = false;
        loginBtn.innerHTML = `
            <span>Sign In</span>
            <svg class="login-arrow" viewBox="0 0 24 24" width="20" height="20">
                <path fill="currentColor" d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z" />
            </svg>
        `;
    }
}

// ========================================
// Window Controls
// ========================================
function initializeWindowControls() {
    const minimizeBtn = document.getElementById('btn-minimize');
    const maximizeBtn = document.getElementById('btn-maximize');
    const closeBtn = document.getElementById('btn-close');

    if (minimizeBtn) {
        minimizeBtn.addEventListener('click', () => {
            window.electronAPI.minimize();
        });
    }

    if (maximizeBtn) {
        maximizeBtn.addEventListener('click', () => {
            window.electronAPI.maximize();
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            window.electronAPI.close();
        });
    }
}

// ========================================
// Data Loading
// ========================================
async function loadInitialData() {
    try {
        const [loadedProducts, loadedCustomers, loadedTransactions, loadedSettings] = await Promise.all([
            window.electronAPI.getProducts().catch(() => []),
            window.electronAPI.getCustomers().catch(() => []),
            window.electronAPI.getTransactions().catch(() => []),
            window.electronAPI.getSettings().catch(() => ({}))
        ]);

        products = loadedProducts || [];
        customers = loadedCustomers || [];
        transactions = loadedTransactions || [];
        settings = loadedSettings || {};

        renderPOSProducts();
        renderProductsTable();
        renderCustomersTable();
        renderTransactionsTable();
        updateCustomerDropdown();
        loadSettings();
    } catch (error) {
        console.error('Error loading data:', error);
        showToast('Error loading data', 'error');
        // Final fallback
        products = products || [];
        customers = customers || [];
        transactions = transactions || [];
        settings = settings || {};
    }
}

// ========================================
// Navigation
// ========================================
function initializeNavigation() {
    const sidebar = document.querySelector('.sidebar');
    if (!sidebar) return;

    sidebar.onclick = (e) => {
        const navItem = e.target.closest('.nav-item');
        if (!navItem) return;

        e.preventDefault();

        if (navItem.id === 'logout-btn' || navItem.classList.contains('logout-btn')) {
            logout();
        } else {
            const page = navItem.dataset.page;
            if (page) navigateTo(page);
        }
    };
}

function navigateTo(page) {
    // Update nav buttons
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === page);
    });

    // Update pages
    document.querySelectorAll('.page').forEach(p => {
        p.classList.toggle('active', p.id === `page-${page}`);
    });
}

// ========================================
// POS Module
// ========================================
function initializePOS() {
    // Search
    const searchInput = document.getElementById('pos-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            filterPOSProducts(e.target.value);
        });
    }

    // Cart actions
    const clearBtn = document.getElementById('btn-clear-cart');
    const holdBtn = document.getElementById('btn-hold-order');
    const payBtn = document.getElementById('btn-pay');

    if (clearBtn) clearBtn.addEventListener('click', clearCart);
    if (holdBtn) holdBtn.addEventListener('click', holdOrder);
    if (payBtn) payBtn.addEventListener('click', openPaymentModal);

    // Update tax rate display
    const taxRateEl = document.getElementById('tax-rate');
    if (taxRateEl) taxRateEl.textContent = settings.taxRate || 10;
}

function renderPOSProducts(filteredProducts = null) {
    const grid = document.getElementById('pos-products-grid');
    if (!grid) return;

    const productsToRender = filteredProducts || products;

    // Update category filters
    const categories = [...new Set(products.map(p => p.category))];
    const filtersContainer = document.getElementById('category-filters');
    if (filtersContainer) {
        filtersContainer.innerHTML = `
            <button class="category-btn active" data-category="all">All</button>
            ${categories.map(cat => `
                <button class="category-btn" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>
            `).join('')}
        `;

        // Category filter events - use event delegation
        filtersContainer.onclick = (e) => {
            const btn = e.target.closest('.category-btn');
            if (!btn) return;

            filtersContainer.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const category = btn.dataset.category;
            if (category === 'all') {
                renderPOSProducts();
            } else {
                renderPOSProducts(products.filter(p => p.category === category));
            }
        };
    }

    // Render products - use event delegation for better performance
    grid.innerHTML = productsToRender.map(product => `
        <div class="product-card ${product.stock <= 0 ? 'out-of-stock' : ''}" 
             data-id="${product.id}">
            <span class="product-image">${product.image || '📦'}</span>
            <div class="product-name">${escapeHtml(product.name)}</div>
            <div class="product-price">${formatCurrency(product.price)}</div>
            <div class="product-stock">${product.stock} in stock</div>
        </div>
    `).join('');

    // Add click handler via event delegation
    grid.onclick = (e) => {
        const card = e.target.closest('.product-card');
        if (card && !card.classList.contains('out-of-stock')) {
            const productId = parseInt(card.dataset.id);
            addToCart(productId);
        }
    };
}

function filterPOSProducts(query) {
    const filtered = products.filter(p =>
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        (p.barcode && p.barcode.includes(query))
    );
    renderPOSProducts(filtered);
}

function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product || product.stock <= 0) return;

    const existingItem = cart.find(item => item.productId === productId);

    if (existingItem) {
        if (existingItem.quantity < product.stock) {
            existingItem.quantity++;
        } else {
            showToast('Not enough stock', 'warning');
            return;
        }
    } else {
        cart.push({
            productId: product.id,
            name: product.name,
            price: product.price,
            image: product.image,
            quantity: 1
        });
    }

    renderCart();
    showToast(`Added ${product.name} to cart`, 'success');
}

function updateCartItemQuantity(productId, delta) {
    const item = cart.find(i => i.productId === productId);
    const product = products.find(p => p.id === productId);

    if (!item) return;

    const newQuantity = item.quantity + delta;

    if (newQuantity <= 0) {
        removeFromCart(productId);
    } else if (newQuantity <= product.stock) {
        item.quantity = newQuantity;
        renderCart();
    } else {
        showToast('Not enough stock', 'warning');
    }
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.productId !== productId);
    renderCart();
}

function renderCart() {
    const container = document.getElementById('cart-items');
    if (!container) return;

    if (cart.length === 0) {
        container.innerHTML = `
            <div class="cart-empty">
                <span class="cart-empty-icon">🛒</span>
                <p>Cart is empty</p>
                <p class="cart-empty-hint">Add products to start a sale</p>
            </div>
        `;
    } else {
        container.innerHTML = cart.map(item => `
            <div class="cart-item" data-product-id="${item.productId}">
                <span class="cart-item-image">${item.image || '📦'}</span>
                <div class="cart-item-details">
                    <div class="cart-item-name">${escapeHtml(item.name)}</div>
                    <div class="cart-item-price">${formatCurrency(item.price)} each</div>
                </div>
                <div class="cart-item-quantity">
                    <button class="qty-btn qty-minus">−</button>
                    <span class="qty-value">${item.quantity}</span>
                    <button class="qty-btn qty-plus">+</button>
                </div>
                <div class="cart-item-total">${formatCurrency(item.price * item.quantity)}</div>
                <button class="cart-item-remove">×</button>
            </div>
        `).join('');

        // Add event delegation for cart items
        container.onclick = (e) => {
            const cartItem = e.target.closest('.cart-item');
            if (!cartItem) return;

            const productId = parseInt(cartItem.dataset.productId);

            if (e.target.classList.contains('qty-minus')) {
                updateCartItemQuantity(productId, -1);
            } else if (e.target.classList.contains('qty-plus')) {
                updateCartItemQuantity(productId, 1);
            } else if (e.target.classList.contains('cart-item-remove')) {
                removeFromCart(productId);
            }
        };
    }

    updateCartTotals();
}

function getCartTotals() {
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const taxRate = settings.taxRate || 10;
    const tax = subtotal * (taxRate / 100);
    const total = subtotal + tax;

    return { subtotal, tax, total, taxRate };
}

function updateCartTotals() {
    const { subtotal, tax, total } = getCartTotals();

    const subtotalEl = document.getElementById('cart-subtotal');
    const taxEl = document.getElementById('cart-tax');
    const totalEl = document.getElementById('cart-total');

    if (subtotalEl) subtotalEl.textContent = formatCurrency(subtotal);
    if (taxEl) taxEl.textContent = formatCurrency(tax);
    if (totalEl) totalEl.textContent = formatCurrency(total);
}

function clearCart() {
    if (cart.length > 0) {
        cart = [];
        renderCart();
        showToast('Cart cleared', 'success');
    }
}

function holdOrder() {
    if (cart.length > 0) {
        // Store in localStorage for later
        const heldOrders = JSON.parse(localStorage.getItem('heldOrders') || '[]');
        heldOrders.push({
            items: [...cart],
            timestamp: new Date().toISOString(),
            customerId: document.getElementById('cart-customer').value
        });
        localStorage.setItem('heldOrders', JSON.stringify(heldOrders));
        cart = [];
        renderCart();
        showToast('Order held for later', 'success');
    }
}

// ========================================
// Payment Modal
// ========================================
function initializePaymentModal() {
    // Payment method selection
    const paymentOptions = document.querySelectorAll('.payment-option');
    paymentOptions.forEach(option => {
        option.addEventListener('click', () => {
            paymentOptions.forEach(o => o.classList.remove('active'));
            option.classList.add('active');
            selectedPaymentMethod = option.dataset.method;

            const cashPayment = document.getElementById('cash-payment');
            if (cashPayment) {
                cashPayment.style.display = selectedPaymentMethod === 'cash' ? 'block' : 'none';
            }
        });
    });

    // Cash received input
    const cashReceivedInput = document.getElementById('cash-received');
    if (cashReceivedInput) {
        cashReceivedInput.addEventListener('input', updateChange);
    }

    // Quick cash buttons
    const quickCashContainer = document.querySelector('.quick-cash');
    if (quickCashContainer) {
        quickCashContainer.onclick = (e) => {
            const btn = e.target.closest('.quick-cash-btn');
            if (!btn) return;

            const amount = btn.dataset.amount;
            const { total } = getCartTotals();
            const cashInput = document.getElementById('cash-received');

            if (cashInput) {
                if (amount === 'exact') {
                    cashInput.value = total.toFixed(2);
                } else {
                    cashInput.value = parseFloat(amount).toFixed(2);
                }
                updateChange();
            }
        };
    }

    // Complete payment button
    const completeBtn = document.getElementById('btn-complete-payment');
    if (completeBtn) {
        completeBtn.addEventListener('click', completePayment);
    }
}

function openPaymentModal() {
    if (cart.length === 0) {
        showToast('Cart is empty', 'warning');
        return;
    }

    const { subtotal, tax, total } = getCartTotals();

    // Render payment items
    const paymentItems = document.getElementById('payment-items');
    if (paymentItems) {
        paymentItems.innerHTML = cart.map(item => `
            <div class="payment-item">
                <span>${escapeHtml(item.name)} × ${item.quantity}</span>
                <span>${formatCurrency(item.price * item.quantity)}</span>
            </div>
        `).join('');
    }

    const paymentSubtotal = document.getElementById('payment-subtotal');
    const paymentTax = document.getElementById('payment-tax');
    const paymentTotal = document.getElementById('payment-total');

    if (paymentSubtotal) paymentSubtotal.textContent = formatCurrency(subtotal);
    if (paymentTax) paymentTax.textContent = formatCurrency(tax);
    if (paymentTotal) paymentTotal.textContent = formatCurrency(total);

    // Reset cash input
    const cashReceived = document.getElementById('cash-received');
    const changeAmount = document.getElementById('change-amount');
    if (cashReceived) cashReceived.value = '';
    if (changeAmount) changeAmount.textContent = formatCurrency(0);

    // Reset payment method
    selectedPaymentMethod = 'cash';
    document.querySelectorAll('.payment-option').forEach((o, i) => {
        o.classList.toggle('active', i === 0);
    });
    const cashPayment = document.getElementById('cash-payment');
    if (cashPayment) cashPayment.style.display = 'block';

    openModal('payment-modal');
}

function updateChange() {
    const { total } = getCartTotals();
    const cashReceivedInput = document.getElementById('cash-received');
    const changeAmountEl = document.getElementById('change-amount');

    if (cashReceivedInput && changeAmountEl) {
        const cashReceived = parseFloat(cashReceivedInput.value) || 0;
        const change = Math.max(0, cashReceived - total);
        changeAmountEl.textContent = formatCurrency(change);
    }
}

async function completePayment() {
    const { total, subtotal, tax } = getCartTotals();
    const customerSelect = document.getElementById('cart-customer');
    const customerId = customerSelect ? parseInt(customerSelect.value) : 1;
    const customer = customers.find(c => c.id === customerId);

    // Validate cash payment
    if (selectedPaymentMethod === 'cash') {
        const cashReceivedInput = document.getElementById('cash-received');
        const cashReceived = cashReceivedInput ? parseFloat(cashReceivedInput.value) || 0 : 0;
        if (cashReceived < total) {
            showToast('Insufficient payment amount', 'error');
            return;
        }
    }

    // Create transaction
    const transaction = {
        items: cart.map(item => ({
            productId: item.productId,
            name: item.name,
            price: item.price,
            quantity: item.quantity
        })),
        subtotal,
        tax,
        total,
        paymentMethod: selectedPaymentMethod,
        customerId,
        customerName: customer ? customer.name : 'Walk-in Customer'
    };

    try {
        const savedTransaction = await window.electronAPI.addTransaction(transaction);
        transactions.unshift(savedTransaction);

        // Refresh products (stock updated)
        products = await window.electronAPI.getProducts();
        renderPOSProducts();
        renderProductsTable();
        renderTransactionsTable();

        // Show receipt
        showReceipt(savedTransaction);

        // Clear cart
        cart = [];
        renderCart();
        closeModal('payment-modal');

        showToast('Sale completed successfully!', 'success');
    } catch (error) {
        console.error('Error completing sale:', error);
        showToast('Error completing sale', 'error');
    }
}

function showReceipt(transaction) {
    const receiptContent = document.getElementById('receipt-content');
    if (!receiptContent) return;

    const date = new Date(transaction.timestamp);

    receiptContent.innerHTML = `
        <div class="receipt-header">
            <h2>${escapeHtml(settings.businessName || 'POS Pro')}</h2>
            <p>${date.toLocaleDateString()} ${date.toLocaleTimeString()}</p>
            <p>Transaction #${transaction.id}</p>
        </div>
        <div class="receipt-items">
            ${transaction.items.map(item => `
                <div class="receipt-item">
                    <span class="receipt-item-name">${escapeHtml(item.name)} × ${item.quantity}</span>
                    <span>${formatCurrency(item.price * item.quantity)}</span>
                </div>
            `).join('')}
        </div>
        <div class="receipt-totals">
            <div class="receipt-row">
                <span>Subtotal</span>
                <span>${formatCurrency(transaction.subtotal)}</span>
            </div>
            <div class="receipt-row">
                <span>Tax</span>
                <span>${formatCurrency(transaction.tax)}</span>
            </div>
            <div class="receipt-row total">
                <span>Total</span>
                <span>${formatCurrency(transaction.total)}</span>
            </div>
            <div class="receipt-row">
                <span>Payment</span>
                <span>${transaction.paymentMethod.toUpperCase()}</span>
            </div>
        </div>
        <div class="receipt-footer">
            <p>${escapeHtml(settings.receiptFooter || 'Thank you for your business!')}</p>
        </div>
    `;

    openModal('receipt-modal');

    // Print button
    const printBtn = document.getElementById('btn-print-receipt');
    if (printBtn) {
        printBtn.onclick = () => {
            window.print();
        };
    }
}

// ========================================
// Products Module
// ========================================
function initializeProducts() {
    // Search
    const searchInput = document.getElementById('products-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            renderProductsTable(e.target.value);
        });
    }

    // Add product button
    const addBtn = document.getElementById('btn-add-product');
    if (addBtn) {
        addBtn.addEventListener('click', () => {
            openProductModal();
        });
    }

    // Save product button
    const saveBtn = document.getElementById('btn-save-product');
    if (saveBtn) {
        saveBtn.addEventListener('click', saveProduct);
    }
}

function renderProductsTable(searchQuery = '') {
    const tbody = document.getElementById('products-tbody');
    if (!tbody) return;

    const filteredProducts = searchQuery
        ? products.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
        : products;

    if (filteredProducts.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <span class="empty-state-icon">📦</span>
                    <h3>No products found</h3>
                    <p>Add products to get started</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredProducts.map(product => `
        <tr data-product-id="${product.id}">
            <td><span style="font-size: 24px;">${product.image || '📦'}</span></td>
            <td><strong>${escapeHtml(product.name)}</strong></td>
            <td>${escapeHtml(product.category)}</td>
            <td>${formatCurrency(product.price)}</td>
            <td>
                <span style="color: ${product.stock <= 10 ? 'var(--accent-danger)' : 'var(--accent-success)'}">
                    ${product.stock}
                </span>
            </td>
            <td><code>${escapeHtml(product.barcode || '-')}</code></td>
            <td>
                <div class="table-actions">
                    <button class="btn-edit">Edit</button>
                    <button class="delete btn-delete">Delete</button>
                </div>
            </td>
        </tr>
    `).join('');

    // Event delegation for table actions
    tbody.onclick = (e) => {
        const row = e.target.closest('tr');
        if (!row) return;

        const productId = parseInt(row.dataset.productId);

        if (e.target.classList.contains('btn-edit')) {
            editProduct(productId);
        } else if (e.target.classList.contains('btn-delete')) {
            deleteProduct(productId);
        }
    };
}

function openProductModal(product = null) {
    const title = document.getElementById('product-modal-title');

    if (product) {
        if (title) title.textContent = 'Edit Product';
        document.getElementById('product-id').value = product.id;
        document.getElementById('product-name').value = product.name;
        document.getElementById('product-price').value = product.price;
        document.getElementById('product-stock').value = product.stock;
        document.getElementById('product-category').value = product.category;
        document.getElementById('product-barcode').value = product.barcode || '';
        document.getElementById('product-image').value = product.image || '';
    } else {
        if (title) title.textContent = 'Add Product';
        const form = document.getElementById('product-form');
        if (form) form.reset();
        const idField = document.getElementById('product-id');
        if (idField) idField.value = '';
    }

    openModal('product-modal');
}

function editProduct(id) {
    const product = products.find(p => p.id === id);
    if (product) {
        openProductModal(product);
    }
}

async function saveProduct() {
    const idField = document.getElementById('product-id');
    const id = idField ? idField.value : '';

    const productData = {
        name: (document.getElementById('product-name').value || '').trim(),
        price: parseFloat(document.getElementById('product-price').value),
        stock: parseInt(document.getElementById('product-stock').value),
        category: (document.getElementById('product-category').value || '').trim(),
        barcode: (document.getElementById('product-barcode').value || '').trim(),
        image: (document.getElementById('product-image').value || '').trim() || '📦'
    };

    if (!productData.name || isNaN(productData.price) || isNaN(productData.stock)) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    try {
        if (id) {
            productData.id = parseInt(id);
            await window.electronAPI.updateProduct(productData);
            const index = products.findIndex(p => p.id === productData.id);
            if (index !== -1) {
                products[index] = productData;
            }
            showToast('Product updated', 'success');
        } else {
            const newProduct = await window.electronAPI.addProduct(productData);
            products.push(newProduct);
            showToast('Product added', 'success');
        }

        renderProductsTable();
        renderPOSProducts();
        closeModal('product-modal');
    } catch (error) {
        console.error('Error saving product:', error);
        showToast('Error saving product', 'error');
    }
}

async function deleteProduct(id) {
    if (confirm('Are you sure you want to delete this product?')) {
        try {
            await window.electronAPI.deleteProduct(id);
            products = products.filter(p => p.id !== id);
            renderProductsTable();
            renderPOSProducts();
            showToast('Product deleted', 'success');
        } catch (error) {
            console.error('Error deleting product:', error);
            showToast('Error deleting product', 'error');
        }
    }
}

// ========================================
// Customers Module
// ========================================
function initializeCustomers() {
    // Search
    const searchInput = document.getElementById('customers-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            renderCustomersTable(e.target.value);
        });
    }

    // Add customer button
    const addBtn = document.getElementById('btn-add-customer');
    if (addBtn) {
        addBtn.addEventListener('click', () => {
            openCustomerModal();
        });
    }

    // Save customer button
    const saveBtn = document.getElementById('btn-save-customer');
    if (saveBtn) {
        saveBtn.addEventListener('click', saveCustomer);
    }
}

function renderCustomersTable(searchQuery = '') {
    const tbody = document.getElementById('customers-tbody');
    if (!tbody) return;

    const filteredCustomers = searchQuery
        ? customers.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
        : customers;

    if (filteredCustomers.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    <span class="empty-state-icon">👥</span>
                    <h3>No customers found</h3>
                    <p>Add customers to build relationships</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredCustomers.map(customer => `
        <tr data-customer-id="${customer.id}">
            <td><strong>${escapeHtml(customer.name)}</strong></td>
            <td>${escapeHtml(customer.email || '-')}</td>
            <td>${escapeHtml(customer.phone || '-')}</td>
            <td><span style="color: var(--accent-warning);">⭐ ${customer.points}</span></td>
            <td>${formatCurrency(customer.totalSpent)}</td>
            <td>
                <div class="table-actions">
                    <button class="btn-edit">Edit</button>
                    ${customer.id !== 1 ? `<button class="delete btn-delete">Delete</button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');

    // Event delegation for table actions
    tbody.onclick = (e) => {
        const row = e.target.closest('tr');
        if (!row) return;

        const customerId = parseInt(row.dataset.customerId);

        if (e.target.classList.contains('btn-edit')) {
            editCustomer(customerId);
        } else if (e.target.classList.contains('btn-delete')) {
            deleteCustomer(customerId);
        }
    };
}

function updateCustomerDropdown() {
    const select = document.getElementById('cart-customer');
    if (!select) return;

    select.innerHTML = customers.map(c => `
        <option value="${c.id}">${escapeHtml(c.name)}${c.points > 0 ? ` (${c.points} pts)` : ''}</option>
    `).join('');
}

function openCustomerModal(customer = null) {
    const title = document.getElementById('customer-modal-title');

    if (customer) {
        if (title) title.textContent = 'Edit Customer';
        document.getElementById('customer-id').value = customer.id;
        document.getElementById('customer-name').value = customer.name;
        document.getElementById('customer-email').value = customer.email || '';
        document.getElementById('customer-phone').value = customer.phone || '';
    } else {
        if (title) title.textContent = 'Add Customer';
        const form = document.getElementById('customer-form');
        if (form) form.reset();
        const idField = document.getElementById('customer-id');
        if (idField) idField.value = '';
    }

    openModal('customer-modal');
}

function editCustomer(id) {
    const customer = customers.find(c => c.id === id);
    if (customer) {
        openCustomerModal(customer);
    }
}

async function saveCustomer() {
    const idField = document.getElementById('customer-id');
    const id = idField ? idField.value : '';

    const customerData = {
        name: (document.getElementById('customer-name').value || '').trim(),
        email: (document.getElementById('customer-email').value || '').trim(),
        phone: (document.getElementById('customer-phone').value || '').trim()
    };

    if (!customerData.name) {
        showToast('Please enter customer name', 'error');
        return;
    }

    try {
        if (id) {
            const existingCustomer = customers.find(c => c.id === parseInt(id));
            customerData.id = parseInt(id);
            customerData.points = existingCustomer ? existingCustomer.points : 0;
            customerData.totalSpent = existingCustomer ? existingCustomer.totalSpent : 0;
            await window.electronAPI.updateCustomer(customerData);
            const index = customers.findIndex(c => c.id === customerData.id);
            if (index !== -1) {
                customers[index] = customerData;
            }
            showToast('Customer updated', 'success');
        } else {
            const newCustomer = await window.electronAPI.addCustomer(customerData);
            customers.push(newCustomer);
            showToast('Customer added', 'success');
        }

        renderCustomersTable();
        updateCustomerDropdown();
        closeModal('customer-modal');
    } catch (error) {
        console.error('Error saving customer:', error);
        showToast('Error saving customer', 'error');
    }
}

async function deleteCustomer(id) {
    if (confirm('Are you sure you want to delete this customer?')) {
        try {
            await window.electronAPI.deleteCustomer(id);
            customers = customers.filter(c => c.id !== id);
            renderCustomersTable();
            updateCustomerDropdown();
            showToast('Customer deleted', 'success');
        } catch (error) {
            console.error('Error deleting customer:', error);
            showToast('Error deleting customer', 'error');
        }
    }
}

// ========================================
// Transactions Module
// ========================================
function initializeTransactions() {
    const startDate = document.getElementById('transactions-start-date');
    const endDate = document.getElementById('transactions-end-date');

    if (startDate) startDate.addEventListener('change', renderTransactionsTable);
    if (endDate) endDate.addEventListener('change', renderTransactionsTable);
}

function renderTransactionsTable() {
    const tbody = document.getElementById('transactions-tbody');
    if (!tbody) return;

    const startDateEl = document.getElementById('transactions-start-date');
    const endDateEl = document.getElementById('transactions-end-date');
    const startDate = startDateEl ? startDateEl.value : '';
    const endDate = endDateEl ? endDateEl.value : '';

    let filteredTransactions = [...transactions];

    if (startDate) {
        filteredTransactions = filteredTransactions.filter(t =>
            t.timestamp >= startDate
        );
    }

    if (endDate) {
        filteredTransactions = filteredTransactions.filter(t =>
            t.timestamp.split('T')[0] <= endDate
        );
    }

    // Sort by newest first
    filteredTransactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (filteredTransactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <span class="empty-state-icon">📋</span>
                    <h3>No transactions found</h3>
                    <p>Complete a sale to see transactions here</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredTransactions.map(transaction => {
        const date = new Date(transaction.timestamp);
        return `
            <tr data-transaction-id="${transaction.id}">
                <td><code>#${transaction.id}</code></td>
                <td>${date.toLocaleDateString()} ${date.toLocaleTimeString()}</td>
                <td>${escapeHtml(transaction.customerName || 'Walk-in')}</td>
                <td>${transaction.items.reduce((sum, i) => sum + i.quantity, 0)} items</td>
                <td>
                    <span style="text-transform: capitalize; background: var(--bg-tertiary); padding: 4px 8px; border-radius: 4px;">
                        ${transaction.paymentMethod}
                    </span>
                </td>
                <td><strong>${formatCurrency(transaction.total)}</strong></td>
                <td>
                    <div class="table-actions">
                        <button class="btn-view">View</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    // Event delegation for view button
    tbody.onclick = (e) => {
        if (e.target.classList.contains('btn-view')) {
            const row = e.target.closest('tr');
            if (row) {
                const transactionId = parseInt(row.dataset.transactionId);
                viewTransaction(transactionId);
            }
        }
    };
}

function viewTransaction(id) {
    const transaction = transactions.find(t => t.id === id);
    if (transaction) {
        showReceipt(transaction);
    }
}

// ========================================
// Reports Module
// ========================================
function initializeReports() {
    const generateBtn = document.getElementById('btn-generate-report');
    if (generateBtn) {
        generateBtn.addEventListener('click', generateReport);
    }
}

async function generateReport() {
    const startDateEl = document.getElementById('reports-start-date');
    const endDateEl = document.getElementById('reports-end-date');
    const startDate = startDateEl ? startDateEl.value : '';
    const endDate = endDateEl ? endDateEl.value : '';

    if (!startDate || !endDate) {
        showToast('Please select date range', 'warning');
        return;
    }

    try {
        const data = await window.electronAPI.getSalesData({
            startDate: new Date(startDate).toISOString(),
            endDate: new Date(endDate + 'T23:59:59').toISOString()
        });

        // Update stats
        const totalSalesEl = document.getElementById('report-total-sales');
        const totalTransactionsEl = document.getElementById('report-total-transactions');
        const totalItemsEl = document.getElementById('report-total-items');
        const avgTransactionEl = document.getElementById('report-avg-transaction');

        if (totalSalesEl) totalSalesEl.textContent = formatCurrency(data.totalSales);
        if (totalTransactionsEl) totalTransactionsEl.textContent = data.totalTransactions;
        if (totalItemsEl) totalItemsEl.textContent = data.totalItems;
        if (avgTransactionEl) avgTransactionEl.textContent = formatCurrency(data.averageTransaction);

        // Render chart
        renderSalesChart(data.salesByDate);

        // Render top products
        renderTopProducts(data.topProducts);

        showToast('Report generated', 'success');
    } catch (error) {
        console.error('Error generating report:', error);
        showToast('Error generating report', 'error');
    }
}

function renderSalesChart(salesByDate) {
    const container = document.getElementById('sales-chart');
    if (!container) return;

    const dates = Object.keys(salesByDate).sort();

    if (dates.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); text-align: center; width: 100%;">No data available</p>';
        return;
    }

    const maxSales = Math.max(...dates.map(d => salesByDate[d].sales));

    container.innerHTML = dates.map(date => {
        const height = maxSales > 0 ? (salesByDate[date].sales / maxSales) * 100 : 0;
        return `
            <div class="chart-bar" 
                 style="height: ${Math.max(4, height)}%;" 
                 data-value="${formatCurrency(salesByDate[date].sales)}"
                 title="${date}: ${formatCurrency(salesByDate[date].sales)}">
            </div>
        `;
    }).join('');
}

function renderTopProducts(topProducts) {
    const container = document.getElementById('top-products-list');
    if (!container) return;

    if (topProducts.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); text-align: center;">No products sold</p>';
        return;
    }

    container.innerHTML = topProducts.map((product, index) => `
        <div class="top-product-item">
            <span class="top-product-rank">${index + 1}</span>
            <div class="top-product-info">
                <div class="top-product-name">${escapeHtml(product.name)}</div>
                <div class="top-product-stats">${product.quantity} sold</div>
            </div>
            <div class="top-product-revenue">${formatCurrency(product.revenue)}</div>
        </div>
    `).join('');
}

// ========================================
// Settings Module
// ========================================
function initializeSettings() {
    const saveBtn = document.getElementById('btn-save-settings');
    if (saveBtn) {
        saveBtn.addEventListener('click', saveSettings);
    }
}

function loadSettings() {
    const businessNameEl = document.getElementById('setting-business-name');
    const currencyEl = document.getElementById('setting-currency');
    const taxRateEl = document.getElementById('setting-tax-rate');
    const loyaltyPointsEl = document.getElementById('setting-loyalty-points');
    const receiptFooterEl = document.getElementById('setting-receipt-footer');

    if (businessNameEl) businessNameEl.value = settings.businessName || '';
    if (currencyEl) currencyEl.value = settings.currency || '$';
    if (taxRateEl) taxRateEl.value = settings.taxRate || 10;
    if (loyaltyPointsEl) loyaltyPointsEl.value = settings.loyaltyPointsPerDollar || 1;
    if (receiptFooterEl) receiptFooterEl.value = settings.receiptFooter || '';

    // Update tax rate display in POS
    const taxRateDisplay = document.getElementById('tax-rate');
    if (taxRateDisplay) taxRateDisplay.textContent = settings.taxRate || 10;
}

async function saveSettings() {
    const newSettings = {
        businessName: (document.getElementById('setting-business-name').value || '').trim(),
        currency: (document.getElementById('setting-currency').value || '').trim() || '$',
        taxRate: parseFloat(document.getElementById('setting-tax-rate').value) || 10,
        loyaltyPointsPerDollar: parseFloat(document.getElementById('setting-loyalty-points').value) || 1,
        receiptFooter: (document.getElementById('setting-receipt-footer').value || '').trim()
    };

    try {
        await window.electronAPI.saveSettings(newSettings);
        settings = newSettings;
        loadSettings();
        updateCartTotals();
        showToast('Settings saved', 'success');
    } catch (error) {
        console.error('Error saving settings:', error);
        showToast('Error saving settings', 'error');
    }
}

// ========================================
// Utility Functions
// ========================================
function formatCurrency(amount) {
    const currency = settings.currency || '$';
    return `${currency}${(amount || 0).toFixed(2)}`;
}

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function setDefaultDates() {
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);

    const formatDate = (date) => date.toISOString().split('T')[0];

    // Transactions dates
    const transStartDate = document.getElementById('transactions-start-date');
    const transEndDate = document.getElementById('transactions-end-date');
    if (transStartDate) transStartDate.value = formatDate(thirtyDaysAgo);
    if (transEndDate) transEndDate.value = formatDate(today);

    // Reports dates
    const reportStartDate = document.getElementById('reports-start-date');
    const reportEndDate = document.getElementById('reports-end-date');
    if (reportStartDate) reportStartDate.value = formatDate(thirtyDaysAgo);
    if (reportEndDate) reportEndDate.value = formatDate(today);
}

// ========================================
// Modal Functions
// ========================================
function initializeModals() {
    // Close modal on overlay click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', () => {
            const modal = overlay.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
            }
        });
    });

    // Close modal on X button click
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
            }
        });
    });
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

// ========================================
// Toast Notifications
// ========================================
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠'
    };

    toast.innerHTML = `
        <span class="toast-icon">${icons[type] || icons.success}</span>
        <span class="toast-message">${escapeHtml(message)}</span>
        <button class="toast-close">×</button>
    `;

    // Close button handler
    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.remove();
    });

    container.appendChild(toast);

    // Auto remove after 3 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.remove();
        }
    }, 3000);
}

// ========================================
// Make functions available globally for onclick handlers
// ========================================
window.addToCart = addToCart;
window.updateCartItemQuantity = updateCartItemQuantity;
window.removeFromCart = removeFromCart;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;
window.editCustomer = editCustomer;
window.deleteCustomer = deleteCustomer;
window.viewTransaction = viewTransaction;
window.openModal = openModal;
window.closeModal = closeModal;
window.openProductModal = openProductModal;
window.openCustomerModal = openCustomerModal;
window.showReceipt = showReceipt;
window.generateReport = generateReport;
window.navigateTo = navigateTo;
window.logout = logout;
