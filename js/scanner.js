/**
 * قارئ الباركود
 * ═══════════════════════════════════════════════════
 * يدعم:
 *   1) كاميرا الهاتف عبر html5-qrcode في modal
 *   2) ماسح USB الفيزيائي (يعمل كلوحة مفاتيح) عبر input + Enter
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const ui = global.JH_UI;
  let currentQr = null;

  /**
   * فتح نافذة الكاميرا لمسح الباركود.
   * @param {Function} onResult callback مع قيمة الباركود المقروء
   */
  function openCameraScanner(onResult) {
    if (typeof Html5Qrcode === 'undefined') {
      ui.toast('مكتبة قارئ الباركود غير محمّلة', 'error');
      return;
    }

    const container = document.createElement('div');
    container.innerHTML = `
      <div id="qr-reader"></div>
      <p style="text-align:center;margin-top:10px;color:var(--text-muted);font-size:.9rem;">
        وجّه الكاميرا إلى الباركود
      </p>
    `;

    const m = ui.openModal({
      title: '📷 قراءة الباركود بالكاميرا',
      body: container,
      onClose: stopScanner
    });
    if (!m) return;

    // بدء الكاميرا
    try {
      currentQr = new Html5Qrcode('qr-reader');
      currentQr.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 260, height: 150 },
          aspectRatio: 1.5
        },
        (decodedText) => {
          // نجحت القراءة
          stopScanner();
          m.close();
          try { onResult(decodedText); } catch (e) { console.error(e); }
        },
        () => { /* تجاهل أخطاء الإطار */ }
      ).catch((err) => {
        console.error('[scanner] فشل تشغيل الكاميرا:', err);
        container.innerHTML = `
          <p style="color:var(--danger);padding:20px;text-align:center;">
            ⚠️ تعذّر الوصول إلى الكاميرا.<br>
            ${err.message || 'تحقق من إعطاء الإذن.'}
          </p>
        `;
      });
    } catch (err) {
      console.error(err);
      ui.toast('فشل تشغيل الكاميرا: ' + err.message, 'error');
    }
  }

  function stopScanner() {
    if (currentQr) {
      try {
        currentQr.stop().then(() => currentQr.clear()).catch(() => {});
      } catch (e) { /* تجاهل */ }
      currentQr = null;
    }
  }

  /**
   * ربط حقل input بمستمع Enter لماسح USB.
   * @param {HTMLInputElement} input
   * @param {Function} onResult
   */
  function bindKeyboardScanner(input, onResult) {
    if (!input) return;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.keyCode === 13) {
        e.preventDefault();
        const val = input.value.trim();
        if (val) {
          try { onResult(val); } catch (err) { console.error(err); }
          input.value = '';
          input.focus();
        }
      }
    });
  }

  /**
   * إعادة التركيز تلقائياً إلى input الماسح.
   * مفيد في POS حتى يلتقط ماسح USB القراءة مهما فعل المستخدم.
   */
  function enableGlobalRefocus(input) {
    if (!input) return;
    document.addEventListener('click', (e) => {
      // لا نتدخل إذا النقر داخل حقل إدخال آخر أو زر
      const target = e.target;
      if (target.matches('input, textarea, select, button, .nav-link, a, [data-sort]')) return;
      if (target.closest('.modal, .search-results, .cart-table, .products-table, .invoices-table')) return;
      // لا تعد التركيز إذا كانت هناك نافذة مفتوحة
      if (document.getElementById('modal-root').children.length > 0) return;
      setTimeout(() => input.focus(), 0);
    });
  }

  global.JH_SCANNER = {
    openCameraScanner, stopScanner,
    bindKeyboardScanner, enableGlobalRefocus
  };
})(window);
