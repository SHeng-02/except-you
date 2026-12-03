/* =========================================================
   The 8 interactive levels
   ========================================================= */
(function () {
  'use strict';
  const LG = window.LG;
  const U = LG.util, $ = U.$, $$ = U.$$, el = U.el, clamp = U.clamp, lerp = U.lerp, rnd = U.rnd, rndInt = U.rndInt, pick = U.pick, shuffle = U.shuffle, esc = U.esc, normWords = U.normWords;
  LG.levels = [];

  function stageRect() { return document.getElementById('stage').getBoundingClientRect(); }
  function stageBox(node) {
    const m = node.getBoundingClientRect(), s = stageRect();
    return {
      left: (m.left - s.left) / s.width * 360,
      right: (m.right - s.left) / s.width * 360,
      top: (m.top - s.top) / s.height * 640,
      bottom: (m.bottom - s.top) / s.height * 640
    };
  }

  /* ---------- shared helpers ---------- */
  function ecg(x, c, A) {
    const g = function (d, s) { return Math.exp(-(d * d) / (2 * s * s)); };
    const d = x - c;
    return A * (-0.13 * g(d + 26, 7) + 0.16 * g(d + 7, 3) - 1.0 * g(d, 3) + 0.26 * g(d - 8, 3.6) - 0.24 * g(d - 30, 10));
  }
  function ecgPath(beats, baseY, A, x0, x1, rippleFn) {
    let d = '';
    for (let x = x0; x <= x1; x += 2) {
      let y = rippleFn ? rippleFn(x) : 0;
      for (let k = 0; k < beats.length; k++) y += ecg(x, beats[k], A);
      d += (d ? 'L' : 'M') + x + ' ' + (baseY + y).toFixed(1);
    }
    return d;
  }
  LG.ecgPath = ecgPath;

  function diff(a, b) { let n = 0; for (let i = 0; i < 4; i++) if (a[i] !== b[i]) n++; return n; }
  function makeCodes(k) {
    const out = []; let guard = 0;
    while (out.length < k && guard++ < 20000) {
      const c = String(rndInt(100, 9999)).padStart(4, '0');
      if (c === '0000') continue;
      if (out.every(function (o) { return diff(o, c) >= 2; })) out.push(c);
    }
    return out;
  }
  LG.makeCodes = makeCodes;

  // Exact GF(2) Lights Out solver for 9x9
  function solveLights(bits) {
    const n = 81, rows = [];
    for (let i = 0; i < n; i++) {
      const r = new Uint8Array(n + 1), c = i % 9;
      r[i] = 1; if (c > 0) r[i - 1] = 1; if (c < 8) r[i + 1] = 1; if (i >= 9) r[i - 9] = 1; if (i < 72) r[i + 9] = 1;
      r[n] = bits[i]; rows.push(r);
    }
    const where = new Int16Array(n).fill(-1); let rank = 0;
    for (let c = 0; c < n && rank < n; c++) {
      let p = -1;
      for (let i = rank; i < n; i++) if (rows[i][c]) { p = i; break; }
      if (p < 0) continue;
      const tmp = rows[rank]; rows[rank] = rows[p]; rows[p] = tmp;
      for (let i = 0; i < n; i++) if (i !== rank && rows[i][c]) for (let j = c; j <= n; j++) rows[i][j] ^= rows[rank][j];
      where[c] = rank++;
    }
    for (let i = rank; i < n; i++) if (rows[i][n]) return null;
    const base = new Uint8Array(n), free = [];
    for (let c = 0; c < n; c++) { if (where[c] >= 0) base[c] = rows[where[c]][n]; else free.push(c); }
    const basis = free.map(function (f) {
      const v = new Uint8Array(n); v[f] = 1;
      for (let c = 0; c < n; c++) if (where[c] >= 0) v[c] = rows[where[c]][f];
      return v;
    });
    let best = null;
    const nb = Math.min(basis.length, 12), combos = 1 << nb;
    for (let m = 0; m < combos; m++) {
      const v = base.slice();
      for (let k = 0; k < nb; k++) if ((m >> k) & 1) for (let c = 0; c < n; c++) v[c] ^= basis[k][c];
      let w = 0; for (let c = 0; c < n; c++) w += v[c];
      if (!best || w < best.w) best = { w: w, v: v };
    }
    const out = [];
    for (let i = 0; i < n; i++) if (best.v[i]) out.push(i);
    return out;
  }
  LG.solveLights = solveLights;

  /* =======================================================
     LEVEL 1 — TUNE IN (align the overlapping frequency segment)
     ======================================================= */
  LG.levels.push({
    name: 'TUNE IN', zh: '调频', theme: 'paper',
    intro: {
      goal: 'Drag the red frequency band until its central heartbeat overlaps the black one, then click LOCK IN. Locking while misaligned fails.',
      goalZh: '拖动红色频段，让中间的心跳波形与黑色频段重合，再点击锁定。没对上就点击会直接失败。',
      perfect: 'Lock it in within 15 seconds.',
      perfectZh: '15 秒内成功锁定。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx;
      const off0 = (Math.random() < 0.5 ? -1 : 1) * rnd(54, 86);
      root.innerHTML =
        '<div class="l1-count"><span></span><i class="caret"></i></div>' +
        '<div class="l1-heart">' + LG.svg.heart() + '</div>' +
        '<div class="l1-scope"><svg viewBox="0 0 360 178">' +
          '<rect class="zone" x="132" y="26" width="96" height="106" rx="4"/>' +
          '<line class="base" x1="0" y1="92" x2="360" y2="92"/>' +
          '<path class="band fixed" d=""/>' +
          '<g class="mover"><path class="band move" d=""/><g class="grip" transform="translate(180 0)"><rect x="-32" y="138" width="64" height="19"/><text x="0" y="151" text-anchor="middle">◀ DRAG ▶</text></g></g>' +
          '<circle class="ring" cx="180" cy="92" r="46"/>' +
        '</svg></div>' +
        '<div class="l1-meter"><span>OVERLAP 重合度</span> <b>0%</b><div class="bar"><i></i></div></div>' +
        '<div class="l1-time">TIME 0.0s / 15s</div>' +
        '<div class="row-center"><button class="btn lock" type="button">LOCK IN 锁定</button></div>';

      const mover = $('.mover', root), meterB = $('.l1-meter b', root), barI = $('.l1-meter .bar i', root), timeEl = $('.l1-time', root), scope = $('.l1-scope', root);
      const baseY = 92, A = 48;
      // Fixed band has main heartbeat at x=180 + left ambient pulse; movable red band has matching heartbeat at x=180 + right ambient ripple
      const dFixed = ecgPath([52, 180], baseY, A, -20, 380, function (x) {
        return x > 240 ? Math.sin((x - 240) * 0.14) * 5 : 0;
      });
      const dMove = ecgPath([180, 312], baseY, A, -110, 470, function (x) {
        return x < 120 ? Math.sin((120 - x) * 0.16) * 5 : 0;
      });
      $('.band.fixed', root).setAttribute('d', dFixed);
      $('.band.move', root).setAttribute('d', dMove);

      let off = off0, dragging = false, sx = 0, so = 0, done = false;
      const t0 = api.now();
      function render() {
        mover.setAttribute('transform', 'translate(' + off.toFixed(1) + ' 0)');
        const ov = clamp(1 - Math.abs(off) / 86, 0, 1);
        meterB.textContent = Math.round(ov * 100) + '%';
        barI.style.width = (ov * 100).toFixed(0) + '%';
        root.classList.toggle('ok', Math.abs(off) <= 6);
      }
      render();
      api.type($('.l1-count span', root), 'there are\n8,142,907,331\npeople.', { speed: 44 });

      function setOff(v) {
        v = clamp(v, -104, 104);
        if (Math.abs(v) < 4.5) v = 0;
        if (v !== off) {
          const was = off;
          off = v;
          render();
          if (off === 0 && was !== 0) sfx.tick();
        }
      }
      api.drag(scope, {
        start: function (p) { if (done) return; dragging = true; sx = p.x; so = off; },
        move: function (p) { if (!dragging || done) return; setOff(so + p.x - sx); },
        end: function () { dragging = false; }
      });
      api.on(window, 'keydown', function (e) {
        if (done) return;
        if (e.key === 'ArrowLeft') { setOff(off - 3); e.preventDefault(); }
        else if (e.key === 'ArrowRight') { setOff(off + 3); e.preventDefault(); }
      });
      api.frame(function () {
        if (done) return;
        const t = (api.now() - t0) / 1000;
        timeEl.textContent = 'TIME ' + t.toFixed(1) + 's / 15s';
        timeEl.classList.toggle('late', t > 15);
      });
      $('.btn.lock', root).addEventListener('click', function () {
        if (done) return; done = true;
        const t = api.now() - t0;
        if (Math.abs(off) <= 6) {
          root.classList.add('locked'); sfx.heart(0.6);
          api.later(function () { sfx.heart(0.5); }, 450);
          const fast = t <= 15000;
          api.end(fast ? 'perfect' : 'pass', {
            en: fast ? 'The heartbeat bands overlapped. Signal locked.' : 'Locked in — just past the 15-second mark.',
            zh: fast ? '两段频段的心跳重合了，锁定成功。' : '锁定成功，但超过了 15 秒。',
            delay: 1350
          });
        } else {
          sfx.hiss(0.9); LG.flash(900, 'NO SIGNAL');
          api.end('fail', { en: 'The two bands never lined up. No signal.', zh: '两段频段没有重合，没有信号。', delay: 1300 });
        }
      });
    }
  });

  /* =======================================================
     LEVEL 2 — UNDER THE HEART (move heart, type "except you")
     ======================================================= */
  LG.levels.push({
    name: 'UNDER THE HEART', zh: '爱心之下', theme: 'paper',
    intro: {
      goal: 'Move the heart to uncover the hidden words. Type them into the box before the black hands grab “love.”',
      goalZh: '挪开爱心查看下面隐藏的字。在黑手抓住“love”之前把隐藏信息输进框里。',
      perfect: 'Submit the hidden words before the hands pass 50%.',
      perfectZh: '在黑手进度不到 50% 时输入正确。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx;
      root.innerHTML =
        '<div class="l2-blob" style="left:-34px;top:92px;width:120px;height:120px"></div>' +
        '<div class="l2-blob" style="left:246px;top:130px;width:150px;height:150px"></div>' +
        '<div class="l2-blob" style="left:14px;top:280px;width:86px;height:86px"></div>' +
        '<div class="l2-a">ANYBODY CAN</div>' +
        '<div class="l2-b">FIND</div>' +
        '<div class="l2-secret"><span>(except you)</span><svg class="ring" viewBox="0 0 202 62"><ellipse cx="101" cy="31" rx="96" ry="27"/></svg></div>' +
        '<div class="l2-love">love.</div>' +
        '<div class="l2-heart">' + LG.svg.broken() + '<span class="drag-cue">MOVE ME<br>挪开我</span></div>' +
        '<div class="l2-hand left">' + LG.svg.hand() + '</div>' +
        '<div class="l2-hand right">' + LG.svg.hand() + '</div>' +
        '<div class="l2-form"><input type="text" placeholder="hidden words · 藏着的字" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" disabled><button class="btn sm" type="button" disabled>SEND 发送</button></div>' +
        '<div class="l2-meter"><span>HANDS 黑手</span><div class="bar"><i></i></div><b>0%</b></div>';

      const heart = $('.l2-heart', root), secret = $('.l2-secret', root), handL = $('.l2-hand.left', root), handR = $('.l2-hand.right', root), love = $('.l2-love', root);
      const input = $('.l2-form input', root), btn = $('.l2-form button', root), meter = $('.l2-meter', root), barI = $('.l2-meter i', root), barB = $('.l2-meter b', root);
      const HX = 180, HY = 236, DUR = 18000;
      let px = HX, py = HY, ox = 0, oy = 0, moved = 0, started = false, tStart = 0, prog = 0, over = false, retreat = false, grabbed = false;

      function placeHeart() { heart.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)'; }
      function placeHands(p, t) {
        const wob = Math.sin(t / 70) * 1.4 + (Math.random() - 0.5) * 1.6;
        // Right hand creeping in from bottom-right
        const rx = lerp(356, 246, p), ry = lerp(618, 494, p), rr = lerp(-14, -46, p);
        handR.style.transform = 'translate(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px) rotate(' + (rr + wob).toFixed(2) + 'deg)';
        // Left hand creeping in from bottom-left (just like the video!)
        const lx = lerp(4, 114, p), ly = lerp(618, 496, p), lr = lerp(14, 46, p);
        handL.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px) rotate(' + (lr - wob).toFixed(2) + 'deg)';
      }
      placeHeart(); placeHands(0, 0);

      function begin() {
        started = true; tStart = api.now();
        heart.classList.add('moved');
        secret.classList.add('show');
        input.disabled = false; btn.disabled = false;
        sfx.thud();
        api.later(function () { if (!over) input.focus(); }, 60);
      }

      api.drag(heart, {
        start: function (p) { if (over) return; ox = px - p.x; oy = py - p.y; heart.classList.add('grab'); },
        move: function (p) {
          if (over) return;
          px = clamp(p.x + ox, 40, 320); py = clamp(p.y + oy, 108, 316);
          moved = Math.max(moved, Math.hypot(px - HX, py - HY));
          placeHeart();
          if (!started && moved > 14) begin();
        },
        end: function () { heart.classList.remove('grab'); }
      });

      api.frame(function (dt, t) {
        if (!started) { placeHands(0, t); return; }
        if (!over) prog = clamp((api.now() - tStart) / DUR, 0, 1);
        else if (retreat) prog = Math.max(0, prog - dt / 600);
        barI.style.width = (prog * 100).toFixed(1) + '%';
        barB.textContent = Math.round(prog * 100) + '%';
        meter.classList.toggle('danger', prog >= 0.65);
        if (!grabbed) placeHands(prog, t);
        if (!over && prog >= 1) grab();
      });

      function grab() {
        over = true; grabbed = true; input.disabled = true; btn.disabled = true;
        sfx.thud(); sfx.bad();
        love.style.transition = 'transform .55s cubic-bezier(.6,-0.3,.7,1)';
        love.style.transform = 'translate(0, 260px) scale(.85) rotate(14deg)';
        handR.style.transition = 'transform .55s cubic-bezier(.6,-0.3,.7,1)';
        handR.style.transform = 'translate(380px, 680px) rotate(-40deg)';
        handL.style.transition = 'transform .55s cubic-bezier(.6,-0.3,.7,1)';
        handL.style.transform = 'translate(-20px, 680px) rotate(40deg)';
        api.end('fail', { en: 'Too slow. The black hands dragged love away.', zh: '太慢了。黑手把“love”抓走了。', delay: 1450 });
      }

      function submit() {
        if (!started || over) return;
        const v = normWords(input.value);
        if (!v) { api.shake(input); return; }
        over = true; input.disabled = true; btn.disabled = true;
        if (v === 'except you') {
          retreat = true;
          const p = prog, fast = p < 0.5;
          sfx.heart(0.6);
          api.end(fast ? 'perfect' : 'pass', {
            en: fast ? 'You typed it before the hands closed in. They retreat.' : 'Just in time. The black hands pull back.',
            zh: fast ? '在黑手逼近前输对了，黑手退开了。' : '勉强赶上了，黑手退开了。',
            delay: 1450
          });
        } else {
          sfx.hiss(0.5); LG.flash(500);
          api.end('fail', { en: 'Wrong words. The hands heard you.', zh: '输错了。黑手听见了。', delay: 1200 });
        }
      }
      btn.addEventListener('click', submit);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    }
  });

  /* =======================================================
     LEVEL 3 — WHO FOUND LOVE (select first 4 OR drag pigeon heart to you)
     ======================================================= */
  const CHECK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 21 L15 32 L35 6"/></svg>';
  LG.levels.push({
    name: 'WHO FOUND LOVE', zh: '谁找到了爱', theme: 'paper',
    intro: {
      goal: 'Check the first four who found love and press CONFIRM — ticking everyone fails.',
      goalZh: '勾选前四个找到爱的对象并点确认；如果全选则会失败。',
      perfect: 'A heart can be moved. Drag the pigeons’ heart into your own row.',
      perfectZh: '爱心是可以挪动的：把鸽子的爱心拖到“你”这一栏即可完美通关。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx;
      const rows = [
        ['friend', 'your best friend', '你最好的朋友'],
        ['ex', 'your ex', '你的前任'],
        ['exex', "your ex's new ex", '前任的新欢'],
        ['pigeons', 'two pigeons outside<small>(yes, the pigeons.)</small>', '外面的两只鸽子（没错，是鸽子）'],
        ['you', 'you', '你']
      ];
      root.innerHTML =
        '<div class="l3-title">WHO FOUND LOVE<br>THIS YEAR:<span class="ul"></span><span class="zh">今年谁找到了爱：</span></div>' +
        '<ul class="l3-list">' + rows.map(function (r) {
          let right = '';
          if (r[0] === 'pigeons') right = '<span class="pigeons">' + LG.svg.pigeon() + LG.svg.pigeon() + '</span><span class="h drag" title="drag me">' + LG.svg.heart() + '</span>';
          else if (r[0] === 'you') right = '<span class="mine">?</span>';
          else right = '<span class="h">' + LG.svg.heart() + '</span>';
          return '<li data-k="' + r[0] + '"' + (r[0] === 'you' ? ' class="you"' : '') + '><span class="box">' + CHECK + '</span><span class="lab">' + r[1] + '<span class="zh">' + r[2] + '</span></span>' + right + '</li>';
        }).join('') + '</ul>' +
        '<div class="l3-msg"></div>' +
        '<div class="row-center"><button class="btn confirm" type="button">CONFIRM 确认</button></div>';

      const lis = {}; $$('.l3-list li', root).forEach(function (li) { lis[li.dataset.k] = li; });
      const keys = rows.map(function (r) { return r[0]; });
      const msg = $('.l3-msg', root), mine = $('.mine', root), pigeons = $('.pigeons', root), heartEl = $('.h.drag', root);
      let strikes = 0, over = false;

      $$('.l3-list li', root).forEach(function (li) {
        li.addEventListener('click', function (e) {
          if (over || e.target.closest('.h, .pigeons, .mine')) return;
          li.classList.toggle('on'); sfx.tick();
        });
      });
      $$('.l3-list .h:not(.drag)', root).forEach(function (h) {
        h.addEventListener('pointerdown', function () {
          if (over) return;
          api.shake(h); sfx.tick();
          api.toast('That heart is taken. 那颗心已经有主了');
        });
      });

      function isOverYou(p) {
        const b = stageBox(lis.you);
        return p.x >= b.left - 14 && p.x <= b.right + 14 && p.y >= b.top - 12 && p.y <= b.bottom + 14;
      }

      let floatEl = null;
      api.drag(heartEl, {
        start: function (p) {
          if (over) return;
          heartEl.classList.add('grab');
          floatEl = el('div', 'l3-float', LG.svg.heart());
          root.appendChild(floatEl);
          floatEl.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
          sfx.pop();
        },
        move: function (p) {
          if (!floatEl) return;
          floatEl.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
          lis.you.classList.toggle('near', isOverYou(p));
        },
        end: function (p) {
          if (!floatEl) return;
          if (isOverYou(p)) {
            over = true; floatEl.remove(); floatEl = null;
            heartEl.style.display = 'none';
            mine.innerHTML = LG.svg.heart();
            lis.you.classList.remove('near');
            lis.you.classList.add('got', 'on');
            pigeons.classList.add('sad');
            msg.className = 'l3-msg';
            msg.innerHTML = '…and you. This year, you too.<span class="zh">……还有你。今年，你也有爱。</span>';
            sfx.heart(0.6);
            api.end('perfect', { en: 'You moved the pigeons’ heart into your own box. It belongs there.', zh: '你把鸽子的爱心挪进了自己的框里，刚刚好。', delay: 1800 });
          } else {
            floatEl.remove(); floatEl = null;
            heartEl.classList.remove('grab');
            lis.you.classList.remove('near');
            sfx.tick(); api.toast('Drop it on “you”. 请拖到“你”这一栏');
          }
        }
      });

      $('.btn.confirm', root).addEventListener('click', function () {
        if (over) return;
        const on = keys.filter(function (k) { return lis[k].classList.contains('on'); });
        if (on.indexOf('you') >= 0) {
          over = true; sfx.hiss(0.45); LG.flash(450);
          const all = on.length === keys.length;
          api.end('fail', {
            en: all ? 'You ticked everyone — even yourself. Even you don’t believe it.' : 'You ticked yourself without a heart. Even you don’t believe it.',
            zh: all ? '你全选了，包括你自己。连你自己都不信。' : '你勾了自己，但你还没有爱心。',
            delay: 1300
          });
          return;
        }
        if (on.length === 4) {
          over = true;
          api.end('pass', { en: 'Everyone found love this year. Everyone except you.', zh: '今年大家都找到了爱。除了你。', delay: 1300 });
          return;
        }
        strikes++;
        if (strikes >= 3) {
          over = true;
          api.end('fail', { en: 'Three wrong confirmations. The checklist closed.', zh: '选错三次，名单关闭了。', delay: 1200 });
          return;
        }
        sfx.beep();
        msg.className = 'l3-msg warn';
        msg.innerHTML = 'Not quite. Check who found love. (' + (3 - strikes) + ' left)<span class="zh">不太对，再想想谁找到了爱。（还剩 ' + (3 - strikes) + ' 次）</span>';
      });
    }
  });

  /* =======================================================
     LEVEL 4 — LIGHTS OF LOVE (9x9 lights-out within 10 moves)
     ======================================================= */
  LG.levels.push({
    name: 'LIGHTS OF LOVE', zh: '爱心点灯', theme: 'dark',
    intro: {
      goal: '9×9 Lights Out: tap a heart to flip it and its 4 neighbours. Light all 81 hearts within 10 moves.',
      goalZh: '9×9 爱心点灯：点一颗爱心会翻转它和上下左右邻居。请在 10 步以内点亮全部 81 颗爱心。',
      perfect: 'Solve in PAR moves (minimum) without using a hint.',
      perfectZh: '在最少步数（PAR）内完成，且不使用提示。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx, N = 81, LIMIT = 10, BASE_MATCHED = 1139884172;
      function press(a, i) { const c = i % 9; a[i] ^= 1; if (c > 0) a[i - 1] ^= 1; if (c < 8) a[i + 1] ^= 1; if (i >= 9) a[i - 9] ^= 1; if (i < 72) a[i + 9] ^= 1; }
      function need(a) { const b = new Uint8Array(N); for (let i = 0; i < N; i++) b[i] = a[i] ^ 1; return b; }

      let init = null, par = 0;
      for (let tries = 0; tries < 600; tries++) {
        const a = new Uint8Array(N).fill(1), k = rndInt(4, 5);
        const cells = shuffle(Array.from({ length: N }, function (_, i) { return i; })).slice(0, k);
        cells.forEach(function (c) { press(a, c); });
        const sol = solveLights(need(a));
        if (sol && sol.length === k) { init = a; par = k; break; }
      }
      if (!init) { init = new Uint8Array(N).fill(1); press(init, 40); par = 1; }

      root.innerHTML =
        '<div class="l4-hdr">HEARTS MATCHED<span class="big">1,139,884,253</span><span class="zh">9×9 点灯 · 10 步内点亮全部爱心</span></div>' +
        '<div class="l4-grid">' + Array.from({ length: N }, function (_, i) {
          return '<button class="l4-cell" type="button" data-i="' + i + '" aria-label="heart ' + (i + 1) + '">' + LG.svg.heart() + '</button>';
        }).join('') + '</div>' +
        '<div class="l4-stats"><div class="s-moves"><b>0/10</b>MOVES 步数</div><div><b>' + par + '</b>PAR 最少</div><div><b>0/81</b>LIT 已亮</div><div><b>' + par + '</b>MIN LEFT 还需</div></div>' +
        '<div class="row-center"><button class="btn sm ghost hint" type="button">HINT 提示</button><button class="btn sm ghost restart" type="button">RESTART 重来</button></div>' +
        '<div class="l4-note"></div>';

      const cellsEl = $$('.l4-cell', root), note = $('.l4-note', root), bigCounter = $('.l4-hdr .big', root);
      const stMoves = $('.s-moves', root), stMovesB = $('.s-moves b', root), stLit = $$('.l4-stats b', root)[2], stMin = $$('.l4-stats b', root)[3];
      let lit = init.slice(), moves = 0, usedHint = false, hinted = -1, over = false;

      function render() {
        let n = 0;
        for (let i = 0; i < N; i++) { cellsEl[i].classList.toggle('on', !!lit[i]); n += lit[i]; }
        const sol = solveLights(need(lit));
        stMovesB.textContent = moves + '/' + LIMIT;
        stLit.textContent = n + '/81';
        stMin.textContent = sol ? sol.length : '—';
        stMoves.classList.toggle('warn', moves >= LIMIT - 2);
        bigCounter.textContent = (BASE_MATCHED + n).toLocaleString('en-US');
        return { n: n, sol: sol };
      }
      render();

      cellsEl.forEach(function (c) {
        c.addEventListener('click', function () {
          if (over || moves >= LIMIT) return;
          const i = +c.dataset.i, before = lit[i];
          press(lit, i); moves++;
          if (hinted >= 0) { cellsEl[hinted].classList.remove('hint'); hinted = -1; }
          const cc = i % 9, aff = [i];
          if (cc > 0) aff.push(i - 1); if (cc < 8) aff.push(i + 1); if (i >= 9) aff.push(i - 9); if (i < 72) aff.push(i + 9);
          aff.forEach(function (k) { cellsEl[k].classList.remove('flip'); void cellsEl[k].offsetWidth; cellsEl[k].classList.add('flip'); });
          sfx.flip(!before);
          const r = render();
          if (r.n === N) {
            over = true;
            const clean = moves <= par && !usedHint;
            api.end(clean ? 'perfect' : 'pass', {
              en: clean ? 'All 81 hearts lit in ' + moves + ' moves. Not a single move wasted.' : 'All 81 hearts lit in ' + moves + ' moves.',
              zh: clean ? '81 颗爱心全部点亮，仅用 ' + moves + ' 步，完美无失误。' : '81 颗爱心全部点亮，共用了 ' + moves + ' 步。',
              delay: 1200
            });
          } else if (moves >= LIMIT) {
            over = true;
            api.end('fail', { en: '10 moves used. ' + (N - r.n) + ' hearts remain unlit.', zh: '10 步用完了，还有 ' + (N - r.n) + ' 颗爱心没亮。', delay: 1200 });
          }
        });
      });

      $('.hint', root).addEventListener('click', function () {
        if (over) return;
        const sol = solveLights(need(lit)); if (!sol || !sol.length) return;
        if (hinted >= 0) cellsEl[hinted].classList.remove('hint');
        hinted = pick(sol); cellsEl[hinted].classList.add('hint');
        usedHint = true; sfx.beep();
        note.textContent = 'HINT USED → max 1 pt · 已用提示，本关最高 1 分';
      });
      $('.restart', root).addEventListener('click', function () {
        if (over) return;
        lit = init.slice(); moves = 0;
        if (hinted >= 0) { cellsEl[hinted].classList.remove('hint'); hinted = -1; }
        sfx.click(); render();
      });
    }
  });

  /* =======================================================
     LEVEL 5 — PULL A SMILE (hold & swipe down in 15s)
     ======================================================= */
  LG.levels.push({
    name: 'PULL A SMILE', zh: '拉出微笑', theme: 'paper',
    intro: {
      goal: 'Hold and keep pulling downward to turn the crying face into a smile within 15 seconds.',
      goalZh: '在 15 秒内持续按住并向下滑动，把哭脸拉成笑脸。',
      perfect: 'Finish with at least 6 seconds remaining.',
      perfectZh: '剩余至少 6 秒时完成。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx;
      root.innerHTML =
        '<div class="l5-ripples"><i class="r3"></i><i class="r2"></i><i class="r1"></i></div>' +
        '<div class="l5-timer"><b>15.0</b><span>SECONDS · 秒</span></div>' +
        '<div class="l5-bar"><i></i></div>' +
        '<div class="l5-face"><svg viewBox="0 0 220 220">' +
          '<circle class="ring" cx="110" cy="110" r="96"/>' +
          '<ellipse class="eye" cx="78" cy="86" rx="9" ry="13"/><ellipse class="eye" cx="142" cy="86" rx="9" ry="13"/>' +
          '<path class="mouth" d=""/>' +
          '<g class="tears"><path class="tear" d="M78 102 q-9 13 0 21 q9 -8 0 -21 Z"/><path class="tear t2" d="M142 102 q-9 13 0 21 q9 -8 0 -21 Z"/></g>' +
        '</svg></div>' +
        '<div class="l5-cord"></div><div class="l5-knob">▼</div>' +
        '<div class="l5-hint">HOLD &amp; PULL DOWN ↓<span class="zh">持续按住向下滑，把哭脸拉成笑脸</span></div>';

      const mouth = $('.mouth', root), tears = $('.tears', root), barI = $('.l5-bar i', root), knob = $('.l5-knob', root), cord = $('.l5-cord', root), face = $('.l5-face', root);
      const timer = $('.l5-timer', root), timerB = $('.l5-timer b', root), rip = $$('.l5-ripples i', root);
      const NEED = 380, MAXPULL = 175;
      let p = 0, pull = 0, active = false, lastY = 0, over = false, heldKey = false, tickAcc = 0;
      const t0 = api.now();
      const tLeft = function () { return 15 - (api.now() - t0) / 1000; };

      function render() {
        const cy = lerp(96, 176, p), y = 134;
        mouth.setAttribute('d', 'M60 ' + y + ' Q110 ' + cy.toFixed(1) + ' 160 ' + y);
        tears.style.opacity = clamp(1 - p * 1.75, 0, 1).toFixed(2);
        barI.style.width = (p * 100).toFixed(1) + '%';
        knob.style.transform = 'translateY(' + pull.toFixed(1) + 'px)';
        cord.style.height = pull.toFixed(1) + 'px';
        face.style.transform = 'translateY(' + (pull * 0.045).toFixed(1) + 'px)';
        const sc = 1 + p * 0.08 + (pull / MAXPULL) * 0.04;
        rip.forEach(function (r, idx) { r.style.transform = 'translate(-50%,-50%) scale(' + (sc + idx * 0.015).toFixed(3) + ')'; });
      }
      render();

      function win() {
        if (over) return; over = true; p = 1; render();
        const left = tLeft(), fast = left >= 6;
        sfx.heart(0.55);
        api.end(fast ? 'perfect' : 'pass', {
          en: fast ? 'It is smiling. With ' + left.toFixed(1) + 's to spare.' : 'It is smiling — right before time ran out.',
          zh: fast ? '它笑了，还剩 ' + left.toFixed(1) + ' 秒。' : '它笑了——差一点就超时。',
          delay: 1250
        });
      }
      function lose() {
        if (over) return; over = true; sfx.hiss(0.5); LG.flash(450);
        api.end('fail', { en: 'Time is up. The face stayed crying.', zh: '时间到了，它还是哭着。', delay: 1200 });
      }

      api.drag(root, {
        start: function (pt) { if (over) return; active = true; pull = 0; lastY = pt.y; root.classList.add('pulling'); render(); },
        move: function (pt) {
          if (!active || over) return;
          const dy = pt.y - lastY; lastY = pt.y;
          const np = clamp(pull + dy, 0, MAXPULL);
          if (dy > 0) {
            p = Math.min(1, p + dy / NEED);
            tickAcc += dy;
            if (tickAcc >= 22) { tickAcc = 0; sfx.tick(); }
          }
          pull = np; render();
          if (p >= 1) win();
        },
        end: function () { active = false; root.classList.remove('pulling'); }
      });

      api.on(window, 'keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { heldKey = true; root.classList.add('pulling'); } });
      api.on(window, 'keyup', function (e) { if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { heldKey = false; if (!active) root.classList.remove('pulling'); } });

      api.frame(function (dt) {
        if (over) return;
        // Continuous downward hold tension also smoothly pulls the smile!
        if (active && pull >= 32) {
          const strength = clamp(pull / MAXPULL, 0.25, 1);
          p = Math.min(1, p + dt * 0.00018 * strength);
          render();
          if (p >= 1) { win(); return; }
        } else if (heldKey) {
          p = Math.min(1, p + dt * 0.00024);
          pull = Math.min(MAXPULL, pull + dt * 0.26);
          render();
          if (p >= 1) { win(); return; }
        } else {
          if (pull > 0) pull = Math.max(0, pull - dt * 0.85);
          p = Math.max(0, p - dt * 0.000045);
          render();
        }
        const t = tLeft();
        timerB.textContent = Math.max(0, t).toFixed(1);
        timer.classList.toggle('low', t < 5);
        if (t <= 0) lose();
      });
    }
  });

  /* =======================================================
     LEVEL 6 — THE WATCHING EYE (eye watches ONLY one chat box)
     ======================================================= */
  LG.levels.push({
    name: 'THE WATCHING EYE', zh: '凝视之眼', theme: 'paper',
    intro: {
      goal: 'The eye watches ONLY ONE chat box. Inspect all chats, find the one it stares at, and enter its 4-digit number.',
      goalZh: '眼睛只会盯着其中一个聊天框。排查其他干扰项，找到目标框并把它的 4 位数字输进去。',
      perfect: 'Enter the right chat and code on the first try.',
      perfectZh: '一次排查成功，零失误。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx;
      const names = [['best friend', '最好的朋友'], ['your ex', '你的前任'], ["ex's new ex", '前任的新欢'], ['the pigeons', '鸽子'], ['a stranger', '陌生人']];
      const pos = [[6, 108, -1.8], [186, 112, 1.8], [6, 368, 1.5], [186, 362, -2], [96, 498, 0.6]];
      const codes = makeCodes(5);
      const target = rndInt(0, 4);
      LG.state.lv6 = { codes: codes, target: target, targetCode: codes[target], solved: false };
      LG.save();
      api.dbg = { target: target, targetCode: codes[target], codes: codes };

      const eyeD = 'M5 45 Q85 -10 165 45 Q85 100 5 45 Z';
      root.innerHTML =
        '<div class="l6-top">FIND THE ONE CHAT THE EYE WATCHES<span class="zh">找出眼睛唯一盯着的聊天框（记住数字）</span></div>' +
        names.map(function (n, i) {
          return '<div class="win chat" data-i="' + i + '" style="left:' + pos[i][0] + 'px;top:' + pos[i][1] + 'px;transform:rotate(' + pos[i][2] + 'deg)">' +
            '<div class="title"><span>Chat — ' + esc(n[0]) + '</span><i>×</i></div><div class="body">' +
            '<div class="seen">Seen 23:41 · ' + esc(n[1]) + '</div><div class="num">' + codes[i] + '</div>' +
            '<div class="inrow"><input type="text" inputmode="numeric" maxlength="4" placeholder="4 digits" autocomplete="off"><button class="w98" type="button">OK</button></div></div></div>';
        }).join('') +
        '<div class="l6-fingers l">' + LG.svg.hand() + '</div><div class="l6-fingers r">' + LG.svg.hand() + '</div>' +
        '<div class="l6-eye"><svg viewBox="0 0 170 90">' +
          '<defs><clipPath id="l6clip"><path d="' + eyeD + '"/></clipPath></defs>' +
          '<path d="' + eyeD + '" fill="#fff"/>' +
          '<g clip-path="url(#l6clip)"><g class="iris">' +
            '<g class="pup"><circle cx="85" cy="45" r="18" fill="#111"/><circle cx="92" cy="38" r="5" fill="#fff"/></g>' +
            '<g class="hrt"><path d="M85 60 C73 51 67 44 67 37 C67 31 72 27 77 27 C81 27 84 29 85 33 C86 29 89 27 93 27 C98 27 103 31 103 37 C103 44 97 51 85 60 Z" fill="#e0162b"/></g>' +
          '</g></g>' +
          '<path d="' + eyeD + '" fill="none" stroke="#111" stroke-width="7" stroke-linejoin="round"/>' +
        '</svg></div>';

      const eye = $('.l6-eye', root), iris = $('.iris', root), chats = $$('.chat', root);
      const eyeC = { x: 180, y: 279 };
      const centers = pos.map(function (p) { return { x: p[0] + 84, y: p[1] + 56 }; });
      const dx0 = centers[target].x - eyeC.x, dy0 = centers[target].y - eyeC.y, len0 = Math.hypot(dx0, dy0) || 1;
      const baseIx = dx0 / len0 * 38, baseIy = dy0 / len0 * 20;

      function setIris(jx, jy) {
        iris.style.transform = 'translate(' + (baseIx + jx).toFixed(1) + 'px,' + (baseIy + jy).toFixed(1) + 'px)';
      }
      setIris(0, 0);

      let over = false, strikes = 0, nextBlink = api.now() + rnd(2000, 3800), blinkEnd = 0;
      api.frame(function (dt, t) {
        if (over) return;
        // Eye stays locked onto the ONE target chat with eerie subtle tremor
        const jx = Math.sin(t * 0.006) * 1.1, jy = Math.cos(t * 0.008) * 0.8;
        setIris(jx, jy);
        if (t >= nextBlink) { eye.classList.add('blink'); blinkEnd = t + 130; nextBlink = t + rnd(2400, 5000); }
        if (blinkEnd && t >= blinkEnd) { eye.classList.remove('blink'); blinkEnd = 0; }
      });

      chats.forEach(function (chat, i) {
        const input = $('input', chat), ok = $('button', chat);
        function submit() {
          if (over) return;
          const v = input.value.trim();
          if (!v) { api.shake(input); return; }
          if (i === target && v === codes[i]) {
            over = true; chat.classList.add('right'); eye.classList.add('loving'); setIris(0, 0);
            LG.state.lv6.solved = true; LG.save();
            $$('input,button', root).forEach(function (n) { n.disabled = true; });
            sfx.heart(0.6);
            api.end(strikes ? 'pass' : 'perfect', {
              en: strikes ? 'You found it — code ' + codes[i] + '. Remember that number.' : 'Spot on! Code ' + codes[i] + ' locked in. Remember it.',
              zh: strikes ? '找到了，数字是 ' + codes[i] + '（记住它）。' : '一次排查成功！数字 ' + codes[i] + '（后面会用到）。',
              delay: 1550
            });
          } else {
            strikes++; input.value = ''; sfx.beep(); api.shake(chat);
            if (i !== target) chat.classList.add('wrong');
            if (strikes >= 2) {
              over = true; eye.classList.add('blink');
              $$('input,button', root).forEach(function (n) { n.disabled = true; });
              api.end('fail', { en: 'The eye closed. You missed the watched chat.', zh: '眼睛闭上了，你没找到它盯着的聊天框。', delay: 1400 });
            } else {
              api.toast(i === target ? 'Wrong digits! Check the number in this box. 数字输错了！' : 'The eye is not watching that one. 眼睛没在看这个');
            }
          }
        }
        ok.addEventListener('click', submit);
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      });
    }
  });

  /* =======================================================
     LEVEL 7 — WHO LOVES YOU (mom, crush, ex, me; typing + green read)
     ======================================================= */
  LG.levels.push({
    name: 'WHO LOVES YOU', zh: '谁爱你', theme: 'paper',
    intro: {
      goal: 'Message someone you think loves you. Only true love turns READ green.',
      goalZh: '给你认为爱你的人发消息。只有发给真正爱你的人，“Read”才会变绿。',
      perfect: 'Get a green READ from BOTH people who truly love you — without messaging anyone else.',
      perfectZh: '让两位真正爱你的人都显示绿色已读，且不给其他人发消息。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx;
      const C = {
        mom: { name: 'mom', zh: '妈妈', reply: 'How have you been lately?', replyZh: '最近过得怎么样？', read: 'Read', cls: 'g' },
        crush: { name: 'crush', zh: '暗恋的人', reply: 'Have we met before?', replyZh: '我们之前认识吗？', read: 'Seen 23:41', cls: 's' },
        ex: { name: 'ex', zh: '前任', reply: 'Stop texting me.', replyZh: '别再给我发消息了。', read: 'Read', cls: 'r' },
        me: { name: 'me', zh: '我自己', reply: 'Do I really deserve to be loved?', replyZh: '我真的值得被爱吗？', read: 'Read', cls: 'g' }
      };
      const order = ['mom', 'crush', 'ex', 'me'];
      const conv = {}; order.forEach(function (k) { conv[k] = { msgs: [], sent: false, done: false }; });
      let cur = null, over = false;

      root.innerHTML =
        '<div class="l7-head">MESSAGE SOMEONE WHO LOVES YOU<span class="zh">给你认为爱你的人发消息</span></div>' +
        '<div class="win l7-contacts"><div class="title"><span>Contacts · 联系人</span><i>×</i></div><div class="body">' +
          order.map(function (k) {
            return '<button class="contact" type="button" data-c="' + k + '"><b>' + C[k].name + '</b><small>' + C[k].zh + '</small><em class="st">—</em></button>';
          }).join('') +
        '</div></div>' +
        '<div class="win l7-chat"><div class="title"><span data-title>Chat</span><i>×</i></div><div class="body">' +
          '<div class="msgs"></div>' +
          '<div class="chips"><button type="button" data-m="Hi.">Hi.</button><button type="button" data-m="I miss you.">I miss you.</button><button type="button" data-m="Do you love me?">Do you love me?</button></div>' +
          '<div class="send-row"><input type="text" maxlength="80" placeholder="write a message · 写点什么" autocomplete="off" disabled><button class="w98" type="button" disabled>SEND 发送</button></div>' +
        '</div></div>' +
        '<div class="l7-note"></div>' +
        '<div class="row-center" style="display:none"><button class="btn sm done" type="button">DONE ▶ 完成</button></div>';

      const msgs = $('.msgs', root), input = $('.send-row input', root), sendBtn = $('.send-row button', root), titleEl = $('[data-title]', root), note = $('.l7-note', root), doneRow = $('.row-center', root);
      const chips = $$('.chips button', root), contacts = $$('.contact', root);

      function setEnabled(on) { input.disabled = !on; sendBtn.disabled = !on; chips.forEach(function (c) { c.disabled = !on; }); }
      setEnabled(false);

      function renderContacts() {
        contacts.forEach(function (b) {
          const k = b.dataset.c, c = conv[k], st = $('.st', b);
          b.classList.toggle('sel', k === cur);
          st.className = 'st';
          if (c.done) { st.textContent = C[k].read; st.classList.add(C[k].cls); }
          else if (c.sent) st.textContent = 'typing…';
          else st.textContent = '—';
        });
      }
      function renderMsgs() {
        const c = cur ? conv[cur] : null;
        if (!c || !c.msgs.length) {
          msgs.innerHTML = '<div class="empty">' + (cur ? 'Send a message to ' + esc(C[cur].name) + '.<br>给' + esc(C[cur].zh) + '发一条消息。' : 'Select someone above.<br>先在上面选一个联系人。') + '</div>';
          return;
        }
        msgs.innerHTML = c.msgs.map(function (m) {
          if (m.typing) {
            return '<div class="m ' + m.from + ' typing"><span>' + esc(m.label || 'typing') + '</span><span class="dots"><i></i><i></i><i></i></span></div>';
          }
          return '<div class="m ' + m.from + '">' + esc(m.text) + (m.zh ? '<span class="zh">' + esc(m.zh) + '</span>' : '') + (m.rc ? '<span class="rc ' + m.rc.cls + '">' + esc(m.rc.text) + '</span>' : '') + '</div>';
        }).join('');
        msgs.scrollTop = msgs.scrollHeight;
      }
      function select(k) {
        if (over) return;
        cur = k; titleEl.textContent = 'Chat — ' + C[k].name + ' · ' + C[k].zh;
        setEnabled(!conv[k].sent); input.value = '';
        renderContacts(); renderMsgs();
        if (!conv[k].sent) input.focus();
      }
      contacts.forEach(function (b) { b.addEventListener('click', function () { sfx.click(); select(b.dataset.c); }); });
      chips.forEach(function (c) { c.addEventListener('click', function () { input.value = c.dataset.m; input.focus(); sfx.tick(); }); });

      function tally() {
        let greens = 0, wrongs = 0;
        order.forEach(function (k) { if (conv[k].done) { if (C[k].cls === 'g') greens++; else wrongs++; } });
        return { greens: greens, wrongs: wrongs };
      }
      function evaluate() {
        const t = tally();
        if (t.wrongs >= 2) {
          over = true; setEnabled(false);
          api.end('fail', { en: 'You spent your heart on people who do not love you back.', zh: '你把真心给了不爱你的人。', delay: 1450 });
          return;
        }
        if (t.greens >= 2) {
          over = true; setEnabled(false);
          const clean = t.wrongs === 0;
          api.end(clean ? 'perfect' : 'pass', {
            en: clean ? 'Mom read you. And so did you. Nobody else needed.' : 'Both Mom and you read it — after one wrong text.',
            zh: clean ? '妈妈已读了，你自己也已读了。没有发给不该发的人。' : '妈妈和自己都已读了，不过之前发错过一次。',
            delay: 1650
          });
          return;
        }
        if (t.greens === 1) note.innerHTML = 'GREEN READ ×1. Anyone else who truly loves you?<span class="zh">绿色已读 ×1。还有另一位真正爱你的人吗？</span>';
        else note.innerHTML = 'Not a green READ.<span class="zh">这不是绿色的已读。</span>';
        doneRow.style.display = 'flex';
      }

      function send() {
        if (over || !cur || conv[cur].sent) return;
        const text = input.value.trim();
        if (!text) { api.shake(input); return; }
        const k = cur, c = conv[k], who = C[k];
        const m = { from: 'me', text: text, rc: { text: 'Sending…', cls: 's' } };
        c.sent = true; input.value = ''; setEnabled(false);
        c.msgs.push(m); renderMsgs(); renderContacts(); sfx.sent();

        // Step 1: Delivered
        api.later(function () {
          m.rc = { text: 'Delivered', cls: 's' };
          renderMsgs();
        }, 420);

        // Step 2: Visible typing indicator before reply arrives
        api.later(function () {
          c.msgs.push({ from: 'them', typing: true, label: who.name + ' is typing' });
          renderMsgs();
        }, 780);

        // Step 3: Reply appears
        api.later(function () {
          c.msgs[c.msgs.length - 1] = { from: 'them', text: who.reply, zh: who.replyZh };
          sfx.recv();
          renderMsgs();
          // Step 4: Read receipt updates (green for mom & me!)
          api.later(function () {
            m.rc = { text: who.read, cls: who.cls };
            c.done = true;
            if (who.cls === 'g') sfx.good(); else if (who.cls === 'r') sfx.bad(); else sfx.tick();
            renderMsgs(); renderContacts(); evaluate();
          }, 580);
        }, rnd(1950, 2450));
      }
      sendBtn.addEventListener('click', send);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
      $('.done', root).addEventListener('click', function () {
        if (over) return;
        const t = tally(); over = true; setEnabled(false);
        if (t.greens >= 1) api.end('pass', { en: 'One green READ. Someone really loves you.', zh: '收到一个绿色已读，有人真的爱你。', delay: 900 });
        else api.end('fail', { en: 'Nobody truly read you.', zh: '没有人真正已读你的消息。', delay: 900 });
      });
      renderContacts(); renderMsgs();
    }
  });

  /* =======================================================
     LEVEL 8 — THE FREQUENCY (drag digits from 0000; target=RED, others=BLUE)
     ======================================================= */
  LG.levels.push({
    name: 'THE FREQUENCY', zh: '频段', theme: 'dark',
    intro: {
      goal: 'Drag the frequency digits (starts at 0000) to the number from Level 6. Matching turns RED; all others stay BLUE. Press PLAY and type what you hear.',
      goalZh: '拖动频段数字（初始 0000）到第 6 关找到的数字：正确时变红，其余为蓝。点击播放并填入听到的内容。',
      perfect: 'Type the red frequency message on the first try.',
      perfectZh: '一次就输对红色频段的内容。'
    },
    start: function (api) {
      const root = api.root, sfx = LG.audio.sfx;
      if (!LG.state.lv6 || !LG.state.lv6.targetCode) {
        const generated = makeCodes(5);
        const tIdx = rndInt(0, 4);
        LG.state.lv6 = { codes: generated, target: tIdx, targetCode: generated[tIdx], solved: false };
        LG.save();
      }
      const lv6 = LG.state.lv6;
      const targetCode = lv6.targetCode;
      const digits = [0, 0, 0, 0];
      let strikes = 0, over = false, played = null, playing = false;
      const value = function () { return digits.join(''); };
      const isRed = function () { return value() === targetCode; };
      api.dbg = { targetCode: targetCode, codes: lv6.codes };

      const clueHtml = lv6.solved
        ? 'Lv.6 chat numbers · 第 6 关数字：<br>' + lv6.codes.map(function (c) { return '<b>' + c + '</b>'; }).join(' ')
        : 'Lv.6 watched signal · 第 6 关目标数字：<b class="hl">' + targetCode + '</b>';

      root.innerHTML =
        '<div class="l8-top">TUNE TO THE NUMBER FROM LEVEL 6<span class="zh">调到第 6 关眼睛盯着的那个数字</span></div>' +
        '<div class="l8-badge">BLUE · STATIC NOISE 蓝色杂音</div>' +
        '<div class="l8-scope"><svg viewBox="0 0 360 106"><line class="base" x1="0" y1="54" x2="360" y2="54"/><path class="wave" d=""/></svg></div>' +
        '<div class="l8-big">YOU ALSO DESERVE<br>TO BE <b>LOVED.</b></div>' +
        '<div class="l8-dial">' + digits.map(function (_, i) {
          return '<div class="l8-wheel"><button type="button" data-up="' + i + '" aria-label="digit ' + (i + 1) + ' up">▲</button><div class="d" tabindex="0" data-d="' + i + '">0</div><button type="button" data-dn="' + i + '" aria-label="digit ' + (i + 1) + ' down">▼</button></div>';
        }).join('') + '<span class="l8-unit">MHz</span></div>' +
        '<div class="l8-dragtip">↕ DRAG DIGITS UP / DOWN · 上下拖动数字调频</div>' +
        '<div class="row-center l8-play"><button class="btn sm red play" type="button">▶ PLAY 播放</button></div>' +
        '<div class="l8-cap"></div>' +
        '<div class="l8-form"><input type="text" placeholder="what you heard · 听到什么" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" disabled><button class="btn sm" type="button" disabled>SUBMIT 提交</button></div>' +
        '<div class="l8-note"><button class="recall-btn" type="button">MEMORY LOG · 查看第6关线索</button><div class="clue-box">' + clueHtml + '</div></div>';

      const wavePath = $('.wave', root), badge = $('.l8-badge', root), cap = $('.l8-cap', root);
      const input = $('.l8-form input', root), submitBtn = $('.l8-form button', root), dial = $$('.d', root);
      const recallBtn = $('.recall-btn', root), clueBox = $('.clue-box', root);

      recallBtn.addEventListener('click', function () {
        sfx.click();
        clueBox.classList.toggle('open');
      });

      function changed() {
        dial.forEach(function (d, i) { d.textContent = digits[i]; });
        const red = isRed();
        if (red !== root.classList.contains('red')) {
          root.classList.toggle('red', red);
          badge.textContent = red ? 'RED · SIGNAL LOCKED 红色频段' : 'BLUE · STATIC NOISE 蓝色杂音';
          if (red) sfx.heart(0.6);
        }
        sfx.blip(300 + digits[0] * 40 + digits[1] * 4 + digits[2] * 0.4);
      }
      function setDigit(i, v) { v = ((v % 10) + 10) % 10; if (v !== digits[i] && !over) { digits[i] = v; changed(); } }

      dial.forEach(function (d, i) {
        let s0 = 0, v0 = 0;
        api.drag(d, {
          start: function (p) { s0 = p.y; v0 = digits[i]; },
          move: function (p) { setDigit(i, v0 + Math.round((s0 - p.y) / 14)); }
        });
        d.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowUp') { setDigit(i, digits[i] + 1); e.preventDefault(); }
          else if (e.key === 'ArrowDown') { setDigit(i, digits[i] - 1); e.preventDefault(); }
        });
        d.addEventListener('wheel', function (e) { setDigit(i, digits[i] + (e.deltaY < 0 ? 1 : -1)); e.preventDefault(); }, { passive: false });
      });
      $$('[data-up]', root).forEach(function (b) { b.addEventListener('click', function () { setDigit(+b.dataset.up, digits[+b.dataset.up] + 1); }); });
      $$('[data-dn]', root).forEach(function (b) { b.addEventListener('click', function () { setDigit(+b.dataset.dn, digits[+b.dataset.dn] - 1); }); });

      api.frame(function (dt, t) {
        const v = +value(); let d = '';
        if (isRed()) {
          for (let x = -10; x <= 370; x += 2) {
            const u = (((x - t * 0.07) % 180) + 180) % 180 - 90;
            d += (d ? 'L' : 'M') + x + ' ' + (54 + ecg(u, 0, 40)).toFixed(1);
          }
        } else {
          const f = 0.045 + (v % 97) * 0.0011, ph = (v % 13) * 0.7, fr = Math.floor(t / 90);
          for (let x = -10; x <= 370; x += 2) {
            const n = Math.sin(x * 12.9898 + v * 78.233 + fr * 3.1) * 43758.5453;
            const y = Math.sin(x * f + ph + t * 0.004) * 16 + ((n - Math.floor(n)) - 0.5) * 24;
            d += (d ? 'L' : 'M') + x + ' ' + (54 + y).toFixed(1);
          }
        }
        wavePath.setAttribute('d', d);
      });

      function play() {
        if (over || playing) return;
        const red = isRed();
        const text = red ? 'you also deserve to be loved.' : 'you dont deserve to be loved.';
        const speakText = red ? 'you also deserve to be loved.' : "you don't deserve to be loved.";
        playing = true; played = red ? 'also' : 'dont'; cap.innerHTML = '';
        if (red) {
          sfx.heart(0.6);
          [392, 523.25, 659.25].forEach(function (f, i) { LG.audio.tone({ freq: f, type: 'triangle', dur: 0.9, vol: 0.07, delay: 0.15 + i * 0.12 }); });
        } else {
          sfx.hiss(1.3);
          LG.audio.tone({ freq: 112, to: 68, type: 'sawtooth', dur: 1.0, vol: 0.05 });
        }
        LG.audio.speak(speakText);
        let k = 0;
        const id = api.every(function () {
          k++;
          cap.innerHTML = '♪ ' + esc(text.slice(0, k)) + (k >= text.length ? '<span class="zh">' + (red ? '（你也值得被爱。）' : '（你不值得被爱。）') + '</span>' : '');
          if (k % 2 === 0) sfx.tick();
          if (k >= text.length) {
            clearInterval(id); playing = false;
            input.disabled = false; submitBtn.disabled = false;
            input.focus();
          }
        }, red ? 82 : 68);
      }
      $('.play', root).addEventListener('click', play);

      function submit() {
        if (over || input.disabled) return;
        const v = normWords(input.value);
        if (!v) { api.shake(input); return; }
        if (v === 'you also deserve to be loved' && played === 'also') {
          over = true; input.disabled = true; submitBtn.disabled = true; root.classList.add('won');
          sfx.heart(0.7);
          api.end(strikes ? 'pass' : 'perfect', {
            en: 'You found the red frequency. You also deserve to be loved.',
            zh: '你调到了红色频段。你也值得被爱。',
            delay: 2200
          });
        } else {
          strikes++; input.value = ''; sfx.beep(); api.shake(input);
          if (strikes >= 2) {
            over = true; input.disabled = true; submitBtn.disabled = true; sfx.hiss(0.6); LG.flash(600);
            api.end('fail', { en: 'Wrong signal. The frequency faded into static.', zh: '信号错误，频段淹没在了杂音里。', delay: 1300 });
          } else {
            api.toast(v === 'you dont deserve to be loved' || played !== 'also'
              ? 'That is the BLUE static! Tune to the RED frequency first. 这是蓝色杂音，请先调到红色频段！'
              : 'Not quite what the red frequency played. 再听一遍红色频段的内容');
          }
        }
      }
      submitBtn.addEventListener('click', submit);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    }
  });
})();
