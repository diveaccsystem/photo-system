// ============================================================
// ui.js — نظام الواجهات والتأكيدات الموحد (نظام شركات التصوير)
// ============================================================

(function() {
  'use strict';

  if (window._uiLoaded) {
    console.warn('⚠️ ui.js محمّل مسبقاً');
    return;
  }
  window._uiLoaded = true;

  let activeModal = null;
  let modalZIndex = 100000;

  // ─── escapeHtml ───
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ─── createModalBase ───
  function createModalBase() {
    const modal = document.createElement('div');
    modal.className = 'ui-modal-base';
    modal.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.5); display: flex; align-items: center;
      justify-content: center; z-index: ${modalZIndex++}; direction: rtl;
      font-family: 'Cairo', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      animation: uiModalFadeIn 0.2s ease-out;
    `;
    modal.addEventListener('click', (e) => {
      if (e.target === modal && modal._closeOnBackdrop) closeAllModals();
    });
    return modal;
  }

  // ─── Confirm Dialog ───
  function showConfirmDialog(message, onConfirm, onCancel = null) {
    const modal = createModalBase();
    modal._closeOnBackdrop = true;
    modal.innerHTML = `
      <div style="background: white; border-radius: 20px; max-width: 400px; width: 90%;
        padding: 28px 24px; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.25);
        animation: uiModalScaleIn 0.25s ease-out; direction: rtl;">
        <div style="font-size: 56px; margin-bottom: 16px; line-height: 1;">❓</div>
        <div style="font-size: 16px; font-weight: 700; color: #1e2b4f; margin-bottom: 24px;
          line-height: 1.6; white-space: pre-wrap;">${escapeHtml(message)}</div>
        <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
          <button id="uiConfirmYes" style="background: #27ae60; color: white; border: none;
            padding: 11px 32px; border-radius: 40px; cursor: pointer; font-weight: 700;
            font-size: 14px; font-family: inherit; min-width: 100px;">نعم</button>
          <button id="uiConfirmNo" style="background: #e74c3c; color: white; border: none;
            padding: 11px 32px; border-radius: 40px; cursor: pointer; font-weight: 700;
            font-size: 14px; font-family: inherit; min-width: 100px;">لا</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    activeModal = modal;
    ensureUiStyles();

    const yesBtn = modal.querySelector('#uiConfirmYes');
    const noBtn = modal.querySelector('#uiConfirmNo');

    const cleanup = () => {
      if (modal && modal.remove) modal.remove();
      if (activeModal === modal) activeModal = null;
    };
    yesBtn.onclick = () => { cleanup(); if (typeof onConfirm === 'function') onConfirm(); };
    noBtn.onclick = () => { cleanup(); if (typeof onCancel === 'function') onCancel(); };
    setTimeout(() => yesBtn.focus(), 50);
    return modal;
  }

  // ─── Alert Dialog ───
  function showAlertDialog(message, icon = 'ℹ️', onOk = null) {
    const modal = createModalBase();
    modal._closeOnBackdrop = true;

    const iconMap = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️', question: '❓' };
    const displayIcon = iconMap[icon] || icon || 'ℹ️';

    modal.innerHTML = `
      <div style="background: white; border-radius: 20px; max-width: 380px; width: 90%;
        padding: 28px 24px; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.25);
        animation: uiModalScaleIn 0.25s ease-out; direction: rtl;">
        <div style="font-size: 56px; margin-bottom: 16px; line-height: 1;">${displayIcon}</div>
        <div style="font-size: 15px; font-weight: 600; color: #1e2b4f; margin-bottom: 24px;
          line-height: 1.6; white-space: pre-wrap;">${escapeHtml(message)}</div>
        <button id="uiAlertOk" style="background: linear-gradient(135deg, #1e2b4f 0%, #152238 100%);
          color: #f5c842; border: none; padding: 11px 40px; border-radius: 40px; cursor: pointer;
          font-weight: 700; font-size: 14px; font-family: inherit; min-width: 120px;">موافق</button>
      </div>
    `;
    document.body.appendChild(modal);
    activeModal = modal;
    ensureUiStyles();

    const okBtn = modal.querySelector('#uiAlertOk');
    okBtn.onclick = () => {
      if (modal && modal.remove) modal.remove();
      if (activeModal === modal) activeModal = null;
      if (typeof onOk === 'function') onOk();
    };
    setTimeout(() => okBtn.focus(), 50);
    return modal;
  }

  // ─── Logout Confirm ───
  function showLogoutConfirm() {
    showConfirmDialog(
      '⚠️ تحذير: سيتم تسجيل خروجك من النظام.\nهل أنت متأكد؟',
      () => {
        if (typeof Session !== 'undefined' && Session.logout) {
          Session.logout();
        } else {
          try {
            localStorage.removeItem('currentUser');
            sessionStorage.clear();
          } catch(e) {}
          window.location.href = 'index.html';
        }
      }
    );
  }

  // ─── Back Confirm ───
  function showBackConfirm() {
    showConfirmDialog('هل تريد العودة إلى الصفحة السابقة؟', () => {
      window.history.back();
    });
  }

  // ─── Close All Modals ───
  function closeAllModals() {
    if (activeModal && activeModal.remove) {
      activeModal.remove();
      activeModal = null;
    }
    document.querySelectorAll('.ui-modal-base').forEach(m => m.remove());
  }

  // ─── UI Styles ───
  function ensureUiStyles() {
    if (document.getElementById('uiModalStyles')) return;
    const style = document.createElement('style');
    style.id = 'uiModalStyles';
    style.textContent = `
      @keyframes uiModalFadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes uiModalScaleIn {
        from { opacity: 0; transform: scale(0.95) translateY(-10px); }
        to   { opacity: 1; transform: scale(1) translateY(0); }
      }
    `;
    document.head.appendChild(style);
  }

  // ─── Theme ───
  const Theme = {
    colors: {
      primary: '#1e2b4f', secondary: '#f5c842', success: '#27ae60', danger: '#e74c3c',
      warning: '#f39c12', info: '#3498db', dark: '#152238', light: '#f0f4f8',
      white: '#ffffff', text: '#1a2540', textLight: '#5a6a8a', border: '#dde4f0'
    },
    shadows: {
      sm: '0 2px 8px rgba(15,31,61,0.08)',
      md: '0 4px 16px rgba(15,31,61,0.12)',
      lg: '0 8px 24px rgba(15,31,61,0.15)',
      xl: '0 16px 40px rgba(15,31,61,0.2)'
    },
    radius: { sm: '8px', md: '12px', lg: '16px', xl: '24px', full: '9999px' },
    gradients: {
      primary: 'linear-gradient(135deg, #1e2b4f 0%, #152238 100%)',
      secondary: 'linear-gradient(135deg, #f5c842 0%, #e6b800 100%)',
      success: 'linear-gradient(135deg, #27ae60 0%, #1e8449 100%)',
      danger: 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)',
      info: 'linear-gradient(135deg, #3498db 0%, #2980b9 100%)'
    },
    fonts: {
      primary: "'Cairo', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      code: "'Courier New', monospace"
    },

    applyToPage() {
      if (document.getElementById('uiThemeStyles')) return;
      const style = document.createElement('style');
      style.id = 'uiThemeStyles';
      style.textContent = `
        :root {
          --color-primary: ${this.colors.primary};
          --color-secondary: ${this.colors.secondary};
          --color-success: ${this.colors.success};
          --color-danger: ${this.colors.danger};
          --color-warning: ${this.colors.warning};
          --color-info: ${this.colors.info};
          --color-dark: ${this.colors.dark};
          --color-light: ${this.colors.light};
          --color-white: ${this.colors.white};
          --color-text: ${this.colors.text};
          --color-text-light: ${this.colors.textLight};
          --color-border: ${this.colors.border};
          --shadow-sm: ${this.shadows.sm};
          --shadow-md: ${this.shadows.md};
          --shadow-lg: ${this.shadows.lg};
          --shadow-xl: ${this.shadows.xl};
          --radius-sm: ${this.radius.sm};
          --radius-md: ${this.radius.md};
          --radius-lg: ${this.radius.lg};
          --radius-xl: ${this.radius.xl};
          --radius-full: ${this.radius.full};
          --font-primary: ${this.fonts.primary};
        }
      `;
      document.head.appendChild(style);
    },

    setFavicon(iconUrl) {
      let link = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'shortcut icon';
        document.head.appendChild(link);
      }
      link.type = 'image/x-icon';
      link.href = iconUrl;
    },

    setPageTitle(pageName) {
      document.title = `📸 Photo System | ${pageName}`;
    }
  };

  // ─── Keyboard shortcuts ───
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeModal) closeAllModals();
    if (e.key === 'Enter' && activeModal) {
      const firstBtn = activeModal.querySelector('button');
      if (firstBtn) firstBtn.click();
    }
  });

  // ─── Export ───
  window.escapeHtml = escapeHtml;
  window.escHtml = escapeHtml;
  window.showConfirmDialog = showConfirmDialog;
  window.showAlertDialog = showAlertDialog;
  window.showLogoutConfirm = showLogoutConfirm;
  window.showBackConfirm = showBackConfirm;
  window.closeAllModals = closeAllModals;
  window.Theme = Theme;

  console.log('✅ ui.js — تم التحميل بنجاح');
})();
