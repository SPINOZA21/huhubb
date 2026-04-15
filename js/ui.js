/**
 * أدوات واجهة المستخدم المشتركة
 * ═══════════════════════════════════════════════════
 *   - toast: رسائل منبثقة سريعة
 *   - modal: نوافذ منبثقة عامة
 *   - fmtMoney / fmtDate: تنسيق الأرقام والتواريخ
 *   - setTheme: تطبيق الوضع الفاتح/الداكن
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const cfg = global.JH_CONFIG || { STORE: { currency: 'ر.س' } };

  // ─────────── Toast ───────────
  function toast(message, type = 'info', duration = 2400) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .2s';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 200);
    }, duration);
  }

  // ─────────── Modal ───────────
  function openModal({ title = '', body = '', footer = '', onClose = null }) {
    const root = document.getElementById('modal-root');
    if (!root) return null;
    root.innerHTML = ''; // واحد في كل مرة

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
      <button class="modal__close" aria-label="إغلاق">✕</button>
      ${title ? `<h3 class="modal__title">${title}</h3>` : ''}
      <div class="modal__body"></div>
      ${footer ? `<div class="modal__footer">${footer}</div>` : ''}
    `;

    const bodyEl = modal.querySelector('.modal__body');
    if (typeof body === 'string') {
      bodyEl.innerHTML = body;
    } else if (body instanceof HTMLElement) {
      bodyEl.appendChild(body);
    }

    backdrop.appendChild(modal);
    root.appendChild(backdrop);

    function close() {
      backdrop.remove();
      if (onClose) try { onClose(); } catch (e) { /* تجاهل */ }
    }

    modal.querySelector('.modal__close').addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });

    return { modal, bodyEl, close };
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  }

  function confirmModal(message) {
    return new Promise((resolve) => {
      const body = `
        <p style="margin:0 0 16px;font-size:1.05rem;">${message}</p>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button id="cm-no" class="btn btn--ghost">إلغاء</button>
          <button id="cm-yes" class="btn btn--primary">تأكيد</button>
        </div>
      `;
      const m = openModal({ title: 'تأكيد', body });
      if (!m) return resolve(false);
      m.modal.querySelector('#cm-yes').addEventListener('click', () => { m.close(); resolve(true); });
      m.modal.querySelector('#cm-no').addEventListener('click', () => { m.close(); resolve(false); });
    });
  }

  // ─────────── تنسيق ───────────
  function fmtMoney(n) {
    const num = Number(n) || 0;
    return `${num.toFixed(2)} ${cfg.STORE.currency}`;
  }

  function fmtDate(d) {
    if (!d) return '';
    const date = d instanceof Date ? d : new Date(d);
    if (isNaN(date)) return '';
    return date.toLocaleString('ar-SA', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function fmtDateTimeISO(d) {
    const date = d instanceof Date ? d : new Date(d);
    return date.toISOString();
  }

  // ─────────── السمة ───────────
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  function toggleTheme() {
    const current = document.documentElement.dataset.theme || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (global.JH_DB) global.JH_DB.patchSettings({ theme: next });
  }

  // ─────────── تأخير ─────────── (debounce)
  function debounce(fn, ms = 200) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  // ─────────── HTML escape ───────────
  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ─────────── جاهزية DOM ───────────
  function onReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  global.JH_UI = {
    toast, openModal, closeModal, confirmModal,
    fmtMoney, fmtDate, fmtDateTimeISO,
    setTheme, toggleTheme,
    debounce, escapeHTML, onReady
  };
})(window);
