// ==========================================
// KONFIGURASI FIREBASE CATATANKU
// ==========================================
const firebaseConfig = {
    apiKey: "AIzaSyD8oux4DDAE8xB5EaQpnlhosUkK3HVlWL0",
    authDomain: "catatanku-app-ce60b.firebaseapp.com",
    databaseURL: "https://catatanku-app-ce60b-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "catatanku-app-ce60b",
    storageBucket: "catatanku-app-ce60b.firebasestorage.app",
    messagingSenderId: "291744292263",
    appId: "1:291744292263:web:ab8d32ba52bc19cbffea82"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const db = firebase.database();

const PROFILES_PATH = 'profiles';
const NOTES_ROOT_PATH = 'notes_by_profile';
const DEFAULT_PROFILE_KEY = 'umum';
const DEFAULT_PROFILE_NAME = 'Umum';
const VIEW_ALL_PROFILE_KEY = '__lihat_semua__';
const VIEW_ALL_PROFILE_NAME = 'Lihat Semua';
const DEFAULT_PROFILE_BG = '#e8e8e8';
const DEFAULT_FONT_SIZE = 16;
const MIN_FONT_SIZE = 12;
const MAX_FONT_SIZE = 28;

const DEVICE_PROFILE_STORAGE_KEY = 'catatanku_selected_profile';
const DEVICE_ADMIN_STORAGE_KEY = 'catatanku_admin_logged_in';
const DEVICE_FONT_SIZE_STORAGE_KEY = 'catatanku_font_size';
const ADMIN_PIN = '1234'; // Ganti sesuai kebutuhan

// DOM & State
const viewList = document.getElementById('viewList');
const viewForm = document.getElementById('viewForm');
const viewDetail = document.getElementById('viewDetail');

let currentProfileKey = localStorage.getItem(DEVICE_PROFILE_STORAGE_KEY) || DEFAULT_PROFILE_KEY;
let profilesMap = {}; // { [key]: { name, bgColor } }
let allNotesRootCache = {};
let isAdminAuthenticated = localStorage.getItem(DEVICE_ADMIN_STORAGE_KEY) === 'true';
let currentNotesRef = null;
let currentFontSize = parseInt(localStorage.getItem(DEVICE_FONT_SIZE_STORAGE_KEY), 10) || DEFAULT_FONT_SIZE;

let selectedNoteKey = null;
let selectedNoteProfileKey = null;
let currentNoteData = null;
let isEditingNote = false;
let currentNoteRawContent = "";
let currentColor = 'white';
let currentLocked = false;

// State Hapus Detail & PIN Catatan Terkunci
let deletePending = false;
let deleteTimer = null;
let pendingLockedDeleteAction = null;

// State Hapus Cepat (FAB)
let allNotesData = []; 
let quickDeletePending = false;
let quickDeleteTimer = null;
let quickDeleteTarget = null;

// State Undo / Redo per profil (Database)
const profileHistory = {};
let isApplyingHistory = false;

// State Undo / Redo di dalam Editor Teks (#viewForm)
let editorHistory = [];
let editorHistoryIndex = -1;
let isEditorBursting = false;
let editorBurstTimer = null;
let isApplyingEditorHistory = false;

// State Double Click / Double Tap Edit
let lastDetailTapTime = 0;
let lastDetailTapX = 0;
let lastDetailTapY = 0;
let lastTouchEditTrigger = 0;

const colorStyles = {
    'white': { bg: '#ffffff', border: 'transparent', square: '#ffffff' },
    'red': { bg: '#ffe6e6', border: '#ff3b30', square: '#ff3b30' },
    'orange': { bg: '#fff0e6', border: '#ff9500', square: '#ff9500' },
    'yellow': { bg: '#fffbe6', border: '#ffcc00', square: '#ffcc00' },
    'green': { bg: '#e6f9e6', border: '#4cd964', square: '#4cd964' },
    'blue': { bg: '#e6f0ff', border: '#2196f3', square: '#2196f3' },
    'purple': { bg: '#f0e6ff', border: '#af52de', square: '#af52de' }
};

function getNotesPath(profileKey = currentProfileKey) {
    return `${NOTES_ROOT_PATH}/${profileKey}`;
}

function sanitizeProfileKey(name) {
    const cleaned = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
    return cleaned || `profil_${Date.now()}`;
}

function normalizePinValue(val) {
    return String(val ?? '').trim();
}

function getHistoryBucket(profileKey = currentProfileKey) {
    if (!profileHistory[profileKey]) {
        profileHistory[profileKey] = { undoStack: [], redoStack: [] };
    }
    return profileHistory[profileKey];
}

function updateUndoRedoButtons() {
    const bucket = getHistoryBucket(currentProfileKey);
    const disableUndo = bucket.undoStack.length === 0;
    const disableRedo = bucket.redoStack.length === 0;

    const undoBtn = document.getElementById('btn-undo');
    const redoBtn = document.getElementById('btn-redo');
    const detailUndoBtn = document.getElementById('btn-detail-undo');
    const detailRedoBtn = document.getElementById('btn-detail-redo');

    if (undoBtn) undoBtn.disabled = disableUndo;
    if (redoBtn) redoBtn.disabled = disableRedo;
    if (detailUndoBtn) detailUndoBtn.disabled = disableUndo;
    if (detailRedoBtn) detailRedoBtn.disabled = disableRedo;
}

function recordUndoAction(action, targetProfileKey = currentProfileKey) {
    if (isApplyingHistory) return;
    const bucket = getHistoryBucket(targetProfileKey);
    bucket.undoStack.push(action);
    bucket.redoStack = [];
    if (targetProfileKey === currentProfileKey) {
        updateUndoRedoButtons();
    }
}

function getActiveProfileBgColor(profileKey = currentProfileKey) {
    if (profileKey === VIEW_ALL_PROFILE_KEY) {
        return profilesMap[VIEW_ALL_PROFILE_KEY]?.bgColor || DEFAULT_PROFILE_BG;
    }
    return profilesMap[profileKey]?.bgColor || DEFAULT_PROFILE_BG;
}

function applyProfileBackground() {
    const bg = getActiveProfileBgColor(currentProfileKey);
    const grid = document.getElementById('notes-grid');
    const swatch = document.getElementById('profile-bg-swatch');
    if (grid) grid.style.backgroundColor = bg;
    if (swatch) swatch.style.backgroundColor = bg;
}

// ==========================================
// TERAPKAN WARNA CATATAN KE BACKGROUND TEKS
// ==========================================
function applyFormColorTheme(colorKey) {
    const theme = colorStyles[colorKey || 'white'] || colorStyles['white'];
    const square = document.getElementById('color-square');
    const contentEl = document.getElementById('note-content');
    const subheaderEl = document.getElementById('form-subheader');

    if (square) square.style.backgroundColor = theme.square;
    if (contentEl) contentEl.style.backgroundColor = theme.bg;
    if (subheaderEl) subheaderEl.style.backgroundColor = theme.bg;
}

function applyDetailColorTheme(colorKey) {
    const theme = colorStyles[colorKey || 'white'] || colorStyles['white'];
    const square = document.getElementById('view-color-square');
    const contentEl = document.getElementById('view-content');
    const subheaderEl = document.getElementById('detail-subheader');

    if (square) square.style.backgroundColor = theme.square;
    if (contentEl) contentEl.style.backgroundColor = theme.bg;
    if (subheaderEl) subheaderEl.style.backgroundColor = theme.bg;
}

// ==========================================
// UNDO & REDO KHUSUS EDITOR TEKS (#viewForm)
// ==========================================
function updateEditorUndoRedoButtons() {
    const undoBtn = document.getElementById('btn-editor-undo');
    const redoBtn = document.getElementById('btn-editor-redo');
    if (undoBtn) undoBtn.disabled = editorHistoryIndex <= 0;
    if (redoBtn) redoBtn.disabled = editorHistoryIndex >= editorHistory.length - 1;
}

function resetEditorHistory(initialTitle, initialContent) {
    if (editorBurstTimer) clearTimeout(editorBurstTimer);
    isEditorBursting = false;
    editorHistory = [{ title: initialTitle || '', content: initialContent || '' }];
    editorHistoryIndex = 0;
    updateEditorUndoRedoButtons();
}

function pushEditorSnapshot(forceNewStep = false) {
    if (isApplyingEditorHistory) return;
    const titleEl = document.getElementById('note-title');
    const contentEl = document.getElementById('note-content');
    if (!titleEl || !contentEl) return;

    const currentSnap = { title: titleEl.value, content: contentEl.value };
    const activeSnap = editorHistory[editorHistoryIndex];

    if (activeSnap && activeSnap.title === currentSnap.title && activeSnap.content === currentSnap.content) {
        return;
    }

    // Potong cabang redo jika ada ketikan baru
    if (editorHistoryIndex < editorHistory.length - 1) {
        editorHistory = editorHistory.slice(0, editorHistoryIndex + 1);
    }

    const lenDiff = activeSnap
        ? Math.abs(currentSnap.content.length - activeSnap.content.length)
        : 0;
    const isNewlineJump = activeSnap && currentSnap.content.endsWith('\n') && !activeSnap.content.endsWith('\n');

    if (forceNewStep || !isEditorBursting || lenDiff > 6 || isNewlineJump) {
        editorHistory.push(currentSnap);
        editorHistoryIndex = editorHistory.length - 1;
        if (editorHistory.length > 100) {
            editorHistory.shift();
            editorHistoryIndex--;
        }
        isEditorBursting = !forceNewStep;
    } else {
        editorHistory[editorHistoryIndex] = currentSnap;
    }

    if (editorBurstTimer) clearTimeout(editorBurstTimer);
    editorBurstTimer = setTimeout(() => {
        isEditorBursting = false;
    }, 500);

    updateEditorUndoRedoButtons();
}

function performEditorUndo() {
    if (editorHistoryIndex <= 0) return;
    if (editorBurstTimer) clearTimeout(editorBurstTimer);
    isEditorBursting = false;
    isApplyingEditorHistory = true;

    editorHistoryIndex--;
    const snap = editorHistory[editorHistoryIndex];
    document.getElementById('note-title').value = snap.title;
    document.getElementById('note-content').value = snap.content;

    isApplyingEditorHistory = false;
    updateEditorUndoRedoButtons();
}

function performEditorRedo() {
    if (editorHistoryIndex >= editorHistory.length - 1) return;
    if (editorBurstTimer) clearTimeout(editorBurstTimer);
    isEditorBursting = false;
    isApplyingEditorHistory = true;

    editorHistoryIndex++;
    const snap = editorHistory[editorHistoryIndex];
    document.getElementById('note-title').value = snap.title;
    document.getElementById('note-content').value = snap.content;

    isApplyingEditorHistory = false;
    updateEditorUndoRedoButtons();
}

function initEditorUndoListeners() {
    const titleEl = document.getElementById('note-title');
    const contentEl = document.getElementById('note-content');
    if (titleEl) titleEl.addEventListener('input', () => pushEditorSnapshot(false));
    if (contentEl) contentEl.addEventListener('input', () => pushEditorSnapshot(false));
}

// ==========================================
// DOUBLE CLICK / DOUBLE TAP UNTUK EDIT CEPAT
// ==========================================
function triggerDoubleTapEdit() {
    if (viewDetail.classList.contains('hidden') || !currentNoteData) return;

    const viewContentEl = document.getElementById('view-content');
    const savedScrollTop = viewContentEl ? viewContentEl.scrollTop : 0;

    if (window.getSelection) {
        try { window.getSelection().removeAllRanges(); } catch (e) {}
    }

    editFromDetail();

    const noteContentEl = document.getElementById('note-content');
    if (noteContentEl) {
        noteContentEl.scrollTop = savedScrollTop;
        try {
            noteContentEl.focus({ preventScroll: true });
        } catch (e) {
            noteContentEl.focus();
        }
        noteContentEl.scrollTop = savedScrollTop;
    }
}

function attachDoubleTapEditListener(el) {
    if (!el) return;

    let touchStartX = 0;
    let touchStartY = 0;
    let touchMoved = false;

    el.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchMoved = false;
    }, { passive: true });

    el.addEventListener('touchmove', (e) => {
        if (e.touches.length !== 1) return;
        const dx = Math.abs(e.touches[0].clientX - touchStartX);
        const dy = Math.abs(e.touches[0].clientY - touchStartY);
        if (dx > 12 || dy > 12) {
            touchMoved = true;
        }
    }, { passive: true });

    el.addEventListener('touchend', (e) => {
        if (touchMoved || e.changedTouches.length !== 1) {
            lastDetailTapTime = 0;
            return;
        }

        const now = Date.now();
        const tapX = e.changedTouches[0].clientX;
        const tapY = e.changedTouches[0].clientY;
        const delta = now - lastDetailTapTime;
        const dist = Math.hypot(tapX - lastDetailTapX, tapY - lastDetailTapY);

        if (delta > 0 && delta <= 300 && dist <= 45) {
            e.preventDefault();
            lastDetailTapTime = 0;
            lastTouchEditTrigger = now;
            triggerDoubleTapEdit();
        } else {
            lastDetailTapTime = now;
            lastDetailTapX = tapX;
            lastDetailTapY = tapY;
        }
    }, { passive: false });

    el.addEventListener('dblclick', (e) => {
        if (Date.now() - lastTouchEditTrigger < 500) return;
        e.preventDefault();
        triggerDoubleTapEdit();
    });
}

function initDetailDoubleClickEdit() {
    attachDoubleTapEditListener(document.getElementById('view-content'));
    attachDoubleTapEditListener(document.getElementById('view-title'));
}

// ==========================================
// PENGATURAN UKURAN FONT (MENU 3 GARIS)
// ==========================================
function applyFontSizeUI() {
    currentFontSize = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, currentFontSize));
    document.documentElement.style.setProperty('--note-font-size', `${currentFontSize}px`);
    const badge = document.getElementById('fontSizeDisplay');
    if (badge) badge.innerText = `${currentFontSize}px`;
    localStorage.setItem(DEVICE_FONT_SIZE_STORAGE_KEY, String(currentFontSize));
}

function toggleTopMenuPopover(event) {
    if (event) event.stopPropagation();
    const pop = document.getElementById('topMenuPopover');
    if (!pop) return;
    pop.classList.toggle('hidden');
}

function closeTopMenuPopover() {
    const pop = document.getElementById('topMenuPopover');
    if (pop && !pop.classList.contains('hidden')) {
        pop.classList.add('hidden');
    }
}

function changeFontSize(delta) {
    currentFontSize += delta;
    applyFontSizeUI();
}

function resetFontSize() {
    currentFontSize = DEFAULT_FONT_SIZE;
    applyFontSizeUI();
    showToast("Ukuran font dikembalikan ke 16px");
}

// ==========================================
// INISIALISASI PROFIL & RENDER LIST
// ==========================================
function initNotesSync() {
    applyFontSizeUI();
    syncAdminButtonVisual();
    initEditorUndoListeners();
    initDetailDoubleClickEdit();
    ensureDefaultProfileAndLoadProfiles();
    subscribeToNotesForCurrentProfile();
    updateUndoRedoButtons();
}

function syncAdminButtonVisual() {
    const adminBtn = document.getElementById('btn-admin-modal');
    if (!adminBtn) return;
    if (isAdminAuthenticated) adminBtn.classList.add('admin-active');
    else adminBtn.classList.remove('admin-active');
}

function ensureDefaultProfileAndLoadProfiles() {
    const defaultRef = db.ref(`${PROFILES_PATH}/${DEFAULT_PROFILE_KEY}`);
    defaultRef.once('value', snap => {
        if (!snap.exists()) {
            defaultRef.set({
                name: DEFAULT_PROFILE_NAME,
                bgColor: DEFAULT_PROFILE_BG,
                createdAt: Date.now()
            });
        }
    });

    db.ref(PROFILES_PATH).on('value', snapshot => {
        profilesMap = {};
        snapshot.forEach(child => {
            if (child.key === VIEW_ALL_PROFILE_KEY) return;
            const val = child.val() || {};
            profilesMap[child.key] = {
                name: val.name || child.key,
                bgColor: val.bgColor || DEFAULT_PROFILE_BG
            };
        });

        if (!profilesMap[DEFAULT_PROFILE_KEY]) {
            profilesMap[DEFAULT_PROFILE_KEY] = {
                name: DEFAULT_PROFILE_NAME,
                bgColor: DEFAULT_PROFILE_BG
            };
        }

        if (currentProfileKey === VIEW_ALL_PROFILE_KEY && !isAdminAuthenticated) {
            const fallback = localStorage.getItem(DEVICE_PROFILE_STORAGE_KEY);
            currentProfileKey = (fallback && fallback !== VIEW_ALL_PROFILE_KEY && profilesMap[fallback])
                ? fallback
                : DEFAULT_PROFILE_KEY;
            subscribeToNotesForCurrentProfile();
        } else {
            const savedDeviceProfile = localStorage.getItem(DEVICE_PROFILE_STORAGE_KEY);
            if (savedDeviceProfile === VIEW_ALL_PROFILE_KEY && isAdminAuthenticated) {
                currentProfileKey = VIEW_ALL_PROFILE_KEY;
            } else if (savedDeviceProfile && profilesMap[savedDeviceProfile]) {
                currentProfileKey = savedDeviceProfile;
            } else if (!profilesMap[currentProfileKey] && currentProfileKey !== VIEW_ALL_PROFILE_KEY) {
                currentProfileKey = DEFAULT_PROFILE_KEY;
                localStorage.setItem(DEVICE_PROFILE_STORAGE_KEY, currentProfileKey);
            }
        }

        renderProfileDropdown();
        populateRenameProfileDropdown();
        populateDeleteProfileDropdown();
        applyProfileBackground();
        updateUndoRedoButtons();
    });
}

function renderProfileDropdown() {
    const select = document.getElementById('profile-select');
    if (!select) return;

    select.innerHTML = '';

    if (isAdminAuthenticated) {
        const viewAllOpt = document.createElement('option');
        viewAllOpt.value = VIEW_ALL_PROFILE_KEY;
        viewAllOpt.textContent = VIEW_ALL_PROFILE_NAME;
        if (currentProfileKey === VIEW_ALL_PROFILE_KEY) {
            viewAllOpt.selected = true;
        }
        select.appendChild(viewAllOpt);
    }

    Object.keys(profilesMap).forEach(key => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = profilesMap[key].name;
        if (key === currentProfileKey) {
            opt.selected = true;
        }
        select.appendChild(opt);
    });
}

function populateRenameProfileDropdown() {
    const renSelect = document.getElementById('rename-profile-select');
    if (!renSelect) return;

    const prevVal = renSelect.value;
    renSelect.innerHTML = '';

    const keys = Object.keys(profilesMap);
    keys.forEach(k => {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = profilesMap[k].name;
        renSelect.appendChild(opt);
    });

    if (prevVal && profilesMap[prevVal]) {
        renSelect.value = prevVal;
    } else if (currentProfileKey !== VIEW_ALL_PROFILE_KEY && profilesMap[currentProfileKey]) {
        renSelect.value = currentProfileKey;
    }

    syncRenameInputWithSelected();
}

function syncRenameInputWithSelected() {
    const renSelect = document.getElementById('rename-profile-select');
    const renInput = document.getElementById('rename-profile-name');
    if (!renSelect || !renInput) return;

    const chosenKey = renSelect.value;
    renInput.value = profilesMap[chosenKey]?.name || '';
}

function populateDeleteProfileDropdown() {
    const delSelect = document.getElementById('delete-profile-select');
    if (!delSelect) return;

    delSelect.innerHTML = '';
    const keys = Object.keys(profilesMap).filter(k => k !== DEFAULT_PROFILE_KEY);

    if (keys.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Tidak ada profil tambahan untuk dihapus';
        delSelect.appendChild(opt);
        delSelect.disabled = true;
        return;
    }

    delSelect.disabled = false;
    keys.forEach(k => {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = profilesMap[k].name;
        delSelect.appendChild(opt);
    });
}

function handleProfileChange(newKey) {
    if (!newKey) return;
    if (newKey === VIEW_ALL_PROFILE_KEY && !isAdminAuthenticated) {
        showToast("Profil Lihat Semua hanya untuk Admin!", "error");
        renderProfileDropdown();
        return;
    }

    currentProfileKey = newKey;
    localStorage.setItem(DEVICE_PROFILE_STORAGE_KEY, currentProfileKey);
    resetQuickButton();
    resetDeleteButton();
    applyProfileBackground();
    subscribeToNotesForCurrentProfile();
    updateUndoRedoButtons();

    const label = newKey === VIEW_ALL_PROFILE_KEY
        ? VIEW_ALL_PROFILE_NAME
        : (profilesMap[newKey]?.name || newKey);
    showToast(`Profil: ${label}`);
}

function sortNotesLockedFirst(list) {
    return list.sort((a, b) => {
        const lockA = a.isLocked ? 1 : 0;
        const lockB = b.isLocked ? 1 : 0;
        if (lockA !== lockB) return lockB - lockA;
        return (b.timestamp || 0) - (a.timestamp || 0);
    });
}

function subscribeToNotesForCurrentProfile() {
    if (currentNotesRef) {
        currentNotesRef.off();
        currentNotesRef = null;
    }

    const grid = document.getElementById('notes-grid');
    grid.innerHTML = '<div style="text-align:center; color:#9e9e9e; padding: 20px;">Memuat catatan...</div>';
    applyProfileBackground();

    if (currentProfileKey === VIEW_ALL_PROFILE_KEY) {
        currentNotesRef = db.ref(NOTES_ROOT_PATH);
        currentNotesRef.on('value', snapshot => {
            if (currentProfileKey !== VIEW_ALL_PROFILE_KEY) return;
            allNotesRootCache = snapshot.val() || {};
            let combined = [];

            Object.keys(allNotesRootCache).forEach(pKey => {
                const profileNotes = allNotesRootCache[pKey] || {};
                Object.keys(profileNotes).forEach(nKey => {
                    combined.push({
                        key: nKey,
                        _profileKey: pKey,
                        ...profileNotes[nKey]
                    });
                });
            });

            sortNotesLockedFirst(combined);
            renderNotesList(combined, true);
        });
    } else {
        const targetKey = currentProfileKey;
        currentNotesRef = db.ref(getNotesPath(targetKey)).orderByChild('timestamp');
        currentNotesRef.on('value', snapshot => {
            if (currentProfileKey !== targetKey) return;
            let items = [];
            snapshot.forEach(child => {
                items.push({
                    key: child.key,
                    _profileKey: targetKey,
                    ...child.val()
                });
            });
            sortNotesLockedFirst(items);
            renderNotesList(items, false);
        });
    }
}

function renderNotesList(notesArray, showProfileBadge) {
    const grid = document.getElementById('notes-grid');
    grid.innerHTML = '';
    document.getElementById('notesCount').innerText = `(${notesArray.length})`;
    allNotesData = notesArray;

    if (allNotesData.length === 0) {
        grid.innerHTML = '<div style="text-align:center; color:#9e9e9e; padding: 20px;">Belum ada catatan.</div>';
        return;
    }

    allNotesData.forEach(d => {
        const card = document.createElement('div');
        card.className = `note-card ${d.isLocked ? 'locked-card' : ''}`;

        let cTheme = colorStyles[d.color || 'white'];
        card.style.backgroundColor = cTheme.bg;
        card.style.borderLeft = `5px solid ${cTheme.border}`;

        card.onclick = () => openDetail(d.key, d, d._profileKey || currentProfileKey);

        let displayTitle = d.title && d.title.trim() !== ""
            ? escapeHTML(d.title)
            : (d.content ? escapeHTML(d.content.substring(0, 30).replace(/\n/g, ' ')) + "..." : 'Tanpa Judul');

        const lockIconHtml = d.isLocked
            ? '<i class="fas fa-lock lock-badge" title="Terkunci"></i>'
            : '';

        const profileName = profilesMap[d._profileKey]?.name || d._profileKey || '';
        const profileSub = showProfileBadge
            ? `<div class="note-profile-tag">Profil: ${escapeHTML(profileName)}</div>`
            : '';

        card.innerHTML = `<div class="note-info"><div class="note-title-row">${lockIconHtml}<div class="note-title">${displayTitle}</div></div>${profileSub}</div><div class="note-date">${formatDate(d.timestamp)}</div>`;
        grid.appendChild(card);
    });
}

// ==========================================
// WARNA BACKGROUND PROFIL
// ==========================================
function openProfileBgModal() {
    document.getElementById('profileBgModal').classList.remove('hidden');
}

function closeProfileBgModal() {
    document.getElementById('profileBgModal').classList.add('hidden');
}

function selectProfileBg(hexColor) {
    if (!profilesMap[currentProfileKey]) {
        profilesMap[currentProfileKey] = {
            name: currentProfileKey === VIEW_ALL_PROFILE_KEY ? VIEW_ALL_PROFILE_NAME : currentProfileKey,
            bgColor: hexColor
        };
    } else {
        profilesMap[currentProfileKey].bgColor = hexColor;
    }

    applyProfileBackground();

    if (currentProfileKey !== VIEW_ALL_PROFILE_KEY) {
        db.ref(`${PROFILES_PATH}/${currentProfileKey}`).update({ bgColor: hexColor });
    }

    closeProfileBgModal();
    showToast("Warna background profil diperbarui!");
}

// ==========================================
// ADMIN LOGIN, BUAT PROFIL, UBAH NAMA & HAPUS PROFIL
// ==========================================
function openAdminModal() {
    populateRenameProfileDropdown();
    populateDeleteProfileDropdown();
    document.getElementById('adminModal').classList.remove('hidden');
    refreshAdminModalSections();
}

function closeAdminModal() {
    document.getElementById('adminModal').classList.add('hidden');
    document.getElementById('admin-pin-input').value = '';
    document.getElementById('new-profile-name').value = '';
    document.getElementById('delete-profile-pin').value = '';
}

function refreshAdminModalSections() {
    const loginSec = document.getElementById('adminLoginSection');
    const createSec = document.getElementById('createProfileSection');
    syncAdminButtonVisual();

    if (isAdminAuthenticated) {
        loginSec.classList.add('hidden');
        createSec.classList.remove('hidden');
        populateRenameProfileDropdown();
        populateDeleteProfileDropdown();
        setTimeout(() => document.getElementById('new-profile-name').focus(), 50);
    } else {
        loginSec.classList.remove('hidden');
        createSec.classList.add('hidden');
        setTimeout(() => document.getElementById('admin-pin-input').focus(), 50);
    }
}

function verifyAdminLogin() {
    const pin = normalizePinValue(document.getElementById('admin-pin-input').value);
    if (pin === ADMIN_PIN) {
        isAdminAuthenticated = true;
        localStorage.setItem(DEVICE_ADMIN_STORAGE_KEY, 'true');
        document.getElementById('admin-pin-input').value = '';
        renderProfileDropdown();
        populateRenameProfileDropdown();
        populateDeleteProfileDropdown();
        refreshAdminModalSections();
        showToast("Login admin aktif di perangkat ini!");
    } else {
        showToast("PIN admin salah!", "error");
    }
}

function logoutAdmin() {
    isAdminAuthenticated = false;
    localStorage.setItem(DEVICE_ADMIN_STORAGE_KEY, 'false');
    const wasViewingAll = currentProfileKey === VIEW_ALL_PROFILE_KEY;
    if (wasViewingAll) {
        const saved = localStorage.getItem(DEVICE_PROFILE_STORAGE_KEY);
        currentProfileKey = (saved && saved !== VIEW_ALL_PROFILE_KEY && profilesMap[saved])
            ? saved
            : DEFAULT_PROFILE_KEY;
        localStorage.setItem(DEVICE_PROFILE_STORAGE_KEY, currentProfileKey);
    }
    renderProfileDropdown();
    refreshAdminModalSections();
    applyProfileBackground();
    if (wasViewingAll) {
        subscribeToNotesForCurrentProfile();
    }
    updateUndoRedoButtons();
    showToast("Keluar dari mode admin");
}

function createNewProfile() {
    if (!isAdminAuthenticated) {
        return showToast("Silakan login admin terlebih dahulu!", "error");
    }

    const input = document.getElementById('new-profile-name');
    const rawName = input.value.trim();
    if (!rawName) {
        return showToast("Nama profil tidak boleh kosong!", "error");
    }

    const profileKey = sanitizeProfileKey(rawName);
    if (profileKey === VIEW_ALL_PROFILE_KEY || profilesMap[profileKey]) {
        return showToast("Profil dengan nama/ID tersebut sudah ada!", "error");
    }

    db.ref(`${PROFILES_PATH}/${profileKey}`).set({
        name: rawName,
        bgColor: DEFAULT_PROFILE_BG,
        createdAt: Date.now()
    }).then(() => {
        currentProfileKey = profileKey;
        localStorage.setItem(DEVICE_PROFILE_STORAGE_KEY, currentProfileKey);
        applyProfileBackground();
        subscribeToNotesForCurrentProfile();
        updateUndoRedoButtons();
        closeAdminModal();
        showToast(`Profil "${rawName}" dibuat!`);
    }).catch(() => {
        showToast("Gagal membuat profil di Firebase.", "error");
    });
}

function renameSelectedProfile() {
    if (!isAdminAuthenticated) {
        return showToast("Silakan login admin terlebih dahulu!", "error");
    }

    const renSelect = document.getElementById('rename-profile-select');
    const renInput = document.getElementById('rename-profile-name');
    const targetKey = renSelect ? renSelect.value : '';
    const newName = renInput ? renInput.value.trim() : '';

    if (!targetKey || !profilesMap[targetKey]) {
        return showToast("Pilih profil yang ingin diubah namanya.", "error");
    }
    if (!newName) {
        return showToast("Nama profil baru tidak boleh kosong!", "error");
    }

    db.ref(`${PROFILES_PATH}/${targetKey}`).update({ name: newName }).then(() => {
        profilesMap[targetKey].name = newName;
        renderProfileDropdown();
        populateRenameProfileDropdown();
        populateDeleteProfileDropdown();
        if (currentProfileKey === VIEW_ALL_PROFILE_KEY) {
            renderNotesList(allNotesData, true);
        }
        showToast(`Nama profil diubah menjadi "${newName}"!`);
    }).catch(() => {
        showToast("Gagal mengubah nama profil.", "error");
    });
}

function deleteSelectedProfile() {
    if (!isAdminAuthenticated) {
        return showToast("Silakan login admin terlebih dahulu!", "error");
    }

    const pinInput = document.getElementById('delete-profile-pin');
    const enteredPin = normalizePinValue(pinInput ? pinInput.value : '');
    if (enteredPin !== ADMIN_PIN) {
        return showToast("PIN admin salah! Penghapusan profil dibatalkan.", "error");
    }

    const delSelect = document.getElementById('delete-profile-select');
    const targetKey = delSelect ? delSelect.value : '';
    if (!targetKey || targetKey === DEFAULT_PROFILE_KEY || !profilesMap[targetKey]) {
        return showToast("Pilih profil yang valid untuk dihapus.", "error");
    }

    const deletedName = profilesMap[targetKey].name || targetKey;

    Promise.all([
        db.ref(`${PROFILES_PATH}/${targetKey}`).remove(),
        db.ref(getNotesPath(targetKey)).remove()
    ]).then(() => {
        if (currentProfileKey === targetKey) {
            currentProfileKey = DEFAULT_PROFILE_KEY;
            localStorage.setItem(DEVICE_PROFILE_STORAGE_KEY, currentProfileKey);
            applyProfileBackground();
            subscribeToNotesForCurrentProfile();
        }
        delete profileHistory[targetKey];
        updateUndoRedoButtons();
        if (pinInput) pinInput.value = '';
        showToast(`Profil "${deletedName}" dihapus!`);
    }).catch(() => {
        showToast("Gagal menghapus profil.", "error");
    });
}

// ==========================================
// KUNCI TEXT & VERIFIKASI PIN HAPUS
// ==========================================
function syncLockIcon(iconId, btnId, locked) {
    const iconEl = document.getElementById(iconId);
    const btnEl = document.getElementById(btnId);
    if (iconEl) {
        iconEl.classList.remove('fa-lock', 'fa-lock-open');
        iconEl.classList.add(locked ? 'fa-lock' : 'fa-lock-open');
    }
    if (btnEl) {
        if (locked) btnEl.classList.add('lock-active');
        else btnEl.classList.remove('lock-active');
    }
}

function toggleFormLock() {
    currentLocked = !currentLocked;
    syncLockIcon('icon-lock-form', 'btn-toggle-lock-form', currentLocked);
    showToast(currentLocked ? "Catatan dikunci (akan di urutan teratas)" : "Kunci catatan dibuka");
}

function toggleDetailLock() {
    if (!selectedNoteKey) return;
    const targetProfile = selectedNoteProfileKey || currentProfileKey;
    const prevLocked = Boolean(currentLocked);
    const nextLocked = !prevLocked;

    db.ref(`${getNotesPath(targetProfile)}/${selectedNoteKey}`).update({ isLocked: nextLocked }).then(() => {
        currentLocked = nextLocked;
        if (currentNoteData) currentNoteData.isLocked = nextLocked;
        syncLockIcon('icon-lock-detail', 'btn-toggle-lock-detail', currentLocked);
        recordUndoAction({
            type: 'lock',
            profileKey: targetProfile,
            noteKey: selectedNoteKey,
            beforeLocked: prevLocked,
            afterLocked: nextLocked
        }, currentProfileKey);
        showToast(nextLocked ? "Catatan dikunci & dipindah ke atas" : "Kunci catatan dibuka");
    });
}

function openPinVerifyModal(actionObj) {
    pendingLockedDeleteAction = actionObj;
    const input = document.getElementById('delete-note-pin-input');
    if (input) input.value = '';
    document.getElementById('pinVerifyModal').classList.remove('hidden');
    setTimeout(() => { if (input) input.focus(); }, 60);
}

function closePinVerifyModal() {
    document.getElementById('pinVerifyModal').classList.add('hidden');
    const input = document.getElementById('delete-note-pin-input');
    if (input) input.value = '';
    pendingLockedDeleteAction = null;
}

function confirmLockedNoteDelete() {
    const input = document.getElementById('delete-note-pin-input');
    const pin = normalizePinValue(input ? input.value : '');
    if (pin !== ADMIN_PIN) {
        return showToast("PIN salah! Catatan terkunci tidak dihapus.", "error");
    }

    const actionObj = pendingLockedDeleteAction;
    closePinVerifyModal();
    if (!actionObj || !actionObj.noteKey) return;

    executeNoteDeletion(actionObj.mode, actionObj.profileKey, actionObj.noteKey, actionObj.snapshot);
}

function executeNoteDeletion(mode, targetProfile, noteKey, snapshotCopy) {
    db.ref(`${getNotesPath(targetProfile)}/${noteKey}`).remove().then(() => {
        if (snapshotCopy) {
            recordUndoAction({
                type: 'delete',
                profileKey: targetProfile,
                noteKey: noteKey,
                deletedData: snapshotCopy
            }, currentProfileKey);
        }
        if (mode === 'detail') {
            viewDetail.classList.add('hidden');
            viewList.classList.remove('hidden');
            showToast("Catatan dihapus.");
        } else {
            showToast("Catatan dihapus!");
        }
    });
}

// ==========================================
// UNDO & REDO (EDIT NOTE, HAPUS NOTE, WARNA, KUNCI)
// ==========================================
function syncDetailViewAfterHistory(action, direction) {
    if (viewDetail.classList.contains('hidden')) return;
    if (action.noteKey !== selectedNoteKey || action.profileKey !== (selectedNoteProfileKey || currentProfileKey)) return;

    if (action.type === 'edit') {
        const snap = direction === 'undo' ? action.before : action.after;
        currentNoteData = { ...currentNoteData, ...snap };
        currentNoteRawContent = snap.content;
        currentColor = snap.color || 'white';
        currentLocked = Boolean(snap.isLocked);

        document.getElementById('view-title').value = snap.title || "";
        document.getElementById('view-content').textContent = snap.content || "";
        document.getElementById('view-date').innerText = formatDate(snap.timestamp);
        applyDetailColorTheme(currentColor);
        syncLockIcon('icon-lock-detail', 'btn-toggle-lock-detail', currentLocked);
    } else if (action.type === 'color') {
        const nextCol = direction === 'undo' ? action.beforeColor : action.afterColor;
        currentColor = nextCol || 'white';
        if (currentNoteData) currentNoteData.color = currentColor;
        applyDetailColorTheme(currentColor);
    } else if (action.type === 'lock') {
        const nextLock = direction === 'undo' ? action.beforeLocked : action.afterLocked;
        currentLocked = Boolean(nextLock);
        if (currentNoteData) currentNoteData.isLocked = currentLocked;
        syncLockIcon('icon-lock-detail', 'btn-toggle-lock-detail', currentLocked);
    } else if (action.type === 'delete' && direction === 'redo') {
        closeDetail();
    }
}

function performUndo() {
    const bucket = getHistoryBucket(currentProfileKey);
    if (bucket.undoStack.length === 0) return;

    const action = bucket.undoStack.pop();
    const targetPath = getNotesPath(action.profileKey);
    isApplyingHistory = true;

    let op;
    if (action.type === 'edit') {
        op = db.ref(`${targetPath}/${action.noteKey}`).update(action.before);
    } else if (action.type === 'delete') {
        op = db.ref(`${targetPath}/${action.noteKey}`).set(action.deletedData);
    } else if (action.type === 'color') {
        op = db.ref(`${targetPath}/${action.noteKey}`).update({ color: action.beforeColor });
    } else if (action.type === 'lock') {
        op = db.ref(`${targetPath}/${action.noteKey}`).update({ isLocked: action.beforeLocked });
    }

    Promise.resolve(op).then(() => {
        bucket.redoStack.push(action);
        isApplyingHistory = false;
        syncDetailViewAfterHistory(action, 'undo');
        updateUndoRedoButtons();
        showToast("Undo berhasil");
    }).catch(() => {
        isApplyingHistory = false;
        bucket.undoStack.push(action);
        updateUndoRedoButtons();
        showToast("Gagal melakukan Undo", "error");
    });
}

function performRedo() {
    const bucket = getHistoryBucket(currentProfileKey);
    if (bucket.redoStack.length === 0) return;

    const action = bucket.redoStack.pop();
    const targetPath = getNotesPath(action.profileKey);
    isApplyingHistory = true;

    let op;
    if (action.type === 'edit') {
        op = db.ref(`${targetPath}/${action.noteKey}`).update(action.after);
    } else if (action.type === 'delete') {
        op = db.ref(`${targetPath}/${action.noteKey}`).remove();
    } else if (action.type === 'color') {
        op = db.ref(`${targetPath}/${action.noteKey}`).update({ color: action.afterColor });
    } else if (action.type === 'lock') {
        op = db.ref(`${targetPath}/${action.noteKey}`).update({ isLocked: action.afterLocked });
    }

    Promise.resolve(op).then(() => {
        bucket.undoStack.push(action);
        isApplyingHistory = false;
        syncDetailViewAfterHistory(action, 'redo');
        updateUndoRedoButtons();
        showToast("Redo berhasil");
    }).catch(() => {
        isApplyingHistory = false;
        bucket.redoStack.push(action);
        updateUndoRedoButtons();
        showToast("Gagal melakukan Redo", "error");
    });
}

// ==========================================
// LOGIKA SALIN & HAPUS CEPAT DARI BAWAH (FAB)
// ==========================================
function handleQuickCopyDelete() {
    if (allNotesData.length === 0) {
        return showToast("Tidak ada catatan untuk disalin", "error");
    }
    
    const btn = document.getElementById('fab-quick-btn');
    const icon = btn.querySelector('i');

    if (!quickDeletePending) {
        const bottomNote = allNotesData[allNotesData.length - 1];
        quickDeleteTarget = {
            profileKey: bottomNote._profileKey || currentProfileKey,
            noteKey: bottomNote.key
        };

        const text = bottomNote.content;
        if (navigator.clipboard && window.isSecureContext) { 
            navigator.clipboard.writeText(text).then(() => showToast("Disalin! Ketuk lagi untuk HAPUS", "warning")); 
        } else { 
            const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "absolute"; ta.style.left = "-9999px"; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); showToast("Disalin! Ketuk lagi untuk HAPUS", "warning"); 
        }

        quickDeletePending = true;
        icon.classList.remove('fa-copy');
        icon.classList.add('fa-trash');
        btn.style.backgroundColor = '#f44336'; 

        quickDeleteTimer = setTimeout(() => {
            resetQuickButton();
        }, 2000);

    } else {
        clearTimeout(quickDeleteTimer);
        const target = quickDeleteTarget;
        const deletedObj = target
            ? allNotesData.find(n => n.key === target.noteKey && (n._profileKey || currentProfileKey) === target.profileKey)
            : null;
        const snapshotCopy = deletedObj ? {
            title: deletedObj.title,
            content: deletedObj.content,
            timestamp: deletedObj.timestamp,
            color: deletedObj.color || 'white',
            isLocked: Boolean(deletedObj.isLocked)
        } : null;

        resetQuickButton();
        
        if (target && target.noteKey) {
            if (deletedObj && deletedObj.isLocked) {
                openPinVerifyModal({
                    mode: 'quick',
                    profileKey: target.profileKey,
                    noteKey: target.noteKey,
                    snapshot: snapshotCopy
                });
                return;
            }
            executeNoteDeletion('quick', target.profileKey, target.noteKey, snapshotCopy);
        }
    }
}

function resetQuickButton() {
    quickDeletePending = false;
    quickDeleteTarget = null;
    if (quickDeleteTimer) clearTimeout(quickDeleteTimer);
    const btn = document.getElementById('fab-quick-btn');
    if (btn) {
        const icon = btn.querySelector('i');
        icon.classList.remove('fa-trash');
        icon.classList.add('fa-copy');
        btn.style.backgroundColor = '#2196f3';
    }
}

// ==========================================
// PENGATURAN WARNA (COLOR PICKER)
// ==========================================
function openColorModal() { document.getElementById('colorModal').classList.remove('hidden'); }
function closeColorModal() { document.getElementById('colorModal').classList.add('hidden'); }
function selectColor(c) {
    const prevColor = currentColor;
    currentColor = c;
    applyFormColorTheme(c);

    if (!document.getElementById('viewDetail').classList.contains('hidden') && selectedNoteKey) {
        const targetProfile = selectedNoteProfileKey || currentProfileKey;
        const beforeColor = (currentNoteData && currentNoteData.color) ? currentNoteData.color : prevColor;
        applyDetailColorTheme(c);

        db.ref(`${getNotesPath(targetProfile)}/${selectedNoteKey}`).update({ color: c }).then(() => {
            if (currentNoteData) currentNoteData.color = c;
            if (beforeColor !== c) {
                recordUndoAction({
                    type: 'color',
                    profileKey: targetProfile,
                    noteKey: selectedNoteKey,
                    beforeColor: beforeColor,
                    afterColor: c
                }, currentProfileKey);
            }
        });
    }
    closeColorModal();
}

window.onclick = function(event) {
    closeTopMenuPopover();
    if (event.target.id === 'colorModal') { closeColorModal(); }
    if (event.target.id === 'profileBgModal') { closeProfileBgModal(); }
    if (event.target.id === 'adminModal') { closeAdminModal(); }
    if (event.target.id === 'pinVerifyModal') { closePinVerifyModal(); }
};

// ==========================================
// NAVIGASI VIEW
// ==========================================
function openAddForm() {
    if (currentProfileKey === VIEW_ALL_PROFILE_KEY) {
        return showToast("Pilih profil spesifik untuk menambah catatan baru", "warning");
    }

    closeTopMenuPopover();
    isEditingNote = false; selectedNoteKey = null; selectedNoteProfileKey = currentProfileKey; currentNoteData = null;
    
    currentColor = 'white';
    currentLocked = false;
    applyFormColorTheme('white');
    syncLockIcon('icon-lock-form', 'btn-toggle-lock-form', false);
    
    document.getElementById('editor-date').innerText = formatDate(Date.now());
    document.getElementById('note-title').value = "";
    document.getElementById('note-content').value = "";
    resetEditorHistory("", "");
    
    viewList.classList.add('hidden'); viewForm.classList.remove('hidden');
}

function cancelForm() {
    viewForm.classList.add('hidden');
    if (isEditingNote) {
        applyDetailColorTheme(currentNoteData?.color || 'white');
        viewDetail.classList.remove('hidden');
    } else {
        viewList.classList.remove('hidden');
    }
}

function openDetail(key, data, noteProfileKey = currentProfileKey) {
    closeTopMenuPopover();
    selectedNoteKey = key;
    selectedNoteProfileKey = noteProfileKey;
    currentNoteData = { ...data };
    currentNoteRawContent = data.content;
    currentLocked = Boolean(data.isLocked);
    lastDetailTapTime = 0;
    
    document.getElementById('view-date').innerText = formatDate(data.timestamp);
    document.getElementById('view-title').value = data.title || "";
    
    let savedColor = data.color || 'white';
    currentColor = savedColor;
    applyDetailColorTheme(savedColor);
    syncLockIcon('icon-lock-detail', 'btn-toggle-lock-detail', currentLocked);
    
    const viewContentEl = document.getElementById('view-content');
    viewContentEl.textContent = data.content;
    viewContentEl.scrollTop = 0;
    
    resetDeleteButton();
    updateUndoRedoButtons();
    viewList.classList.add('hidden'); viewDetail.classList.remove('hidden');
}

function closeDetail() { viewDetail.classList.add('hidden'); viewList.classList.remove('hidden'); resetDeleteButton(); }

function editFromDetail() {
    isEditingNote = true;
    
    currentColor = currentNoteData.color || 'white';
    currentLocked = Boolean(currentNoteData.isLocked);
    applyFormColorTheme(currentColor);
    syncLockIcon('icon-lock-form', 'btn-toggle-lock-form', currentLocked);
    
    const editTitle = (currentNoteData.title === "Tanpa Judul") ? "" : (currentNoteData.title || "");
    document.getElementById('editor-date').innerText = formatDate(Date.now());
    document.getElementById('note-title').value = editTitle;
    document.getElementById('note-content').value = currentNoteRawContent;
    resetEditorHistory(editTitle, currentNoteRawContent);
    
    viewDetail.classList.add('hidden'); viewForm.classList.remove('hidden');
}

// ==========================================
// LOGIKA DATABASE (SIMPAN & HAPUS DETAIL)
// ==========================================
function saveNote() {
    let t = document.getElementById('note-title').value.trim(); 
    const c = document.getElementById('note-content').value.trim();
    if (!c || c === "") return showToast("⚠️ Konten tidak boleh kosong!", "error");

    const targetProfile = (isEditingNote && selectedNoteProfileKey) ? selectedNoteProfileKey : currentProfileKey;
    if (targetProfile === VIEW_ALL_PROFILE_KEY) {
        return showToast("Pilih profil spesifik untuk menyimpan catatan", "warning");
    }
    
    db.ref(getNotesPath(targetProfile)).once('value').then(snapshot => {
        let isDuplicate = false; let usedNumbers = new Set();
        snapshot.forEach(child => {
            let exTitle = child.val().title; let exContent = child.val().content;
            if (exTitle && /^\d+$/.test(exTitle.toString().trim())) { usedNumbers.add(parseInt(exTitle.toString().trim())); }
            if (exContent && exContent.trim() === c) { if (!isEditingNote || selectedNoteKey !== child.key) isDuplicate = true; }
        });
        
        if (isDuplicate) return showToast("⚠️ Gagal: Catatan yang sama persis sudah ada!", "error");
        
        if (!t) {
            let nextNum = 1; while (usedNumbers.has(nextNum)) nextNum++;
            executeSave(nextNum.toString(), c, targetProfile);
        } else { 
            executeSave(t, c, targetProfile); 
        }
    });
}

function executeSave(title, content, targetProfile) {
    const data = {
        title: title,
        content: content,
        timestamp: Date.now(),
        color: currentColor,
        isLocked: Boolean(currentLocked)
    };
    const isEdit = Boolean(isEditingNote && selectedNoteKey);
    const beforeSnapshot = isEdit && currentNoteData ? {
        title: currentNoteData.title,
        content: currentNoteData.content,
        timestamp: currentNoteData.timestamp,
        color: currentNoteData.color || 'white',
        isLocked: Boolean(currentNoteData.isLocked)
    } : null;

    const promise = isEdit
        ? db.ref(`${getNotesPath(targetProfile)}/${selectedNoteKey}`).update(data)
        : db.ref(getNotesPath(targetProfile)).push(data);

    promise.then(() => { 
        if (isEdit && beforeSnapshot) {
            recordUndoAction({
                type: 'edit',
                profileKey: targetProfile,
                noteKey: selectedNoteKey,
                before: beforeSnapshot,
                after: { ...data }
            }, currentProfileKey);
        }
        viewForm.classList.add('hidden'); viewList.classList.remove('hidden'); 
        isEditingNote = false; showToast("Catatan tersimpan!"); 
    });
}

function handleDeleteTap() {
    const btn = document.getElementById('btn-delete-detail');
    const icon = btn.querySelector('i');

    if (!deletePending) {
        deletePending = true;
        icon.classList.remove('fa-trash');
        icon.classList.add('fa-exclamation-triangle'); 
        btn.style.color = '#ff9500';
        showToast("Ketuk sekali lagi untuk HAPUS", "warning");

        deleteTimer = setTimeout(() => {
            resetDeleteButton();
        }, 2000);
    } else {
        clearTimeout(deleteTimer);
        const keyToDelete = selectedNoteKey;
        const targetProfile = selectedNoteProfileKey || currentProfileKey;
        const isLockedNote = Boolean(currentNoteData && currentNoteData.isLocked);
        const snapshotCopy = currentNoteData ? {
            title: currentNoteData.title,
            content: currentNoteData.content,
            timestamp: currentNoteData.timestamp,
            color: currentNoteData.color || 'white',
            isLocked: isLockedNote
        } : null;

        resetDeleteButton();

        if (isLockedNote) {
            openPinVerifyModal({
                mode: 'detail',
                profileKey: targetProfile,
                noteKey: keyToDelete,
                snapshot: snapshotCopy
            });
            return;
        }
        
        executeNoteDeletion('detail', targetProfile, keyToDelete, snapshotCopy);
    }
}

function resetDeleteButton() {
    deletePending = false;
    if (deleteTimer) clearTimeout(deleteTimer);
    const btn = document.getElementById('btn-delete-detail');
    if (btn) {
        const icon = btn.querySelector('i');
        icon.classList.remove('fa-exclamation-triangle');
        icon.classList.add('fa-trash');
        btn.style.color = '#f44336';
    }
}

// ==========================================
// UTILS & FITUR TAMBAHAN
// ==========================================
function formatDate(ts) {
    if (!ts) return "---"; const d = new Date(ts);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)} ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

function escapeHTML(str) { 
    return str ? str.replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m])) : ""; 
}

function showToast(pesan, type="success") {
    const t = document.getElementById("toast"); t.innerHTML = pesan;
    if (type === "warning") t.style.backgroundColor = "#ff9500";
    else t.style.backgroundColor = type === "error" ? "#f44336" : "#323232";
    t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 3000);
}

function copyNoteContent() {
    const text = currentNoteRawContent;
    if (navigator.clipboard && window.isSecureContext) { 
        navigator.clipboard.writeText(text).then(() => showToast("Berhasil disalin!")); 
    } else { 
        const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "absolute"; ta.style.left = "-9999px"; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); showToast("Berhasil disalin!"); 
    }
}

async function pasteFromClipboard() {
    try {
        const text = await navigator.clipboard.readText();
        const contentInput = document.getElementById('note-content');
        
        if (contentInput.value) {
            contentInput.value += '\n' + text;
        } else {
            contentInput.value = text;
        }
        pushEditorSnapshot(true);
        showToast("Teks berhasil ditempel!");
    } catch (err) {
        showToast("Gagal menempel! Izinkan akses clipboard.", "error");
    }
}

window.onload = initNotesSync;
