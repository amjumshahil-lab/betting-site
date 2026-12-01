/* ========================================
   COIN PREDICTION — Supabase Auth + Wallet
   ======================================== */

let currentUser = null;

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
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + window.location.pathname
    }
  });
  if (error) alert(error.message);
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

async function updateBalance() {
  const els = document.querySelectorAll("#balanceValue, #availBalance");
  if (els.length === 0) return;

  if (currentUser) {
    const { data, error } = await supabase
      .from('profiles')
      .select('balance')
      .eq('id', currentUser.id)
      .single();

    if (!error && data) {
      balance = Number(data.balance) || 0;
    } else {
      balance = 0;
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
    alert("Please login with Google to add or withdraw money");
    return false;
  }
  return true;
}

// ---------- Page load ----------
document.addEventListener("DOMContentLoaded", async () => {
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
        // Fetch current balance, then update
        const { data: prof } = await supabase
          .from('profiles')
          .select('balance')
          .eq('id', currentUser.id)
          .single();

        const newBal = (Number(prof?.balance) || 0) + amt;

        const { error } = await supabase
          .from('profiles')
          .update({ balance: newBal })
          .eq('id', currentUser.id);

        if (!error) {
          await updateBalance();
          addForm.reset();
          closeAddModal();
        } else {
          alert(error.message || "Failed to add money");
        }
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
        // Fetch current balance, then update
        const { data: prof } = await supabase
          .from('profiles')
          .select('balance')
          .eq('id', currentUser.id)
          .single();

        const curBal = Number(prof?.balance) || 0;
        if (amt > curBal) {
          alert("Insufficient balance");
          return;
        }

        const newBal = curBal - amt;

        const { error } = await supabase
          .from('profiles')
          .update({ balance: newBal })
          .eq('id', currentUser.id);

        if (!error) {
          await updateBalance();
          wdForm.reset();
          closeWdModal();
        } else {
          alert(error.message || "Failed to withdraw");
        }
      } else if (amt > balance) {
        alert("Insufficient balance");
      }
    });
  }

  // ---------- Coin tap → open full-screen detail ----------
  const coinCards = document.querySelectorAll('.coin-card');
  const coinDetailOverlay = document.getElementById('coinDetailOverlay');
  const closeCoinDetail = document.getElementById('closeCoinDetail');

  coinCards.forEach((card) => {
    card.addEventListener('click', () => {
      const coinName = card.getAttribute('data-coin');
      const symbol = card.getAttribute('data-symbol');
      const price = card.getAttribute('data-price');
      const change = card.getAttribute('data-change');
      openCoinDetail(coinName, symbol, price, change);
    });
  });

  function openCoinDetail(name, symbol, price, change) {
    const title = document.querySelector('#coinDetailOverlay .coin-detail-name');
    const symbolEl = document.querySelector('#coinDetailOverlay .coin-detail-symbol');
    const detail = document.getElementById('coinDetailOverlay');
    if (title) title.textContent = name;
    if (symbolEl) symbolEl.textContent = symbol;
    if (detail) detail.classList.remove('hidden');
  }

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
  const page = window.location.pathname.split("/").pop() || "index.html";

  if (page === 'admin.html') {
    const manageUsersBtn = document.querySelector('.admin-btn');
    const manageUsersOverlay = document.getElementById('manageUsersOverlay');
    const closeManageUsersOverlay = document.getElementById('closeManageUsersOverlay');
    const usersListItems = document.getElementById('usersListItems');
    const totalUsersCount = document.getElementById('totalUsersCount');

    // Demo users data (registered Google accounts)
    const demoUsers = [
      { name: 'Rahul Sharma', email: 'rahul.sharma@gmail.com', avatar: 'RS', balance: 12500.00 },
      { name: 'Priya Patel', email: 'priya.patel@gmail.com', avatar: 'PP', balance: 5400.50 },
      { name: 'Amit Singh', email: 'amit.singh@gmail.com', avatar: 'AS', balance: 8900.00 },
      { name: 'Neha Gupta', email: 'neha.gupta@gmail.com', avatar: 'NG', balance: 2300.75 },
      { name: 'Vikram Rao', email: 'vikram.rao@gmail.com', avatar: 'VR', balance: 15600.00 },
      { name: 'Sanya Mehta', email: 'sanya.mehta@gmail.com', avatar: 'SM', balance: 3200.00 },
      { name: 'Karan Verma', email: 'karan.verma@gmail.com', avatar: 'KV', balance: 7800.00 },
      { name: 'Pooja Nair', email: 'pooja.nair@gmail.com', avatar: 'PN', balance: 4100.25 },
    ];

    let selectedUserEmail = '';
    let selectedUserCurrentBalance = 0;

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
      usersListItems.innerHTML = demoUsers.map((user) => `
        <div class="user-row" data-email="${user.email}">
          <div class="user-avatar">${user.avatar}</div>
          <div class="user-info">
            <div class="user-name">${user.name}</div>
            <div class="user-email">${user.email}</div>
          </div>
          <div class="user-balance">₹${user.balance.toLocaleString('en-IN', {minimumFractionDigits:2})}</div>
          <div class="user-actions">
            <button class="gear-btn" data-email="${user.email}" title="Options">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09a1.65 1.65 0 0 0-1.82-.33l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1.51-1 2 2 0 0 1 2-2 2 2 0 0 1 2 2h.09a1.65 1.65 0 0 0 1.51 1l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1 .33 1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51l.06.06a2 2 0 0 1-.02 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1-1.49l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 .33 1.82z"></path></svg>
            </button>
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

          // Position dropdown near button
          const dropdown = document.getElementById('gearDropdown');
          if (dropdown) dropdown.remove();

          const gearDropdown = document.createElement('div');
          gearDropdown.id = 'gearDropdown';
          gearDropdown.className = 'gear-dropdown';
          gearDropdown.innerHTML = `
            <div class="gear-dropdown-item" data-action="wallet">Wallet</div>
            <div class="gear-dropdown-item" data-action="addmoney">Add money</div>
          `;

          // Position below button
          const rect = btn.getBoundingClientRect();
          gearDropdown.style.left = (rect.right - gearDropdown.offsetWidth) + 'px';
          gearDropdown.style.top = (rect.bottom + 8) + 'px';

          document.body.appendChild(gearDropdown);

          gearDropdown.querySelectorAll('.gear-dropdown-item').forEach((item) => {
            item.addEventListener('click', (ev) => {
              ev.stopPropagation();
              const action = item.getAttribute('data-action');
              gearDropdown.remove();
              if (action === 'wallet') {
                alert(`View wallet for ${user.name} (${user.email}): ₹${user.balance.toLocaleString('en-IN')} balance`);
              } else if (action === 'addmoney') {
                openAddMoneyToUser(user);
              }
            });
          });

          // Close dropdown on outside click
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

    // Add money to user modal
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
          // Update demoUsers array
          const user = demoUsers.find(u => u.email === selectedUserEmail);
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

    // Demo limits (in real app these come from backend)
    const walletLimits = {
      minDeposit: 10,
      maxDeposit: 50000,
      minWithdraw: 100,
      maxWithdraw: 25000,
      maxWithdrawPerWeek: 50000,
      currentWeekWithdrawn: 12500
    };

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
