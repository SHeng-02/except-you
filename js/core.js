/* =========================================================
   Core: state, run/best tracking, stage scaling, screens,
   dialogs, and level API
   ========================================================= */
(function () {
  'use strict';
  const LG = window.LG = window.LG || {};
  const W = 360, H = 640, SAVE_KEY = 'anybody-can-find-love.v2';
  const doc = document;

  const $ = function (s, r) { return (r || doc).querySelector(s); };
  const $$ = function (s, r) { return Array.from((r || doc).querySelectorAll(s)); };
  const el = function (tag, cls, html) { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const rnd = function (a, b) { return a + Math.random() * (b - a); };
  const rndInt = function (a, b) { return Math.floor(rnd(a, b + 1)); };
  const pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  const shuffle = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const normWords = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim(); };
  const pad2 = function (n) { return String(n).padStart(2, '0'); };
  const fmtTime = function (ms) { const t = Math.max(0, Math.floor(ms / 1000)); return Math.floor(t / 3600) + ':' + pad2(Math.floor(t / 60) % 60) + ':' + pad2(t % 60); };
  LG.util = { $, $$, el, clamp, lerp, rnd, rndInt, pick, shuffle, esc, normWords, pad2, fmtTime, W, H };

  /* ---------- SVG pieces ---------- */
  const HEART = 'M50 90 C20 68 4 48 4 29 C4 15 14 5 27 5 C37 5 45 11 50 20 C55 11 63 5 73 5 C86 5 96 15 96 29 C96 48 80 68 50 90 Z';
  const HL = 'M50 20 C45 11 37 5 27 5 C14 5 4 15 4 29 C4 48 20 68 50 90 L56 74 L43 61 L57 47 L44 35 Z';
  const HR = 'M50 20 C55 11 63 5 73 5 C86 5 96 15 96 29 C96 48 80 68 50 90 L56 74 L43 61 L57 47 L44 35 Z';

  function finger(bx, by, cx, cy, tx, ty, w0, w1) {
    const L = [], R = [], N = 16;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const x = u * u * bx + 2 * u * t * cx + t * t * tx, y = u * u * by + 2 * u * t * cy + t * t * ty;
      const dx = 2 * u * (cx - bx) + 2 * t * (tx - cx), dy = 2 * u * (cy - by) + 2 * t * (ty - cy);
      const len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      let w = (w0 + (w1 - w0) * t) / 2;
      if (t > 0.78) w *= 1 - (t - 0.78) / 0.22;
      L.push([x + nx * w, y + ny * w]); R.push([x - nx * w, y - ny * w]);
    }
    let d = 'M' + L[0][0].toFixed(1) + ' ' + L[0][1].toFixed(1);
    for (let i = 1; i <= N; i++) d += 'L' + L[i][0].toFixed(1) + ' ' + L[i][1].toFixed(1);
    for (let i = N - 1; i >= 0; i--) d += 'L' + R[i][0].toFixed(1) + ' ' + R[i][1].toFixed(1);
    return d + 'Z';
  }
  LG.svg = {
    heart: function (cls) { return '<svg class="heart ' + (cls || '') + '" viewBox="0 0 100 100" aria-hidden="true"><path d="' + HEART + '"/></svg>'; },
    broken: function (cls) { return '<svg class="heart broken ' + (cls || '') + '" viewBox="-8 -4 116 106" aria-hidden="true"><g class="hl"><path d="' + HL + '"/></g><g class="hr"><path d="' + HR + '"/></g></svg>'; },
    hand: function (cls) {
      return '<svg class="hand ' + (cls || '') + '" viewBox="0 0 200 260" aria-hidden="true"><g fill="currentColor">' +
        '<path d="M72 262 L80 178 Q100 166 122 178 L132 262 Z"/>' +
        '<path d="M60 150 Q56 112 82 102 Q100 96 120 102 Q146 112 142 150 Q142 188 100 192 Q60 188 60 150 Z"/>' +
        '<path d="' + finger(72, 152, 40, 152, 6, 114, 21, 12) + '"/>' +
        '<path d="' + finger(74, 118, 50, 78, 36, 18, 17, 11) + '"/>' +
        '<path d="' + finger(90, 108, 82, 58, 84, 2, 18, 11) + '"/>' +
        '<path d="' + finger(108, 106, 116, 58, 126, 8, 17, 11) + '"/>' +
        '<path d="' + finger(126, 114, 150, 80, 172, 30, 15, 10) + '"/>' +
        '</g></svg>';
    },
    pigeon: function () {
      return '<svg class="pigeon" viewBox="0 0 120 92" aria-hidden="true">' +
        '<path d="M44 66 L42 84 M36 84 L48 84 M64 66 L66 84 M60 84 L72 84" stroke="#d49a2a" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<path d="M14 58 Q12 34 42 32 Q60 22 76 34 Q98 40 106 56 Q86 70 50 68 Q28 68 14 58 Z" fill="#3a3a3a"/>' +
        '<path d="M26 44 Q50 36 72 52 Q50 62 26 44 Z" fill="#6c6c6c"/>' +
        '<circle cx="80" cy="24" r="12" fill="#3a3a3a"/>' +
        '<path d="M90 22 L104 26 L90 30 Z" fill="#d49a2a"/>' +
        '<circle cx="83" cy="22" r="2.4" fill="#fff"/>' +
        '<path class="tear" d="M76 34 q-3 5 0 8 q3 -3 0 -8 Z" fill="#4aa8ff"/>' +
        '</svg>';
    },
    sitter: function () {
      return '<svg viewBox="0 0 110 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="44" cy="18" r="12" fill="currentColor" stroke="none"/>' +
        '<path d="M44 38 L46 80" stroke-width="22"/>' +
        '<path d="M50 46 L70 72" stroke-width="10"/>' +
        '<path d="M46 84 L84 80" stroke-width="14"/>' +
        '<path d="M84 80 L86 110" stroke-width="11"/>' +
        '<path d="M86 110 L96 112" stroke-width="6"/>' +
        '</g></svg>';
    }
  };

  /* ---------- save data ---------- */
  function fresh() {
    return {
      run: Array(8).fill(null),
      best: Array(8).fill(null),
      endings: {},
      muted: false,
      lv6: null // { codes: string[], target: number, targetCode: string, solved: boolean }
    };
  }
  LG.state = fresh();
  LG.load = function () {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (d && typeof d === 'object') {
        if (Array.isArray(d.run)) LG.state.run = LG.state.run.map(function (_, i) { return [0, 1, 2].indexOf(d.run[i]) >= 0 ? d.run[i] : null; });
        if (Array.isArray(d.best)) LG.state.best = LG.state.best.map(function (_, i) { return [0, 1, 2].indexOf(d.best[i]) >= 0 ? d.best[i] : null; });
        if (d.endings && typeof d.endings === 'object') LG.state.endings = d.endings;
        LG.state.muted = !!d.muted;
        if (d.lv6 && Array.isArray(d.lv6.codes) && typeof d.lv6.targetCode === 'string') {
          LG.state.lv6 = {
            codes: d.lv6.codes.map(String),
            target: Number(d.lv6.target) || 0,
            targetCode: String(d.lv6.targetCode),
            solved: !!d.lv6.solved
          };
        }
      }
    } catch (e) {}
  };
  LG.save = function () { try { localStorage.setItem(SAVE_KEY, JSON.stringify(LG.state)); } catch (e) {} };
  LG.resetSave = function () { const m = LG.state.muted; LG.state = fresh(); LG.state.muted = m; LG.save(); };
  LG.resetRun = function () { LG.state.run = Array(8).fill(null); LG.state.lv6 = null; LG.save(); };
  LG.sumArr = function (arr) { return arr.reduce(function (a, v) { return a + (v || 0); }, 0); };
  LG.total = function (useRun) { return LG.sumArr(useRun ? LG.state.run : LG.state.best); };
  LG.allPlayed = function (useRun) { return (useRun ? LG.state.run : LG.state.best).every(function (v) { return v !== null; }); };
  LG.playedAny = function () { return LG.state.best.some(function (v) { return v !== null; }); };
  LG.levels = LG.levels || [];
  LG.current = null;
  LG.activeMode = 'run';

  /* ---------- stage ---------- */
  let tv, stage, screen, overlay, toastEl, trans, transLabel, transCtx, grainCtx, osdL, osdR, osdS, osdSnd, osdMenu;
  let transTimer = 0, toastTimer = 0, transOn = false, lastGrain = 0, lastT = 0;
  LG.clock = 0;
  LG.scale = 1;

  function fit() {
    const pad = window.innerWidth > 700 ? 24 : 0;
    const s = Math.min((window.innerWidth - pad * 2) / W, (window.innerHeight - pad * 2) / H);
    LG.scale = s;
    tv.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
  }
  function drawNoise(ctx, w, h) {
    const img = ctx.createImageData(w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = (Math.random() * 255) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }
  function tick(t) {
    const dt = Math.min(100, Math.max(0, t - lastT) || 16); lastT = t; LG.clock += dt;
    osdR.textContent = 'SP ' + fmtTime(LG.osd.t0 == null ? 0 : LG.clock - LG.osd.t0);
    if (t - lastGrain > 85) { lastGrain = t; drawNoise(grainCtx, 360, 640); }
    if (transOn) drawNoise(transCtx, 120, 214);
    requestAnimationFrame(tick);
  }
  LG.flash = function (ms, label) {
    trans.classList.add('show'); transLabel.textContent = label || ''; transOn = true;
    clearTimeout(transTimer);
    transTimer = setTimeout(function () { trans.classList.remove('show'); transOn = false; }, ms || 220);
  };
  function toast(text, ms) {
    toastEl.innerHTML = text; toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2400);
  }
  LG.toast = toast;

  LG.osd = {
    t0: null, showScore: false, useRun: false,
    set: function (left, showScore, useRun) {
      osdL.textContent = left;
      this.showScore = !!showScore;
      this.useRun = !!useRun;
      this.refresh();
    },
    refresh: function () {
      if (!this.showScore) { osdS.textContent = ''; return; }
      osdS.textContent = (this.useRun ? 'RUN ' : 'BEST ') + LG.total(this.useRun) + '/16';
    }
  };

  function setTheme(t) { stage.className = 'theme-' + (t || 'paper'); }
  function clearAll() {
    if (LG.current) { try { LG.current.destroy(); } catch (e) {} LG.current = null; }
    screen.innerHTML = ''; overlay.className = ''; overlay.innerHTML = '';
    toastEl.classList.remove('show');
    if (window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e) {} }
  }

  /* ---------- per-level API ---------- */
  function makeApi(root, index, mode) {
    const cleanups = []; let ended = false;
    const api = {
      root: root, index: index, mode: mode,
      now: function () { return LG.clock; },
      on: function (target, type, fn, opts) { target.addEventListener(type, fn, opts); cleanups.push(function () { target.removeEventListener(type, fn, opts); }); },
      later: function (fn, ms) { const id = setTimeout(fn, ms); cleanups.push(function () { clearTimeout(id); }); return id; },
      every: function (fn, ms) { const id = setInterval(fn, ms); cleanups.push(function () { clearInterval(id); }); return id; },
      frame: function (fn) {
        let id = 0, last = LG.clock;
        const loop = function () { const t = LG.clock, dt = t - last; last = t; fn(dt, t); id = requestAnimationFrame(loop); };
        id = requestAnimationFrame(loop); cleanups.push(function () { cancelAnimationFrame(id); });
      },
      cleanup: function (fn) { cleanups.push(fn); },
      pt: function (e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; },
      drag: function (node, h) {
        let id = null;
        api.on(node, 'pointerdown', function (e) {
          if (id !== null || (e.button != null && e.button > 0)) return;
          id = e.pointerId;
          try { node.setPointerCapture(id); } catch (err) {}
          if (h.start) h.start(api.pt(e), e);
          e.preventDefault();
        });
        api.on(node, 'pointermove', function (e) { if (e.pointerId !== id) return; if (h.move) h.move(api.pt(e), e); });
        const up = function (e) { if (e.pointerId !== id) return; id = null; if (h.end) h.end(api.pt(e), e); };
        api.on(node, 'pointerup', up);
        api.on(node, 'pointercancel', up);
      },
      type: function (node, text, o) {
        o = o || {}; const speed = o.speed || 40; let k = 0; node.textContent = '';
        const id = setInterval(function () {
          k++; node.textContent = text.slice(0, k);
          if (o.sound !== false) LG.audio.sfx.key();
          if (k >= text.length) { clearInterval(id); if (o.done) o.done(); }
        }, speed);
        api.cleanup(function () { clearInterval(id); });
      },
      toast: toast,
      shake: function (node) { node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake'); },
      end: function (kind, info) {
        if (ended) return; ended = true;
        finishLevel(index, kind, info || {}, mode);
      }
    };
    api.destroy = function () { cleanups.forEach(function (f) { try { f(); } catch (e) {} }); cleanups.length = 0; };
    return api;
  }

  /* ---------- dialogs ---------- */
  function showIntro(lv, i, onStart) {
    overlay.innerHTML = '<div class="win dlg intro"><div class="title"><span>LEVEL ' + (i + 1) + ' / 8 — ' + esc(lv.name) + '</span><i>×</i></div><div class="body">' +
      '<div class="line"><span class="tag">GOAL</span><div><div class="en">' + esc(lv.intro.goal) + '</div><div class="zh">' + esc(lv.intro.goalZh) + '</div></div></div>' +
      '<div class="line"><span class="tag red">PERFECT</span><div><div class="en">' + esc(lv.intro.perfect) + '</div><div class="zh">' + esc(lv.intro.perfectZh) + '</div></div></div>' +
      '<div class="actions"><button class="w98 primary" type="button" data-act="start">START ▶ 开始</button></div></div></div>';
    overlay.className = 'show';
    $('[data-act=start]', overlay).addEventListener('click', function () {
      LG.audio.unlock(); LG.audio.sfx.beep();
      overlay.className = ''; overlay.innerHTML = '';
      onStart();
    });
  }

  function finishLevel(i, kind, info, mode) {
    const pts = kind === 'perfect' ? 2 : kind === 'pass' ? 1 : 0;
    const prevBest = LG.state.best[i];
    const isNew = prevBest !== null && pts > prevBest;
    if (mode === 'run') LG.state.run[i] = pts;
    if (prevBest === null || pts > prevBest) LG.state.best[i] = pts;
    LG.save();
    LG.osd.refresh();
    const sfx = LG.audio.sfx;
    if (kind === 'perfect') sfx.perfect(); else if (kind === 'pass') sfx.good(); else sfx.bad();
    setTimeout(function () { showResult(i, kind, info, mode, pts, isNew); }, info.delay == null ? 900 : info.delay);
  }

  function showResult(i, kind, info, mode, pts, isNew) {
    const head = kind === 'perfect' ? 'PERFECT' : kind === 'pass' ? 'PASSED' : 'FAILED';
    const icon = kind === 'perfect' ? '♥♥' : kind === 'pass' ? '♥' : '✕';
    const last = i >= LG.levels.length - 1;
    overlay.innerHTML = '<div class="win dlg"><div class="title"><span>LEVEL ' + (i + 1) + ' — ' + head + '</span><i>×</i></div><div class="body">' +
      '<div class="res ' + kind + '"><div class="ico">' + icon + '</div><div><div class="en">' + esc(info.en || '') + '</div><div class="zh">' + esc(info.zh || '') + '</div></div></div>' +
      '<div class="pts">+' + pts + ' pt' + (pts === 1 ? '' : 's') + ' · 本关 +' + pts + ' 分　|　BEST 最佳 ' + LG.state.best[i] + '/2' + (isNew ? ' <b>NEW!</b>' : '') + '</div>' +
      '<div class="actions">' +
      '<button class="w98" type="button" data-act="menu">' + (mode === 'run' ? 'MENU' : 'LEVELS') + '</button>' +
      '<button class="w98" type="button" data-act="retry">RETRY 重试</button>' +
      '<button class="w98 primary" type="button" data-act="next">' + (last ? 'ENDING ▶ 结局' : 'NEXT ▶ 下一关') + '</button>' +
      '</div></div></div>';
    overlay.className = 'show';
    LG.audio.sfx.beep();
    $('[data-act=menu]', overlay).addEventListener('click', function () { LG.audio.sfx.click(); if (mode === 'run') LG.showTitle(); else LG.showLevels(); });
    $('[data-act=retry]', overlay).addEventListener('click', function () { LG.audio.sfx.click(); LG.startLevel(i, mode); });
    $('[data-act=next]', overlay).addEventListener('click', function () {
      LG.audio.sfx.click();
      if (last) LG.showEnding(mode === 'run');
      else LG.startLevel(i + 1, mode);
    });
  }

  /* ---------- screens ---------- */
  LG.startLevel = function (i, mode) {
    const lv = LG.levels[i];
    if (!lv) { LG.showEnding(mode === 'run'); return; }
    LG.activeMode = mode || 'run';
    clearAll();
    setTheme(lv.theme);
    LG.osd.set('PLAY ▶ LV ' + (i + 1) + '/8', true, LG.activeMode === 'run');
    LG.osd.t0 = LG.clock;
    const root = el('div', 'lv l' + (i + 1));
    screen.appendChild(root);
    const api = makeApi(root, i, LG.activeMode);
    LG.current = api;
    LG.flash(170);
    showIntro(lv, i, function () { lv.start(api); });
  };

  LG.startRun = function (freshRun) {
    if (freshRun || LG.allPlayed(true)) LG.resetRun();
    const i = LG.state.run.findIndex(function (v) { return v === null; });
    LG.startLevel(i < 0 ? 0 : i, 'run');
  };

  LG.showTitle = function () {
    clearAll(); setTheme('paper');
    LG.osd.set('PLAY ▶', LG.playedAny(), false); LG.osd.t0 = null;
    const total = LG.total(false), any = LG.playedAny();
    const hasOngoingRun = LG.state.run.some(function (v) { return v !== null; }) && !LG.allPlayed(true);
    const e = LG.endingFor(total);
    const unlockedCount = Object.keys(LG.state.endings).filter(function (k) { return LG.state.endings[k]; }).length;
    const bestLine = any
      ? 'BEST ' + total + '/16 · ENDINGS ' + unlockedCount + '/5' + (LG.allPlayed(false) ? ' · ' + e.title : '') +
        '<span class="zh">最佳 ' + total + '/16 · 已解锁结局 ' + unlockedCount + '/5</span>'
      : '8 LEVELS · SCORE 0–16 · 5 ENDINGS<span class="zh">8 个关卡 · 0-16 分 · 5 种结局</span>';
    const root = el('div', 'title',
      '<div class="t-heart">' + LG.svg.heart() + '</div>' +
      '<div class="t-any">ANYBODY</div>' +
      '<div class="t-can"><svg viewBox="0 0 360 118" aria-hidden="true">' +
        '<defs><clipPath id="canHeartClip"><path transform="translate(132 0) scale(1.18)" d="M50 90 C20 68 4 48 4 29 C4 15 14 5 27 5 C37 5 45 11 50 20 C55 11 63 5 73 5 C86 5 96 15 96 29 C96 48 80 68 50 90 Z"/></clipPath></defs>' +
        '<text x="180" y="84" text-anchor="middle" font-family="Arial Black,Impact,Helvetica Neue,sans-serif" font-weight="900" font-size="82" fill="#121212">CAN</text>' +
        '<path transform="translate(132 0) scale(1.18)" d="M50 90 C20 68 4 48 4 29 C4 15 14 5 27 5 C37 5 45 11 50 20 C55 11 63 5 73 5 C86 5 96 15 96 29 C96 48 80 68 50 90 Z" fill="#121212"/>' +
        '<text x="180" y="84" text-anchor="middle" font-family="Arial Black,Impact,Helvetica Neue,sans-serif" font-weight="900" font-size="82" fill="#f4f2ed" clip-path="url(#canHeartClip)">CAN</text>' +
      '</svg></div>' +
      '<div class="t-find">find</div>' +
      '<div class="t-love">LOVE</div>' +
      '<div class="t-except">(except you)</div>' +
      '<div class="t-sub">an interactive VHS game in 8 chapters<span class="zh">改编自短片的 8 关互动网页游戏</span></div>' +
      '<div class="t-btns">' +
        '<button class="btn" type="button" data-act="play">▶ ' + (hasOngoingRun ? 'CONTINUE 继续' : 'PLAY 开始') + '</button>' +
        '<div class="t-row">' +
          (hasOngoingRun ? '<button class="btn sm ghost" type="button" data-act="newrun">NEW RUN 重开</button>' : '') +
          '<button class="btn sm ghost" type="button" data-act="levels">LEVELS 关卡</button>' +
        '</div>' +
      '</div>' +
      '<div class="t-best">' + bestLine + '</div>' +
      '<div class="t-credit">inspired by “ANYBODY CAN FIND LOVE (except you)”</div>');
    screen.appendChild(root);
    root.addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      LG.audio.unlock(); LG.audio.sfx.click();
      if (b.dataset.act === 'play') LG.startRun(false);
      else if (b.dataset.act === 'newrun') LG.startRun(true);
      else LG.showLevels();
    });
  };

  LG.showLevels = function () {
    clearAll(); setTheme('paper');
    LG.osd.set('PLAY ▶', true, false); LG.osd.t0 = null;
    const total = LG.total(false), all = LG.allPlayed(false);
    const marks = function (v) { return v === null ? '—' : v === 0 ? '✕' : v === 1 ? '♥' : '♥♥'; };
    const tiles = LG.levels.map(function (lv, i) {
      const v = LG.state.best[i];
      return '<button class="tile" type="button" data-i="' + i + '"><span class="n">' + (i + 1) + '</span><span class="nm">' + esc(lv.name) + '<br>' + esc(lv.zh) + '</span><span class="sc n' + v + '">' + marks(v) + '</span></button>';
    }).join('');
    const ends = LG.endings.map(function (e, k) {
      const on = !!LG.state.endings[e.id];
      return '<div class="end' + (on ? '' : ' locked') + (all && LG.endingFor(total).id === e.id ? ' cur' : '') + '"><span>' + (k + 1) + '. ' + (on ? e.title + ' ' + e.zh : '???') + '</span><span>' + (e.min === e.max ? e.min : e.min + '–' + e.max) + ' pts</span></div>';
    }).join('');
    const root = el('div', 'levels',
      '<div class="hd">CHAPTERS<span class="zh">章节选择（单关重玩记录最高分）</span></div>' +
      '<div class="grid">' + tiles + '</div>' +
      '<div class="sum">BEST TOTAL <b>' + total + '</b> / 16<span class="zh">历史最高总分 ' + total + ' / 16' + (all ? ' · 对应结局：' + LG.endingFor(total).title : '') + '</span></div>' +
      '<div class="ends">' + ends + '</div>' +
      '<div class="row-center back"><button class="btn sm ghost" type="button" data-act="back">◀ BACK 返回</button>' + (all ? '<button class="btn sm" type="button" data-act="ending">ENDING ▶ 结局</button>' : '') + '</div>' +
      '<div class="row-center reset"><button type="button" data-act="reset">reset all save data · 清除全部存档</button></div>');
    screen.appendChild(root);
    root.addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-act],[data-i]'); if (!b) return;
      LG.audio.unlock(); LG.audio.sfx.click();
      if (b.dataset.i != null) LG.startLevel(+b.dataset.i, 'select');
      else if (b.dataset.act === 'back') LG.showTitle();
      else if (b.dataset.act === 'ending') LG.showEnding(false);
      else if (b.dataset.act === 'reset') {
        if (b.dataset.sure) { LG.resetSave(); LG.showLevels(); toast('Save cleared. 已清除全部进度'); }
        else { b.dataset.sure = '1'; b.textContent = 'click again to confirm · 再点一次确认'; }
      }
    });
  };

  /* ---------- boot ---------- */
  LG.boot = function () {
    tv = $('#tv'); stage = $('#stage'); screen = $('#screen'); overlay = $('#overlay'); toastEl = $('#toast'); trans = $('#transition'); transLabel = $('#transition .ns');
    osdL = $('#osd-l'); osdR = $('#osd-r'); osdS = $('#osd-s'); osdSnd = $('#osd-snd'); osdMenu = $('#osd-menu');
    grainCtx = $('#fx-grain').getContext('2d');
    transCtx = $('#transition canvas').getContext('2d');
    LG.load();
    LG.audio.setMuted(LG.state.muted);
    osdSnd.textContent = LG.state.muted ? '♪ OFF' : '♪ ON';
    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', fit);
    stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    stage.addEventListener('pointerdown', function () { LG.audio.unlock(); }, true);
    osdSnd.addEventListener('click', function () {
      LG.state.muted = !LG.state.muted; LG.save();
      LG.audio.setMuted(LG.state.muted);
      osdSnd.textContent = LG.state.muted ? '♪ OFF' : '♪ ON';
      LG.audio.sfx.click();
    });
    osdMenu.addEventListener('click', function () { LG.audio.sfx.click(); LG.showTitle(); });
    requestAnimationFrame(tick);
    LG.showTitle();
    const m = (location.hash || '').match(/lv=(\d)/);
    if (m) LG.startLevel(clamp(+m[1] - 1, 0, 7), 'select');
  };
})();
