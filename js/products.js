/**
 * إدارة المنتجات
 * ═══════════════════════════════════════════════════
 * يتولى جلب ملف Excel من GitHub، تحليله، تطبيع الأعمدة،
 * تخزينه في LocalStorage، وتوفير دوال بحث/فرز.
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const cfg = global.JH_CONFIG;
  const db = global.JH_DB;
  const ui = global.JH_UI;

  // ─────────── تطبيع الأعمدة ───────────
  /**
   * يختار أول قيمة غير فارغة من بين أسماء أعمدة محتملة.
   * الأسماء من config.js → columnAliases.
   */
  function pickField(row, aliases) {
    for (const alias of aliases) {
      if (row[alias] !== undefined && row[alias] !== null && row[alias] !== '') {
        return row[alias];
      }
    }
    // محاولة حالة غير حساسة
    const keys = Object.keys(row);
    for (const alias of aliases) {
      const key = keys.find((k) => k.toLowerCase().trim() === alias.toLowerCase().trim());
      if (key && row[key] !== undefined && row[key] !== null && row[key] !== '') {
        return row[key];
      }
    }
    return null;
  }

  function toNumber(v) {
    if (v === null || v === undefined || v === '') return null;
    // استبدال الفاصلة الفرنسية بالنقطة
    const n = Number(String(v).replace(/,/g, '.').replace(/\s/g, ''));
    return isNaN(n) ? null : n;
  }

  function normalizeRow(row) {
    const aliases = cfg.APP.columnAliases;
    const code = pickField(row, aliases.code);
    const name = pickField(row, aliases.name);
    // تجاهل الصفوف الفارغة
    if (!code && !name) return null;

    return {
      code: code !== null ? String(code).trim() : '',
      name: name !== null ? String(name).trim() : '',
      category: (pickField(row, aliases.category) || '').toString().trim(),
      cost: toNumber(pickField(row, aliases.cost)),
      price: toNumber(pickField(row, aliases.price))
    };
  }

  // ─────────── جلب وتحليل ───────────
  async function fetchExcel(url) {
    if (typeof XLSX === 'undefined') {
      throw new Error('مكتبة SheetJS غير محمّلة');
    }
    const resp = await fetch(url, { cache: 'no-store' });
    if (!resp.ok) {
      throw new Error(`فشل التحميل: ${resp.status} ${resp.statusText}`);
    }
    const buf = await resp.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    const ws = wb.Sheets[firstSheet];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: null, raw: true });
    const products = rows
      .map(normalizeRow)
      .filter((p) => p && (p.code || p.name));
    return products;
  }

  // ─────────── واجهة عامة ───────────

  /**
   * تحميل المنتجات.
   * @param {Object} opts
   * @param {boolean} opts.force - إجبار الجلب من الشبكة حتى لو الكاش موجود
   */
  async function loadProducts({ force = false } = {}) {
    const cached = db.getProducts();
    const settings = db.getSettings();
    const url = settings.excelUrl || cfg.EXCEL_URL;

    // إذا عندنا كاش ولسنا مُجبَرين → ارجعه + حدّث في الخلفية
    if (cached && cached.length > 0 && !force) {
      // تحديث صامت في الخلفية (بدون انتظار)
      refreshInBackground(url);
      return cached;
    }

    // لا يوجد كاش أو أُجبرنا → جلب مباشر
    try {
      const fresh = await fetchExcel(url);
      db.setProducts(fresh);
      db.setProductsMeta({
        lastSync: new Date().toISOString(),
        count: fresh.length,
        sourceUrl: url
      });
      return fresh;
    } catch (err) {
      console.error('[products] فشل الجلب:', err);
      if (cached && cached.length > 0) {
        if (ui) ui.toast('تعذّر التحديث — يتم استخدام النسخة المحفوظة', 'error');
        return cached;
      }
      throw err;
    }
  }

  async function refreshInBackground(url) {
    try {
      const fresh = await fetchExcel(url);
      db.setProducts(fresh);
      db.setProductsMeta({
        lastSync: new Date().toISOString(),
        count: fresh.length,
        sourceUrl: url
      });
    } catch (e) {
      // صمت — هو تحديث اختياري
      console.warn('[products] تحديث الخلفية فشل:', e.message);
    }
  }

  /**
   * تحديث يدوي من واجهة المستخدم.
   */
  async function refresh() {
    if (ui) ui.toast('جاري التحديث من GitHub...', 'info');
    try {
      const list = await loadProducts({ force: true });
      if (ui) ui.toast(`تم تحميل ${list.length} منتج`, 'success');
      return list;
    } catch (err) {
      if (ui) ui.toast('فشل التحديث: ' + err.message, 'error');
      throw err;
    }
  }

  /**
   * البحث عن منتج بالباركود (تطابق دقيق أو مرن).
   */
  function findByCode(code) {
    if (!code) return null;
    const list = db.getProducts();
    const needle = String(code).trim();
    // تطابق دقيق أولاً
    let found = list.find((p) => p.code === needle);
    if (found) return found;
    // تطابق مرن (بإزالة الأصفار في المقدمة والمسافات)
    const normNeedle = needle.replace(/^0+/, '').trim();
    found = list.find((p) => String(p.code).replace(/^0+/, '').trim() === normNeedle);
    return found || null;
  }

  /**
   * بحث وفرز وترشيح.
   */
  function search({ q = '', category = '', sortBy = null, sortDir = 'asc' } = {}) {
    let list = db.getProducts();

    if (q) {
      const needle = q.toLowerCase().trim();
      list = list.filter((p) =>
        String(p.code).toLowerCase().includes(needle) ||
        p.name.toLowerCase().includes(needle) ||
        p.category.toLowerCase().includes(needle)
      );
    }

    if (category) {
      list = list.filter((p) => p.category === category);
    }

    if (sortBy) {
      list = list.slice().sort((a, b) => {
        let av = a[sortBy], bv = b[sortBy];
        if (typeof av === 'number' || typeof bv === 'number') {
          av = Number(av) || 0; bv = Number(bv) || 0;
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        av = String(av || '').toLowerCase();
        bv = String(bv || '').toLowerCase();
        if (av < bv) return sortDir === 'asc' ? -1 : 1;
        if (av > bv) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return list;
  }

  function getCategories() {
    const list = db.getProducts();
    const set = new Set();
    list.forEach((p) => { if (p.category) set.add(p.category); });
    return Array.from(set).sort();
  }

  global.JH_PRODUCTS = {
    loadProducts, refresh,
    findByCode, search, getCategories
  };
})(window);
