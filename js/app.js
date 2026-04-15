/**
 * نقطة البداية الرئيسية
 * ═══════════════════════════════════════════════════
 * يسجّل Service Worker، يحمّل الإعدادات، يطبّق السمة،
 * يربط أحداث تسجيل الدخول والشريط العلوي، ويهيّئ الموجّه.
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const cfg = global.JH_CONFIG;
  const db = global.JH_DB;
  const ui = global.JH_UI;
  const auth = global.JH_AUTH;
  const router = global.JH_ROUTER;
  const products = global.JH_PRODUCTS;
  const scanner = global.JH_SCANNER;

  // ─────────── تسجيل Service Worker ───────────
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    // فقط إذا كنا على http/https (ليس file://)
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then(() => console.log('[SW] مسجّل بنجاح'))
        .catch((err) => console.warn('[SW] فشل التسجيل:', err));
    });
  }

  // ─────────── تطبيق السمة ───────────
  function applySavedTheme() {
    const s = db.getSettings();
    ui.setTheme(s.theme || 'light');
  }

  // ─────────── تسجيل الدخول ───────────
  function bindLogin() {
    const form = document.getElementById('loginForm');
    if (!form) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const user = document.getElementById('loginUser').value.trim();
      const pass = document.getElementById('loginPass').value;
      const err = document.getElementById('loginError');

      if (auth.login(user, pass)) {
        if (err) err.hidden = true;
        ui.toast('مرحباً بعودتك 👋', 'success', 1500);
        const userEl = document.getElementById('currentUser');
        if (userEl) userEl.textContent = `👤 ${user}`;
        router.navigate('/dashboard');
        // تحميل المنتجات بعد تسجيل الدخول (خلفي)
        initialLoad().then(() => updateSyncStatus());
      } else {
        if (err) {
          err.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة';
          err.hidden = false;
        }
      }
    });
  }

  // ─────────── الشريط العلوي ───────────
  function bindTopbar() {
    const logout = document.getElementById('logoutBtn');
    if (logout) logout.addEventListener('click', () => {
      auth.logout();
      ui.toast('تم تسجيل الخروج', 'info');
      router.navigate('/login');
    });

    const theme = document.getElementById('themeToggle');
    if (theme) theme.addEventListener('click', ui.toggleTheme);

    // تحديث اسم المستخدم
    const userEl = document.getElementById('currentUser');
    if (userEl) {
      const u = auth.currentUser();
      if (u) userEl.textContent = `👤 ${u}`;
    }
  }

  // ─────────── لوحة التحكم: تحديث حالة المزامنة ───────────
  function updateSyncStatus() {
    const el = document.getElementById('syncStatus');
    if (!el) return;
    const meta = db.getProductsMeta();
    if (meta.lastSync) {
      el.classList.remove('is-error');
      el.innerHTML = `✓ البيانات جاهزة — ${meta.count} منتج • آخر تحديث ${ui.fmtDate(meta.lastSync)}`;
    } else {
      el.classList.add('is-error');
      el.innerHTML = '⚠ لم يتم تحميل المنتجات بعد. افتح صفحة المنتجات واضغط "تحديث".';
    }
  }

  // ─────────── التحميل الأولي للمنتجات ───────────
  async function initialLoad() {
    try {
      await products.loadProducts();
    } catch (err) {
      console.warn('التحميل الأولي فشل:', err);
      // صامت — المستخدم يستطيع الضغط "تحديث" يدوياً
    }
  }

  // ─────────── نقطة البدء ───────────
  ui.onReady(() => {
    // تحديث اسم المستخدم في الواجهة
    const userEl = document.getElementById('currentUser');
    if (userEl) {
      const u = auth.currentUser();
      if (u) userEl.textContent = `👤 ${u}`;
    }

    applySavedTheme();
    registerServiceWorker();

    // ربط الواجهات
    bindLogin();
    bindTopbar();

    if (global.JH_POS) global.JH_POS.bind();
    if (global.JH_SEARCH) global.JH_SEARCH.bind();
    if (global.JH_INVOICE) global.JH_INVOICE.bind();
    if (global.JH_PRICECHECK) global.JH_PRICECHECK.bind();

    // معالجات الدخول للشاشات
    router.onEnter('/dashboard', updateSyncStatus);
    router.onEnter('/pos', () => {
      if (global.JH_POS) global.JH_POS.onEnter();
    });
    router.onEnter('/pricecheck', () => {
      if (global.JH_PRICECHECK) global.JH_PRICECHECK.onEnter();
    });
    router.onEnter('/products', () => {
      if (global.JH_SEARCH) global.JH_SEARCH.onEnter();
    });
    router.onEnter('/invoices', () => {
      if (global.JH_INVOICE) global.JH_INVOICE.onEnter();
    });

    // إعادة تركيز عالمية لماسح USB (POS فقط)
    const scanInput = document.getElementById('scanInput');
    if (scanInput && scanner) scanner.enableGlobalRefocus(scanInput);

    // بدء الموجّه
    router.init();

    // تحميل أولي بعد الدخول
    if (auth.isAuthed()) {
      initialLoad();
    }
  });
})(window);
