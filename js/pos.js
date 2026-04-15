/**
 * شاشة نقطة البيع (POS)
 * ═══════════════════════════════════════════════════
 * إدارة السلة والخصم والدفع والإجماليات،
 * والتكامل مع الماسح الضوئي وبناء الفاتورة.
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const products = global.JH_PRODUCTS;
  const scanner = global.JH_SCANNER;
  const ui = global.JH_UI;
  const invoice = null; // سيُحلّ لاحقاً عند تسجيله

  // حالة السلة
  let cart = {
    items: [],
    discount: { type: 'percent', value: 0 },
    payment: 'cash'
  };

  // ─────────── عمليات السلة ───────────
  function addByCode(code) {
    const product = products.findByCode(code);
    if (!product) {
      ui.toast(`لم يتم العثور على منتج بالباركود: ${code}`, 'error');
      return false;
    }
    return addProduct(product);
  }

  function addProduct(p) {
    if (!p.price && p.price !== 0) {
      ui.toast('المنتج بدون سعر — لا يمكن إضافته', 'error');
      return false;
    }
    const existing = cart.items.find((it) => it.code === p.code);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.items.push({
        code: p.code,
        name: p.name,
        price: Number(p.price),
        qty: 1
      });
    }
    renderCart();
    return true;
  }

  function setQty(code, qty) {
    const n = Math.max(1, Math.floor(Number(qty) || 1));
    const item = cart.items.find((it) => it.code === code);
    if (item) {
      item.qty = n;
      renderCart();
    }
  }

  function remove(code) {
    cart.items = cart.items.filter((it) => it.code !== code);
    renderCart();
  }

  function clear() {
    cart.items = [];
    cart.discount = { type: 'percent', value: 0 };
    // إعادة ضبط حقل الخصم
    const dv = document.getElementById('discountValue');
    const dt = document.getElementById('discountType');
    if (dv) dv.value = 0;
    if (dt) dt.value = 'percent';
    renderCart();
  }

  // ─────────── حساب المجاميع ───────────
  function computeTotals() {
    const subtotal = cart.items.reduce((sum, it) => sum + it.price * it.qty, 0);
    let discountAmount = 0;
    if (cart.discount.type === 'percent') {
      discountAmount = subtotal * (Number(cart.discount.value) || 0) / 100;
    } else {
      discountAmount = Number(cart.discount.value) || 0;
    }
    discountAmount = Math.min(discountAmount, subtotal);
    discountAmount = Math.max(0, discountAmount);
    const total = Math.max(0, subtotal - discountAmount);
    return {
      subtotal: round(subtotal),
      discountAmount: round(discountAmount),
      total: round(total)
    };
  }

  function round(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  // ─────────── التصيير ───────────
  function renderCart() {
    const tbody = document.getElementById('cartBody');
    if (!tbody) return;

    if (cart.items.length === 0) {
      tbody.innerHTML = '<tr class="cart-empty"><td colspan="6">السلة فارغة — ابدأ بمسح منتج</td></tr>';
    } else {
      tbody.innerHTML = cart.items.map((it) => {
        const lineTotal = it.price * it.qty;
        return `
          <tr>
            <td class="code-cell">${ui.escapeHTML(it.code)}</td>
            <td>${ui.escapeHTML(it.name)}</td>
            <td class="col-num">${ui.fmtMoney(it.price)}</td>
            <td class="col-num">
              <input type="number" class="qty-input" data-qty="${ui.escapeHTML(it.code)}"
                     min="1" step="1" value="${it.qty}">
            </td>
            <td class="col-num"><strong>${ui.fmtMoney(lineTotal)}</strong></td>
            <td><button class="row-remove" data-remove="${ui.escapeHTML(it.code)}" aria-label="حذف">🗑</button></td>
          </tr>
        `;
      }).join('');

      // ربط الكميات
      tbody.querySelectorAll('[data-qty]').forEach((input) => {
        input.addEventListener('input', (e) => {
          setQty(e.target.getAttribute('data-qty'), e.target.value);
        });
      });
      tbody.querySelectorAll('[data-remove]').forEach((btn) => {
        btn.addEventListener('click', () => remove(btn.getAttribute('data-remove')));
      });
    }

    // تحديث المجاميع
    const t = computeTotals();
    const sub = document.getElementById('subtotalAmt');
    const disc = document.getElementById('discountAmt');
    const tot = document.getElementById('totalAmt');
    if (sub) sub.textContent = ui.fmtMoney(t.subtotal);
    if (disc) disc.textContent = `-${ui.fmtMoney(t.discountAmount)}`;
    if (tot) tot.textContent = ui.fmtMoney(t.total);
  }

  // ─────────── البحث اليدوي ───────────
  function renderSearchResults(query) {
    const box = document.getElementById('posSearchResults');
    if (!box) return;
    if (!query || query.length < 1) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const results = products.search({ q: query }).slice(0, 8);
    if (results.length === 0) {
      box.innerHTML = '<div class="search-results__item"><span class="search-results__meta">لا نتائج</span></div>';
    } else {
      box.innerHTML = results.map((p) => `
        <div class="search-results__item" data-code="${ui.escapeHTML(p.code)}">
          <div>
            <div class="search-results__name">${ui.escapeHTML(p.name)}</div>
            <div class="search-results__meta">${ui.escapeHTML(p.code)} • ${ui.escapeHTML(p.category || '')}${p.cost !== null ? ' • شراء: ' + ui.fmtMoney(p.cost) : ''}</div>
          </div>
          <div class="search-results__price">${p.price !== null ? ui.fmtMoney(p.price) : '—'}</div>
        </div>
      `).join('');
      box.querySelectorAll('[data-code]').forEach((el) => {
        el.addEventListener('click', () => {
          addByCode(el.getAttribute('data-code'));
          const input = document.getElementById('posSearch');
          if (input) input.value = '';
          box.hidden = true;
          box.innerHTML = '';
        });
      });
    }
    box.hidden = false;
  }

  // ─────────── الدفع ───────────
  function checkout() {
    if (cart.items.length === 0) {
      ui.toast('السلة فارغة', 'error');
      return;
    }
    if (!global.JH_INVOICE) {
      ui.toast('وحدة الفواتير غير متاحة', 'error');
      return;
    }
    const totals = computeTotals();
    const payload = {
      items: cart.items.map((it) => ({
        code: it.code,
        name: it.name,
        price: it.price,
        qty: it.qty,
        lineTotal: round(it.price * it.qty)
      })),
      subtotal: totals.subtotal,
      discount: {
        type: cart.discount.type,
        value: Number(cart.discount.value) || 0,
        amount: totals.discountAmount
      },
      total: totals.total,
      payment: cart.payment
    };
    const inv = global.JH_INVOICE.build(payload);
    global.JH_INVOICE.save(inv);
    global.JH_INVOICE.print(inv);
    ui.toast(`تم حفظ الفاتورة ${inv.id}`, 'success', 3000);
    clear();
  }

  // ─────────── الربط ───────────
  function bind() {
    // ماسح الباركود (USB)
    const scanInput = document.getElementById('scanInput');
    scanner.bindKeyboardScanner(scanInput, (code) => {
      addByCode(code);
    });

    // زر كاميرا
    const camBtn = document.getElementById('openCameraBtn');
    if (camBtn) {
      camBtn.addEventListener('click', () => {
        scanner.openCameraScanner((code) => {
          addByCode(code);
        });
      });
    }

    // البحث اليدوي
    const search = document.getElementById('posSearch');
    if (search) {
      search.addEventListener('input', ui.debounce((e) => {
        renderSearchResults(e.target.value);
      }, 200));
      search.addEventListener('focus', (e) => {
        if (e.target.value) renderSearchResults(e.target.value);
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-row')) {
          const box = document.getElementById('posSearchResults');
          if (box) { box.hidden = true; }
        }
      });
    }

    // حقول الخصم والدفع
    const dType = document.getElementById('discountType');
    const dValue = document.getElementById('discountValue');
    if (dType) dType.addEventListener('change', (e) => {
      cart.discount.type = e.target.value; renderCart();
    });
    if (dValue) dValue.addEventListener('input', (e) => {
      cart.discount.value = Number(e.target.value) || 0; renderCart();
    });
    document.querySelectorAll('input[name="payment"]').forEach((r) => {
      r.addEventListener('change', (e) => { cart.payment = e.target.value; });
    });

    // أزرار الإجراءات
    const clearBtn = document.getElementById('clearCartBtn');
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (clearBtn) clearBtn.addEventListener('click', async () => {
      if (cart.items.length === 0) return;
      const ok = await ui.confirmModal('هل تريد إفراغ السلة؟');
      if (ok) clear();
    });
    if (checkoutBtn) checkoutBtn.addEventListener('click', checkout);
  }

  function onEnter() {
    const scanInput = document.getElementById('scanInput');
    if (scanInput) {
      setTimeout(() => scanInput.focus(), 100);
    }
    renderCart();
  }

  global.JH_POS = {
    bind, onEnter,
    addByCode, addProduct, setQty, remove, clear,
    computeTotals, checkout,
    getCart: () => cart
  };
})(window);
