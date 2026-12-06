if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(console.error);
}

let products = JSON.parse(localStorage.getItem('pos_products')) || [
    { id: 1, name: 'Эспрессо', price: 120, stock: 50, barcode: '1001' },
    { id: 2, name: 'Капучино', price: 180, stock: 40, barcode: '1002' },
    { id: 3, name: 'Круассан', price: 150, stock: 15, barcode: '1003' },
    { id: 4, name: 'Вода 0.5л', price: 80, stock: 30, barcode: '4600001' }
];
let cart = [];
let stats = JSON.parse(localStorage.getItem('pos_stats')) || { revenue: 0, count: 0 };
let html5QrCode = null;
let isScanning = false;

function saveState() {
    localStorage.setItem('pos_products', JSON.stringify(products));
    localStorage.setItem('pos_stats', JSON.stringify(stats));
}

function renderCatalog() {
    const catEl = document.getElementById('catalog');
    catEl.innerHTML = '';
    products.forEach(p => {
        const card = document.createElement('div');
        card.className = 'product-card' + (p.stock <= 0 ? ' out-of-stock' : '');
        card.innerHTML = `
            <div>
                <div class="product-name">${p.name}</div>
                <div class="product-stock">Остаток: ${p.stock} шт.</div>
            </div>
            <div class="product-price">${p.price} ₽</div>
        `;
        card.onclick = () => addToCart(p);
        catEl.appendChild(card);
    });
}

function addToCart(product) {
    if (product.stock <= 0) {
        alert('Товар закончился на складе!');
        return;
    }
    const existing = cart.find(item => item.id === product.id);
    if (existing) {
        if (existing.qty >= product.stock) {
            alert('Нельзя добавить больше, чем есть на складе');
            return;
        }
        existing.qty++;
    } else {
        cart.push({ ...product, qty: 1 });
    }
    renderCart();
}

function changeQty(id, delta) {
    const item = cart.find(i => i.id === id);
    const product = products.find(p => p.id === id);
    if (!item || !product) return;

    if (delta > 0 && item.qty >= product.stock) {
        alert('Больше нет на складе');
        return;
    }
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
    renderCart();
}

function clearCart() {
    cart = [];
    renderCart();
}

function renderCart() {
    const itemsEl = document.getElementById('receipt-items');
    const totalEl = document.getElementById('total-sum');
    const payBtn = document.getElementById('pay-btn');

    if (cart.length === 0) {
        itemsEl.innerHTML = '<div style="color: #888; text-align: center; margin-top: 20px;">Выберите или отсканируйте товар</div>';
        totalEl.innerText = '0 ₽';
        payBtn.disabled = true;
        return;
    }

    itemsEl.innerHTML = '';
    let total = 0;

    cart.forEach(item => {
        total += item.price * item.qty;
        const row = document.createElement('div');
        row.className = 'receipt-item';
        row.innerHTML = `
            <div>
                <div><strong>${item.name}</strong></div>
                <div style="color:#666; font-size:12px;">${item.price} ₽ × ${item.qty}</div>
            </div>
            <div class="item-controls">
                <button onclick="changeQty(${item.id}, -1)">-</button>
                <span style="margin: 0 6px;">${item.qty}</span>
                <button onclick="changeQty(${item.id}, 1)">+</button>
            </div>
        `;
        itemsEl.appendChild(row);
    });

    totalEl.innerText = `${total} ₽`;
    payBtn.disabled = false;
}

function checkout() {
    const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    
    // Списываем остатки со склада
    cart.forEach(cartItem => {
        const prod = products.find(p => p.id === cartItem.id);
        if (prod) prod.stock -= cartItem.qty;
    });

    stats.revenue += total;
    stats.count += 1;
    saveState();

    showReceiptModal(cart, total);
    cart = [];
    renderCart();
    renderCatalog();
    updateStatsUI();
}

function showReceiptModal(items, total) {
    const now = new Date();
    document.getElementById('receipt-date').innerText = now.toLocaleString('ru-RU');
    const paperItems = document.getElementById('paper-items');
    paperItems.innerHTML = '';

    items.forEach(i => {
        const line = document.createElement('div');
        line.className = 'paper-line';
        line.innerHTML = `<span>${i.name} x${i.qty}</span><span>${i.price * i.qty} ₽</span>`;
        paperItems.appendChild(line);
    });

    document.getElementById('paper-total-sum').innerText = `${total} ₽`;
    document.getElementById('receipt-modal').style.display = 'flex';
}

function closeReceiptModal() {
    document.getElementById('receipt-modal').style.display = 'none';
}

// Сканер штрих-кодов камерой
function toggleScanner() {
    const readerEl = document.getElementById('reader');
    const btn = document.getElementById('scan-toggle-btn');

    if (isScanning) {
        html5QrCode.stop().then(() => {
            readerEl.style.display = 'none';
            btn.innerText = '📷 Сканировать штрих-код';
            isScanning = false;
        });
        return;
    }

    readerEl.style.display = 'block';
    btn.innerText = '⏹ Остановить камеру';
    isScanning = true;

    html5QrCode = new Html5Qrcode("reader");
    html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 150 } },
        (decodedText) => {
            const found = products.find(p => p.barcode === decodedText);
            if (found) {
                addToCart(found);
                // Короткая пауза, чтобы не отсканировать один товар 10 раз за секунду
                html5QrCode.pause();
                setTimeout(() => html5QrCode.resume(), 1200);
            } else {
                alert(`Товар со штрих-кодом ${decodedText} не найден в базе!`);
                html5QrCode.pause();
                setTimeout(() => html5QrCode.resume(), 1500);
            }
        }
    ).catch(err => {
        alert('Не удалось запустить камеру. Проверьте разрешения браузера.');
        readerEl.style.display = 'none';
        btn.innerText = '📷 Сканировать штрих-код';
        isScanning = false;
    });
}

function addProduct() {
    const name = document.getElementById('new-name').value.trim();
    const price = parseFloat(document.getElementById('new-price').value);
    const stock = parseInt(document.getElementById('new-stock').value) || 0;
    const barcode = document.getElementById('new-barcode').value.trim();

    if (!name || isNaN(price) || price <= 0) {
        alert('Введите корректное название и цену');
        return;
    }
    products.push({ id: Date.now(), name, price, stock, barcode });
    saveState();
    
    document.getElementById('new-name').value = '';
    document.getElementById('new-price').value = '';
    document.getElementById('new-stock').value = '';
    document.getElementById('new-barcode').value = '';
    
    renderCatalog();
    alert('Товар добавлен на склад!');
}

function updateStatsUI() {
    document.getElementById('daily-revenue').innerText = `${stats.revenue} ₽`;
    document.getElementById('receipts-count').innerText = stats.count;
}

function closeShift() {
    if (confirm(`Закрыть смену?\nВыручка: ${stats.revenue} ₽\nЧеков: ${stats.count}`)) {
        stats = { revenue: 0, count: 0 };
        saveState();
        updateStatsUI();
    }
}

function switchTab(tab, btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('pos-screen').style.display = tab === 'pos' ? 'flex' : 'none';
    document.getElementById('admin-screen').style.display = tab === 'admin' ? 'flex' : 'none';
    if (tab === 'admin') updateStatsUI();
}

renderCatalog();
updateStatsUI();
