// ================= INISIALISASI TEMA & TRANSISI AWAL =================
function syncThemeToAddressFrame(theme) {
    const frame = document.getElementById('addressGeneratorFrame');
    if (frame && frame.contentWindow) {
        try { frame.contentWindow.postMessage({ type: 'SET_THEME', theme: theme }, '*'); } catch (_) {}
    }
}

function updateThemeButton(theme) {
    const btn = document.getElementById('btnThemeToggle');
    if (btn) btn.innerText = theme === 'dark' ? 'Terang' : 'Gelap';
}

function initTheme() {
    let saved = 'light';
    try { saved = localStorage.getItem('shopee_affiliate_theme') || 'light'; } catch (_) {}
    document.documentElement.setAttribute('data-theme', saved);
    updateThemeButton(saved);
    syncThemeToAddressFrame(saved);
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            document.documentElement.classList.remove('preload-init');
        });
    });
}

window.toggleTheme = function() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('shopee_affiliate_theme', next); } catch (_) {}
    updateThemeButton(next);
    syncThemeToAddressFrame(next);
};
initTheme();

// ================= JEMBATAN EMBED generatoralamat.html =================
;(function initAddressEmbedBridge() {
    const slot = document.getElementById('addressEmbedSlot');
    const frame = document.getElementById('addressGeneratorFrame');
    if (!slot || !frame) return;

    frame.addEventListener('load', () => {
        syncThemeToAddressFrame(document.documentElement.getAttribute('data-theme') || 'light');
    });

    window.addEventListener('message', (event) => {
        if (frame.contentWindow && event.source !== frame.contentWindow) return;
        const data = event.data;
        if (!data || typeof data !== 'object') return;

        if (data.type === 'GENERATOR_READY') {
            syncThemeToAddressFrame(document.documentElement.getAttribute('data-theme') || 'light');
        } else if (data.type === 'GENERATOR_RESIZE') {
            const h = Math.ceil(Number(data.height));
            if (h >= 50 && h <= 240 && !frame.classList.contains('is-modal-open')) {
                slot.style.height = h + 'px';
            }
        } else if (data.type === 'GENERATOR_MODAL_STATE') {
            if (data.open) frame.classList.add('is-modal-open');
            else frame.classList.remove('is-modal-open');
        } else if (data.type === 'GENERATOR_TOAST' && data.message) {
            tampilkanToast(String(data.message));
        }
    });
})();

// ================= SIDE SCROLL THUMB (DI BAWAH HEADER) =================
;(function initSideScrollSlider() {
    const thumb = document.getElementById('sideScrollThumb');
    if (!thumb) return;

    let isDragging = false;
    const minTop = 58;
    const bottomMargin = 10;

    function syncThumbFromPage() {
        if (isDragging) return;
        const docHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
        const maxScroll = Math.max(1, docHeight - window.innerHeight);
        const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        const maxTop = Math.max(minTop, window.innerHeight - thumb.offsetHeight - bottomMargin);
        thumb.style.top = (minTop + ratio * (maxTop - minTop)) + 'px';
    }

    function scrollPageFromClientY(clientY) {
        const maxTop = Math.max(minTop, window.innerHeight - thumb.offsetHeight - bottomMargin);
        const clampedTop = Math.min(maxTop, Math.max(minTop, clientY - thumb.offsetHeight / 2));
        thumb.style.top = clampedTop + 'px';
        const span = Math.max(1, maxTop - minTop);
        const ratio = (clampedTop - minTop) / span;
        const docHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
        const maxScroll = Math.max(0, docHeight - window.innerHeight);
        window.scrollTo(0, ratio * maxScroll);
    }

    thumb.addEventListener('pointerdown', (e) => {
        isDragging = true;
        thumb.setPointerCapture(e.pointerId);
        scrollPageFromClientY(e.clientY);
    });
    thumb.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        scrollPageFromClientY(e.clientY);
    });
    const stopDrag = (e) => {
        if (!isDragging) return;
        isDragging = false;
        try { thumb.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    thumb.addEventListener('pointerup', stopDrag);
    thumb.addEventListener('pointercancel', stopDrag);
    window.addEventListener('scroll', syncThumbFromPage, { passive: true });
    window.addEventListener('resize', syncThumbFromPage);
    setTimeout(syncThumbFromPage, 100);
})();

// ================= MODAL KUSTOM =================
let customModalCallback = null;

function openCustomModal(options = {}) {
    const modal = document.getElementById('customActionModal');
    const titleEl = document.getElementById('customModalTitle');
    const descEl = document.getElementById('customModalDesc');
    const f1Wrap = document.getElementById('customModalField1Wrap');
    const f1Label = document.getElementById('customModalLabel1');
    const f1Input = document.getElementById('customModalInput1');
    const f2Wrap = document.getElementById('customModalField2Wrap');
    const f2Label = document.getElementById('customModalLabel2');
    const f2Input = document.getElementById('customModalInput2');
    const listWrap = document.getElementById('customModalListWrap');
    const footer = document.getElementById('customModalFooter');
    const confirmBtn = document.getElementById('customModalConfirmBtn');

    titleEl.innerText = options.title || 'Konfirmasi';

    if (options.description) {
        descEl.innerText = options.description;
        descEl.style.display = 'block';
    } else {
        descEl.style.display = 'none';
    }

    if (options.field1) {
        f1Wrap.style.display = 'block';
        f1Label.innerText = options.field1.label || '';
        f1Input.type = options.field1.type || 'text';
        f1Input.placeholder = options.field1.placeholder || '';
        f1Input.value = options.field1.value !== undefined ? options.field1.value : '';
    } else {
        f1Wrap.style.display = 'none';
        f1Input.value = '';
    }

    if (options.field2) {
        f2Wrap.style.display = 'block';
        f2Label.innerText = options.field2.label || '';
        f2Input.type = options.field2.type || 'text';
        f2Input.placeholder = options.field2.placeholder || '';
        f2Input.value = options.field2.value !== undefined ? options.field2.value : '';
    } else {
        f2Wrap.style.display = 'none';
        f2Input.value = '';
    }

    if (Array.isArray(options.listItems)) {
        listWrap.innerHTML = '';
        listWrap.style.display = 'flex';
        options.listItems.forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'move-store-option';
            const lSpan = document.createElement('span');
            lSpan.innerText = item.label || '';
            const mSpan = document.createElement('span');
            mSpan.style.cssText = 'font-size:11px;color:var(--text-muted);';
            mSpan.innerText = item.meta || '';
            btn.appendChild(lSpan);
            btn.appendChild(mSpan);
            btn.addEventListener('click', () => closeCustomModal({ selectedValue: item.value }));
            listWrap.appendChild(btn);
        });
        footer.style.display = 'none';
    } else {
        listWrap.style.display = 'none';
        listWrap.innerHTML = '';
        footer.style.display = 'flex';
    }

    confirmBtn.innerText = options.confirmText || 'Simpan';
    confirmBtn.className = options.danger ? 'btn-modal-confirm danger' : 'btn-modal-confirm';
    customModalCallback = options.onResult || null;
    modal.classList.remove('hidden');

    if (options.field1) {
        setTimeout(() => {
            f1Input.focus();
            if (f1Input.type !== 'password') f1Input.select();
        }, 40);
    }
}

window.closeCustomModal = function(result) {
    document.getElementById('customActionModal').classList.add('hidden');
    const cb = customModalCallback;
    customModalCallback = null;
    if (typeof cb === 'function') cb(result);
};

window.submitCustomModal = function() {
    const f1Wrap = document.getElementById('customModalField1Wrap');
    const f2Wrap = document.getElementById('customModalField2Wrap');
    const val1 = f1Wrap.style.display !== 'none' ? document.getElementById('customModalInput1').value : null;
    const val2 = f2Wrap.style.display !== 'none' ? document.getElementById('customModalInput2').value : null;
    closeCustomModal({ confirmed: true, value1: val1, value2: val2 });
};

['customModalInput1', 'customModalInput2'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); submitCustomModal(); }
        });
    }
});

// ================= UTILITAS BERSAMA =================
let toastTimer = null;
function tampilkanToast(pesan) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.innerText = pesan;
    toast.className = 'show';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.className = toast.className.replace('show', '');
    }, 2200);
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function parseFlagTimestampMs(fVal) {
    if (typeof fVal === 'number' && Number.isFinite(fVal) && fVal > 0) return fVal;
    if (typeof fVal === 'string') {
        const trimmed = fVal.trim();
        if (/^\d{10,15}$/.test(trimmed)) {
            const num = Number(trimmed);
            if (Number.isFinite(num) && num > 0) return num;
        }
    }
    return null;
}

function isFlagOver24h(fVal) {
    const tsMs = parseFlagTimestampMs(fVal);
    return tsMs !== null && (Date.now() - tsMs >= 86400000);
}

function formatFlagTimestamp(fVal) {
    const tsMs = parseFlagTimestampMs(fVal);
    if (tsMs !== null) {
        const dt = new Date(tsMs);
        const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        return `${days[dt.getDay()]}, ${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof fVal === 'string' && fVal.trim() !== '') return fVal.trim();
    return '';
}

function normalizeUrlForCompare(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    try {
        const u = new URL(s);
        // Path & query Shopee bersifat case-sensitive, hanya origin yang di-lowercase
        return u.origin.toLowerCase() + u.pathname.replace(/\/+$/, '') + u.search + u.hash;
    } catch (_) {
        return s.replace(/\/+$/, '');
    }
}

function getShortUrlHint(url) {
    if (!url) return '';
    try {
        const parsed = new URL(url);
        const tail = (parsed.pathname + parsed.search).replace(/^\/+/, '');
        if (!tail) return parsed.hostname;
        return tail.length > 30 ? ('...' + tail.slice(-28)) : tail;
    } catch (_) {
        return url.length > 30 ? ('...' + url.slice(-28)) : url;
    }
}

function salinTeksAkurat(teks) {
    if (!teks) return false;
    let ok = false;
    try {
        const ta = document.createElement('textarea');
        ta.value = teks;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px;opacity:0;border:none;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, teks.length);
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
        window.getSelection().removeAllRanges();
    } catch (_) { ok = false; }
    if (navigator.clipboard && window.isSecureContext && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(teks).catch(() => {});
        ok = true;
    }
    return ok;
}

async function fetchJsonFresh(url, timeoutMs = 8000) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        const res = await fetch(url, {
            cache: 'no-store',
            signal: controller ? controller.signal : undefined
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function applyRawObjectToMap(targetMap, rawObj) {
    targetMap.clear();
    if (rawObj && typeof rawObj === 'object') {
        Object.keys(rawObj).forEach(k => {
            const v = rawObj[k];
            if (v !== false && v !== null && v !== undefined) {
                targetMap.set(k, v);
            }
        });
    }
}

function applySnapshotToMap(targetMap, snap) {
    targetMap.clear();
    if (snap && snap.exists()) {
        snap.forEach(c => {
            const v = c.val();
            if (v !== false && v !== null && v !== undefined) {
                targetMap.set(c.key, v);
            }
        });
    }
}

// ================= KONFIGURASI FIREBASE & STATE GLOBAL =================
const RTDB_BASE = "https://catatanku-app-ce60b-default-rtdb.asia-southeast1.firebasedatabase.app";
const firebaseConfig = {
    apiKey: "AIzaSyD8oux4DDAE8xB5EaQpnlhosUkK3HVlWL0",
    authDomain: "catatanku-app-ce60b.firebaseapp.com",
    databaseURL: RTDB_BASE,
    projectId: "catatanku-app-ce60b",
    storageBucket: "catatanku-app-ce60b.firebasestorage.app",
    messagingSenderId: "291744292263",
    appId: "1:291744292263:web:ab8d32ba52bc19cbffea82"
};

const ADMIN_SESSION_KEY = 'shopee_admin_session_active';
const RESERVED_DB_IDS = new Set([
    'address_db', 'active_provinces', 'database_list', 'direct_links',
    'products_db_flagged_links', 'products_db_checked_links', 'products_db_used_links'
]);

let activeProductsNode = 'products_db';
let activeProductsName = 'Default Utama';
try {
    activeProductsNode = localStorage.getItem('shopee_custom_product_node') || 'products_db';
    activeProductsName = localStorage.getItem('shopee_custom_product_name') || 'Default Utama';
} catch (_) {}

let databaseList = [{ id: 'products_db', name: 'Default Utama' }];
let isDbListLoaded = false;

let db = null;
let directLinksRef = null;
let dbListRef = null;
let productsRef = null;
let flagRef = null;
let nodeFlagRef = null;
let checkRef = null;
let nodeCheckRef = null;
let isFirebaseRealtimeStarted = false;

const productList = document.getElementById('productList');
const statusDiv = document.getElementById('status');
document.getElementById('appTitleHeader').innerText = `LINK MANAGER (${activeProductsName})`;

let groupedProducts = [];
let flaggedMap = new Map();
let nodeFlaggedMap = new Map();
let checkedMap = new Map();
let nodeCheckedMap = new Map();
let flaggedProductUrlMap = new Map();

// Status ketersediaan data terbaru dari server (REST / Realtime)
let isDirectLinksLoaded = false;
let isProductsLoaded = false;
let isGlobalFlagsLoaded = false;
let isNodeFlagsLoaded = (activeProductsNode === 'products_db');
let isGlobalChecksLoaded = false;
let isNodeChecksLoaded = (activeProductsNode === 'products_db');

// Pelacakan apakah listener real-time sudah menerima data (mencegah REST lambat menimpa data real-time)
let rtDirectLinksArrived = false;
let rtDbListArrived = false;
let rtProductsArrived = false;
let rtGlobalFlagsArrived = false;
let rtNodeFlagsArrived = false;
let rtGlobalChecksArrived = false;
let rtNodeChecksArrived = false;

let productsSyncToken = 0;
let renderRafId = null;

let pendingFlagId = null;
let pendingFlagTimer = null;
let pendingCheckId = null;
let pendingCheckTimer = null;
let expandedMainStores = {};

function getFirebaseDb() {
    if (db) return db;
    if (typeof firebase !== 'undefined' && typeof firebase.database === 'function') {
        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        db = firebase.database();
        return db;
    }
    return null;
}

function scheduleNotifyAllViews() {
    if (renderRafId !== null) return;
    renderRafId = requestAnimationFrame(() => {
        renderRafId = null;
        notifyAllViewsNow();
    });
}

function notifyAllViewsNow() {
    rebuildFlaggedProductUrlMap();
    if (isProductsLoaded && isGlobalFlagsLoaded && isNodeFlagsLoaded) {
        renderColumns();
    }
    updateDirectLinkUI();
    if (!document.getElementById('editorModal').classList.contains('hidden')) {
        renderEditorUI();
    }
    if (activeDirectLinkModalSlot && !document.getElementById('directLinkManagerModal').classList.contains('hidden')) {
        renderDirectLinkManagerModal(false);
    }
}

// ================= UTILITAS KEY & FLAG PRODUK (SINKRONISASI LINTAS VERSI) =================
function safeBase64(str) {
    if (!str) return "";
    try { return btoa(str); }
    catch (_) {
        try { return btoa(unescape(encodeURIComponent(str))); }
        catch (__) { return ""; }
    }
}

function encodeFirebaseKey(str) {
    if (!str) return "";
    const b64 = safeBase64(str);
    if (b64) return b64.replace(/[=\+\/]/g, 'A').substring(0, 50);
    return makeFullHash(str);
}

function getLegacyLinkKeyVariants(link) {
    const set = new Set();
    const raw = String(link || '');
    const trimmed = raw.trim();
    const norm = normalizeUrlForCompare(trimmed);
    [raw, trimmed, norm].forEach(s => {
        if (!s) return;
        const b64 = safeBase64(s);
        if (b64) {
            set.add(b64.replace(/[=\+\/]/g, 'A').substring(0, 50));
            set.add(b64.replace(/[=\+\/]/g, 'A'));
            set.add(b64.replace(/[^a-zA-Z0-9]/g, '').substring(0, 50));
            set.add(b64.replace(/[^a-zA-Z0-9]/g, ''));
        }
        const sanitized = s.replace(/[.#$\[\]\/]/g, '_');
        if (sanitized.length <= 120) set.add(sanitized);
    });
    return Array.from(set).filter(Boolean);
}

function makeFullHash(str) {
    const s = String(str || "");
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < s.length; i++) {
        const ch = s.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= (ch + i);
        h2 = Math.imul(h2, 0x85ebca6b);
    }
    return (h1 >>> 0).toString(36) + '_' + (h2 >>> 0).toString(36) + '_' + s.length.toString(36);
}

function getProductCheckKey(storeName, prod, dbNode = activeProductsNode) {
    return 'chk_' + makeFullHash(`${dbNode}|${storeName || ''}|${prod.nama || ''}|${prod.link || ''}`);
}

function getProductFlagKey(storeName, prod, dbNode = activeProductsNode) {
    return 'flg_' + makeFullHash(`${dbNode}|${storeName || ''}|${prod.nama || ''}|${prod.link || ''}`);
}

function isObjectFlaggedInline(obj) {
    if (!obj || typeof obj !== 'object') return { flagged: false, value: null };
    const statusStr = typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : '';
    const hasFlaggedAt =
        (typeof obj.flaggedAt === 'number' && Number.isFinite(obj.flaggedAt) && obj.flaggedAt > 0) ||
        (typeof obj.flaggedAt === 'string' && obj.flaggedAt.trim() !== '') ||
        obj.flaggedAt === true;

    if (hasFlaggedAt) return { flagged: true, value: obj.flaggedAt };
    if (obj.flagged === true || obj.isFlagged === true || obj.disabled === true || obj.nonaktif === true || obj.active === false) {
        return { flagged: true, value: obj.flaggedAt || true };
    }
    if (statusStr === 'flagged' || statusStr === 'disabled' || statusStr === 'nonaktif' || statusStr === 'blocked') {
        return { flagged: true, value: obj.flaggedAt || true };
    }
    return { flagged: false, value: null };
}

function resolveFlagInfo(storeName, prod, dbNode = activeProductsNode) {
    const scopedKey = getProductFlagKey(storeName, prod, dbNode);
    const trimmedKey = getProductFlagKey(
        String(storeName || '').trim(),
        { nama: String(prod.nama || '').trim(), link: String(prod.link || '').trim() },
        dbNode
    );
    const legacyKeys = getLegacyLinkKeyVariants(prod.link);
    const candidateKeys = [scopedKey];
    if (trimmedKey !== scopedKey) candidateKeys.push(trimmedKey);
    if (dbNode !== 'products_db') {
        const defScoped = getProductFlagKey(storeName, prod, 'products_db');
        if (!candidateKeys.includes(defScoped)) candidateKeys.push(defScoped);
    }
    legacyKeys.forEach(k => { if (!candidateKeys.includes(k)) candidateKeys.push(k); });

    if (dbNode === activeProductsNode && nodeFlaggedMap.size > 0) {
        for (let i = 0; i < candidateKeys.length; i++) {
            const k = candidateKeys[i];
            if (nodeFlaggedMap.has(k)) {
                return { isFlagged: true, key: k, scopedKey: scopedKey, value: nodeFlaggedMap.get(k), source: 'node' };
            }
        }
    }

    for (let i = 0; i < candidateKeys.length; i++) {
        const k = candidateKeys[i];
        if (flaggedMap.has(k)) {
            return { isFlagged: true, key: k, scopedKey: scopedKey, value: flaggedMap.get(k), source: 'global' };
        }
    }

    const inlineCheck = isObjectFlaggedInline(prod);
    if (inlineCheck.flagged) {
        return { isFlagged: true, key: scopedKey, scopedKey: scopedKey, value: inlineCheck.value, source: 'inline' };
    }

    return { isFlagged: false, key: scopedKey, scopedKey: scopedKey, value: null, source: null };
}

function rebuildFlaggedProductUrlMap() {
    flaggedProductUrlMap.clear();
    (groupedProducts || []).forEach(store => {
        (store.products || []).forEach(prod => {
            if (!prod || !prod.link) return;
            const info = resolveFlagInfo(store.name, prod, activeProductsNode);
            if (info.isFlagged) {
                const normUrl = normalizeUrlForCompare(prod.link);
                if (normUrl && !flaggedProductUrlMap.has(normUrl)) {
                    flaggedProductUrlMap.set(normUrl, {
                        value: info.value,
                        keys: [info.key, info.scopedKey, ...getLegacyLinkKeyVariants(prod.link)],
                        storeName: store.name
                    });
                }
            }
        });
    });
}

function resolveCheckInfo(storeName, prod, dbNode = activeProductsNode) {
    const scopedKey = getProductCheckKey(storeName, prod, dbNode);
    const trimmedKey = getProductCheckKey(
        String(storeName || '').trim(),
        { nama: String(prod.nama || '').trim(), link: String(prod.link || '').trim() },
        dbNode
    );
    const legacyKeys = getLegacyLinkKeyVariants(prod.link);
    const candidateKeys = [scopedKey];
    if (trimmedKey !== scopedKey) candidateKeys.push(trimmedKey);
    legacyKeys.forEach(k => { if (!candidateKeys.includes(k)) candidateKeys.push(k); });

    if (dbNode === activeProductsNode && nodeCheckedMap.size > 0) {
        for (let i = 0; i < candidateKeys.length; i++) {
            const k = candidateKeys[i];
            if (nodeCheckedMap.has(k)) {
                return { isChecked: true, key: k, scopedKey: scopedKey, value: nodeCheckedMap.get(k) };
            }
        }
    }

    for (let i = 0; i < candidateKeys.length; i++) {
        const k = candidateKeys[i];
        if (checkedMap.has(k)) {
            return { isChecked: true, key: k, scopedKey: scopedKey, value: checkedMap.get(k) };
        }
    }

    return { isChecked: false, key: scopedKey, scopedKey: scopedKey, value: null };
}

function isProductChecked(storeName, prod, dbNode = activeProductsNode) {
    return resolveCheckInfo(storeName, prod, dbNode).isChecked;
}

function getProductSortTier(storeName, prod, dbNode = activeProductsNode) {
    if (resolveFlagInfo(storeName, prod, dbNode).isFlagged) return 2;
    if (isProductChecked(storeName, prod, dbNode)) return 1;
    return 0;
}

// ================= MULTI-DIRECT LINK (6 SLOT + FLAG 24 JAM + TOP + ANTI-BOCOR MODE ACAK) =================
const DIRECT_LINK_SLOTS_META = {
    slot1: { elId: 'labelDirectLink1', fallback: 'Direct Link 1', cssClass: 'slot-1', legacyKey: 'shopee_direct_link_top_url' },
    slot2: { elId: 'labelDirectLink2', fallback: 'Direct Link 2', cssClass: 'slot-2', legacyKey: '' },
    slot3: { elId: 'labelDirectLink3', fallback: 'Direct Link 3', cssClass: 'slot-3', legacyKey: 'shopee_direct_link_bottom_url' },
    slot4: { elId: 'labelDirectLink4', fallback: 'Direct Link 4', cssClass: 'slot-4', legacyKey: '' },
    slot5: { elId: 'labelDirectLink5', fallback: 'Direct Link 5', cssClass: 'slot-5', legacyKey: '' },
    slot6: { elId: 'labelDirectLink6', fallback: 'Direct Link 6', cssClass: 'slot-6', legacyKey: '' }
};

let activeDirectLinkModalSlot = null;
let pendingDlFlagKey = null;
let pendingDlFlagTimer = null;

function resolveDirectLinkFlag(item) {
    if (!item || typeof item !== 'object') {
        return { isFlagged: true, source: 'invalid', value: true, keysToClear: [] };
    }

    const inline = isObjectFlaggedInline(item);
    if (inline.flagged) {
        return { isFlagged: true, source: 'inline', value: inline.value, keysToClear: [] };
    }

    const rawUrl = String(item.url || '').trim();
    if (!rawUrl) {
        return { isFlagged: true, source: 'invalid', value: true, keysToClear: [] };
    }

    const legacyKeys = getLegacyLinkKeyVariants(rawUrl);
    for (let i = 0; i < legacyKeys.length; i++) {
        const k = legacyKeys[i];
        if (nodeFlaggedMap.has(k)) {
            return { isFlagged: true, source: 'product_flag', value: nodeFlaggedMap.get(k), keysToClear: legacyKeys };
        }
        if (flaggedMap.has(k)) {
            return { isFlagged: true, source: 'product_flag', value: flaggedMap.get(k), keysToClear: legacyKeys };
        }
    }

    const normUrl = normalizeUrlForCompare(rawUrl);
    if (normUrl && flaggedProductUrlMap.has(normUrl)) {
        const matched = flaggedProductUrlMap.get(normUrl);
        return { isFlagged: true, source: 'product_flag', value: matched.value, keysToClear: matched.keys || legacyKeys };
    }

    return { isFlagged: false, source: null, value: null, keysToClear: [] };
}

function isDirectLinkFlagged(item) {
    return resolveDirectLinkFlag(item).isFlagged;
}

function sortDirectLinksActiveFirst(links) {
    const active = [];
    const flagged = [];
    (links || []).forEach(item => {
        if (isDirectLinkFlagged(item)) flagged.push(item);
        else active.push(item);
    });
    return active.concat(flagged);
}

function normalizeDirectLinkSlot(raw, fallbackLabel) {
    if (!raw || typeof raw !== 'object') {
        return { label: fallbackLabel, url: "", random: false, links: [] };
    }
    const label = (raw.label && String(raw.label).trim()) ? String(raw.label).trim() : fallbackLabel;
    let rawLinks = Array.isArray(raw.links) ? raw.links : (raw.links && typeof raw.links === 'object' ? Object.values(raw.links) : []);

    let links = rawLinks
        .filter(item => item && typeof item === 'object' && item.url && String(item.url).trim())
        .map((item, idx) => {
            const obj = {
                label: (item.label && String(item.label).trim()) ? String(item.label).trim() : `Link ${idx + 1}`,
                url: String(item.url).trim()
            };
            const inline = isObjectFlaggedInline(item);
            if (inline.flagged) {
                obj.flaggedAt = inline.value;
            }
            return obj;
        });

    if (links.length === 0 && raw.url && String(raw.url).trim()) {
        links = [{ label: label, url: String(raw.url).trim() }];
    }

    links = sortDirectLinksActiveFirst(links);
    const random = raw.random === true;
    const firstActive = links.find(item => !isDirectLinkFlagged(item));
    return { label: label, url: firstActive ? firstActive.url : "", random: random, links: links };
}

function loadInitialDirectLinkSlot(slotKey) {
    const meta = DIRECT_LINK_SLOTS_META[slotKey];
    try {
        const cachedJson = localStorage.getItem(`shopee_direct_link_${slotKey}_data`);
        if (cachedJson) return normalizeDirectLinkSlot(JSON.parse(cachedJson), meta.fallback);
    } catch (_) {}
    let cachedUrl = "";
    try {
        cachedUrl = localStorage.getItem(`shopee_direct_link_${slotKey}_url`) || (meta.legacyKey ? localStorage.getItem(meta.legacyKey) : "") || "";
    } catch (_) {}
    return normalizeDirectLinkSlot({ label: meta.fallback, url: cachedUrl, random: false }, meta.fallback);
}

let directLinkConfig = {
    slot1: loadInitialDirectLinkSlot('slot1'),
    slot2: loadInitialDirectLinkSlot('slot2'),
    slot3: loadInitialDirectLinkSlot('slot3'),
    slot4: loadInitialDirectLinkSlot('slot4'),
    slot5: loadInitialDirectLinkSlot('slot5'),
    slot6: loadInitialDirectLinkSlot('slot6')
};

function cacheDirectLinkSlotLocal(slotKey) {
    const slot = directLinkConfig[slotKey];
    if (!slot) return;
    try {
        localStorage.setItem(`shopee_direct_link_${slotKey}_data`, JSON.stringify(slot));
        localStorage.setItem(`shopee_direct_link_${slotKey}_url`, slot.url || "");
    } catch (_) {}
}

function saveDirectLinkSlotToFirebase(slotKey, toastMsg) {
    const slot = directLinkConfig[slotKey];
    if (!slot) return;
    const cleanLinks = sortDirectLinksActiveFirst(
        (slot.links || [])
            .filter(item => item && item.url && String(item.url).trim())
            .map((item, idx) => {
                const obj = {
                    label: (item.label && String(item.label).trim()) ? String(item.label).trim() : `Link ${idx + 1}`,
                    url: String(item.url).trim()
                };
                const inline = isObjectFlaggedInline(item);
                if (inline.flagged) {
                    obj.flaggedAt = inline.value;
                }
                return obj;
            })
    );
    const firstActive = cleanLinks.find(item => !isDirectLinkFlagged(item));
    const payload = {
        label: (slot.label && String(slot.label).trim()) ? String(slot.label).trim() : DIRECT_LINK_SLOTS_META[slotKey].fallback,
        url: firstActive ? firstActive.url : "",
        random: slot.random === true,
        links: cleanLinks
    };
    directLinkConfig[slotKey] = payload;
    cacheDirectLinkSlotLocal(slotKey);
    updateDirectLinkUI();
    if (activeDirectLinkModalSlot === slotKey && !document.getElementById('directLinkManagerModal').classList.contains('hidden')) {
        renderDirectLinkManagerModal(false);
    }

    const activeDb = getFirebaseDb();
    const savePromise = activeDb
        ? activeDb.ref('shopee_affiliate/direct_links').child(slotKey).set(payload)
        : fetch(`${RTDB_BASE}/shopee_affiliate/direct_links/${encodeURIComponent(slotKey)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(r => { if (!r.ok) throw new Error('PUT_FAILED'); });

    savePromise.then(() => {
        if (toastMsg) tampilkanToast(toastMsg);
    }).catch(() => tampilkanToast("Gagal menyimpan ke database."));
}

function updateDirectLinkUI() {
    Object.keys(DIRECT_LINK_SLOTS_META).forEach(key => {
        const meta = DIRECT_LINK_SLOTS_META[key];
        const el = document.getElementById(meta.elId);
        const cfg = directLinkConfig[key];
        if (el && cfg) el.innerText = (cfg.label && cfg.label.trim()) ? cfg.label : meta.fallback;
    });
}

function applyDirectLinksSnapshot(val) {
    if (!val || typeof val !== 'object') return;
    if (val.top && !val.slot1) {
        directLinkConfig.slot1 = normalizeDirectLinkSlot(val.top, DIRECT_LINK_SLOTS_META.slot1.fallback);
        cacheDirectLinkSlotLocal('slot1');
    }
    if (val.bottom && !val.slot3) {
        directLinkConfig.slot3 = normalizeDirectLinkSlot(val.bottom, DIRECT_LINK_SLOTS_META.slot3.fallback);
        cacheDirectLinkSlotLocal('slot3');
    }
    Object.keys(DIRECT_LINK_SLOTS_META).forEach(k => {
        if (val[k]) {
            directLinkConfig[k] = normalizeDirectLinkSlot(val[k], DIRECT_LINK_SLOTS_META[k].fallback);
            cacheDirectLinkSlotLocal(k);
        }
    });
}

window.bukaDirectLinkSlot = function(slotKey, btnElement = null) {
    if (navigator.onLine && (!isDirectLinksLoaded || !isGlobalFlagsLoaded || !isNodeFlagsLoaded)) {
        tampilkanToast("Menyinkronkan status link terbaru...");
        return;
    }

    const slot = directLinkConfig[slotKey];
    const allValid = (slot && Array.isArray(slot.links))
        ? slot.links.filter(item => item && String(item.url || '').trim().toLowerCase().startsWith('http'))
        : [];
    if (allValid.length === 0) return tampilkanToast("Link belum diatur, klik Atur.");

    const activeLinks = allValid.filter(item => {
        const cleanUrl = String(item.url || '').trim();
        if (!cleanUrl.toLowerCase().startsWith('http')) return false;
        return !resolveDirectLinkFlag(item).isFlagged;
    });

    if (activeLinks.length === 0) {
        return tampilkanToast("Semua link pada tombol ini diblokir/habis!");
    }

    let chosen = activeLinks[0];
    if (activeLinks.length > 1 && slot.random === true) {
        chosen = activeLinks[Math.floor(Math.random() * activeLinks.length)];
    }

    if (!chosen || resolveDirectLinkFlag(chosen).isFlagged) {
        return tampilkanToast("Link terpilih sedang diblokir, coba lagi.");
    }

    bukaTautanAffiliate(String(chosen.url).trim(), btnElement);
};

window.toggleAddDlForm = function(forceState) {
    const box = document.getElementById('dlAddLinkBox');
    const btn = document.getElementById('btnToggleAddDlForm');
    if (!box || !btn) return;
    const show = (typeof forceState === 'boolean') ? forceState : box.classList.contains('hidden');
    if (show) {
        box.classList.remove('hidden');
        btn.innerText = 'Tutup Form Tambah Link';
        setTimeout(() => { const el = document.getElementById('dlNewLinkUrl'); if (el) el.focus(); }, 40);
    } else {
        box.classList.add('hidden');
        btn.innerText = '+ Tambah Link';
        document.getElementById('dlNewLinkLabel').value = '';
        document.getElementById('dlNewLinkUrl').value = '';
    }
};

window.gantiDirectLinkSlot = function(slotKey) {
    activeDirectLinkModalSlot = slotKey;
    pendingDlFlagKey = null;
    if (pendingDlFlagTimer) { clearTimeout(pendingDlFlagTimer); pendingDlFlagTimer = null; }
    toggleAddDlForm(false);
    document.getElementById('directLinkManagerModal').classList.remove('hidden');
    renderDirectLinkManagerModal(true);
};

window.closeDirectLinkManagerModal = function() {
    activeDirectLinkModalSlot = null;
    pendingDlFlagKey = null;
    if (pendingDlFlagTimer) { clearTimeout(pendingDlFlagTimer); pendingDlFlagTimer = null; }
    document.getElementById('directLinkManagerModal').classList.add('hidden');
};

function getDlFlagPendingToken(slotKey, item) {
    return `${slotKey}|${item.label || ''}|${normalizeUrlForCompare(item.url || '')}`;
}

function renderDirectLinkManagerModal(syncLabelInput = false) {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;

    const meta = DIRECT_LINK_SLOTS_META[slotKey];
    const slot = directLinkConfig[slotKey];
    const links = sortDirectLinksActiveFirst(Array.isArray(slot.links) ? slot.links : []);
    slot.links = links;

    const activeCount = links.filter(item => !isDirectLinkFlagged(item)).length;
    const flaggedCount = links.length - activeCount;

    document.getElementById('dlModalHeaderTitle').innerText = `Atur Direct Link (${slot.label})`;
    const labelInput = document.getElementById('dlModalSlotLabel');
    if (labelInput && (syncLabelInput || document.activeElement !== labelInput)) {
        labelInput.value = slot.label || meta.fallback;
    }

    const randomToggle = document.getElementById('dlRandomToggle');
    const randomDesc = document.getElementById('dlRandomStatusDesc');
    const isRandomEffective = activeCount > 1 && slot.random === true;

    if (activeCount <= 1) {
        randomToggle.checked = false;
        randomToggle.disabled = true;
        randomDesc.innerText = activeCount === 1
            ? "Nonaktif otomatis karena hanya ada 1 link aktif (menjadi Utama)."
            : "Tambahkan minimal 2 link aktif untuk mengaktifkan Mode ACAK.";
    } else {
        randomToggle.disabled = false;
        randomToggle.checked = slot.random === true;
        randomDesc.innerText = slot.random === true
            ? "Aktif: tombol utama memilih link aktif secara acak (link nonaktif otomatis dilewati)."
            : "Nonaktif (Default): tombol utama hanya membuka link paling atas.";
    }

    document.getElementById('dlListCountBadge').innerText = flaggedCount > 0
        ? `${activeCount} Aktif • ${flaggedCount} Diblokir`
        : `${links.length} Link`;

    const listContainer = document.getElementById('dlLinksListContainer');
    listContainer.innerHTML = '';

    if (links.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align:center;font-size:12px;color:var(--text-muted);padding:18px;border:1px dashed var(--border-color);border-radius:10px;';
        empty.innerText = 'Belum ada link tersimpan. Tekan "+ Tambah Link" di atas.';
        listContainer.appendChild(empty);
        return;
    }

    links.forEach((item, idx) => {
        const flagInfo = resolveDirectLinkFlag(item);
        const isFlagged = flagInfo.isFlagged;
        const isOver24h = isFlagged && isFlagOver24h(flagInfo.value);
        const displayTime = isFlagged ? formatFlagTimestamp(flagInfo.value) : '';
        const pendingToken = getDlFlagPendingToken(slotKey, item);
        const isPendingFlag = !isFlagged && (pendingDlFlagKey === pendingToken);
        const isPrimary = !isFlagged && idx === 0 && !isRandomEffective;

        const card = document.createElement('div');
        let cardClass = 'dl-link-card';
        if (isFlagged) cardClass += isOver24h ? ' is-flagged-green' : ' is-flagged';
        else if (isPrimary) cardClass += ' is-primary';
        card.className = cardClass;

        const topRow = document.createElement('div');
        topRow.className = 'dl-item-top-row';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        let openClass = `btn-dl-item-open ${meta.cssClass}`;
        if (isFlagged) openClass += isOver24h ? ' flagged-green' : ' flagged';
        openBtn.className = openClass;

        const mainCol = document.createElement('div');
        mainCol.className = 'dl-item-main-col';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'dl-item-title';
        titleSpan.innerText = `${idx + 1}. ${item.label || ('Link ' + (idx + 1))}`;
        mainCol.appendChild(titleSpan);

        const subSpan = document.createElement('span');
        subSpan.className = 'dl-item-sub';
        if (isFlagged) {
            subSpan.style.color = isOver24h ? '#059669' : 'var(--danger-red)';
            const srcNote = flagInfo.source === 'product_flag' ? 'Flag Produk' : 'Flag Link';
            subSpan.innerText = displayTime ? `${srcNote} • ${displayTime}` : srcNote;
        } else {
            subSpan.innerText = getShortUrlHint(item.url);
        }
        mainCol.appendChild(subSpan);

        const tagSpan = document.createElement('span');
        tagSpan.className = 'dl-item-tag';
        tagSpan.innerText = isFlagged ? (isOver24h ? 'SIAP BUKA' : 'DIBLOKIR') : (isPrimary ? 'UTAMA' : 'BUKA');

        openBtn.appendChild(mainCol);
        openBtn.appendChild(tagSpan);
        openBtn.addEventListener('click', () => {
            if (isFlagged) tampilkanToast('Link ini diblokir/habis!');
            else bukaTautanAffiliate(String(item.url).trim(), openBtn);
        });

        const flagBtn = document.createElement('button');
        flagBtn.type = 'button';
        flagBtn.className = isFlagged ? 'btn-dl-flag active' : (isPendingFlag ? 'btn-dl-flag pending' : 'btn-dl-flag');
        flagBtn.innerText = '✖';
        flagBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleDirectLinkFlag(idx);
        });

        topRow.appendChild(openBtn);
        topRow.appendChild(flagBtn);

        const actionsRow = document.createElement('div');
        actionsRow.className = 'dl-item-actions';

        const btnTop = document.createElement('button');
        btnTop.type = 'button';
        btnTop.className = 'editor-btn editor-btn-top';
        btnTop.innerText = 'TOP';
        if (isFlagged || isPrimary) btnTop.disabled = true;
        btnTop.addEventListener('click', () => setDirectLinkTop(idx));

        const btnUp = document.createElement('button');
        btnUp.type = 'button';
        btnUp.className = 'editor-btn';
        btnUp.innerText = 'Naik';
        if (isFlagged || idx === 0) btnUp.disabled = true;
        btnUp.addEventListener('click', () => moveDirectLinkItem(idx, -1));

        const btnDown = document.createElement('button');
        btnDown.type = 'button';
        btnDown.className = 'editor-btn';
        btnDown.innerText = 'Turun';
        const nextIsFlagged = (idx + 1 < links.length) && isDirectLinkFlagged(links[idx + 1]);
        if (isFlagged || idx === links.length - 1 || nextIsFlagged) btnDown.disabled = true;
        btnDown.addEventListener('click', () => moveDirectLinkItem(idx, 1));

        const btnEdit = document.createElement('button');
        btnEdit.type = 'button';
        btnEdit.className = 'editor-btn';
        btnEdit.innerText = 'Edit';
        btnEdit.addEventListener('click', () => editDirectLinkItem(idx));

        const btnDelete = document.createElement('button');
        btnDelete.type = 'button';
        btnDelete.className = 'editor-btn editor-btn-danger';
        btnDelete.innerText = 'Hapus';
        btnDelete.addEventListener('click', () => deleteDirectLinkItem(idx));

        actionsRow.appendChild(btnTop);
        actionsRow.appendChild(btnUp);
        actionsRow.appendChild(btnDown);
        actionsRow.appendChild(btnEdit);
        actionsRow.appendChild(btnDelete);

        card.appendChild(topRow);
        card.appendChild(actionsRow);
        listContainer.appendChild(card);
    });
}

window.saveDirectLinkSlotLabel = function() {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const val = document.getElementById('dlModalSlotLabel').value.trim();
    if (!val) return tampilkanToast("Nama tombol tidak boleh kosong!");
    directLinkConfig[slotKey].label = val;
    saveDirectLinkSlotToFirebase(slotKey, "Nama tombol diperbarui!");
};

window.toggleDirectLinkRandomMode = function(isChecked) {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const activeCount = (directLinkConfig[slotKey].links || []).filter(item => !isDirectLinkFlagged(item)).length;
    if (activeCount <= 1) {
        directLinkConfig[slotKey].random = false;
        renderDirectLinkManagerModal(false);
        return;
    }
    directLinkConfig[slotKey].random = !!isChecked;
    saveDirectLinkSlotToFirebase(slotKey, isChecked ? "Mode ACAK diaktifkan!" : "Mode Utama diaktifkan!");
};

window.setDirectLinkTop = function(idx) {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const list = sortDirectLinksActiveFirst(directLinkConfig[slotKey].links || []);
    const targetItem = list[idx];
    if (!targetItem) return;
    if (isDirectLinkFlagged(targetItem)) return tampilkanToast("Buka blokir dulu untuk dijadikan TOP!");

    pendingDlFlagKey = null;
    if (pendingDlFlagTimer) { clearTimeout(pendingDlFlagTimer); pendingDlFlagTimer = null; }

    const [moved] = list.splice(idx, 1);
    list.unshift(moved);
    directLinkConfig[slotKey].links = list;
    directLinkConfig[slotKey].random = false;
    saveDirectLinkSlotToFirebase(slotKey, "Link dijadikan UTAMA di posisi paling atas!");
};

window.toggleDirectLinkFlag = function(idx) {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const list = sortDirectLinksActiveFirst(directLinkConfig[slotKey].links || []);
    const item = list[idx];
    if (!item) return;

    const flagInfo = resolveDirectLinkFlag(item);
    const pendingToken = getDlFlagPendingToken(slotKey, item);

    if (!flagInfo.isFlagged) {
        if (pendingDlFlagKey !== pendingToken) {
            pendingDlFlagKey = pendingToken;
            tampilkanToast("Ketuk tombol silang sekali lagi untuk memblokir!");
            renderDirectLinkManagerModal(false);
            if (pendingDlFlagTimer) clearTimeout(pendingDlFlagTimer);
            pendingDlFlagTimer = setTimeout(() => {
                pendingDlFlagKey = null;
                if (activeDirectLinkModalSlot === slotKey && !document.getElementById('directLinkManagerModal').classList.contains('hidden')) {
                    renderDirectLinkManagerModal(false);
                }
            }, 3000);
            return;
        }
        pendingDlFlagKey = null;
        if (pendingDlFlagTimer) { clearTimeout(pendingDlFlagTimer); pendingDlFlagTimer = null; }

        const [target] = list.splice(idx, 1);
        target.flaggedAt = Date.now();
        list.push(target);
        directLinkConfig[slotKey].links = sortDirectLinksActiveFirst(list);
        saveDirectLinkSlotToFirebase(slotKey, "Link diblokir & dipindah ke bawah!");
    } else {
        pendingDlFlagKey = null;
        if (pendingDlFlagTimer) { clearTimeout(pendingDlFlagTimer); pendingDlFlagTimer = null; }

        if (flagInfo.source === 'product_flag' && Array.isArray(flagInfo.keysToClear) && flagInfo.keysToClear.length > 0) {
            const updates = {};
            flagInfo.keysToClear.forEach(k => { if (k) updates[k] = null; });
            if (flagRef) flagRef.update(updates).catch(() => {});
            if (nodeFlagRef) nodeFlagRef.update(updates).catch(() => {});
            flagInfo.keysToClear.forEach(k => {
                flaggedMap.delete(k);
                nodeFlaggedMap.delete(k);
            });
            rebuildFlaggedProductUrlMap();
        }

        const [target] = list.splice(idx, 1);
        delete target.flaggedAt;
        let insertIdx = 0;
        for (let i = 0; i < list.length; i++) {
            if (!isDirectLinkFlagged(list[i])) insertIdx = i + 1;
        }
        list.splice(insertIdx, 0, target);
        directLinkConfig[slotKey].links = sortDirectLinksActiveFirst(list);
        saveDirectLinkSlotToFirebase(slotKey, "Blokir link dibuka!");
    }
};

window.addDirectLinkItem = function() {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const labelInput = document.getElementById('dlNewLinkLabel');
    const urlInput = document.getElementById('dlNewLinkUrl');
    const rawUrl = urlInput.value.trim();
    if (!rawUrl || !rawUrl.toLowerCase().startsWith('http')) return tampilkanToast("Tautan tidak valid!");

    const list = sortDirectLinksActiveFirst(Array.isArray(directLinkConfig[slotKey].links) ? directLinkConfig[slotKey].links : []);
    const rawLabel = labelInput.value.trim() || `Link ${list.length + 1}`;
    let insertIdx = 0;
    for (let i = 0; i < list.length; i++) {
        if (!isDirectLinkFlagged(list[i])) insertIdx = i + 1;
    }
    list.splice(insertIdx, 0, { label: rawLabel, url: rawUrl });
    directLinkConfig[slotKey].links = list;

    toggleAddDlForm(false);
    saveDirectLinkSlotToFirebase(slotKey, "Link ditambahkan!");
};

window.moveDirectLinkItem = function(idx, delta) {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const list = sortDirectLinksActiveFirst(directLinkConfig[slotKey].links || []);
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    if (isDirectLinkFlagged(list[idx]) || isDirectLinkFlagged(list[targetIdx])) return;

    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;
    directLinkConfig[slotKey].links = list;
    saveDirectLinkSlotToFirebase(slotKey, "Urutan link diperbarui!");
};

window.editDirectLinkItem = function(idx) {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const item = (directLinkConfig[slotKey].links || [])[idx];
    if (!item) return;

    openCustomModal({
        title: "Edit Direct Link",
        field1: { label: "Nama Link", placeholder: "Masukkan nama link...", value: item.label || `Link ${idx + 1}` },
        field2: { label: "Tautan Tujuan", placeholder: "Masukkan tautan di sini...", value: item.url || "" },
        confirmText: "Simpan",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const newUrl = (res.value2 || "").trim();
            if (!newUrl || !newUrl.toLowerCase().startsWith('http')) return tampilkanToast("Tautan tidak valid!");
            const newLabel = (res.value1 || "").trim() || `Link ${idx + 1}`;
            const updatedItem = { label: newLabel, url: newUrl };
            const inline = isObjectFlaggedInline(item);
            if (inline.flagged) updatedItem.flaggedAt = inline.value;
            directLinkConfig[slotKey].links[idx] = updatedItem;
            saveDirectLinkSlotToFirebase(slotKey, "Link diperbarui!");
        }
    });
};

window.deleteDirectLinkItem = function(idx) {
    const slotKey = activeDirectLinkModalSlot;
    if (!slotKey || !directLinkConfig[slotKey]) return;
    const item = (directLinkConfig[slotKey].links || [])[idx];
    if (!item) return;

    openCustomModal({
        title: "Hapus Link",
        description: `Hapus "${item.label || ('Link ' + (idx + 1))}" dari daftar?`,
        confirmText: "Hapus",
        danger: true,
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            directLinkConfig[slotKey].links.splice(idx, 1);
            saveDirectLinkSlotToFirebase(slotKey, "Link dihapus!");
        }
    });
};

;(function bindDirectLinkEnterKeys() {
    const labelEl = document.getElementById('dlModalSlotLabel');
    if (labelEl) {
        labelEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); saveDirectLinkSlotLabel(); }
        });
    }
    ['dlNewLinkLabel', 'dlNewLinkUrl'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); addDirectLinkItem(); }
            });
        }
    });
})();

updateDirectLinkUI();

// ================= DATABASE LIST, PICKER & ADMIN =================
function isAdminSessionActive() {
    try { return localStorage.getItem(ADMIN_SESSION_KEY) === 'true'; } catch (_) { return false; }
}

function normalizeDatabaseList(raw) {
    let arr = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.values(raw) : []);
    arr = arr.filter(item => item && typeof item === 'object' && item.id);
    const seen = new Set();
    const cleaned = [];
    arr.forEach(item => {
        const id = String(item.id).trim();
        if (!id || seen.has(id)) return;
        seen.add(id);
        cleaned.push({ id: id, name: String(item.name || id).trim() });
    });
    if (!seen.has('products_db')) cleaned.unshift({ id: 'products_db', name: 'Default Utama' });
    return cleaned;
}

function normalizeStoreList(raw) {
    let list = Array.isArray(raw) ? raw.filter(Boolean) : (raw && typeof raw === 'object' ? Object.values(raw).filter(Boolean) : []);
    return list.map(group => {
        let prods = Array.isArray(group.products)
            ? group.products.filter(p => p && typeof p === 'object')
            : (group.products && typeof group.products === 'object' ? Object.values(group.products).filter(p => p && typeof p === 'object') : []);
        return { name: String(group.name || 'Tanpa Nama'), products: prods };
    });
}

function validateCustomDbId(rawId) {
    const id = String(rawId || '').trim();
    if (!id) return { ok: true, id: '' };
    if (!/^[a-zA-Z0-9_-]{2,50}$/.test(id)) return { ok: false, error: "ID hanya boleh huruf, angka, '-' atau '_' (2-50 karakter)." };
    const lower = id.toLowerCase();
    if (RESERVED_DB_IDS.has(lower) || lower.endsWith('_flagged_links') || lower.endsWith('_checked_links') || lower.endsWith('_used_links')) {
        return { ok: false, error: "ID tersebut dipakai sistem!" };
    }
    return { ok: true, id: id };
}

function updateAdminActiveBanner() {
    const n = document.getElementById('adminActiveDbName');
    const i = document.getElementById('adminActiveDbId');
    if (n) n.innerText = activeProductsName;
    if (i) i.innerText = `ID: ${activeProductsNode}`;
}

function resetDatabaseViewState() {
    expandedMainStores = {};
    pendingFlagId = null;
    if (pendingFlagTimer) { clearTimeout(pendingFlagTimer); pendingFlagTimer = null; }
    pendingCheckId = null;
    if (pendingCheckTimer) { clearTimeout(pendingCheckTimer); pendingCheckTimer = null; }
    const wrapper = document.querySelector('.scroll-wrapper');
    if (wrapper) wrapper.scrollLeft = 0;
}

function applyIncomingDatabaseList(rawVal, fromRealtime = false) {
    if (rawVal !== null && rawVal !== undefined) {
        databaseList = normalizeDatabaseList(rawVal);
    } else {
        databaseList = [{ id: 'products_db', name: 'Default Utama' }];
        if (fromRealtime && dbListRef) {
            dbListRef.transaction(curr => curr === null ? [{ id: 'products_db', name: 'Default Utama' }] : undefined);
        }
    }
    isDbListLoaded = true;

    const currentDb = databaseList.find(dbItem => dbItem.id === activeProductsNode);
    if (currentDb) {
        activeProductsName = currentDb.name;
        try { localStorage.setItem('shopee_custom_product_name', activeProductsName); } catch (_) {}
        document.getElementById('appTitleHeader').innerText = `LINK MANAGER (${activeProductsName})`;
    } else if (activeProductsNode !== 'products_db') {
        const def = databaseList.find(item => item.id === 'products_db') || databaseList[0];
        activeProductsNode = def.id;
        activeProductsName = def.name;
        try {
            localStorage.setItem('shopee_custom_product_node', activeProductsNode);
            localStorage.setItem('shopee_custom_product_name', activeProductsName);
        } catch (_) {}
        document.getElementById('appTitleHeader').innerText = `LINK MANAGER (${activeProductsName})`;
        resetDatabaseViewState();
        if (!document.getElementById('editorModal').classList.contains('hidden')) closeEditorModal();
        startProductsSync();
        tampilkanToast(`Beralih ke ${activeProductsName}`);
    }

    updateAdminActiveBanner();
    if (!document.getElementById('adminFeatureModal').classList.contains('hidden') && isAdminSessionActive()) renderDatabaseList();
    if (!document.getElementById('dbPickerModal').classList.contains('hidden')) renderDatabasePickerList();
}

window.openDatabasePickerModal = function() {
    const s = document.getElementById('pickerDbSearchInput');
    if (s) s.value = '';
    document.getElementById('dbPickerModal').classList.remove('hidden');
    renderDatabasePickerList();
};

window.closeDatabasePickerModal = function() {
    document.getElementById('dbPickerModal').classList.add('hidden');
};

window.renderDatabasePickerList = function() {
    const container = document.getElementById('dbPickerListContainer');
    const activeNameEl = document.getElementById('pickerActiveDbName');
    const countBadge = document.getElementById('pickerDbCountBadge');
    const searchInput = document.getElementById('pickerDbSearchInput');
    if (!container) return;

    if (activeNameEl) activeNameEl.innerText = activeProductsName;
    if (countBadge) countBadge.innerText = `${databaseList.length} Database`;
    if (searchInput) searchInput.style.display = databaseList.length > 3 ? 'block' : 'none';

    const keyword = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const filtered = databaseList.filter(item => !keyword || item.name.toLowerCase().includes(keyword));
    container.innerHTML = '';

    filtered.forEach(dbItem => {
        const isActive = dbItem.id === activeProductsNode;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isActive ? 'picker-card active' : 'picker-card';
        btn.innerHTML = `
            <div style="min-width:0;flex:1;">
                <div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${isActive ? 'var(--shopee-orange)' : 'var(--text-main)'};">${escapeHtml(dbItem.name)}</div>
                <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">${dbItem.id === 'products_db' ? 'Database Utama' : 'Database Tambahan'}</div>
            </div>
            <span class="picker-pill ${isActive ? 'is-active' : 'is-select'}">${isActive ? 'Aktif' : 'Pilih'}</span>
        `;
        btn.addEventListener('click', () => {
            if (!isActive) switchDatabase(dbItem.id, dbItem.name);
            closeDatabasePickerModal();
        });
        container.appendChild(btn);
    });
};

window.openAdminFeatureModal = function() {
    document.getElementById('adminFeatureModal').classList.remove('hidden');
    const passInput = document.getElementById('adminPasswordInput');
    const togglePassBtn = document.getElementById('btnToggleAdminPass');
    if (passInput) { passInput.value = ''; passInput.type = 'password'; }
    if (togglePassBtn) togglePassBtn.innerText = 'Lihat';
    toggleAddDbForm(false);

    if (isAdminSessionActive()) {
        document.getElementById('adminLoginForm').style.display = 'none';
        document.getElementById('adminPanelContent').style.display = 'flex';
        const s = document.getElementById('adminDbSearchInput');
        if (s) s.value = '';
        updateAdminActiveBanner();
        renderDatabaseList();
    } else {
        document.getElementById('adminLoginForm').style.display = 'block';
        document.getElementById('adminPanelContent').style.display = 'none';
        setTimeout(() => { if (passInput) passInput.focus(); }, 40);
    }
};

window.closeAdminFeatureModal = function() {
    document.getElementById('adminFeatureModal').classList.add('hidden');
};

window.logoutAdminPanel = function() {
    try { localStorage.removeItem(ADMIN_SESSION_KEY); } catch (_) {}
    document.getElementById('adminLoginForm').style.display = 'block';
    document.getElementById('adminPanelContent').style.display = 'none';
    toggleAddDbForm(false);
    tampilkanToast("Berhasil keluar dari sesi admin.");
};

window.toggleAdminPassVisibility = function() {
    const p = document.getElementById('adminPasswordInput');
    const b = document.getElementById('btnToggleAdminPass');
    if (!p || !b) return;
    p.type = p.type === 'password' ? 'text' : 'password';
    b.innerText = p.type === 'password' ? 'Lihat' : 'Tutup';
};

window.toggleAddDbForm = function(forceState) {
    const card = document.getElementById('adminAddDbCard');
    const btn = document.getElementById('btnToggleAddDbForm');
    if (!card || !btn) return;
    const show = (typeof forceState === 'boolean') ? forceState : card.classList.contains('hidden');
    card.classList.toggle('hidden', !show);
    btn.innerText = show ? 'Tutup Form Tambah Database' : '+ Tambah / Hubungkan Database';
    if (!show) {
        document.getElementById('newDbNameInput').value = '';
        document.getElementById('newDbIdInput').value = '';
    }
};

window.verifyAdminPassword = function() {
    const p = document.getElementById('adminPasswordInput');
    if ((p ? p.value : '') === "Aku123..") {
        try { localStorage.setItem(ADMIN_SESSION_KEY, 'true'); } catch (_) {}
        if (p) p.value = '';
        document.getElementById('adminLoginForm').style.display = 'none';
        document.getElementById('adminPanelContent').style.display = 'flex';
        updateAdminActiveBanner();
        renderDatabaseList();
        tampilkanToast("Login Admin aktif di perangkat ini!");
    } else {
        tampilkanToast("Sandi Salah!");
    }
};

;(function bindAdminEnterKeys() {
    const passInput = document.getElementById('adminPasswordInput');
    if (passInput) {
        passInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); verifyAdminPassword(); }
        });
    }
    ['newDbNameInput', 'newDbIdInput'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); addDatabase(); }
            });
        }
    });
})();

window.renderDatabaseList = function() {
    const container = document.getElementById('databaseListContainer');
    const countBadge = document.getElementById('adminDbCountBadge');
    const searchInput = document.getElementById('adminDbSearchInput');
    if (!container) return;

    updateAdminActiveBanner();
    if (countBadge) countBadge.innerText = `${databaseList.length} Database`;
    if (searchInput) searchInput.style.display = databaseList.length > 3 ? 'block' : 'none';

    const kw = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const filtered = databaseList.filter(i => !kw || i.name.toLowerCase().includes(kw) || i.id.toLowerCase().includes(kw));
    container.innerHTML = '';

    filtered.forEach(dbItem => {
        const isActive = dbItem.id === activeProductsNode;
        const card = document.createElement('div');
        card.className = isActive ? 'admin-db-card active' : 'admin-db-card';

        const top = document.createElement('div');
        top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;';
        top.addEventListener('click', () => { if (!isActive) switchDatabase(dbItem.id, dbItem.name); });
        top.innerHTML = `
            <div style="min-width:0;flex:1;">
                <div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${isActive ? 'var(--shopee-orange)' : 'var(--text-main)'};">${escapeHtml(dbItem.name)}</div>
                <div style="font-size:10px;color:var(--text-muted);font-family:monospace;margin-top:2px;">ID: ${escapeHtml(dbItem.id)}</div>
            </div>
            <span class="picker-pill ${isActive ? 'is-active' : 'is-select'}">${isActive ? 'Aktif' : 'Pakai'}</span>
        `;

        const actions = document.createElement('div');
        actions.className = 'admin-db-actions';

        const bRen = document.createElement('button');
        bRen.type = 'button'; bRen.className = 'editor-btn'; bRen.innerText = 'Ubah Nama';
        bRen.addEventListener('click', () => editDatabase(dbItem.id));

        const bCopy = document.createElement('button');
        bCopy.type = 'button'; bCopy.className = 'editor-btn'; bCopy.innerText = 'Salin ID';
        bCopy.addEventListener('click', () => { salinTeksAkurat(dbItem.id); tampilkanToast(`ID "${dbItem.id}" disalin!`); });

        const bDup = document.createElement('button');
        bDup.type = 'button'; bDup.className = 'editor-btn editor-btn-move'; bDup.innerText = 'Duplikat';
        bDup.addEventListener('click', () => duplicateDatabase(dbItem.id));

        actions.appendChild(bRen);
        actions.appendChild(bCopy);
        actions.appendChild(bDup);

        if (dbItem.id !== 'products_db') {
            const bDel = document.createElement('button');
            bDel.type = 'button'; bDel.className = 'editor-btn editor-btn-danger'; bDel.innerText = 'Hapus';
            bDel.addEventListener('click', () => confirmDeleteDatabase(dbItem.id));
            actions.appendChild(bDel);
        }

        card.appendChild(top);
        card.appendChild(actions);
        container.appendChild(card);
    });
};

window.addDatabase = function() {
    const activeDb = getFirebaseDb();
    if (!activeDb) return tampilkanToast("Menyambungkan server, coba sesaat lagi...");

    const name = document.getElementById('newDbNameInput').value.trim();
    if (!name) return tampilkanToast("Nama database wajib diisi!");
    const idCheck = validateCustomDbId(document.getElementById('newDbIdInput').value.trim());
    if (!idCheck.ok) return tampilkanToast(idCheck.error);

    const newId = idCheck.id || ('products_db_' + Date.now());
    let dup = false;
    activeDb.ref('shopee_affiliate/database_list').transaction(curr => {
        const list = normalizeDatabaseList(curr);
        if (list.some(i => i.id.toLowerCase() === newId.toLowerCase())) { dup = true; return; }
        list.push({ id: newId, name: name });
        return list;
    }, (err, committed) => {
        if (err) tampilkanToast("Gagal menyimpan database.");
        else if (dup || !committed) tampilkanToast("ID Database sudah terdaftar!");
        else { toggleAddDbForm(false); tampilkanToast("Database ditambahkan!"); }
    });
};

window.switchDatabase = function(id, name) {
    if (activeProductsNode === id) return;
    const target = databaseList.find(i => i.id === id);
    if (!target) return tampilkanToast("Database tidak tersedia!");

    activeProductsNode = target.id;
    activeProductsName = target.name || name;
    try {
        localStorage.setItem('shopee_custom_product_node', activeProductsNode);
        localStorage.setItem('shopee_custom_product_name', activeProductsName);
    } catch (_) {}
    document.getElementById('appTitleHeader').innerText = `LINK MANAGER (${activeProductsName})`;
    resetDatabaseViewState();
    if (!document.getElementById('editorModal').classList.contains('hidden')) closeEditorModal();
    if (!document.getElementById('adminFeatureModal').classList.contains('hidden') && isAdminSessionActive()) renderDatabaseList();
    if (!document.getElementById('dbPickerModal').classList.contains('hidden')) renderDatabasePickerList();
    tampilkanToast(`Beralih ke: ${activeProductsName}`);
    startProductsSync();
};

window.editDatabase = function(dbId) {
    const activeDb = getFirebaseDb();
    if (!activeDb) return tampilkanToast("Menyambungkan server, coba sesaat lagi...");

    const target = databaseList.find(i => i.id === dbId);
    if (!target) return;
    openCustomModal({
        title: "Ubah Nama Database",
        description: `ID: ${target.id}`,
        field1: { label: "Nama Database Baru", value: target.name },
        confirmText: "Simpan",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const newName = (res.value1 || "").trim();
            if (!newName) return tampilkanToast("Nama tidak boleh kosong!");
            activeDb.ref('shopee_affiliate/database_list').transaction(curr => {
                const list = normalizeDatabaseList(curr);
                const found = list.find(i => i.id === dbId);
                if (!found) return;
                found.name = newName;
                return list;
            }, (e, ok) => tampilkanToast(e || !ok ? "Gagal mengubah nama." : "Nama database diperbarui!"));
        }
    });
};

window.duplicateDatabase = function(sourceDbId) {
    const activeDb = getFirebaseDb();
    if (!activeDb) return tampilkanToast("Menyambungkan server, coba sesaat lagi...");

    const src = databaseList.find(i => i.id === sourceDbId);
    if (!src) return;
    openCustomModal({
        title: "Duplikat Database",
        description: `Menyalin seluruh toko & produk dari "${src.name}".`,
        field1: { label: "Nama Database Baru", value: `${src.name} (Salinan)` },
        field2: { label: "ID Baru (Opsional)", value: "" },
        confirmText: "Duplikat",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const newName = (res.value1 || "").trim();
            if (!newName) return tampilkanToast("Nama wajib diisi!");
            const idCheck = validateCustomDbId(res.value2 || "");
            if (!idCheck.ok) return tampilkanToast(idCheck.error);
            const newId = idCheck.id || ('products_db_' + Date.now());
            if (databaseList.some(i => i.id.toLowerCase() === newId.toLowerCase())) return tampilkanToast("ID sudah terpakai!");

            activeDb.ref(`shopee_affiliate/${newId}`).once('value').then(ex => {
                if (ex.exists()) throw new Error("NODE_EXISTS");
                return activeDb.ref(`shopee_affiliate/${sourceDbId}`).once('value');
            }).then(snap => {
                const copied = snap.exists() ? normalizeStoreList(snap.val()) : [];
                return new Promise((resolve, reject) => {
                    let dup = false;
                    activeDb.ref('shopee_affiliate/database_list').transaction(curr => {
                        const list = normalizeDatabaseList(curr);
                        if (list.some(i => i.id.toLowerCase() === newId.toLowerCase())) { dup = true; return; }
                        list.push({ id: newId, name: newName });
                        return list;
                    }, (err, ok) => (err || dup || !ok) ? reject(new Error("ID_CONFLICT")) : resolve(copied));
                });
            }).then(copied => activeDb.ref(`shopee_affiliate/${newId}`).set(copied))
            .then(() => tampilkanToast(`Database "${newName}" dibuat!`))
            .catch(err => tampilkanToast(err.message === "NODE_EXISTS" ? "ID sudah berisi data!" : "Gagal menduplikat."));
        }
    });
};

window.confirmDeleteDatabase = function(dbId) {
    const activeDb = getFirebaseDb();
    if (!activeDb) return tampilkanToast("Menyambungkan server, coba sesaat lagi...");

    const dbItem = databaseList.find(i => i.id === dbId);
    if (!dbItem || dbItem.id === 'products_db' || RESERVED_DB_IDS.has(String(dbItem.id).toLowerCase())) {
        return tampilkanToast("Database sistem tidak bisa dihapus!");
    }
    openCustomModal({
        title: "Hapus Database",
        description: `Masukkan sandi admin untuk menghapus permanen "${dbItem.name}".`,
        field1: { label: "Sandi Admin", type: "password", value: "" },
        confirmText: "Hapus Permanen",
        danger: true,
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            if (res.value1 !== "Aku123..") return tampilkanToast("Sandi admin salah!");
            activeDb.ref(`shopee_affiliate/${dbId}`).remove().then(() => {
                activeDb.ref('shopee_affiliate/database_list').transaction(curr => normalizeDatabaseList(curr).filter(i => i.id !== dbId), () => {
                    if (activeProductsNode === dbId) {
                        const def = databaseList.find(i => i.id === 'products_db') || { id: 'products_db', name: 'Default Utama' };
                        switchDatabase(def.id, def.name);
                    }
                    tampilkanToast("Database dihapus permanen!");
                });
            }).catch(() => tampilkanToast("Gagal menghapus database."));
        }
    });
};

// ================= PRODUK AFFILIATE (BOOTSTRAP REST PARALEL 0ms + REAL-TIME FIREBASE) =================
function bukaTautanAffiliate(url, btnElement = null) {
    if (btnElement) {
        btnElement.classList.add('touch-active');
        setTimeout(() => btnElement.classList.remove('touch-active'), 140);
    }
    if (!url || !url.toLowerCase().startsWith("http")) {
        tampilkanToast("Tautan produk tidak valid");
        return;
    }
    tampilkanToast("Membuka aplikasi Shopee...");

    const cleanUrl = url.trim();
    const isAndroid = /Android/i.test(navigator.userAgent);
    try {
        const parsed = new URL(cleanUrl);
        const host = parsed.hostname.toLowerCase();
        if (isAndroid && (host === 'shopee.co.id' || host.endsWith('.shopee.co.id'))) {
            const pathAndQuery = parsed.host + parsed.pathname + parsed.search + parsed.hash;
            window.location.href = `intent://${pathAndQuery}#Intent;scheme=https;package=com.shopee.id;S.browser_fallback_url=${encodeURIComponent(cleanUrl)};end`;
            return;
        }
    } catch (_) {}

    const a = document.createElement('a');
    a.href = cleanUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function attachScrollSafeClick(btnEl, onValidClick) {
    let startX = 0, startY = 0, moved = false, lastScrollTs = 0;

    btnEl.addEventListener('touchstart', (e) => {
        if (!e.touches || e.touches.length === 0) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        moved = false;
        btnEl.classList.remove('touch-active');
    }, { passive: true });

    btnEl.addEventListener('touchmove', (e) => {
        if (!e.touches || e.touches.length === 0) return;
        if (Math.abs(e.touches[0].clientX - startX) > 8 || Math.abs(e.touches[0].clientY - startY) > 8) {
            moved = true;
            lastScrollTs = Date.now();
            btnEl.classList.remove('touch-active');
        }
    }, { passive: true });

    btnEl.addEventListener('touchend', () => {
        if (moved) { lastScrollTs = Date.now(); btnEl.classList.remove('touch-active'); }
    }, { passive: true });

    btnEl.addEventListener('touchcancel', () => {
        moved = true; lastScrollTs = Date.now(); btnEl.classList.remove('touch-active');
    }, { passive: true });

    btnEl.addEventListener('click', (e) => {
        if (moved || (Date.now() - lastScrollTs < 300)) { e.preventDefault(); return; }
        onValidClick();
    });
}

function updateProductsStatusBanner() {
    if (!statusDiv) return;
    if (!isProductsLoaded || !isGlobalFlagsLoaded || !isNodeFlagsLoaded) {
        statusDiv.style.display = 'block';
        statusDiv.innerText = `Memuat data (${activeProductsName})...`;
        return;
    }
    let totalProds = 0;
    groupedProducts.forEach(g => { totalProds += (g.products || []).length; });
    if (groupedProducts.length === 0 || totalProds === 0) {
        statusDiv.style.display = 'block';
        statusDiv.innerText = 'Database kosong. Silakan kelola produk.';
    } else {
        statusDiv.style.display = 'none';
    }
}

function fetchProductsBatchViaRest(token, boundNode) {
    const isCustomNode = boundNode !== 'products_db';
    const tasks = [];

    tasks.push(
        fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/${encodeURIComponent(boundNode)}.json`)
            .then(data => {
                if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
                if (!rtProductsArrived) {
                    groupedProducts = data ? normalizeStoreList(data) : [];
                    isProductsLoaded = true;
                }
            })
            .catch(() => {})
    );

    tasks.push(
        fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/products_db_flagged_links.json`)
            .then(data => {
                if (!rtGlobalFlagsArrived) {
                    applyRawObjectToMap(flaggedMap, data);
                    isGlobalFlagsLoaded = true;
                }
            })
            .catch(() => {})
    );

    tasks.push(
        fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/products_db_checked_links.json`)
            .then(data => {
                if (!rtGlobalChecksArrived) {
                    applyRawObjectToMap(checkedMap, data);
                    isGlobalChecksLoaded = true;
                }
            })
            .catch(() => {})
    );

    if (isCustomNode) {
        tasks.push(
            fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/${encodeURIComponent(boundNode)}_flagged_links.json`)
                .then(data => {
                    if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
                    if (!rtNodeFlagsArrived) {
                        applyRawObjectToMap(nodeFlaggedMap, data);
                        isNodeFlagsLoaded = true;
                    }
                })
                .catch(() => {})
        );

        tasks.push(
            fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/${encodeURIComponent(boundNode)}_checked_links.json`)
                .then(data => {
                    if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
                    if (!rtNodeChecksArrived) {
                        applyRawObjectToMap(nodeCheckedMap, data);
                        isNodeChecksLoaded = true;
                    }
                })
                .catch(() => {})
        );
    }

    return Promise.allSettled(tasks).then(() => {
        if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
        updateProductsStatusBanner();
        scheduleNotifyAllViews();
    });
}

function attachRealtimeProductListeners(token, boundNode) {
    const activeDb = getFirebaseDb();
    if (!activeDb) return;

    if (productsRef) productsRef.off();
    if (flagRef) flagRef.off();
    if (nodeFlagRef) nodeFlagRef.off();
    if (checkRef) checkRef.off();
    if (nodeCheckRef) nodeCheckRef.off();

    productsRef = activeDb.ref(`shopee_affiliate/${boundNode}`);
    flagRef = activeDb.ref(`shopee_affiliate/products_db_flagged_links`);
    nodeFlagRef = boundNode !== 'products_db' ? activeDb.ref(`shopee_affiliate/${boundNode}_flagged_links`) : null;
    checkRef = activeDb.ref(`shopee_affiliate/products_db_checked_links`);
    nodeCheckRef = boundNode !== 'products_db' ? activeDb.ref(`shopee_affiliate/${boundNode}_checked_links`) : null;

    productsRef.on('value', snap => {
        if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
        rtProductsArrived = true;
        isProductsLoaded = true;
        groupedProducts = snap.exists() ? normalizeStoreList(snap.val()) : [];
        updateProductsStatusBanner();
        scheduleNotifyAllViews();
    });

    flagRef.on('value', snap => {
        rtGlobalFlagsArrived = true;
        isGlobalFlagsLoaded = true;
        applySnapshotToMap(flaggedMap, snap);
        updateProductsStatusBanner();
        scheduleNotifyAllViews();
    });

    if (nodeFlagRef) {
        nodeFlagRef.on('value', snap => {
            if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
            rtNodeFlagsArrived = true;
            isNodeFlagsLoaded = true;
            applySnapshotToMap(nodeFlaggedMap, snap);
            updateProductsStatusBanner();
            scheduleNotifyAllViews();
        });
    }

    checkRef.on('value', snap => {
        rtGlobalChecksArrived = true;
        isGlobalChecksLoaded = true;
        applySnapshotToMap(checkedMap, snap);
        scheduleNotifyAllViews();
    });

    if (nodeCheckRef) {
        nodeCheckRef.on('value', snap => {
            if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
            rtNodeChecksArrived = true;
            isNodeChecksLoaded = true;
            applySnapshotToMap(nodeCheckedMap, snap);
            scheduleNotifyAllViews();
        });
    }
}

function startProductsSync() {
    productsSyncToken++;
    const token = productsSyncToken;
    const boundNode = activeProductsNode;

    nodeFlaggedMap.clear();
    nodeCheckedMap.clear();
    flaggedProductUrlMap.clear();

    isProductsLoaded = false;
    rtProductsArrived = false;
    isNodeFlagsLoaded = (boundNode === 'products_db');
    rtNodeFlagsArrived = (boundNode === 'products_db');
    isNodeChecksLoaded = (boundNode === 'products_db');
    rtNodeChecksArrived = (boundNode === 'products_db');

    if (productList) productList.innerHTML = '';
    updateProductsStatusBanner();

    // 1. Tarik data langsung secara paralel lewat REST API (instan)
    fetchProductsBatchViaRest(token, boundNode);
    // 2. Pasang listener real-time jika SDK sudah siap
    attachRealtimeProductListeners(token, boundNode);
}

// Bootstrap 0ms saat aplikasi pertama dibuka (tanpa menunggu SDK Firebase)
function bootstrapFastInitialLoad() {
    const pDirectLinks = fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/direct_links.json`)
        .then(data => {
            if (!rtDirectLinksArrived) {
                isDirectLinksLoaded = true;
                if (data) applyDirectLinksSnapshot(data);
                scheduleNotifyAllViews();
            }
        })
        .catch(() => {});

    const pDbList = fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/database_list.json`)
        .then(data => {
            if (!rtDbListArrived) {
                applyIncomingDatabaseList(data, false);
            }
        })
        .catch(() => {});

    startProductsSync();
    Promise.allSettled([pDirectLinks, pDbList]);
}

// Sambungkan listener real-time begitu SDK Firebase (defer) selesai dimuat
function initFirebaseRealtimeSync() {
    if (isFirebaseRealtimeStarted) return;
    const activeDb = getFirebaseDb();
    if (!activeDb) return;
    isFirebaseRealtimeStarted = true;

    directLinksRef = activeDb.ref('shopee_affiliate/direct_links');
    dbListRef = activeDb.ref('shopee_affiliate/database_list');

    directLinksRef.on('value', snap => {
        rtDirectLinksArrived = true;
        isDirectLinksLoaded = true;
        if (snap.exists()) applyDirectLinksSnapshot(snap.val());
        scheduleNotifyAllViews();
    });

    dbListRef.on('value', snap => {
        rtDbListArrived = true;
        applyIncomingDatabaseList(snap.exists() ? snap.val() : null, true);
    });

    attachRealtimeProductListeners(productsSyncToken, activeProductsNode);
}

// Refresh cepat lewat REST paralel saat kembali dari Shopee (throttled agar tidak dobel)
let lastResumeRefreshTs = 0;
function refreshLiveStatesOnResume() {
    if (!navigator.onLine) return;
    const now = Date.now();
    if (now - lastResumeRefreshTs < 1500) return;
    lastResumeRefreshTs = now;

    const boundNode = activeProductsNode;
    const token = productsSyncToken;
    const tasks = [
        fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/direct_links.json`)
            .then(data => {
                isDirectLinksLoaded = true;
                if (data) applyDirectLinksSnapshot(data);
            })
            .catch(() => {}),
        fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/products_db_flagged_links.json`)
            .then(data => {
                isGlobalFlagsLoaded = true;
                applyRawObjectToMap(flaggedMap, data);
            })
            .catch(() => {})
    ];

    if (boundNode !== 'products_db') {
        tasks.push(
            fetchJsonFresh(`${RTDB_BASE}/shopee_affiliate/${encodeURIComponent(boundNode)}_flagged_links.json`)
                .then(data => {
                    if (token !== productsSyncToken || boundNode !== activeProductsNode) return;
                    isNodeFlagsLoaded = true;
                    applyRawObjectToMap(nodeFlaggedMap, data);
                })
                .catch(() => {})
        );
    }

    Promise.allSettled(tasks).then(() => {
        scheduleNotifyAllViews();
    });
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshLiveStatesOnResume();
});
window.addEventListener('focus', refreshLiveStatesOnResume);

// ================= TAMBAH TOKO CEPAT (+ Toko) =================
window.openQuickAddStoreModal = function() {
    openCustomModal({
        title: "Tambah Toko Baru",
        field1: { label: "Nama Toko", placeholder: "Contoh: #5 atau Nama Toko...", value: "" },
        confirmText: "Tambah Toko",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const activeDb = getFirebaseDb();
            if (!activeDb) return tampilkanToast("Menyambungkan server, coba sesaat lagi...");

            const name = (res.value1 || "").trim();
            if (!name) return tampilkanToast("Nama toko wajib diisi!");

            const targetNode = activeProductsNode;
            activeDb.ref(`shopee_affiliate/${targetNode}`).transaction((currentData) => {
                const stores = currentData ? normalizeStoreList(currentData) : [];
                stores.push({ name: name, products: [] });
                return stores;
            }, (err, committed) => {
                if (err || !committed) {
                    tampilkanToast("Gagal menambahkan toko.");
                } else {
                    tampilkanToast(`Toko "${name}" berhasil ditambahkan!`);
                    setTimeout(() => {
                        const wrapper = document.querySelector('.scroll-wrapper');
                        if (wrapper) wrapper.scrollTo({ left: wrapper.scrollWidth, behavior: 'smooth' });
                    }, 120);
                }
            });
        }
    });
};

// ================= TAMBAH 1 PRODUK OTOMATIS BERURUT & MERATA (+ Produk) =================
function extractProductNumber(nama) {
    if (!nama) return null;
    const cleaned = String(nama).replace(/(?:-?\s*)?Rp\s*[\d\.]+.*$/i, '').trim();
    if (!cleaned) return null;
    let match = cleaned.match(/^\s*#?(\d{1,5})\b/);
    if (match) return parseInt(match[1], 10);
    match = cleaned.match(/\b(\d{1,5})\b/);
    if (match) return parseInt(match[1], 10);
    return null;
}

function computeNextQuickProductDefaults() {
    if (!groupedProducts || groupedProducts.length === 0) {
        return { nextNumStr: '01', targetStoreIdx: -1, activeCounts: [], maxNum: 0, maxNumStoreIdx: -1 };
    }

    let maxNum = 0;
    let maxNumStoreIdx = -1;

    const activeCounts = groupedProducts.map((store, sIdx) => {
        let activeCount = 0;
        (store.products || []).forEach(p => {
            if (!resolveFlagInfo(store.name, p).isFlagged) {
                activeCount++;
                const num = extractProductNumber(p.nama);
                if (num !== null && num > 0) {
                    if (num > maxNum || (num === maxNum && sIdx > maxNumStoreIdx)) {
                        maxNum = num;
                        maxNumStoreIdx = sIdx;
                    }
                }
            }
        });
        return activeCount;
    });

    if (maxNum === 0 || maxNumStoreIdx === -1) {
        return {
            nextNumStr: '01',
            targetStoreIdx: 0,
            activeCounts: activeCounts,
            maxNum: 0,
            maxNumStoreIdx: -1
        };
    }

    const nextNumStr = String(maxNum + 1).padStart(2, '0');
    const totalStores = groupedProducts.length;
    const minActive = Math.min(...activeCounts);

    let targetStoreIdx = (maxNumStoreIdx + 1) % totalStores;
    for (let offset = 1; offset <= totalStores; offset++) {
        const candIdx = (maxNumStoreIdx + offset) % totalStores;
        if (activeCounts[candIdx] === minActive) {
            targetStoreIdx = candIdx;
            break;
        }
    }

    return {
        nextNumStr: nextNumStr,
        targetStoreIdx: targetStoreIdx,
        activeCounts: activeCounts,
        maxNum: maxNum,
        maxNumStoreIdx: maxNumStoreIdx
    };
}

window.openQuickAddProductModal = function() {
    if (!groupedProducts || groupedProducts.length === 0) {
        tampilkanToast("Belum ada toko! Tekan + Toko terlebih dahulu.");
        return;
    }

    const calc = computeNextQuickProductDefaults();
    const selectEl = document.getElementById('quickProdStoreSelect');
    const nameInput = document.getElementById('quickProdNameInput');
    const linkInput = document.getElementById('quickProdLinkInput');
    const hintEl = document.getElementById('quickAddAutoHint');

    selectEl.innerHTML = '';
    groupedProducts.forEach((st, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.innerText = `${st.name} (${calc.activeCounts[idx]} aktif)`;
        if (idx === calc.targetStoreIdx) opt.selected = true;
        selectEl.appendChild(opt);
    });

    nameInput.value = calc.nextNumStr;
    linkInput.value = '';

    const targetStoreName = groupedProducts[calc.targetStoreIdx] ? groupedProducts[calc.targetStoreIdx].name : '#1';
    if (calc.maxNum === 0) {
        hintEl.innerText = `Belum ada produk aktif bernomor. Otomatis mengisi nomor 01 ke toko ${targetStoreName}.`;
    } else {
        const prevStoreName = groupedProducts[calc.maxNumStoreIdx] ? groupedProducts[calc.maxNumStoreIdx].name : '';
        hintEl.innerText = `Nomor aktif tertinggi ${String(calc.maxNum).padStart(2, '0')} (${prevStoreName}) → Lanjut nomor ${calc.nextNumStr} ke toko ${targetStoreName}.`;
    }

    document.getElementById('quickAddProductModal').classList.remove('hidden');
    setTimeout(() => linkInput.focus(), 50);
};

window.closeQuickAddProductModal = function() {
    document.getElementById('quickAddProductModal').classList.add('hidden');
};

window.submitQuickAddProduct = function() {
    const activeDb = getFirebaseDb();
    if (!activeDb) return tampilkanToast("Menyambungkan server, coba sesaat lagi...");

    const selectEl = document.getElementById('quickProdStoreSelect');
    const nameInput = document.getElementById('quickProdNameInput');
    const linkInput = document.getElementById('quickProdLinkInput');
    const submitBtn = document.getElementById('btnQuickAddProdSubmit');

    const sIdx = parseInt(selectEl.value, 10);
    const nama = nameInput.value.trim();
    const link = linkInput.value.trim();

    if (!Number.isFinite(sIdx) || !groupedProducts[sIdx]) return tampilkanToast("Pilih toko tujuan yang valid!");
    if (!nama) return tampilkanToast("Nama produk tidak boleh kosong!");
    if (!link || !link.toLowerCase().startsWith('http')) return tampilkanToast("Tautan produk tidak valid!");

    const targetNode = activeProductsNode;
    const targetStoreName = groupedProducts[sIdx].name;
    if (submitBtn) submitBtn.disabled = true;

    activeDb.ref(`shopee_affiliate/${targetNode}`).transaction((currentData) => {
        const stores = currentData ? normalizeStoreList(currentData) : [];
        let targetStore = stores[sIdx];
        if (!targetStore || targetStore.name !== targetStoreName) {
            targetStore = stores.find(st => st.name === targetStoreName);
        }
        if (!targetStore) return;
        if (!targetStore.products) targetStore.products = [];

        let insertIndex = 0;
        for (let i = 0; i < targetStore.products.length; i++) {
            const pItem = targetStore.products[i];
            const pFlg = resolveFlagInfo(targetStore.name, pItem, targetNode).isFlagged;
            const pChk = isProductChecked(targetStore.name, pItem, targetNode);
            if (!pFlg && !pChk) insertIndex = i + 1;
        }

        targetStore.products.splice(insertIndex, 0, { nama: nama, link: link });
        return stores;
    }, (err, committed) => {
        if (submitBtn) submitBtn.disabled = false;
        if (err || !committed) {
            tampilkanToast("Gagal menambahkan produk.");
            return;
        }
        closeQuickAddProductModal();
        tampilkanToast(`Produk "${nama}" ditambahkan ke ${targetStoreName}!`);
    });
};

['quickProdNameInput', 'quickProdLinkInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); submitQuickAddProduct(); }
        });
    }
});

// ================= CENTANG & FLAG PRODUK =================
window.toggleCheck = function(sIdx, checkInfo, prod) {
    const targetNode = activeProductsNode;
    const store = groupedProducts[sIdx];
    if (!store || !store.products || !prod) return;

    if (resolveFlagInfo(store.name, prod, targetNode).isFlagged) {
        return tampilkanToast("Produk sedang diblokir!");
    }

    if (pendingCheckId !== checkInfo.scopedKey) {
        pendingCheckId = checkInfo.scopedKey;
        tampilkanToast(checkInfo.isChecked ? "Ketuk sekali lagi untuk menghapus centang!" : "Ketuk sekali lagi untuk mencentang produk!");
        renderColumns();
        if (pendingCheckTimer) clearTimeout(pendingCheckTimer);
        pendingCheckTimer = setTimeout(() => { pendingCheckId = null; renderColumns(); }, 3000);
        return;
    }
    pendingCheckId = null;
    if (pendingCheckTimer) clearTimeout(pendingCheckTimer);

    const activeDb = getFirebaseDb();
    if (!activeDb) {
        renderColumns();
        return tampilkanToast("Menyambungkan server, coba sesaat lagi...");
    }

    const targetStoreName = store.name;
    const targetRef = activeDb.ref(`shopee_affiliate/${targetNode}`);
    const gCheckRef = activeDb.ref(`shopee_affiliate/products_db_checked_links`);
    const nCheckRef = targetNode !== 'products_db' ? activeDb.ref(`shopee_affiliate/${targetNode}_checked_links`) : null;

    if (checkInfo.isChecked) {
        const keysToRemove = new Set([checkInfo.key, checkInfo.scopedKey, ...getLegacyLinkKeyVariants(prod.link)]);
        const updates = {};
        keysToRemove.forEach(k => { if (k) updates[k] = null; });
        gCheckRef.update(updates).catch(() => {});
        if (nCheckRef) nCheckRef.update(updates).catch(() => {});
    } else {
        const now = Date.now();
        gCheckRef.child(checkInfo.scopedKey).set(now);
        if (nCheckRef) nCheckRef.child(checkInfo.scopedKey).set(now);
    }

    targetRef.transaction((currentData) => {
        if (!currentData) return currentData;
        const newData = normalizeStoreList(currentData);
        let targetStore = newData[sIdx];
        if (!targetStore || targetStore.name !== targetStoreName) {
            targetStore = newData.find(st => st.name === targetStoreName);
        }
        if (!targetStore || !targetStore.products) return;

        const foundPIdx = targetStore.products.findIndex(p => getProductCheckKey(targetStore.name, p, targetNode) === checkInfo.scopedKey);
        if (foundPIdx === -1) return;

        const prodToMove = targetStore.products.splice(foundPIdx, 1)[0];
        let insertIndex = 0;
        for (let i = 0; i < targetStore.products.length; i++) {
            const pItem = targetStore.products[i];
            const pChk = resolveCheckInfo(targetStore.name, pItem, targetNode);
            const pFlg = resolveFlagInfo(targetStore.name, pItem, targetNode).isFlagged;
            if (checkInfo.isChecked) {
                if (pChk.scopedKey !== checkInfo.scopedKey && !pFlg && !pChk.isChecked) insertIndex = i + 1;
            } else {
                if (pChk.scopedKey !== checkInfo.scopedKey && !pFlg) insertIndex = i + 1;
            }
        }
        targetStore.products.splice(insertIndex, 0, prodToMove);
        return newData;
    }, () => {
        tampilkanToast(checkInfo.isChecked ? "Centang dihapus!" : "Produk dicentang & dipindah ke bawah aktif!");
    });
};

window.toggleFlag = function(sIdx, flagInfo, prod) {
    const targetNode = activeProductsNode;
    const store = groupedProducts[sIdx];
    if (!store || !store.products || !prod) return;

    if (!flagInfo.isFlagged) {
        if (pendingFlagId !== flagInfo.scopedKey) {
            pendingFlagId = flagInfo.scopedKey;
            tampilkanToast("Ketuk tombol silang sekali lagi untuk memblokir!");
            renderColumns();
            if (pendingFlagTimer) clearTimeout(pendingFlagTimer);
            pendingFlagTimer = setTimeout(() => { pendingFlagId = null; renderColumns(); }, 3000);
            return;
        }
        pendingFlagId = null;
        if (pendingFlagTimer) clearTimeout(pendingFlagTimer);
    } else {
        pendingFlagId = null;
    }

    const activeDb = getFirebaseDb();
    if (!activeDb) {
        renderColumns();
        return tampilkanToast("Menyambungkan server, coba sesaat lagi...");
    }

    const targetStoreName = store.name;
    const targetRef = activeDb.ref(`shopee_affiliate/${targetNode}`);
    const gFlagRef = activeDb.ref(`shopee_affiliate/products_db_flagged_links`);
    const nFlagRef = targetNode !== 'products_db' ? activeDb.ref(`shopee_affiliate/${targetNode}_flagged_links`) : null;
    const legacyKey = encodeFirebaseKey(prod.link);

    if (flagInfo.isFlagged) {
        const keysToRemove = new Set([flagInfo.key, flagInfo.scopedKey, ...getLegacyLinkKeyVariants(prod.link)]);
        if (targetNode !== 'products_db') keysToRemove.add(getProductFlagKey(store.name, prod, 'products_db'));
        const updates = {};
        keysToRemove.forEach(k => { if (k) updates[k] = null; });
        gFlagRef.update(updates).catch(() => {});
        if (nFlagRef) nFlagRef.update(updates).catch(() => {});
    } else {
        const now = Date.now();
        const updates = {};
        updates[flagInfo.scopedKey] = now;
        if (legacyKey) updates[legacyKey] = now;
        gFlagRef.update(updates).catch(() => {});
        if (nFlagRef) nFlagRef.update(updates).catch(() => {});
    }

    targetRef.transaction((currentData) => {
        if (!currentData) return currentData;
        const newData = normalizeStoreList(currentData);
        let targetStore = newData[sIdx];
        if (!targetStore || targetStore.name !== targetStoreName) {
            targetStore = newData.find(st => st.name === targetStoreName);
        }
        if (!targetStore || !targetStore.products) return;

        const foundPIdx = targetStore.products.findIndex(p =>
            getProductFlagKey(targetStore.name, p, targetNode) === flagInfo.scopedKey ||
            (p.nama === prod.nama && p.link === prod.link)
        );
        if (foundPIdx === -1) return;

        const prodToMove = targetStore.products.splice(foundPIdx, 1)[0];
        if (flagInfo.isFlagged) {
            delete prodToMove.flagged;
            delete prodToMove.flaggedAt;
            delete prodToMove.isFlagged;
            delete prodToMove.disabled;
            delete prodToMove.nonaktif;
            if (prodToMove.active === false) delete prodToMove.active;
            const isProdChecked = isProductChecked(targetStore.name, prodToMove, targetNode);
            let insertIndex = 0;
            for (let i = 0; i < targetStore.products.length; i++) {
                const pItem = targetStore.products[i];
                const pFlg = resolveFlagInfo(targetStore.name, pItem, targetNode).isFlagged;
                const pChk = isProductChecked(targetStore.name, pItem, targetNode);
                if (isProdChecked) { if (!pFlg) insertIndex = i + 1; }
                else { if (!pFlg && !pChk) insertIndex = i + 1; }
            }
            targetStore.products.splice(insertIndex, 0, prodToMove);
        } else {
            targetStore.products.push(prodToMove);
        }
        return newData;
    });
};

function renderColumns() {
    const wrapper = document.querySelector('.scroll-wrapper');
    const currentScrollLeft = wrapper ? wrapper.scrollLeft : 0;

    const fragment = document.createDocumentFragment();
    const bgColors = ['#dbeafe', '#fce7f3', '#dcfce7', '#ffedd5', '#f3e8ff'];

    groupedProducts.forEach((group, index) => {
        const columnLi = document.createElement('li');
        columnLi.className = 'product-column';
        const colorBg = bgColors[index % bgColors.length];

        columnLi.innerHTML = `
            <div class="column-header">
                <div class="column-number" title="${escapeHtml(group.name)}">${escapeHtml(group.name)}</div>
                <div class="column-action-row">
                    <button type="button" class="btn-open-column" onclick="salinAcakDariGrup(${index})">ACAK</button>
                    <button type="button" class="btn-store-shortcut" onclick="openEditorModal(${index})" title="Kelola Toko Ini">EDIT</button>
                </div>
            </div>
        `;

        if (group.products) {
            const sortedProducts = [...group.products].sort((a, b) =>
                getProductSortTier(group.name, a) - getProductSortTier(group.name, b)
            );

            const hiddenContainer = document.createElement('div');
            hiddenContainer.id = `main-hidden-prods-${index}`;
            hiddenContainer.style.display = expandedMainStores[index] ? 'block' : 'none';
            let hasHidden = false;
            let hiddenFlaggedCount = 0;

            sortedProducts.forEach((prod, pIdx) => {
                const flagInfo = resolveFlagInfo(group.name, prod);
                const isFlagged = flagInfo.isFlagged;
                const isPendingFlag = (!isFlagged && flagInfo.scopedKey === pendingFlagId);

                const checkInfo = resolveCheckInfo(group.name, prod);
                const isChecked = checkInfo.isChecked;
                const isPendingCheck = (checkInfo.scopedKey === pendingCheckId);

                let displayTime = '';
                let isOver24h = false;
                if (isFlagged) {
                    isOver24h = isFlagOver24h(flagInfo.value);
                    displayTime = formatFlagTimestamp(flagInfo.value);
                }

                let displayName = prod.nama || '';
                let displayPrice = '';
                const priceMatch = displayName.match(/(?:-?\s*)?(Rp\s*[\d\.]+.*)$/i);
                if (priceMatch) {
                    displayPrice = priceMatch[1];
                    displayName = displayName.replace(priceMatch[0], '').trim();
                }

                const btnClass = isFlagged
                    ? (isOver24h ? 'btn-product-link flagged-green' : 'btn-product-link flagged')
                    : (isChecked ? 'btn-product-link checked-item' : 'btn-product-link');
                const checkBtnClass = isPendingCheck ? 'btn-check pending' : (isChecked ? 'btn-check active' : 'btn-check');
                const flagBtnClass = isFlagged ? 'btn-flag active' : (isPendingFlag ? 'btn-flag pending' : 'btn-flag');
                const timeColor = isOver24h ? '#059669' : 'var(--danger-red)';
                const timeHtml = (isFlagged && displayTime) ? `<div class="flagged-time-badge" style="color:${timeColor};">${displayTime}</div>` : '';
                const checkIcon = (isChecked || isPendingCheck) ? '✔' : '';

                const prodDiv = document.createElement('div');
                prodDiv.className = 'product-item';
                prodDiv.innerHTML = `
                    <button type="button" class="${btnClass}" style="background-color:${isFlagged ? '' : colorBg};">
                        <span class="product-title">${escapeHtml(displayName)}</span>
                        ${displayPrice ? `<div class="product-price">${escapeHtml(displayPrice)}</div>` : ''}
                        ${timeHtml}
                    </button>
                    <button type="button" class="${checkBtnClass}" title="${isChecked ? 'Hapus Centang (Tap 2x)' : 'Centang Produk (Tap 2x)'}">${checkIcon}</button>
                    <button type="button" class="${flagBtnClass}" title="${isFlagged ? 'Buka Blokir' : 'Blokir Produk (Tap 2x)'}">✖</button>
                `;

                const mainBtn = prodDiv.querySelector('.btn-product-link');
                const checkBtn = prodDiv.querySelector('.btn-check');
                const flagBtn = prodDiv.querySelector('.btn-flag');

                attachScrollSafeClick(mainBtn, () => {
                    if (isFlagged) tampilkanToast('Produk ini diblokir/habis!');
                    else bukaTautanAffiliate(prod.link, mainBtn);
                });

                checkBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    toggleCheck(index, checkInfo, prod);
                });

                flagBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    toggleFlag(index, flagInfo, prod);
                });

                if (pIdx < 5) {
                    columnLi.appendChild(prodDiv);
                } else {
                    hasHidden = true;
                    if (isFlagged) hiddenFlaggedCount++;
                    hiddenContainer.appendChild(prodDiv);
                }
            });

            if (hasHidden) {
                columnLi.appendChild(hiddenContainer);
                const hiddenCount = sortedProducts.length - 5;
                const collapsedLabel = hiddenFlaggedCount > 0
                    ? `+${hiddenCount} (${hiddenFlaggedCount}✖)`
                    : `+${hiddenCount} Lagi`;
                const toggleBtn = document.createElement('button');
                toggleBtn.type = 'button';
                toggleBtn.className = 'btn-toggle-more';
                toggleBtn.innerText = expandedMainStores[index] ? 'Tutup' : collapsedLabel;
                toggleBtn.addEventListener('click', () => {
                    expandedMainStores[index] = !expandedMainStores[index];
                    hiddenContainer.style.display = expandedMainStores[index] ? 'block' : 'none';
                    toggleBtn.innerText = expandedMainStores[index] ? 'Tutup' : collapsedLabel;
                });
                columnLi.appendChild(toggleBtn);
            }
        }
        fragment.appendChild(columnLi);
    });

    productList.innerHTML = '';
    productList.appendChild(fragment);
    if (wrapper) wrapper.scrollLeft = currentScrollLeft;
}

window.salinAcakDariGrup = function(groupIndex) {
    if (navigator.onLine && (!isProductsLoaded || !isGlobalFlagsLoaded || !isNodeFlagsLoaded)) {
        tampilkanToast("Menyinkronkan status produk terbaru...");
        return;
    }

    const group = groupedProducts[groupIndex];
    if (!group || !Array.isArray(group.products) || group.products.length === 0) {
        return tampilkanToast("Belum ada produk di toko ini.");
    }

    const activeProds = group.products.filter(p => {
        if (!p || !String(p.link || '').trim().toLowerCase().startsWith('http')) return false;
        return !resolveFlagInfo(group.name, p).isFlagged;
    });
    if (activeProds.length === 0) return tampilkanToast("Semua produk habis/diblokir!");

    const randomItem = activeProds[Math.floor(Math.random() * activeProds.length)];
    if (!randomItem || resolveFlagInfo(group.name, randomItem).isFlagged) {
        return tampilkanToast("Produk sedang diblokir, coba lagi.");
    }
    bukaTautanAffiliate(String(randomItem.link).trim());
};

setInterval(() => {
    if (groupedProducts.length > 0 && isProductsLoaded && isGlobalFlagsLoaded && isNodeFlagsLoaded) {
        renderColumns();
        if (!document.getElementById('editorModal').classList.contains('hidden')) renderEditorUI();
    }
    if (activeDirectLinkModalSlot && !document.getElementById('directLinkManagerModal').classList.contains('hidden')) {
        renderDirectLinkManagerModal(false);
    }
}, 30000);

// ================= MODAL KELOLA DATABASE PRODUK (TAB DI BAWAH + WARNA STATUS PRODUK) =================
let editorData = [];
let editorTargetNode = 'products_db';
let currentEditorStoreIdx = 0;

function getEditorProductState(storeName, prod) {
    if (prod._isNew) {
        const sk = getProductFlagKey(storeName, prod, editorTargetNode);
        return { flagInfo: { isFlagged: false, key: sk, scopedKey: sk, value: null }, isChecked: false };
    }
    const refStore = prod._origStore !== undefined ? prod._origStore : storeName;
    const refProd = {
        nama: prod._origNama !== undefined ? prod._origNama : prod.nama,
        link: prod._origLink !== undefined ? prod._origLink : prod.link
    };
    return {
        flagInfo: resolveFlagInfo(refStore, refProd, editorTargetNode),
        isChecked: isProductChecked(refStore, refProd, editorTargetNode)
    };
}

function getEditorProductSortTier(storeName, prod) {
    const st = getEditorProductState(storeName, prod);
    if (st.flagInfo.isFlagged) return 2;
    if (st.isChecked) return 1;
    return 0;
}

window.openEditorModal = function(targetStoreIndex = 0) {
    editorTargetNode = activeProductsNode;
    editorData = JSON.parse(JSON.stringify(groupedProducts));

    editorData.forEach(store => {
        if (!store.products) store.products = [];
        store.products.forEach(p => {
            p._origStore = store.name;
            p._origNama = p.nama;
            p._origLink = p.link;
            p._isNew = false;
        });
        store.products.sort((a, b) => getEditorProductSortTier(store.name, a) - getEditorProductSortTier(store.name, b));
    });

    currentEditorStoreIdx = (typeof targetStoreIndex === 'number' && targetStoreIndex >= 0 && targetStoreIndex < editorData.length)
        ? targetStoreIndex
        : 0;
    document.getElementById('editorModal').classList.remove('hidden');
    renderEditorUI(-1);
};

window.closeEditorModal = function() {
    document.getElementById('editorModal').classList.add('hidden');
};

window.selectEditorStore = function(idx) {
    if (idx < 0 || idx >= editorData.length) return;
    currentEditorStoreIdx = idx;
    renderEditorUI(-1);
};

function renderEditorUI(highlightPIdx = -1) {
    const tabsEl = document.getElementById('editorStoreTabs');
    const bodyEl = document.getElementById('editorBody');
    const addProdBtn = document.getElementById('btnEditorAddProd');

    const prevList = bodyEl.querySelector('.editor-prod-list');
    const prevScroll = prevList ? prevList.scrollTop : 0;
    const prevTabScroll = tabsEl ? tabsEl.scrollLeft : 0;

    tabsEl.innerHTML = '';
    bodyEl.innerHTML = '';

    if (editorData.length === 0) {
        currentEditorStoreIdx = 0;
        if (addProdBtn) addProdBtn.style.display = 'none';
        bodyEl.innerHTML = '<div class="loading" style="margin:auto;">Belum ada toko. Tekan <b>+ Toko</b> di bawah.</div>';
        return;
    }

    if (currentEditorStoreIdx >= editorData.length) currentEditorStoreIdx = editorData.length - 1;
    if (currentEditorStoreIdx < 0) currentEditorStoreIdx = 0;
    if (addProdBtn) addProdBtn.style.display = 'block';

    let activeTabEl = null;
    editorData.forEach((st, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = idx === currentEditorStoreIdx ? 'btn-ed-tab active' : 'btn-ed-tab';
        btn.innerText = st.name;
        btn.addEventListener('click', () => selectEditorStore(idx));
        tabsEl.appendChild(btn);
        if (idx === currentEditorStoreIdx) activeTabEl = btn;
    });

    if (tabsEl) {
        tabsEl.scrollLeft = prevTabScroll;
        if (activeTabEl && tabsEl.scrollWidth > tabsEl.clientWidth) {
            tabsEl.scrollLeft = Math.max(0, activeTabEl.offsetLeft - (tabsEl.clientWidth / 2) + (activeTabEl.offsetWidth / 2));
        }
    }

    const sIdx = currentEditorStoreIdx;
    const store = editorData[sIdx];
    const totalProds = store.products ? store.products.length : 0;

    const head = document.createElement('div');
    head.className = 'editor-store-head';
    head.innerHTML = `
        <div style="min-width:0;flex:1;">
            <div style="font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(store.name)}</div>
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:600;">Toko ${sIdx + 1} dari ${editorData.length} • ${totalProds} Produk</div>
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0;">
            <button type="button" class="editor-btn" onclick="editStoreName(${sIdx})">Nama</button>
            <button type="button" class="editor-btn editor-btn-danger" onclick="deleteStore(${sIdx})">Hapus</button>
        </div>
    `;
    bodyEl.appendChild(head);

    const listDiv = document.createElement('div');
    listDiv.className = 'editor-prod-list';

    if (totalProds === 0) {
        listDiv.innerHTML = '<div class="loading" style="border:1px dashed var(--border-color);border-radius:9px;">Belum ada produk di toko ini.</div>';
    } else {
        store.products.forEach((p, pIdx) => {
            const st = getEditorProductState(store.name, p);
            const flagInfo = st.flagInfo;
            const isFlagged = flagInfo.isFlagged;
            const isChecked = st.isChecked;
            const isOver24h = isFlagged && isFlagOver24h(flagInfo.value);
            const displayTime = isFlagged ? formatFlagTimestamp(flagInfo.value) : '';

            let stateClass = 'state-active';
            let badge = '';
            if (isFlagged) {
                stateClass = isOver24h ? 'state-flagged-ready' : 'state-flagged';
                const label = isOver24h ? 'SIAP BUKA' : 'DIBLOKIR';
                const bg = isOver24h ? 'var(--success-green)' : 'var(--danger-red)';
                badge = `<span style="background:${bg};color:#fff;padding:2px 6px;border-radius:5px;font-size:9px;font-weight:800;flex-shrink:0;">${label}${displayTime ? ' • ' + displayTime : ''}</span>`;
            } else if (isChecked) {
                stateClass = 'state-checked';
                badge = `<span style="background:var(--success-green);color:#fff;padding:2px 6px;border-radius:5px;font-size:9px;font-weight:800;flex-shrink:0;">CENTANG</span>`;
            }

            const card = document.createElement('div');
            card.id = `editor-prod-${sIdx}-${pIdx}`;
            card.className = `editor-prod-card ${stateClass}`;
            card.innerHTML = `
                <div class="editor-prod-top">
                    <div class="editor-prod-title" style="${isFlagged ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${escapeHtml(p.nama)}</div>
                    ${badge}
                </div>
                <div class="editor-prod-actions">
                    <button type="button" class="editor-btn" onclick="moveProductUp(${sIdx}, ${pIdx})" ${pIdx === 0 ? 'disabled' : ''}>Naik</button>
                    <button type="button" class="editor-btn" onclick="moveProductDown(${sIdx}, ${pIdx})" ${pIdx === totalProds - 1 ? 'disabled' : ''}>Turun</button>
                    <button type="button" class="editor-btn editor-btn-move" onclick="openMoveProductModal(${sIdx}, ${pIdx})">Pindah</button>
                    <button type="button" class="editor-btn" onclick="editProduct(${sIdx}, ${pIdx})">Edit</button>
                    <button type="button" class="editor-btn editor-btn-danger" onclick="deleteProduct(${sIdx}, ${pIdx})">Hapus</button>
                </div>
            `;
            listDiv.appendChild(card);
        });
    }

    bodyEl.appendChild(listDiv);
    listDiv.scrollTop = prevScroll;

    if (highlightPIdx >= 0) {
        const el = document.getElementById(`editor-prod-${sIdx}-${highlightPIdx}`);
        if (el) {
            el.style.background = '#fef08a';
            setTimeout(() => { el.style.background = ''; }, 500);
        }
    }
}

function getInsertIndexForActive(storeName, storeProducts) {
    let idx = 0;
    for (let i = 0; i < storeProducts.length; i++) {
        const st = getEditorProductState(storeName, storeProducts[i]);
        if (!st.flagInfo.isFlagged && !st.isChecked) idx = i + 1;
    }
    return idx;
}

window.moveProductUp = function(sIdx, pIdx) {
    if (pIdx > 0) {
        const t = editorData[sIdx].products[pIdx];
        editorData[sIdx].products[pIdx] = editorData[sIdx].products[pIdx - 1];
        editorData[sIdx].products[pIdx - 1] = t;
        renderEditorUI(pIdx - 1);
    }
};

window.moveProductDown = function(sIdx, pIdx) {
    if (pIdx < editorData[sIdx].products.length - 1) {
        const t = editorData[sIdx].products[pIdx];
        editorData[sIdx].products[pIdx] = editorData[sIdx].products[pIdx + 1];
        editorData[sIdx].products[pIdx + 1] = t;
        renderEditorUI(pIdx + 1);
    }
};

window.addStore = function() {
    openCustomModal({
        title: "Buat Toko Baru",
        field1: { label: "Nama Toko", placeholder: "Masukkan nama toko...", value: "" },
        confirmText: "Tambah Toko",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const name = (res.value1 || "").trim();
            if (!name) return tampilkanToast("Nama toko wajib diisi!");
            editorData.push({ name: name, products: [] });
            currentEditorStoreIdx = editorData.length - 1;
            renderEditorUI(-1);
        }
    });
};

window.editStoreName = function(sIdx) {
    const oldName = editorData[sIdx].name;
    openCustomModal({
        title: "Ubah Nama Toko",
        field1: { label: "Nama Toko", value: oldName },
        confirmText: "Simpan",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const n = (res.value1 || "").trim();
            if (!n || n === oldName) return;
            editorData[sIdx].name = n;
            renderEditorUI(-1);
        }
    });
};

window.deleteStore = function(sIdx) {
    openCustomModal({
        title: "Hapus Toko",
        description: `Hapus toko "${editorData[sIdx].name}" beserta semua produknya?`,
        confirmText: "Hapus Toko",
        danger: true,
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            editorData.splice(sIdx, 1);
            if (currentEditorStoreIdx >= editorData.length) currentEditorStoreIdx = Math.max(0, editorData.length - 1);
            renderEditorUI(-1);
        }
    });
};

window.addProduct = function(sIdx) {
    const store = editorData[sIdx];
    if (!store) return;
    openCustomModal({
        title: `Tambah Produk (${store.name})`,
        field1: { label: "Nama Produk", placeholder: "Contoh: Sepatu Pria - Rp 50.000", value: "" },
        field2: { label: "Tautan Produk", placeholder: "Masukkan tautan produk di sini...", value: "" },
        confirmText: "Tambah Produk",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const nama = (res.value1 || "").trim();
            const link = (res.value2 || "").trim();
            if (!nama || !link || !link.toLowerCase().startsWith("http")) return tampilkanToast("Nama & tautan valid wajib diisi!");
            if (!store.products) store.products = [];
            const newProd = { nama: nama, link: link, _isNew: true };
            const insertIdx = getInsertIndexForActive(store.name, store.products);
            store.products.splice(insertIdx, 0, newProd);
            renderEditorUI(insertIdx);
        }
    });
};

window.openMoveProductModal = function(fromSIdx, pIdx) {
    if (editorData.length < 2) return tampilkanToast("Minimal 2 toko untuk memindahkan produk!");
    const prod = editorData[fromSIdx].products[pIdx];
    const options = [];
    editorData.forEach((st, idx) => {
        if (idx !== fromSIdx) options.push({ label: st.name, meta: `${(st.products || []).length} Produk`, value: idx });
    });
    openCustomModal({
        title: "Pindahkan Produk",
        description: `Pilih toko tujuan untuk "${prod.nama}":`,
        listItems: options,
        onResult: (res) => {
            if (!res || res.selectedValue === undefined) return;
            const toStore = editorData[res.selectedValue];
            const moved = editorData[fromSIdx].products.splice(pIdx, 1)[0];
            if (!toStore.products) toStore.products = [];
            toStore.products.push(moved);
            toStore.products.sort((a, b) => getEditorProductSortTier(toStore.name, a) - getEditorProductSortTier(toStore.name, b));
            renderEditorUI(-1);
            tampilkanToast(`Dipindahkan ke ${toStore.name}`);
        }
    });
};

window.editProduct = function(sIdx, pIdx) {
    const store = editorData[sIdx];
    const prod = store.products[pIdx];
    openCustomModal({
        title: "Edit Produk",
        field1: { label: "Nama Produk", value: prod.nama },
        field2: { label: "Tautan Produk", value: prod.link },
        confirmText: "Simpan",
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            const nama = (res.value1 || "").trim();
            const link = (res.value2 || "").trim();
            if (!nama || !link || !link.toLowerCase().startsWith("http")) return tampilkanToast("Nama & tautan valid wajib diisi!");
            store.products[pIdx] = {
                nama: nama, link: link,
                _origStore: prod._origStore, _origNama: prod._origNama, _origLink: prod._origLink, _isNew: prod._isNew
            };
            renderEditorUI(pIdx);
        }
    });
};

window.deleteProduct = function(sIdx, pIdx) {
    const prod = editorData[sIdx].products[pIdx];
    openCustomModal({
        title: "Hapus Produk",
        description: `Hapus "${prod.nama}"?`,
        confirmText: "Hapus",
        danger: true,
        onResult: (res) => {
            if (!res || !res.confirmed) return;
            editorData[sIdx].products.splice(pIdx, 1);
            renderEditorUI(-1);
        }
    });
};

window.saveEditorData = function() {
    const activeDb = getFirebaseDb();
    if (!activeDb) return tampilkanToast("Menyambungkan server, coba sesaat lagi...");

    const saveNode = editorTargetNode;
    if (saveNode !== activeProductsNode) {
        tampilkanToast("Database aktif berubah!");
        closeEditorModal();
        return;
    }
    const btnSave = document.getElementById('btnSaveEditorData');
    if (btnSave) btnSave.disabled = true;

    const cleanStores = [];
    const checkAdds = {};
    const checkRemovals = new Set();
    const flagAdds = {};
    const flagRemovals = new Set();
    const activeNewCheckKeys = new Set();
    const activeNewFlagKeys = new Set();

    editorData.forEach(store => {
        const cleanProds = [];
        (store.products || []).forEach(p => {
            const cleanProd = { nama: p.nama, link: p.link };
            cleanProds.push(cleanProd);

            const newCheckKey = getProductCheckKey(store.name, cleanProd, saveNode);
            const newFlagKey = getProductFlagKey(store.name, cleanProd, saveNode);
            activeNewCheckKeys.add(newCheckKey);
            activeNewFlagKeys.add(newFlagKey);

            if (!p._isNew && p._origStore !== undefined) {
                const oldProd = { nama: p._origNama, link: p._origLink };
                const oldCheckInfo = resolveCheckInfo(p._origStore, oldProd, saveNode);
                if (oldCheckInfo.isChecked && oldCheckInfo.key !== newCheckKey) {
                    checkAdds[newCheckKey] = oldCheckInfo.value;
                    if (oldCheckInfo.key.startsWith('chk_')) checkRemovals.add(oldCheckInfo.key);
                }
                const oldFlagInfo = resolveFlagInfo(p._origStore, oldProd, saveNode);
                if (oldFlagInfo.isFlagged && oldFlagInfo.key !== newFlagKey) {
                    flagAdds[newFlagKey] = oldFlagInfo.value;
                    const newLegacy = encodeFirebaseKey(cleanProd.link);
                    if (newLegacy) flagAdds[newLegacy] = oldFlagInfo.value;
                    if (oldFlagInfo.key.startsWith('flg_')) flagRemovals.add(oldFlagInfo.key);
                }
            }
        });
        cleanStores.push({ name: store.name, products: cleanProds });
    });

    const finalCheckUpdates = {};
    checkRemovals.forEach(k => { if (!activeNewCheckKeys.has(k) || !checkAdds[k]) finalCheckUpdates[k] = null; });
    Object.keys(checkAdds).forEach(k => { finalCheckUpdates[k] = checkAdds[k]; });

    const finalFlagUpdates = {};
    flagRemovals.forEach(k => { if (!activeNewFlagKeys.has(k) || !flagAdds[k]) finalFlagUpdates[k] = null; });
    Object.keys(flagAdds).forEach(k => { finalFlagUpdates[k] = flagAdds[k]; });

    const gCheckRef = activeDb.ref(`shopee_affiliate/products_db_checked_links`);
    const nCheckRef = saveNode !== 'products_db' ? activeDb.ref(`shopee_affiliate/${saveNode}_checked_links`) : null;
    const gFlagRef = activeDb.ref(`shopee_affiliate/products_db_flagged_links`);
    const nFlagRef = saveNode !== 'products_db' ? activeDb.ref(`shopee_affiliate/${saveNode}_flagged_links`) : null;

    activeDb.ref(`shopee_affiliate/${saveNode}`).set(cleanStores).then(() => {
        const tasks = [];
        if (Object.keys(finalCheckUpdates).length > 0) {
            tasks.push(gCheckRef.update(finalCheckUpdates));
            if (nCheckRef) tasks.push(nCheckRef.update(finalCheckUpdates));
        }
        if (Object.keys(finalFlagUpdates).length > 0) {
            tasks.push(gFlagRef.update(finalFlagUpdates));
            if (nFlagRef) tasks.push(nFlagRef.update(finalFlagUpdates));
        }
        return Promise.all(tasks);
    }).then(() => {
        tampilkanToast("Database tersimpan & tersinkronisasi!");
        closeEditorModal();
    }).catch(() => tampilkanToast("Gagal menyimpan database."))
    .finally(() => { if (btnSave) btnSave.disabled = false; });
};

// ================= EKSEKUSI AWAL (REST INSTAN + REALTIME SDK OTOMATIS) =================
bootstrapFastInitialLoad();
initFirebaseRealtimeSync();
document.addEventListener('DOMContentLoaded', initFirebaseRealtimeSync);
window.addEventListener('load', initFirebaseRealtimeSync);

// Cadangan ringan jika SDK online (defer) selesai tepat setelah DOMContentLoaded di WebView APK
;(function waitForDeferredFirebaseSdk() {
    if (isFirebaseRealtimeStarted) return;
    let tries = 0;
    const timer = setInterval(() => {
        tries++;
        initFirebaseRealtimeSync();
        if (isFirebaseRealtimeStarted || tries >= 120) clearInterval(timer);
    }, 100);
})();
