/* =========================================================
   Endings & Achievements — decided by final score (0–16)
   0–3: NO SIGNAL
   4–7: SWIPED LEFT
   8–11: HEART NOT FOUND
   12–15: ONE MATCH
   16: LOVE.EXE IS RUNNING
   ========================================================= */
(function () {
  'use strict';
  const LG = window.LG, U = LG.util, esc = U.esc;

  const ENDINGS = [
    { id: 'nosignal', min: 0, max: 3, title: 'NO SIGNAL', zh: '无信号', icon: '✕',
      ach: 'Please click "OK" to stay alone.', achZh: '请点击“OK”继续孤独。' },
    { id: 'swiped', min: 4, max: 7, title: 'SWIPED LEFT', zh: '被左滑', icon: '✕',
      ach: '0 matches found near you. Try another planet.', achZh: '附近 0 个匹配。试试换个星球。' },
    { id: 'notfound', min: 8, max: 11, title: 'HEART NOT FOUND', zh: '找不到心', icon: '!',
      ach: 'heart not found. …but something is still beating.', achZh: '找不到心。……但还有东西在跳。' },
    { id: 'onematch', min: 12, max: 15, title: 'ONE MATCH', zh: '一个匹配', icon: '♥', red: true,
      ach: '1 match found near you: you.', achZh: '附近 1 个匹配：你。' },
    { id: 'running', min: 16, max: 16, title: 'LOVE.EXE IS RUNNING', zh: '爱已启动', icon: '♥♥', red: true,
      ach: 'You also deserve to be loved.', achZh: '你也值得被爱。' }
  ];
  LG.endings = ENDINGS;
  LG.endingFor = function (total) {
    for (let i = 0; i < ENDINGS.length; i++) if (total >= ENDINGS[i].min && total <= ENDINGS[i].max) return ENDINGS[i];
    return ENDINGS[0];
  };

  const FIG = '<svg viewBox="0 0 100 160" aria-hidden="true"><circle cx="50" cy="22" r="17" fill="#fff" stroke="#111" stroke-width="3"/>' +
    '<path d="M26 56 Q50 40 74 56 L78 112 L66 112 L64 154 L52 154 L50 116 L48 154 L36 154 L34 112 L22 112 Z" fill="#fff" stroke="#111" stroke-width="3" stroke-linejoin="round"/></svg>';

  function scene(id) {
    if (id === 'nosignal') {
      return '<div class="e-scene e1"><div class="ns">NO SIGNAL</div><div class="px">anybody can<br>find love.</div><div class="ex">(except you)</div>' +
        '<div class="floor"></div><div class="fig">' + LG.svg.sitter() + '</div></div>';
    }
    if (id === 'swiped') {
      return '<div class="e-scene e2"><div class="sw">SWIPED</div><div class="lf">left</div><div class="no">NO.</div>' +
        '<div class="figx">' + FIG + '<svg class="x" viewBox="0 0 100 160" aria-hidden="true"><path d="M8 26 L92 150 M92 26 L8 150"/></svg></div></div>';
    }
    if (id === 'notfound') {
      return '<div class="e-scene e3"><div class="bh">' + LG.svg.broken() + '</div>' +
        '<svg class="flat" viewBox="0 0 360 60" aria-hidden="true"><path d="M0 34 H126 l5 -9 l4 15 l4 -6 H360"/></svg>' +
        '<div class="tx">heart not found.</div></div>';
    }
    if (id === 'onematch') {
      let g = '';
      for (let i = 0; i < 81; i++) { const on = ((i * 37 + 11) % 13) > 2; g += LG.svg.heart(on ? 'on' : ''); }
      return '<div class="e-scene e4"><div class="grid">' + g + '</div><div class="t1">ANYBODY CAN FIND</div><div class="t2">LOVE.</div>' +
        '<div class="t3"><s>(except you)</s> <b>(including you)</b></div></div>';
    }
    return '<div class="e-scene e5"><div class="bh">' + LG.svg.heart() + '</div>' +
      '<svg class="ecg" viewBox="0 0 360 64" aria-hidden="true"><path d="' + LG.ecgPath([70, 250], 36, 28, -10, 370) + '"/></svg>' +
      '<div class="t1">YOU ALSO DESERVE<br>TO BE <b>LOVED.</b></div></div>';
  }

  LG.showEnding = function (useRun) {
    const fromRun = !!useRun && LG.state.run.some(function (v) { return v !== null; });
    const scores = fromRun ? LG.state.run : LG.state.best;
    const total = LG.sumArr(scores), e = LG.endingFor(total);
    if (LG.current) { try { LG.current.destroy(); } catch (err) {} LG.current = null; }
    document.getElementById('screen').innerHTML = '';
    const overlay = document.getElementById('overlay'); overlay.className = ''; overlay.innerHTML = '';
    document.getElementById('stage').className = 'theme-' + (e.id === 'nosignal' || e.id === 'running' ? 'dark' : 'paper');
    LG.osd.set('PLAY ▶', true, fromRun); LG.osd.t0 = null;
    LG.state.endings[e.id] = true; LG.save();
    LG.flash(520, e.id === 'nosignal' ? 'NO SIGNAL' : '');
    LG.audio.sfx.beep();

    const marks = function (v) { return v === null ? '—' : v === 0 ? '✕' : v === 1 ? '♥' : '♥♥'; };
    const tiles = LG.levels.map(function (lv, i) {
      const v = scores[i];
      return '<div class="n' + v + '">' + (i + 1) + '<b>' + marks(v) + '</b></div>';
    }).join('');
    const ends = ENDINGS.map(function (x, k) {
      const on = !!LG.state.endings[x.id];
      return '<div class="' + (on ? 'on ' : '') + (x.id === e.id ? 'cur' : '') + '">' + (on ? (k + 1) + '. ' + esc(x.title) : '???') + '</div>';
    }).join('');
    const unlocked = ENDINGS.filter(function (x) { return LG.state.endings[x.id]; }).length;
    const scoreLabel = fromRun ? 'RUN SCORE' : 'BEST SCORE';
    const scoreLabelZh = fromRun ? '本局总分' : '历史最高';

    const root = U.el('div', 'ending',
      scene(e.id) +
      '<div class="win e-dlg"><div class="title"><span>Achievement · ' + esc(e.title) + '</span><i>×</i></div><div class="body">' +
        '<div class="ic' + (e.red ? ' red' : '') + '">' + e.icon + '</div><div><div class="en">' + esc(e.ach) + '</div><div class="zh">' + esc(e.achZh) + '</div></div></div></div>' +
      '<div class="e-score"><div class="tot">' + scoreLabel + ' <b>' + total + '</b> / 16 · ' + scoreLabelZh + '</div><div class="e-tiles">' + tiles + '</div></div>' +
      '<div class="e-ends">' + ends + '</div>' +
      '<div class="row-center"><button class="btn sm ghost" type="button" data-act="levels">LEVELS 关卡</button><button class="btn sm" type="button" data-act="again">NEW RUN 再玩一局</button></div>' +
      '<div class="e-foot">ENDING ' + (ENDINGS.indexOf(e) + 1) + '/5 · ' + (e.min === e.max ? e.min : e.min + '–' + e.max) + ' pts · unlocked ' + unlocked + '/5 · 已解锁 ' + unlocked + '/5</div>');

    const screen = document.getElementById('screen');
    screen.appendChild(root);
    root.addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      LG.audio.sfx.click();
      if (b.dataset.act === 'levels') LG.showLevels();
      else LG.startRun(true);
    });
  };
})();
