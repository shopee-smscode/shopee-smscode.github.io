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
const DEVICE_PROFILE_STORAGE_KEY = 'catatanku_selected_profile';
const ADMIN_PIN = '1234'; // Ganti sesuai kebutuhan

// DOM & State
const viewList = document.getElementById('viewList');
const viewForm = document.getElementById('viewForm');
const viewDetail = document.getElementById('viewDetail');

let currentProfileKey = localStorage.getItem(DEVICE_PROFILE_STORAGE_KEY) || DEFAULT_PROFILE_KEY;
let profilesMap = {}; // { [key]: { name, bgColor } }
let allNotesRootCache = {}; // { [profileKey]: { [noteKey]: noteData } }
let isAdminAuthenticated = false;
let currentNotesRef = null;

let selectedNoteKey = null;
let selectedNoteProfileKey = null;
let currentNoteData = null;
let isEditingNote = false;
let currentNoteRawContent = "";
let currentColor = 'white';

// State Hapus Detail
let deletePending = false;
let deleteTimer = null;

// State Hapus Cepat (FAB)
let allNotesData = []; 
let quickDeletePending = false;
let quickDeleteTimer = null;
let quickDeleteTarget = null; // { profileKey, noteKey }

// State Undo / Redo per profil
const profileHistory = {};
let isApplyingHistory = false;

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

function getHistoryBucket(profileKey = currentProfileKey) {
    if (!profileHistory[profileKey]) {
        profileHistory[profileKey] = { undoStack: [], redoStack: [] };
    }
    return profileHistory[profileKey];
}

function updateUndoRedoButtons() {
    const bucket = getHistoryBucket(currentProfileKey);
    const undoBtn = document.getElementById('btn-undo');
    const redoBtn = document.getElementById('btn-redo');
    if (undoBtn) undoBtn.disabled = bucket.undoStack.length === 0;
    if (redoBtn) redoBtn.disabled = bucket.redoStack.length === 0;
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
// INISIALISASI PROFIL & RENDER LIST
// ==========================================
function initNotesSync() {
    ensureDefaultProfileAndLoadProfiles();
    subscribeToNotesForCurrentProfile();
    updateUndoRedoButtons();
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

        // Jika bukan admin dan sedang memilih "Lihat Semua", kembalikan ke profil tersimpan / umum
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

            combined.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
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
            renderNotesList(items.reverse(), false);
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
        card.className = 'note-card';

        let cTheme = colorStyles[d.color || 'white'];
        card.style.backgroundColor = cTheme.bg;
        card.style.borderLeft = `5px solid ${cTheme.border}`;

        card.onclick = () => openDetail(d.key, d, d._profileKey || currentProfileKey);

        let displayTitle = d.title && d.title.trim() !== ""
            ? escapeHTML(d.title)
            : (d.content ? escapeHTML(d.content.substring(0, 30).replace(/\n/g, ' ')) + "..." : 'Tanpa Judul');

        const profileName = profilesMap[d._profileKey]?.name || d._profileKey || '';
        const profileSub = showProfileBadge
            ? `<div class="note-profile-tag">Profil: ${escapeHTML(profileName)}</div>`
            : '';

        card.innerHTML = `<div class="note-info"><div class="note-title">${displayTitle}</div>${profileSub}</div><div class="note-date">${formatDate(d.timestamp)}</div>`;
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
// ADMIN LOGIN & BUAT PROFIL BARU
// ==========================================
function openAdminModal() {
    document.getElementById('adminModal').classList.remove('hidden');
    refreshAdminModalSections();
}

function closeAdminModal() {
    document.getElementById('adminModal').classList.add('hidden');
    document.getElementById('admin-pin-input').value = '';
    document.getElementById('new-profile-name').value = '';
}

function refreshAdminModalSections() {
    const loginSec = document.getElementById('adminLoginSection');
    const createSec = document.getElementById('createProfileSection');
    const adminBtn = document.getElementById('btn-admin-modal');

    if (isAdminAuthenticated) {
        loginSec.classList.add('hidden');
        createSec.classList.remove('hidden');
        adminBtn.classList.add('admin-active');
        setTimeout(() => document.getElementById('new-profile-name').focus(), 50);
    } else {
        loginSec.classList.remove('hidden');
        createSec.classList.add('hidden');
        adminBtn.classList.remove('admin-active');
        setTimeout(() => document.getElementById('admin-pin-input').focus(), 50);
    }
}

function verifyAdminLogin() {
    const pin = document.getElementById('admin-pin-input').value;
    if (pin === ADMIN_PIN) {
        isAdminAuthenticated = true;
        document.getElementById('admin-pin-input').value = '';
        renderProfileDropdown();
        refreshAdminModalSections();
        showToast("Login admin berhasil!");
    } else {
        showToast("PIN admin salah!", "error");
    }
}

function logoutAdmin() {
    isAdminAuthenticated = false;
    const wasViewingAll = currentProfileKey === VIEW_ALL_PROFILE_KEY;
    if (wasViewingAll) {
        const saved = localStorage.getItem(DEVICE_PROFILE_STORAGE_KEY);
        currentProfileKey = (saved && saved !== VIEW_ALL_PROFILE_KEY && profilesMap[saved])
            ? saved
            : DEFAULT_PROFILE_KEY;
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

// ==========================================
// UNDO & REDO (EDIT NOTE, HAPUS NOTE, WARNA)
// ==========================================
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
    }

    Promise.resolve(op).then(() => {
        bucket.redoStack.push(action);
        isApplyingHistory = false;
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
    }

    Promise.resolve(op).then(() => {
        bucket.undoStack.push(action);
        isApplyingHistory = false;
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
            color: deletedObj.color || 'white'
        } : null;

        resetQuickButton();
        
        if (target && target.noteKey) {
            db.ref(`${getNotesPath(target.profileKey)}/${target.noteKey}`).remove().then(() => {
                if (snapshotCopy) {
                    recordUndoAction({
                        type: 'delete',
                        profileKey: target.profileKey,
                        noteKey: target.noteKey,
                        deletedData: snapshotCopy
                    }, currentProfileKey);
                }
                showToast("Catatan terlama dihapus!"); 
            });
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
    document.getElementById('color-square').style.backgroundColor = colorStyles[c].square;

    if (!document.getElementById('viewDetail').classList.contains('hidden') && selectedNoteKey) {
        const targetProfile = selectedNoteProfileKey || currentProfileKey;
        const beforeColor = (currentNoteData && currentNoteData.color) ? currentNoteData.color : prevColor;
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
        document.getElementById('view-color-square').style.backgroundColor = colorStyles[c].square;
    }
    closeColorModal();
}

window.onclick = function(event) {
    if (event.target.id === 'colorModal') { closeColorModal(); }
    if (event.target.id === 'profileBgModal') { closeProfileBgModal(); }
    if (event.target.id === 'adminModal') { closeAdminModal(); }
}

// ==========================================
// NAVIGASI VIEW
// ==========================================
function openAddForm() {
    if (currentProfileKey === VIEW_ALL_PROFILE_KEY) {
        return showToast("Pilih profil spesifik untuk menambah catatan baru", "warning");
    }

    isEditingNote = false; selectedNoteKey = null; selectedNoteProfileKey = currentProfileKey; currentNoteData = null;
    
    currentColor = 'white';
    document.getElementById('color-square').style.backgroundColor = colorStyles['white'].square;
    
    document.getElementById('editor-date').innerText = formatDate(Date.now());
    document.getElementById('note-title').value = "";
    document.getElementById('note-content').value = "";
    
    viewList.classList.add('hidden'); viewForm.classList.remove('hidden');
}

function cancelForm() {
    viewForm.classList.add('hidden');
    if (isEditingNote) viewDetail.classList.remove('hidden');
    else viewList.classList.remove('hidden');
}

function openDetail(key, data, noteProfileKey = currentProfileKey) {
    selectedNoteKey = key;
    selectedNoteProfileKey = noteProfileKey;
    currentNoteData = { ...data };
    currentNoteRawContent = data.content;
    
    document.getElementById('view-date').innerText = formatDate(data.timestamp);
    document.getElementById('view-title').value = data.title || "";
    
    let savedColor = data.color || 'white';
    currentColor = savedColor;
    document.getElementById('view-color-square').style.backgroundColor = colorStyles[savedColor].square;
    
    document.getElementById('view-content').innerText = data.content;
    
    resetDeleteButton();
    viewList.classList.add('hidden'); viewDetail.classList.remove('hidden');
}

function closeDetail() { viewDetail.classList.add('hidden'); viewList.classList.remove('hidden'); resetDeleteButton(); }

function editFromDetail() {
    isEditingNote = true;
    
    currentColor = currentNoteData.color || 'white';
    document.getElementById('color-square').style.backgroundColor = colorStyles[currentColor].square;
    
    document.getElementById('editor-date').innerText = formatDate(Date.now());
    document.getElementById('note-title').value = (currentNoteData.title === "Tanpa Judul") ? "" : currentNoteData.title;
    document.getElementById('note-content').value = currentNoteRawContent;
    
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
    const data = { title: title, content: content, timestamp: Date.now(), color: currentColor };
    const isEdit = Boolean(isEditingNote && selectedNoteKey);
    const beforeSnapshot = isEdit && currentNoteData ? {
        title: currentNoteData.title,
        content: currentNoteData.content,
        timestamp: currentNoteData.timestamp,
        color: currentNoteData.color || 'white'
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
        const snapshotCopy = currentNoteData ? {
            title: currentNoteData.title,
            content: currentNoteData.content,
            timestamp: currentNoteData.timestamp,
            color: currentNoteData.color || 'white'
        } : null;

        resetDeleteButton();
        
        db.ref(`${getNotesPath(targetProfile)}/${keyToDelete}`).remove().then(() => { 
            if (keyToDelete && snapshotCopy) {
                recordUndoAction({
                    type: 'delete',
                    profileKey: targetProfile,
                    noteKey: keyToDelete,
                    deletedData: snapshotCopy
                }, currentProfileKey);
            }
            viewDetail.classList.add('hidden'); 
            viewList.classList.remove('hidden'); 
            showToast("Catatan dihapus."); 
        });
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
        showToast("Teks berhasil ditempel!");
    } catch (err) {
        showToast("Gagal menempel! Izinkan akses clipboard.", "error");
    }
}

window.onload = initNotesSync;
