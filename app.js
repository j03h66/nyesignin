import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://iluouujvxliigrsujjtz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_o1PhYnuIf7_SVLVabgCucg_V8vW7rBj';
const USERNAME_DOMAIN = '@nye.local';
const ADMIN_PASSWORD = 'admin';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let guests = [];
let currentFilter = 'all';
let searchQuery = '';
let adminSearchQuery = '';
let realtimeChannel = null;
let adminUnlocked = false;
let editingGuestId = null;

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatGuestName(guest) {
  return [guest.first_name, guest.last_name].filter(Boolean).join(' ').trim();
}

function showLoginError(message) {
  const loginError = document.getElementById('login-error');
  if (!loginError) return;
  loginError.textContent = message;
  loginError.classList.remove('hidden');
}

function showEditError(message) {
  const editError = document.getElementById('edit-guest-error');
  if (!editError) {
    alert(message);
    return;
  }
  editError.textContent = message;
  editError.classList.remove('hidden');
}

function getSampleGuests() {
  return [
    { first_name: 'Alex', last_name: 'Morgan', vip: true, plus_ones: 1, checked_in: false, check_in_time: null, walk_in: false },
    { first_name: 'Elena', last_name: 'Rostova', vip: true, plus_ones: 0, checked_in: false, check_in_time: null, walk_in: false },
    { first_name: 'Marcus', last_name: 'Chen', vip: false, plus_ones: 2, checked_in: false, check_in_time: null, walk_in: false },
    { first_name: 'Jordan', last_name: 'Taylor', vip: false, plus_ones: 0, checked_in: false, check_in_time: null, walk_in: false },
    { first_name: 'Sarah', last_name: 'Jenkins', vip: true, plus_ones: 1, checked_in: false, check_in_time: null, walk_in: false },
    { first_name: 'David', last_name: 'Kim', vip: false, plus_ones: 0, checked_in: false, check_in_time: null, walk_in: false }
  ];
}

async function fetchGuests() {
  const { data, error } = await supabase
    .from('guests')
    .select('*')
    .order('last_name', { ascending: true });

  if (error) {
    console.error('Error fetching guests:', error);
    return;
  }

  guests = data || [];
  renderAll();
}

function startRealtime() {
  stopRealtime();
  realtimeChannel = supabase
    .channel('guests-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'guests' }, () => {
      fetchGuests();
    })
    .subscribe();
}

function stopRealtime() {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
}

function showApp(loggedIn) {
  const loginScreen = document.getElementById('login-screen');
  const appShell = document.getElementById('app-shell');

  if (loggedIn) {
    loginScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    fetchGuests();
    startRealtime();
  } else {
    adminUnlocked = false;
    stopRealtime();
    guests = [];
    renderAll();
    document.getElementById('admin-section').classList.add('hidden');
    document.getElementById('sign-in-section').classList.remove('hidden');
    document.getElementById('admin-btn-text').textContent = 'Admin';
    appShell.classList.add('hidden');
    loginScreen.classList.remove('hidden');
  }
  refreshIcons();
}

function renderAll() {
  renderStats();
  renderGuestList();
  renderAdminTable();
}

function renderStats() {
  const total = guests.length;
  const checkedIn = guests.filter(g => g.checked_in).length;
  const remaining = total - checkedIn;
  const vipCheckedIn = guests.filter(g => g.vip && g.checked_in).length;

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-checked-in').textContent = checkedIn;
  document.getElementById('stat-remaining').textContent = remaining;
  document.getElementById('stat-vip').textContent = vipCheckedIn;

  const adminCountEl = document.getElementById('admin-guest-count');
  if (adminCountEl) adminCountEl.textContent = total;
}

function renderGuestList() {
  const listEl = document.getElementById('guest-list');
  const noResultsEl = document.getElementById('no-results');
  const countEl = document.getElementById('results-count');
  if (!listEl) return;

  listEl.innerHTML = '';

  const filtered = guests.filter(guest => {
    const fullName = formatGuestName(guest).toLowerCase();
    if (!fullName.includes(searchQuery.trim().toLowerCase())) return false;
    if (currentFilter === 'checked') return guest.checked_in;
    if (currentFilter === 'not-checked') return !guest.checked_in;
    if (currentFilter === 'vip') return guest.vip;
    return true;
  });

  filtered.sort((a, b) => {
    if (a.checked_in !== b.checked_in) return a.checked_in ? 1 : -1;
    const keyA = `${a.last_name || a.first_name || ''} ${a.first_name || ''}`.trim();
    const keyB = `${b.last_name || b.first_name || ''} ${b.first_name || ''}`.trim();
    return keyA.localeCompare(keyB);
  });

  countEl.textContent = `Showing ${filtered.length} of ${guests.length}`;

  if (filtered.length === 0) {
    noResultsEl.classList.remove('hidden');
    listEl.classList.add('hidden');
    return;
  }

  noResultsEl.classList.add('hidden');
  listEl.classList.remove('hidden');

  filtered.forEach(guest => {
    const li = document.createElement('li');
    li.className = `guest-row ${guest.checked_in ? 'checked-in' : ''}`;

    const vipBadge = guest.vip ? `<span class="badge badge-vip"><i data-lucide="crown"></i> VIP</span>` : '';
    const walkInBadge = guest.walk_in ? `<span class="badge badge-walkin">Walk-in</span>` : '';
    const plusOnesText = guest.plus_ones > 0 ? `+${guest.plus_ones}` : '';
    const timeText = guest.checked_in && guest.check_in_time
      ? `In ${new Date(guest.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : '';
    const metaParts = [plusOnesText, timeText].filter(Boolean).join(' • ');

    li.innerHTML = `
      <div class="guest-info">
        <div class="guest-details">
          <span class="guest-name">${escapeHtml(formatGuestName(guest))}</span>
          <div class="guest-meta">
            ${vipBadge}
            ${walkInBadge}
            ${metaParts ? `<span>${escapeHtml(metaParts)}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="check-in-toggle-container">
        <label class="check-in-switch ${guest.checked_in ? 'is-checked' : ''}">
          <input type="checkbox" class="checkin-checkbox" ${guest.checked_in ? 'checked' : ''}>
          <span class="switch-indicator"></span>
          <span class="switch-text">${guest.checked_in ? 'Checked In' : 'Sign In'}</span>
        </label>
      </div>
    `;

    li.querySelector('.checkin-checkbox').addEventListener('change', (e) => {
      toggleCheckIn(guest.id, e.target.checked);
    });

    listEl.appendChild(li);
  });

  refreshIcons();
}

function renderAdminTable() {
  const tableBody = document.getElementById('admin-table-body');
  const adminNoResults = document.getElementById('admin-no-results');
  if (!tableBody) return;

  tableBody.innerHTML = '';

  const filtered = guests.filter(guest => {
    const fullName = formatGuestName(guest).toLowerCase();
    return fullName.includes(adminSearchQuery.trim().toLowerCase());
  });

  filtered.sort((a, b) => {
    const keyA = `${a.last_name || a.first_name || ''} ${a.first_name || ''}`.trim();
    const keyB = `${b.last_name || b.first_name || ''} ${b.first_name || ''}`.trim();
    return keyA.localeCompare(keyB);
  });

  if (filtered.length === 0) {
    adminNoResults.classList.remove('hidden');
    return;
  }

  adminNoResults.classList.add('hidden');

  filtered.forEach(guest => {
    const tr = document.createElement('tr');
    const displayName = formatGuestName(guest);
    const vipText = guest.vip ? `<span class="badge badge-vip"><i data-lucide="crown"></i> VIP</span>` : '—';
    const statusText = guest.checked_in
      ? `<span class="badge" style="background: rgba(16, 185, 129, 0.15); color: var(--emerald-green);">In</span>`
      : `<span class="badge" style="background: rgba(255, 255, 255, 0.05); color: var(--text-secondary);">Out</span>`;

    tr.innerHTML = `
      <td><strong>${escapeHtml(displayName)}</strong> ${guest.walk_in ? '<span class="badge badge-walkin">Walk-in</span>' : ''}</td>
      <td>${vipText}</td>
      <td>+${Number(guest.plus_ones) || 0}</td>
      <td>${statusText}</td>
      <td style="text-align: right;">
        <div class="admin-actions-cell">
          <button class="btn-icon-edit edit-guest-btn" type="button" title="Edit Guest" aria-label="Edit guest">
            <i data-lucide="pencil"></i>
          </button>
          <button class="btn-icon-danger remove-guest-btn" type="button" title="Remove Guest" aria-label="Remove guest">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </td>
    `;

    tr.querySelector('.edit-guest-btn').addEventListener('click', () => {
      openEditModal(guest);
    });

    tr.querySelector('.remove-guest-btn').addEventListener('click', () => {
      removeGuest(guest.id, displayName);
    });

    tableBody.appendChild(tr);
  });

  refreshIcons();
}

async function toggleCheckIn(id, isChecked) {
  const { error } = await supabase
    .from('guests')
    .update({
      checked_in: isChecked,
      check_in_time: isChecked ? new Date().toISOString() : null
    })
    .eq('id', id);

  if (error) {
    alert(`Could not update guest: ${error.message}`);
  } else {
    fetchGuests();
  }
}

async function addGuest(guestData) {
  const { error } = await supabase.from('guests').insert([guestData]);
  if (error) {
    alert(`Could not add guest: ${error.message}`);
  } else {
    fetchGuests();
  }
}

function openEditModal(guest) {
  editingGuestId = guest.id;
  document.getElementById('edit-guest-id').value = guest.id;
  document.getElementById('edit-first').value = guest.first_name || '';
  document.getElementById('edit-last').value = guest.last_name || '';
  document.getElementById('edit-plus-ones').value = Number(guest.plus_ones) || 0;
  document.getElementById('edit-vip').checked = Boolean(guest.vip);
  document.getElementById('edit-walkin').checked = Boolean(guest.walk_in);
  document.getElementById('edit-checkin').checked = Boolean(guest.checked_in);
  document.getElementById('edit-guest-error').classList.add('hidden');
  document.getElementById('edit-guest-modal').classList.remove('hidden');
  refreshIcons();
}

async function updateGuest(id, updates) {
  const { data, error } = await supabase
    .from('guests')
    .update(updates)
    .eq('id', id)
    .select();

  if (error) {
    showEditError(`Save failed: ${error.message}`);
    return false;
  }

  if (!data || data.length === 0) {
    showEditError('Save failed: Supabase blocked the update (check RLS UPDATE policy on guests) or could not find that guest ID.');
    return false;
  }

  await fetchGuests();
  return true;
}

async function removeGuest(id, name) {
  if (!confirm(`Remove ${name} from the guest list?`)) return;
  const { error } = await supabase.from('guests').delete().eq('id', id);
  if (error) {
    alert(`Could not remove guest: ${error.message}`);
  } else {
    fetchGuests();
  }
}

function setupEventListeners() {
  // Login Form
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const loginBtn = document.getElementById('login-submit-btn');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    loginBtn.disabled = true;

    try {
      const rawUsername = document.getElementById('login-username').value.trim();
      const email = rawUsername.includes('@') ? rawUsername : `${rawUsername}${USERNAME_DOMAIN}`;
      const password = document.getElementById('login-password').value;

      const { error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        showLoginError(error.message || 'Invalid username or password.');
      } else {
        loginForm.reset();
      }
    } catch (err) {
      showLoginError(err.message || 'Network error while signing in.');
    } finally {
      loginBtn.disabled = false;
    }
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', async () => {
    adminUnlocked = false;
    await supabase.auth.signOut();
  });

  // Admin Toggle (Password Protected)
  const toggleAdminBtn = document.getElementById('toggle-admin-btn');
  const closeAdminBtn = document.getElementById('close-admin-btn');
  const adminSection = document.getElementById('admin-section');
  const signInSection = document.getElementById('sign-in-section');
  const adminBtnText = document.getElementById('admin-btn-text');

  const adminAuthModal = document.getElementById('admin-auth-modal');
  const adminAuthForm = document.getElementById('admin-auth-form');
  const adminPasswordInput = document.getElementById('admin-password-input');
  const adminAuthError = document.getElementById('admin-auth-error');

  function openAdminPanel() {
    adminSection.classList.remove('hidden');
    signInSection.classList.add('hidden');
    adminBtnText.textContent = 'Sign-In';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeAdminPanel() {
    adminSection.classList.add('hidden');
    signInSection.classList.remove('hidden');
    adminBtnText.textContent = 'Admin';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openAdminAuthModal() {
    adminAuthError.classList.add('hidden');
    adminPasswordInput.value = '';
    adminAuthModal.classList.remove('hidden');
    setTimeout(() => adminPasswordInput.focus(), 50);
  }

  function closeAdminAuthModal() {
    adminAuthModal.classList.add('hidden');
    adminPasswordInput.value = '';
    adminAuthError.classList.add('hidden');
  }

  toggleAdminBtn.addEventListener('click', () => {
    const isHidden = adminSection.classList.contains('hidden');
    if (isHidden) {
      if (adminUnlocked) {
        openAdminPanel();
      } else {
        openAdminAuthModal();
      }
    } else {
      closeAdminPanel();
    }
  });

  closeAdminBtn.addEventListener('click', closeAdminPanel);
  document.getElementById('close-admin-auth-btn').addEventListener('click', closeAdminAuthModal);
  document.getElementById('cancel-admin-auth-btn').addEventListener('click', closeAdminAuthModal);

  adminAuthForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (adminPasswordInput.value === ADMIN_PASSWORD) {
      adminUnlocked = true;
      closeAdminAuthModal();
      openAdminPanel();
    } else {
      adminAuthError.classList.remove('hidden');
      adminPasswordInput.select();
    }
  });

  // Admin Search
  document.getElementById('admin-guest-search').addEventListener('input', (e) => {
    adminSearchQuery = e.target.value;
    renderAdminTable();
  });

  // Admin Add Guest Form (Last Name Optional)
  document.getElementById('admin-add-guest-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const first = document.getElementById('admin-first').value.trim();
    const last = document.getElementById('admin-last').value.trim();
    const plusOnes = parseInt(document.getElementById('admin-plus-ones').value, 10) || 0;
    const isVip = document.getElementById('admin-vip').checked;
    const isCheckedIn = document.getElementById('admin-checkin').checked;

    if (first) {
      await addGuest({
        first_name: first,
        last_name: last,
        vip: isVip,
        plus_ones: plusOnes,
        checked_in: isCheckedIn,
        check_in_time: isCheckedIn ? new Date().toISOString() : null,
        walk_in: true
      });
      e.target.reset();
    }
  });

  // Main Search
  const searchInput = document.getElementById('guest-search');
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderGuestList();
  });

  document.getElementById('clear-search').addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    renderGuestList();
  });

  // Filters
  document.querySelectorAll('.pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.dataset.filter;
      renderGuestList();
    });
  });

  // Walk-in Modal (Last Name Optional)
  const walkinModal = document.getElementById('walkin-modal');
  const walkinForm = document.getElementById('walkin-form');

  const openModal = () => {
    walkinModal.classList.remove('hidden');
    if (searchQuery) {
      const parts = searchQuery.trim().split(/\s+/);
      document.getElementById('walkin-first').value = parts[0] || '';
      document.getElementById('walkin-last').value = parts.slice(1).join(' ') || '';
    }
  };

  const closeModal = () => {
    walkinModal.classList.add('hidden');
    walkinForm.reset();
  };

  document.getElementById('add-walkin-btn').addEventListener('click', openModal);
  document.getElementById('add-matching-walkin').addEventListener('click', openModal);
  document.getElementById('close-modal-btn').addEventListener('click', closeModal);
  document.getElementById('cancel-walkin-btn').addEventListener('click', closeModal);

  walkinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const first = document.getElementById('walkin-first').value.trim();
    const last = document.getElementById('walkin-last').value.trim();
    const isVip = document.getElementById('walkin-vip').checked;
    const immediateCheckin = document.getElementById('walkin-checkin').checked;
    const plusOnes = parseInt(document.getElementById('walkin-plus-ones').value, 10) || 0;

    if (first) {
      await addGuest({
        first_name: first,
        last_name: last,
        vip: isVip,
        plus_ones: plusOnes,
        checked_in: immediateCheckin,
        check_in_time: immediateCheckin ? new Date().toISOString() : null,
        walk_in: true
      });
      closeModal();
    }
  });

  // Edit Guest Modal (Last Name Optional, Robust Save)
  const editModal = document.getElementById('edit-guest-modal');
  const editForm = document.getElementById('edit-guest-form');
  const saveEditBtn = document.getElementById('save-edit-btn');
  const editError = document.getElementById('edit-guest-error');

  const closeEditModal = () => {
    editingGuestId = null;
    editError.classList.add('hidden');
    editModal.classList.add('hidden');
    editForm.reset();
  };

  document.getElementById('close-edit-modal-btn').addEventListener('click', closeEditModal);
  document.getElementById('cancel-edit-btn').addEventListener('click', closeEditModal);

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    editError.classList.add('hidden');

    const id = editingGuestId || document.getElementById('edit-guest-id').value;
    const existing = guests.find(g => String(g.id) === String(id));
    const first = document.getElementById('edit-first').value.trim();
    const last = document.getElementById('edit-last').value.trim();
    const plusOnes = parseInt(document.getElementById('edit-plus-ones').value, 10) || 0;
    const vip = document.getElementById('edit-vip').checked;
    const walkIn = document.getElementById('edit-walkin').checked;
    const checkedIn = document.getElementById('edit-checkin').checked;

    if (!id) {
      showEditError('Missing guest ID — close and reopen Edit.');
      return;
    }
    if (!first) {
      showEditError('First Name is required.');
      return;
    }

    let checkInTime = existing ? existing.check_in_time : null;
    if (checkedIn && !checkInTime) checkInTime = new Date().toISOString();
    if (!checkedIn) checkInTime = null;

    saveEditBtn.disabled = true;
    try {
      const ok = await updateGuest(id, {
        first_name: first,
        last_name: last,
        plus_ones: plusOnes,
        vip,
        walk_in: walkIn,
        checked_in: checkedIn,
        check_in_time: checkInTime
      });
      if (ok) closeEditModal();
    } catch (err) {
      showEditError(err.message || 'Unexpected error while saving.');
    } finally {
      saveEditBtn.disabled = false;
    }
  });

  // CSV Import
  const dropArea = document.getElementById('drop-area');
  const fileInput = document.getElementById('csv-file-input');

  dropArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropArea.style.borderColor = 'var(--gold-primary)';
  });
  dropArea.addEventListener('dragleave', () => {
    dropArea.style.borderColor = 'var(--border-color)';
  });
  dropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dropArea.style.borderColor = 'var(--border-color)';
    if (e.dataTransfer.files.length > 0) handleCsvFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleCsvFile(e.target.files[0]);
    fileInput.value = '';
  });

  // Load Demo Data
  document.getElementById('load-sample-btn').addEventListener('click', async () => {
    if (!confirm('Add 6 demo guests to the database?')) return;
    const { error } = await supabase.from('guests').insert(getSampleGuests());
    if (error) alert(`Error loading demo guests: ${error.message}`);
    else fetchGuests();
  });

  // Export CSV
  document.getElementById('export-csv-btn').addEventListener('click', exportToCsv);

  // Reset Check-ins
  document.getElementById('reset-attendance-btn').addEventListener('click', async () => {
    if (!confirm('Un-check all guests across all devices?')) return;
    const { error } = await supabase
      .from('guests')
      .update({ checked_in: false, check_in_time: null })
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) alert(`Error resetting check-ins: ${error.message}`);
    else fetchGuests();
  });

  // Wipe All Data
  document.getElementById('clear-all-data-btn').addEventListener('click', async () => {
    if (!confirm('Delete ALL guests from the database across all devices?')) return;
    const { error } = await supabase
      .from('guests')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) alert(`Error wiping guests: ${error.message}`);
    else fetchGuests();
  });
}

function handleCsvFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => parseCsv(e.target.result);
  reader.readAsText(file);
}

async function parseCsv(text) {
  const lines = text.split(/\r?\n/);
  if (lines.length < 2) return;

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const newGuests = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = lines[i].split(',').map(v => v.trim());

    const first = values[0] || '';
    const last = values[1] || '';
    let vip = false;
    let plusOnes = 0;

    const vipIdx = headers.indexOf('vip');
    if (vipIdx !== -1 && values[vipIdx]) {
      vip = ['yes', 'true', '1', 'y', 'vip'].includes(values[vipIdx].toLowerCase());
    }

    const plusIdx = headers.findIndex(h => h.includes('plus') || h.includes('guest'));
    if (plusIdx !== -1 && values[plusIdx]) {
      plusOnes = parseInt(values[plusIdx], 10) || 0;
    }

    if (first) {
      newGuests.push({
        first_name: first,
        last_name: last,
        vip,
        plus_ones: plusOnes,
        checked_in: false,
        check_in_time: null,
        walk_in: false
      });
    }
  }

  if (newGuests.length === 0) return;

  if (confirm(`Found ${newGuests.length} guests. Press OK to add them to the database, or Cancel to abort.`)) {
    const { error } = await supabase.from('guests').insert(newGuests);
    if (error) alert(`Error importing CSV: ${error.message}`);
    else fetchGuests();
  }
}

function exportToCsv() {
  const headers = ['First Name', 'Last Name', 'VIP', 'Plus Ones', 'Checked In', 'Check In Time', 'Walk In'];
  const rows = guests.map(g => [
    g.first_name,
    g.last_name,
    g.vip ? 'Yes' : 'No',
    g.plus_ones,
    g.checked_in ? 'Yes' : 'No',
    g.check_in_time ? new Date(g.check_in_time).toLocaleString() : '',
    g.walk_in ? 'Yes' : 'No'
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nye-attendance-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Start app
refreshIcons();
setupEventListeners();

supabase.auth.getSession().then(({ data: { session } }) => {
  showApp(Boolean(session));
});

supabase.auth.onAuthStateChange((_event, session) => {
  showApp(Boolean(session));
});
