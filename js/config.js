/**
 * ملف الإعدادات الرئيسي
 * ═══════════════════════════════════════════════════
 * هذا الملف هو المكان الوحيد الذي يحتاج غير المطوّر إلى تعديله.
 * عدّل EXCEL_URL ليشير إلى رابط الملف الخام (raw) على GitHub.
 *
 * كيف تحصل على الرابط الخام؟
 *   1) افتح ملف Excel على GitHub في المتصفح.
 *   2) اضغط زر "Raw" أو "View raw".
 *   3) انسخ الرابط وضعه هنا مكان القيمة الحالية.
 *
 * ملاحظة مهمة: الفرع الافتراضي لهذا المستودع هو "master" وليس "main".
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  // رابط ملف Excel — عدّل هذا السطر عند تغيير مصدر البيانات
  const EXCEL_URL = 'https://raw.githubusercontent.com/SPINOZA21/huhubb/master/data.xlsx';

  // معلومات المحل
  const STORE = {
    name: 'جوهرة الحرمين',
    tagline: 'Jewel of the Two Holy Mosques',
    currency: 'ر.س',
    phone: '',
    address: ''
  };

  // بيانات الدخول الثابتة (نظام بسيط بدون backend)
  const AUTH = {
    user: 'admin',
    pass: 'admin'
  };

  // إعدادات عامة
  const APP = {
    version: '1.0.0',
    cacheName: 'jh-v1',
    // خريطة أسماء أعمدة Excel (عربي / فرنسي / إنجليزي) — متسامحة
    columnAliases: {
      code:     ['Code', 'code', 'CODE', 'الباركود', 'الكود', 'barcode', 'Barcode'],
      name:     ['Article', 'article', 'ARTICLE', 'اسم المنتج', 'الصنف', 'name', 'Name'],
      category: ['Famille', 'famille', 'FAMILLE', 'الفئة', 'التصنيف', 'category', 'Category'],
      cost:     ['Prix Achat', 'prix_achat', 'PrixAchat', 'سعر الشراء', 'cost', 'Cost'],
      price:    ['Prix Vente', 'prix_vente', 'PrixVente', 'سعر البيع', 'price', 'Price']
    }
  };

  // تصدير الإعدادات للنافذة العامة
  global.JH_CONFIG = { EXCEL_URL, STORE, AUTH, APP };
})(window);
