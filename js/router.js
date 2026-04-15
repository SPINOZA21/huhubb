/**
 * موجّه hash-based
 * ═══════════════════════════════════════════════════
 * يتحكم بعرض الـ sections داخل index.html ويحمي المسارات
 * المحمية بالمصادقة. المسارات متوافقة مع GitHub Pages.
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const auth = global.JH_AUTH;

  // خريطة المسارات → id القسم المقابل
  const routes = {
    '/login':      'view-login',
    '/dashboard':  'view-dashboard',
    '/pos':        'view-pos',
    '/pricecheck': 'view-pricecheck',
    '/products':   'view-products',
    '/invoices':   'view-invoices'
  };

  // callbacks تُستدعى عند دخول كل شاشة
  const enterHandlers = {};
  function onEnter(route, fn) {
    enterHandlers[route] = fn;
  }

  function currentRoute() {
    const h = (location.hash || '').replace(/^#/, '') || '/login';
    return h;
  }

  function showView(id) {
    document.querySelectorAll('.view').forEach((el) => {
      el.hidden = el.id !== id;
    });
    // تحديث الروابط النشطة
    const route = currentRoute().replace(/^\//, '').split('/')[0];
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.nav === route);
    });
  }

  function navigate(route) {
    if (currentRoute() === route) {
      // إطلاق الحدث يدوياً إذا كان نفس المسار
      handleRoute();
    } else {
      location.hash = '#' + route;
    }
  }

  function handleRoute() {
    let route = currentRoute();

    // استخراج المسار الأساسي (بدون معلمات)
    const baseRoute = route.split('?')[0];

    const authed = auth.isAuthed();

    // إذا لم يكن مسجلاً → إلى صفحة الدخول
    if (!authed && baseRoute !== '/login') {
      location.hash = '#/login';
      return;
    }

    // إذا كان مسجلاً وفي صفحة الدخول → إلى الرئيسية
    if (authed && baseRoute === '/login') {
      location.hash = '#/dashboard';
      return;
    }

    const viewId = routes[baseRoute] || routes['/dashboard'];
    showView(viewId);

    // إظهار/إخفاء الشريط العلوي حسب الحالة
    const topbar = document.getElementById('topbar');
    if (topbar) topbar.hidden = !authed;

    // استدعاء معالج دخول الشاشة
    if (enterHandlers[baseRoute]) {
      try { enterHandlers[baseRoute](); } catch (e) { console.error(e); }
    }
  }

  function init() {
    window.addEventListener('hashchange', handleRoute);
    // إطلاق أولي
    handleRoute();
  }

  global.JH_ROUTER = { init, navigate, onEnter, currentRoute };
})(window);
