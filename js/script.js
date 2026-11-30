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

  // ---------- Coin tap → open coin detail ----------
  const coinCards = document.querySelectorAll('.coin-card');
  const coinDetailSection = document.getElementById('coinDetailSection');
  const closeCoinDetail = document.getElementById('closeCoinDetail');

  coinCards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return; // let the link handle navigation
      const coinName = card.getAttribute('data-coin');
      const symbol = card.getAttribute('data-symbol');
      const price = card.getAttribute('data-price');
      const change = card.getAttribute('data-change');
      openCoinDetail(coinName, symbol, price, change);
    });
  });

  function openCoinDetail(name, symbol, price, change) {
    const title = document.querySelector('#coinDetailSection .coin-detail-name');
    const symbolEl = document.querySelector('#coinDetailSection .coin-detail-symbol');
    const detail = document.getElementById('coinDetailSection');
    if (title) title.textContent = name;
    if (symbolEl) symbolEl.textContent = symbol;
    if (detail) detail.classList.remove('hidden');
  }

  if (closeCoinDetail) {
    closeCoinDetail.addEventListener('click', () => {
      coinDetailSection.classList.add('hidden');
    });
  }

  // Close on outside click
  coinDetailSection?.addEventListener('click', (e) => {
    if (e.target === coinDetailSection) {
      coinDetailSection.classList.add('hidden');
    }
  });

  // Highlight active bottom nav based on current page
  const page = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".bottom-nav .nav-item").forEach((item) => {
    const href = item.getAttribute("href");
    if (href === page) item.classList.add("active");
    else item.classList.remove("active");
  });
});
