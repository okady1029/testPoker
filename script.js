(() => {
  const newGameBtn = document.getElementById('newGameBtn');
  const nextBtn = document.getElementById('nextBtn');
  const showdownBtn = document.getElementById('showdownBtn');
  const stageEl = document.getElementById('stage');
  const deckCountEl = document.getElementById('deckCount');
  const resultEl = document.getElementById('result');
  const potEl = document.getElementById('pot');
  const youStackEl = document.getElementById('youStack');
  const cpuStackEl = document.getElementById('cpuStack');
  const amountInput = document.getElementById('amountInput');
  const checkBtn = document.getElementById('checkBtn');
  const betBtn = document.getElementById('betBtn');
  const callBtn = document.getElementById('callBtn');
  const raiseBtn = document.getElementById('raiseBtn');
  const foldBtn = document.getElementById('foldBtn');
  const youHandEl = document.getElementById('youHand');
  const cpuHandEl = document.getElementById('cpuHand');
  const commEl = document.getElementById('community');
  const youHandNameEl = document.getElementById('youHandName');
  const cpuHandNameEl = document.getElementById('cpuHandName');

  // 可用な絵柄（images配下）
  const DESIGNS = [
    { id: 'ebisu', name: '恵比寿', src: 'images/SEVEN GODS恵比寿PFP0.avif' },
    { id: 'juraku', name: '聚楽', src: 'images/SEVEN GODS聚楽PFP.avif' },
  ];
  const CARD_W = 220; // render size (will be scaled down by CSS)
  const CARD_H = 320;
  const RADIUS = 24;

  const SUITS = ['S','H','D','C'];
  const SUIT_TO_SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' };
  const SUIT_COLOR = { S: '#0d1328', H: '#e24b4b', D: '#e24b4b', C: '#0d1328' };
  const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
  const RANK_VALUE = Object.fromEntries(RANKS.map((r,i)=>[r,i+2]));

  const cache = new Map(); // key -> dataURL
  const imgBG = new Image();
  const designSelect = document.getElementById('designSelect');
  let currentDesign = (() => {
    const saved = localStorage.getItem('designId');
    return DESIGNS.find(d => d.id === saved) || DESIGNS[0];
  })();
  imgBG.src = currentDesign.src;

  let deck = [];
  let you = [];
  let cpu = [];
  let board = [];
  let stage = '準備中'; // 準備中, プリフロップ, フロップ, ターン, リバー, ショーダウン
  let revealCPU = false;

  // Betting state
  let stacks = { you: 1000, cpu: 1000 };
  let pot = 0;
  let streetBet = { you: 0, cpu: 0 };
  let currentToCall = 0;
  let turn = null; // 'you' | 'cpu'
  let bettingOpen = false;
  let lastActionWasCheck = false;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCardFront(ctx, rank, suit) {
    ctx.save();
    // Shadow
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    // Base
    roundRect(ctx, 12, 12, CARD_W-24, CARD_H-24, RADIUS);
    ctx.fillStyle = '#f9fbff';
    ctx.fill();
    ctx.restore();

    // Inner clip for artwork
    ctx.save();
    roundRect(ctx, 22, 22, CARD_W-44, CARD_H-44, RADIUS-6);
    ctx.clip();
    if (imgBG.complete) {
      // fit cover
      const iw = imgBG.naturalWidth || CARD_W;
      const ih = imgBG.naturalHeight || CARD_H;
      const boxW = CARD_W-44, boxH = CARD_H-44;
      const scale = Math.max(boxW/iw, boxH/ih);
      const dw = iw*scale, dh = ih*scale;
      ctx.globalAlpha = 0.15; // watermark
      ctx.drawImage(imgBG, (CARD_W-dw)/2, (CARD_H-dh)/2, dw, dh);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#eef2ff';
      ctx.fillRect(22,22,CARD_W-44,CARD_H-44);
    }
    ctx.restore();

    // Rank + suit
    const sym = SUIT_TO_SYMBOL[suit];
    const color = SUIT_COLOR[suit];
    ctx.fillStyle = color;
    ctx.font = '700 40px system-ui, -apple-system, Segoe UI, Roboto, "Segoe UI Symbol"';
    ctx.textBaseline = 'top';
    ctx.fillText(rank, 34, 28);
    ctx.fillText(sym, 36, 70);

    ctx.save();
    ctx.translate(CARD_W-34, CARD_H-28);
    ctx.rotate(Math.PI);
    ctx.fillText(rank, 0, 0);
    ctx.fillText(sym, 2, 42);
    ctx.restore();

    // Big suit in center
    ctx.fillStyle = color;
    ctx.font = '700 120px "Segoe UI Symbol", system-ui, -apple-system';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sym, CARD_W/2, CARD_H/2 + 10);
  }

  function drawCardBack(ctx) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    roundRect(ctx, 12, 12, CARD_W-24, CARD_H-24, RADIUS);
    ctx.fillStyle = '#0e1222';
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, 22, 22, CARD_W-44, CARD_H-44, RADIUS-6);
    ctx.clip();
    if (imgBG.complete) {
      const iw = imgBG.naturalWidth || CARD_W;
      const ih = imgBG.naturalHeight || CARD_H;
      const scale = Math.max((CARD_W-44)/iw, (CARD_H-44)/ih);
      const dw = iw*scale, dh = ih*scale;
      ctx.drawImage(imgBG, (CARD_W-dw)/2, (CARD_H-dh)/2, dw, dh);
    } else {
      ctx.fillStyle = '#1a2344';
      ctx.fillRect(22,22,CARD_W-44,CARD_H-44);
    }
    ctx.restore();
  }

  function getCardImage(rank, suit) {
    const key = `${rank}${suit}`;
    if (cache.has(key)) return cache.get(key);
    const cv = document.createElement('canvas');
    cv.width = CARD_W; cv.height = CARD_H;
    const ctx = cv.getContext('2d');
    drawCardFront(ctx, rank, suit);
    const url = cv.toDataURL('image/png');
    cache.set(key, url);
    return url;
  }
  function getBackImage() {
    const key = 'back';
    if (cache.has(key)) return cache.get(key);
    const cv = document.createElement('canvas');
    cv.width = CARD_W; cv.height = CARD_H;
    const ctx = cv.getContext('2d');
    drawCardBack(ctx);
    const url = cv.toDataURL('image/png');
    cache.set(key, url);
    return url;
  }

  function buildDeck() {
    const d = [];
    for (const s of SUITS) for (const r of RANKS) d.push({ r, s });
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  function draw(n=1) { return Array.from({length:n}, ()=>deck.pop()); }

  function setStage(s) { stage = s; stageEl.textContent = s; }
  function updateDeckCount() { deckCountEl.textContent = String(deck.length); }

  function renderHands() {
    youHandEl.innerHTML = '';
    cpuHandEl.innerHTML = '';
    for (let i=0;i<you.length;i++) youHandEl.appendChild(cardImg(you[i]));
    for (let i=0;i<cpu.length;i++) cpuHandEl.appendChild(cardImg(cpu[i], !revealCPU));
  }
  function renderBoard() {
    commEl.innerHTML = '';
    for (const c of board) commEl.appendChild(cardImg(c));
  }
  function renderStacks() {
    potEl.textContent = String(pot);
    youStackEl.textContent = String(stacks.you);
    cpuStackEl.textContent = String(stacks.cpu);
  }
  function cardImg(card, facedown=false) {
    const img = new Image();
    img.className = 'card';
    if (facedown) img.src = getBackImage();
    else img.src = getCardImage(card.r, card.s);
    img.alt = facedown? '裏面' : `${card.r}${SUIT_TO_SYMBOL[card.s]}`;
    img.addEventListener('click', () => {
      // Allow you to flip only your cards
      if (you.includes(card)) {
        img.src = img.src === getBackImage() ? getCardImage(card.r, card.s) : getBackImage();
      }
    });
    return img;
  }

  function newGame() {
    deck = buildDeck();
    board = []; you = []; cpu = [];
    revealCPU = false;
    resultEl.textContent = '';
    youHandNameEl.textContent = '';
    cpuHandNameEl.textContent = '';
    setStage('プリフロップ');
    // Deal 2 to each (alternating)
    you.push(...draw(1)); cpu.push(...draw(1));
    you.push(...draw(1)); cpu.push(...draw(1));
    renderHands();
    renderBoard();
    updateDeckCount();
    // reset betting
    pot = 0; streetBet = { you:0, cpu:0 }; currentToCall = 0;
    turn = 'you'; bettingOpen = true; lastActionWasCheck = false;
    renderStacks();
    updateActionButtons();
  }

  function next() {
    if (stage === 'プリフロップ') {
      // Burn 1, Flop 3
      draw(1); board.push(...draw(3));
      setStage('フロップ');
    } else if (stage === 'フロップ') {
      draw(1); board.push(...draw(1));
      setStage('ターン');
    } else if (stage === 'ターン') {
      draw(1); board.push(...draw(1));
      setStage('リバー');
    }
    renderBoard();
    updateDeckCount();
    // Reset street state when advancing streets
    streetBet = { you:0, cpu:0 }; currentToCall = 0; bettingOpen = true; lastActionWasCheck = false;
    turn = 'you';
    renderStacks();
    updateActionButtons();
  }

  function showdown() {
    if (stage === '準備中') return;
    revealCPU = true;
    renderHands();
    const youBest = bestHand(you.concat(board));
    const cpuBest = bestHand(cpu.concat(board));
    youHandNameEl.textContent = youBest.name;
    cpuHandNameEl.textContent = cpuBest.name;
    const cmp = compareRank(youBest.rank, cpuBest.rank);
    resultEl.textContent = cmp>0 ? 'あなたの勝ち' : cmp<0 ? 'CPUの勝ち' : '引き分け';
    setStage('ショーダウン');
    bettingOpen = false; turn = null; updateActionButtons();
  }

  // Hand evaluation via 5-of-7 combinations
  function compareRank(a,b) {
    for (let i=0;i<Math.max(a.length,b.length);i++) {
      const av = a[i] ?? 0, bv = b[i] ?? 0;
      if (av!==bv) return av-bv;
    }
    return 0;
  }

  function combos(arr, k) {
    const res=[]; const n=arr.length;
    const idx = Array.from({length:k}, (_,i)=>i);
    while (true) {
      res.push(idx.map(i=>arr[i]));
      let i=k-1;
      while (i>=0 && idx[i]===i+n-k) i--;
      if (i<0) break;
      idx[i]++;
      for (let j=i+1;j<k;j++) idx[j]=idx[j-1]+1;
    }
    return res;
  }

  function rank5(cards) { // 5 cards
    const ranks = cards.map(c=>RANK_VALUE[c.r]).sort((a,b)=>b-a);
    const suits = cards.map(c=>c.s);
    const counts = new Map();
    for (const v of ranks) counts.set(v,(counts.get(v)||0)+1);
    const byCountThenRank = Array.from(counts.entries()).sort((a,b)=>{
      if (b[1]!==a[1]) return b[1]-a[1];
      return b[0]-a[0];
    });
    const isFlush = new Set(suits).size===1;
    const uniqueRanks = [...new Set(ranks)];
    // Straight check (A can be low)
    let isStraight=false, highStraight=0;
    const seq = [...uniqueRanks].sort((a,b)=>a-b);
    for (let i=0;i<=seq.length-5;i++) {
      const s1 = seq.slice(i,i+5);
      if (s1[4]-s1[0]===4 && new Set(s1).size===5) { isStraight=true; highStraight=s1[4]; }
    }
    // Wheel A-2-3-4-5
    if (!isStraight && seq.includes(14) && seq.includes(5) && seq.includes(4) && seq.includes(3) && seq.includes(2)) {
      isStraight = true; highStraight = 5;
    }

    if (isStraight && isFlush) return { cat:8, kick:[highStraight] };
    if (byCountThenRank[0][1]===4) {
      const four=byCountThenRank[0][0];
      const kicker = byCountThenRank.find(x=>x[0]!==four)[0];
      return { cat:7, kick:[four, kicker] };
    }
    if (byCountThenRank[0][1]===3 && byCountThenRank[1][1]===2) return { cat:6, kick:[byCountThenRank[0][0], byCountThenRank[1][0]] };
    if (isFlush) return { cat:5, kick:ranks };
    if (isStraight) return { cat:4, kick:[highStraight] };
    if (byCountThenRank[0][1]===3) {
      const trips=byCountThenRank[0][0];
      const kickers = ranks.filter(v=>v!==trips);
      return { cat:3, kick:[trips, ...kickers] };
    }
    if (byCountThenRank[0][1]===2 && byCountThenRank[1][1]===2) {
      const p1=byCountThenRank[0][0], p2=byCountThenRank[1][0];
      const kicker = ranks.find(v=>v!==p1 && v!==p2);
      return { cat:2, kick:[Math.max(p1,p2), Math.min(p1,p2), kicker] };
    }
    if (byCountThenRank[0][1]===2) {
      const pair=byCountThenRank[0][0];
      const kickers = ranks.filter(v=>v!==pair);
      return { cat:1, kick:[pair, ...kickers] };
    }
    return { cat:0, kick:ranks };
  }

  function bestHand(seven) {
    let best=null, bestRank=null;
    for (const c5 of combos(seven,5)) {
      const r = rank5(c5);
      const tuple = [r.cat, ...r.kick];
      if (!bestRank || compareRank(tuple, bestRank)>0) {
        bestRank = tuple; best = { cards:c5, r };
      }
    }
    return { rank: bestRank, name: handName(best.r) };
  }

  function handName(r) {
    switch (r.cat) {
      case 8: return 'ストレートフラッシュ';
      case 7: return 'フォーカード';
      case 6: return 'フルハウス';
      case 5: return 'フラッシュ';
      case 4: return 'ストレート';
      case 3: return 'スリーカード';
      case 2: return 'ツーペア';
      case 1: return 'ワンペア';
      default: return 'ハイカード';
    }
  }

  function ensureImagesReady() {
    return new Promise(resolve => {
      if (imgBG.complete) return resolve();
      imgBG.onload = () => resolve();
      imgBG.onerror = () => resolve();
    });
  }

  async function init() {
    // 絵柄セレクタを初期化
    if (designSelect) {
      designSelect.innerHTML = '';
      for (const d of DESIGNS) {
        const opt = document.createElement('option');
        opt.value = d.id; opt.textContent = d.name;
        if (d.id === currentDesign.id) opt.selected = true;
        designSelect.appendChild(opt);
      }
      designSelect.addEventListener('change', async () => {
        const next = DESIGNS.find(d => d.id === designSelect.value) || DESIGNS[0];
        if (next.id === currentDesign.id) return;
        currentDesign = next;
        localStorage.setItem('designId', currentDesign.id);
        cache.clear();
        imgBG.src = currentDesign.src;
        await ensureImagesReady();
        renderHands();
        renderBoard();
      });
    }

    await ensureImagesReady();
    newGameBtn.addEventListener('click', newGame);
    nextBtn.addEventListener('click', next);
    showdownBtn.addEventListener('click', showdown);
    checkBtn.addEventListener('click', onCheck);
    betBtn.addEventListener('click', onBet);
    callBtn.addEventListener('click', onCall);
    raiseBtn.addEventListener('click', onRaise);
    foldBtn.addEventListener('click', onFold);
    setStage('準備中');
    updateActionButtons();
  }

  init();

  // ===== Betting logic =====
  const MIN_BET = 10;
  function clampBet(p, amt) { return Math.max(1, Math.min(amt|0, stacks[p])); }
  function commitChips(p, amt) {
    const put = clampBet(p, amt);
    stacks[p] -= put; pot += put; streetBet[p] += put;
    currentToCall = Math.max(streetBet.you, streetBet.cpu);
    renderStacks();
  }
  function canNextStreet() {
    // both checked with no bet, or equalized after bet
    const equalized = streetBet.you === streetBet.cpu;
    return equalized && (!bettingOpen || lastActionWasCheck);
  }
  function updateActionButtons() {
    const yourTurn = bettingOpen && turn === 'you';
    const needToCall = Math.max(0, currentToCall - streetBet.you);
    const canCheck = yourTurn && needToCall === 0;
    const canBet = yourTurn && needToCall === 0 && stacks.you > 0;
    const canCall = yourTurn && needToCall > 0 && stacks.you > 0;
    const canRaise = yourTurn && needToCall > 0 && stacks.you > 0;
    const canFold = yourTurn && needToCall > 0;
    checkBtn.disabled = !canCheck;
    betBtn.disabled = !canBet;
    callBtn.disabled = !canCall;
    raiseBtn.disabled = !canRaise;
    foldBtn.disabled = !canFold;
    nextBtn.disabled = !canNextStreet() || stage === 'ショーダウン';
  }
  function endHand(winner) {
    resultEl.textContent = winner === 'you' ? 'あなたの勝ち（フォールド）' : 'CPUの勝ち（フォールド）';
    stacks[winner] += pot; pot = 0; renderStacks();
    bettingOpen = false; turn = null; updateActionButtons();
  }
  function onCheck() {
    if (turn !== 'you') return;
    if (currentToCall - streetBet.you > 0) return;
    if (lastActionWasCheck) { bettingOpen = false; } else { lastActionWasCheck = true; }
    turn = 'cpu'; updateActionButtons();
    setTimeout(cpuAct, 600);
  }
  function onBet() {
    if (turn !== 'you') return;
    if (currentToCall - streetBet.you > 0) return;
    const amt = Math.max(MIN_BET, Number(amountInput.value) | 0);
    commitChips('you', amt);
    lastActionWasCheck = false;
    turn = 'cpu'; updateActionButtons();
    setTimeout(cpuAct, 600);
  }
  function onCall() {
    if (turn !== 'you') return;
    const need = Math.max(0, currentToCall - streetBet.you);
    if (need <= 0) return;
    commitChips('you', need);
    // round closed when equalized
    bettingOpen = false; lastActionWasCheck = false;
    turn = 'cpu'; updateActionButtons();
    setTimeout(cpuAct, 400); // cpu will just pass turn back to enable Next
  }
  function onRaise() {
    if (turn !== 'you') return;
    const need = Math.max(0, currentToCall - streetBet.you);
    if (need <= 0) return;
    const add = Math.max(MIN_BET, Number(amountInput.value) | 0);
    commitChips('you', need + add);
    lastActionWasCheck = false;
    turn = 'cpu'; updateActionButtons();
    setTimeout(cpuAct, 600);
  }
  function onFold() {
    if (turn !== 'you') return;
    endHand('cpu');
  }

  function cpuAct() {
    if (!bettingOpen && streetBet.you === streetBet.cpu) {
      // betting closed, hand continues; just enable Next
      turn = null; updateActionButtons(); return;
    }
    if (turn !== 'cpu') return;
    const need = Math.max(0, currentToCall - streetBet.cpu);
    const cat = bestHand(cpu.concat(board)).rank[0];
    // Simple policy
    if (need > 0) {
      if (cat >= 1 || need <= Math.max(10, Math.floor(pot * 0.25))) {
        // call
        commitChips('cpu', need);
        bettingOpen = false; lastActionWasCheck = false; turn = null; updateActionButtons();
        return;
      } else {
        // fold
        endHand('you');
        return;
      }
    } else {
      // no bet to call
      if (cat >= 2 && stacks.cpu > 0) {
        // value bet small
        const amt = Math.min(stacks.cpu, Math.max(MIN_BET, Math.floor((pot||20) * 0.5)));
        commitChips('cpu', amt);
        lastActionWasCheck = false; turn = 'you'; updateActionButtons(); return;
      } else {
        if (lastActionWasCheck) { bettingOpen = false; turn = null; updateActionButtons(); return; }
        lastActionWasCheck = true; turn = 'you'; updateActionButtons(); return;
      }
    }
  }
})();
