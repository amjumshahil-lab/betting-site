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

  // If no supabase table configured, use localStorage fallback
  if (!supabase || !supabase.from) {
    const stored = localStorage.getItem('user_balance');
    balance = stored ? Number(stored) : 0;
  } else if (currentUser) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('balance')
        .eq('id', currentUser.id)
        .single();

      if (!error && data) {
        balance = Number(data.balance) || 0;
      } else {
        // Fall back to localStorage if table query fails
        const stored = localStorage.getItem('user_balance');
        balance = stored ? Number(stored) : 0;
      }
    } catch (err) {
      // Table doesn't exist or other error - use localStorage fallback
      const stored = localStorage.getItem('user_balance');
      balance = stored ? Number(stored) : 0;
    }
  } else {
    balance = 0;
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
      if (!isNaN(amt) && amt > 0) {
        // Fetch current balance with fallback to localStorage
        let curBal = 0;
        if (currentUser && supabase && supabase.from) {
          try {
            const { data, error } = await supabase
              .from('profiles')
              .select('balance')
              .eq('id', currentUser.id)
              .single();
            if (!error && data) {
              curBal = Number(data.balance) || 0;
            }
          } catch (err) {
            // Table may not exist, fall back to localStorage
          }
        }
        const storedBal = localStorage.getItem('user_balance');
        if (storedBal) {
          curBal = Number(storedBal);
        }

        const newBal = curBal + amt;

        // Try to update Supabase profiles table, but don't fail if it doesn't exist
        if (supabase && supabase.from && currentUser) {
          try {
            const { error } = await supabase
              .from('profiles')
              .update({ balance: newBal })
              .eq('id', currentUser.id);
            if (!error) {
              // Save to localStorage too for offline support
              localStorage.setItem('user_balance', newBal.toString());
            }
          } catch (err) {
            // Ignore - localStorage save is sufficient
          }
        }

        // Always save to localStorage as backup
        localStorage.setItem('user_balance', newBal.toString());

        await updateBalance();
        addForm.reset();
        closeAddModal();
      }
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

  if (wdBtn) wdBtn.addEventListener("click", (e) => {
    e.preventDefault();
    if (!requireLogin()) return;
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
      const amt = parseFloat(document.getElementById("withdrawAmount").value);
      if (!isNaN(amt) && amt > 0) {
        // Fetch current balance with fallback to localStorage
        let curBal = 0;
        if (currentUser && supabase && supabase.from) {
          try {
            const { data, error } = await supabase
              .from('profiles')
              .select('balance')
              .eq('id', currentUser.id)
              .single();
            if (!error && data) {
              curBal = Number(data.balance) || 0;
            }
          } catch (err) {
            // Table may not exist, fall back to localStorage
          }
        }
        const storedBal = localStorage.getItem('user_balance');
        if (storedBal) {
          curBal = Math.max(curBal, Number(storedBal));
        }

        if (amt > curBal) {
          alert("Insufficient balance");
          return;
        }

        const newBal = curBal - amt;

        // Try to update Supabase profiles table, but don't fail if it doesn't exist
        if (supabase && supabase.from && currentUser) {
          try {
            const { error } = await supabase
              .from('profiles')
              .update({ balance: newBal })
              .eq('id', currentUser.id);
            if (!error) {
              // Save to localStorage too for offline support
              localStorage.setItem('user_balance', newBal.toString());
            }
          } catch (err) {
            // Ignore - localStorage save is sufficient
          }
        }

        // Always save to localStorage as backup
        localStorage.setItem('user_balance', newBal.toString());

        await updateBalance();
        wdForm.reset();
        closeWdModal();
      }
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
adminWalletBtn.addEventListener('click', () => {
    adminWalletOverlay.classList.remove('hidden');
});

// Close Wallet overlay
document.getElementById('closeAdminWalletOverlay')
.addEventListener('click', () => {
    adminWalletOverlay.classList.add('hidden');
});

// Open Limits
walletMenuLimits.addEventListener('click', () => {

    // Load previously saved limits
    const limits = loadWalletLimits();

    document.getElementById('adminMinDeposit').value = limits.minDeposit;
    document.getElementById('adminMaxDeposit').value = limits.maxDeposit;

    document.getElementById('adminMinWithdraw').value = limits.minWithdraw;
    document.getElementById('adminMaxWithdraw').value = limits.maxWithdraw;

    document.getElementById('adminMaxWithdrawWeek').value = limits.maxWithdrawPerWeek;

    

    adminWalletOverlay.classList.add('hidden');

    adminLimitsOverlay.classList.remove('hidden');

});

// Open Accounts
walletMenuAccounts.addEventListener('click', () => {

    adminWalletOverlay.classList.add('hidden');

    adminAccountsOverlay.classList.remove('hidden');

});

// Close Limits
document.getElementById('closeAdminLimitsOverlay')
.addEventListener('click', () => {
    adminLimitsOverlay.classList.add('hidden');
});

// Close Accounts
document.getElementById('closeAdminAccountsOverlay')
.addEventListener('click', () => {
    adminAccountsOverlay.classList.add('hidden');
});

    // ---------- SAVE WALLET LIMITS ----------

document.getElementById('saveWalletSettings')
.addEventListener('click', () => {

    const limits = {

        minDeposit: Number(document.getElementById('adminMinDeposit').value),

        maxDeposit: Number(document.getElementById('adminMaxDeposit').value),

        minWithdraw: Number(document.getElementById('adminMinWithdraw').value),

        maxWithdraw: Number(document.getElementById('adminMaxWithdraw').value),

        maxWithdrawPerWeek: Number(document.getElementById('adminMaxWithdrawWeek').value),

        currentWeekWithdrawn: loadWalletLimits().currentWeekWithdrawn

    };

    // Validate amounts
    if (Object.values(limits).some(value => !Number.isFinite(value) || value < 0)) {
        alert('Please enter valid amounts.');
        return;
    }

    if (limits.minDeposit > limits.maxDeposit ||
        limits.minWithdraw > limits.maxWithdraw) {
        alert('Minimum limit cannot exceed maximum limit.');
        return;
    }

    // Save settings
    saveWalletLimits(limits);

    alert('Wallet settings saved successfully!');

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

    let selectedUserEmail = '';
    let selectedUserCurrentBalance = 0;
const searchUsers = document.getElementById('searchUsers');

if (searchUsers) {
  searchUsers.addEventListener('input', () => {
    renderUsersList();
  });
}
    if (manageUsersBtn && manageUsersOverlay) {
      manageUsersBtn.addEventListener('click', () => {
        renderUsersList();
        manageUsersOverlay.classList.remove('hidden');
      });
    }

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

    function renderUsersList() {
      if (!usersListItems) return;
   const searchTerm = document.getElementById('searchUsers')?.value.trim().toLowerCase() || '';

const filteredUsers = demoUsers.filter(user =>
  user.email.toLowerCase().includes(searchTerm)
);

usersListItems.innerHTML = filteredUsers.map((user) => `
    <div class="user-row" data-email="${user.email}">

      <div class="user-info">
        <div class="user-email">${user.email}</div>
      </div>

      <div class="user-balance">
        ₹${user.balance.toLocaleString('en-IN', {
          minimumFractionDigits: 2
        })}
      </div>

      <div class="user-actions">
        <button class="gear-btn" data-email="${user.email}">⚙</button>
      </div>

    </div>
`).join('');   

      if (totalUsersCount) totalUsersCount.textContent = demoUsers.length;

      // Gear button click handlers
document.querySelectorAll('.gear-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
        e.stopPropagation();

        const email = btn.getAttribute('data-email');
        const user = demoUsers.find(u => u.email === email);
        if (!user) return;

        selectedUserEmail = user.email;
        selectedUserCurrentBalance = user.balance;

        // Remove existing dropdown
        const existing = document.getElementById('gearDropdown');
        if (existing) {
            existing.remove();
            return;
        }

        // Create dropdown menu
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

        // Close menu when clicking outside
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

} // CLOSE renderUsersList()
    
    const addMoneyOverlay = document.getElementById('addMoneyToUserOverlay');
    const addMoneyUserName = document.getElementById('addMoneyUserName');
    const addMoneyAmount = document.getElementById('addMoneyAmount');
    const addMoneyCurrentBalance = document.getElementById('addMoneyCurrentBalance');
    const cancelAddMoney = document.getElementById('cancelAddMoneyToUser');
    const confirmAddMoney = document.getElementById('confirmAddMoneyToUser');

    function openAddMoneyToUser(user) {
      if (addMoneyOverlay) addMoneyOverlay.classList.remove('hidden');
      if (addMoneyUserName) addMoneyUserName.value = user.name + ' (' + user.email + ')';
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
      confirmAddMoney.addEventListener('click', () => {
        const amt = parseFloat(addMoneyAmount.value);
        if (!isNaN(amt) && amt > 0) {
          const newBal = selectedUserCurrentBalance + amt;
          selectedUserCurrentBalance = newBal;
          const user = realUsers.find(u => u.email === selectedUserEmail);
          if (user) user.balance = newBal;
          alert('₹' + amt.toLocaleString('en-IN') + ' added to ' + selectedUserEmail + '. New balance: ₹' + newBal.toLocaleString('en-IN', {minimumFractionDigits:2}));
          addMoneyOverlay.classList.add('hidden');
          renderUsersList();
        } else {
          alert('Please enter a valid amount');
        }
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

    // Transaction history demo data
    const walletHistory = [
      { name: 'Deposit', time: '2 hours ago', amount: 5000, type: 'credit' },
      { name: 'Withdraw', time: '5 hours ago', amount: -1200, type: 'debit' },
      { name: 'Deposit', time: '1 day ago', amount: 2000, type: 'credit' },
      { name: 'Withdraw', time: '2 days ago', amount: -800, type: 'debit' },
      { name: 'Deposit', time: '3 days ago', amount: 3000, type: 'credit' },
      { name: 'Withdraw', time: '4 days ago', amount: -500, type: 'debit' },
    ];

    const txList = document.getElementById('txList');
    if (txList) {
      txList.innerHTML = walletHistory.map((tx) => {
        const sign = tx.type === 'credit' ? '+' : '-';
        return `
          <div class="tx-item">
            <div class="tx-meta">
              <div class="tx-name">${tx.name}</div>
              <div class="tx-time">${tx.time}</div>
            </div>
            <div class="tx-amount ${tx.type}">${sign}₹${Math.abs(tx.amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</div>
          </div>
        `;
      }).join('');
    }
  }

  // Highlight active bottom nav based on current page
  document.querySelectorAll(".bottom-nav .nav-item").forEach((item) => {
    const href = item.getAttribute("href");
    if (href === page) item.classList.add("active");
    else item.classList.remove("active");
  });
});
