/* ========================================
   COIN PREDICTION — Supabase Auth + Wallet
   ======================================== */

/* Google OAuth returns users to the published GitHub Pages site.
   The Google -> Supabase callback URL is configured in Supabase and Google Cloud.
*/
const GOOGLE_REDIRECT_URI = 'https://amjumshahil-lab.github.io/betting-site/';

function getGoogleRedirectUri() {
  return GOOGLE_REDIRECT_URI;
}

// ---------- Auth ----------
async function initAuth() {
  const { data } = await supabase.auth.getSession();
  currentUser = data.session ? data.session.user : null;
  updateAuthUI();

  supabase.auth.onAuthStateChange((event, session) => {
    currentUser = session ? session.user : null;
    updateAuthUI();
  });
}

function updateAuthUI() {
  const navActions = document.querySelector('.nav-actions');
  if (!navActions) return;

  // Remove old buttons if any
  const oldBtns = navActions.querySelectorAll('.auth-btn');
  oldBtns.forEach(b => b.remove());

  if (currentUser) {
    // Logged in: show user email + Logout, hide Login/Register
    const userBtn = document.createElement('button');
    userBtn.type = 'button';
    userBtn.className = 'nav-btn auth-btn';
    userBtn.textContent = currentUser.email ? currentUser.email + ' (Switch account)' : 'Account';
    userBtn.title = 'Tap to sign out and switch account';
    userBtn.style.background = 'var(--surface-elev)';
    userBtn.style.color = 'var(--text)';
    userBtn.style.border = '1px solid var(--border)';
    userBtn.style.borderRadius = '8px';
    userBtn.style.padding = '8px 16px';
    userBtn.style.fontSize = '0.85rem';
    userBtn.style.fontWeight = '500';
    userBtn.onclick = signOut;

    const sep = document.createTextNode('  ');

    navActions.appendChild(sep);
    navActions.appendChild(userBtn);

    // Hide original Login/Register links
    const links = navActions.querySelectorAll('a.nav-btn');
    links.forEach(l => l.style.display = 'none');
  } else {
    // Logged out: Login + Register both go directly to Google OAuth
    const links = navActions.querySelectorAll('a.nav-btn');
    links.forEach(l => {
      l.style.display = '';
      l.onclick = (e) => {
        e.preventDefault();
        signInWithGoogle();
      };
    });
  }
}

async function signInWithGoogle() {
  // Check if we have a real Supabase client initialized
  if (window.supabase && window.supabase.auth && window.supabase.auth.signInWithOAuth) {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getGoogleRedirectUri()
        }
      });
      if (error) alert(error.message);
    } catch (err) {
      alert('Authentication error: ' + err.message);
    }
  } else {
    alert('Supabase client not initialized. Please ensure the Supabase CDN script is loaded.');
  }
}

async function signOut() {
  if (!confirm('Are you sure you want to sign out?')) return;
  await supabase.auth.signOut();
  currentUser = null;
  updateAuthUI();
  window.location.href = 'index.html';
}

// ---------- Wallet / Balance ----------
let balance = 0;

const fmt = (n) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(n);

// ---------- Wallet limits (shared by wallet.html + admin.html) ----------
// Admin edits these on the admin page; wallet.html reads the same values.
const WALLET_LIMITS_KEY = "cp_wallet_limits";

const DEFAULT_WALLET_LIMITS = {
  minDeposit: 10,
  maxDeposit: 50000,
  minWithdraw: 100,
  maxWithdraw: 25000,
  maxWithdrawPerWeek: 50000,
  currentWeekWithdrawn: 12500,
};

function loadWalletLimits() {
  const limits = { ...DEFAULT_WALLET_LIMITS };
  try {
    const raw = localStorage.getItem(WALLET_LIMITS_KEY);
    if (!raw) return limits;
    const saved = JSON.parse(raw) || {};
    Object.keys(DEFAULT_WALLET_LIMITS).forEach((key) => {
      const value = Number(saved[key]);
      if (Number.isFinite(value) && value >= 0) limits[key] = value;
    });
  } catch (err) {
    // Corrupt/unavailable storage — fall back to defaults.
  }
  return limits;
}

function saveWalletLimits(limits) {
  try {
    localStorage.setItem(WALLET_LIMITS_KEY, JSON.stringify(limits));
    return true;
  } catch (err) {
    return false;
  }
}

async function updateBalance() {
  const els = document.querySelectorAll("#balanceValue, #availBalance");
  if (els.length === 0) return;

  balance = 0;
  if (currentUser && supabase && supabase.from) {
    const { data, error } = await supabase
      .from('profiles')
      .select('balance')
      .eq('id', currentUser.id)
      .single();
    if (error) console.error('Balance load error:', error);
    else balance = Number(data.balance) || 0;
  }

  els.forEach((el) => {
    el.textContent = fmt(balance);
  });
}

// ---------- Require login ----------
function requireLogin() {
  if (!currentUser) {
    // Show login prompt with better feedback
    const confirmed = confirm("You need to login with Google first. Would you like to sign in now?\n\n" + 
      (window.supabase && window.supabase.auth 
        ? "Click OK to sign in with Google"
        : "Supabase client not initialized - login may not work"));
    if (confirmed) {
      signInWithGoogle();
    }
    return !currentUser; // Return true if still not logged in
  }
  return true;
}

// ---------- Show login prompt ----------
function showLoginPrompt() {
  const confirmed = confirm("You need to login with Google first. Would you like to sign in now?");
  if (confirmed) {
    signInWithGoogle();
  }
}

// ---------- Page load ----------
document.addEventListener("DOMContentLoaded", async () => {
  // Current file name, e.g. "wallet.html" (used for page-specific setup below).
  const page = window.location.pathname.split("/").pop() || "index.html";

  await initAuth();
  await updateBalance();

  // --- Add money ---
  const addModal = document.getElementById("addModal");
  const addBtn = document.getElementById("addMoneyBtn");
  const closeAdd = document.getElementById("closeAddModal");
  const cancelAdd = document.getElementById("cancelAdd");
  const addForm = document.getElementById("addForm");

  function openAdd() { if (addModal) addModal.classList.add("open"); }
  function closeAddModal() { if (addModal) addModal.classList.remove("open"); }

  if (addBtn) addBtn.addEventListener("click", (e) => {
    e.preventDefault();
    if (!requireLogin()) return;
    openAdd();
  });
  if (closeAdd) closeAdd.addEventListener("click", closeAddModal);
  if (cancelAdd) cancelAdd.addEventListener("click", closeAddModal);

  if (addModal) {
    addModal.addEventListener("click", (e) => {
      if (e.target === addModal) closeAddModal();
    });
  }

  if (addForm) {
    addForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!requireLogin()) return;
      const amt = parseFloat(document.getElementById("addAmount").value);
      if (isNaN(amt) || amt <= 0) return;

      const { error } = await supabase.rpc('deposit_money', { p_amount: amt });
      if (error) {
        alert(error.message);
        return;
      }
      await updateBalance();
      await renderWalletHistory(document.getElementById('txList'));
      addForm.reset();
      closeAddModal();
    });
  }

  // --- Withdraw money ---
  const wdModal = document.getElementById("withdrawModal");
  const wdBtn = document.getElementById("withdrawMoneyBtn");
  const closeWd = document.getElementById("closeWithdrawModal");
  const cancelWd = document.getElementById("cancelWithdraw");
  const wdForm = document.getElementById("withdrawForm");

  function openWd() { if (wdModal) wdModal.classList.add("open"); }
  function closeWdModal() { if (wdModal) wdModal.classList.remove("open"); }

  if (wdBtn) wdBtn.addEventListener("click", async (e) => {

    e.preventDefault();

    if (!requireLogin()) return;

    const { data, error } = await supabase
        .from('wallet_settings')
        .select('min_withdraw, max_withdraw, weekly_withdraw_limit')
        .eq('id', 1)
        .single();

    if (error) {
        alert('Unable to load withdrawal limits.');
        return;
    }

    const amountInput = document.getElementById("withdrawAmount");

    amountInput.min = data.min_withdraw;
    amountInput.max = data.max_withdraw;

    const hint = document.getElementById("withdrawLimitsHint");

    if (hint) {
        hint.textContent =
            `Minimum: ₹${data.min_withdraw} | Maximum: ₹${data.max_withdraw} | Weekly limit: ₹${data.weekly_withdraw_limit}`;
    }

    openWd();

});
  if (closeWd) closeWd.addEventListener("click", closeWdModal);
  if (cancelWd) cancelWd.addEventListener("click", closeWdModal);

  if (wdModal) {
    wdModal.addEventListener("click", (e) => {
      if (e.target === wdModal) closeWdModal();
    });
  }

  if (wdForm) {
    wdForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!requireLogin()) return;
     const amt = parseFloat(
    document.getElementById("withdrawAmount").value
);

if (!Number.isFinite(amt) || amt <= 0) {
    alert("Please enter a valid withdrawal amount.");
    return;
}

const { data: limits, error: limitsError } = await supabase
    .from('wallet_settings')
    .select('min_withdraw, max_withdraw, weekly_withdraw_limit')
    .eq('id', 1)
    .single();

if (limitsError) {
    alert("Unable to verify withdrawal limits.");
    console.error(limitsError);
    return;
}

if (amt < Number(limits.min_withdraw)) {
    alert(`Minimum withdrawal is ₹${limits.min_withdraw}.`);
    return;
}

if (amt > Number(limits.max_withdraw)) {
    alert(`Maximum withdrawal is ₹${limits.max_withdraw}.`);
    return;
}

      const { error } = await supabase.rpc('withdraw_money', { p_amount: amt });
      if (error) {
        alert(error.message);
        return;
      }
      await updateBalance();
      await renderWalletHistory(document.getElementById('txList'));
      wdForm.reset();
      closeWdModal();
    });
  }

  // ---------- Coin tap → open full-screen detail ----------
  const coinCards = document.querySelectorAll('.coin-card');
  const coinDetailOverlay = document.getElementById('coinDetailOverlay');
  const closeCoinDetail = document.getElementById('closeCoinDetail');

  // The open overlay's trade context (id + market snapshot).
  let activeTrade = null;

  function makeTradeId() {
    const stamp = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return "TRD-" + stamp + "-" + rand;
  }

  coinCards.forEach((card) => {
    card.addEventListener("click", () => {
      const logoImg = card.querySelector(".coin-logo img");
      openCoinDetail({
        name: card.getAttribute("data-coin") || "",
        symbol: card.getAttribute("data-symbol") || "",
        price: card.getAttribute("data-price") || "",
        change: card.getAttribute("data-change") || "",
        logo: logoImg ? logoImg.getAttribute("src") : "",
      });
    });
  });

  function openCoinDetail(coin) {
    const detail = coinDetailOverlay;
    if (!detail) return;

    activeTrade = {
      id: makeTradeId(),
      name: coin.name,
      symbol: coin.symbol,
      price: coin.price,
      change: coin.change,
    };

    const title = detail.querySelector(".coin-detail-name");
    const symbolEl = detail.querySelector(".coin-detail-symbol");
    const logoEl = document.getElementById("detailLogo");
    const priceEl = document.getElementById("detailPrice");
    const changeEl = document.getElementById("detailChange");
    const tradeIdEl = document.getElementById("detailTradeId");
    const chartLabel = detail.querySelector(".chart-label");

    if (title) title.textContent = coin.name;
    if (symbolEl) symbolEl.textContent = coin.symbol;
    if (logoEl && coin.logo) logoEl.src = coin.logo;
    if (priceEl) priceEl.textContent = coin.price ? fmt(Number(coin.price)) : "\u2014";

    if (changeEl) {
      changeEl.textContent = coin.change || "\u2014";
      changeEl.classList.remove("up", "down");
      if (coin.change) {
        changeEl.classList.add(coin.change.trim().startsWith("-") ? "down" : "up");
      }
    }

    if (tradeIdEl) tradeIdEl.textContent = activeTrade.id;
    if (chartLabel) chartLabel.textContent = "Chart \u2014 " + (coin.name || coin.symbol);

    detail.classList.remove("hidden");
    const pageEl = detail.querySelector(".coin-detail-page");
    if (pageEl) pageEl.scrollTop = 0;
  }

  // up / stable / down \u2014 requires a signed-in account.
  document.querySelectorAll(".direction-buttons .dir-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!activeTrade) return;
      if (!requireLogin()) return;

      const direction = btn.getAttribute("data-direction") || "";
      const label = direction
        ? direction.charAt(0).toUpperCase() + direction.slice(1)
        : "Prediction";
      const price = activeTrade.price ? fmt(Number(activeTrade.price)) : "n/a";

      // TODO: persist to a `trades` table once that schema exists.
      alert(
        label +
          " " +
          activeTrade.name +
          " (" +
          activeTrade.symbol +
          ") at " +
          price +
          "\nTrade ID: " +
          activeTrade.id
      );
    });
  });

  if (closeCoinDetail) {
    closeCoinDetail.addEventListener('click', () => {
      coinDetailOverlay.classList.add('hidden');
    });
  }

  // Close on outside click (only on overlay background)
  coinDetailOverlay?.addEventListener('click', (e) => {
    if (e.target === coinDetailOverlay) {
      coinDetailOverlay.classList.add('hidden');
    }
  });

  // ---------- Admin: Manage Users Overlay ----------
  const currentPath = window.location.pathname;
  const isAdminPage = currentPath.includes('admin.html') || currentPath.endsWith('/admin') || currentPath === '/admin';

  if (isAdminPage) {
    // ---------- MANAGE COINS OVERLAY ----------

const manageCoinsBtn = document.getElementById('adminManageCoins');
const manageCoinsOverlay = document.getElementById('manageCoinsOverlay');
const closeManageCoinsBtn = document.getElementById('closeManageCoinsOverlay');
const manageCoinsList = document.getElementById('manageCoinsList');

// Open overlay
manageCoinsBtn?.addEventListener('click', () => {
    manageCoinsOverlay?.classList.remove('hidden');
    loadManageCoins();
});

// Close overlay
closeManageCoinsBtn?.addEventListener('click', () => {
    manageCoinsOverlay?.classList.add('hidden');
});

// Close when clicking outside
manageCoinsOverlay?.addEventListener('click', (e) => {
    if (e.target === manageCoinsOverlay) {
        manageCoinsOverlay.classList.add('hidden');
    }
});

// Load coins from index.html
async function loadManageCoins() {

    if (!manageCoinsList) return;

    manageCoinsList.innerHTML = '<p class="text-muted">Loading coins...</p>';

    try {
        const response = await fetch('index.html');

        if (!response.ok) {
            throw new Error('Unable to load index.html');
        }

        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        const coins = doc.querySelectorAll('.coin-card');

        manageCoinsList.innerHTML = '';

        coins.forEach((coin) => {

            const name = coin.querySelector('.coin-name')?.textContent.trim() || '';
            const logo = coin.querySelector('.coin-logo img')?.getAttribute('src') || '';

            const row = document.createElement('div');
            row.className = 'manage-coin-row';

            const coinInfo = document.createElement('div');
            coinInfo.className = 'manage-coin-info';

            const img = document.createElement('img');
            img.src = logo;
            img.alt = name;

            const coinName = document.createElement('span');
            coinName.textContent = name;

           const menuBtn = document.createElement('button');
menuBtn.className = 'coin-more-btn';
menuBtn.type = 'button';
menuBtn.textContent = '⋮';
menuBtn.setAttribute('aria-label', 'More options for ' + name);

// Dropdown menu
const dropdown = document.createElement('div');
dropdown.className = 'coin-dropdown hidden';

const options = [
    { label: 'Lock', action: 'lock' },
    { label: 'Hide', action: 'hide' },
    { label: 'M&M', action: 'mm' },
    { label: 'Remove', action: 'remove' },
    { label: 'Graph', action: 'graph' }
];

options.forEach(option => {
    const item = document.createElement('button');

    item.type = 'button';
    item.className = 'coin-dropdown-item';
    item.textContent = option.label;

    item.addEventListener('click', (e) => {
        e.stopPropagation();
        // Functionality will be added later.
        dropdown.classList.add('hidden');
    });

    dropdown.appendChild(item);
});

// Toggle dropdown
menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();

    document.querySelectorAll('.coin-dropdown').forEach(menu => {
        if (menu !== dropdown) {
            menu.classList.add('hidden');
        }
    });

    dropdown.classList.toggle('hidden');
});

coinInfo.appendChild(img);
coinInfo.appendChild(coinName);

const menuWrapper = document.createElement('div');
menuWrapper.className = 'coin-menu-wrapper';

menuWrapper.appendChild(menuBtn);
menuWrapper.appendChild(dropdown);

row.appendChild(coinInfo);
row.appendChild(menuWrapper);

manageCoinsList.appendChild(row);
        });

        if (coins.length === 0) {
            manageCoinsList.innerHTML =
                '<p class="text-muted">No coins available.</p>';
        }

    } catch (error) {
        console.error('Manage Coins Error:', error);
        manageCoinsList.innerHTML =
            '<p class="text-muted">Unable to load coins.</p>';
    }
}
    // ---------- ADMIN DASHBOARD OVERLAY ----------

const adminDashboardBtn = document.getElementById('adminDashboard');
const adminDashboardOverlay = document.getElementById('adminDashboardOverlay');
const closeAdminDashboardOverlay = document.getElementById('closeAdminDashboardOverlay');

// Open Dashboard
adminDashboardBtn?.addEventListener('click', () => {
    adminDashboardOverlay?.classList.remove('hidden');
});

// Close Dashboard
closeAdminDashboardOverlay?.addEventListener('click', () => {
    adminDashboardOverlay?.classList.add('hidden');
});

// Close when clicking outside the dashboard content
adminDashboardOverlay?.addEventListener('click', (e) => {
    if (e.target === adminDashboardOverlay) {
        adminDashboardOverlay.classList.add('hidden');
    }
});
    const manageUsersBtn = document.getElementById('adminManageUsers');
    const manageUsersOverlay = document.getElementById('manageUsersOverlay');
    const closeManageUsersOverlay = document.getElementById('closeManageUsersOverlay');
    const usersListItems = document.getElementById('usersListItems');
    const totalUsersCount = document.getElementById('totalUsersCount');

    // ---------- ADMIN WALLET FUNCTIONALITY ----------

// Get Wallet elements
const adminWalletBtn = document.getElementById('adminWallet');
const adminWalletOverlay = document.getElementById('adminWalletOverlay');

const walletMenuLimits = document.getElementById('walletMenuLimits');
const walletMenuAccounts = document.getElementById('walletMenuAccounts');

const adminLimitsOverlay = document.getElementById('adminLimitsOverlay');
const adminAccountsOverlay = document.getElementById('adminAccountsOverlay');

// Open Wallet overlay
adminWalletBtn?.addEventListener('click', () => {
    adminWalletOverlay.classList.remove('hidden');
});

// Close Wallet overlay
document.getElementById('closeAdminWalletOverlay')
.addEventListener('click', () => {
    adminWalletOverlay.classList.add('hidden');
});

// ---------- Admin Wallet Limits: load + save from Supabase ----------
const adminLimitFields = {
    min_deposit: document.getElementById('adminMinDeposit'),
    max_deposit: document.getElementById('adminMaxDeposit'),
    min_withdraw: document.getElementById('adminMinWithdraw'),
    max_withdraw: document.getElementById('adminMaxWithdraw'),
    weekly_withdraw_limit: document.getElementById('adminMaxWithdrawWeek')
};

const saveWalletSettingsBtn = document.getElementById('saveWalletSettings');

function showWalletSettingsMessage(message, isError = false) {
    let status = document.getElementById('walletSettingsStatus');
    if (!status && saveWalletSettingsBtn) {
        status = document.createElement('p');
        status.id = 'walletSettingsStatus';
        status.className = 'form-hint';
        status.setAttribute('role', 'status');
        saveWalletSettingsBtn.insertAdjacentElement('afterend', status);
    }
    if (status) {
        status.textContent = message;
        status.style.color = isError ? '#ef4444' : '';
    }
}

async function loadAdminWalletSettings() {
    const { data, error } = await supabase
        .from('wallet_settings')
        .select('id, min_deposit, max_deposit, min_withdraw, max_withdraw, weekly_withdraw_limit')
        .eq('id', 1)
        .maybeSingle();

    if (error) {
        showWalletSettingsMessage('Could not load settings: ' + error.message, true);
        return false;
    }
    if (!data) {
        showWalletSettingsMessage('No wallet_settings row with ID 1 was found.', true);
        return false;
    }

    Object.entries(adminLimitFields).forEach(([column, input]) => {
        if (input) input.value = data[column] ?? '';
    });
    showWalletSettingsMessage('Current limits loaded from Supabase.');
    return true;
}

// Open Limits
walletMenuLimits?.addEventListener('click', async () => {
    adminWalletOverlay?.classList.add('hidden');
    adminLimitsOverlay?.classList.remove('hidden');
    showWalletSettingsMessage('Loading current limits…');
    await loadAdminWalletSettings();
});

// Close Limits
document.getElementById('closeAdminLimitsOverlay')?.addEventListener('click', () => {
    adminLimitsOverlay?.classList.add('hidden');
});

// Save Limits
saveWalletSettingsBtn?.addEventListener('click', async () => {
    const values = {};
    for (const [column, input] of Object.entries(adminLimitFields)) {
        const raw = input?.value?.trim() ?? '';
        if (raw === '') {
            showWalletSettingsMessage('Please fill in every limit field.', true);
            input?.focus();
            return;
        }
        const value = Number(raw);
        if (!Number.isFinite(value) || value < 0) {
            showWalletSettingsMessage('Enter valid non-negative amounts in every field.', true);
            input?.focus();
            return;
        }
        values[column] = value;
    }

    if (
        values.max_deposit <= 0 ||
        values.min_deposit > values.max_deposit ||
        values.min_withdraw <= 0 ||
        values.max_withdraw <= 0 ||
        values.min_withdraw > values.max_withdraw ||
        values.weekly_withdraw_limit < values.min_withdraw
    ) {
        showWalletSettingsMessage('Check the limits: maximum must be greater than minimum, and weekly withdrawal limit must cover at least the minimum withdrawal.', true);
        return;
    }

    saveWalletSettingsBtn.disabled = true;
    const originalText = saveWalletSettingsBtn.textContent;
    saveWalletSettingsBtn.textContent = 'Saving…';
    showWalletSettingsMessage('Saving limits to Supabase…');

    try {
        // Update the existing singleton row (id = 1); avoid creating duplicate settings rows.
        const { data, error } = await supabase
            .from('wallet_settings')
            .update(values)
            .eq('id', 1)
            .select('id, min_deposit, max_deposit, min_withdraw, max_withdraw, weekly_withdraw_limit')
            .maybeSingle();

        if (error) throw error;
        if (!data) {
            throw new Error('No wallet_settings row with ID 1 was updated. Check that the row exists and Supabase UPDATE permissions allow this admin.');
        }

        Object.entries(adminLimitFields).forEach(([column, input]) => {
            if (input) input.value = data[column] ?? values[column];
        });
        showWalletSettingsMessage('Wallet limits saved successfully.');
        alert('Wallet settings saved successfully!');
    } catch (err) {
        console.error('Save wallet settings error:', err);
        showWalletSettingsMessage('Failed to save settings: ' + (err.message || 'Unknown error'), true);
    } finally {
        saveWalletSettingsBtn.disabled = false;
        saveWalletSettingsBtn.textContent = originalText;
    }
});

// Close Accounts
document.getElementById('closeAdminAccountsOverlay')?.addEventListener('click', () => {
    adminAccountsOverlay?.classList.add('hidden');
});

 // ---------- REAL USERS FROM SUPABASE ----------

let realUsers = [];

let selectedUserEmail = '';
let selectedUserCurrentBalance = 0;

const searchUsers = document.getElementById('searchUsers');

// Search users
if (searchUsers) {
  searchUsers.addEventListener('input', () => {
    renderUsersList();
  });
}

// Open Manage Users
if (manageUsersBtn && manageUsersOverlay) {
  manageUsersBtn.addEventListener('click', async () => {
    manageUsersOverlay.classList.remove('hidden');
    await renderUsersList();
  });
}

// Close Manage Users
if (closeManageUsersOverlay && manageUsersOverlay) {
  closeManageUsersOverlay.addEventListener('click', () => {
    manageUsersOverlay.classList.add('hidden');
    document.getElementById('addMoneyToUserOverlay')?.classList.add('hidden');
  });
}

manageUsersOverlay?.addEventListener('click', (e) => {
  if (e.target === manageUsersOverlay) {
    manageUsersOverlay.classList.add('hidden');
    document.getElementById('addMoneyToUserOverlay')?.classList.add('hidden');
  }
});

// Load real users from secure Supabase function
async function renderUsersList() {

  if (!usersListItems) return;

  usersListItems.innerHTML = '<p>Loading users...</p>';

  if (!window.supabase || !window.supabase.rpc) {
    usersListItems.innerHTML = '<p>Supabase connection unavailable.</p>';
    return;
  }

  const { data, error } = await window.supabase.rpc('admin_list_users');

  if (error) {
    console.error('Admin users error:', error);
    usersListItems.innerHTML =
      '<p>Unable to load users. Check admin permissions.</p>';
    return;
  }

  realUsers = data || [];

  // Sort users alphabetically
  realUsers.sort((a, b) =>
    (a.email || '').localeCompare(b.email || '')
  );

  // Update total users count
  if (totalUsersCount) {
    totalUsersCount.textContent = realUsers.length;
  }

  // Search filter
  const searchTerm =
    searchUsers?.value.trim().toLowerCase() || '';

  const filteredUsers = realUsers.filter(user =>
    (user.email || '').toLowerCase().includes(searchTerm)
  );

  if (filteredUsers.length === 0) {
    usersListItems.innerHTML = '<p>No users found.</p>';
    return;
  }

  // Display real users
  usersListItems.innerHTML = filteredUsers.map(user => `
    <div class="user-row" data-email="${user.email || ''}">

      <div class="user-info">
        <div class="user-email">
          ${user.email || 'No email'}
        </div>
      </div>

      <div class="user-balance">
        ₹${Number(user.balance || 0).toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        })}
      </div>

      <div class="user-actions">
        <button class="gear-btn"
          data-email="${user.email || ''}">
          ⚙
        </button>
      </div>

    </div>
  `).join('');

  // Gear menu
  document.querySelectorAll('.gear-btn').forEach(btn => {

    btn.addEventListener('click', (e) => {

      e.stopPropagation();

      const email = btn.dataset.email;

      const user = realUsers.find(u => u.email === email);

      if (!user) return;

      selectedUserEmail = user.email;
      selectedUserCurrentBalance = Number(user.balance || 0);

      document.getElementById('gearDropdown')?.remove();

      const gearDropdown = document.createElement('div');

      gearDropdown.id = 'gearDropdown';
      gearDropdown.className = 'gear-dropdown';

      gearDropdown.innerHTML = `
        <div class="gear-dropdown-item">Add Balance</div>
        <div class="gear-dropdown-item">History</div>
        <div class="gear-dropdown-item">G history</div>
      `;

      const rect = btn.getBoundingClientRect();

      gearDropdown.style.position = 'fixed';
      gearDropdown.style.zIndex = '10001';
      gearDropdown.style.left = (rect.right - 140) + 'px';
      gearDropdown.style.right = 'auto';
      gearDropdown.style.top = (rect.bottom + 8) + 'px';

      document.body.appendChild(gearDropdown);
      gearDropdown.querySelectorAll('.gear-dropdown-item').forEach((item) => {
        if (item.textContent.trim() === 'Add Balance') {
          item.addEventListener('click', () => {
            gearDropdown.remove();
            openAddMoneyToUser(user);
          });
        }
        if (item.textContent.trim() === 'History') {
          item.addEventListener('click', () => {
            gearDropdown.remove();
            openUserHistory(selectedUserEmail);
          });
        }
      });
      
      setTimeout(() => {

        document.addEventListener('click', function closeDropdown(e) {

          if (!gearDropdown.contains(e.target)) {
            gearDropdown.remove();
            document.removeEventListener('click', closeDropdown);
          }

        });

      }, 50);

    });

  });

}

   
    
    const addMoneyOverlay = document.getElementById('addMoneyToUserOverlay');
    const addMoneyUserName = document.getElementById('addMoneyUserName');
    const addMoneyAmount = document.getElementById('addMoneyAmount');
    const addMoneyCurrentBalance = document.getElementById('addMoneyCurrentBalance');
    const cancelAddMoney = document.getElementById('cancelAddMoneyToUser');
    const confirmAddMoney = document.getElementById('confirmAddMoneyToUser');

    function openAddMoneyToUser(user) {
      if (addMoneyOverlay) addMoneyOverlay.classList.remove('hidden');
      if (addMoneyUserName) addMoneyUserName.value = user.email;
      if (addMoneyCurrentBalance) addMoneyCurrentBalance.value = '₹' + user.balance.toLocaleString('en-IN', {minimumFractionDigits:2});
      if (addMoneyAmount) addMoneyAmount.value = '';
      selectedUserEmail = user.email;
      selectedUserCurrentBalance = user.balance;
    }

    if (cancelAddMoney && addMoneyOverlay) {
      cancelAddMoney.addEventListener('click', () => {
        addMoneyOverlay.classList.add('hidden');
      });
    }

    if (confirmAddMoney && addMoneyOverlay) {
      confirmAddMoney.addEventListener('click', async () => {
        const amt = parseFloat(addMoneyAmount.value);
        if (isNaN(amt) || amt <= 0) {
          alert('Please enter a valid amount');
          return;
        }
        const { error } = await window.supabase.rpc('admin_add_balance', {
          target_email: selectedUserEmail,
          p_amount: amt
        });
        if (error) {
          alert(error.message);
          return;
        }
        alert('₹' + amt.toLocaleString('en-IN') + ' added to ' + selectedUserEmail);
        addMoneyOverlay.classList.add('hidden');
        renderUsersList();
      });
    }
  }

  // ---------- Wallet: Min/Max limits & History ----------
  if (page === 'wallet.html') {
    // Min/Max deposit & withdrawal limits
    const minDepositInput = document.getElementById('minDepositInput');
    const maxDepositInput = document.getElementById('maxDepositInput');
    const minWithdrawInput = document.getElementById('minWithdrawInput');
    const maxWithdrawInput = document.getElementById('maxWithdrawInput');
    const maxWithdrawWeekInput = document.getElementById('maxWithdrawWeekInput');
    const currentWeekWithdrawInput = document.getElementById('currentWeekWithdrawInput');
    
// Load limits saved by Admin
const walletLimits = loadWalletLimits();
    if (minDepositInput) minDepositInput.value = walletLimits.minDeposit;
    if (maxDepositInput) maxDepositInput.value = walletLimits.maxDeposit;
    if (minWithdrawInput) minWithdrawInput.value = walletLimits.minWithdraw;
    if (maxWithdrawInput) maxWithdrawInput.value = walletLimits.maxWithdraw;
    if (maxWithdrawWeekInput) maxWithdrawWeekInput.value = walletLimits.maxWithdrawPerWeek;
    if (currentWeekWithdrawInput) currentWeekWithdrawInput.value = walletLimits.currentWeekWithdrawn;

   
        await renderWalletHistory(document.getElementById('txList'));
  }

  // Highlight active bottom nav based on current page
  document.querySelectorAll(".bottom-nav .nav-item").forEach((item) => {
    const href = item.getAttribute("href");
    if (href === page) item.classList.add("active");
    else item.classList.remove("active");
  });
});
// ---------- Transaction history helpers ----------
function safeText(value) {
  const div = document.createElement('div');
  div.textContent = value == null ? '' : String(value);
  return div.innerHTML;
}

function txRowHtml(tx) {
  const type = String(tx.type || '');
  const isCredit = type === 'deposit';
  const when = tx.created_at
    ? new Date(tx.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : '';
  const label = type.charAt(0).toUpperCase() + type.slice(1);
  const amount = Number(tx.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
  return `
    <div class="tx-item">
      <div class="tx-meta">
        <div class="tx-name">${safeText(label)}</div>
        <div class="tx-time">${safeText(when)} · ${safeText(tx.status)}</div>
      </div>
      <div class="tx-amount ${isCredit ? 'credit' : 'debit'}">${isCredit ? '+' : '-'}₹${amount}</div>
    </div>`;
}

async function renderWalletHistory(el) {
  if (!el) return;
  if (!currentUser) {
    el.innerHTML = '<p class="text-muted">Login to see your transactions.</p>';
    return;
  }
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('id', { ascending: false })
    .limit(50);
  if (error) {
    console.error('Transactions error:', error);
    el.innerHTML = '<p class="text-muted">Unable to load transactions: ' + safeText(error.message) + '</p>';
    return;
  }
  el.innerHTML = data.length
    ? data.map(txRowHtml).join('')
    : '<p class="text-muted">No transactions yet.</p>';
}

async function openUserHistory(email) {
  const overlay = document.getElementById('userHistoryOverlay');
  const list = document.getElementById('userHistoryList');
  document.getElementById('userHistoryEmail').textContent = email;
  list.innerHTML = '<p class="text-muted">Loading...</p>';
  overlay.classList.remove('hidden');
  const { data, error } = await window.supabase.rpc('admin_user_transactions', { target_email: email });
  if (error) {
    list.innerHTML = '<p class="text-muted">Unable to load history.</p>';
    return;
  }
  list.innerHTML = data.length
    ? data.map(txRowHtml).join('')
    : '<p class="text-muted">No transactions yet.</p>';
}