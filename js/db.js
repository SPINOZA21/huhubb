/**
 * واجهة LocalStorage الموحّدة
 * ═══════════════════════════════════════════════════
 * يحتوي على دوال مساعدة لقراءة/كتابة البيانات المحلية:
 *   - المنتجات والبيانات الوصفية
 *   - الفواتير وعدّاد الأرقام
 *   - الإعدادات (الوضع، تنسيق الطباعة، رابط Excel)
 *   - جلسة المصادقة (في sessionStorage)
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const KEYS = {
    products: 'jh.products.v1',
    productsMeta: 'jh.products.meta.v1',
    invoices: 'jh.invoices.v1',
    invoiceCounter: 'jh.invoice.counter.v1',
    settings: 'jh.settings.v1',
    session: 'jh.auth.session'
  };

  // دوال أساسية مع معالجة آمنة للأخطاء
  function read(key, fallback = null, storage = localStorage) {
    try {
      const raw = storage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.warn('[db] خطأ في قراءة المفتاح', key, e);
      return fallback;
    }
  }

  function write(key, value, storage = localStorage) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('[db] فشل في كتابة المفتاح', key, e);
      return false;
    }
  }

  function remove(key, storage = localStorage) {
    try {
      storage.removeItem(key);
    } catch (e) { /* تجاهل */ }
  }

  // ─────────── المنتجات ───────────
  function getProducts() {
    return read(KEYS.products, []);
  }

  function setProducts(list) {
    return write(KEYS.products, list);
  }

  function getProductsMeta() {
    return read(KEYS.productsMeta, { lastSync: null, count: 0, sourceUrl: null });
  }

  function setProductsMeta(meta) {
    return write(KEYS.productsMeta, meta);
  }

  // ─────────── الفواتير ───────────
  function getInvoices() {
    return read(KEYS.invoices, []);
  }

  function addInvoice(invoice) {
    const list = getInvoices();
    list.unshift(invoice); // الأحدث أولاً
    return write(KEYS.invoices, list);
  }

  function getInvoiceById(id) {
    return getInvoices().find((inv) => inv.id === id) || null;
  }

  function nextInvoiceNumber() {
    const current = read(KEYS.invoiceCounter, 0);
    const next = current + 1;
    write(KEYS.invoiceCounter, next);
    return next;
  }

  // ─────────── الإعدادات ───────────
  function getSettings() {
    const defaults = {
      theme: 'light',
      defaultPrintFormat: 'thermal',
      excelUrl: null // null يعني استخدم القيمة من config.js
    };
    return Object.assign({}, defaults, read(KEYS.settings, {}));
  }

  function patchSettings(patch) {
    const s = getSettings();
    const next = Object.assign({}, s, patch);
    write(KEYS.settings, next);
    return next;
  }

  // ─────────── جلسة المصادقة ───────────
  function getSession() {
    return read(KEYS.session, null, sessionStorage);
  }

  function setSession(session) {
    return write(KEYS.session, session, sessionStorage);
  }

  function clearSession() {
    remove(KEYS.session, sessionStorage);
  }

  // ─────────── مسح شامل (للاختبار فقط) ───────────
  function clearAll() {
    Object.values(KEYS).forEach((k) => {
      remove(k);
      remove(k, sessionStorage);
    });
  }

  global.JH_DB = {
    KEYS,
    getProducts, setProducts,
    getProductsMeta, setProductsMeta,
    getInvoices, addInvoice, getInvoiceById, nextInvoiceNumber,
    getSettings, patchSettings,
    getSession, setSession, clearSession,
    clearAll
  };
})(window);
