// ============================================================
// session.js — نظام إدارة الجلسة (نظام شركات التصوير)
// ============================================================
// ⚠️ يعتمد على config.js — يجب تحميله قبله
// ============================================================

(function() {
  'use strict';

  if (typeof CONFIG === 'undefined') {
    console.error('❌ session.js: config.js غير محمّل!');
    return;
  }

  if (window._sessionLoaded) {
    console.warn('⚠️ session.js محمّل مسبقاً');
    return;
  }
  window._sessionLoaded = true;

  const SESSION_CONFIG = {
    DURATION: CONFIG.SESSION_DURATION || 24 * 60 * 60 * 1000
  };

  const Session = {

    _getSessionId() {
      let sessionId = sessionStorage.getItem('sessionId');
      if (!sessionId) {
        sessionId = 'tab_' + Date.now() + '_' + Math.random().toString(36).substr(2, 8);
        sessionStorage.setItem('sessionId', sessionId);
      }
      return sessionId;
    },

    save(user) {
      if (!user) return;
      try {
        if (typeof _redirecting !== 'undefined') window._redirecting = false;

        const oldKeys = Object.keys(localStorage).filter(key =>
          key.startsWith('currentUser_') ||
          key === 'currentUser' ||
          key === 'activeSessionId'
        );
        oldKeys.forEach(key => localStorage.removeItem(key));

        const oldSessionId = sessionStorage.getItem('sessionId') || localStorage.getItem('activeSessionId');
        const savedBranch = sessionStorage.getItem('selectedBranch');
        sessionStorage.clear();

        let sessionId = user.sessionId || oldSessionId;
        if (!sessionId) {
          sessionId = 'tab_' + Date.now() + '_' + Math.random().toString(36).substr(2, 8);
        }

        sessionStorage.setItem('sessionId', sessionId);

        const permissions = user.permissions || [];
        const userWithMeta = {
          ...user,
          permissions,
          sessionId,
          expiry: user.expiry || (Date.now() + SESSION_CONFIG.DURATION)
        };

        sessionStorage.setItem('currentUser', JSON.stringify(userWithMeta));
        sessionStorage.setItem('userPermissions', JSON.stringify(permissions));
        sessionStorage.setItem('userType', userWithMeta.type || '');
        sessionStorage.setItem('userId', userWithMeta.id || '');
        sessionStorage.setItem('userName', userWithMeta.name || '');
        sessionStorage.setItem('companyName', userWithMeta.companyName || '');
        sessionStorage.setItem('companyId', userWithMeta.companyId || '');
        sessionStorage.setItem('branchId', userWithMeta.branchId || '');

        if (savedBranch) sessionStorage.setItem('selectedBranch', savedBranch);

        localStorage.setItem('currentUser_' + sessionId, JSON.stringify({
          user: userWithMeta,
          expiry: Date.now() + SESSION_CONFIG.DURATION,
          sessionId
        }));
        localStorage.setItem('activeSessionId', sessionId);
        localStorage.setItem('userPermissions', JSON.stringify(permissions));

        console.log('✅ Session.save() — تم حفظ المستخدم:', userWithMeta.name);
      } catch(e) {
        console.error('❌ Session.save() error:', e);
      }
    },

    getUser() {
      try {
        const sessionUser = sessionStorage.getItem('currentUser');
        if (sessionUser) {
          try {
            const user = JSON.parse(sessionUser);
            if (user.expiry && Date.now() > user.expiry) {
              this.clear();
              return null;
            }
            if (!user.permissions || user.permissions.length === 0) {
              const permStored = sessionStorage.getItem('userPermissions');
              if (permStored) {
                try { user.permissions = JSON.parse(permStored); } catch(e) {}
              }
            }
            return user;
          } catch(e) {}
        }

        const activeSessionId = localStorage.getItem('activeSessionId');
        if (activeSessionId) {
          const stored = localStorage.getItem('currentUser_' + activeSessionId);
          if (stored) {
            try {
              const data = JSON.parse(stored);
              if (data.expiry && Date.now() < data.expiry) {
                const user = data.user || {};
                if (!user.permissions || user.permissions.length === 0) {
                  const permStored = localStorage.getItem('userPermissions');
                  if (permStored) {
                    try { user.permissions = JSON.parse(permStored); } catch(e) {}
                  }
                }
                sessionStorage.setItem('currentUser', JSON.stringify(user));
                sessionStorage.setItem('userPermissions', JSON.stringify(user.permissions || []));
                sessionStorage.setItem('userType', user.type || '');
                sessionStorage.setItem('userId', user.id || '');
                sessionStorage.setItem('userName', user.name || '');
                sessionStorage.setItem('companyName', user.companyName || '');
                sessionStorage.setItem('companyId', user.companyId || '');
                sessionStorage.setItem('branchId', user.branchId || '');
                return user;
              }
            } catch(e) {}
          }
        }

        return this._restoreFromSession();
      } catch(e) {
        return this._restoreFromSession();
      }
    },

    _restoreFromSession() {
      try {
        const userType = sessionStorage.getItem('userType');
        const userId = sessionStorage.getItem('userId');
        const userName = sessionStorage.getItem('userName');
        const userPermissions = sessionStorage.getItem('userPermissions');
        const companyName = sessionStorage.getItem('companyName');
        const companyId = sessionStorage.getItem('companyId');
        const branchId = sessionStorage.getItem('branchId');

        if (userType && userId) {
          return {
            id: userId,
            type: userType,
            name: userName || 'مستخدم',
            companyName: companyName || '',
            companyId: companyId || '',
            branchId: branchId || '',
            permissions: userPermissions ? JSON.parse(userPermissions) : []
          };
        }
        return null;
      } catch(e) {
        return null;
      }
    },

    checkValidity(redirectOnFail = true) {
      try {
        const user = this.getUser();
        if (!user || !user.type) {
          if (redirectOnFail && !window._redirecting) {
            window._redirecting = true;
            this.clear();
            window.location.href = 'index.html';
          }
          return false;
        }
        if (user.expiry && Date.now() > user.expiry) {
          if (redirectOnFail && !window._redirecting) {
            window._redirecting = true;
            this.logout();
          }
          return false;
        }
        return true;
      } catch(e) {
        return false;
      }
    },

    checkPermission(permission) {
      const user = this.getUser();
      if (!user) return false;
      if (user.type === 'Admin') return true;
      if (!user.permissions || user.permissions.length === 0) return false;
      if (user.permissions.includes('ManageAll')) return true;
      if (user.permissions.includes('ManagePermissions')) return true;
      return user.permissions.includes(permission);
    },

    checkMultiplePermissions(permissions) {
      if (!Array.isArray(permissions) || permissions.length === 0) return false;
      const user = this.getUser();
      if (!user) return false;
      if (user.type === 'Admin') return true;
      if (!user.permissions || user.permissions.length === 0) return false;
      if (user.permissions.includes('ManageAll')) return true;
      if (user.permissions.includes('ManagePermissions')) return true;
      return permissions.some(p => user.permissions.includes(p));
    },

    checkUserType(allowedTypes) {
      const user = this.getUser();
      if (!user || !user.type) return false;
      if (user.type === 'Admin') return true;
      if (!Array.isArray(allowedTypes)) return user.type === allowedTypes;
      return allowedTypes.includes(user.type);
    },

    checkUserTypeWithRedirect(allowedTypes, redirectOnFail = true) {
      const user = this.getUser();
      if (!user || !user.type) {
        if (redirectOnFail && !window._redirecting) {
          window._redirecting = true;
          window.location.href = 'index.html';
        }
        return false;
      }
      if (user.type === 'Admin') return true;
      const typesArray = Array.isArray(allowedTypes) ? allowedTypes : [allowedTypes];
      if (typesArray.includes(user.type)) return true;
      if (redirectOnFail && !window._redirecting) {
        window._redirecting = true;
        window.location.href = 'index.html';
      }
      return false;
    },

    logout() {
      try {
        sessionStorage.clear();
        localStorage.removeItem('selectedBranch');
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('selectedBranch_')) localStorage.removeItem(key);
        });
        if (!window._redirecting) {
          window._redirecting = true;
          window.location.href = 'index.html';
        }
      } catch(e) {
        window.location.href = 'index.html';
      }
    },

    clear() {
      try {
        const sessionId = sessionStorage.getItem('sessionId');
        if (sessionId) localStorage.removeItem('currentUser_' + sessionId);
        localStorage.removeItem('userPermissions');
        sessionStorage.clear();
      } catch(e) {}
    },

    refresh() {
      const user = this.getUser();
      if (user && user.type) {
        const sessionUser = sessionStorage.getItem('currentUser');
        if (sessionUser) {
          try {
            const userData = JSON.parse(sessionUser);
            userData.expiry = Date.now() + SESSION_CONFIG.DURATION;
            sessionStorage.setItem('currentUser', JSON.stringify(userData));
          } catch(e) {}
        }
      }
    },

    getPermissions() {
      const user = this.getUser();
      if (!user) return [];
      if (user.type === 'Admin') return getDefaultPermissionsForType('Admin');
      return user.permissions || [];
    },

    updatePermissions(permissions) {
      try {
        const user = this.getUser();
        if (!user) return false;
        user.permissions = Array.isArray(permissions) ? permissions : [];
        sessionStorage.setItem('currentUser', JSON.stringify(user));
        sessionStorage.setItem('userPermissions', JSON.stringify(user.permissions));
        return true;
      } catch(e) {
        return false;
      }
    },

    getUserSummary() {
      const user = this.getUser();
      if (!user) return null;
      return {
        id: user.id || '',
        name: user.name || '',
        type: user.type || '',
        email: user.email || '',
        companyId: user.companyId || '',
        companyName: user.companyName || '',
        branchId: user.branchId || '',
        branchName: user.branchName || '',
        permissionsCount: (user.permissions || []).length
      };
    }
  };

  if (typeof window !== 'undefined') {
    window.Session = Session;
    console.log('✅ session.js — تم التحميل بنجاح');
  }
})();
