/**
 * شاشة فحص السعر
 * ═══════════════════════════════════════════════════
 * استعلام سريع: أدخل/امسح الباركود → اعرض السعر.
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const products = global.JH_PRODUCTS;
  const scanner = global.JH_SCANNER;
  const ui = global.JH_UI;

  function showResult(product) {
    const result = document.getElementById('priceCheckResult');
    if (!result) return;

    if (!product) {
      result.classList.add('price-card--error');
      result.innerHTML = `
        <div class="price-card__name">❌ المنتج غير موجود</div>
        <div class="price-card__placeholder">تحقق من الباركود وحاول مرة أخرى</div>
      `;
      return;
    }

    result.classList.remove('price-card--error');
    const profit = (product.price !== null && product.cost !== null)
      ? product.price - product.cost
      : null;
    result.innerHTML = `
      <div class="price-card__name">${ui.escapeHTML(product.name)}</div>
      ${product.category ? `<div class="price-card__category">${ui.escapeHTML(product.category)}</div>` : ''}
      <div class="price-card__price">${product.price !== null ? ui.fmtMoney(product.price) : 'غير محدد'}</div>
      <div class="price-card__cost-row">
        <span>سعر الشراء: <strong>${product.cost !== null ? ui.fmtMoney(product.cost) : '—'}</strong></span>
        ${profit !== null ? `<span>الربح: <strong style="color:var(--success)">${ui.fmtMoney(profit)}</strong></span>` : ''}
      </div>
      <div class="price-card__code">${ui.escapeHTML(product.code)}</div>
    `;
  }

  function clearResult() {
    const result = document.getElementById('priceCheckResult');
    if (!result) return;
    result.classList.remove('price-card--error');
    result.innerHTML = '<div class="price-card__placeholder">في انتظار مسح الباركود...</div>';
  }

  function handleScan(code) {
    if (!code) return;
    const p = products.findByCode(code);
    showResult(p);
  }

  function bind() {
    const input = document.getElementById('priceCheckInput');
    scanner.bindKeyboardScanner(input, handleScan);

    const camBtn = document.getElementById('priceCheckCameraBtn');
    if (camBtn) {
      camBtn.addEventListener('click', () => {
        scanner.openCameraScanner(handleScan);
      });
    }
  }

  function onEnter() {
    clearResult();
    const input = document.getElementById('priceCheckInput');
    if (input) {
      input.value = '';
      setTimeout(() => input.focus(), 100);
    }
  }

  global.JH_PRICECHECK = { bind, onEnter, handleScan };
})(window);
