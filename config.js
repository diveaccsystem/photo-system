// ============================================================
// config.js — نظام شركات التصوير
// ============================================================
// ⚠️ مهم: هذا الملف يجب أن يُحمّل أولاً قبل session.js و ui.js
// ============================================================

const CONFIG = {
  // ✅ الرابط الأساسي لـ Google Apps Script (نظام شركات التصوير)
  GAS_URL: 'https://script.google.com/macros/s/AKfycbwyy3oKDEIvPTA-5NCRC2KeWtJUAx02DUxvNbwoOQR65nEMXgIr0gq6p4S9eij6L2_9/exec',

  // ✅ صلاحية الجلسة (24 ساعة)
  SESSION_DURATION: 24 * 60 * 60 * 1000,

  REQUEST_TIMEOUT: 180000,
  QUEUE_DELAY: 10,

  // ✅ أسماء الصفحات حسب نوع المستخدم (5 أنواع)
  DASHBOARD_PAGES: {
    Admin:        'Dashboard.html',
    Owner:        'OwnerDashboard.html',
    Sales:        'SalesDashboard.html',
    Accountant:   'AccountantDashboard.html',
    Distribution: 'DistributionDashboard.html'
  },

  // ✅ أنواع المستخدمين المسموح لهم بدخول صفحات محددة
  ALLOWED_TYPES: {
    Dashboard:             ['Admin'],
    OwnerDashboard:        ['Owner', 'Admin'],
    SalesDashboard:        ['Sales', 'Admin', 'Owner'],
    AccountantDashboard:   ['Accountant', 'Admin', 'Owner'],
    DistributionDashboard: ['Distribution', 'Admin', 'Owner']
  }
};

// ============================================================
// العلامات العالمية
// ============================================================
if (typeof window._redirecting === 'undefined') window._redirecting = false;
if (typeof window._jsonpInProgress === 'undefined') window._jsonpInProgress = false;
if (typeof window._jsonpQueue === 'undefined') window._jsonpQueue = [];
if (typeof window._pageInitialized === 'undefined') window._pageInitialized = false;

// ============================================================
// Client Cache
// ============================================================
const _gasClientCache = new Map();

const CACHEABLE_ACTIONS = [
  'getAllCompaniesData',
  'getAllBranchesData',
  'getActiveBranches',
  'getBranchesByCompany',
  'getAllUsersData',
  'getCompanyUsersWithPermissions',
  'getEmployeesByCompany',
  'getAllEmployees',
  'getAllExchangeRates',
  'getAllInvoices',
  'getCommissionsData',
  'getAllAssignments',
  'getAllDeliveries',
  'getSettings'
];

const CLIENT_CACHE_TTL = 5 * 60 * 1000;

function _buildCacheKey(action, params) {
  const cleanParams = { ...params };
  delete cleanParams._t;
  delete cleanParams.callback;

  const sortedKeys = Object.keys(cleanParams).sort();
  const sortedParams = {};
  sortedKeys.forEach(k => { sortedParams[k] = cleanParams[k]; });

  return action + '|' + JSON.stringify(sortedParams);
}

function clearGASClientCache(actionPattern) {
  if (!actionPattern) {
    const count = _gasClientCache.size;
    _gasClientCache.clear();
    console.log(`🗑️ clearGASClientCache: تم إبطال كل Cache (${count} مفتاح)`);
    return;
  }
  let cleared = 0;
  for (const key of Array.from(_gasClientCache.keys())) {
    if (key.startsWith(actionPattern + '|')) {
      _gasClientCache.delete(key);
      cleared++;
    }
  }
  console.log(`🗑️ clearGASClientCache: تم إبطال ${cleared} مفتاح لـ ${actionPattern}`);
}

function showGASClientCacheStatus() {
  console.log('═══════════════════════════════════════');
  console.log('📊 حالة Client Cache');
  console.log('   العدد:', _gasClientCache.size);
  let idx = 1;
  for (const [key, value] of _gasClientCache.entries()) {
    const age = Math.round((Date.now() - value.timestamp) / 1000);
    console.log(`   [${idx}] ${key.split('|')[0]} (عمر ${age}s)`);
    idx++;
  }
  console.log('═══════════════════════════════════════');
}

// ============================================================
// callGAS — JSONP مع Client Cache
// ============================================================
function callGAS(action, params = {}, retries = 2) {
  const isCacheable = CACHEABLE_ACTIONS.includes(action);

  if (isCacheable) {
    const cacheKey = _buildCacheKey(action, params);
    const cached = _gasClientCache.get(cacheKey);
    if (cached) {
      const age = Date.now() - cached.timestamp;
      if (age < CLIENT_CACHE_TTL) {
        console.log(`⚡ callGAS [${action}] ← Cache HIT (عمر ${Math.round(age / 1000)}s)`);
        return Promise.resolve(cached.data);
      } else {
        _gasClientCache.delete(cacheKey);
      }
    }
  }

  return new Promise((resolve, reject) => {
    let user = null;
    try {
      user = (typeof Session !== 'undefined' && Session.getUser) ? Session.getUser() : null;
    } catch(e) {}

    const finalParams = { ...params };
    if (user && user.companyName && !finalParams.companyName) finalParams.companyName = user.companyName;
    if (user && user.companyId && !finalParams.companyId) finalParams.companyId = user.companyId;
    if (user && user.id && !finalParams.userId) finalParams.userId = user.id;
    if (user && user.sessionId && !finalParams.sessionId) finalParams.sessionId = user.sessionId;

    const callbackName = 'cb_' + Date.now() + '_' + Math.random().toString(36).substr(2, 10);
    const url = new URL(CONFIG.GAS_URL);
    url.searchParams.set('action', action);
    url.searchParams.set('callback', callbackName);
    url.searchParams.set('_t', Date.now() + '_' + Math.random().toString(36).substr(2, 8));

    Object.entries(finalParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        if (typeof v === 'object') {
          url.searchParams.set(k, JSON.stringify(v));
        } else {
          url.searchParams.set(k, String(v));
        }
      }
    });

    console.log(`📡 callGAS [${action}] → START`);
    const startTime = Date.now();

    let script = null;
    let timeoutId = null;
    let isResolved = false;

    const cleanup = () => {
      if (timeoutId) { clearTimeout(timeoutId); timeoutId = null; }
      if (script && script.parentNode) { try { script.parentNode.removeChild(script); } catch(e) {} }
      try { delete window[callbackName]; } catch(e) {}
    };

    window[callbackName] = function(data) {
      if (isResolved) return;
      isResolved = true;
      console.log(`✅ callGAS [${action}] ← END (${Date.now() - startTime}ms)`);
      cleanup();
      if (isCacheable && data) {
        _gasClientCache.set(_buildCacheKey(action, params), { data, timestamp: Date.now() });
      }
      resolve(data);
    };

    timeoutId = setTimeout(() => {
      if (isResolved) return;
      isResolved = true;
      console.error(`❌ callGAS [${action}] timeout after ${CONFIG.REQUEST_TIMEOUT}ms`);
      cleanup();
      if (retries > 0) {
        setTimeout(() => { callGAS(action, params, retries - 1).then(resolve).catch(reject); }, 1000);
      } else {
        reject(new Error('انتهى وقت الاتصال'));
      }
    }, CONFIG.REQUEST_TIMEOUT);

    script = document.createElement('script');
    script.src = url.toString();
    script.async = true;

    script.onerror = function() {
      if (isResolved) return;
      isResolved = true;
      console.error(`❌ callGAS [${action}] script load error`);
      cleanup();
      if (retries > 0) {
        setTimeout(() => { callGAS(action, params, retries - 1).then(resolve).catch(reject); }, 1000);
      } else {
        reject(new Error('فشل تحميل السكربت'));
      }
    };

    document.head.appendChild(script);
  });
}

// ============================================================
// الصلاحيات الافتراضية (5 أنواع)
// ============================================================
function getDefaultPermissionsForType(userType) {
  const permissionsMap = {
    'Admin': [
      'ManageAll', 'ManageCompanies', 'ManageBranches', 'ManageUsers',
      'ManagePermissions', 'ViewStats'
    ],
    'Owner': [
      'ViewBranches', 'ViewStaff', 'ViewInvoices', 'ViewSalesReport',
      'ManageEmployees', 'ManageAttendance', 'ManageSalaryReport',
      'ManageExpenseRevenue', 'ManageExchangeRates', 'ViewCommissions',
      'ViewAnalytics', 'ViewReports', 'ChangePassword'
    ],
    'Sales': [
      'CreateInvoice', 'ViewInvoices', 'ViewAnalytics',
      'ViewCommissions', 'GenerateInvoicePDF', 'ChangePassword'
    ],
    'Accountant': [
      'ManageEmployees', 'ManageAttendance', 'ManageSalaryReport',
      'ManageExpenseRevenue', 'ManageExchangeRates',
      'ViewInvoices', 'ViewSalesReport', 'ViewReports',
      'ManageCommissions', 'ChangePassword'
    ],
    'Distribution': [
      'ManageAssignments', 'ManageDeliveries',
      'ViewInvoices', 'ViewEmployees', 'ChangePassword'
    ]
  };
  return permissionsMap[userType] || [];
}

// ============================================================
// checkUserPermission
// ============================================================
function checkUserPermission(permission) {
  try {
    if (typeof Session !== 'undefined' && Session.getUser) {
      const user = Session.getUser();
      if (!user) return false;
      if (user.type === 'Admin') return true;
      const perms = user.permissions || [];
      if (perms.includes('ManageAll')) return true;
      if (perms.includes('ManagePermissions')) return true;
      return perms.includes(permission);
    }
    return false;
  } catch(e) {
    console.warn('⚠️ checkUserPermission error:', e);
    return false;
  }
}

// ============================================================
// دوال مساعدة (تواريخ / هواتف)
// ============================================================
function formatDateToDDMMMYYYY(date) {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const day = String(d.getDate()).padStart(2, '0');
  return `${day}/${months[d.getMonth()]}/${d.getFullYear()}`;
}

function isoToDDMMMYYYY(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthIndex = parseInt(parts[1]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return isoDate;
  return `${parts[2].padStart(2, '0')}/${months[monthIndex]}/${parts[0]}`;
}

function ddmmyyyyToISO(dateStr) {
  if (!dateStr) return '';
  const monthsMap = { Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12' };
  const match = String(dateStr).match(/^(\d{1,2})\/([A-Za-z]{3})\/(\d{4})$/);
  if (!match) return dateStr;
  const day = match[1].padStart(2, '0');
  const month = monthsMap[match[2]] || '01';
  return `${match[3]}-${month}-${day}`;
}

function formatPhoneNumber(phone) {
  if (!phone) return '';
  let p = String(phone).replace(/^=/, '').trim();
  if (p.startsWith('00')) p = '+' + p.substring(2);
  else if (p.startsWith('0')) p = '+20' + p.substring(1);
  else if (!p.startsWith('+') && p.length >= 10) p = '+' + p;
  return p;
}

// ============================================================
// تصدير
// ============================================================
if (typeof window !== 'undefined') {
  window.CONFIG = CONFIG;
  window.callGAS = callGAS;
  window.clearGASClientCache = clearGASClientCache;
  window.showGASClientCacheStatus = showGASClientCacheStatus;
  window.getDefaultPermissionsForType = getDefaultPermissionsForType;
  window.checkUserPermission = checkUserPermission;
  window.formatDateToDDMMMYYYY = formatDateToDDMMMYYYY;
  window.isoToDDMMMYYYY = isoToDDMMMYYYY;
  window.ddmmyyyyToISO = ddmmyyyyToISO;
  window.formatPhoneNumber = formatPhoneNumber;

  console.log('✅ config.js - تم التحميل بنجاح');
  console.log('📡 GAS_URL:', CONFIG.GAS_URL);
}
