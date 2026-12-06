if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(console.error);
}

let products = JSON.parse(localStorage.getItem('pos_products')) || [
    { id: 1, name: 'Эспрессо', price: 120 },
    { id: 2, name: 'Капучино', price: 180 },
    { id: 3, name: 'Круассан', price: 150 },
    { id: 4, name: 'Вода 0.5л', price: 80 }
];
let cart = [];
let stats = JSON.parse(localStorage.getItem('pos_stats')) || { revenue: 0, count: 0 };

function saveState() {
    localStorage.setItem('pos_products', JSON.stringify(products));
    localStorage.setItem('pos_stats', JSON.stringify(stats));
}

function renderCatalog() {
    const catEl = document.getElementById('catalog');
    catEl.innerHTML = '';
    products.forEach(p => {
        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `<div class="product-name">${p.name}</div><div class="product-price">${p.price} ₽</div>`;
        card.onclick = () => addToCart(p);
        catEl.appendChild(card);
    });
}

function addToCart(product) {
    const existing = cart.find(item => item.id === product.id);
    if (existing) existing.qty++;
    else cart.push({ ...product, qty: 1 });
    renderCart();
}

function changeQty(id, delta) {
    const item = cart.find(i => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
    renderCart();
}

function renderCart() {
    const itemsEl = document.getElementById('receipt-items');
    const totalEl = document.getElementById('total-sum');
    const payBtn = document.getElementById('pay-btn');

    if (cart.length === 0) {
        itemsEl.innerHTML = '<div style="color: #888; text-align: center; margin-top: 20px;">Выберите товары из списка</div>';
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
    stats.revenue += total;
    stats.count += 1;
    saveState();
    alert(`Чек на сумму ${total} ₽ успешно пробит!`);
    cart = [];
    renderCart();
    updateStatsUI();
}

function addProduct() {
    const name = document.getElementById('new-name').value.trim();
    const price = parseFloat(document.getElementById('new-price').value);
    if (!name || isNaN(price) || price <= 0) {
        alert('Введите корректное название и цену');
        return;
    }
    products.push({ id: Date.now(), name, price });
    saveState();
    document.getElementById('new-name').value = '';
    document.getElementById('new-price').value = '';
    renderCatalog();
    alert('Товар добавлен!');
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
