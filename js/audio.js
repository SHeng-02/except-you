/* =========================================================
   Sound: 100% synthesised with WebAudio (no external assets).
   Includes VHS tape hiss, melancholic lo-fi ambient pad,
   tactile SFX, and speech playback for Level 8.
   ========================================================= */
(function () {
  'use strict';
  const LG = window.LG = window.LG || {};
  const A = { ctx: null, master: null, muted: false, buf: null, bgmTimer: null };

  function ensure() {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) {} }
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { A.ctx = new AC(); } catch (e) { return false; }
    A.master = A.ctx.createGain();
    A.master.gain.value = A.muted ? 0 : 0.9;
    A.master.connect(A.ctx.destination);

    const len = A.ctx.sampleRate * 2;
    A.buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = A.buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    ambient();
    startBgm();
    return true;
  }

  function tone(o) {
    if (A.muted || !ensure()) return;
    const c = A.ctx, t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.1, v = o.vol == null ? 0.15 : o.vol;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(v, t0 + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(A.master);
    osc.start(t0); osc.stop(t0 + dur + 0.04);
  }

  function noise(o) {
    if (A.muted || !ensure()) return;
    const c = A.ctx, t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.2, v = o.vol == null ? 0.15 : o.vol;
    const src = c.createBufferSource(); src.buffer = A.buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    f.Q.value = o.q || 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(v, t0 + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(A.master);
    src.start(t0, Math.random() * 0.8); src.stop(t0 + dur + 0.04);
  }

  // VHS tape hiss + low CRT room hum
  function ambient() {
    const c = A.ctx;
    const src = c.createBufferSource(); src.buffer = A.buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2100;
    const g = c.createGain(); g.gain.value = 0.008;
    src.connect(f); f.connect(g); g.connect(A.master); src.start();
    [55, 55.6].forEach(function (fr) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
      const gg = c.createGain(); gg.gain.value = 0.016;
      o.connect(gg); gg.connect(A.master); o.start();
    });
  }

  // Subtle lo-fi VHS melancholic synth pulse inspired by the video's mood
  function startBgm() {
    if (A.bgmTimer) return;
    const chords = [
      [220.0, 261.63, 329.63],   // Am
      [174.61, 220.0, 261.63],   // F
      [196.0, 246.94, 293.66],   // G
      [164.81, 196.0, 246.94]    // Em
    ];
    let step = 0;
    function playBar() {
      if (!A.ctx || A.muted) return;
      const c = A.ctx;
      const chord = chords[step % chords.length];
      step++;
      chord.forEach(function (freq, idx) {
        const t0 = c.currentTime + idx * 0.06;
        const osc = c.createOscillator();
        const flt = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = 'triangle';
        // slight VHS tape pitch wobble
        osc.frequency.setValueAtTime(freq * (1 + (Math.random() - 0.5) * 0.004), t0);
        flt.type = 'lowpass';
        flt.frequency.value = 640;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.016, t0 + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);
        osc.connect(flt); flt.connect(g); g.connect(A.master);
        osc.start(t0); osc.stop(t0 + 2.9);
      });
    }
    playBar();
    A.bgmTimer = setInterval(playBar, 3000);
  }

  const sfx = {
    key() { noise({ dur: 0.026, vol: 0.09, type: 'highpass', freq: 2600 }); tone({ freq: 1100 + Math.random() * 400, type: 'square', dur: 0.012, vol: 0.018 }); },
    click() { tone({ freq: 740, type: 'square', dur: 0.032, vol: 0.045 }); },
    tick() { noise({ dur: 0.014, vol: 0.065, type: 'highpass', freq: 4200 }); },
    beep() { tone({ freq: 587, type: 'square', dur: 0.075, vol: 0.055 }); tone({ freq: 440, type: 'square', dur: 0.12, vol: 0.055, delay: 0.075 }); },
    heart(v) { tone({ freq: 78, to: 38, type: 'sine', dur: 0.18, vol: v || 0.5 }); tone({ freq: 66, to: 34, type: 'sine', dur: 0.16, vol: (v || 0.5) * 0.72, delay: 0.21 }); },
    pop() { tone({ freq: 500, to: 920, type: 'sine', dur: 0.07, vol: 0.1 }); },
    sent() { tone({ freq: 660, type: 'sine', dur: 0.08, vol: 0.09 }); tone({ freq: 990, type: 'sine', dur: 0.11, vol: 0.09, delay: 0.08 }); },
    recv() { tone({ freq: 880, to: 620, type: 'sine', dur: 0.11, vol: 0.09 }); },
    good() { [523.25, 659.25, 783.99].forEach(function (f, i) { tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.11, delay: i * 0.09 }); }); },
    perfect() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone({ freq: f, type: 'triangle', dur: 0.42, vol: 0.11, delay: i * 0.08 }); }); },
    bad() { tone({ freq: 196, to: 52, type: 'sawtooth', dur: 0.5, vol: 0.10 }); noise({ dur: 0.45, vol: 0.10, type: 'lowpass', freq: 900 }); },
    hiss(d) { noise({ dur: d || 0.3, vol: 0.2, type: 'bandpass', freq: 3200, q: 0.4 }); },
    whoosh() { noise({ dur: 0.22, vol: 0.08, type: 'bandpass', freq: 700, to: 2600, q: 1.2 }); },
    blip(f) { tone({ freq: f || 880, type: 'sine', dur: 0.045, vol: 0.065 }); },
    flip(on) { tone({ freq: on ? 880 : 392, type: 'triangle', dur: 0.07, vol: 0.08 }); },
    thud() { tone({ freq: 96, to: 30, type: 'sine', dur: 0.38, vol: 0.6 }); noise({ dur: 0.16, vol: 0.18, type: 'lowpass', freq: 320 }); }
  };

  LG.audio = {
    sfx: sfx,
    tone: tone,
    noise: noise,
    unlock: ensure,
    setMuted: function (m) {
      A.muted = !!m;
      if (A.master) A.master.gain.value = A.muted ? 0 : 0.9;
      if (A.muted && window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e) {} }
    },
    speak: function (text, opts) {
      if (A.muted || !('speechSynthesis' in window)) return;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = (opts && opts.rate) || 0.86;
        u.pitch = (opts && opts.pitch) || 0.72;
        u.volume = 0.9;
        speechSynthesis.speak(u);
      } catch (e) {}
    }
  };
})();
