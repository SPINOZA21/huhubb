/**
 * إدارة الفواتير
 * ═══════════════════════════════════════════════════
 *   - بناء كائن الفاتورة
 *   - تصيير قالب الطباعة (حراري 80mm أو A4)
 *   - توليد QR code
 *   - حفظ وإعادة طباعة
 *   - تصدير CSV
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const cfg = global.JH_CONFIG;
  const db = global.JH_DB;
  const ui = global.JH_UI;
  const auth = global.JH_AUTH;

  // ─────────── بناء الفاتورة ───────────
  function genInvoiceId() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const n = String(db.nextInvoiceNumber()).padStart(4, '0');
    return `INV-${y}${m}${d}-${n}`;
  }

  function build({ items, subtotal, discount, total, payment }) {
    const settings = db.getSettings();
    return {
      id: genInvoiceId(),
      createdAt: new Date().toISOString(),
      cashier: auth.currentUser() || 'admin',
      items,
      subtotal,
      discount,
      total,
      payment,
      printFormat: settings.defaultPrintFormat || 'thermal'
    };
  }

  function save(inv) {
    db.addInvoice(inv);
  }

  // ─────────── التصيير للطباعة ───────────
  function renderForPrint(inv) {
    const area = document.getElementById('print-area');
    if (!area) return;
    area.dataset.printFormat = inv.printFormat || 'thermal';

    const itemsRows = inv.items.map((it) => `
      <tr>
        <td>${ui.escapeHTML(it.name)}</td>
        <td style="text-align:center">${it.qty}</td>
        <td style="text-align:left">${Number(it.price).toFixed(2)}</td>
        <td style="text-align:left">${Number(it.lineTotal).toFixed(2)}</td>
      </tr>
    `).join('');

    const discountLine = inv.discount && inv.discount.amount > 0
      ? `<div class="invoice-print__total-row"><span>الخصم (${inv.discount.type === 'percent' ? inv.discount.value + '%' : 'مبلغ'})</span><span>-${inv.discount.amount.toFixed(2)}</span></div>`
      : '';

    const paymentText = inv.payment === 'card' ? 'بطاقة' : 'نقدي';

    area.innerHTML = `
      <div class="invoice-print__header">
        <img src="assets/logo.svg" class="invoice-print__logo" alt="">
        <div>
          <div class="invoice-print__store">${ui.escapeHTML(cfg.STORE.name)}</div>
          <div class="invoice-print__tagline">${ui.escapeHTML(cfg.STORE.tagline)}</div>
        </div>
      </div>
      <div class="invoice-print__meta">
        <div><strong>رقم الفاتورة:</strong> ${ui.escapeHTML(inv.id)}</div>
        <div><strong>التاريخ:</strong> ${ui.fmtDate(inv.createdAt)}</div>
        <div><strong>الكاشير:</strong> ${ui.escapeHTML(inv.cashier)}</div>
        <div><strong>طريقة الدفع:</strong> ${paymentText}</div>
      </div>
      <table class="invoice-print__items">
        <thead>
          <tr>
            <th>المنتج</th>
            <th style="text-align:center">الكمية</th>
            <th style="text-align:left">السعر</th>
            <th style="text-align:left">المجموع</th>
          </tr>
        </thead>
        <tbody>${itemsRows}</tbody>
      </table>
      <div class="invoice-print__totals">
        <div class="invoice-print__total-row">
          <span>المجموع الفرعي</span>
          <span>${inv.subtotal.toFixed(2)} ${cfg.STORE.currency}</span>
        </div>
        ${discountLine}
        <div class="invoice-print__total-row invoice-print__total-row--grand">
          <span>الإجمالي</span>
          <span>${inv.total.toFixed(2)} ${cfg.STORE.currency}</span>
        </div>
      </div>
      <div class="invoice-print__qr" id="invoiceQR"></div>
      <div class="invoice-print__footer">
        شكراً لتسوّقكم من ${ui.escapeHTML(cfg.STORE.name)}
        <br>نتشرّف بخدمتكم دائماً
      </div>
    `;

    // توليد QR باستخدام qrcode-generator
    const qrEl = area.querySelector('#invoiceQR');
    if (qrEl && typeof qrcode !== 'undefined') {
      try {
        const qr = qrcode(0, 'M'); // typeNumber=0 = auto، errorCorrection=M
        qr.addData(`${inv.id}|${inv.total.toFixed(2)}|${inv.createdAt}`);
        qr.make();
        qrEl.innerHTML = qr.createImgTag(4, 0);
      } catch (e) { console.warn('[invoice] فشل توليد QR:', e); }
    }
  }

  // ─────────── الطباعة مع معاينة ───────────
  function print(inv) {
    // مربع المعاينة مع اختيار التنسيق
    const modal = showPrintPreview(inv);
  }

  function showPrintPreview(inv) {
    const settings = db.getSettings();
    const format = inv.printFormat || settings.defaultPrintFormat || 'thermal';

    const container = document.createElement('div');
    container.innerHTML = `
      <div style="margin-bottom:12px;display:flex;gap:6px;justify-content:center;">
        <button class="btn btn--sm" data-fmt="thermal">🖨 حراري 80mm</button>
        <button class="btn btn--sm" data-fmt="a4">🖨 A4</button>
      </div>
      <div class="preview-frame" style="border:1px solid var(--border);padding:10px;background:#fff;color:#000;max-height:50vh;overflow:auto;border-radius:8px;direction:rtl;"></div>
      <div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end;">
        <button id="pp-close" class="btn btn--ghost">إغلاق</button>
        <button id="pp-print" class="btn btn--primary">🖨 طباعة</button>
      </div>
    `;

    const m = ui.openModal({
      title: `فاتورة ${inv.id}`,
      body: container
    });
    if (!m) return null;

    const preview = container.querySelector('.preview-frame');

    function updatePreview(fmt) {
      inv.printFormat = fmt;
      renderForPrint(inv);
      // نسخ محتوى منطقة الطباعة للمعاينة
      const area = document.getElementById('print-area');
      preview.innerHTML = area.innerHTML;
      // تحديد الزر النشط
      container.querySelectorAll('[data-fmt]').forEach((b) => {
        b.classList.toggle('btn--primary', b.getAttribute('data-fmt') === fmt);
        b.classList.toggle('btn--ghost', b.getAttribute('data-fmt') !== fmt);
      });
    }

    container.querySelectorAll('[data-fmt]').forEach((btn) => {
      btn.addEventListener('click', () => updatePreview(btn.getAttribute('data-fmt')));
    });

    container.querySelector('#pp-close').addEventListener('click', m.close);
    container.querySelector('#pp-print').addEventListener('click', () => {
      // إعادة التصيير النهائية ثم الطباعة
      renderForPrint(inv);
      document.body.classList.add('is-printing');
      setTimeout(() => {
        window.print();
        document.body.classList.remove('is-printing');
      }, 50);
      // حفظ تفضيل التنسيق
      db.patchSettings({ defaultPrintFormat: inv.printFormat });
    });

    updatePreview(format);
    return m;
  }

  function reprint(id) {
    const inv = db.getInvoiceById(id);
    if (!inv) {
      ui.toast('الفاتورة غير موجودة', 'error');
      return;
    }
    print(inv);
  }

  // ─────────── تصدير CSV ───────────
  function exportCSV() {
    const invoices = db.getInvoices();
    if (invoices.length === 0) {
      ui.toast('لا توجد فواتير للتصدير', 'info');
      return;
    }
    const rows = [[
      'رقم الفاتورة', 'التاريخ', 'الكاشير',
      'عدد الأصناف', 'المجموع الفرعي',
      'نوع الخصم', 'قيمة الخصم', 'مبلغ الخصم',
      'الإجمالي', 'طريقة الدفع'
    ]];
    invoices.forEach((inv) => {
      rows.push([
        inv.id,
        inv.createdAt,
        inv.cashier,
        inv.items.length,
        inv.subtotal,
        inv.discount ? inv.discount.type : '',
        inv.discount ? inv.discount.value : 0,
        inv.discount ? inv.discount.amount : 0,
        inv.total,
        inv.payment
      ]);
    });
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
    // BOM لدعم عرض UTF-8 في Excel
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    ui.toast(`تم تصدير ${invoices.length} فاتورة`, 'success');
  }

  function csvEscape(v) {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  // ─────────── عرض سجل الفواتير ───────────
  function renderHistory() {
    const tbody = document.getElementById('invoicesBody');
    const empty = document.getElementById('invoicesEmpty');
    if (!tbody) return;

    const list = db.getInvoices();
    if (list.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    tbody.innerHTML = list.map((inv) => {
      const paymentText = inv.payment === 'card' ? 'بطاقة' : 'نقدي';
      return `
        <tr>
          <td><strong>${ui.escapeHTML(inv.id)}</strong></td>
          <td>${ui.fmtDate(inv.createdAt)}</td>
          <td class="col-num">${inv.items.length}</td>
          <td class="col-num"><strong>${ui.fmtMoney(inv.total)}</strong></td>
          <td>${paymentText}</td>
          <td>
            <button class="btn btn--sm btn--gold" data-reprint="${ui.escapeHTML(inv.id)}">🖨 طباعة</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-reprint]').forEach((btn) => {
      btn.addEventListener('click', () => reprint(btn.getAttribute('data-reprint')));
    });
  }

  function bind() {
    const exportBtn = document.getElementById('exportCsvBtn');
    if (exportBtn) exportBtn.addEventListener('click', exportCSV);
  }

  function onEnter() {
    renderHistory();
  }

  global.JH_INVOICE = {
    build, save, print, reprint, renderForPrint,
    exportCSV, renderHistory, bind, onEnter
  };
})(window);
