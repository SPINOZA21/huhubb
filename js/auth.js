/**
 * نظام المصادقة البسيط
 * ═══════════════════════════════════════════════════
 * بيانات الدخول من config.js، الجلسة في sessionStorage.
 * ═══════════════════════════════════════════════════
 */
(function (global) {
  'use strict';

  const { AUTH } = global.JH_CONFIG;
  const db = global.JH_DB;

  function login(user, pass) {
    if (user === AUTH.user && pass === AUTH.pass) {
      db.setSession({
        user,
        loginAt: new Date().toISOString()
      });
      return true;
    }
    return false;
  }

  function logout() {
    db.clearSession();
  }

  function isAuthed() {
    const s = db.getSession();
    return !!(s && s.user);
  }

  function currentUser() {
    const s = db.getSession();
    return s ? s.user : null;
  }

  global.JH_AUTH = { login, logout, isAuthed, currentUser };
})(window);
