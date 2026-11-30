/* ========================================
   COIN PREDICTION — Coin Detail Page
   ======================================== */

// Read ?coin=META from URL
function getUrlParam(name) {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get(name);
}

// Coin data map
const coinData = {
  META: {
    name: 'META COIN',
    symbol: 'META',
    logo: 'assets/meta_20261129_172821_0000.png',
    price: 109245.50,
    change: '+2.4%',
    tradeId: 'META-2026-08841'
  },
  ALPHA: {
    name: 'ALPHA COIN',
    symbol: 'ALPHA',
    logo: 'assets/alfa_20261129_173758_0000.png',
    price: 3412.80,
    change: '-0.8%',
    tradeId: 'ALPHA-2026-09123'
  }
};

document.addEventListener("DOMContentLoaded", async () => {
  // Init auth UI (login/register state)
  await initAuth();

  const coinParam = getUrlParam('coin');
  const data = coinParam && coinData[coinParam] ? coinData[coinParam] : coinData.META;

  // Populate header
  const logoImg = document.getElementById('detailLogo');
  const symbolEl = document.getElementById('detailSymbol');
  const nameEl = document.getElementById('detailName');

  if (logoImg) logoImg.src = data.logo;
  if (symbolEl) symbolEl.textContent = data.symbol;
  if (nameEl) nameEl.textContent = data.name;

  // Populate trade id badge
  const tradeIdEl = document.getElementById('detailTradeId');
  if (tradeIdEl) tradeIdEl.textContent = data.tradeId;

  // Direction button actions
  const btnDown = document.getElementById('btnDown');
  const btnStable = document.getElementById('btnStable');
  const btnUp = document.getElementById('btnUp');

  function placeBet(direction) {
    const betAmt = document.getElementById('betAmount');
    const amt = Number(betAmt ? betAmt.value : 0) || 0;
    if (amt > 0) {
      alert(`Bet placed: ${amt} USDT on ${data.name} — ${direction}`);
    } else {
      alert('Please enter a bet amount first.');
    }
  }

  if (btnDown) btnDown.addEventListener('click', () => placeBet('down'));
  if (btnStable) btnStable.addEventListener('click', () => placeBet('stable'));
  if (btnUp) btnUp.addEventListener('click', () => placeBet('up'));
});
