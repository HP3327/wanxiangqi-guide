/* ==========================================================================
   本命棋手 · app.js
   Vanilla JS SPA · hash routing · zero dependencies
   ========================================================================== */
(function () {
  'use strict';

  const DATA = window.WXQ;
  const P = DATA.players;
  const F = DATA.families;
  const FAM_ORDER = DATA.familyOrder;
  const QUIZ = DATA.quiz.questions;
  const WEIGHTS = DATA.quiz.weights;
  const MAX_SCORE = WEIGHTS.reduce((a, b) => a + b, 0);
  const PIDS = Object.keys(P);
  const ROSTER_ORDER = PIDS.slice().sort((a, b) => (P[b].seed || 0) - (P[a].seed || 0));
  const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const STAT_LABELS = ['运营', '操作', '爆发', '稳定', '整活'];
  const STORE = 'wxq_benming_v1';
  const LINEUP_INDEX = {};

  document.documentElement.classList.add('js');

  /* ------------------------------ helpers ------------------------------ */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const round1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const pctText = (n) => Math.round(n) + '%';
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const pad2 = (n) => String(n).padStart(2, '0');
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const familyOf = (p) => F[p.family] || { name: '未知棋风', color: '#6F675C' };
  const campColor = (c) => (DATA.camps && DATA.camps[c]) || '#6F675C';
  const fmtUse = (n) => { if (n >= 10000) { const v = n / 10000; return (v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')) + '万'; } return String(n); };
  const isFinePointer = () => window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cnDay = (n) => CN_NUM[n] || String(n);

  const SVG = {
    arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowDown: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    arrowSm: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
    search: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    star: '<svg class="tk-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.8c.5 5.9 4.3 9.7 10.2 10.2-5.9.5-9.7 4.3-10.2 10.2C11.5 16.3 7.7 12.5 1.8 12 7.7 11.5 11.5 7.7 12 1.8Z"/></svg>',
    spark: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.4 5.3 4.3 9.1 10 9.8-5.7.7-9.6 4.5-10 10.2-.4-5.7-4.3-9.5-10-10.2C7.7 11.1 11.6 7.3 12 2Z"/></svg>',
    download: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  };

  Object.keys(P).forEach((pid) => { P[pid].lineups.forEach((L) => { LINEUP_INDEX[L.id] = { L, p: P[pid], pid }; }); });

  /* ------------------------------ state ------------------------------ */
  function defaultState() {
    return { resultId: null, answers: [], quizActive: false, revealPending: false, shareMade: false, fortune: null, votes: { date: todayStr(), used: 0, counts: {} } };
  }
  function loadState() {
    let s = defaultState();
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const parsed = JSON.parse(raw);
        s = Object.assign(s, parsed || {});
      }
    } catch (e) { s = defaultState(); }
    s.answers = Array.isArray(s.answers) ? s.answers.filter((n) => Number.isInteger(n) && n >= 0 && n < 4).slice(0, QUIZ.length) : [];
    s.votes = s.votes && typeof s.votes === 'object' ? s.votes : { date: todayStr(), used: 0, counts: {} };
    if (s.votes.date !== todayStr()) s.votes = { date: todayStr(), used: 0, counts: {} };
    s.votes.counts = s.votes.counts && typeof s.votes.counts === 'object' ? s.votes.counts : {};
    s.votes.used = clamp(Number(s.votes.used) || 0, 0, 3);
    if (!s.resultId || !P[s.resultId]) s.resultId = null;
    if (s.resultId && s.answers.length < QUIZ.length) { s.answers = P[s.resultId].ideal.slice(); }
    return s;
  }
  let state = loadState();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode */ } }
  function ensureToday() {
    if (!state.votes || state.votes.date !== todayStr()) { state.votes = { date: todayStr(), used: 0, counts: {} }; save(); }
    if (state.fortune && state.fortune.date !== todayStr()) { state.fortune = null; save(); }
  }

  let activeRoute = 'home';
  let homeTimer = null;
  let homeIdx = 0;
  let lastFocus = null;
  let fxToken = 0;
  let toastTimer = null;
  let modalMode = null;

  const roster = {
    family: 'all', q: '', view: 'cards', compare: [],
    showAllBoard: false, boardJust: null,
    pair: { a: null, b: null }, pickFor: null,
    fortune: { id: null, drawn: false },
  };

  /* ------------------------------ scoring ------------------------------ */
  function scoreFor(pid, answers) {
    const v = P[pid].ideal;
    let s = 0;
    for (let i = 0; i < QUIZ.length; i++) if (answers[i] === v[i]) s += WEIGHTS[i];
    return s;
  }
  function pctOf(score) { return Math.round(72 + 26 * (score / MAX_SCORE)); }
  function rankPlayers(answers) {
    const ans = answers || state.answers;
    return PIDS.map((id, idx) => {
      const score = scoreFor(id, ans);
      return { id, idx, score, pct: pctOf(score) };
    }).sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
  }
  function pairInfo(a, b) {
    const pa = P[a], pb = P[b];
    if (a === b) {
      return { pct: 100, verdict: '自己和自己，最合拍', reason: '你就是自己的最佳搭子：一个敢想，一个敢跟，连上头都同步。建议双排开两个号——快乐双份，锅也双份。', tags: ['灵魂同频', '双倍快乐', '建议锁死'], kind: 'self' };
    }
    let sim = 0;
    for (let i = 0; i < QUIZ.length; i++) if (pa.ideal[i] === pb.ideal[i]) sim++;
    const isBest = pa.bestWith === b || pb.bestWith === a;
    const isRival = pa.rival === b || pb.rival === a;
    if (isBest) {
      const pct = Math.min(99, 88 + sim * 2);
      const reason = pa.bestWith === b ? pa.bestReason : pb.bestReason;
      return { pct, verdict: '天作之合，建议直接绑死', reason, tags: ['灵魂搭子', '一个敢想一个敢跟', '上分双人组'], kind: 'best' };
    }
    if (isRival) {
      const pct = Math.max(36, 46 + sim * 5);
      const reason = pa.rival === b ? pa.rivalReason : pb.rivalReason;
      return { pct, verdict: '相爱相杀，适合互相伤害', reason, tags: ['命中克星', '越吵越有梗', '建议互相观战'], kind: 'rival' };
    }
    const pct = Math.min(95, Math.round(56 + sim * 5.2));
    let verdict, reason;
    if (pct >= 84) {
      verdict = '默契在线，能玩到一块儿';
      reason = '你们的脑回路高度重合：都想抢节奏、都想养大哥，连上头的时间点都差不多。唯一的问题是——来牌的时候记得让着点对方。';
    } else if (pct >= 70) {
      verdict = '互补搭子，一个冲一个稳';
      reason = '你们一半像、一半不像：一个想稳，一个想赌，凑在一起刚好互相拽住对方的缰绳。只要不抢同一张牌，这桌绝对能坐。';
    } else {
      verdict = '画风不同，但能凑一桌';
      reason = '一个往东一个往西，偏偏能凑成一桌：ta 负责踩油门，你负责踩刹车。输赢不好说，节目效果肯定管够。';
    }
    return { pct, verdict, reason, tags: [familyOf(pa).name, familyOf(pb).name, '互补型'], kind: 'normal' };
  }

  /* ------------------------------ toast / reveal ------------------------------ */
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2300);
  }

  let revealIO = null;
  function initReveal() {
    const els = $$('.rv');
    if (!els.length) return;
    if (!('IntersectionObserver' in window) || reducedMotion()) { els.forEach((el) => el.classList.add('in')); return; }
    if (revealIO) revealIO.disconnect();
    revealIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    els.forEach((el) => revealIO.observe(el));
  }

  /* ------------------------------ header / router ------------------------------ */
  function updateHeader() {
    const navKey = activeRoute === 'result' ? 'quiz' : activeRoute;
    $$('.site-head [data-nav], .tabbar [data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === navKey));
    const mr = $('#myResult'), av = $('#mrAvatar'), txt = $('#myResultTxt');
    if (!mr) return;
    if (state.resultId && P[state.resultId]) {
      const p = P[state.resultId];
      mr.classList.add('has'); mr.href = '#/result'; av.innerHTML = `<img src="${p.img.avatar}" alt="">`; txt.textContent = '我的本命 · ' + p.name;
    } else {
      mr.classList.remove('has'); av.innerHTML = ''; mr.href = '#/quiz';
      txt.textContent = (state.quizActive && state.answers.length > 0 && state.answers.length < QUIZ.length) ? '继续测本命' : '测本命';
    }
  }

  function parseHash() {
    const h = (location.hash || '').replace(/^#\/?/, '');
    const parts = h.split('/');
    return { route: parts[0] || 'home', param: parts[1] ? decodeURIComponent(parts[1]) : null };
  }

  function renderRoute() {
    const { route, param } = parseHash();
    const known = ['home', 'quiz', 'result', 'roster', 'activity'];
    const r = known.includes(route) ? route : 'home';
    clearInterval(homeTimer); homeTimer = null;
    fxToken++;
    const cv = $('#fxCanvas'); if (cv) cv.classList.remove('on');
    closeModal(true);
    $('#ritual').classList.remove('on');
    document.body.classList.remove('no-scroll');
    activeRoute = r;
    const app = $('#app');
    const foot = $('#siteFoot');
    foot.classList.toggle('hidden', r === 'quiz');
    window.scrollTo(0, 0);
    updateHeader();
    if (r === 'home') {
      app.innerHTML = renderHome();
      initHome();
    } else if (r === 'quiz') {
      app.innerHTML = renderQuiz();
      initQuiz();
    } else if (r === 'result') {
      if (!state.resultId || !P[state.resultId]) { location.replace('#/quiz'); return; }
      const animate = !!state.revealPending;
      if (animate) { state.revealPending = false; save(); }
      app.innerHTML = renderResult();
      initResult(animate);
    } else if (r === 'roster') {
      app.innerHTML = renderRoster();
      initRoster();
      if (param && P[param]) openPlayerModal(param, false);
    } else if (r === 'activity') {
      ensureToday();
      app.innerHTML = renderActivity();
      initActivity();
    }
    initReveal();
    updateHeader();
  }

  /* ------------------------------ shared render bits ------------------------------ */
  function diffDots(p) {
    const n = clamp(Math.round(p.difficulty), 1, 5);
    return `<span class="dots" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  }
  function statRows(p) {
    return STAT_LABELS.map((label, i) => {
      const v = p.stats[i] || 0;
      return `<div class="stat-row"><span>${label}</span><div class="bar"><i style="--w:${(v / 5) * 100}%;--bd:${(i * 0.08 + 0.08).toFixed(2)}s"></i></div><b>${v}.0</b></div>`;
    }).join('');
  }
  function tagsHtml(L) { return L.tags.map((t) => `<span class="lc-tag">${esc(t)}</span>`).join(''); }
  function heroStack(L, max) {
    const n = max || 6;
    const hs = L.heroes.slice(0, n);
    return `<div class="hero-stack">${hs.map((h) => h.i ? `<img src="${h.i}" alt="${esc(h.n)}" loading="lazy" title="${esc(h.n)}">` : '').join('')}${L.heroes.length > n ? `<span class="hero-more">+${L.heroes.length - n}</span>` : ''}</div>`;
  }
  function compactHeroes(L, n) {
    const hs = L.heroes.slice(0, n || 4);
    return `<span class="lr-heroes" aria-hidden="true">${hs.map((h) => h.i ? `<img src="${h.i}" alt="" loading="lazy">` : '').join('')}</span>`;
  }
  function featuredLineupCard(L, p, idx) {
    const stats = L.score > 0 ? `${L.score.toFixed(1)} 分` : (L.use > 0 ? '官方推荐' : '实战可用');
    return `<button type="button" class="lineup-card" data-lineup="${L.id}" aria-label="查看阵容《${esc(L.n)}》详情"${p ? ` data-pid="${p.id}"` : ''}>
      <div class="lc-top"><span class="lc-no">${pad2(idx + 1)}</span><span class="camp-chip" style="--cc:${campColor(L.camp)}">${esc(L.camp)}</span>${tagsHtml(L)}<span class="lc-more">看详情 →</span></div>
      <h3 class="lc-name">${esc(L.n)}</h3>
      <p class="lc-brief">${esc(L.brief || '点开查看英雄构成与运营细节。')}</p>
      <div class="lc-foot">${heroStack(L, 6)}<div class="lc-stats"><b>${esc(stats)}</b>${L.author} · ${esc(L.date)}</div></div>
    </button>`;
  }
  function compactLineupRow(L, p, idx) {
    return `<button type="button" class="lineup-row" data-lineup="${L.id}" title="查看《${esc(L.n)}》详情"${p ? ` data-pid="${p.id}"` : ''}>
      <i class="lr-dot" style="--cc:${campColor(L.camp)}"></i>
      <span class="lr-name">${esc(L.n)}</span>
      ${L.score > 0 ? `<span class="lr-flag">${L.score.toFixed(1)} 分</span>` : ''}
      ${compactHeroes(L, 4)}
      <span class="lr-arrow" aria-hidden="true">→</span>
    </button>`;
  }

  /* ==========================================================================
     HOME
     ========================================================================== */
  const HOME_HEROES = ['25', '41', '50', '33', '36', '22'];
  const TICKER_ITEMS = ['不选最强的，只选最像你的', '22 位棋手 · 22 种赢法', '8 道题 · 约 1 分钟', `${DATA.meta.totalLineups} 套可玩阵容全收录`, '测完生成你的专属本命牌'];

  function heroCardInner(p) {
    const fam = familyOf(p);
    return `<div class="hc">
      <div class="hc-bgword" aria-hidden="true">${esc(p.name[0])}</div>
      <div class="hc-top"><span class="hc-no">NO.${p.id} / 今日值班棋手</span><span class="hc-fam"><i></i>${fam.name}</span></div>
      <div class="hc-art"><img src="${p.img.portrait}" alt="${esc(p.name)}官方立绘" draggable="false"></div>
      <div class="hc-info"><div class="hc-name-row"><span class="hc-name">${esc(p.name)}</span><span class="hc-epithet">${esc(p.epithet)}</span></div><p class="hc-persona">${esc(p.persona)}</p></div>
    </div>`;
  }
  function heroBackInner(p, tag) {
    return `<div class="back-inner"><img src="${p.img.avatar}" alt=""><b>${esc(p.name)}</b><small>${esc(p.epithet)} · ${tag}</small></div>`;
  }

  function renderHome() {
    const totalP = PIDS.length, totalL = DATA.meta.totalLineups;
    const inProgress = state.quizActive && state.answers.length > 0 && state.answers.length < QUIZ.length;
    const startLabel = inProgress ? `继续落子 · 第 ${state.answers.length + 1} 问` : '落子 · 测本命';
    const hero0 = P[HOME_HEROES[0]];
    const ticker = `<div class="ticker" aria-hidden="true"><div class="ticker-track">${[0, 1].map(() => TICKER_ITEMS.map((t) => `<span class="ticker-item">${SVG.star}<span>${t}</span></span>`).join('')).join('')}</div></div>`;

    const families = FAM_ORDER.map((fk) => {
      const f = F[fk];
      const ps = f.players.map((id) => P[id]);
      return `<button type="button" class="fam-card rv" data-family-link="${fk}" style="--fc:${f.color};--d:${(0.04 * FAM_ORDER.indexOf(fk)).toFixed(2)}s">
        <span class="fam-bar" aria-hidden="true"></span>
        <span class="fam-ghost" aria-hidden="true">${f.name[0]}</span>
        <span class="fam-top"><span class="fam-pill">${f.name}</span><span class="fam-count">${f.count} 位棋手</span></span>
        <span class="fam-name">${f.name}</span>
        <span class="fam-desc">${f.desc}</span>
        <span class="fam-foot"><span class="fam-avs">${ps.slice(0, 4).map((p) => `<img src="${p.img.avatar}" alt="${esc(p.name)}" loading="lazy">`).join('')}</span><span class="fam-go">看看这一路 →</span></span>
      </button>`;
    }).join('');

    return `
    <div class="home">
      <section class="home-hero">
        <div class="hero-bg" aria-hidden="true"><div class="hero-char">命</div></div>
        <div class="hero-wrap">
          <div class="hero-copy">
            <div class="eyebrow"><span class="seal">万象棋 · 人格图鉴</span><span class="line"></span><span>VOL.01 / 2026.12</span></div>
            <h1 class="hero-title">
              <span class="line">哪一个棋手</span>
              <span class="line second">是你的<span class="hero-mark">本命<svg class="brush-underline" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M6 15 C64 5 128 23 294 9"/></svg></span>棋手</span>
            </h1>
            <p class="hero-sub">8 道题，照见你打牌时的本能。<b>22 位棋手、${totalL} 套可玩阵容</b>已就位——不是选最强的，是选那个最像你的。</p>
            <div class="hero-cta">
              <button type="button" class="btn btn-primary btn-hero" id="heroStart">${startLabel}<span class="btn-arrow">${SVG.arrow}</span></button>
              ${inProgress ? '<button type="button" class="hero-restart" id="heroRestart">重新开始</button>' : `<a class="link-arrow" href="#/roster">先看看 ${totalP} 位棋手 ${SVG.arrowSm}</a>`}
            </div>
            <div class="hero-stats">
              <div class="stat"><b>${totalP}<i>位</i></b><span>在册棋手</span></div>
              <div class="stat"><b>${totalL}<i>套</i></b><span>可玩阵容全收录</span></div>
              <div class="stat"><b>8<i>道</i></b><span>灵魂拷问</span></div>
            </div>
          </div>
          <div class="hero-stage" id="heroStage" aria-label="今日值班棋手">
            <div class="stage-ring" aria-hidden="true"></div><div class="stage-ring r2" aria-hidden="true"></div>
            <div class="stage-note">22 位棋手，已全部就位</div>
            <div class="stage-side-note">棋逢对手 · 命遇本心</div>
            <button type="button" class="stage-card back left" id="heroBackL" aria-label="上一位值班棋手"></button>
            <button type="button" class="stage-card back right" id="heroBackR" aria-label="下一位值班棋手"></button>
            <div class="stage-card hero-card" id="heroCard">${heroCardInner(hero0)}</div>
            <div class="stage-swipe" aria-hidden="true">左右滑动 · 换一位</div>
            <div class="stage-stamp" aria-hidden="true">不选最强<br>只选最像你</div>
            <div class="stage-dots" id="stageDots" role="tablist" aria-label="切换值班棋手">${HOME_HEROES.map((id, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-hero-dot="${i}" aria-label="看${P[id].name}" aria-selected="${i === 0}"></button>`).join('')}</div>
          </div>
        </div>
        <div class="hero-scroll" aria-hidden="true">往下翻，先看看你怎么赢 ${SVG.arrowDown}</div>
      </section>

      ${ticker}

      <section class="home-sec" id="how">
        <div class="container">
          <div class="sec-head rv">
            <div><span class="sec-kicker">HOW IT WORKS</span><h2 class="sec-title">三步，<em>照见你的棋风</em></h2></div>
            <p class="sec-desc">不用背棋谱，也不用装高手。凭第一反应做完 8 道题，我们负责把你的下意识翻译成一位棋手。</p>
          </div>
          <div class="steps-grid">
            <div class="step rv" style="--d:.02s"><div class="step-top"><span class="step-no">01</span><span class="step-ico">问</span></div><div class="step-ghost" aria-hidden="true">问</div><h3>落子八问</h3><p>开局怎么走、逆风怎么翻、选阵容的底线是什么——8 个你每天都在做的决定，没有标准答案。</p></div>
            <div class="step rv" style="--d:.1s"><div class="step-top"><span class="step-no">02</span><span class="step-ico">命</span></div><div class="step-ghost" aria-hidden="true">命</div><h3>照见本命</h3><p>22 位棋手各自藏着一种棋风人格。你的答案组合会和他们对齐，算出最同频的那一位，以及你的同频备选。</p></div>
            <div class="step rv" style="--d:.18s"><div class="step-top"><span class="step-no">03</span><span class="step-ico">牌</span></div><div class="step-ghost" aria-hidden="true">牌</div><h3>开牌看阵容</h3><p>不止一句“你很会运营”。本命的高光、破绽、合拍搭子、命中克星，还有 ta 的全部可玩阵容，一次列全。</p></div>
          </div>
        </div>
      </section>

      <section class="home-sec" id="families" style="padding-top:0">
        <div class="container">
          <div class="sec-head rv">
            <div><span class="sec-kicker">SIX PATHS</span><h2 class="sec-title">六路棋风，<em>你属于哪一路？</em></h2></div>
            <p class="sec-desc">先别急着对号入座。点开任意一路，能看到这一路所有棋手，以及每个人能玩的全部阵容。</p>
          </div>
          <div class="fam-grid">${families}</div>
        </div>
      </section>

      <section class="home-cta">
        <div class="container">
          <div class="cta-box rv">
            <div class="cta-gridline" aria-hidden="true"></div><div class="cta-ghost" aria-hidden="true">命</div>
            <div class="cta-content">
              <span class="cta-kicker">READY TO DRAW YOUR CARD?</span>
              <h2>棋局还没开，<br>本命已经在等你了。</h2>
              <div class="cta-actions">
                <button type="button" class="btn btn-paper btn-hero" id="ctaStart">落子 · 测本命 ${SVG.arrow}</button>
                <span class="cta-note">8 道题，约 1 分钟。测完能生成专属本命牌，还能去图鉴把 22 位棋手逐个看个遍。</span>
              </div>
            </div>
            <div class="cta-seal" aria-hidden="true">本命<br>已就位</div>
          </div>
        </div>
      </section>
    </div>`;
  }

  function initHome() {
    const stage = $('#heroStage');
    if (!stage) return;
    homeIdx = 0;
    const dots = $$('[data-hero-dot]', stage);
    const setBack = (idx) => {
      const prev = P[HOME_HEROES[(idx - 1 + HOME_HEROES.length) % HOME_HEROES.length]];
      const next = P[HOME_HEROES[(idx + 1) % HOME_HEROES.length]];
      $('#heroBackL').innerHTML = heroBackInner(prev, '上一位');
      $('#heroBackL').setAttribute('aria-label', `上一位值班棋手：${prev.name}`);
      $('#heroBackR').innerHTML = heroBackInner(next, '下一位');
      $('#heroBackR').setAttribute('aria-label', `下一位值班棋手：${next.name}`);
    };
    setBack(0);
    const show = (idx, animate) => {
      homeIdx = (idx + HOME_HEROES.length) % HOME_HEROES.length;
      const p = P[HOME_HEROES[homeIdx]];
      const card = $('#heroCard');
      dots.forEach((d, i) => { d.classList.toggle('on', i === homeIdx); d.setAttribute('aria-selected', i === homeIdx ? 'true' : 'false'); });
      if (!animate || reducedMotion()) { card.innerHTML = heroCardInner(p); setBack(homeIdx); return; }
      card.classList.add('is-swapping');
      setTimeout(() => {
        card.innerHTML = heroCardInner(p);
        card.classList.remove('is-swapping');
        setBack(homeIdx);
      }, 220);
    };
    const startTimer = () => {
      clearInterval(homeTimer);
      if (reducedMotion()) return;
      homeTimer = setInterval(() => { if (activeRoute === 'home' && !document.hidden) show(homeIdx + 1, true); }, 4200);
    };
    let swipedAt = 0, tX = 0, tY = 0;
    const step = (dir) => { show(homeIdx + dir, true); startTimer(); };
    stage.addEventListener('click', (e) => {
      if (Date.now() - swipedAt < 360) return;
      const d = e.target.closest('[data-hero-dot]');
      if (d) { show(parseInt(d.dataset.heroDot, 10), true); startTimer(); return; }
      if (e.target.closest('#heroBackL')) { step(-1); return; }
      if (e.target.closest('#heroBackR')) { step(1); }
    });
    // 触屏左右滑动切人（只响应单指、以横向位移为主的手势）
    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { tX = 0; return; }
      tX = e.touches[0].clientX; tY = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!tX) return;
      const dx = e.changedTouches[0].clientX - tX, dy = e.changedTouches[0].clientY - tY;
      tX = 0;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.2) { swipedAt = Date.now(); step(dx < 0 ? 1 : -1); }
    }, { passive: true });
    if (isFinePointer()) {
      stage.addEventListener('pointerenter', () => clearInterval(homeTimer));
      stage.addEventListener('pointerleave', () => startTimer());
    }
    startTimer();
    const warmHeroes = () => HOME_HEROES.forEach((id) => { const im = new Image(); im.src = P[id].img.portrait; });
    if ('requestIdleCallback' in window) requestIdleCallback(warmHeroes, { timeout: 2600 }); else setTimeout(warmHeroes, 1400);

    const begin = (reset) => {
      if (!reset && state.quizActive && state.answers.length > 0 && state.answers.length < QUIZ.length) { go('#/quiz'); }
      else startQuiz();
    };
    const hs = $('#heroStart'); if (hs) hs.addEventListener('click', () => begin(false));
    const hr = $('#heroRestart'); if (hr) hr.addEventListener('click', () => startQuiz());
    const cs = $('#ctaStart'); if (cs) cs.addEventListener('click', () => begin(false));
    $$('[data-family-link]', $('#app')).forEach((btn) => btn.addEventListener('click', () => {
      roster.family = btn.dataset.familyLink; roster.q = ''; roster.view = 'cards';
      if (activeRoute === 'roster') renderRoute(); else location.hash = '#/roster';
    }));
    if (isFinePointer()) {
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        stage.style.setProperty('--mx', (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
        stage.style.setProperty('--my', (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
      });
      stage.addEventListener('pointerleave', () => { stage.style.setProperty('--mx', '0'); stage.style.setProperty('--my', '0'); });
    }
  }

  /* ==========================================================================
     QUIZ
     ========================================================================== */
  let quizCtx = null;

  function renderQuiz() {
    return `<div class="quiz-page">
      <div class="quiz-bg" aria-hidden="true"><span class="quiz-bgword">问</span></div>
      <div class="quiz-wrap">
        <div class="quiz-top">
          <button type="button" class="quiz-back" id="quizBack">${SVG.back}<span>上一问</span></button>
          <div class="quiz-progress" id="quizProg" aria-hidden="true"></div>
          <div class="quiz-count" id="quizCount">01<small>/ 08</small></div>
        </div>
        <div class="quiz-card" id="quizCard"></div>
        <div class="quiz-foot">
          <span class="desktop-only">凭直觉选，别纠结。支持键盘 <span class="kbd">1</span>–<span class="kbd">4</span> 或 <span class="kbd">A</span>–<span class="kbd">D</span>，<span class="kbd">←</span> 返回上一问</span>
          <span id="quizFootDone">已落 0 子</span>
        </div>
      </div>
    </div>`;
  }

  function initQuiz() {
    if (!state.quizActive) { state.answers = []; state.quizActive = true; save(); }
    if (state.answers.length >= QUIZ.length) { state.answers = state.answers.slice(0, QUIZ.length - 1); save(); }
    const ctx = { cur: state.answers.length, locked: false };
    quizCtx = ctx;
    const card = $('#quizCard'), prog = $('#quizProg'), count = $('#quizCount'), back = $('#quizBack');
    if (!card) return;

    const paint = (animate) => {
      const i = ctx.cur, q = QUIZ[i];
      count.innerHTML = `${pad2(i + 1)}<small>/ 08</small>`;
      prog.innerHTML = QUIZ.map((_, k) => `<i class="qp-seg ${k < i ? 'done' : (k === i ? 'now' : '')}"></i>`).join('');
      back.disabled = i === 0;
      $('#quizFootDone').textContent = `已落 ${state.answers.length} 子`;
      const html = `
        <div class="quiz-meta"><span class="quiz-qno">第 ${cnDay(i + 1)} 问</span><small>共 8 问 · 单选 · 跟着直觉走</small></div>
        <h2 class="quiz-q">${esc(q.q)}</h2>
        <p class="quiz-hint">${esc(q.hint)}</p>
        <div class="quiz-opts" role="group" aria-label="选项">${q.opts.map((o, k) => `
          <button type="button" class="opt" data-opt="${k}" aria-pressed="false">
            <span class="opt-key">${'ABCD'[k]}</span><span class="opt-glyph" aria-hidden="true">${esc(o.glyph)}</span>
            <span class="opt-body"><span class="opt-title">${esc(o.t)}</span><span class="opt-sub">${esc(o.s)}</span></span>
          </button>`).join('')}</div>`;
      const swap = () => {
        card.innerHTML = html;
        card.classList.remove('out');
        if (animate) { card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); }
        else card.classList.remove('in');
        ctx.locked = false;
        bindOpts();
      };
      if (animate && !reducedMotion()) { card.classList.add('out'); setTimeout(swap, 170); } else swap();
    };

    const markChoice = (k) => {
      const opts = $$('.opt', card);
      opts.forEach((b, j) => {
        b.classList.toggle('selected', j === k);
        b.classList.toggle('dim', j !== k);
        b.classList.add('disabled');
        b.setAttribute('aria-pressed', j === k ? 'true' : 'false');
      });
      const segs = $$('.qp-seg', prog);
      if (segs[ctx.cur]) { segs[ctx.cur].classList.remove('now'); segs[ctx.cur].classList.add('done'); }
    };

    const choose = (k) => {
      if (ctx.locked) return;
      ctx.locked = true;
      state.answers = state.answers.slice(0, ctx.cur);
      state.answers[ctx.cur] = k;
      state.answers = state.answers.slice(0, ctx.cur + 1);
      save();
      markChoice(k);
      $('#quizFootDone').textContent = `已落 ${state.answers.length} 子`;
      const finishThis = ctx.cur === QUIZ.length - 1;
      setTimeout(() => {
        if (finishThis) { finishQuiz(); return; }
        ctx.cur += 1; ctx.locked = false; paint(true);
      }, 430);
    };
    const bindOpts = () => { $$('.opt', card).forEach((b) => b.addEventListener('click', () => choose(parseInt(b.dataset.opt, 10)))); };
    ctx.choose = choose;
    ctx.goBack = () => {
      if (ctx.locked || ctx.cur <= 0) return;
      ctx.cur -= 1;
      state.answers = state.answers.slice(0, ctx.cur);
      save(); paint(true);
    };

    back.addEventListener('click', ctx.goBack);
    paint(false);
  }

  function startQuiz() {
    state.answers = []; state.quizActive = true; save();
    if (parseHash().route === 'quiz') { renderRoute(); } else { location.hash = '#/quiz'; }
  }
  function go(hash) { if (location.hash === hash) renderRoute(); else location.hash = hash; }

  function finishQuiz() {
    if (quizCtx) quizCtx.locked = true;
    const ranked = rankPlayers(state.answers);
    state.quizActive = false;
    state.answers = state.answers.slice(0, QUIZ.length);
    state.resultId = ranked[0].id;
    state.revealPending = true;
    state.shareMade = false;
    save();
    showRitual(ranked[0].id);
  }

  function showRitual(pid) {
    const others = shuffle(PIDS.filter((id) => id !== pid)).slice(0, 8);
    const cards = others.slice(0, 4).concat([pid], others.slice(4));
    const n = cards.length, mid = (n - 1) / 2;
    const deck = cards.map((id, i) => {
      const off = i - mid;
      const dx = off * 36, dy = Math.abs(off) * 9, rot = off * 9.5;
      return `<div class="rc" style="--i:${i};--dx:${dx}px;--dy:${dy}px;--rot:${rot}deg;z-index:${i === 4 ? 99 : i}"><img src="${P[id].img.avatar}" alt=""></div>`;
    }).join('');
    const el = $('#ritual');
    el.innerHTML = `<div class="ritual-flash" aria-hidden="true"></div><div class="ritual-deck" aria-hidden="true">${deck}</div>
      <div class="ritual-text"><small>八问已落 · 正在比对 ${PIDS.length} 位棋手</small><h3>本命将出</h3><em>别眨眼，ta 已经藏不住了</em><div class="ritual-dots" aria-hidden="true"><i></i><i></i><i></i></div></div>`;
    el.classList.add('on');
    document.body.classList.add('no-scroll');
    setTimeout(() => {
      el.classList.remove('on');
      document.body.classList.remove('no-scroll');
      if (parseHash().route === 'result') renderRoute(); else location.hash = '#/result';
    }, 2100);
  }

  /* ==========================================================================
     RESULT
     ========================================================================== */
  function renderResult() {
    const p = P[state.resultId];
    const fam = familyOf(p);
    const ranked = rankPlayers(state.answers);
    const top = ranked.find((r) => r.id === p.id) || ranked[0];
    const pct = top.pct;
    const candidates = ranked.filter((r) => r.id !== p.id).slice(0, 3);
    const feats = p.lineups.filter((L) => L.f);
    const rest = p.lineups.filter((L) => !L.f);
    const best = P[p.bestWith], rival = P[p.rival];
    const bestPair = pairInfo(p.id, p.bestWith), rivalPair = pairInfo(p.id, p.rival);
    const len3 = p.name.length >= 3 ? ' len3' : '';

    return `<div class="result-page" id="resultPage" style="--acc:${p.accent};--acc2:${p.accent2}">
      <section class="res-hero">
        <div class="res-grid-bg" aria-hidden="true"></div>
        <div class="res-bgword" aria-hidden="true">${esc(p.name[0])}</div>
        <div class="res-hero-grid">
          <div class="res-copy">
            <div class="res-kicker"><span class="seal">本命已开</span><span>从 ${PIDS.length} 位棋手中，你的棋风最先认出了 ta</span></div>
            <span class="res-name-label">你的本命棋手</span>
            <div class="res-head">
              <h1 class="res-name${len3}">${esc(p.name)}</h1>
              <div class="res-match" aria-label="灵魂契合度 ${pct}%">
                <b>${pct}<i>%</i></b>
                <span><strong>灵魂契合度</strong><small>${PIDS.length} 位棋手比对 · 第 1 顺位</small></span>
              </div>
            </div>
            <div class="res-epithet"><b>${esc(p.epithet)}</b><i></i><span>${esc(p.persona)}</span></div>
            <blockquote class="res-quote"><p>“${esc(p.quote)}”</p><small>—— ${esc(p.name)} · 棋手语录</small></blockquote>
            <div class="res-actions">
              <button type="button" class="btn btn-primary" id="btnShare">生成本命牌 ${SVG.spark}</button>
              <button type="button" class="btn btn-line" id="btnJumpLineups">看 ta 的 ${p.lineups.length} 套阵容 ${SVG.arrowDown}</button>
              <button type="button" class="btn btn-ghost" id="btnRetake">再测一次</button>
            </div>
            <div class="res-candidates"><span>同频备选</span>${candidates.map((r) => `<button type="button" class="res-cand" data-open-player="${r.id}"><img src="${P[r.id].img.avatar}" alt=""><span>${esc(P[r.id].name)}</span><em>${r.pct}%</em></button>`).join('')}</div>
          </div>
          <div class="res-stage" id="resStage">
            <div class="res-orbit" aria-hidden="true"></div>
            <div class="res-disc" aria-hidden="true"></div>
            <div class="res-portrait"><img src="${p.img.portrait}" alt="${esc(p.name)}官方立绘" draggable="false"></div>
            <div class="res-score" aria-label="灵魂契合度 ${pct}%">
              <div class="res-score-ring" style="--pct:${pct}%;--acc:${p.accent}"><b>${pct}<i>%</i></b></div>
              <div class="res-score-txt"><strong>灵魂契合度</strong><span>22 位棋手比对 · 第 1 顺位</span></div>
            </div>
            <span class="res-tag t1">${esc(p.keywords[0])}</span>
            <span class="res-tag t2">${esc(p.keywords[1])}</span>
            <span class="res-tag t3">${esc(p.keywords[2])}</span>
            <span class="res-vertical">王者万象棋 · 本命档案 NO.${p.id}</span>
          </div>
        </div>
      </section>

      <section class="res-sec" id="resRead">
        <div class="container">
          <div class="sec-head rv">
            <div><span class="sec-kicker">01 · 你的棋风底片</span><h2 class="res-sec-title">你下棋的样子，<br>藏不住。</h2></div>
            <p class="res-sec-desc">不是查户口，是把你下意识的选择翻译成棋风。准不准，你自己心里有数。</p>
          </div>
          <div class="read-grid">
            <div class="read-main rv">
              <div class="read-persona"><span>本命人格</span>${esc(p.persona)}</div>
              <p class="read-lead">${esc(p.read[0])}</p>
              <div class="read-body"><p>${esc(p.read[1])}</p></div>
              <div class="sign-quote"><div class="sq-seal">签</div><div><p>${esc(p.sign)}</p><small>你的本命签 · ${esc(p.name)}</small></div></div>
            </div>
            <aside class="read-side rv" style="--d:.1s">
              <div class="side-card"><h4>本命关键词 <small>KEYWORDS</small></h4><div class="kw-wrap">${p.keywords.map((k) => `<span class="kw">${esc(k)}</span>`).join('')}</div></div>
              <div class="side-card"><h4>棋风体检 <small>STYLE DNA</small></h4>${statRows(p)}</div>
              <div class="side-card"><h4>招牌机制 <small>HOW YOU WIN</small></h4><p class="mech-text">${esc(p.mechanic)}</p>${p.skills.map((s) => `<div class="skill-line"><span class="skill-cat">${esc(s.cat)}</span><span class="skill-name">${esc(s.name)}</span></div>`).join('')}</div>
            </aside>
          </div>
        </div>
      </section>

      <section class="res-sec tinted" id="resDuo">
        <div class="container">
          <div class="sec-head rv">
            <div><span class="sec-kicker">02 · 顺风与逆风</span><h2 class="res-sec-title">你的高光，<br>和你的破绽。</h2></div>
            <p class="res-sec-desc">知道自己怎么赢，也知道自己怎么送。把这两面都看清了，才算完整的本命。</p>
          </div>
          <div class="duo-grid">
            <div class="duo-card plus rv">
              <div class="duo-ghost" aria-hidden="true">高光</div>
              <div class="duo-head"><span class="duo-mark" aria-hidden="true">+</span><div><small>当你拿到顺风剧本</small><h3>这局，你是这么赢的</h3></div></div>
              <ul>${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
            </div>
            <div class="duo-card minus rv" style="--d:.08s">
              <div class="duo-ghost" aria-hidden="true">破绽</div>
              <div class="duo-head"><span class="duo-mark" aria-hidden="true">−</span><div><small>当你开始上头</small><h3>翻车，往往也从这里开始</h3></div></div>
              <ul>${p.flaws.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
            </div>
          </div>
        </div>
      </section>

      <section class="res-sec" id="resLineups">
        <div class="container">
          <div class="lineups-head rv">
            <div><span class="sec-kicker">03 · 本命拿手好戏</span><h2 class="res-sec-title">${esc(p.name)}能玩的阵容，<em>${p.lineups.length} 套全在这</em></h2><p class="lineups-sub">先看 4 套最拿手的，再把其余的全部列给你——一套不藏。点任意一套，都能展开英雄构成和运营细节。</p></div>
            <span class="lineups-count">已列全 <b>${p.lineups.length}</b> / ${p.lineups.length} 套</span>
          </div>
          <div class="featured-grid rv">${feats.map((L, i) => featuredLineupCard(L, p, i)).join('')}</div>
          ${rest.length ? `<div class="lineup-list-title">其余 ${rest.length} 套 · 全部列出，一套不藏</div><div class="lineup-rows rv">${rest.map((L, i) => compactLineupRow(L, p, i)).join('')}</div>` : ''}
          <p class="lineups-foot-note">阵容来源：官方阵容库按棋手筛选的人气推荐（截至 2026-12-23），热度与评分取自官方页面展示数据。同一阵容会随版本与来牌变化，实战请灵活变阵。</p>
        </div>
      </section>

      <section class="res-sec tinted" id="resMatch">
        <div class="container">
          <div class="sec-head rv">
            <div><span class="sec-kicker">04 · 你的棋局关系网</span><h2 class="res-sec-title">谁跟你最合拍，<br>谁又最让你头疼？</h2></div>
            <p class="res-sec-desc">按本命人格推演的开黑关系：一个适合双排，一个适合互相伤害。点开头像，可以直接看 ta 的完整档案。</p>
          </div>
          <div class="match-grid rv">
            <button type="button" class="match-card best" data-open-player="${best.id}" style="--acc:${best.accent}">
              <span class="mc-avatar"><img src="${best.img.avatar}" alt="${esc(best.name)}"></span>
              <span class="mc-body"><span class="mc-role">灵魂搭子 · 建议直接绑死</span><span class="mc-name-row"><span class="mc-name">${esc(best.name)}</span><span class="mc-pct">${bestPair.pct}% 合拍</span></span><span class="mc-reason">${esc(p.bestReason)}</span></span>
            </button>
            <button type="button" class="match-card rival" data-open-player="${rival.id}" style="--acc:${rival.accent}">
              <span class="mc-avatar"><img src="${rival.img.avatar}" alt="${esc(rival.name)}"></span>
              <span class="mc-body"><span class="mc-role">命中克星 · 建议互相观战</span><span class="mc-name-row"><span class="mc-name">${esc(rival.name)}</span><span class="mc-pct">${rivalPair.pct}% 冤家</span></span><span class="mc-reason">${esc(p.rivalReason)}</span></span>
            </button>
          </div>
          <div class="rank-strip rv"><span>本命题名顺位</span>${ranked.slice(1, 5).map((r, i) => `<button type="button" class="rank-item" data-open-player="${r.id}"><img src="${P[r.id].img.avatar}" alt=""><span>${esc(P[r.id].name)}</span><small>第 ${i + 2} 顺位 · ${r.pct}%</small></button>`).join('')}</div>
          <div class="end-cta rv">
            <h3>把这份本命，做成一张牌。</h3>
            <p>生成你的专属本命牌，保存到相册，发给那个总说“最懂你”的开黑搭子。也可以去应援台，为你的本命投上今天的三票。</p>
            <div class="cta-actions">
              <button type="button" class="btn btn-primary" data-share>生成本命牌 ${SVG.spark}</button>
              <button type="button" class="btn btn-line" data-retake>再测一次</button>
              <a class="btn btn-ghost" href="#/activity">去活动台应援 ${SVG.arrowSm}</a>
            </div>
          </div>
        </div>
      </section>
    </div>`;
  }

  function initResult(animate) {
    const p = P[state.resultId];
    if (!p) return;
    if (animate) {
      setTimeout(() => fireConfetti([p.accent, '#C64A32', '#D9B36A', '#1F6B60', '#FBF4E7', '#221B13']), 240);
    }
    const stage = $('#resStage');
    if (stage && isFinePointer()) {
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        stage.style.setProperty('--px', (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
        stage.style.setProperty('--py', (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
      });
      stage.addEventListener('pointerleave', () => { stage.style.setProperty('--px', '0'); stage.style.setProperty('--py', '0'); });
    }
    const shareBtn = $('#btnShare'); if (shareBtn) shareBtn.addEventListener('click', () => openShareModal(p));
    $$('[data-share]', $('#app')).forEach((b) => b.addEventListener('click', () => openShareModal(p)));
    const retake = $('#btnRetake'); if (retake) retake.addEventListener('click', () => startQuiz());
    $$('[data-retake]', $('#app')).forEach((b) => b.addEventListener('click', () => startQuiz()));
    const jump = $('#btnJumpLineups');
    if (jump) jump.addEventListener('click', () => {
      const target = $('#resLineups'); if (!target) return;
      const y = target.getBoundingClientRect().top + window.pageYOffset - 86;
      window.scrollTo({ top: y, behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
  }

  function fireConfetti(colors) {
    const cv = $('#fxCanvas');
    if (!cv || reducedMotion()) return;
    const ctx = cv.getContext('2d');
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cv.classList.add('on');
    const my = ++fxToken;
    const N = W < 600 ? 85 : 140;
    const parts = [];
    for (let i = 0; i < N; i++) {
      const fromLeft = Math.random() < 0.5;
      parts.push({
        x: W * (fromLeft ? 0.2 : 0.8) + (Math.random() - 0.5) * 140,
        y: H * 0.42 + (Math.random() - 0.5) * 90,
        vx: (fromLeft ? 1 : -1) * (2 + Math.random() * 6.5),
        vy: -5 - Math.random() * 11,
        g: 0.24 + Math.random() * 0.1,
        drag: 0.992,
        s: 6 + Math.random() * 9,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.34,
        c: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() > 0.45 ? 'rect' : 'circle',
        wob: Math.random() * 6.28,
      });
    }
    let start = null;
    const frame = (t) => {
      if (my !== fxToken) return;
      if (!start) start = t;
      const el = t - start;
      ctx.clearRect(0, 0, W, H);
      parts.forEach((q) => {
        q.vy += q.g; q.vx *= q.drag; q.x += q.vx + Math.sin((el / 300) + q.wob) * 0.5; q.y += q.vy; q.rot += q.vr;
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        ctx.globalAlpha = clamp((2800 - el) / 900, 0, 1); ctx.fillStyle = q.c;
        if (q.shape === 'rect') ctx.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2);
        else { ctx.beginPath(); ctx.arc(0, 0, q.s / 2.5, 0, 6.283); ctx.fill(); }
        ctx.restore();
      });
      if (el < 2850) requestAnimationFrame(frame); else { ctx.clearRect(0, 0, W, H); cv.classList.remove('on'); }
    };
    requestAnimationFrame(frame);
  }

  /* ==========================================================================
     SHARE CARD (canvas 1080 × 1440)
     ========================================================================== */
  function loadImg(src) {
    return new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = src; });
  }
  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
  }
  function hexA(hex, a) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function fitText(ctx, text, maxW) {
    let t = String(text);
    if (ctx.measureText(t).width <= maxW) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }
  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    const chars = Array.from(String(text || ''));
    let line = '', lines = [];
    for (const ch of chars) {
      if (ch === '\n') { lines.push(line); line = ''; continue; }
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
      else line += ch;
    }
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = fitText(ctx, lines[maxLines - 1], maxW); }
    lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
    return lines.length;
  }

  function wrapLines(ctx, text, maxW) {
    const chars = Array.from(String(text || ''));
    const lines = []; let line = '';
    for (const ch of chars) {
      if (ch === '\n') { lines.push(line); line = ''; continue; }
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
      else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  }
  // 自适应折行：在字号区间内寻找能放进 maxLines 的最大字号；末行过短（孤字）时继续降一档
  function fitPara(ctx, text, x, y, maxW, maxLines, lineH, fontFn, maxSize, minSize) {
    let size = maxSize, lines = [];
    for (; size >= minSize; size--) {
      ctx.font = fontFn(size);
      lines = wrapLines(ctx, text, maxW);
      const orphan = lines.length > 1 && lines[lines.length - 1].length <= 3;
      if (lines.length <= maxLines && !(orphan && size > minSize)) break;
    }
    ctx.font = fontFn(Math.max(size, minSize));
    lines = wrapLines(ctx, text, maxW).slice(0, maxLines);
    lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
    return lines.length;
  }
  async function makeShareCard(p) {
    const W = 1080, H = 1440;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    try { await document.fonts.ready; } catch (e) { /* ignore */ }
    let imgPortrait = null, imgAv = null;
    try { [imgPortrait, imgAv] = await Promise.all([loadImg(p.img.portrait), loadImg(p.img.avatar)]); } catch (e) { /* draw without */ }
    const SERIF = '"Benming Serif","Noto Serif SC","Songti SC","SimSun",serif';
    const SANS = '"Benming Sans","Noto Sans SC","Microsoft YaHei",sans-serif';
    const ink = '#221B13', ink3 = '#726554', paper2 = '#FBF7EE', red = '#C64A32';
    const acc = p.accent, acc2 = p.accent2;

    // base
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#FFFDF8'); bg.addColorStop(0.46, acc2); bg.addColorStop(1, '#F3E7D3');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // board grid
    g.save(); g.strokeStyle = 'rgba(34,27,19,.06)'; g.lineWidth = 1.5;
    for (let x = 0; x <= W; x += 72) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 72) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.restore();
    // big halo circle right
    g.save();
    const cg = g.createRadialGradient(710, 330, 40, 760, 430, 380);
    cg.addColorStop(0, 'rgba(255,253,248,.96)'); cg.addColorStop(0.55, hexA(acc, 0.2)); cg.addColorStop(1, hexA(acc, 0.42));
    g.fillStyle = cg; g.beginPath(); g.arc(760, 430, 372, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.arc(760, 430, 330, 0, Math.PI * 2); g.setLineDash([10, 12]); g.lineWidth = 2; g.strokeStyle = 'rgba(34,27,19,.25)'; g.stroke(); g.setLineDash([]);
    g.restore();
    // ghost char
    g.save(); g.font = `900 560px ${SERIF}`; g.textAlign = 'right'; g.textBaseline = 'top';
    g.strokeStyle = hexA(acc, 0.32); g.lineWidth = 3; g.strokeText(p.name[0], 1042, 20); g.restore();

    // top brand
    g.save();
    rr(g, 64, 52, 66, 66, 16); g.fillStyle = red; g.fill();
    g.strokeStyle = 'rgba(255,248,236,.4)'; g.lineWidth = 2; rr(g, 70, 58, 54, 54, 12); g.stroke();
    g.fillStyle = '#FFF8EC'; g.font = `900 40px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('命', 97, 87);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = ink; g.font = `900 36px ${SERIF}`; g.fillText('本命棋手', 150, 86);
    g.fillStyle = ink3; g.font = `600 21px ${SANS}`; g.fillText('王者万象棋 · 人格图鉴', 150, 116);
    g.restore();

    // portrait
    if (imgPortrait) {
      g.save();
      const maxH = 650, maxW = 560;
      const r = Math.min(maxH / imgPortrait.height, maxW / imgPortrait.width);
      const pw = imgPortrait.width * r, ph = imgPortrait.height * r;
      g.shadowColor = 'rgba(40,25,10,.28)'; g.shadowBlur = 28; g.shadowOffsetY = 20;
      g.drawImage(imgPortrait, 760 - pw / 2, 758 - ph, pw, ph);
      g.restore();
    }

    // name block
    g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = ink3; g.font = `700 25px ${SANS}`; g.fillText('你 的 本 命 棋 手', 64, 238);
    const nameSize = p.name.length >= 3 ? 142 : 172;
    g.font = `900 ${nameSize}px ${SERIF}`;
    const nw = g.measureText(p.name).width;
    // highlight swash
    g.fillStyle = hexA(acc, 0.3); rr(g, 60, 474, nw + 20, 30, 15); g.fill();
    g.fillStyle = ink; g.fillText(p.name, 64, 456);
    // epithet + persona
    g.font = `700 42px ${SERIF}`; g.fillStyle = ink; g.fillText(fitText(g, p.epithet, 460), 66, 540);
    g.fillStyle = '#463B2E';
    fitPara(g, p.persona, 66, 586, 460, 2, 37, (s) => `600 ${s}px ${SANS}`, 27, 19);
    // quote
    g.fillStyle = acc; rr(g, 66, 662, 6, 88, 3); g.fill();
    g.fillStyle = ink;
    fitPara(g, `“${p.quote}”`, 88, 696, 446, 2, 40, (s) => `700 ${s}px ${SERIF}`, 27, 20);
    g.restore();

    // score pill
    g.save();
    rr(g, 64, 782, 310, 86, 26); g.fillStyle = 'rgba(251,247,238,.94)'; g.fill(); g.strokeStyle = ink; g.lineWidth = 3; g.stroke();
    rr(g, 68, 786, 310, 86, 24); g.strokeStyle = hexA(acc, .0); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = acc; g.font = `900 44px ${SERIF}`;
    const cardRank = (state.answers && state.answers.length === QUIZ.length) ? rankPlayers(state.answers) : null;
    const cardIdx = cardRank ? cardRank.findIndex((r) => r.id === p.id) : -1;
    const cardPct = cardIdx >= 0 ? cardRank[cardIdx].pct : 90;
    const cardPos = cardIdx >= 0 ? cardIdx + 1 : 1;
    g.fillText(`${cardPct}%`, 122, 826);
    g.textAlign = 'left'; g.fillStyle = ink; g.font = `700 24px ${SANS}`; g.fillText('灵魂契合度', 172, 815);
    g.fillStyle = ink3; g.font = `500 19px ${SANS}`; g.fillText(`${PIDS.length} 位棋手比对 · 第 ${cardPos} 顺位`, 172, 844);
    g.restore();

    // divider wave / line
    g.save(); g.strokeStyle = 'rgba(34,27,19,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 900); g.lineTo(1016, 900); g.stroke(); g.restore();

    // keywords
    g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = ink3; g.font = `700 22px ${SANS}`; g.fillText('本 命 关 键 词', 64, 942);
    let kx = 64;
    p.keywords.forEach((k, i) => {
      g.font = `700 26px ${SANS}`;
      const kw = g.measureText(k).width + 42;
      rr(g, kx, 960, kw, 52, 26);
      if (i === 0) g.fillStyle = ink; else if (i === 1) g.fillStyle = acc; else { g.fillStyle = 'rgba(251,247,238,.75)'; }
      g.fill(); if (i === 2) { g.strokeStyle = ink; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = i === 2 ? ink : '#FFF9EE'; g.fillText(k, kx + 21, 995);
      kx += kw + 12;
    });
    g.restore();

    // persona summary (two lines)
    g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = ink; g.font = `900 36px ${SERIF}`;
    g.fillText('“' + fitText(g, p.sign, 900) + '”', 64, 1080);
    g.fillStyle = ink3; g.font = `700 22px ${SANS}`; g.fillText('本 命 签', 64, 1120);
    g.restore();

    // top 3 lineups
    g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = ink3; g.font = `700 22px ${SANS}`; g.fillText('拿 手 阵 容 · 推 荐 TOP 3', 64, 1172);
    const top3 = p.lineups.filter((L) => L.f).slice(0, 3);
    top3.forEach((L, i) => {
      const y = 1218 + i * 52;
      g.fillStyle = 'rgba(34,27,19,.1)'; g.fillRect(64, y + 10, 952, 1.5);
      g.fillStyle = acc; g.beginPath(); g.arc(78, y - 6, 15, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFF9EE'; g.font = `900 17px ${SERIF}`; g.textAlign = 'center'; g.fillText(String(i + 1), 78, y - 0);
      g.textAlign = 'left'; g.fillStyle = ink; g.font = `700 28px ${SERIF}`;
      g.fillText(fitText(g, L.n, 720), 108, y + 2);
      g.textAlign = 'right'; g.fillStyle = ink3; g.font = `600 20px ${SANS}`;
      g.fillText(L.camp + (L.score > 0 ? ` · ${L.score.toFixed(1)} 分` : ''), 1016, y + 1);
    });
    g.restore();

    // footer
    g.save();
    g.fillStyle = 'rgba(34,27,19,.12)'; g.fillRect(0, 1380, W, 1.5);
    g.textAlign = 'left'; g.fillStyle = ink3; g.font = `600 19px ${SANS}`; g.fillText('本命棋手 · 王者万象棋人格图鉴', 64, 1416);
    g.textAlign = 'right'; g.fillStyle = ink3; g.font = `500 18px ${SANS}`; g.fillText('玩家向趣味测试 · 非官方 · 数据截至 2026-12-23', 1016, 1416);
    g.restore();

    return c.toDataURL('image/png');
  }

  async function openShareModal(p) {
    const ua = navigator.userAgent || '';
    const inApp = /MicroMessenger|aweme|Douyin|BytedanceWebview|Weibo|DingTalk/i.test(ua);
    const touchPhone = matchMedia('(max-width: 760px)').matches || /Mobile|Android|iPhone|iPad/i.test(ua);
    const html = `<div class="modal-topbar"><button type="button" class="modal-close" data-close aria-label="关闭">×</button></div>
      <div class="share-body">
        <div class="share-preview" id="sharePreview"><div class="share-loading"><span class="spinner"></span><span>正在把你的本命做成牌…</span></div></div>
        <div class="share-side">
          <h3 id="shareTitle">你的本命牌，<br>正在出炉。</h3>
          <p id="shareLead">一张竖版高清本命牌：你的本命棋手、灵魂契合度、本命签，还有 ta 最拿手的三套阵容。保存下来，发给你的开黑搭子对一对。</p>
          <div class="share-tips" id="shareTips"><b>怎么用？</b>牌面不放链接和二维码，干净得可以直接发朋友圈。手机端推荐<b class="t-inline">长按上方图片保存到相册</b>；电脑端点“保存本命牌”下载 PNG。</div>
          <div class="share-actions">
            <span class="share-barhint" id="shareBarHint">长按上方本命牌图片，即可保存到相册</span>
            <a class="btn btn-primary" id="shareDownload" href="#" download="本命牌_${esc(p.name)}.png" style="pointer-events:none;opacity:.5">${SVG.download} 保存本命牌</a>
            <button type="button" class="btn btn-line" id="shareCopy">${SVG.copy} 复制分享文案</button>
            <button type="button" class="btn btn-ghost" data-close>先不保存，返回</button>
          </div>
        </div>
      </div>`;
    openModal(html, 'share-sheet');
    modalMode = 'share';
    const copyBtn = $('#shareCopy');
    if (copyBtn) copyBtn.addEventListener('click', async () => {
      const text = `我的本命棋手是「${p.name}」——${p.epithet}，${p.persona}。本命签：${p.sign}\n8 道题测出你的本命棋手，你也来试试？`;
      try { await navigator.clipboard.writeText(text); toast('分享文案已复制，去粘贴给搭子吧'); }
      catch (e) {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); toast('分享文案已复制'); } catch (err) { toast('复制失败，请手动选择文字复制'); }
        ta.remove();
      }
    });
    try {
      const url = await makeShareCard(p);
      const prev = $('#sharePreview');
      if (prev) prev.innerHTML = `<img src="${url}" alt="${esc(p.name)}的本命牌">`;
      const dl = $('#shareDownload');
      if (dl) {
        dl.href = url; dl.style.pointerEvents = 'auto'; dl.style.opacity = '1';
        // 抖音 / 微信等内置浏览器里 download 常被拦截：不装死，直接提示长按保存
        dl.addEventListener('click', (e) => { if (inApp && touchPhone) { e.preventDefault(); toast('请长按上方本命牌图片，选择“保存图片”'); } });
      }
      const h3 = $('#shareTitle'); if (h3) h3.innerHTML = '你的本命牌，<br>已出炉。';
      const lead = $('#shareLead'); if (lead) lead.textContent = '保存下来，发给你的开黑搭子对一对：看看谁的本命更离谱。';
      const bar = $('#shareBarHint');
      if (bar) bar.textContent = inApp && touchPhone ? '在抖音 / 微信里：长按上方图片 → 保存到相册' : '长按图片也可保存 · 或点「保存本命牌」下载 PNG';
      const tips = $('#shareTips');
      if (tips) tips.innerHTML = inApp && touchPhone
        ? '<b>怎么用？</b>当前是 App 内置浏览器，下载按钮可能被拦截：<b class="t-inline">直接长按上方本命牌图片，选“保存图片 / 保存到相册”</b>发给搭子即可。'
        : '<b>怎么用？</b>牌面不放链接和二维码，干净得可以直接发朋友圈。手机端推荐<b class="t-inline">长按上方图片保存到相册</b>；电脑端点“保存本命牌”下载 PNG。';
      if (!state.shareMade) { state.shareMade = true; save(); }
    } catch (e) {
      const prev = $('#sharePreview');
      if (prev) prev.innerHTML = '<div class="share-loading"><span>本命牌生成失败，请刷新页面后再试一次。</span></div>';
      console.error(e);
    }
  }

  /* ==========================================================================
     MODALS / PLAYER / LINEUP / COMPARE
     ========================================================================== */
  function openModal(html, cls) {
    lastFocus = document.activeElement;
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-mask" data-close></div><div class="modal-sheet ${cls || ''}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
    root.classList.add('on'); root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    const closeBtn = $('.modal-close', root);
    const sheet = $('.modal-sheet', root);
    setTimeout(() => { if (closeBtn) closeBtn.focus({ preventScroll: true }); else if (sheet) sheet.focus({ preventScroll: true }); }, 40);
  }
  function closeModal(silent) {
    const root = $('#modalRoot');
    if (!root || !root.classList.contains('on')) return;
    root.classList.remove('on'); root.innerHTML = ''; root.setAttribute('aria-hidden', 'true');
    if (!$('#ritual').classList.contains('on')) document.body.classList.remove('no-scroll');
    modalMode = null;
    if (!silent) {
      const { route, param } = parseHash();
      if (route === 'roster' && param) history.replaceState(null, '', '#/roster');
      if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }
  }

  function playerModalHtml(p) {
    const fam = familyOf(p);
    const len3 = p.name.length >= 3 ? ' len3' : '';
    const feats = p.lineups.filter((L) => L.f), rest = p.lineups.filter((L) => !L.f);
    const inCmp = roster.compare.includes(p.id);
    return `<div class="modal-topbar"><button type="button" class="modal-close" data-close aria-label="关闭">×</button></div>
      <div class="pm-cover" style="--acc:${p.accent};--acc2:${p.accent2}">
        <div class="pm-cover-grid">
          <div>
            <div class="pm-kicker"><span class="pm-fam"><i></i>${fam.name}</span><span class="pm-no">NO.${p.id} / 22</span><span class="pm-no">上手难度 ${p.difficulty.toFixed(1)} / 5</span></div>
            <h2 class="pm-name${len3}">${esc(p.name)}</h2>
            <div class="pm-epithet"><b>${esc(p.epithet)}</b><i></i><span>${esc(p.persona)}</span></div>
            <p class="pm-persona">“${esc(p.sign)}”</p>
            <blockquote class="pm-quote">“${esc(p.quote)}”<br><span style="font-family:var(--sans);font-size:12px;font-weight:500;color:var(--ink-3);letter-spacing:.05em">—— ${esc(p.name)} · 棋手语录</span></blockquote>
            <div class="pm-actions">
              <button type="button" class="btn btn-primary btn-sm" data-pm-start>测测 ta 是不是我的本命 ${SVG.arrowSm}</button>
              <button type="button" class="btn btn-line btn-sm${inCmp ? ' on' : ''}" data-pm-cmp="${p.id}">${inCmp ? '✓ 已加入对比' : '＋ 加入对比'}</button>
            </div>
          </div>
          <div class="pm-art" aria-hidden="true"><div class="pm-art-ghost">${esc(p.name[0])}</div><img src="${p.img.portrait}" alt=""></div>
        </div>
      </div>
      <div class="pm-body">
        <div class="pm-tags">${p.keywords.map((k) => `<span class="mini-tag">#${esc(k)}</span>`).join('')}<span class="mini-tag">可玩阵容 ${p.lineups.length} 套</span><span class="mini-tag">${fam.name}</span></div>
        <div class="pm-grid">
          <div class="pm-read">
            <div class="read-persona"><span>本命人格</span>${esc(p.persona)}</div>
            <p class="read-lead">${esc(p.read[0])}</p>
            <div class="read-body"><p>${esc(p.read[1])}</p></div>
            <div class="sign-quote"><div class="sq-seal">签</div><div><p>${esc(p.sign)}</p><small>${esc(p.name)}的本命签</small></div></div>
          </div>
          <div class="pm-side">
            <div class="side-card"><h4>棋风体检 <small>STYLE DNA</small></h4>${statRows(p)}</div>
            <div class="side-card"><h4>官方技能 <small>OFFICIAL KIT</small></h4>${p.skills.map((s) => `<div class="pm-skill-full"><div class="sf-head"><span class="skill-cat">${esc(s.cat)}</span><span class="skill-name">${esc(s.name)}</span></div><p>${esc(s.desc)}</p></div>`).join('')}</div>
          </div>
        </div>
        <div class="pm-lineups">
          <div class="pm-lineups-head">
            <div><h3>${esc(p.name)}能玩的阵容，<span style="color:${p.accent}">${p.lineups.length} 套全列</span></h3><p>点开任意一套，查看英雄构成、运营节奏和站位要点。</p></div>
            <span class="lineups-count">已列全 <b>${p.lineups.length}</b> 套</span>
          </div>
          <div class="featured-grid">${feats.map((L, i) => featuredLineupCard(L, p, i)).join('')}</div>
          ${rest.length ? `<div class="lineup-list-title">其余 ${rest.length} 套 · 全部列出</div><div class="lineup-rows">${rest.map((L, i) => compactLineupRow(L, p, i)).join('')}</div>` : ''}
        </div>
      </div>`;
  }

  function openPlayerModal(id, push) {
    const p = P[id];
    if (!p) return;
    openModal(playerModalHtml(p), 'pm-sheet');
    modalMode = 'player';
    if (push && activeRoute === 'roster') history.pushState(null, '', `#/roster/${id}`);
    const startBtn = $('[data-pm-start]', $('#modalRoot'));
    if (startBtn) startBtn.addEventListener('click', () => { closeModal(true); startQuiz(); });
    const cmpBtn = $('[data-pm-cmp]', $('#modalRoot'));
    if (cmpBtn) cmpBtn.addEventListener('click', () => {
      const res = toggleCompare(id);
      if (res === null) return;
      cmpBtn.classList.toggle('on', res);
      cmpBtn.textContent = res ? '✓ 已加入对比' : '＋ 加入对比';
    });
  }

  function lineupModalHtml(L, p) {
    const cc = campColor(L.camp);
    const eq = L.equip ? `<div class="lm-box"><h4>装备与资源</h4><p>${esc(L.equip)}</p></div>` : '';
    return `<div class="modal-topbar"><button type="button" class="modal-close" data-close aria-label="关闭">×</button></div>
      <div class="lm-head" style="--cc:${cc}">
        <div class="lm-meta"><span class="camp-chip" style="--cc:${cc}">${esc(L.camp)}</span>${tagsHtml(L)}<span class="lc-tag">棋手 · ${esc(p.name)}</span></div>
        <h2 class="lm-title">${esc(L.n)}</h2>
        <div class="lm-stats"><span>官方评分<b>${L.score > 0 ? L.score.toFixed(1) : '—'}</b></span><span>热度<b>${fmtUse(L.use)}</b></span><span>作者<b>${esc(L.author)}</b></span><span>发布<b>${esc(L.date)}</b></span><span>英雄<b>${L.heroes.length} 名</b></span></div>
      </div>
      <div class="lm-body">
        <p class="lm-brief">${esc(L.brief || '这套阵容的详细思路暂未收录，欢迎到官方阵容页查看原作者说明。')}</p>
        <div class="lm-label">英雄构成</div>
        <div class="lm-heroes">${L.heroes.map((h) => `<span class="lm-hero">${h.i ? `<img src="${h.i}" alt="" loading="lazy">` : ''}${esc(h.n)}</span>`).join('')}</div>
        ${(L.pos || L.counter || L.equip) ? `<div class="lm-label">实战要点</div><div class="lm-cols">${L.pos ? `<div class="lm-box"><h4>站位思路</h4><p>${esc(L.pos)}</p></div>` : ''}${L.counter ? `<div class="lm-box"><h4>克制与防范</h4><p>${esc(L.counter)}</p></div>` : ''}${eq}</div>` : ''}
        ${(L.talents.length || L.effects.length) ? `<div class="lm-label">天赋与效果牌推荐</div><div class="lm-chips">${L.talents.map((t) => `<span class="lc-tag" style="font-size:12.5px;padding:5px 10px">天赋 · ${esc(t)}</span>`).join('')}${L.effects.map((t) => `<span class="lc-tag" style="font-size:12.5px;padding:5px 10px">效果 · ${esc(t)}</span>`).join('')}</div>` : ''}
        ${L.ops.length ? `<div class="lm-label">运营节奏</div><ol class="lm-steps">${L.ops.map((o) => `<li>${o.r ? `<b>${esc(o.r)}</b>` : ''}${esc(o.d)}</li>`).join('')}</ol>` : ''}
        <p class="lm-note">以上内容整理自官方阵容页公开展示的阵容说明（作者：${esc(L.author)}），仅作阵容思路参考。对局有随机性，请结合来牌、站位与对手阵容灵活调整。</p>
      </div>`;
  }
  function openLineupModal(id) {
    const item = LINEUP_INDEX[id];
    if (!item) { toast('阵容详情暂时找不到，请刷新页面再试'); return; }
    openModal(lineupModalHtml(item.L, item.p), 'lm-sheet');
    modalMode = 'lineup';
  }

  function compareColHtml(p) {
    const fam = familyOf(p);
    const inCmp = roster.compare.includes(p.id);
    return `<div class="cmp-col" style="--acc:${p.accent};--acc2:${p.accent2}">
      <div class="cmp-top"><img src="${p.img.avatar}" alt="${esc(p.name)}"><div><small>NO.${p.id} · ${fam.name}</small><h4>${esc(p.name)}</h4></div></div>
      <p class="cmp-persona">${esc(p.epithet)} / ${esc(p.persona)}</p>
      <div class="cmp-tags">${p.keywords.map((k) => `<span class="mini-tag">#${esc(k)}</span>`).join('')}</div>
      <p class="cmp-sign">“${esc(p.sign)}”</p>
      <div class="side-card" style="padding:15px 16px;box-shadow:3px 3px 0 rgba(34,27,19,.08);border-radius:16px;margin-bottom:12px"><h4 style="margin-bottom:10px;font-size:16px">棋风体检 <small>上手难度 ${p.difficulty.toFixed(1)} / 5</small></h4>${statRows(p)}</div>
      <div class="cmp-section-label">全部可玩阵容 <span>${p.lineups.length} 套 · 全列</span></div>
      <div class="cmp-chips">${p.lineups.map((L) => `<button type="button" class="lchip" data-lineup="${L.id}" title="查看《${esc(L.n)}》"><i style="--cc:${campColor(L.camp)}"></i>${esc(L.n)}</button>`).join('')}</div>
      <div class="cmp-actions"><button type="button" class="btn btn-line" data-open-player="${p.id}">看完整档案</button><button type="button" class="btn btn-primary" data-cmp-start="${p.id}">测测我的本命</button></div>
    </div>`;
  }
  function openCompareModal() {
    if (roster.compare.length < 2) { toast('先选 2–3 位棋手，再开始对比'); return; }
    const ids = roster.compare.slice();
    const html = `<div class="modal-topbar"><button type="button" class="modal-close" data-close aria-label="关闭">×</button></div>
      <div class="cmp-head"><span class="sec-kicker">SIDE BY SIDE</span><h3>本命候选，同台对线</h3><p>从棋风定位、上手难度到全部可玩阵容，一次看清。点任意阵容名可展开详情，点“看完整档案”可看人格解读，点“测测我的本命”直接用 8 道题做决定。</p></div>
      <div class="cmp-grid" style="--n:${ids.length}">${ids.map((id) => compareColHtml(P[id])).join('')}</div>
      <div class="cmp-note">对比栏最多同时放 3 位棋手，可在图鉴卡片或总表里随时增减。以上数据与图鉴同源（官方公开资料，截至 2026-12-23）。</div>`;
    openModal(html, 'cmp-sheet');
    modalMode = 'compare';
  }

  function toggleCompare(id) {
    if (!P[id]) return null;
    const i = roster.compare.indexOf(id);
    if (i >= 0) { roster.compare.splice(i, 1); }
    else {
      if (roster.compare.length >= 3) { toast('最多同时对比 3 位棋手，先取消一位吧'); return null; }
      roster.compare.push(id);
    }
    syncCompareUI();
    return roster.compare.includes(id);
  }
  function cmpTrayHtml() {
    const n = roster.compare.length;
    if (!n) return '';
    return `<span class="ct-label">对比候选</span><div class="ct-avatars">${roster.compare.map((id) => `<img src="${P[id].img.avatar}" alt="${esc(P[id].name)}" title="${esc(P[id].name)}">`).join('')}</div><span class="ct-count"><b>${n}</b> / 3</span><button type="button" class="ct-btn" data-open-compare ${n < 2 ? 'disabled' : ''}>开始对比 →</button><button type="button" class="ct-clear" data-clear-compare>清空</button>`;
  }
  function syncCompareUI() {
    const tray = $('#cmpTray');
    if (tray) { tray.innerHTML = cmpTrayHtml(); tray.classList.toggle('on', roster.compare.length > 0); }
    $$('.pcard-cmp, .rt-cmp').forEach((btn) => {
      const on = roster.compare.includes(btn.dataset.cmp);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '✓ 已选' : '＋ 对比';
      const card = btn.closest('.pcard'); if (card) card.classList.toggle('cmp-on', on);
    });
    const pmBtn = $('[data-pm-cmp]', $('#modalRoot'));
    if (pmBtn) { const on = roster.compare.includes(pmBtn.dataset.pmCmp); pmBtn.classList.toggle('on', on); pmBtn.textContent = on ? '✓ 已加入对比' : '＋ 加入对比'; }
  }

  /* ==========================================================================
     ROSTER
     ========================================================================== */
  function filteredPlayers() {
    const q = roster.q.trim().toLowerCase();
    return ROSTER_ORDER.filter((id) => {
      const p = P[id];
      if (roster.family !== 'all' && p.family !== roster.family) return false;
      if (!q) return true;
      const hay = [p.name, p.epithet, p.persona, p.quote, p.sign, p.mechanic, ...p.keywords, ...p.skills.map((s) => s.name + ' ' + s.desc), familyOf(p).name, ...p.lineups.map((L) => L.n + ' ' + L.camp)].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  function renderRoster() {
    const totalL = DATA.meta.totalLineups;
    return `<div class="roster-page">
      <section class="page-head roster-head">
        <span class="page-ghost" aria-hidden="true">鉴</span>
        <div class="container">
          <div class="eyebrow"><span class="seal">ROSTER · 棋手图鉴</span><span class="line"></span><span>22 位棋手 / ${totalL} 套阵容</span></div>
          <h1 class="page-title">棋手<em>图鉴</em></h1>
          <p class="page-sub">先看人，再看阵容。每位棋手的性格、机制、上手难度，以及 ta 能玩的<strong>全部阵容</strong>，都在这里一套不藏地列全。还可以挑 2–3 位棋手同台对比。</p>
          <div class="page-stats">
            <div class="ps-item"><b>22<i>位</i></b><span>在册棋手</span></div>
            <div class="ps-item"><b>${totalL}<i>套</i></b><span>可玩阵容全收录</span></div>
            <div class="ps-item"><b>6<i>路</i></b><span>棋风阵营</span></div>
            <div class="ps-item"><b>1<i>个</i></b><span>属于你的本命</span></div>
          </div>
        </div>
      </section>
      <section class="roster-controls">
        <div class="container controls-inner">
          <label class="search-box">${SVG.search}<input id="rosterSearch" type="search" placeholder="搜棋手 / 标签 / 阵容" aria-label="搜索棋手、标签或阵容" value="${esc(roster.q)}" autocomplete="off"></label>
          <div class="fam-filters" id="famFilters" role="group" aria-label="按棋风筛选">
            <button type="button" class="fchip ${roster.family === 'all' ? 'on' : ''}" data-family="all"><span>全部</span><i>${PIDS.length}</i></button>
            ${FAM_ORDER.map((fk) => `<button type="button" class="fchip ${roster.family === fk ? 'on' : ''}" data-family="${fk}" style="--fc:${F[fk].color}"><i class="fdot"></i><span>${F[fk].name}</span><i>${F[fk].count}</i></button>`).join('')}
          </div>
          <div class="view-toggle" role="group" aria-label="视图切换">
            <button type="button" class="vt-btn ${roster.view === 'cards' ? 'on' : ''}" data-view="cards">卡片图鉴</button>
            <button type="button" class="vt-btn ${roster.view === 'table' ? 'on' : ''}" data-view="table">阵容总表</button>
          </div>
        </div>
      </section>
      <section class="roster-main"><div class="container" id="rosterBody"></div></section>
      <div class="cmp-tray" id="cmpTray" aria-live="polite"></div>
    </div>`;
  }

  function rosterBodyHtml() {
    const list = filteredPlayers();
    if (!list.length) {
      return `<div class="empty-state"><div class="es-glyph">空</div><h3>这一手，没搜到人</h3><p>换个关键词，或者回到全部棋手看看。22 位棋手都在，总有一位藏着你的本命。</p><button type="button" class="btn btn-line btn-sm" data-reset-filters>清空搜索与筛选</button></div>`;
    }
    // 手机端没有横向空间铺总表：统一走卡片视图（总表仅在平板/桌面生效）
    const narrowRoster = window.matchMedia('(max-width: 620px)').matches;
    if (roster.view === 'table' && !narrowRoster) {
      const total = list.reduce((a, id) => a + P[id].lineups.length, 0);
      return `<div class="rtable">
        <div class="rt-head"><span>棋手 / 本命人格</span><span>棋风</span><span>上手难度</span><span>全部可玩阵容（一套不藏）</span><span>操作</span></div>
        ${list.map((id) => {
          const p = P[id], fam = familyOf(p), on = roster.compare.includes(id);
          return `<div class="rt-row">
            <button type="button" class="rt-player" data-open-player="${id}"><img src="${p.img.avatar}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><small>${esc(p.epithet)} · ${esc(p.persona)}</small></span></button>
            <div><span class="rt-fam" style="--fc:${fam.color}"><i></i>${fam.name}</span></div>
            <div class="rt-diff">${diffDots(p)}<span>${p.difficulty.toFixed(1)} / 5</span></div>
            <div class="rt-lineups">${p.lineups.map((L) => `<button type="button" class="lchip ${L.f ? 'lchip-hot' : ''}" data-lineup="${L.id}" title="查看《${esc(L.n)}》详情：${esc(L.camp)} · ${L.score > 0 ? L.score.toFixed(1) + ' 分' : '官方推荐'}"><i style="--cc:${campColor(L.camp)}"></i>${esc(L.n)}</button>`).join('')}</div>
            <div class="rt-actions"><button type="button" class="mini-btn rt-cmp ${on ? 'on' : ''}" data-cmp="${id}" aria-pressed="${on}">${on ? '✓ 已选' : '＋ 对比'}</button><button type="button" class="mini-btn" data-open-player="${id}">看档案</button></div>
          </div>`;
        }).join('')}
        <div class="rt-foot-note">当前显示 ${list.length} 位棋手，共 ${total} 套可玩阵容 · 每行按人气推荐排序，前 4 套为本命首选（红框标出）；点任意阵容名可展开英雄构成、运营步骤与站位要点。</div>
      </div>`;
    }
    return `<div class="pgrid">${list.map((id) => {
      const p = P[id], fam = familyOf(p), on = roster.compare.includes(id);
      return `<article class="pcard ${on ? 'cmp-on' : ''}" data-player="${id}" style="--acc:${p.accent};--acc2:${p.accent2}" tabindex="0" role="button" aria-label="翻开${esc(p.name)}的棋手档案">
        <div class="pcard-art">
          <span class="pcard-ghost" aria-hidden="true">${esc(p.name[0])}</span>
          <img class="pcard-bust" src="${p.img.bust}" alt="${esc(p.name)}" loading="lazy">
          <span class="pcard-fam"><i></i>${fam.name}</span><span class="pcard-no">NO.${p.id}</span>
          <button type="button" class="pcard-cmp ${on ? 'on' : ''}" data-cmp="${id}" aria-pressed="${on}" aria-label="将${esc(p.name)}加入对比">${on ? '✓ 已选' : '＋ 对比'}</button>
          <div class="pcard-name"><b>${esc(p.name)}</b><i>${esc(p.epithet)}</i></div>
        </div>
        <div class="pcard-body">
          <p class="pcard-persona">${esc(p.persona)}</p>
          <div class="pcard-tags">${p.keywords.slice(0, 2).map((k) => `<span class="mini-tag">#${esc(k)}</span>`).join('')}</div>
          <div class="pcard-foot"><span>${diffDots(p)}${p.difficulty.toFixed(1)}</span><span class="pcard-count">${p.lineups.length} 套阵容</span><span class="open">翻开档案 ${SVG.arrowSm}</span></div>
        </div>
      </article>`;
    }).join('')}</div>`;
  }

  function updateRosterBody() {
    const body = $('#rosterBody');
    if (!body) return;
    body.innerHTML = rosterBodyHtml();
    initReveal();
  }

  function initRoster() {
    const search = $('#rosterSearch');
    if (search) {
      search.addEventListener('input', () => { roster.q = search.value; updateRosterBody(); });
      search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { search.value = ''; roster.q = ''; updateRosterBody(); } });
    }
    const filters = $('#famFilters');
    if (filters) filters.addEventListener('click', (e) => {
      const b = e.target.closest('[data-family]'); if (!b) return;
      roster.family = b.dataset.family;
      $$('[data-family]', filters).forEach((x) => x.classList.toggle('on', x.dataset.family === roster.family));
      updateRosterBody();
    });
    const vt = $('.view-toggle');
    if (vt) vt.addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]'); if (!b) return;
      roster.view = b.dataset.view;
      $$('[data-view]', vt).forEach((x) => x.classList.toggle('on', x.dataset.view === roster.view));
      updateRosterBody();
    });
    const app = $('#app');
    if (app) app.addEventListener('click', (e) => {
      if (activeRoute !== 'roster') return;
      const reset = e.target.closest('[data-reset-filters]');
      if (reset) {
        roster.family = 'all'; roster.q = ''; if (search) search.value = '';
        if (filters) $$('[data-family]', filters).forEach((x) => x.classList.toggle('on', x.dataset.family === 'all'));
        updateRosterBody(); return;
      }
      const cmp = e.target.closest('[data-cmp]');
      if (cmp) { e.preventDefault(); toggleCompare(cmp.dataset.cmp); return; }
      const card = e.target.closest('.pcard');
      if (card && !e.target.closest('.pcard-cmp')) { openPlayerModal(card.dataset.player, true); return; }
      const oc = e.target.closest('[data-open-compare]');
      if (oc) { if (!oc.disabled) openCompareModal(); return; }
      const cc = e.target.closest('[data-clear-compare]');
      if (cc) { roster.compare = []; syncCompareUI(); return; }
    });
    if (app) app.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest && e.target.closest('.pcard');
      if (card && e.target === card) { e.preventDefault(); openPlayerModal(card.dataset.player, true); }
    });
    updateRosterBody();
    syncCompareUI();
  }

  /* ==========================================================================
     ACTIVITY
     ========================================================================== */
  const FORTUNE_POOL = [
    { yi: '开黑上分，连胜拉满', ji: '空城卖血，看不起低费牌' },
    { yi: '相信下一发，大胆刷新', ji: '把金币当命，死活不花' },
    { yi: '给主C让资源，专心养神', ji: '三心二意换核，雨露均沾' },
    { yi: '撑伞护短，保住核心', ji: '让输出独自站前排' },
    { yi: '先算经济，再谈梦想', ji: '上头梭哈，输了怪发牌员' },
    { yi: '多养几个，人人有等级', ji: '资源全砸挂件，大哥饿肚子' },
    { yi: '研究对手站位，针对布阵', ji: '闭眼抄作业，撞阵容不回头' },
    { yi: '稳住血量，等一手大成型', ji: '前期乱刷，后期没牌' },
    { yi: '和朋友组局，热闹开黑', ji: '单排生闷气，越打越沉默' },
    { yi: '打出节目效果，快乐至上', ji: '为了烂分，丢了笑容' },
  ];
  function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function fortuneOf(pid) {
    const day = todayStr();
    const idx = hashStr(day + ':' + pid) % FORTUNE_POOL.length;
    const f = FORTUNE_POOL[idx];
    const p = P[pid];
    return { yi: f.yi, ji: f.ji, verse: p.sign, sub: `今日签文取自 ${p.name} 的棋手语录。宜忌按今日日期与本命推演，图个乐，别当真。`, p };
  }
  function fortuneSeed() {
    ensureToday();
    if (!roster.fortune.id) {
      if (state.fortune && state.fortune.date === todayStr() && P[state.fortune.id]) { roster.fortune.id = state.fortune.id; roster.fortune.drawn = true; }
      else { roster.fortune.id = state.resultId || '25'; roster.fortune.drawn = false; }
    }
    if (!P[roster.fortune.id]) roster.fortune.id = '25';
  }
  function renderBoard() {
    const el = $('#boardPanel'); if (!el) return;
    ensureToday();
    const counts = state.votes.counts;
    const all = PIDS.slice().sort((a, b) => ((P[b].seed + (counts[b] || 0)) - (P[a].seed + (counts[a] || 0))) || (P[b].seed - P[a].seed));
    const maxV = P[all[0]].seed + (counts[all[0]] || 0);
    const totalV = state.votes.used || 0;
    const shown = roster.showAllBoard ? all : all.slice(0, 10);
    const rows = shown.map((id, i) => {
      const p = P[id], fam = familyOf(p), v = p.seed + (counts[id] || 0);
      const voted = (counts[id] || 0) > 0, noVotes = totalV >= 3;
      const dis = voted || noVotes;
      return `<div class="board-row${roster.boardJust === id ? ' just' : ''}">
        <span class="br-rank">${i + 1}</span>
        <span class="br-avatar"><img src="${p.img.avatar}" alt="" loading="lazy"></span>
        <div class="br-main"><div class="br-top"><span class="br-name">${esc(p.name)}</span><span class="br-fam">${esc(p.epithet)}</span></div><div class="br-bar"><i style="--w:${Math.max(18, (v / maxV) * 100).toFixed(1)}%;--acc:${p.accent}"></i></div></div>
        <div class="br-right"><span class="br-votes">${v}</span><button type="button" class="vote-btn" data-vote="${id}" ${dis ? 'disabled' : ''}>${voted ? '✓ 已投' : (noVotes ? '已投完' : '＋ 应援')}</button></div>
      </div>`;
    }).join('');
    el.innerHTML = `<div class="ap-head"><div class="ap-title"><span class="ap-seal">援</span><div><h2>今日应援榜</h2><small>内测初始值 + 你的本机投票 · 实时重排</small></div></div><div class="votes-left">今日剩余 <b>${Math.max(0, 3 - totalV)}</b> / 3 票</div></div>
      <div class="ap-note">内测体验说明：榜单初始值用于演示排序，你投出的每一票只保存在本机浏览器；正式活动上线后将接入服务端实时票数与奖励规则。</div>
      <div class="board">${rows}</div>
      <button type="button" class="board-more" id="boardMore">${roster.showAllBoard ? '收起，只看前 10 位 ↑' : `展开全部 ${all.length} 位棋手 ↓`}</button>`;
    roster.boardJust = null;
  }
  function renderFortunePanel(shake) {
    const el = $('#fortunePanel'); if (!el) return;
    fortuneSeed();
    const f = fortuneOf(roster.fortune.id);
    const p = f.p, fam = familyOf(p), drawn = roster.fortune.drawn;
    el.innerHTML = `<div class="ap-head"><div class="ap-title"><span class="ap-seal" style="background:${p.accent}">签</span><div><h2>今日本命棋签</h2><small>每日一签 · 宜忌图个乐</small></div></div></div>
      <div class="ap-body">
        <div class="fortune-player"><img src="${p.img.avatar}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.epithet)} · ${fam.name}</small></div><button type="button" class="cycle-btn" id="cycleFortune">换一位 ↻</button></div>
        <div class="fortune-card${shake ? ' shake' : ''}">
          <div class="fc-stamp" aria-hidden="true">今日<br>棋签</div>
          ${drawn ? `<p class="fc-verse">“${esc(f.verse)}”</p><div class="fc-yiji"><span class="yj yi"><b>宜</b>${esc(f.yi)}</span><span class="yj ji"><b>忌</b>${esc(f.ji)}</span></div><p class="fc-sub">${esc(f.sub)}</p>` : `<p class="fc-verse" style="color:var(--ink-3);letter-spacing:.08em">签筒已备好，<br>就等你伸手一抽。</p><div class="fc-yiji"><span class="yj yi"><b>宜</b>今日宜：抽一支棋签</span><span class="yj ji"><b>忌</b>今日忌：犹豫不决</span></div><p class="fc-sub">以你的本命棋手为签主，抽一支今天的宜忌签。每天只能抽一次，但可以换不同棋手看看。</p>`}
        </div>
        <div class="fortune-actions"><button type="button" class="btn btn-primary btn-sm" id="drawFortune">${drawn ? '已抽今日签 · 再晃一下签筒' : '抽今日棋签'} ${SVG.spark}</button>${state.resultId && state.resultId !== roster.fortune.id ? '<button type="button" class="cycle-btn" id="fortuneToMine">换回我的本命</button>' : ''}</div>
      </div>`;
  }
  function drawFortune() {
    if (roster.fortune.drawn) { renderFortunePanel(true); return; }
    const el = $('#fortunePanel');
    const card = el ? $('.fortune-card', el) : null;
    if (card) card.classList.add('shake');
    setTimeout(() => {
      roster.fortune.drawn = true;
      state.fortune = { date: todayStr(), id: roster.fortune.id };
      save();
      renderFortunePanel(true);
    }, 460);
  }
  function cycleFortune(preferId) {
    const pool = PIDS;
    let cur = roster.fortune.id;
    if (preferId && P[preferId]) cur = preferId;
    else for (let k = 0; k < 12; k++) { const nx = pool[Math.floor(Math.random() * pool.length)]; if (nx !== roster.fortune.id) { cur = nx; break; } }
    roster.fortune.id = cur; roster.fortune.drawn = false;
    renderFortunePanel(true);
  }
  function renderTasks() {
    const el = $('#tasksPanel'); if (!el) return;
    ensureToday();
    const d1 = !!state.resultId, d2 = !!state.shareMade, d3 = (state.votes.used || 0) >= 3;
    const done = (d1 ? 1 : 0) + (d2 ? 1 : 0) + (d3 ? 1 : 0);
    const earned = done === 3;
    el.innerHTML = `<div class="ap-head"><div class="ap-title"><span class="ap-seal" style="background:var(--jade)">任</span><div><h2>内测应援任务</h2><small>完成 ${done} / 3 · 进度只保存在本机</small></div></div></div>
      <div class="ap-body">
        <div class="task ${d1 ? 'done' : ''}"><span class="task-check">✓</span><div class="task-body"><b>完成一次本命测试</b><small>8 道题，找到你的本命棋手</small></div></div>
        <div class="task ${d2 ? 'done' : ''}"><span class="task-check">✓</span><div class="task-body"><b>生成一张本命牌</b><small>在结果页把本命做成可保存的牌</small></div></div>
        <div class="task ${d3 ? 'done' : ''}"><span class="task-check">✓</span><div class="task-body"><b>为棋手投出 3 票</b><small>每天 3 票，每位棋手限投 1 票</small></div></div>
        <div class="task-badge ${earned ? 'earned' : ''}"><span class="tb-seal">${earned ? '应援<br>小官' : '待<br>解锁'}</span><div class="tb-txt"><b>${earned ? '「内测应援官」已集齐' : '集齐三项，点亮「内测应援官」'}</b><small>${earned ? '截图留个念。正式活动上线后，任务徽章与奖励规则会同步升级。' : '这是内测体验徽章，不是实物奖品；正式活动奖励以后续公告为准。'}</small></div></div>
      </div>`;
  }
  function pairDefault() {
    if (!roster.pair.a) roster.pair.a = state.resultId || '25';
    if (!roster.pair.b) {
      const a = P[roster.pair.a];
      let b = a.bestWith && a.bestWith !== roster.pair.a ? a.bestWith : (roster.pair.a === '25' ? '21' : '25');
      roster.pair.b = b;
    }
  }
  function renderPair() {
    const el = $('#pairPanel'); if (!el) return;
    pairDefault();
    const a = P[roster.pair.a], b = P[roster.pair.b];
    const info = pairInfo(a.id, b.id);
    const pickerOpen = !!roster.pickFor;
    const pickName = roster.pickFor === 'a' ? '搭子 A' : '搭子 B';
    el.innerHTML = `<div class="pair-inner">
      <div class="pair-copy">
        <span class="sec-kicker" style="color:var(--jade)">DUO SYNERGY</span>
        <h2>搭子合拍测试</h2>
        <p>选两位棋手，看看他们凑一桌是“天作之合”还是“互相伤害”。默认帮你放好了本命和 ta 的灵魂搭子，也可以自己换人。</p>
        <div class="pair-slots">
          <button type="button" class="pair-slot" data-pick="a" aria-label="更换搭子A ${esc(a.name)}"><img src="${a.img.avatar}" alt=""><div><b>${esc(a.name)}</b><small>${esc(a.epithet)} · 点我换人</small></div></button>
          <span class="pair-plus" aria-hidden="true">+</span>
          <button type="button" class="pair-slot" data-pick="b" aria-label="更换搭子B ${esc(b.name)}"><img src="${b.img.avatar}" alt=""><div><b>${esc(b.name)}</b><small>${esc(b.epithet)} · 点我换人</small></div></button>
        </div>
      </div>
      <div class="pair-result">
        <span class="pr-kicker">合拍指数</span>
        <div class="pair-score"><b>${info.pct}</b><i>%</i><span>${info.kind === 'best' ? '官方认证好搭子' : info.kind === 'rival' ? '越吵越有节目效果' : info.kind === 'self' ? '自己就是最好的搭子' : '推演默契值'}</span></div>
        <p class="pair-verdict">${esc(info.verdict)}</p>
        <p class="pair-reason">${esc(info.reason)}</p>
        <div class="pair-bar"><i style="--w:${info.pct}%"></i></div>
        <div class="pair-tags">${info.tags.map((t) => `<span class="mini-tag">#${esc(t)}</span>`).join('')}</div>
      </div>
    </div>
    <div class="pair-picker${pickerOpen ? ' on' : ''}" id="pairPicker">
      <div class="pp-head"><span>为${pickName}换一位棋手</span><button type="button" class="pp-close" id="ppClose">收起</button></div>
      <div class="pp-grid">${ROSTER_ORDER.map((id) => { const p = P[id]; const on = (roster.pickFor === 'a' ? roster.pair.a : roster.pair.b) === id; return `<button type="button" class="pp-item${on ? ' on' : ''}" data-ppick="${id}"><img src="${p.img.avatar}" alt="" loading="lazy"><span>${esc(p.name)}</span>` + `</button>`; }).join('')}</div>
    </div>`;
    if (pickerOpen) { const pk = $('#pairPicker'); if (pk) { /* keep visible, scroll into view if needed */ } }
  }
  function renderActivity() {
    return `<div class="activity-page">
      <section class="page-head act-head">
        <span class="page-ghost" aria-hidden="true">局</span>
        <div class="container">
          <div class="eyebrow"><span class="live-pill"><i class="live-dot"></i>内测体验版</span><span class="line"></span><span>ACTIVITY · 本命应援计划</span></div>
          <h1 class="page-title">本命<em>应援计划</em></h1>
          <p class="page-sub">把你的本命，送上应援榜首。每天 3 票，投给最像你的那位棋手；再抽一支今日棋签，找一个能一起开黑的搭子。内测期间所有互动都在本机完成，干净、轻量、不折腾。</p>
          <div class="act-time"><span>内测期 <b>2026.12.23 — 2027.01.06</b></span><span class="sep-dot"></span><span>当前为前端体验版：票数、任务与棋签保存在你的浏览器</span></div>
        </div>
      </section>
      <div class="container" id="actRoot">
        <div class="act-grid">
          <div class="act-panel leader-panel"><div id="boardPanel"></div></div>
          <div class="act-side">
            <div class="act-panel fortune-panel" id="fortunePanel"></div>
            <div class="act-panel tasks-panel" id="tasksPanel"></div>
          </div>
        </div>
        <div class="act-panel pair-panel" id="pairPanel"></div>
        <p class="act-disclaimer">活动说明：本页为《本命棋手》内测体验版的活动模块，榜单初始值用于演示排序，投票、任务进度、今日棋签与搭子测试结果均只保存在你的本机浏览器，不会上传服务器；正式上线后将接入服务端实时榜单，并公布完整活动规则与奖励。本活动为玩家向趣味企划，非《王者万象棋》官方活动。</p>
      </div>
    </div>`;
  }
  function initActivity() {
    ensureToday();
    fortuneSeed();
    const root = $('#actRoot');
    if (!root) return;
    const rerenderAll = () => { renderBoard(); renderFortunePanel(false); renderTasks(); renderPair(); };
    root.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('#boardMore')) { roster.showAllBoard = !roster.showAllBoard; renderBoard(); return; }
      const vb = t.closest('[data-vote]');
      if (vb) {
        const id = vb.dataset.vote; ensureToday();
        if ((state.votes.counts[id] || 0) >= 1) { toast('每位棋手每天只能投 1 票，换一位吧'); return; }
        if (state.votes.used >= 3) { toast('今日 3 票已投完，明天再来'); return; }
        state.votes.used += 1; state.votes.counts[id] = (state.votes.counts[id] || 0) + 1; save();
        roster.boardJust = id; renderBoard(); renderTasks();
        toast(`已为 ${P[id].name} 投出 1 票 · 今日还剩 ${3 - state.votes.used} 票`);
        return;
      }
      if (t.closest('#drawFortune')) { drawFortune(); return; }
      if (t.closest('#cycleFortune')) { cycleFortune(); return; }
      if (t.closest('#fortuneToMine')) { cycleFortune(state.resultId); return; }
      const pick = t.closest('[data-pick]');
      if (pick) { roster.pickFor = roster.pickFor === pick.dataset.pick ? null : pick.dataset.pick; renderPair(); return; }
      if (t.closest('#ppClose')) { roster.pickFor = null; renderPair(); return; }
      const pp = t.closest('[data-ppick]');
      if (pp) { if (roster.pickFor === 'a') roster.pair.a = pp.dataset.ppick; else roster.pair.b = pp.dataset.ppick; roster.pickFor = null; renderPair(); return; }
    });
    rerenderAll();
  }

  /* ==========================================================================
     GLOBAL EVENTS
     ========================================================================== */
  document.addEventListener('click', (e) => {
    const closeEl = e.target.closest('[data-close]');
    if (closeEl && closeEl.closest('#modalRoot')) { e.preventDefault(); closeModal(); return; }
    if (e.target.classList && e.target.classList.contains('modal-mask')) { closeModal(); return; }
    const lineupEl = e.target.closest('[data-lineup]');
    if (lineupEl) { e.preventDefault(); openLineupModal(lineupEl.dataset.lineup); return; }
    const openPlayerEl = e.target.closest('[data-open-player]');
    if (openPlayerEl) { e.preventDefault(); openPlayerModal(openPlayerEl.dataset.openPlayer, activeRoute === 'roster'); return; }
    const startFromCmp = e.target.closest('[data-cmp-start]');
    if (startFromCmp) { e.preventDefault(); closeModal(true); startQuiz(); return; }
  });

  document.addEventListener('keydown', (e) => {
    const root = $('#modalRoot');
    if (root && root.classList.contains('on')) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        const f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', root).filter((el) => !el.disabled && el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (activeRoute !== 'quiz' || !quizCtx || $('#ritual').classList.contains('on')) return;
    const k = e.key;
    if (/^[1-4]$/.test(k)) { e.preventDefault(); quizCtx.choose(parseInt(k, 10) - 1); return; }
    const letter = k.toLowerCase();
    if (['a', 'b', 'c', 'd'].includes(letter)) { e.preventDefault(); quizCtx.choose(['a', 'b', 'c', 'd'].indexOf(letter)); return; }
    if (k === 'ArrowLeft' || k === 'Backspace') { e.preventDefault(); quizCtx.goBack(); }
  });

  window.addEventListener('hashchange', renderRoute);
  window.addEventListener('scroll', () => { const h = $('#siteHead'); if (h) h.classList.toggle('scrolled', window.scrollY > 10); }, { passive: true });

  /* ------------------------------ boot ------------------------------ */
  if (!location.hash) { history.replaceState(null, '', '#/home'); }
  renderRoute();
  const h = $('#siteHead'); if (h) h.classList.toggle('scrolled', window.scrollY > 10);
})();
