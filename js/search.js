/**
 * شاشة المنتجات: بحث + فرز + ترشيح + تقسيم صفحات
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const products = global.JH_PRODUCTS;
  const ui = global.JH_UI;

  const PAGE_SIZE = 50;
  let state = {
    q: '',
    category: '',
    sortBy: 'name',
    sortDir: 'asc',
    page: 1
  };

  function render() {
    const list = products.search(state);
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * PAGE_SIZE;
    const slice = list.slice(start, start + PAGE_SIZE);

    const tbody = document.getElementById('productsBody');
    const empty = document.getElementById('productsEmpty');
    if (!tbody) return;

    if (slice.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.hidden = false;
    } else {
      if (empty) empty.hidden = true;
      tbody.innerHTML = slice.map((p) => `
        <tr>
          <td class="code-cell">${ui.escapeHTML(p.code)}</td>
          <td>${ui.escapeHTML(p.name)}</td>
          <td><span class="category-pill">${ui.escapeHTML(p.category || '—')}</span></td>
          <td class="col-num">${p.cost !== null ? ui.fmtMoney(p.cost) : '—'}</td>
          <td class="col-num"><strong>${p.price !== null ? ui.fmtMoney(p.price) : '—'}</strong></td>
          <td><button class="btn btn--sm btn--gold" data-add="${ui.escapeHTML(p.code)}">+ للفاتورة</button></td>
        </tr>
      `).join('');

      // ربط أزرار "أضف للفاتورة"
      tbody.querySelectorAll('[data-add]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.getAttribute('data-add');
          if (global.JH_POS) {
            global.JH_POS.addByCode(code);
            ui.toast('تمت الإضافة إلى السلة', 'success', 1200);
          }
        });
      });
    }

    // معلومات الترقيم
    const info = document.getElementById('pageInfo');
    if (info) {
      info.textContent = `صفحة ${state.page} من ${totalPages} • إجمالي ${list.length} منتج`;
    }
    const prev = document.getElementById('prevPageBtn');
    const next = document.getElementById('nextPageBtn');
    if (prev) prev.disabled = state.page <= 1;
    if (next) next.disabled = state.page >= totalPages;

    // بيانات وصفية (آخر تحديث)
    const meta = global.JH_DB.getProductsMeta();
    const metaEl = document.getElementById('productsMeta');
    if (metaEl) {
      metaEl.textContent = meta.lastSync
        ? `آخر تحديث: ${ui.fmtDate(meta.lastSync)} • ${meta.count} منتج`
        : 'لم يتم المزامنة بعد';
    }

    // تحديث أسهم الفرز
    document.querySelectorAll('th[data-sort]').forEach((th) => {
      const key = th.getAttribute('data-sort');
      th.classList.remove('is-sorted-asc', 'is-sorted-desc');
      if (key === state.sortBy) {
        th.classList.add(state.sortDir === 'asc' ? 'is-sorted-asc' : 'is-sorted-desc');
        th.textContent = th.textContent.replace(/[▲▼]/g, '').trim() + (state.sortDir === 'asc' ? ' ▲' : ' ▼');
      } else {
        th.textContent = th.textContent.replace(/[▲▼]/g, '').trim();
      }
    });
  }

  function populateCategoryFilter() {
    const sel = document.getElementById('categoryFilter');
    if (!sel) return;
    const cats = products.getCategories();
    const current = sel.value;
    sel.innerHTML = '<option value="">كل الفئات</option>' +
      cats.map((c) => `<option value="${ui.escapeHTML(c)}">${ui.escapeHTML(c)}</option>`).join('');
    if (current) sel.value = current;
  }

  function bind() {
    const search = document.getElementById('productsSearch');
    const category = document.getElementById('categoryFilter');
    const refresh = document.getElementById('refreshProductsBtn');
    const prev = document.getElementById('prevPageBtn');
    const next = document.getElementById('nextPageBtn');

    if (search) {
      search.addEventListener('input', ui.debounce((e) => {
        state.q = e.target.value;
        state.page = 1;
        render();
      }, 200));
    }

    if (category) {
      category.addEventListener('change', (e) => {
        state.category = e.target.value;
        state.page = 1;
        render();
      });
    }

    if (refresh) {
      refresh.addEventListener('click', async () => {
        refresh.disabled = true;
        try {
          await products.refresh();
          populateCategoryFilter();
          render();
        } finally {
          refresh.disabled = false;
        }
      });
    }

    if (prev) prev.addEventListener('click', () => { state.page--; render(); window.scrollTo(0, 0); });
    if (next) next.addEventListener('click', () => { state.page++; render(); window.scrollTo(0, 0); });

    document.querySelectorAll('th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.getAttribute('data-sort');
        if (state.sortBy === key) {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortBy = key;
          state.sortDir = 'asc';
        }
        render();
      });
    });
  }

  async function onEnter() {
    // إذا لم تُحمّل المنتجات بعد، حمّلها تلقائياً
    const cache = global.JH_DB.getProducts();
    if (!cache || cache.length === 0) {
      const tbody = document.getElementById('productsBody');
      if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="empty-state">جاري تحميل المنتجات من GitHub...</td></tr>';
      try {
        await products.loadProducts({ force: true });
      } catch (e) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="empty-state">فشل تحميل المنتجات. اضغط "تحديث" للمحاولة مرة أخرى.</td></tr>';
        return;
      }
    }
    populateCategoryFilter();
    render();
  }

  global.JH_SEARCH = { bind, onEnter };
})(window);
