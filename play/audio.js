/* FLICKSTORM audio: procedural sound effects + adaptive synthwave music. Pure WebAudio, no asset files.
 *
 * window.FXA
 *   unlock()                  Call from a user gesture (touchstart / pointerdown / click). Creates or resumes the
 *                             AudioContext (iOS only allows that inside a gesture). Idempotent and cheap, so it is
 *                             fine to call it on every touchstart.
 *   sfx(name, opts)           opts (all optional): pitch (frequency multiplier, default 1), vol (0..2, default 1),
 *                             combo (chain count), size (0..1 power / importance), pan (-1..1).
 *                             Unknown names are ignored.
 *   music.start() / stop()    start is idempotent (~1.2s fade-in); stop fades out (~0.8s).
 *   music.setMode(m)          'menu' | 'battle' | 'boss' | 'shop'. Switches on the next beat.
 *   music.setIntensity(v)     0..1, smoothed. Battle layers: drums > .25, bass > .45, lead + 16th arp > .7.
 *   music.setBiome(i)         0..4 (violet nebula, ice, ember, void, Bumper Works). Switches on the next bar.
 *   music.setSlowmo(on)       Lowpass (~500Hz) + small dip on the music bus only. SFX stay unfiltered.
 *   music.setLastHeart(on)    Last Heart (1.2.36): the music goes muffled (~1.2kHz lowpass) and a soft heartbeat
 *                             plays on beats 1 and 3, in time with the music.
 *   music.setDrive(n)         Pressure you can hear (1.2.39): gear 0..20. Battle and boss music run 1% faster per gear
 *                             (changes land on the next beat). A drop in battle plays a gear-down sweep; a battle that
 *                             starts in a higher gear than the last one plays a short gear-up rise.
 *                             From gear 5 the battle layers follow the gear too (1.2.44): up to +0.3 intensity for the
 *                             layers (bass, lead and 16th arp enter earlier), offbeat 16th hats, a brighter arp, and from
 *                             gear 16 a snare fill every 4 bars. Gear 0-4 sounds exactly as before. Boss: brighter arp.
 *   music.setSection(n, id)   Boss phases change the music (2.0, flag bmus): 0 = as before, 1 ENRAGED (lead in, an octave
 *                             up, 16th hats, boss id's one-bar figure every other bar), 2 DESPERATION (snare, pad and the
 *                             2/4 kicks out, arp filter at 60%, straight 16th bass, the figure every bar), 3 OVERDRIVE (the
 *                             key up a semitone, sfx Q.kr/Q.key with it, a 16th snare roll every second bar, a crash every
 *                             4th, the figure an octave up). Lands on the next beat like setDrive; setMode resets it to 0.
 *   music.setBreath(on)       While a boss tell plays: arp, lead, bass, sparkles and the echo return release over 60 ms on
 *                             the next beat (kick, pad and the other drums keep playing); off brings them back in 30 ms.
 *   music.setHero(id, pv)     Hero lead (2.0, flag hlead): the lead melody plays on hero id's instrument (HLEAD) from the
 *                             next note; 'nova' or null = the land's own lead. pv (the hero sheet): the menu plays the lead
 *                             in every bar for the next 8 bars, so the hero is heard at once.
 *   music.setSuper(on)        While a Super runs: battle and boss music double the lead an octave up at -6 dB.
 *   setVolumes(sfx01, mus01)  0..1 each (squared for a perceptual curve). Nothing is persisted.
 *   ctx                       The AudioContext, or null before unlock().
 *
 * Every call is safe before unlock(): sfx are dropped, music state is remembered and applied on unlock.
 * Nothing throws into the caller. Music pauses while document.hidden and resyncs on return.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.FXA) return;

  var ACtor = window.AudioContext || window.webkitAudioContext;
  var OACtor = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var R = Math.random, HAS = Object.prototype.hasOwnProperty, EMPTY = {};

  /* ============================== tuning ============================== */
  // SFX compressor. WebAudio adds automatic makeup gain; TRIM undoes it so quiet sounds keep their level.
  var C_THR = -14, C_KNEE = 8, C_RATIO = 4, C_ATK = 0.003, C_REL = 0.2, TRIM = 0.58;
  var SOFT = 40, HARD = 110;              // live sfx voice caps: droppable sounds / important sounds
  var MUS_OUT = 0.74;                     // music master gain (calibrated: ~-20 dBFS RMS in full battle)
  var FADE_IN = 1.2, FADE_OUT = 0.8, AHEAD = 0.4, TICK_MS = 80;
  var SLOW_HZ = 500, SLOW_DIP = 0.72, LOW_HZ = 1200;
  var DRIVE_STEP = 0.01, DRIVE_MAX = 20;  // Pressure you can hear: +1% tempo per gear in battle/boss

  // Desired state, remembered before unlock() and applied when the engine is built.
  var want = { music: false, mode: 'menu', I: 0, biome: 0, slow: false, low: false, drive: 0, sfxV: 1, musV: 1, sec: 0, fig: null, br: false, hero: null, sup: false };
  var E = null;            // realtime engine
  var listening = false;
  // iPhone and iPad (also an iPad that calls itself a Mac). Their web audio can stay silent after the app has been in the
  // background, with a context that still says "running" or never resumes. So there the engine is dropped when the page
  // is hidden and a fresh one is built inside the first gesture after the return.
  var IOS = (function () { try { var n = navigator; return /iP(hone|ad|od)/.test(n.userAgent || '') || (n.platform === 'MacIntel' && n.maxTouchPoints > 1); } catch (er) { return false; } })();
  var rebuilds = 0;

  /* ============================== utils ============================== */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d, lo, hi) {
    if (typeof v !== 'number' || !isFinite(v)) v = d;
    return v < lo ? lo : v > hi ? hi : v;
  }
  function semi(n) { return Math.pow(2, n / 12); }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function cut(n) { try { if (n) n.disconnect(); } catch (e) {} }
  function ss(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function volCurve(v) { return v * v; }
  function quiet(pr) { try { if (pr && typeof pr.then === 'function') pr.then(null, function () {}); } catch (e) {} }
  // Freeze a param at its current value at time t so new ramps start from where it really is.
  function hold(p, t) {
    try { if (typeof p.cancelAndHoldAtTime === 'function') { p.cancelAndHoldAtTime(t); return; } } catch (e) {}
    var v = p.value;
    p.cancelScheduledValues(t);
    p.setValueAtTime(v, t);
  }
  function gn(ac, v) { var g = ac.createGain(); g.gain.value = v; return g; }
  function flt(ac, type, f, q) { var n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  function dly(ac, t) { var d = ac.createDelay(2); d.delayTime.value = t; return d; }
  function send(ac, a, b, v) { var g = gn(ac, v); a.connect(g); g.connect(b); return g; }

  /* ============================== buffers / curves ============================== */
  function noiseBuf(ac, sr, sec) {
    var n = Math.floor(sr * sec), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = R() * 2 - 1;
    return b;
  }
  // Sparse crackle: short random grains with gaps (fire, electricity, debris).
  function crackleBuf(ac, sr, sec) {
    var n = Math.floor(sr * sec), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), i = 0;
    while (i < n) {
      i += Math.floor(sr * (0.002 + R() * 0.018));
      var a = 0.3 + R() * 0.7, len = 6 + Math.floor(R() * 50);
      for (var j = 0; j < len && i + j < n; j++) d[i + j] = a * (R() * 2 - 1) * Math.exp(-4 * j / len);
    }
    return b;
  }
  // Synthetic stereo reverb impulse: decaying noise that darkens over time.
  function irBuf(ac, sr, sec, damp) {
    var n = Math.floor(sr * sec), b = ac.createBuffer(2, n, sr), pre = Math.floor(sr * 0.012);
    var m = Math.exp(-6.9 / n);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), lp = 0, env = 1;
      for (var i = 0; i < n; i++) {
        var k = 0.9 - damp * (i / n);
        lp += (R() * 2 - 1 - lp) * (k < 0.06 ? 0.06 : k);
        env *= m;
        d[i] = i < pre ? 0 : lp * env;
      }
    }
    return b;
  }
  // Master soft clipper (fed at half level): transparent below 0.8, smooth knee up to 1.0.
  function clipCurve() {
    var n = 4097, c = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var u = (i / (n - 1)) * 4 - 2, a = Math.abs(u), y = a < 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2);
      c[i] = u < 0 ? -y : y;
    }
    return c;
  }
  // Body bus curve (flag mat): soft and a little lopsided, so a 220-350 Hz body grows 2nd and 3rd harmonics (500-800 Hz).
  // Small-signal gain 1, silence stays silence.
  function bodyCurve() {
    var n = 2049, c = new Float32Array(n), k = 2.2, b = 0.35, tb = Math.tanh(b), s = k * (1 - tb * tb);
    for (var i = 0; i < n; i++) { var x = (i / (n - 1)) * 2 - 1; c[i] = (Math.tanh(k * x + b) - tb) / s; }
    c[(n - 1) / 2] = 0;
    return c;
  }
  function driveCurve(k) {
    var n = 2049, c = new Float32Array(n), t = Math.tanh(k);
    for (var i = 0; i < n; i++) { var x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / t; }
    return c;
  }

  /* ============================== engine ============================== */
  function mkEngine(ac, dest, offline) {
    var sr = ac.sampleRate || 44100;
    var e = { ac: ac, sr: sr, maxF: Math.min(16000, sr * 0.45), topF: Math.min(20000, sr * 0.49), offline: !!offline,
      live: [], liveHi: [], cur: null, last: {}, heat: {}, heatT: {}, busy: 0, busyT: 0, resumeT: 0, timer: 0, autoSusp: false };
    e.nb = noiseBuf(ac, sr, 1);
    e.cb = crackleBuf(ac, sr, 1);
    var master = e.master = gn(ac, 1);
    try {
      var pre = gn(ac, 0.5), sh = ac.createWaveShaper();
      sh.curve = clipCurve(); sh.oversample = 'none';
      master.connect(pre); pre.connect(sh); sh.connect(dest);
    } catch (er) { master.connect(dest); }
    buildSfx(e);
    buildMusic(e);
    return e;
  }

  function buildSfx(e) {
    var ac = e.ac, t0 = ac.currentTime;
    var vol = e.sfxVol = gn(ac, volCurve(want.sfxV));
    vol.connect(e.master);
    var inp = e.inp = gn(ac, 1);
    var shelf = flt(ac, 'highshelf', 7000, 0.7);
    shelf.gain.value = -3;
    inp.connect(shelf);
    var comp = null;
    try {
      if (typeof ac.createDynamicsCompressor === 'function') {
        comp = ac.createDynamicsCompressor();
        comp.threshold.value = C_THR; comp.knee.value = C_KNEE; comp.ratio.value = C_RATIO;
        comp.attack.value = C_ATK; comp.release.value = C_REL;
      }
    } catch (er) { comp = null; }
    var trim = gn(ac, 1);
    if (comp) {
      // A fresh compressor starts clamped and needs ~0.2s to release. Bridge it with a dry path that
      // crossfades out, so the very first sounds after unlock are not muted.
      var dry = gn(ac, 1);
      trim.gain.setValueAtTime(0, t0); trim.gain.setValueAtTime(0, t0 + 0.12); trim.gain.linearRampToValueAtTime(TRIM, t0 + 0.32);
      dry.gain.setValueAtTime(1, t0); dry.gain.setValueAtTime(1, t0 + 0.12); dry.gain.linearRampToValueAtTime(0, t0 + 0.32);
      shelf.connect(comp); comp.connect(trim); shelf.connect(dry); dry.connect(vol);
    } else shelf.connect(trim);
    trim.connect(vol);

    // Five fixed pan buses shared by all voices (no per-voice panner).
    e.pans = null;
    try {
      if (typeof ac.createStereoPanner === 'function') {
        var PP = [-0.75, -0.35, 0, 0.35, 0.75], arr = [];
        for (var i = 0; i < 5; i++) {
          if (!PP[i]) { arr.push(inp); continue; }
          var p = ac.createStereoPanner(); p.pan.value = PP[i]; p.connect(inp); arr.push(p);
        }
        e.pans = arr;
      }
    } catch (er) { e.pans = null; }

    // Shared distortion bus (crunch for hits, hurt, laser).
    var dIn = e.dirt = gn(ac, 1), ws = ac.createWaveShaper(), dOut = gn(ac, 0.45);
    ws.curve = driveCurve(3); ws.oversample = 'none';
    dIn.connect(ws); ws.connect(dOut); dOut.connect(inp);

    // Shared reverb for reward / big moments (send only).
    var vIn = e.vIn = gn(ac, 0.6), cv = ac.createConvolver(), vRet = gn(ac, 0.42);
    cv.buffer = irBuf(ac, e.sr, 1.3, 0.7);
    vIn.connect(cv); cv.connect(vRet); vRet.connect(vol);

    // Body bus (flag mat): the impact body layer is saturated here, once, instead of per voice.
    var bIn = e.bodyIn = gn(ac, BODY_DRIVE), bws = ac.createWaveShaper(), bOut = gn(ac, 1 / BODY_DRIVE);
    bws.curve = bodyCurve(); bws.oversample = 'none';
    bIn.connect(bws); bws.connect(bOut); bOut.connect(inp);
  }

  // Live sfx voices, counted by scheduled end time.
  function prune(L, now) { var j = 0; for (var i = 0; i < L.length; i++) if (L[i] > now) L[j++] = L[i]; L.length = j; return j; }
  function load(e, now) { return prune(e.live, now) + prune(e.liveHi, now); }

  /* ============================== sfx primitives ============================== */
  var S = null;        // engine the primitives write to (set by every entry point)
  var SEND = false;    // when true, new sfx voices also feed the sfx reverb

  function bus(p) {
    var b = S.pans;
    if (!b) return S.inp;
    var i = Math.round((p + 1) * 2);
    return b[i < 0 ? 0 : i > 4 ? 4 : i];
  }
  function rpan() { return bus((R() * 2 - 1) * 0.8); }
  function fcl(f) { return f < 25 ? 25 : f > S.maxF ? S.maxF : f; }
  // Linear attack from 0, exponential decay to 1e-4 (never to 0).
  function env(p, t, v, a, d) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(v, t + a);
    p.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function wire(g, out) { g.connect(out || S.inp); if (SEND) g.connect(S.vIn); }
  function fin(src, nodes, end) {
    (S.cur || S.live).push(end);
    src.onended = function () {
      src.onended = null; cut(src);
      for (var i = 0; i < nodes.length; i++) cut(nodes[i]);
    };
  }

  // Oscillator voice. f2/gl: exponential glide target and its duration. lp: optional static lowpass.
  function tone(t, type, f, v, a, d, f2, gl, out, lp) {
    if (!(f >= 20 && f <= S.maxF && v > 0.00001)) return;
    var ac = S.ac, o = ac.createOscillator(), g = ac.createGain(), fl = null, end = t + a + d + 0.02;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2 > 0 && f2 !== f) o.frequency.exponentialRampToValueAtTime(fcl(f2), t + (gl || a + d));
    env(g.gain, t, v, a, d);
    if (lp) { fl = flt(ac, 'lowpass', fcl(lp), 0.7); o.connect(fl); fl.connect(g); } else o.connect(g);
    wire(g, out);
    o.start(t); o.stop(end);
    fin(o, [fl, g], end);
  }

  // Filtered noise voice from a shared looped buffer. f2: exponential filter sweep target.
  // off: start point in the buffer (s); the old voices leave it out and draw it from R()
  function noise(t, v, a, d, type, f, f2, q, rate, out, buf, off) {
    if (!(v > 0.00001)) return;
    var ac = S.ac, s = ac.createBufferSource(), fl = flt(ac, type, fcl(f), q || 0.7), g = ac.createGain(), end = t + a + d + 0.02;
    s.buffer = buf || S.nb; s.loop = true; s.playbackRate.value = rate || 1;
    fl.frequency.setValueAtTime(fcl(f), t);
    if (f2 > 0) fl.frequency.exponentialRampToValueAtTime(fcl(f2), t + a + d);
    env(g.gain, t, v, a, d);
    s.connect(fl); fl.connect(g); wire(g, out);
    s.start(t, off != null ? off : R() * 0.9); s.stop(end);
    fin(s, [fl, g], end);
  }

  // FM voice: sine carrier, sine modulator at mf (Hz) with depth dep -> dep2 (Hz). Metallic tings, warbles.
  function fmv(t, f, f2, mf, dep, dep2, v, a, d, out) {
    if (!(f >= 20 && f <= S.maxF && mf > 0 && mf < S.sr * 0.45 && v > 0.00001)) return;
    var ac = S.ac, c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(), end = t + a + d + 0.02;
    c.frequency.setValueAtTime(f, t);
    if (f2 > 0 && f2 !== f) c.frequency.exponentialRampToValueAtTime(fcl(f2), t + a + d);
    m.frequency.setValueAtTime(mf, t);
    mg.gain.setValueAtTime(dep, t);
    mg.gain.exponentialRampToValueAtTime(Math.max(0.5, dep2), t + a + d * 0.5);
    m.connect(mg); mg.connect(c.frequency); c.connect(g);
    env(g.gain, t, v, a, d); wire(g, out);
    m.start(t); c.start(t); m.stop(end); c.stop(end);
    fin(c, [m, mg, g], end);
  }
  // Metallic ting: modulator at f * ratio, index decays fast.
  function fm(t, f, ratio, idx, v, a, d, out) { fmv(t, f, 0, f * ratio, idx * f * ratio, idx * f * ratio * 0.03, v, a, d, out); }

  // Oscillator that jumps between frequencies every dt (electric buzz).
  function steps(t, type, fs, dt, v, d, out, lp) {
    var ac = S.ac, o = ac.createOscillator(), g = ac.createGain(), fl = flt(ac, 'lowpass', fcl(lp || 3000), 0.8), end = t + d + 0.02;
    o.type = type;
    for (var i = 0; i < fs.length; i++) o.frequency.setValueAtTime(fcl(fs[i]), t + i * dt);
    env(g.gain, t, v, 0.002, d);
    o.connect(fl); fl.connect(g); wire(g, out);
    o.start(t); o.stop(end);
    fin(o, [fl, g], end);
  }

  // Several sawtooth notes through one sweeping resonant lowpass: f0 -> f1 at tPeak, then -> f2 at the end.
  function sawSweep(t, fs, v, a, d, f0, f1, tPeak, f2, q, out, det) {
    var ac = S.ac, fl = flt(ac, 'lowpass', fcl(f0), q), g = ac.createGain(), end = t + a + d + 0.03, first = null;
    fl.frequency.setValueAtTime(fcl(f0), t);
    fl.frequency.exponentialRampToValueAtTime(fcl(f1), t + tPeak);
    fl.frequency.exponentialRampToValueAtTime(fcl(f2), t + a + d);
    env(g.gain, t, v, a, d);
    fl.connect(g); wire(g, out);
    for (var i = 0; i < fs.length; i++) {
      for (var j = 0; j < 2; j++) {
        var o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(fs[i], t);
        o.detune.setValueAtTime(j ? (det || 7) : -(det || 7), t);
        o.connect(fl); o.start(t); o.stop(end);
        if (!first) first = o; else fin(o, [], end);
      }
    }
    if (first) fin(first, [fl, g], end + 0.01);
  }

  // Choir-ish "aah": detuned saws through two vowel formants plus a warm lowpassed body.
  function choir(t, fs, v, a, hl, rel, out) {
    var ac = S.ac, fIn = gn(ac, 1), b1 = flt(ac, 'bandpass', 750, 3), b2 = flt(ac, 'bandpass', 1150, 4),
      b3 = flt(ac, 'lowpass', 650, 0.7), fo = gn(ac, 2.2), end = t + a + hl + rel + 0.03, first = null;
    fIn.connect(b1); fIn.connect(b2); fIn.connect(b3);
    b1.connect(fo); b2.connect(fo); b3.connect(fo);
    wire(fo, out);
    for (var i = 0; i < fs.length; i++) {
      for (var j = 0; j < 2; j++) {
        var o = ac.createOscillator(), g = ac.createGain(), p = g.gain;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(fs[i], t);
        o.detune.setValueAtTime((j ? 9 : -9) + (R() - 0.5) * 6, t);
        p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a);
        p.setValueAtTime(v, t + a + hl); p.linearRampToValueAtTime(0, t + a + hl + rel);
        o.connect(g); g.connect(fIn); o.start(t); o.stop(end);
        if (!first) first = o; else fin(o, [g], end);
        if (first === o) first.__g = g;
      }
    }
    if (first) fin(first, [first.__g, fIn, b1, b2, b3, fo], end + 0.01);
  }

  // Musical glass bell: triangle body + quick two-octave sine glint.
  function bell(t, f, v, d, out) {
    tone(t, 'triangle', f, v, 0.003, d, 0, 0, out);
    if (f * 4 < S.maxF) tone(t, 'sine', f * 4, v * 0.12, 0.002, d * 0.3, 0, 0, out);
  }
  function shard(t, f, v, d, out) { tone(t, 'sine', f, v, 0.001, d, 0, 0, out || rpan()); }

  /* ============================== sfx table ============================== */
  // name: [min re-trigger s, priority (0 = droppable under load), fatigue (gain drop per recent repeat), level trim dB]
  var CFG = {
    flick: [0.05, 1, 0.08, 0], bounce: [0.035, 0, 0.12, 2.5], hit: [0.03, 0, 0.12, 0], kill: [0.022, 0, 0.09, 5.5],
    crit: [0.045, 0, 0.12, 6], bigkill: [0.06, 1, 0.1, 0], explode: [0.05, 1, 0.12, 0], zap: [0.05, 0, 0.15, 7],
    burn: [0.05, 0, 0.2, 7], xp: [0.02, 0, 0.12, 5], coin: [0.035, 0, 0.1, 7], levelup: [0.3, 1, 0, 8],
    card: [0.05, 1, 0.05, 8.5], pick: [0.15, 1, 0, 3], legend: [0.4, 1, 0, 0], tick: [0.018, 1, 0.02, 4],
    reward: [0.5, 1, 0, 1.5], hurt: [0.12, 1, 0.05, 0], shield: [0.08, 1, 0.1, 1], heal: [0.15, 1, 0.1, 5.5],
    focusIn: [0.08, 1, 0.1, 3.5], focusOut: [0.06, 1, 0.1, 5.5], charge: [0.06, 1, 0.1, 5], empty: [0.08, 1, 0.1, 4],
    spawn: [0.06, 0, 0.15, 3.5], shot: [0.04, 0, 0.15, 3.5], parry: [0.04, 0, 0.12, 5], laserCharge: [0.2, 1, 0, 4],
    laser: [0.15, 1, 0.1, 0], bossIntro: [0.8, 1, 0, 0], bossDie: [0.8, 1, 0, 0], waveStart: [0.4, 1, 0, 0],
    waveClear: [0.4, 1, 0, 5.5], gameOver: [1, 1, 0, 5.5], victory: [1, 1, 0, 1], ui: [0.03, 1, 0.05, 6.5],
    buy: [0.08, 1, 0, 6.5], deny: [0.1, 1, 0, 5.5], bumper: [0.03, 0, 0.1, 3], shockwave: [0.06, 1, 0.12, 0], chest: [0.15, 1, 0, 2], golden: [0.3, 1, 0, 8],
    portal: [0.1, 1, 0.06, 2], vent: [0.1, 1, 0.12, -3], ventWarn: [0.06, 1, 0.25, 3], inhale: [0.8, 1, 0, -3],
    relic: [0.5, 1, 0, 4], door: [0.25, 1, 0, -1], drain: [0.08, 1, 0.1, 6], shieldBreak: [0.06, 1, 0.1, 4],
    blink: [0.05, 0, 0.15, 7], fade: [0.05, 0, 0.2, 3],
    pcClack: [0.05, 0, 0.06, 3],   // intent.js: a table piece lands (one per piece, quiet)
    chainStep: [0.05, 1, 0.05, 3], spark: [0.08, 1, 0.05, 3], tally: [0.03, 1, 0.04, 6], tallyEnd: [0.12, 1, 0, 3], riser: [0.3, 1, 0, 3],
    sp_shower: [0.8, 1, 0, 0], sp_still: [0.8, 1, 0, 0], sp_vault: [0.8, 1, 0, 0], sp_bumps: [0.8, 1, 0, 0], sp_flow: [0.8, 1, 0, 0],
    bt_queen: [0.8, 1, 0, 1], bt_prism: [0.8, 1, 0, 3], bt_eclipse: [0.8, 1, 0, 2], bt_maw: [0.8, 1, 0, -1], echoRise: [0.07, 0, 0.15, 4], brIn: [0.2, 0, 0.1, -6],
    pullMax: [0.08, 1, 0.1, 4], fullPull: [0.05, 1, 0.08, 1], heartbeat: [0.3, 1, 0, 2], breathIn: [0.5, 1, 0, 3],
    whiz: [0.12, 1, 0.12, 4], aww: [0.5, 1, 0, 3], flood: [1, 1, 0, 0],
    apThump: [0.3, 1, 0, 2], apCrack: [0.3, 1, 0, 13], apTick: [0.015, 1, 0.04, 3],
    // Hero weight (heft.js, flag heft): one short layer under the hero comet's own contacts, droppable, never Nova's
    hfThud: [0.04, 0, 0.12, 0], hfTick: [0.03, 0, 0.12, 0], hfHiss: [0.04, 0, 0.12, 0], hfBoing: [0.05, 0, 0.1, 0],
    hfChime: [0.06, 0, 0.15, 0], hfClick: [0.03, 0, 0.12, 0],
    // Trials (trials.js, flag trials): the "Trial chorus" light, soft pad notes in the land's key (never bells or a coin run)
    trStep: [0.05, 1, 0.05, 0], trMet: [0.5, 1, 0, 0], trMiss: [0.5, 1, 0, 0],
    // Trial POCKETS (trpock.js): a pocketed enemy drops into its hole (quiet, low, wooden)
    pkPlunk: [0.05, 1, 0.08, -3]
  };
  (function () { for (var k in CFG) if (HAS.call(CFG, k)) CFG[k][4] = Math.pow(10, CFG[k][3] / 20); })();
  var PENT = [0, 3, 5, 7, 10];   // minor pentatonic over the biome's tonic

  /* 2.0q P7c (flag mat): every toy sounds like what it is made of. The game passes opts.mat (a MATS name), opts.mv (variant
     0..3, picked by a counter so a material never plays the same variant twice in a row) and folds the toy's size into
     opts.pitch. hit, kill and bigkill then play the material voice: k 0 a comet hit (instead of the plain hit), 1 a kill
     (under the chain pop, instead of its click), 2 a big kill (under the big pop, a little lower). Without opts.mat every
     voice is exactly as before. */
  var MATS = { plastic: 1, rubber: 2, wood: 3, tin: 4, crystal: 5, felt: 6 };
  var MTMP = [], MVN = {}, MVL = {};
  // The variant is picked in play(), after the repeat and cap checks (a dropped sound picks nothing), per material and per sound
  // (hit, kill, bigkill): the last one + 1..3 from a hash of a counter, so it never repeats and does not walk round in order.
  function mvPick(mt, name) {
    var key = mt * 3 + (name === 'hit' ? 0 : name === 'kill' ? 1 : 2), n = MVN[key] = (MVN[key] || 0) + 1, l = MVL[key];
    var h = Math.imul(n ^ 0x5bd1e995, 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    var v = l == null ? h % 4 : (l + 1 + h % 3) % 4;
    MVL[key] = v;
    return v;
  }
  // The new layers (materials and the body) draw their noise start points from this private generator (mulberry32), never
  // from Math.random, so with sound on they leave the game's random stream exactly as before.
  var MSEED = 0x2f6b1d35;
  function mrnd() {
    MSEED = MSEED + 0x6D2B79F5 | 0;
    var t = Math.imul(MSEED ^ MSEED >>> 15, 1 | MSEED);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function mnz(t, v, a, d, type, f, f2, q, rate, out) { noise(t, v, a, d, type, f, f2, q, rate, out, null, mrnd() * 0.9); }
  // level of each material's layer for [hit, kill, bigkill], set so that through a phone-speaker model no material hit or kill
  // is quieter than the plain voice it replaces, while the full-range level moves little (spkchk MAT_BARS)
  var MG = [null, [1.45, 0.36, 0.8], [1.1, 0.18, 0.6], [1.35, 0.3, 0.8], [1.35, 0.31, 0.8], [1.25, 0.38, 0.8], [1.5, 0.28, 0.8]];
  var MV = [[1, 1], [1.12, 0.92], [0.9, 1.1], [1.24, 1.04]];   // per variant: pitch, spread of the upper partial
  function matV(t, q, o, k) {
    // Only the attack counts against the voice caps, never more than the layers it replaces did, so a ringing tin or crystal
    // tail cannot keep coin, xp or a pickup out: a hit counts its layers up to 0.1 s (the plain hit's longest), a kill one
    // 0.05 s entry (the click it replaces), a big kill nothing extra (its own layers are counted).
    var keep = S.cur || S.live, i;
    S.cur = MTMP; MTMP.length = 0;
    matL(t, q, o, k);
    S.cur = keep;
    if (k === 0) for (i = 0; i < MTMP.length; i++) keep.push(Math.min(MTMP[i], t + 0.1));
    else if (k === 1) keep.push(t + 0.0485);
    MTMP.length = 0;
  }
  function matL(t, q, o, k) {
    // q.mp: the toy's size pitch (only this layer reads it, so the chain pop and the big kill's bell stay on the biome's key);
    // q.P: the hit's own small pitch wobble, narrowed
    var v = MV[q.mv & 3], P = q.mp * (1 + (q.P - 1) * 0.35) * v[0] * (k === 2 ? 0.8 : 1), w = v[1], L = k ? 1.25 : 1;
    var g = q.g * MG[q.mt][k];
    switch (q.mt) {
      case 1:   // hard plastic: a bright click over a hollow knock
        tone(t, 'triangle', 1300 * P, 0.07 * g, 0.001, 0.03 * L, 1100 * P, 0.03, o);
        tone(t, 'sine', 620 * P * w, 0.08 * g, 0.001, 0.05 * L, 480 * P, 0.05, o);
        mnz(t, 0.06 * g, 0.0005, 0.016, 'bandpass', 2900 * P, 0, 1.8, 1, o);
        break;
      case 2:   // rubber: a soft low boing that bends up, no click
        tone(t, 'sine', 250 * P, 0.13 * g, 0.004, 0.09 * L, 380 * P * w, 0.05, o);
        tone(t, 'triangle', 420 * P * w, 0.06 * g, 0.004, 0.06 * L, 640 * P, 0.05, o);
        mnz(t, 0.04 * g, 0.002, 0.035, 'lowpass', 900 * P, 400 * P, 0.9, 1, o);
        break;
      case 3:   // wood: two damped modes of a block and a short dry tap
        tone(t, 'sine', 540 * P, 0.1 * g, 0.001, 0.06 * L, 0, 0, o);
        tone(t, 'triangle', 1296 * w * P, 0.04 * g, 0.001, 0.035 * L, 0, 0, o);
        mnz(t, 0.06 * g, 0.0005, 0.014, 'bandpass', 1700 * P, 0, 1.4, 1, o);
        break;
      case 4:   // tin: an inharmonic ring that hangs on a little
        fm(t, 1750 * P, 1.41 * w, 1.1, 0.045 * g, 0.001, 0.16 * L, o);
        tone(t, 'triangle', 880 * P, 0.05 * g, 0.001, 0.05 * L, 700 * P, 0.05, o);
        mnz(t, 0.04 * g, 0.0005, 0.012, 'highpass', 3500, 0, 0.7, 1.2, o);
        break;
      case 5:   // crystal: two glassy partials and a tiny glint
        tone(t, 'sine', 2500 * P, 0.04 * g, 0.001, 0.22 * L, 0, 0, o);
        tone(t, 'sine', 6900 * w * P, 0.014 * g, 0.001, 0.1 * L, 0, 0, o);
        tone(t, 'triangle', 1250 * P, 0.035 * g, 0.001, 0.04, 0, 0, o);
        mnz(t, 0.03 * g, 0.0005, 0.01, 'highpass', 5000, 0, 0.7, 1.2, o);
        break;
      default:  // felt: a muffled thud, no click
        mnz(t, 0.1 * g, 0.002, 0.06 * L, 'lowpass', 1100 * P, 450 * P, 0.8, 0.9, o);
        tone(t, 'sine', 250 * P * w, 0.1 * g, 0.003, 0.06 * L, 160 * P, 0.05, o);
    }
  }

  /* Heavy hits on a phone speaker (flag mat; BACKLOG 20 Dec item 5 Part A). Each IMPACT voice gets one shared body:
     band-passed noise plus a short tone, centre 220-350 Hz by size (towers and bosses 220, Motes and small hits 350), Q 1.2,
     40-120 ms, through the body bus's soft saturation. IMPACT: name -> [size 0..1 (-1: the caller's opts.size), body gain, decay s, trim of the voice's own layers].
     The body rides on its voice: it is not counted as extra live voices (so it cannot push another sound out), and it is
     left out when the mix is already busy. Danger, UI, coin and pickup voices have no entry and are untouched. */
  var IMPACT = {
    hit: [-1, 0.35, 0.06, 0.85], kill: [-1, 0.11, 0.05, 0.9], crit: [0.2, 0.2, 0.04, 1], bigkill: [-1, 6, 0.1, 1],
    explode: [-1, 4, 0.11, 0.7], bounce: [0.1, 0.5, 0.05, 0.7], bumper: [0.3, 0.5, 0.05, 0.7], shockwave: [0.8, 1, 0.1, 0.85],
    bossDie: [1, 0.85, 0.12, 0.7], brick: [0.5, 0.1, 0.05, 0.85], topple: [1, 0.1, 0.12, 0.85], rubble: [0.4, 0.05, 0.04, 0.95],
    bonk: [0.3, 0.35, 0.05, 0.85], blkThud: [1, 2, 0.1, 1], leveled: [0.9, 2, 0.1, 0.85], b2boom: [1, 1, 0.12, 1],
    b2thud: [1, 0.5, 0.09, 1], b2smash: [1, 4, 0.12, 0.85], b2crush: [1, 0.05, 0.12, 1], supBoom: [1, 3, 0.12, 1],
    supSlam: [1, 4, 0.12, 1]
  };
  var BODY = false, BODY_DRIVE = 4, BODY_BUSY = 30, NOCOUNT = [];
  // heft.js layers: skipped under load (BODY_BUSY); like the body layer they never count against the voice caps (NOCOUNT), so
  // they cannot keep a later sound out; no business heat
  function hfL(t, q, f) {
    var keep = S.cur || S.live;
    S.busy = Math.max(0, S.busy - 1);
    if (S.live.length + S.liveHi.length >= BODY_BUSY) return;
    S.cur = NOCOUNT;
    f(q.P, q.g, q.out || bus(0));
    S.cur = keep; NOCOUNT.length = 0;
  }
  function body(e, b, t, q) {
    var z = b[0] < 0 ? q.sz : b[0], fc = 350 - 130 * z, g = b[1] * q.g, d = b[2], out = e.bodyIn || e.inp, keep = e.cur;
    e.cur = NOCOUNT;
    mnz(t, 0.16 * g, 0.002, d, 'bandpass', fc, fc * 0.85, 1.2, 1, out);
    tone(t, 'sine', fc * 1.06, 0.2 * g, 0.002, d * 0.8, fc * 0.9, d, out);
    e.cur = keep; NOCOUNT.length = 0;
  }

  // q: P pitch mult, g gain (vol * anti-fatigue), sz size, cb combo, out fixed pan bus or null,
  //    kr ratio that moves C-major jingles into the biome's key, key tonic Hz (330..660) for kill/xp scales.
  var SND = {
    flick: function (t, q) {
      var z = q.sz, g = q.g, P = q.P, o = q.out || S.inp, len = 0.12 + 0.14 * z;
      noise(t, (0.06 + 0.08 * z) * g, 0.015, len, 'bandpass', (520 - 160 * z) * P, (2600 + 2600 * z) * P, 1.4, 1, o);
      tone(t, 'triangle', (220 - 60 * z) * P, (0.035 + 0.03 * z) * g, 0.004, len * 0.8, (900 + 700 * z) * P, len * 0.7, o);
      noise(t + 0.03, 0.022 * g * (0.5 + z), 0.03, len, 'highpass', 4000, 7000, 0.7, 1.2, o);
      if (z > 0.5) tone(t, 'sine', 95 * P, 0.16 * (z - 0.4) * g, 0.003, 0.12, 50 * P, 0.1);
    },
    bounce: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      tone(t, 'sine', 210 * P, 0.12 * g, 0.002, 0.09, 85 * P, 0.07, o);
      tone(t, 'triangle', 760 * P, 0.035 * g, 0.001, 0.07, 0, 0, o);
      tone(t, 'sine', 1526 * P, 0.012 * g, 0.001, 0.05, 0, 0, o);
      noise(t, 0.045 * g, 0.0008, 0.018, 'lowpass', 3000, 0, 0.7, 1, o);
    },
    hit: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      if (q.mt) { matV(t, q, o, 0); return; }
      noise(t, 0.13 * g, 0.001, 0.07, 'lowpass', 3200 * P, 500 * P, 1.2, 0.9, o);
      tone(t, 'sine', 240 * P, 0.11 * g, 0.002, 0.08, 95 * P, 0.07, o);
      tone(t, 'square', 130 * P, 0.04 * g, 0.001, 0.05, 70 * P, 0.05, S.dirt);
      noise(t, 0.035 * g, 0.0005, 0.012, 'highpass', 2500, 0, 0.7, 1.3, o);
    },
    kill: function (t, q) {
      // Shepard-style pop: each chain step climbs the pentatonic; three octave partials crossfade so the
      // pitch keeps "rising" forever without getting shrill. Big chains add a small glint.
      var g = q.g, o = q.out || rpan(), cb = q.cb, n = cb > 0 ? cb - 1 : (R() * 2) | 0;
      var s = PENT[n % 5] + (R() - 0.5) * 0.08, x = s / 12, f = q.key * semi(s) * q.P, d = 0.055 + R() * 0.02;
      var tier = cb >= 50 ? 3 : cb >= 25 ? 2 : cb >= 10 ? 1 : 0;
      for (var k = 0; k < 3; k++) {
        var w = Math.sin(Math.PI * (k + x) / 3), fk = f * (1 << k);
        w *= w;
        if (w > 0.05) tone(t, k ? 'sine' : 'triangle', fk * 0.8, 0.055 * w * g, 0.0015, d * (1 - 0.15 * k), fk, 0.016, o);
      }
      if (q.mt) matV(t, q, o, 1); else noise(t, 0.05 * g, 0.0005, 0.028, 'bandpass', 2200 * q.P, 700 * q.P, 1.1, 1, o);
      if (tier && (n & 1) === 0) shard(t + 0.012, Math.min(9000, f * 8), (0.004 + 0.002 * tier) * g, 0.05 + 0.02 * tier, o);
    },
    crit: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan(), f = (2100 + R() * 150) * P;
      fm(t, f, 2.76, 1.6, 0.045 * g, 0.001, 0.22, o);
      tone(t, 'sine', f * 1.5, 0.016 * g, 0.001, 0.12, 0, 0, o);
      noise(t, 0.04 * g, 0.0005, 0.02, 'highpass', 6000, 0, 0.7, 1, o);
      tone(t, 'triangle', 600 * P, 0.03 * g, 0.001, 0.05, 1200 * P, 0.03, o);
    },
    bigkill: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      tone(t, 'sine', 140 * P, 0.17 * g, 0.003, 0.45, 38 * P, 0.38);
      tone(t, 'triangle', 280 * P, 0.04 * g, 0.002, 0.14, 80 * P, 0.12);
      noise(t, 0.14 * g, 0.002, 0.3, 'lowpass', 3000 * P, 300 * P, 0.8, 0.8);
      noise(t, 0.11 * g, 0.001, 0.14, 'bandpass', 1400 * P, 500 * P, 0.9, 1, S.dirt);
      noise(t, 0.04 * g, 0.001, 0.08, 'highpass', 4000, 0, 0.7, 1.2, o);
      for (var i = 0; i < 3; i++) shard(t + R() * 0.05, (1800 + R() * 2400) * P, 0.012 * g, 0.08 + R() * 0.06);
      bell(t + 0.05, q.key * 4 * q.P, 0.016 * g, 0.18, o);
      if (q.mt) matV(t, q, o, 2);
    },
    explode: function (t, q) {
      var z = q.sz, P = q.P * (1.15 - 0.3 * z), k = (0.6 + 0.6 * z) * q.g;
      if (z > 0.7) SEND = true;
      tone(t, 'sine', 150 * P, 0.17 * k, 0.004, 0.35 + 0.35 * z, 36 * P, 0.3 + 0.2 * z);
      tone(t, 'triangle', 300 * P, 0.04 * k, 0.003, 0.16, 80 * P, 0.14);
      noise(t, 0.17 * k, 0.003, 0.35 + 0.4 * z, 'lowpass', 2800 * P, 200 * P, 0.8, 0.75);
      noise(t, 0.07 * k, 0.001, 0.12 + 0.1 * z, 'bandpass', 1200 * P, 400, 0.8, 1, S.dirt);
      noise(t, 0.03 * k, 0.001, 0.07, 'highpass', 3600, 0, 0.7, 1.2, q.out || rpan());
      if (z > 0.3) noise(t + 0.04, 0.06 * k * z, 0.01, 0.4 * z, 'highpass', 2000, 0, 0.7, 1, q.out || rpan(), S.cb);
      SEND = false;
    },
    zap: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan(), fs = [];
      for (var i = 0; i < 8; i++) fs.push((500 + R() * 1800) * P);
      steps(t, 'sawtooth', fs, 0.011, 0.032 * g, 0.09, o, 2800);
      noise(t, 0.07 * g, 0.001, 0.09, 'highpass', 2500, 0, 0.8, 1, o, S.cb);
      tone(t, 'square', 2200 * P, 0.01 * g, 0.001, 0.04, 700 * P, 0.04, o, 5000);
    },
    burn: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      noise(t, 0.035 * g, 0.012, 0.08, 'bandpass', (1100 + R() * 600) * P, 700 * P, 0.6, 0.8, o);
      noise(t, 0.04 * g, 0.001, 0.05, 'highpass', 2500, 0, 0.7, 1, o, S.cb);
    },
    xp: function (t, q) {
      var n = Math.min(q.cb, 10), o = q.out || rpan();
      var f = q.key * 2 * semi(PENT[n % 5] + 12 * Math.floor(n / 5)) * q.P;
      while (f > 6000) f /= 2;
      tone(t, 'sine', f, 0.02 * q.g, 0.001, 0.05, 0, 0, o);
      tone(t, 'sine', f * 2, 0.006 * q.g, 0.001, 0.025, 0, 0, o);
    },
    coin: function (t, q) {
      var P = q.P * (1 + (R() - 0.5) * 0.03), g = q.g, o = q.out || rpan();
      bell(t, 1976 * P, 0.032 * g, 0.05, o);
      bell(t + 0.05, 2637 * P, 0.036 * g, 0.18, o);
      noise(t + 0.05, 0.012 * g, 0.001, 0.05, 'highpass', 7000, 0, 0.7, 1, o);
    },
    // Chain milestone: a thump and a two-note bell; the caller raises the pitch a whole tone per milestone.
    chainStep: function (t, q) {
      var K = q.kr * q.P, g = q.g;
      tone(t, 'sine', 150, 0.12 * g, 0.002, 0.14, 55, 0.12);
      SEND = true;
      bell(t, 1047 * K, 0.04 * g, 0.12);
      bell(t + 0.05, 1568 * K, 0.045 * g, 0.3);
      shard(t + 0.05, 3136 * K, 0.014 * g, 0.2);
      SEND = false;
    },
    // Spark Target: a bright struck spark, three quick rising bells over a short click.
    spark: function (t, q) {
      var K = q.kr * q.P, g = q.g, o = q.out || rpan();
      noise(t, 0.03 * g, 0.0005, 0.03, 'highpass', 5000, 0, 0.7, 1, o);
      bell(t, 1319 * K, 0.035 * g, 0.08, o);
      bell(t + 0.045, 1760 * K, 0.04 * g, 0.1, o);
      bell(t + 0.09, 2637 * K, 0.045 * g, 0.32, o);
    },
    // Flight Tally: one counting tick (pitch rises with each step), then the landing chord.
    tally: function (t, q) {
      var K = q.kr * q.P, g = q.g;
      tone(t, 'triangle', 784 * K, 0.03 * g, 0.002, 0.06, 0, 0, 0, 3500);
      bell(t, 1568 * K, 0.02 * g, 0.06);
    },
    tallyEnd: function (t, q) {
      var K = q.kr * q.P, g = q.g, sz = q.sz;
      tone(t, 'sine', 140, (0.06 + 0.08 * sz) * g, 0.002, 0.16, 55, 0.14);
      SEND = true;
      bell(t, 1047 * K, 0.03 * g, 0.25);
      bell(t, 1319 * K, 0.025 * g, 0.25);
      bell(t, 1568 * K, 0.03 * g, 0.35);
      SEND = false;
    },
    // Wave killcam: a short rising sweep under the slow motion.
    riser: function (t, q) {
      var P = q.P, g = q.g;
      noise(t, 0.05 * g, 0.4, 0.12, 'bandpass', 500 * P, 4500 * P, 1.4, 1);
      tone(t, 'sawtooth', 220 * P, 0.018 * g, 0.4, 0.1, 880 * P, 0.48, 0, 2400);
      tone(t, 'sine', 330 * P, 0.03 * g, 0.4, 0.12, 1320 * P, 0.5);
    },
    // Boss tells (1.2.29): each boss winds up in its own voice for the 1 s before ENRAGED or DESPERATION
    // (DESPERATION plays the same voice lower). They replace the shared laser-charge sound.
    bt_queen: function (t, q) {   // The Carrier: a hollow horn swell over pulses that speed up, like a launcher loading
      var P = q.P, g = q.g, i, ti = 0, dt = 0.16;
      tone(t, 'triangle', 82 * P, 0.07 * g, 0.7, 0.25, 165 * P, 0.9, 0, 900);
      tone(t, 'sawtooth', 110 * P, 0.022 * g, 0.75, 0.2, 220 * P, 0.9, 0, 1200);
      for (i = 0; i < 8 && ti < 0.92; i++) { tone(t + ti, 'square', (196 + i * 28) * P, 0.016 * g, 0.004, 0.06, 0, 0, 0, 1600); ti += dt; dt *= 0.8; }
      tone(t + 0.95, 'sine', 140 * P, 0.08 * g, 0.003, 0.18, 60 * P, 0.16);
    },
    bt_prism: function (t, q) {   // Prism Warden: glass bells climb and a crystal whine tightens
      var P = q.P, g = q.g, K = q.kr, N = [0, 3, 5, 7, 10, 12, 15], i;
      for (i = 0; i < N.length; i++) bell(t + i * 0.13, 880 * K * P * Math.pow(2, N[i] / 12), 0.022 * g, 0.3, rpan());
      tone(t + 0.1, 'sine', 1320 * P, 0.016 * g, 0.75, 0.12, 2640 * P, 0.85);
      noise(t, 0.022 * g, 0.85, 0.12, 'highpass', 3000, 9000, 0.9, 1.3);
      fm(t + 0.95, 1760 * P, 2.76, 1.2, 0.03 * g, 0.002, 0.3);
    },
    bt_eclipse: function (t, q) {   // Eclipse: a wobbling tone sinks, then swirls up faster, like a portal opening
      var P = q.P, g = q.g;
      fmv(t, 520 * P, 180 * P, 6, 40 * P, 12 * P, 0.035 * g, 0.05, 0.45);
      fmv(t + 0.45, 180 * P, 880 * P, 14, 30 * P, 90 * P, 0.035 * g, 0.4, 0.2);
      tone(t, 'sine', 261 * P, 0.02 * g, 0.5, 0.45, 130 * P, 0.5, bus(-0.6));
      tone(t + 0.02, 'sine', 264 * P, 0.02 * g, 0.5, 0.45, 132 * P, 0.5, bus(0.6));
      noise(t + 0.4, 0.03 * g, 0.5, 0.12, 'bandpass', 400 * P, 3600 * P, 2.2, 1);
    },
    bt_maw: function (t, q) {   // The Vortex: a deep drain that pulls the air down, then a low gulp
      var P = q.P, g = q.g;
      noise(t, 0.08 * g, 0.75, 0.2, 'lowpass', 900 * P, 160 * P, 1.2, 0.7);
      tone(t, 'sawtooth', 82 * P, 0.035 * g, 0.7, 0.25, 41 * P, 0.9, 0, 600);
      tone(t, 'sawtooth', 83 * P, 0.03 * g, 0.7, 0.25, 41.5 * P, 0.9, 0, 600);
      tone(t, 'sine', 60 * P, 0.1 * g, 0.75, 0.25, 32 * P, 0.95);
      tone(t + 0.92, 'sine', 110 * P, 0.08 * g, 0.004, 0.2, 45 * P, 0.18);
    },
    // Boss wind-up (cycle 76, flag breath): a short soft breath in, a sine and a softer triangle rising
    // together over 0.3 s above 500 Hz (so a phone speaker carries it), then gone. Droppable (CFG c[1] 0) and far under the bt_* tells, so it never covers a warning. No random draws.
    brIn: function (t, q) {
      var P = q.P, g = q.g, o = q.out || bus(0);
      tone(t, 'sine', 560 * P, 0.022 * g, 0.26, 0.06, 980 * P, 0.3, o);
      tone(t + 0.03, 'triangle', 840 * P, 0.008 * g, 0.22, 0.06, 1470 * P, 0.27, o);
    },
    // Echoes (1.2.29): a soft ghostly lift as a fallen enemy rises again.
    echoRise: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      tone(t, 'sine', 520 * P, 0.025 * g, 0.18, 0.2, 1040 * P, 0.36, o);
      tone(t + 0.05, 'sine', 785 * P, 0.012 * g, 0.16, 0.18, 1570 * P, 0.33, o);
      noise(t, 0.012 * g, 0.2, 0.15, 'bandpass', 1800 * P, 5200 * P, 3, 1, o);
    },
    // Graze whiz (1.2.50): an airy rush that swells as the orb goes by and falls in pitch as it leaves (a tiny Doppler),
    // panned to the side the orb passed on. Pitch rises with the orb's speed. No random draws.
    whiz: function (t, q) {
      var P = q.P, g = q.g, o = q.out || bus(0);
      noise(t, 0.055 * g, 0.035, 0.16, 'bandpass', 4200 * P, 1500 * P, 2.4, 1.15, o);
      noise(t + 0.01, 0.02 * g, 0.02, 0.1, 'highpass', 6500, 0, 0.7, 1.3, o);
      tone(t, 'sine', 1180 * P, 0.012 * g, 0.03, 0.15, 820 * P, 0.16, o);
    },
    // Final Strike miss (1.2.55): a soft two-note "aww", a falling third whose second note sags a little, in the biome's key.
    // Gentle, not mocking: triangle and sine under a lowpass. No random draws.
    aww: function (t, q) {
      var K = q.kr * q.P, g = q.g, o = q.out || S.inp;
      tone(t, 'triangle', 659 * K, 0.034 * g, 0.014, 0.15, 645 * K, 0.16, o, 2400);
      tone(t, 'sine', 330 * K, 0.012 * g, 0.014, 0.14, 0, 0, o);
      tone(t + 0.14, 'triangle', 523 * K, 0.036 * g, 0.016, 0.3, 470 * K, 0.34, o, 2000);
      tone(t + 0.14, 'sine', 262 * K, 0.016 * g, 0.02, 0.28, 235 * K, 0.32, o);
    },
    // Taut slingshot (1.2.32): a tight click when the pull reaches full power...
    pullMax: function (t, q) {
      var P = q.P, g = q.g, o = q.out || S.inp;
      tone(t, 'triangle', 1320 * P, 0.05 * g, 0.001, 0.045, 1180 * P, 0.04, o);
      tone(t, 'square', 2640 * P, 0.01 * g, 0.0005, 0.02, 0, 0, o);
      noise(t, 0.03 * g, 0.0005, 0.015, 'highpass', 3500, 0, 0.7, 1.4, o);
      tone(t + 0.012, 'sine', 330 * P, 0.035 * g, 0.002, 0.08, 300 * P, 0.07, o);
    },
    // ...and a deep boom with a bright snap under the normal flick when a full pull is let go.
    fullPull: function (t, q) {
      var P = q.P, g = q.g, o = q.out || S.inp;
      tone(t, 'sine', 120 * P, 0.12 * g, 0.003, 0.22, 42 * P, 0.2);
      tone(t, 'triangle', 240 * P, 0.045 * g, 0.002, 0.12, 90 * P, 0.1, o);
      noise(t, 0.06 * g, 0.001, 0.05, 'bandpass', 1800 * P, 600 * P, 1.2, 1, o);
      noise(t + 0.02, 0.025 * g, 0.03, 0.22, 'highpass', 5000, 9000, 0.7, 1.1, o);
    },
    // Last Heart (1.2.36): a soft lub-dub (used when the music is off; with music on, the music plays it on the beat)...
    heartbeat: function (t, q) {
      var P = q.P, g = q.g, o = q.out || S.inp;
      tone(t, 'sine', 72 * P, 0.16 * g, 0.004, 0.16, 48 * P, 0.12, o);
      tone(t, 'triangle', 150 * P, 0.03 * g, 0.003, 0.07, 100 * P, 0.06, o, 600);
      tone(t + 0.17, 'sine', 64 * P, 0.11 * g, 0.004, 0.14, 44 * P, 0.1, o);
      tone(t + 0.17, 'triangle', 134 * P, 0.02 * g, 0.003, 0.06, 92 * P, 0.05, o, 600);
    },
    // ...and a slow breath in when a heal lifts you out of it.
    breathIn: function (t, q) {
      var P = q.P, g = q.g, o = q.out || S.inp;
      noise(t, 0.05 * g, 0.42, 0.16, 'bandpass', 500 * P, 2600 * P, 1.6, 1, o);
      noise(t, 0.018 * g, 0.38, 0.14, 'highpass', 3000, 6000, 0.7, 1, o);
      tone(t + 0.1, 'sine', 392 * P, 0.022 * g, 0.3, 0.35, 523 * P, 0.4, o);
      tone(t + 0.18, 'sine', 587 * P, 0.012 * g, 0.28, 0.3, 784 * P, 0.38, o);
    },
    // Surprise wave stings: each one sounds like its rule.
    sp_shower: function (t, q) {   // three stones whistle down, then land
      var K = q.kr, g = q.g, i;
      for (i = 0; i < 3; i++) {
        var ti = t + i * 0.16;
        tone(ti, 'sine', (2600 - i * 300) * K, 0.03 * g, 0.01, 0.42, 500 * K, 0.42, bus(i - 1));
        tone(ti + 0.42, 'sine', 120, 0.12 * g, 0.002, 0.25, 45, 0.22);
        noise(ti + 0.42, 0.06 * g, 0.002, 0.25, 'lowpass', 1400, 250, 0.8, 0.9);
      }
      SEND = true; bell(t + 0.95, 1319 * K, 0.035 * g, 0.5); SEND = false;
    },
    sp_still: function (t, q) {    // time stops: a glassy chord that holds, then cuts
      var K = q.kr, g = q.g;
      noise(t, 0.05 * g, 0.25, 0.05, 'highpass', 3000, 9000, 0.8, 1);
      SEND = true;
      bell(t + 0.25, 1319 * K, 0.04 * g, 1.1);
      bell(t + 0.25, 1760 * K, 0.035 * g, 1.1);
      bell(t + 0.25, 2637 * K, 0.02 * g, 1.1);
      SEND = false;
      tone(t + 0.25, 'triangle', 659 * K, 0.03 * g, 0.01, 0.9, 0, 0, 0, 2000);
      tone(t, 'sine', 90, 0.1 * g, 0.24, 0.3, 40, 0.5);
    },
    sp_vault: function (t, q) {    // a heavy lock, then the chest notes
      var K = q.kr, g = q.g, fs = [1047, 1319, 1568, 2093], i;
      tone(t, 'square', 92, 0.06 * g, 0.002, 0.12, 60, 0.1, 0, 600);
      noise(t, 0.09 * g, 0.002, 0.14, 'lowpass', 1200, 200, 0.9, 0.8);
      tone(t + 0.16, 'square', 120, 0.05 * g, 0.002, 0.1, 80, 0.08, 0, 600);
      noise(t + 0.16, 0.07 * g, 0.002, 0.1, 'bandpass', 2400, 900, 1.2, 1);
      SEND = true;
      for (i = 0; i < 4; i++) bell(t + 0.32 + i * 0.08, fs[i] * K, 0.032 * g, i === 3 ? 0.5 : 0.16, bus((i - 1.5) / 2));
      SEND = false;
    },
    sp_bumps: function (t, q) {    // a run of bumper blips going up
      var K = q.kr, g = q.g, fs = [523, 659, 784, 1047, 1319, 1568], i;
      for (i = 0; i < 6; i++) {
        tone(t + i * 0.07, 'square', fs[i] * K, 0.022 * g, 0.002, 0.07, fs[i] * K * 0.7, 0.06, bus((i % 2) ? 0.6 : -0.6), 2600);
        tone(t + i * 0.07, 'sine', 180, 0.05 * g, 0.002, 0.06, 90, 0.05);
      }
      SEND = true; bell(t + 0.45, 2093 * K, 0.04 * g, 0.5); SEND = false;
    },
    sp_flow: function (t, q) {     // a current sweeping from one side to the other
      var K = q.kr, g = q.g;
      noise(t, 0.06 * g, 0.35, 0.35, 'bandpass', 300, 2400, 1.2, 0.8, bus(-0.8));
      noise(t + 0.3, 0.06 * g, 0.25, 0.4, 'bandpass', 2400, 400, 1.2, 0.8, bus(0.8));
      tone(t, 'sine', 196 * K, 0.04 * g, 0.3, 0.6, 392 * K, 0.7);
      SEND = true; bell(t + 0.6, 1175 * K, 0.03 * g, 0.5, bus(0.5)); SEND = false;
    },
    levelup: function (t, q) {
      var K = q.kr * q.P, g = q.g, fs = [523, 659, 784, 1047, 1319, 1568], ch = [523, 659, 784, 1047], sp = [2093, 2637, 3136, 4186], i;
      SEND = true;
      for (i = 0; i < 6; i++) {
        var ti = t + i * 0.06;
        tone(ti, 'square', fs[i] * K, 0.02 * g, 0.003, 0.14, 0, 0, bus((i - 2.5) / 3), 3000);
        bell(ti, fs[i] * K, 0.035 * g, i === 5 ? 0.5 : 0.16);
      }
      var tc = t + 0.36;
      for (i = 0; i < 4; i++) tone(tc, 'sawtooth', ch[i] * K, 0.014 * g, 0.015, 0.45, 0, 0, bus(i < 2 ? -0.5 : 0.5), 2600);
      noise(t, 0.03 * g, 0.3, 0.1, 'bandpass', 700, 6000, 1, 1);
      for (i = 0; i < 4; i++) shard(tc + 0.05 + i * 0.06, sp[i] * K, 0.012 * g, 0.25);
      SEND = false;
    },
    card: function (t, q) {
      var P = q.P, g = q.g, o = q.out || S.inp;
      noise(t, 0.05 * g, 0.006, 0.07, 'bandpass', 900 * P, 4200 * P, 1.6, 1.1, o);
      tone(t + 0.035, 'triangle', 1250 * P, 0.022 * g, 0.002, 0.06, 1600 * P, 0.04, o);
    },
    pick: function (t, q) {
      var K = q.kr * q.P, g = q.g;
      tone(t, 'sine', 170, 0.1 * g, 0.002, 0.1, 80, 0.08);
      bell(t, 784 * K, 0.05 * g, 0.1);
      bell(t + 0.07, 1175 * K, 0.055 * g, 0.35);
      tone(t + 0.07, 'square', 587 * K, 0.014 * g, 0.004, 0.18, 0, 0, 0, 2200);
      noise(t + 0.07, 0.016 * g, 0.004, 0.2, 'highpass', 6500, 0, 0.7, 1);
      shard(t + 0.12, 2349 * K, 0.012 * g, 0.2);
    },
    legend: function (t, q) {
      var K = q.kr * q.P, g = q.g, sp = [1568, 2093, 2637, 3136, 3951, 4186, 3136, 2637], i;
      SEND = true;
      choir(t, [262 * K, 330 * K, 392 * K, 494 * K], 0.022 * g, 0.25, 0.55, 0.7);
      tone(t, 'sine', 131 * K, 0.06 * g, 0.2, 1.1);
      for (i = 0; i < 8; i++) shard(t + 0.08 + i * 0.07, sp[i] * K, (0.016 - i * 0.001) * g, 0.3, bus(((i % 3) - 1) * 0.7));
      noise(t, 0.035 * g, 0.45, 0.8, 'bandpass', 3000, 9000, 1.2, 1);
      fm(t, 1047 * K, 3.01, 0.6, 0.02 * g, 0.01, 0.9);
      SEND = false;
    },
    tick: function (t, q) {
      var P = q.P, g = q.g, o = q.out || S.inp, f = (1500 + R() * 120) * P;
      tone(t, 'triangle', f, 0.045 * g, 0.0008, 0.02, f * 0.6, 0.018, o);
      noise(t, 0.03 * g, 0.0004, 0.007, 'highpass', 4500, 0, 0.7, 1.2, o);
    },
    /* 2.1 (BACKLOG 21 Dec item 1): every reward moment (chain 50, a paid Contract or Daring, a Bounty caught, a star, a Coin
       Flip win, a door with two rewards, a free hero, the Forge, a mission) plays a toy knock and a warm chord: a knock, two
       plucked notes in the land key (root, then the fifth), a held major triad on the root. No run of more than 2 notes, no
       bell, shard or choir, no noise above 4 kHz and no random timing (the noise starts at a fixed point): it replaces the old
       payout voice, whose 9-note rising run and bell shower had the shape of a casino win. */
    reward: function (t, q) {
      var K = q.kr * q.P, g = q.g, r = 392 * K, n = [r, r * 1.5], c = [r, r * 1.26, r * 1.5], i;
      tone(t, 'sine', 170, 0.12 * g, 0.002, 0.1, 80, 0.1);
      noise(t, 0.05 * g, 0.001, 0.025, 'bandpass', 1100, 0, 2, 1, 0, null, 0.31);
      for (i = 0; i < 2; i++) {
        tone(t + 0.05 + i * 0.09, 'triangle', n[i], 0.02 * g, 0.003, 0.12, 0, 0, 0, 2400);
        tone(t + 0.05 + i * 0.09, 'square', n[i], 0.02 * g, 0.003, 0.12, 0, 0, 0, 2400);
      }
      SEND = true;
      for (i = 0; i < 3; i++) tone(t + 0.23, 'triangle', c[i], 0.016 * g, 0.015, 0.5);
      SEND = false;
    },
    hurt: function (t, q) {
      var P = q.P, g = q.g;
      tone(t, 'sine', 140 * P, 0.22 * g, 0.003, 0.26, 42 * P, 0.22);
      noise(t, 0.16 * g, 0.002, 0.12, 'lowpass', 1800 * P, 300, 0.9, 0.8, S.dirt);
      tone(t, 'square', 95 * P, 0.07 * g, 0.002, 0.12, 60 * P, 0.1, S.dirt, 900);
      tone(t, 'sawtooth', 600 * P, 0.02 * g, 0.002, 0.1, 150 * P, 0.1, 0, 2000);
      tone(t + 0.19, 'sine', 110 * P, 0.13 * g, 0.004, 0.18, 45 * P, 0.15);
    },
    bumper: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      bell(t, 988 * P, 0.06 * g, 0.22, o);
      tone(t, 'square', 494 * P, 0.022 * g, 0.001, 0.05, 988 * P, 0.04, o, 2600);
      tone(t, 'sine', 170 * P, 0.09 * g, 0.002, 0.08, 70 * P, 0.07, o);
      noise(t, 0.03 * g, 0.0008, 0.02, 'highpass', 3500, 0, 0.7, 1, o);
    },
    shield: function (t, q) {
      var P = q.P, g = q.g, o = q.out || S.inp;
      fm(t, 1250 * P, 1.414, 1.4, 0.05 * g, 0.001, 0.28, o);
      tone(t, 'sine', 520 * P, 0.04 * g, 0.002, 0.12, 1300 * P, 0.08, o);
      noise(t, 0.035 * g, 0.001, 0.06, 'highpass', 4800, 0, 0.8, 1, o);
      tone(t, 'sine', 150 * P, 0.07 * g, 0.002, 0.08, 90 * P, 0.07);
    },
    heal: function (t, q) {
      var K = q.kr * q.P, g = q.g, fs = [523, 659, 784, 1047, 1319];
      for (var i = 0; i < 5; i++) {
        tone(t + i * 0.055, 'sine', fs[i] * K, 0.04 * g, 0.015, 0.3, 0, 0, bus((i - 2) / 3));
        tone(t + i * 0.055, 'sine', fs[i] * 2 * K, 0.008 * g, 0.01, 0.15);
      }
      noise(t, 0.012 * g, 0.12, 0.3, 'bandpass', 2000, 7000, 1, 1);
    },
    focusIn: function (t, q) {
      var P = q.P, g = q.g;
      noise(t, 0.07 * g, 0.04, 0.27, 'bandpass', 3200 * P, 260 * P, 1.3, 1);
      tone(t, 'sine', 640 * P, 0.045 * g, 0.03, 0.27, 150 * P, 0.28);
      tone(t, 'triangle', 1280 * P, 0.012 * g, 0.02, 0.22, 300 * P, 0.24);
      tone(t + 0.05, 'sine', 80 * P, 0.07 * g, 0.06, 0.25, 55 * P, 0.25);
    },
    focusOut: function (t, q) {
      var P = q.P, g = q.g;
      noise(t, 0.05 * g, 0.01, 0.13, 'bandpass', 450 * P, 3600 * P, 1.3, 1);
      tone(t, 'sine', 220 * P, 0.035 * g, 0.01, 0.12, 760 * P, 0.12);
    },
    charge: function (t, q) {
      var K = q.kr * q.P, g = q.g;
      bell(t, 1568 * K, 0.03 * g, 0.16);
      tone(t, 'sine', 784 * K, 0.02 * g, 0.004, 0.12);
    },
    empty: function (t, q) {
      var P = q.P, g = q.g;
      tone(t, 'square', 150 * P, 0.05 * g, 0.001, 0.04, 105 * P, 0.035, 0, 800);
      noise(t, 0.04 * g, 0.0005, 0.02, 'lowpass', 1100, 0, 0.7, 1);
    },
    spawn: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      fmv(t, 380 * P, 540 * P, 13, 45 * P, 30 * P, 0.026 * g, 0.08, 0.28, o);
      noise(t, 0.016 * g, 0.12, 0.2, 'bandpass', 700 * P, 1800 * P, 2, 1, o);
    },
    shot: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      tone(t, 'square', 1250 * P, 0.016 * g, 0.001, 0.07, 380 * P, 0.07, o, 2600);
      tone(t, 'sine', 1250 * P, 0.016 * g, 0.001, 0.06, 420 * P, 0.06, o);
    },
    parry: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      fm(t, 2350 * P, 1.5, 1.1, 0.035 * g, 0.001, 0.22, o);
      bell(t + 0.01, 3520 * P, 0.018 * g, 0.12, o);
      noise(t, 0.04 * g, 0.001, 0.05, 'highpass', 5500, 0, 0.9, 1.2, o);
      tone(t, 'triangle', 700 * P, 0.03 * g, 0.001, 0.05, 2200 * P, 0.045, o);
    },
    laserCharge: function (t, q) {
      // Two slightly detuned saws: the beating speeds up as the pitch rises (natural accelerating tremolo).
      var P = q.P, g = q.g;
      tone(t, 'sawtooth', 160 * P, 0.035 * g, 0.65, 0.12, 1300 * P, 0.78, 0, 3500);
      tone(t, 'sawtooth', 162 * P, 0.03 * g, 0.65, 0.12, 1330 * P, 0.78, 0, 3500);
      tone(t, 'sine', 330 * P, 0.03 * g, 0.6, 0.15, 2700 * P, 0.78);
      noise(t, 0.03 * g, 0.6, 0.15, 'bandpass', 500, 5000, 3, 1);
    },
    laser: function (t, q) {
      var P = q.P, g = q.g;
      tone(t, 'sawtooth', 110 * P, 0.07 * g, 0.004, 0.48, 90 * P, 0.48, S.dirt, 2400);
      tone(t, 'sawtooth', 113.5 * P, 0.06 * g, 0.004, 0.46, 92 * P, 0.46, 0, 2000);
      tone(t, 'square', 55 * P, 0.06 * g, 0.004, 0.45, 48 * P, 0.45, 0, 900);
      noise(t, 0.08 * g, 0.002, 0.4, 'lowpass', 4000, 600, 0.9, 1);
      tone(t, 'sine', 2200 * P, 0.03 * g, 0.001, 0.1, 300 * P, 0.1);
    },
    bossIntro: function (t, q) {
      var P = q.P, g = q.g;
      SEND = true;
      tone(t, 'sine', 110 * P, 0.24 * g, 0.004, 0.9, 32 * P, 0.7);
      noise(t, 0.14 * g, 0.004, 0.9, 'lowpass', 1400 * P, 90, 0.8, 0.7);
      sawSweep(t, [55 * P, 82.4 * P, 58.3 * P], 0.05 * g, 0.15, 1.3, 180, 1300, 0.4, 220, 5, S.inp, 12);
      noise(t + 0.05, 0.07 * g, 0.25, 1.1, 'bandpass', 380 * P, 900 * P, 1.6, 0.7, S.dirt);
      tone(t + 0.1, 'sine', 1480 * P, 0.012 * g, 0.4, 1.0, 1397 * P, 1.3);
      tone(t + 0.1, 'sine', 1568 * P, 0.01 * g, 0.4, 1.0, 1480 * P, 1.3);
      SEND = false;
    },
    bossDie: function (t, q) {
      var P = q.P, g = q.g, K = q.kr, st = [0, 0.2, 0.42, 0.7], fs = [392, 523, 659, 784, 1047, 1319], i;
      SEND = true;
      for (i = 0; i < 4; i++) {
        var ti = t + st[i], k = (0.55 + i * 0.12) * g, pp = P * (1.2 - i * 0.08);
        tone(ti, 'sine', 140 * pp, 0.15 * k, 0.003, 0.35, 40 * pp, 0.3);
        noise(ti, 0.13 * k, 0.002, 0.3 + i * 0.05, 'lowpass', 3000 * pp, 250, 0.8, 0.8, bus(i % 2 ? 0.6 : -0.6));
        noise(ti, 0.05 * k, 0.001, 0.12, 'bandpass', 1300 * pp, 400, 0.9, 1, S.dirt);
      }
      var tf = t + 0.95;
      tone(tf, 'sine', 120 * P, 0.26 * g, 0.004, 1.1, 28 * P, 0.9);
      tone(tf, 'triangle', 240 * P, 0.06 * g, 0.003, 0.4, 60 * P, 0.35);
      noise(tf, 0.22 * g, 0.003, 1.2, 'lowpass', 4500 * P, 160, 0.7, 0.7);
      noise(tf, 0.07 * g, 0.002, 0.9, 'highpass', 2500, 0, 0.7, 1, S.inp, S.cb);
      for (i = 0; i < 6; i++) shard(t + R() * 1.5, (1800 + R() * 3000) * P, 0.012 * g, 0.1 + R() * 0.1);
      for (i = 0; i < 6; i++) bell(tf + 0.15 + i * 0.07, fs[i] * K, 0.028 * g, i === 5 ? 0.7 : 0.2, bus((i - 2.5) / 3));
      SEND = false;
    },
    waveStart: function (t, q) {
      var P = q.P, g = q.g, K = q.kr;
      tone(t, 'sine', 160 * P, 0.2 * g, 0.002, 0.28, 45 * P, 0.14);
      tone(t, 'triangle', 420 * P, 0.05 * g, 0.001, 0.04, 100 * P, 0.03);
      noise(t, 0.12 * g, 0.001, 0.16, 'bandpass', 1800, 900, 0.8, 1);
      noise(t, 0.05 * g, 0.001, 0.1, 'highpass', 5000, 0, 0.7, 1.2);
      noise(t + 0.08, 0.05 * g, 0.4, 0.06, 'bandpass', 600, 7000, 1.5, 1);
      tone(t + 0.08, 'sawtooth', 220 * K * P, 0.022 * g, 0.4, 0.06, 880 * K * P, 0.46, 0, 3000);
      SEND = true;
      bell(t + 0.5, 1047 * K * P, 0.03 * g, 0.3);
      shard(t + 0.5, 2093 * K * P, 0.015 * g, 0.25);
      SEND = false;
    },
    waveClear: function (t, q) {
      var K = q.kr * q.P, g = q.g, fs = [784, 1047, 1319], i;
      SEND = true;
      for (i = 0; i < 3; i++) bell(t + i * 0.09, fs[i] * K, 0.045 * g, 0.2, bus((i - 1) * 0.5));
      var tc = t + 0.27;
      bell(tc, 1568 * K, 0.05 * g, 0.5);
      tone(tc, 'triangle', 523 * K, 0.025 * g, 0.02, 0.45);
      tone(tc, 'triangle', 659 * K, 0.02 * g, 0.02, 0.45);
      tone(tc, 'triangle', 784 * K, 0.02 * g, 0.02, 0.45);
      shard(tc + 0.04, 3136 * K, 0.014 * g, 0.35, bus(-0.7));
      shard(tc + 0.08, 4186 * K, 0.01 * g, 0.35, bus(0.7));
      noise(tc, 0.014 * g, 0.01, 0.4, 'highpass', 7000, 0, 0.7, 1);
      SEND = false;
    },
    gameOver: function (t, q) {
      // Descending minor line, then a low chord that droops like a tape stop.
      var K = q.kr * q.P, g = q.g, fs = [659, 523, 440, 330], ch = [220, 262, 330], i;
      SEND = true;
      for (i = 0; i < 4; i++) {
        var ti = t + i * 0.2;
        tone(ti, 'sawtooth', fs[i] * K, 0.03 * g, 0.006, 0.22, 0, 0, 0, 2400 - i * 450);
        tone(ti, 'triangle', fs[i] * K * 0.5, 0.03 * g, 0.006, 0.25);
      }
      var tc = t + 0.8;
      for (i = 0; i < 3; i++) tone(tc, 'sawtooth', ch[i] * K, 0.025 * g, 0.01, 0.75, ch[i] * K * 0.7, 0.75, 0, 1300);
      tone(tc, 'sine', 110 * K, 0.08 * g, 0.01, 0.7, 70 * K, 0.7);
      noise(tc, 0.02 * g, 0.05, 0.6, 'lowpass', 900, 200, 0.7, 0.7);
      SEND = false;
    },
    victory: function (t, q) {
      // Brass fanfare: I I I IV(long) V I(long), drum hits under each stab, crash + sparkles on the last.
      var K = q.kr * q.P, g = q.g, i, j,
        CH = [[523, 659, 784], [523, 698, 880], [494, 587, 784], [523, 659, 784, 1047]],
        seq = [[0, 0.09, 0], [0.14, 0.09, 0], [0.28, 0.09, 0], [0.42, 0.36, 1], [0.84, 0.2, 2], [1.08, 0.85, 3]],
        sp = [2093, 2637, 3136, 4186, 3136, 4186];
      SEND = true;
      for (i = 0; i < seq.length; i++) {
        var s = seq[i], ts = t + s[0], fs = [], last = i === seq.length - 1;
        for (j = 0; j < CH[s[2]].length; j++) fs.push(CH[s[2]][j] * K);
        sawSweep(ts, fs, 0.03 * g, 0.012, s[1] + 0.12, 700, 3400, 0.05, 1300, 1.2, S.inp, 8);
        tone(ts, 'sine', 150, (last ? 0.2 : 0.1) * g, 0.002, 0.2, 50, 0.15);
        noise(ts, (last ? 0.09 : 0.05) * g, 0.001, 0.12, 'bandpass', 1900, 900, 0.8, 1);
      }
      noise(t + 1.08, 0.05 * g, 0.002, 0.9, 'highpass', 5000, 0, 0.7, 0.9);
      for (i = 0; i < 6; i++) shard(t + 1.1 + i * 0.08, sp[i] * K, 0.012 * g, 0.35, bus(((i % 3) - 1) * 0.6));
      SEND = false;
    },
    ui: function (t, q) {
      tone(t, 'sine', 1800 * q.P, 0.03 * q.g, 0.001, 0.03, 1250 * q.P, 0.025);
      noise(t, 0.008 * q.g, 0.0005, 0.012, 'highpass', 3500, 0, 0.7, 1);
    },
    buy: function (t, q) {
      var P = q.P, g = q.g, tc = t + 0.09;
      noise(t, 0.05 * g, 0.001, 0.03, 'highpass', 3000, 0, 0.8, 1.1);
      noise(t + 0.045, 0.04 * g, 0.001, 0.03, 'highpass', 3400, 0, 0.8, 1.2);
      fm(tc, 2093 * P, 3.5, 0.8, 0.03 * g, 0.001, 0.35);
      bell(tc, 2637 * P, 0.035 * g, 0.3, bus(-0.4));
      bell(tc + 0.03, 3136 * P, 0.03 * g, 0.35, bus(0.4));
      noise(tc, 0.015 * g, 0.002, 0.2, 'highpass', 7000, 0, 0.7, 1);
    },
    deny: function (t, q) {
      var P = q.P, g = q.g;
      tone(t, 'square', 233 * P, 0.035 * g, 0.003, 0.08, 0, 0, 0, 1100);
      tone(t + 0.1, 'square', 185 * P, 0.035 * g, 0.003, 0.12, 175 * P, 0.12, 0, 900);
    },
    shockwave: function (t, q) {
      var P = q.P, g = q.g * (0.8 + 0.4 * q.sz);
      tone(t, 'sine', 130 * P, 0.15 * g, 0.003, 0.3, 42 * P, 0.25);
      noise(t, 0.1 * g, 0.003, 0.35, 'bandpass', 1100 * P, 160 * P, 1.1, 0.9);
      fmv(t, 330 * P, 220 * P, 467 * P, 400 * P, 12 * P, 0.035 * g, 0.002, 0.4);
      noise(t, 0.04 * g, 0.001, 0.06, 'highpass', 3500, 0, 0.7, 1.2);
    },
    chest: function (t, q) {
      var K = q.kr * q.P, g = q.g, fs = [1568, 2093, 2637, 3136];
      tone(t, 'sine', 170, 0.15 * g, 0.002, 0.2, 60, 0.18);
      noise(t, 0.08 * g, 0.002, 0.12, 'lowpass', 1600, 300, 0.8, 0.9);
      SEND = true;
      for (var i = 0; i < 4; i++) bell(t + 0.06 + i * 0.055, fs[i] * K, 0.026 * g, i === 3 ? 0.4 : 0.14, bus((i - 1.5) / 2));
      noise(t + 0.06, 0.014 * g, 0.05, 0.35, 'highpass', 6500, 0, 0.7, 1);
      SEND = false;
    },
    golden: function (t, q) {
      var K = q.kr * q.P, g = q.g;
      SEND = true;
      for (var i = 0; i < 6; i++) bell(t + i * 0.065, (i & 1 ? 3520 : 2637) * K, (0.026 - i * 0.002) * g, 0.14, bus(i & 1 ? 0.5 : -0.5));
      tone(t, 'sine', 1319 * K, 0.02 * g, 0.12, 0.45);
      tone(t, 'sine', 1760 * K, 0.015 * g, 0.15, 0.45);
      noise(t, 0.012 * g, 0.15, 0.35, 'highpass', 7500, 0, 0.7, 1);
      SEND = false;
    },
    portal: function (t, q) {
      // Teleport "whoomp": resonant noise + sine rise for ~0.1s, then fall away; tiny sparkle tail.
      var P = q.P, g = q.g, K = q.kr * P, o = q.out || S.inp;
      noise(t, 0.05 * g, 0.09, 0.05, 'bandpass', 350 * P, 2600 * P, 2.2, 1, o);
      noise(t + 0.1, 0.045 * g, 0.004, 0.17, 'bandpass', 2600 * P, 260 * P, 2.2, 1, o);
      tone(t, 'sine', 150 * P, 0.07 * g, 0.07, 0.05, 520 * P, 0.11, o);
      tone(t + 0.1, 'sine', 520 * P, 0.06 * g, 0.004, 0.17, 110 * P, 0.17, o);
      tone(t, 'triangle', 300 * P, 0.014 * g, 0.05, 0.06, 1250 * P, 0.1, o, 3000);
      SEND = true;
      shard(t + 0.14, 2093 * K, 0.011 * g, 0.16);
      shard(t + 0.19, 3136 * K, 0.008 * g, 0.14);
      SEND = false;
    },
    vent: function (t, q) {
      // Lava vent eruption: low rumble under a rising whoosh, crackling embers on top.
      var P = q.P, g = q.g, o = q.out || rpan();
      tone(t, 'sine', 78 * P, 0.14 * g, 0.02, 0.62, 38 * P, 0.6);
      tone(t, 'square', 52 * P, 0.035 * g, 0.02, 0.4, 40 * P, 0.4, S.dirt, 500);
      noise(t, 0.11 * g, 0.01, 0.7, 'lowpass', 1800 * P, 200, 0.8, 0.5);
      noise(t, 0.07 * g, 0.08, 0.55, 'bandpass', 250 * P, 1400 * P, 1.1, 0.8, o);
      noise(t + 0.04, 0.05 * g, 0.02, 0.6, 'highpass', 1500, 0, 0.7, 1, o, S.cb);
      noise(t + 0.02, 0.04 * g, 0.005, 0.35, 'bandpass', 900, 500, 0.8, 0.8, S.dirt, S.cb);
    },
    ventWarn: function (t, q) {
      // Pre-eruption warning: lava bubbles popping over a rising hiss. Quiet; several vents can warn at once.
      var P = q.P, g = q.g, o = q.out || rpan();
      noise(t, 0.022 * g, 0.25, 0.3, 'bandpass', 1800 * P, 5200 * P, 0.9, 1, o);
      tone(t, 'sine', 95 * P, 0.04 * g, 0.12, 0.4, 70 * P, 0.5, o);
      for (var i = 0; i < 5; i++) {
        var f = (240 + R() * 200) * P;
        tone(t + 0.04 + i * 0.09 + R() * 0.03, 'sine', f, 0.03 * g, 0.002, 0.045, f * 1.9, 0.04, o);
      }
    },
    // pcClack (intent.js, flag intent): one soft clack as a table piece lands, a plastic toy set down on wood: a short damped
    // knock, a small click on top and a dry tap; q.sz 0..1 is the land (Night Shallows .. Void Garden: a little brighter or
    // duller), the game raises the pitch a step per piece. No random draws (the noise layer passes its own buffer offset).
    pcClack: function (t, q) {
      var P = q.P, g = q.g, o = q.out || bus(0), B = 0.9 + 0.25 * q.sz;
      tone(t, 'sine', 610 * P, 0.075 * g, 0.001, 0.05, 520 * P, 0.05, o);
      tone(t, 'triangle', 1480 * P * B, 0.03 * g, 0.0008, 0.022, 1250 * P * B, 0.02, o, 3200);
      noise(t, 0.035 * g, 0.0005, 0.014, 'bandpass', 2100 * P * B, 0, 1.6, 1, o, null, 0.31);
    },
    inhale: function (t, q) {
      // Boss mouth inhaling: airy suck rising over ~1.4s, a rising detuned drone underneath, ends in a gulp.
      var P = q.P, g = q.g;
      SEND = true;
      noise(t, 0.08 * g, 1.15, 0.3, 'bandpass', 200 * P, 2200 * P, 1.4, 0.8);
      SEND = false;
      noise(t, 0.07 * g, 1.0, 0.4, 'lowpass', 250 * P, 1100 * P, 0.9, 0.6);
      tone(t, 'sawtooth', 49 * P, 0.035 * g, 1.1, 0.35, 98 * P, 1.45, 0, 700);
      tone(t, 'sawtooth', 49.6 * P, 0.03 * g, 1.1, 0.35, 100 * P, 1.45, 0, 700);
      tone(t, 'sine', 36 * P, 0.09 * g, 0.8, 0.6, 62 * P, 1.4);
      fmv(t + 0.2, 220 * P, 330 * P, 5.3, 4 * P, 14 * P, 0.012 * g, 0.9, 0.4);
      tone(t + 1.38, 'sine', 120 * P, 0.07 * g, 0.004, 0.16, 55 * P, 0.14);
    },
    flood: function (t, q) {
      // 2.0q The Flood (flood.js): a low rumble that rises for ~1.7 s (detuned saw drone opening up, a sub sweep, surf noise
      // swelling under it), then a soft thud as the stream starts.
      var P = q.P, g = q.g;
      noise(t, 0.085 * g, 1.45, 0.45, 'lowpass', 150 * P, 950 * P, 0.9, 0.6);
      SEND = true;
      noise(t + 0.25, 0.045 * g, 1.25, 0.4, 'bandpass', 280 * P, 1500 * P, 1.2, 0.8);
      SEND = false;
      tone(t, 'sawtooth', 41 * P, 0.038 * g, 1.4, 0.45, 64 * P, 1.7, 0, 520);
      tone(t, 'sawtooth', 41.8 * P, 0.032 * g, 1.4, 0.45, 65 * P, 1.7, 0, 520);
      tone(t, 'sine', 31 * P, 0.11 * g, 1.2, 0.6, 56 * P, 1.7);
      tone(t + 1.62, 'sine', 92 * P, 0.09 * g, 0.004, 0.26, 41 * P, 0.24);
      noise(t + 1.62, 0.055 * g, 0.005, 0.3, 'lowpass', 900, 220, 0.8, 0.6);
    },
    // Comet Comes Apart (apart.js, flag apart): the run-ending break of the hero comet, a toy coming apart. No random draws
    // (every noise layer passes its own buffer offset; panning comes from q.out or the centre bus).
    // apThump: the body thump, a sine falling 120 -> 45 Hz over 0.3 s with a short low knock on top.
    apThump: function (t, q) {
      var P = q.P, g = q.g, o = q.out || bus(0);
      tone(t, 'sine', 120 * P, 0.2 * g, 0.004, 0.3, 45 * P, 0.3, o);
      tone(t, 'triangle', 230 * P, 0.035 * g, 0.002, 0.07, 120 * P, 0.07, o, 900);
      noise(t, 0.035 * g, 0.002, 0.05, 'lowpass', 650, 220, 0.8, 0.8, o, null, 0.13);
    },
    // apCrack: a plastic crack, band noise around 1.6 kHz for 45 ms over a tiny bright click.
    apCrack: function (t, q) {
      var P = q.P, g = q.g, o = q.out || bus(0);
      noise(t, 0.2 * g, 0.0015, 0.045, 'bandpass', 1600 * P, 1400 * P, 3, 1, o, null, 0.41);
      noise(t, 0.018 * g, 0.0005, 0.01, 'highpass', 3800, 0, 0.7, 1.2, o, null, 0.67);
      tone(t, 'square', 1250 * P, 0.012 * g, 0.0005, 0.02, 900 * P, 0.02, o, 2600);
    },
    // apTick: one dull falling tick as a piece lands on the table (pitch from the piece's size).
    apTick: function (t, q) {
      var P = q.P, g = q.g, o = q.out || bus(0);
      tone(t, 'triangle', 820 * P, 0.06 * g, 0.001, 0.05, 470 * P, 0.05, o, 1800);
      noise(t, 0.03 * g, 0.0008, 0.02, 'lowpass', 1400 * P, 600, 0.8, 1, o, null, 0.22);
    },
    // Hero weight (heft.js, flag heft): the layer under the hit sound on the hero comet's own contacts (hits, kills, banks,
    // bumpers, fort blocks, launch, landing). Short (<= 0.2 s), well under the hit, no random draws (fixed noise offsets, the
    // hit's pan bus or the centre), dry (no echo send). hfL keeps the caps: skipped when 30+ voices sound; its nodes never
    // hold a voice slot and it adds nothing to the business heat the other droppable sounds read.
    hfThud: function (t, q) {   // Titan: a low body thud, a sine falling 92 -> 44 Hz with a felt knock on top
      hfL(t, q, function (P, g, o) {
        tone(t, 'sine', 92 * P, 0.035 * g, 0.003, 0.15, 44 * P, 0.14, o);
        tone(t, 'triangle', 280 * P, 0.022 * g, 0.002, 0.05, 140 * P, 0.05, o, 1100);
        noise(t, 0.022 * g, 0.002, 0.04, 'lowpass', 1200 * P, 300, 0.8, 0.7, o, null, 0.31);
        tone(t, 'triangle', 620 * P, 0.05 * g, 0.001, 0.04, 320 * P, 0.04, o, 1600);   // the knock a phone speaker carries
      });
    },
    hfTick: function (t, q) {   // Volt: a dry electric tick, two clipped square ticks 17 ms apart over a hiss of static
      hfL(t, q, function (P, g, o) {
        tone(t, 'square', 2300 * P, 0.05 * g, 0.0005, 0.012, 1700 * P, 0.012, o, 5200);
        tone(t + 0.017, 'square', 3100 * P, 0.025 * g, 0.0005, 0.009, 2400 * P, 0.009, o, 6000);
        noise(t, 0.06 * g, 0.0004, 0.022, 'highpass', 4200, 6500, 0.9, 1.4, o, null, 0.57);
      });
    },
    hfHiss: function (t, q) {   // Ember: a hot crackle and hiss, three tiny pops in a fixed uneven rhythm over a falling hiss
      hfL(t, q, function (P, g, o) {
        noise(t, 0.035 * g, 0.004, 0.11, 'highpass', 3600 * P, 2200 * P, 0.8, 1.1, o, null, 0.19);
        noise(t, 0.03 * g, 0.0005, 0.008, 'bandpass', 2600 * P, 0, 2.5, 1, o, null, 0.44);
        noise(t + 0.023, 0.022 * g, 0.0005, 0.007, 'bandpass', 3400 * P, 0, 2.5, 1, o, null, 0.62);
        noise(t + 0.051, 0.016 * g, 0.0005, 0.006, 'bandpass', 2200 * P, 0, 2.5, 1, o, null, 0.83);
      });
    },
    hfBoing: function (t, q) {   // Rico: a rubber boing, a sine that bends up and settles with a slow wobble
      hfL(t, q, function (P, g, o) {
        fmv(t, 180 * P, 260 * P, 23, 40, 4, 0.04 * g, 0.004, 0.15, o);
        tone(t, 'triangle', 360 * P, 0.012 * g, 0.002, 0.06, 520 * P, 0.05, o, 1400);
      });
    },
    hfChime: function (t, q) {   // Sage: one soft glassy note (a sine and its twelfth, no bell partials, no run of notes)
      hfL(t, q, function (P, g, o) {
        var f = q.key * 2 * P;
        tone(t, 'sine', f, 0.022 * g, 0.003, 0.17, 0, 0, o);
        tone(t, 'sine', f * 3, 0.006 * g, 0.002, 0.07, 0, 0, o);
      });
    },
    hfClick: function (t, q) {   // Jinx: a slightly detuned toy click, two triangles 3% apart, very short
      hfL(t, q, function (P, g, o) {
        tone(t, 'triangle', 1250 * P, 0.03 * g, 0.0006, 0.028, 1050 * P, 0.028, o, 4000);
        tone(t, 'triangle', 1290 * P, 0.025 * g, 0.0006, 0.03, 1080 * P, 0.03, o, 4000);
        noise(t, 0.016 * g, 0.0004, 0.006, 'bandpass', 3000 * P, 0, 1.4, 1, o, null, 0.71);
      });
    },
    relic: function (t, q) {
      // Run-long relic: Lydian (#4) arpeggio of FM bells over a soft drone; mysterious rather than triumphant.
      var K = q.kr * q.P, g = q.g, fs = [523, 659, 740, 988, 1175, 1480], i;
      SEND = true;
      tone(t, 'sine', 131 * K, 0.06 * g, 0.04, 1.0);
      tone(t, 'triangle', 262 * K, 0.018 * g, 0.25, 0.75);
      tone(t, 'triangle', 370 * K, 0.014 * g, 0.3, 0.7);
      for (i = 0; i < 6; i++) {
        var ti = t + i * 0.08, b = bus(((i % 3) - 1) * 0.6);
        fm(ti, fs[i] * K, 3.5, 0.45, 0.018 * g, 0.002, i === 5 ? 0.7 : 0.35, b);
        bell(ti, fs[i] * K, 0.022 * g, i === 5 ? 0.6 : 0.25, b);
      }
      shard(t + 0.52, 2960 * K, 0.01 * g, 0.45, bus(-0.6));
      shard(t + 0.6, 3951 * K, 0.008 * g, 0.45, bus(0.6));
      noise(t, 0.012 * g, 0.4, 0.6, 'highpass', 6500, 0, 0.7, 1);
      SEND = false;
    },
    door: function (t, q) {
      // Path door: heavy stone thunk + short grind, then an energy shimmer as it opens.
      var P = q.P, g = q.g, K = q.kr * P;
      tone(t, 'sine', 92 * P, 0.18 * g, 0.003, 0.3, 40 * P, 0.26);
      tone(t, 'triangle', 190 * P, 0.04 * g, 0.002, 0.1, 70 * P, 0.09);
      noise(t, 0.1 * g, 0.002, 0.22, 'lowpass', 1400 * P, 180, 0.8, 0.6);
      noise(t, 0.045 * g, 0.002, 0.12, 'bandpass', 700 * P, 300, 0.9, 0.7, S.dirt);
      SEND = true;
      tone(t + 0.04, 'sawtooth', 220 * K, 0.016 * g, 0.06, 0.28, 440 * K, 0.3, 0, 1800);
      noise(t + 0.05, 0.016 * g, 0.08, 0.28, 'bandpass', 2500, 8000, 1.2, 1);
      shard(t + 0.09, 1568 * K, 0.014 * g, 0.28, bus(-0.5));
      shard(t + 0.13, 2349 * K, 0.011 * g, 0.26, bus(0.5));
      SEND = false;
    },
    drain: function (t, q) {
      // Leech steals charge: a short warbling slurp sliding down, ending on a dull low blip.
      var P = q.P, g = q.g, o = q.out || rpan();
      fmv(t, 880 * P, 170 * P, 38 * P, 260 * P, 30 * P, 0.03 * g, 0.006, 0.17, o);
      tone(t, 'sawtooth', 1100 * P, 0.016 * g, 0.004, 0.16, 180 * P, 0.15, o, 2400);
      noise(t, 0.035 * g, 0.006, 0.15, 'bandpass', 2600 * P, 350 * P, 3, 1, o);
      noise(t, 0.018 * g, 0.0008, 0.04, 'highpass', 3000, 0, 0.8, 1, o, S.cb);
      tone(t + 0.13, 'square', 150 * P, 0.03 * g, 0.002, 0.07, 95 * P, 0.06, o, 700);
    },
    shieldBreak: function (t, q) {
      // Enemy shield shatters: sharp glassy crack, inharmonic ring, a scatter of falling glass shards.
      var P = q.P, g = q.g, o = q.out || rpan(), i;
      noise(t, 0.07 * g, 0.0005, 0.045, 'highpass', 2800, 0, 0.8, 1.3, o);
      noise(t, 0.05 * g, 0.001, 0.12, 'bandpass', 4200 * P, 1600 * P, 1.4, 1, o, S.cb);
      fm(t, 1650 * P, 2.76, 1.8, 0.035 * g, 0.001, 0.26, o);
      tone(t, 'triangle', 2700 * P, 0.016 * g, 0.001, 0.22, 1100 * P, 0.22, o);
      tone(t, 'sine', 190 * P, 0.06 * g, 0.002, 0.08, 85 * P, 0.07, o);
      for (i = 0; i < 5; i++) shard(t + 0.02 + R() * 0.2, (2600 + R() * 3600) * P, 0.011 * g, 0.06 + R() * 0.08);
    },
    blink: function (t, q) {
      // Enemy teleport "fwip": airy noise flick and a sine that jumps up an octave + fifth mid-way.
      var P = q.P, g = q.g, o = q.out || rpan();
      noise(t, 0.035 * g, 0.006, 0.07, 'bandpass', 900 * P, 5200 * P, 1.6, 1.1, o);
      tone(t, 'sine', 520 * P, 0.02 * g, 0.002, 0.03, 700 * P, 0.03, o);
      tone(t + 0.032, 'sine', 1560 * P, 0.018 * g, 0.002, 0.05, 1900 * P, 0.05, o);
    },
    fade: function (t, q) {
      // Ghost fades out/in: soft breathy band of air with two faint beating sines. Very quiet.
      var P = q.P, g = q.g, o = q.out || rpan(), f = (1250 + R() * 150) * P;
      noise(t, 0.014 * g, 0.07, 0.2, 'bandpass', 1500 * P, 3600 * P, 1.8, 0.9, o);
      tone(t, 'sine', f, 0.006 * g, 0.06, 0.2, f * 1.06, 0.26, o);
      tone(t, 'sine', f * 1.5 + 7, 0.004 * g, 0.07, 0.18, 0, 0, o);
    },
    // Trials (trials.js): one soft pad note per objective step, climbing the land's minor pentatonic (opts.combo = step 0, 1, 2 ..),
    // folded into 350-1400 Hz; a triangle with a soft attack under a low-pass, a quiet octave above and below. No noise, no R().
    trStep: function (t, q) {
      var g = q.g, o = q.out || S.inp, n = q.cb, f = q.key * semi(PENT[n % 5] + 12 * Math.floor(n / 5));
      while (f > 1400) f /= 2;
      while (f < 350) f *= 2;
      tone(t, 'triangle', f, 0.05 * g, 0.022, 0.42, 0, 0, o, 2600);
      tone(t, 'sine', f * 2, 0.01 * g, 0.03, 0.26, 0, 0, o);
      tone(t, 'sine', f / 2, 0.022 * g, 0.035, 0.36, 0, 0, o);
    },
    // Trial met: the land's major chord (the C-major jingle notes moved into the key by q.kr) resolving on a soft pad, 0.1 s late
    trMet: function (t, q) {
      var g = q.g, o = q.out || S.inp, k = q.kr, N = [329.63, 392, 523.25, 659.26], i;
      for (i = 0; i < 4; i++) tone(t + 0.1 + i * 0.012, 'triangle', N[i] * k, 0.032 * g, 0.06, 0.85, 0, 0, o, 2200);
      tone(t + 0.1, 'sine', 261.63 * k / 2, 0.03 * g, 0.08, 0.8, 0, 0, o);
    },
    // Trial missed: two held notes (root and fifth) that bend down 2 semitones over 0.4 s and fade
    trMiss: function (t, q) {
      var g = q.g, o = q.out || S.inp, f = q.key, d = semi(-2);
      while (f < 350) f *= 2;
      tone(t, 'triangle', f, 0.04 * g, 0.03, 0.55, f * d, 0.4, o, 1800);
      tone(t, 'triangle', f * 1.5, 0.026 * g, 0.03, 0.5, f * 1.5 * d, 0.4, o, 1800);
    },
    // Trial POCKETS (trpock.js): the plunk of a toy dropping into a corner hole: a short low knock, a hollow sine that falls
    // into the hole, a faint wooden tock on top. q.P folds the size (small enemies higher). No R().
    pkPlunk: function (t, q) {
      var P = q.P, g = q.g, o = q.out || rpan();
      noise(t, 0.03 * g, 0.001, 0.035, 'lowpass', 1100 * P, 500 * P, 0.9, 1, o);
      tone(t, 'sine', 330 * P, 0.075 * g, 0.002, 0.17, 105 * P, 0.13, o);
      tone(t + 0.008, 'triangle', 760 * P, 0.016 * g, 0.001, 0.05, 420 * P, 0.04, o, 2400);
      tone(t + 0.06, 'sine', 140 * P, 0.03 * g, 0.01, 0.14, 70 * P, 0.12, o);
    }
  };

  var Q = { P: 1, g: 1, sz: 0.5, cb: 0, out: null, kr: 1, key: 440 };

  function play(e, name, o, now) {
    var c = CFG[name], last = e.last[name];
    if (last != null && now - last < c[0]) return;
    var st = e.ac.state, running = e.offline || st === 'running';
    // While a realtime context is not running its clock is frozen: allow only a few voices so nothing
    // piles up into a burst on resume.
    var nLo = prune(e.live, now), nAll = nLo + prune(e.liveHi, now);
    if (!running ? nAll >= 6 : c[1] ? nAll >= HARD : (nLo >= SOFT || nAll >= HARD)) return;
    e.last[name] = now;
    // Recent-rate heat (time constant 0.3s): rapid repeats of the same sound get softer.
    var hk = last != null ? (e.heat[name] || 0) * Math.exp(-(now - e.heatT[name]) / 0.3) : 0;
    hk += 1; e.heat[name] = hk; e.heatT[name] = now;
    e.busy = e.busy * Math.exp(-Math.max(0, now - e.busyT) / 0.3) + 1; e.busyT = now;
    o = o && typeof o === 'object' ? o : EMPTY;
    var g = num(o.vol, 1, 0, 2) * c[4] / (1 + c[2] * (hk - 1));
    if (!c[1]) g /= 1 + 0.012 * Math.max(0, e.busy - 8);   // global business only softens droppable sounds
    if (g < 0.001) return;
    S = e; SEND = false; e.cur = c[1] ? e.liveHi : e.live;
    var b = e.M.biome;
    Q.P = num(o.pitch, 1, 0.25, 4);
    Q.sz = num(o.size, 0.5, 0, 1);
    Q.cb = Math.floor(num(o.combo, 0, 0, 1e6));
    Q.g = g;
    Q.out = typeof o.pan === 'number' && isFinite(o.pan) ? bus(clamp(o.pan, -1, 1)) : null;
    Q.kr = semi(BIOMES[b].maj + e.M.ks);   // bmus OVERDRIVE: reward and key sounds follow the music a semitone up
    Q.key = e.M.ks ? keyHz(b) * semi(e.M.ks) : keyHz(b);
    Q.mt = typeof o.mat === 'string' && HAS.call(MATS, o.mat) ? MATS[o.mat] : 0;
    Q.mp = num(o.mp, 1, 0.25, 4);
    Q.mv = Q.mt ? (typeof o.mv === 'number' ? num(o.mv, 0, 0, 3) | 0 : mvPick(Q.mt, name)) : 0;
    if (e.offline) { if (e.played) e.played[name] = (e.played[name] || 0) + 1; if (e.mvLog && Q.mt) e.mvLog.push(name + ':' + Q.mt + ':' + Q.mv); }
    var imp = BODY && HAS.call(IMPACT, name) && nAll < BODY_BUSY ? IMPACT[name] : null;
    if (imp) Q.g = g * imp[3];   // the voice's own layers trimmed so the body adds weight, not loudness
    try {
      SND[name](now, Q);
      if (imp) { SEND = false; Q.g = g; body(e, imp, now, Q); }
    } finally { SEND = false; }
  }

  /* ============================== music data ============================== */
  function ch(b, t) { return { b: b, t: t }; }
  // Chords: b = bass root, t = five ascending chord tones; all in semitones from the biome tonic (root).
  // calm = menu + shop, drive = battle, boss = boss. maj = offset of the C-major reward jingles into this key.
  var BIOMES = [
    { // 0 Violet nebula: A minor / C major, bright classic synthwave
      root: 69, maj: 0,
      calm: [ch(-4, [-4, 0, 3, 7, 10]), ch(-2, [-2, 2, 5, 7, 12]), ch(-5, [-5, -2, 2, 5, 7]), ch(0, [0, 3, 7, 10, 14])],   // Fmaj9 G6/9 Em7 Am9
      drive: [ch(0, [0, 3, 7, 12, 15]), ch(-4, [-4, 0, 3, 8, 12]), ch(3, [-2, 3, 7, 10, 15]), ch(-2, [-2, 2, 5, 10, 14])], // Am F C G
      boss: [ch(0, [0, 3, 7, 12, 15]), ch(-4, [-4, 0, 3, 8, 12]), ch(5, [-7, -4, 0, 5, 8]), ch(-5, [-5, -1, 2, 7, 11])],   // Am F Dm E
      arpW: 'square', leadW: ['sawtooth', 'sawtooth'], leadDet: 8, padW: 'sawtooth', padDet: 10, bassW: 'sawtooth',
      bright: 1.0, spark: 0.06, sparkOct: 24, verb: 0.55, fb: 0.55, dirt: 0, vib: 12, sour: 0, bell: 0, lvl: 1.15
    },
    { // 1 Ice blue: B minor / dorian, airy, glassy, more echo
      root: 71, maj: 2,
      calm: [ch(0, [0, 3, 7, 10, 14]), ch(-4, [-4, 0, 3, 7, 10]), ch(3, [-2, 3, 7, 10, 14]), ch(-2, [-2, 2, 5, 7, 10])],   // Bm9 Gmaj9 Dmaj7 A6
      drive: [ch(0, [0, 3, 7, 12, 15]), ch(3, [-2, 3, 7, 10, 15]), ch(-2, [-2, 2, 5, 10, 14]), ch(5, [-3, 0, 5, 9, 12])],  // Bm D A E
      boss: [ch(0, [0, 3, 7, 12, 15]), ch(-2, [-2, 2, 5, 10, 14]), ch(-4, [-4, 0, 3, 8, 12]), ch(-5, [-5, -1, 2, 7, 11])], // Bm A G F#
      arpW: 'triangle', leadW: ['square', 'triangle'], leadDet: 5, padW: 'triangle', padDet: 7, bassW: 'square',
      bright: 1.25, spark: 0.16, sparkOct: 24, verb: 0.75, fb: 0.7, dirt: 0, vib: 9, sour: 0, bell: 1, lvl: 1.12
    },
    { // 2 Ember: D minor, low, warm, driven bass
      root: 62, maj: -2,
      calm: [ch(0, [0, 3, 7, 10, 14]), ch(-4, [-4, 0, 3, 7, 10]), ch(-7, [-7, -4, 0, 3, 7]), ch(-5, [-5, 0, 2, 5, 7])],   // Dm9 Bbmaj9 Gm9 A7sus4
      drive: [ch(0, [0, 3, 7, 12, 15]), ch(-2, [-2, 2, 5, 10, 14]), ch(-4, [-4, 0, 3, 8, 12]), ch(-2, [-2, 3, 5, 10, 15])], // Dm C Bb Csus4
      boss: [ch(0, [0, 3, 7, 12, 15]), ch(1, [-4, 1, 5, 8, 13]), ch(-4, [-4, 0, 3, 8, 12]), ch(-5, [-5, -1, 2, 7, 11])],   // Dm Eb Bb A
      arpW: 'sawtooth', leadW: ['sawtooth', 'square'], leadDet: 12, padW: 'sawtooth', padDet: 14, bassW: 'sawtooth',
      bright: 0.75, spark: 0.03, sparkOct: 24, verb: 0.45, fb: 0.47, dirt: 1, vib: 14, sour: 0, bell: 0, lvl: 0.95
    },
    { // 3 Void: E phrygian, chromatic mediants, sour detune, theremin lead
      root: 64, maj: 0,
      calm: [ch(0, [0, 3, 7, 10, 14]), ch(1, [1, 5, 8, 12, 19]), ch(0, [-5, 0, 3, 7, 14]), ch(-4, [-4, -1, 3, 8, 10])],    // Em9 Fmaj7#11 Em(add9) Cm(add9)
      drive: [ch(0, [0, 3, 7, 12, 15]), ch(-4, [-4, -1, 3, 8, 11]), ch(0, [-5, 0, 3, 7, 12]), ch(1, [-4, 1, 5, 8, 13])],   // Em Cm Em F
      boss: [ch(0, [0, 3, 7, 12, 15]), ch(-6, [-2, 1, 6, 10, 13]), ch(0, [0, 3, 7, 12, 15]), ch(1, [-4, 1, 5, 8, 13])],    // Em Bb Em F
      arpW: 'triangle', leadW: ['sine', 'triangle'], leadDet: 18, padW: 'sawtooth', padDet: 22, bassW: 'square',
      bright: 0.7, spark: 0.05, sparkOct: 12, verb: 0.85, fb: 0.75, dirt: 0.4, vib: 35, sour: 14, bell: 0, lvl: 0.95
    },
    { // 4 Bumper Works (lands, cycle 84): land 0's theme (same key, chords and voices), brighter, +4 bpm in every mode (MODES)
      root: 69, maj: 0,
      calm: [ch(-4, [-4, 0, 3, 7, 10]), ch(-2, [-2, 2, 5, 7, 12]), ch(-5, [-5, -2, 2, 5, 7]), ch(0, [0, 3, 7, 10, 14])],   // Fmaj9 G6/9 Em7 Am9
      drive: [ch(0, [0, 3, 7, 12, 15]), ch(-4, [-4, 0, 3, 8, 12]), ch(3, [-2, 3, 7, 10, 15]), ch(-2, [-2, 2, 5, 10, 14])], // Am F C G
      boss: [ch(0, [0, 3, 7, 12, 15]), ch(-4, [-4, 0, 3, 8, 12]), ch(5, [-7, -4, 0, 5, 8]), ch(-5, [-5, -1, 2, 7, 11])],   // Am F Dm E
      arpW: 'square', leadW: ['square', 'sawtooth'], leadDet: 6, padW: 'sawtooth', padDet: 10, bassW: 'sawtooth',
      bright: 1.2, spark: 0.1, sparkOct: 24, verb: 0.5, fb: 0.5, dirt: 0, vib: 10, sour: 0, bell: 0, lvl: 1.12
    }
  ];
  var MODES = {
    menu: { bpm: [90, 88, 92, 86, 94], prog: 'calm', arpOct: 0, leadOct: 0, pats: [0, 1, 0, 5] },
    battle: { bpm: [124, 122, 128, 120, 128], prog: 'drive', arpOct: -12, leadOct: 0, pats: [6, 6, 7, 3] },
    boss: { bpm: [140, 138, 144, 136, 144], prog: 'boss', arpOct: -12, leadOct: -12, pats: [6, 7, 6, 2] },
    shop: { bpm: [80, 78, 82, 76, 84], prog: 'calm', arpOct: 0, leadOct: 0, pats: [0, 5, 1, 5] }
  };
  /* Hero lead (2.0, flag hlead; music.setHero): the land keeps its key, chords, arp, pad and bass, the LEAD is the hero's.
     Nova has no row (the land's own lead, exactly as before). w: the two lead oscillators; det: their detune (+-cents);
     oct: frequency x (Titan an octave down, Volt up); atk: attack s; vib: vibrato cents on long notes (0 none), vr its Hz;
     gl: a glide into every note from the last one (Rico, s, from at most 5 semitones away); dr: through the shared drive
     shaper (Ember); ech: the extra echo send (Sage); lv: level trim on top of the waveform-power match (each hero within
     +-1.5 dB of Nova's lead in every land: hleadchk); dv: the Super double's trim (Ember's shaper squeezes it). The Super doubles the lead an octave up at -6 dB (music.setSuper). */
  var HLEAD = {
    titan: { w: ['sawtooth', 'sawtooth'], det: 9, oct: 0.5, atk: 0.04, vib: 0, vr: 0, lv: 1 },
    volt: { w: ['square', 'square'], det: 3, oct: 2, atk: 0.008, vib: 10, vr: 7, lv: 1 },
    ember: { w: ['square', 'sawtooth'], det: 14, oct: 1, atk: 0.01, vib: 10, vr: 5.4, dr: 1, lv: 1.135, dv: 1.3 },
    rico: { w: ['triangle', 'square'], det: 6, oct: 1, atk: 0.012, vib: 12, vr: 5.4, gl: 0.04, lv: 1 },
    sage: { w: ['sine', 'triangle'], det: 5, oct: 1, atk: 0.02, vib: 16, vr: 4.2, ech: 1, lv: 0.966 },
    jinx: { w: ['triangle', 'triangle'], det: 22, oct: 1, atk: 0.012, vib: 14, vr: 3.2, lv: 1 }
  };
  // the power each waveform keeps through the lead's lowpass at amplitude 1 (sine, triangle: all of it; saw and square lose
  // their upper harmonics: measured, so a hero's lead matches Nova's in every land)
  var HL_PW = { sine: 0.5, triangle: 1 / 3, sawtooth: 0.23, square: 0.75 };
  function hlPw(w) { return (HL_PW[w[0]] || 0.4) + (HL_PW[w[1]] || 0.4); }
  // 16-step arpeggio shapes. Index i -> tones[i % 5] + 12 * floor(i / 5).
  var PATS = [
    [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 2, 3, 1],
    [4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 0, 1, 2, 3, 4],
    [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 4, 2, 3, 2, 1, 2],
    [0, 4, 2, 4, 1, 4, 2, 3, 0, 3, 2, 4, 1, 3, 2, 4],
    [4, 2, 3, 1, 2, 0, 1, 3, 4, 3, 1, 2, 0, 2, 3, 4],
    [0, 2, 4, 5, 7, 5, 4, 2, 1, 3, 5, 6, 8, 6, 5, 3],
    [0, 2, 3, 2, 0, 2, 3, 2, 0, 2, 3, 2, 0, 2, 4, 2],
    [0, 3, 1, 3, 2, 3, 1, 3, 0, 3, 1, 3, 2, 4, 1, 3]
  ];
  // Lead motifs: [phrase A, phrase B], 4 bars each, events [step, length in 16ths, chord-tone degree].
  // Degree d -> tones[d % 5] + 12 * floor(d / 5), so the same contour follows every chord and every biome.
  var MOT_SRC = {
    battle: [
      [[[0, 3, 4], [3, 3, 3], [6, 2, 2], [8, 4, 3], [12, 2, 2], [14, 2, 1]],
       [[0, 3, 2], [3, 3, 3], [6, 2, 4], [8, 6, 4], [14, 2, 3]],
       [[0, 3, 4], [3, 3, 3], [6, 2, 2], [8, 4, 3], [12, 2, 4], [14, 2, 5]],
       [[0, 6, 4], [6, 2, 3], [8, 8, 2]]],
      [[[0, 2, 2], [2, 2, 3], [4, 4, 4], [8, 2, 3], [10, 2, 2], [12, 4, 1]],
       [[0, 6, 2], [6, 2, 1], [8, 8, 0]],
       [[0, 2, 2], [2, 2, 3], [4, 4, 4], [8, 2, 5], [10, 2, 4], [12, 4, 3]],
       [[0, 8, 2], [8, 4, 1], [12, 4, 0]]]
    ],
    menu: [
      [[[0, 6, 2], [6, 2, 3], [8, 8, 4]],
       [[0, 4, 3], [4, 4, 2], [8, 8, 1]],
       [[0, 6, 2], [6, 2, 3], [8, 4, 4], [12, 4, 3]],
       [[0, 12, 2], [12, 4, 1]]],
      [[[0, 3, 4], [3, 3, 3], [6, 10, 2]],
       [[0, 3, 4], [3, 3, 3], [6, 6, 2], [12, 4, 1]],
       [[0, 4, 1], [4, 4, 2], [8, 4, 3], [12, 4, 4]],
       [[0, 16, 3]]]
    ],
    boss: [
      [[[0, 2, 3], [2, 2, 3], [4, 2, 4], [6, 2, 3], [8, 4, 2], [12, 2, 3], [14, 2, 1]],
       [[0, 2, 3], [2, 2, 3], [4, 2, 4], [6, 2, 3], [8, 8, 4]],
       [[0, 2, 3], [2, 2, 3], [4, 2, 4], [6, 2, 3], [8, 4, 2], [12, 2, 3], [14, 2, 1]],
       [[0, 4, 4], [4, 4, 3], [8, 4, 2], [12, 4, 1]]],
      [[[0, 6, 4], [6, 2, 3], [8, 6, 2], [14, 2, 1]],
       [[0, 6, 3], [6, 2, 2], [8, 8, 1]],
       [[0, 6, 4], [6, 2, 3], [8, 4, 2], [12, 4, 4]],
       [[0, 4, 4], [4, 4, 3], [8, 8, 1]]]
    ]
  };
  var MOTS = {};
  (function () {
    for (var m in MOT_SRC) {
      if (!HAS.call(MOT_SRC, m)) continue;
      var src = MOT_SRC[m], out = [];
      for (var p = 0; p < src.length; p++) {
        var ph = [];
        for (var b = 0; b < src[p].length; b++) {
          var arr = [], ev = src[p][b], k, j;
          for (k = 0; k < 16; k++) arr.push(0);
          for (j = 0; j < ev.length; j++) arr[ev[j][0]] = [ev[j][1], ev[j][2]];
          ph.push(arr);
        }
        out.push(ph);
      }
      MOTS[m] = out;
    }
  })();

  // Boss phases change the music (2.0, flag bmus): each boss's one-bar signature figure, [step, length in 16ths, chord-tone
  // degree] on the boss chord row (degree d -> tones[d % 5] + 12 * floor(d / 5)), in the lead synth with the waveform of the
  // boss's tell voice (lv evens out the waveforms' loudness; vib in cents for Eclipse's wobble).
  var FIG_SRC = {
    queen: { w: 'square', lv: 0.5, vib: 0, n: [[0, 2, 0], [2, 2, 1], [4, 2, 2], [6, 2, 3], [8, 2, 4], [10, 6, 5]] },   // The Carrier: pulses that climb, like its launcher loading
    prism: { w: 'triangle', lv: 0.33, vib: 0, n: [[0, 3, 5], [3, 3, 4], [6, 2, 2], [8, 4, 3], [12, 4, 4]] },          // Prism Warden: glassy, bells that step down and back
    eclipse: { w: 'sine', lv: 0.4, vib: 28, n: [[0, 4, 4], [4, 4, 2], [8, 2, 0], [10, 6, 3]] },                     // Eclipse: a wobbling tone sinks, then swirls up
    maw: { w: 'sawtooth', lv: 0.85, vib: 0, n: [[0, 4, 3], [4, 4, 2], [8, 4, 1], [12, 4, 0]] }                      // The Vortex: a pull down to the root
  };
  var FIGS = {};
  (function () {
    for (var id in FIG_SRC) {
      if (!HAS.call(FIG_SRC, id)) continue;
      var f = FIG_SRC[id], a = [], j;
      for (j = 0; j < 16; j++) a.push(0);
      for (j = 0; j < f.n.length; j++) a[f.n[j][0]] = [f.n[j][1], f.n[j][2]];
      FIGS[id] = { id: id, w: f.w, lv: f.lv, vib: f.vib, a: a };
    }
  })();

  function keyHz(b) {
    var f = 440 * semi((BIOMES[b].root % 12) - 9);
    while (f < 330) f *= 2;
    while (f >= 660) f /= 2;
    return f;
  }
  function bpmOf(mode, b) { return MODES[mode].bpm[b]; }
  function drives(md) { return md === 'battle' || md === 'boss'; }
  function bpmNow(M) { return bpmOf(M.mode, M.biome) * (drives(M.mode) ? 1 + DRIVE_STEP * M.drive : 1); }
  // Pressure you can hear, part 2 (1.2.44): how much the gear pushes the battle layers, 0 at gear 4 or below, 1 from gear 16
  function gearX(md, d) { return drives(md) ? clamp((d - 4) / 12, 0, 1) : 0; }
  function ghostHat(I, gx) { return I > 0.5 || gx > 0.3 ? 0.035 * Math.max(ss(0.5, 0.8, I), 1.25 * ss(0.3, 0.8, gx)) : 0; }   // offbeat 16th hat level
  function fillBars(gx) { return gx >= 1 ? 3 : 7; }   // snare fill on the last bar of every 8 (every 4 from gear 16)
  function layerI(md, I, d) { return md === 'battle' ? Math.min(1, I + 0.3 * gearX(md, d)) : I; }
  function layers(md, I) {
    if (md === 'battle') return { drums: ss(0.2, 0.3, I), bass: ss(0.4, 0.5, I), lead: ss(0.65, 0.75, I) };
    if (md === 'boss') return { drums: 1, bass: 1, lead: ss(0.35, 0.5, I) };
    if (md === 'menu') return { drums: 1, bass: 1, lead: 1 };
    return { drums: 0, bass: 1, lead: 0 };
  }

  /* ============================== music graph ============================== */
  function buildMusic(e) {
    var ac = e.ac, sr = e.sr;
    var M = e.M = { on: false, fading: false, stopAt: 0, mode: want.mode, pMode: null, biome: want.biome, pBiome: -1,
      I: want.I, tI: want.I, bpm: 90, nextT: -1, step: 0, bar: 0, barIdx: 0, intro: 0, wall: Date.now(),
      chord: null, tones: null, next: null, pat: PATS[0], lv: layers(want.mode, want.I), crash: false, roll: false,
      grp: null, lastF: 0, lastEnd: -1, pf: {}, drive: want.drive, pDrive: -1, lastBD: want.drive,
      sec: 0, pSec: -1, ks: 0, sBar: 0, fig: FIGS.queen, pFig: null, catchK: false, br: false, pBr: -1, brB: null,
      hero: want.hero, sup: want.sup, hpv: 0, lDr: null, lEch: null };   // hlead: the hero, the Super double, the sheet preview's bars
    var vol = e.musVol = gn(ac, volCurve(want.musV));
    vol.connect(e.master);
    var sg = M.slowG = gn(ac, want.slow ? SLOW_DIP : 1);
    sg.connect(vol);
    var lp = M.slowLP = flt(ac, 'lowpass', want.slow ? SLOW_HZ : e.topF, 0.707);
    lp.connect(sg);
    var bio = M.bio = gn(ac, BIOMES[M.biome].lvl);
    var llp = M.lowLP = flt(ac, 'lowpass', want.low ? LOW_HZ : e.topF, 0.707);   // Last Heart muffle
    M.low = want.low;
    bio.connect(llp); llp.connect(lp);
    var out = M.out = gn(ac, 0);
    out.connect(bio);

    // Reverb (send/return).
    var vIn = M.vIn = gn(ac, 1), cv = ac.createConvolver(), vRet = M.vRet = gn(ac, 0.55);
    cv.buffer = irBuf(ac, sr, 2.2, 0.75);
    vIn.connect(cv); cv.connect(vRet); vRet.connect(out);

    // Ping-pong echo: dIn -> A -> lowpass -> (L); lowpass -> B -> (R); B -> fb -> A.
    var dIn = M.dIn = gn(ac, 1), dA = M.dA = dly(ac, 0.36), dB = M.dB = dly(ac, 0.36), dLP = flt(ac, 'lowpass', 2800, 0.5);
    var toB = gn(ac, 0.6), fb = M.fb = gn(ac, 0.55), wet = gn(ac, 0.5);
    dIn.connect(dA); dA.connect(dLP); dLP.connect(toB); toB.connect(dB); dB.connect(fb); fb.connect(dA);
    var merger = null;
    try { merger = ac.createChannelMerger(2); } catch (er) { merger = null; }
    if (merger) { dLP.connect(merger, 0, 0); dB.connect(merger, 0, 1); merger.connect(wet); }
    else { dLP.connect(wet); dB.connect(wet); }
    wet.connect(out); M.dWet = wet;
    send(ac, wet, vIn, 0.25);

    // Pad (sidechain-ducked by the kick), arp, lead, sparkles, bass (optional drive), drums.
    M.duck = gn(ac, 1); M.duck.connect(out);
    M.padBus = gn(ac, 1.25); M.padLP = flt(ac, 'lowpass', 1200, 0.6);
    M.padBus.connect(M.padLP); M.padLP.connect(M.duck); send(ac, M.padLP, vIn, 0.45);
    M.arpBus = gn(ac, 1.6); M.arpLP = flt(ac, 'lowpass', 1500, 0.9);
    M.arpBus.connect(M.arpLP); M.arpLP.connect(out); send(ac, M.arpLP, dIn, 0.32); send(ac, M.arpLP, vIn, 0.15);
    M.leadBus = gn(ac, 1.8); M.leadLP = flt(ac, 'lowpass', 3600, 0.7);
    M.leadBus.connect(M.leadLP); M.leadLP.connect(out); send(ac, M.leadLP, dIn, 0.28); send(ac, M.leadLP, vIn, 0.25);
    M.sparkBus = gn(ac, 1);
    M.sparkBus.connect(out); send(ac, M.sparkBus, dIn, 0.45); send(ac, M.sparkBus, vIn, 0.35);
    M.bassIn = gn(ac, 1); M.bassDry = gn(ac, 1); M.bassWet = gn(ac, 0);
    var bsh = ac.createWaveShaper(); bsh.curve = driveCurve(4); bsh.oversample = 'none';
    M.bassIn.connect(M.bassDry); M.bassIn.connect(bsh); bsh.connect(M.bassWet);
    M.bassDry.connect(out); M.bassWet.connect(out);
    M.drum = gn(ac, 0.7); M.drum.connect(out);
    M.drumV = gn(ac, 1); M.drumV.connect(M.drum); send(ac, M.drumV, vIn, 0.3);
    M.hatHP = flt(ac, 'highpass', 7500, 0.8); M.hatHP.connect(M.drum);
    M.snBP = flt(ac, 'bandpass', 1900, 0.7); M.snBP.connect(M.drumV);
    M.snHP = flt(ac, 'highpass', 5200, 0.7); M.snHP.connect(M.drumV);
    M.crHP = flt(ac, 'highpass', 4200, 0.6); M.crHP.connect(M.drumV);
    M.shBP = flt(ac, 'bandpass', 6800, 1.3); M.shBP.connect(M.drum);
  }

  /* ============================== music voices ============================== */
  function mPluck(dest, type, f, t, v, a, d, det, f2) {
    if (!(f > 20 && f < S.maxF && v > 0.0001)) return;
    var ac = S.ac, o = ac.createOscillator(), g = ac.createGain(), p = g.gain, end = t + a + d + 0.02;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d * 0.5);
    if (det) o.detune.setValueAtTime(det, t);
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(end);
    o.onended = function () { o.onended = null; cut(o); cut(g); };
  }
  // Noise grain into one of the shared drum filters.
  function nz(t, dest, v, a, d, rate) {
    var ac = S.ac, s = ac.createBufferSource(), g = ac.createGain(), p = g.gain, end = t + a + d + 0.02;
    s.buffer = S.nb; s.loop = true; s.playbackRate.value = rate || 1;
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(g); g.connect(dest);
    s.start(t, R() * 0.9); s.stop(end);
    s.onended = function () { s.onended = null; cut(s); cut(g); };
  }
  function duck(t, depth) {
    var p = S.M.duck.gain;
    p.setTargetAtTime(1 - depth, t, 0.006);
    p.setTargetAtTime(1, t + 0.035, 0.09);
  }
  function kick(t, v, dk) {
    var M = S.M, ac = S.ac, o = ac.createOscillator(), g = ac.createGain(), p = g.gain;
    o.type = 'sine';
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + 0.002); p.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(g); g.connect(M.drum);
    o.start(t); o.stop(t + 0.44);
    o.onended = function () { o.onended = null; cut(o); cut(g); };
    mPluck(M.drum, 'triangle', 440, t, v * 0.2, 0.001, 0.035, 0, 110);   // knock: audible on phone speakers
    if (dk) duck(t, dk);
  }
  function gearM(t, up) {   // Pressure you can hear: a gear shift, on the music's own drum bus
    var M = S.M;
    if (up) {
      mPluck(M.drum, 'triangle', 220, t, 0.16, 0.004, 0.12, 0, 440);
      mPluck(M.drum, 'sine', 330, t + 0.07, 0.12, 0.004, 0.14, 0, 660);
    } else {
      mPluck(M.drum, 'sawtooth', 260, t, 0.15, 0.006, 0.42, 0, 70);
      mPluck(M.drum, 'sine', 120, t, 0.45, 0.004, 0.38, 0, 42);
    }
  }
  function applyDrive(t) {   // on a beat: take the pending gear, retime, and mark a drop in battle
    var M = S.M, old = M.drive;
    M.drive = M.pDrive; M.pDrive = -1;
    M.bpm = bpmNow(M); setDelay(t);
    if (drives(M.mode) && M.on) { if (M.drive < old) gearM(t, false); M.lastBD = M.drive; }
  }
  function musicDrive(e, v) {
    var M = e.M;
    if (!M.on && !M.fading) { M.drive = M.lastBD = v; M.pDrive = -1; M.bpm = bpmNow(M); return; }
    M.pDrive = v === M.drive ? -1 : v;
  }
  function heartM(t, v) {   // Last Heart lub-dub, on the music's own drum bus
    var M = S.M;
    mPluck(M.drum, 'sine', 72, t, v, 0.004, 0.16, 0, 48);
    mPluck(M.drum, 'triangle', 150, t, v * 0.2, 0.003, 0.07, 0, 100);
    mPluck(M.drum, 'sine', 64, t + 0.17, v * 0.7, 0.004, 0.14, 0, 44);
    mPluck(M.drum, 'triangle', 134, t + 0.17, v * 0.13, 0.003, 0.06, 0, 92);
  }
  function snare(t, v) {
    var M = S.M;
    nz(t, M.snBP, v, 0.001, 0.17);
    nz(t, M.snHP, v * 0.5, 0.001, 0.09, 1.2);
    mPluck(M.drum, 'triangle', 220, t, v * 0.35, 0.001, 0.07, 0, 165);
  }
  function hat(t, v, open) { nz(t, S.M.hatHP, v, 0.001, open ? 0.2 : 0.035); }
  function crash(t, v) { nz(t, S.M.crHP, v, 0.002, 1.4, 0.8); }
  function shaker(t, v) { nz(t, S.M.shBP, v, 0.012, 0.045); }
  function tom(t, f, v) { mPluck(S.M.drum, 'sine', f, t, v, 0.002, 0.22, 0, f * 0.6); nz(t, S.M.snBP, v * 0.15, 0.001, 0.05); }

  function padV(grp, type, f, t, v, atk, len, rel, det) {
    var ac = S.ac, o = ac.createOscillator(), g = ac.createGain(), p = g.gain, end = t + len + rel;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (det) o.detune.setValueAtTime(det, t);
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + atk);
    p.linearRampToValueAtTime(v * 0.8, t + len); p.linearRampToValueAtTime(0, end);
    o.connect(g); g.connect(grp);
    o.start(t); o.stop(end + 0.02);
    o.onended = function () { o.onended = null; cut(o); cut(g); };
    return o;
  }
  // Whole-bar chord in its own group gain, so a mode switch can release it early without cancelling ramps.
  function padChord(t, len, v, atk, rel) {
    var M = S.M, B = BIOMES[M.biome], tn = M.chord.t, grp = gn(S.ac, 1), base = B.root - 12 + M.ks, first = null, i;
    grp.connect(M.padBus);
    M.grp = grp;
    if (base + tn[0] < 50) base += 12;
    for (i = 0; i < 4; i++) {
      var f = mtof(base + tn[i]);
      var o = padV(grp, B.padW, f, t, v, atk, len, rel, -B.padDet);
      if (!first) first = o;
      if (i === 0 || i === 2) padV(grp, B.padW, f, t, v * 0.8, atk, len, rel, B.padDet);
    }
    var prev = first.onended;
    first.onended = function () { if (prev) prev(); cut(grp); };
  }
  function releasePad(t) {
    var M = S.M;
    if (M.grp) { try { M.grp.gain.setTargetAtTime(0, t, 0.06); } catch (er) {} M.grp = null; }
  }
  function bassMidi(b) {
    var m = BIOMES[S.M.biome].root - 24 + b;
    while (m < 36) m += 12;
    while (m >= 48) m -= 12;
    return m + S.M.ks;   // bmus OVERDRIVE: the key a semitone up (after the octave fold, so the bass never drops)
  }
  // Plucky bass: oscillator -> lowpass with a decaying envelope -> optional drive.
  function bassN(t, midi, len, v, bright) {
    var M = S.M, B = BIOMES[M.biome], ac = S.ac, o = ac.createOscillator(), fl = flt(ac, 'lowpass', 400, 2.5), g = ac.createGain(), p = g.gain;
    var hi = (220 + 2400 * bright * bright) * B.bright, lo = 150 + 260 * bright;
    o.type = M.mode === 'shop' ? 'triangle' : B.bassW;
    o.frequency.setValueAtTime(mtof(midi), t);
    fl.frequency.setValueAtTime(Math.max(hi, lo + 20), t);
    fl.frequency.exponentialRampToValueAtTime(lo, t + Math.min(len, 0.22) + 0.02);
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + 0.006);
    p.setTargetAtTime(v * 0.6, t + 0.006, Math.max(0.05, len * 0.5));
    p.setTargetAtTime(0, t + len, 0.015);
    o.connect(fl); fl.connect(g); g.connect(M.bassIn);
    o.start(t); o.stop(t + len + 0.1);
    o.onended = function () { o.onended = null; cut(o); cut(fl); cut(g); };
  }
  function arpN(t, ix, v, dec, oct, bellish) {
    var M = S.M, B = BIOMES[M.biome], tn = M.tones;
    if (R() < 0.08) ix = Math.max(0, ix + (R() < 0.5 ? -1 : 1));
    var m = B.root + M.ks + oct + tn[ix % 5] + 12 * Math.floor(ix / 5);
    while (m > 98) m -= 12;
    var f = mtof(m), det = B.sour ? (R() * 2 - 1) * B.sour : 0;
    mPluck(M.arpBus, B.arpW, f, t + R() * 0.004, v, 0.004, dec, det);
    if ((B.bell || bellish) && f * 3 < 8000) mPluck(M.sparkBus, 'sine', f * (B.bell ? 3 : 2), t, v * 0.16, 0.003, dec * 0.4, 0);
  }
  // Lead: two detuned oscillators, legato glide from the previous note, delayed vibrato on long notes.
  // hlead: a hero (M.hero, a HLEAD row) swaps the waveforms, detune, octave, attack and vibrato, and may glide into every
  // note (Rico), play through the shared drive shaper (Ember) or the extra echo send (Sage). While a Super runs (M.sup, battle
  // and boss music) a third oscillator doubles the lead an octave up at -6 dB. No hero and no Super: the lead as before.
  function leadN(t, f, len, v) {
    var M = S.M, B = BIOMES[M.biome], ac = S.ac, g = ac.createGain(), p = g.gain, end = t + len + 0.15, oscs = [], i;
    var H = M.hero ? HLEAD[M.hero] : null, W = B.leadW, det = B.leadDet, vib = B.vib, vr = B.vib > 20 ? 4.2 : 5.4, atk = 0.012;
    var dbl = M.sup && drives(M.mode), f0 = 0, gl = 0.045, dg = null;
    if (H) { W = H.w; det = H.det; vib = H.vib; vr = H.vr; atk = H.atk; f *= H.oct; v *= H.lv * Math.sqrt(hlPw(B.leadW) / hlPw(W)); }
    var glide = M.lastF > 0 && Math.abs(t - M.lastEnd) < 0.05;
    if (glide) f0 = M.lastF;
    if (H && H.gl && M.lastF > 0 && t - M.lastEnd < 1.5) {   // Rico: from the last note (at most 5 semitones away) in H.gl s
      f0 = clamp(M.lastF, f / HL_G5, f * HL_G5); gl = H.gl;
      if (Math.abs(f0 / f - 1) < 0.004) f0 = 0;
    }
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v * 0.5, t + atk);
    p.setTargetAtTime(v * 0.35, t + atk, 0.15);
    p.setTargetAtTime(0, t + len * 0.92, 0.03);
    g.connect(H && H.dr ? hlDr(M) : H && H.ech ? hlEch(M) : M.leadBus);
    for (i = 0; i < (dbl ? 3 : 2); i++) {
      var o = ac.createOscillator(), fi = i < 2 ? f : 2 * f;
      o.type = W[i < 2 ? i : 0];
      if (f0) { o.frequency.setValueAtTime(i < 2 ? f0 : 2 * f0, t); o.frequency.exponentialRampToValueAtTime(fi, t + gl); }
      else o.frequency.setValueAtTime(fi, t);
      o.detune.setValueAtTime(i > 1 ? 0 : i ? det : -det, t);
      if (i < 2) o.connect(g);
      else { dg = gn(ac, HL_DBL * (H && H.dv || 1) * Math.sqrt(hlPw(W) / (HL_PW[W[0]] || 0.4))); o.connect(dg); dg.connect(g); }
      o.start(t); o.stop(end);
      oscs.push(o);
    }
    var lfo = null, lg = null;
    if (len > 0.28 && vib) {
      lfo = ac.createOscillator(); lg = ac.createGain();
      lfo.frequency.value = vr;
      lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(vib, t + 0.25);
      lfo.connect(lg); lg.connect(oscs[0].detune); lg.connect(oscs[1].detune);
      if (dbl) lg.connect(oscs[2].detune);
      lfo.start(t); lfo.stop(end);
    }
    oscs[0].onended = function () { oscs[0].onended = null; cut(oscs[0]); cut(oscs[1]); cut(oscs[2]); cut(dg); cut(lfo); cut(lg); cut(g); };
    if (HL_LOG && HL_LOG.length < 4000) HL_LOG.push({ t: t, f: f, f0: f0, gl: f0 ? gl : 0, w: W[0] + '+' + W[1], det: det, vib: vib, atk: atk, v: v,
      to: H && H.dr ? 'drive' : H && H.ech ? 'echo' : 'bus', dbl: dbl ? 2 * f : 0, hero: M.hero || 'nova', mode: M.mode, live: !S.offline });
    M.lastF = f; M.lastEnd = t + len * 0.92;
  }
  var HL_G5 = Math.pow(2, 5 / 12), HL_DBL = 0.5, HL_DRIN = 10, HL_DROUT = 0.04, HL_ECH = 0.45, HL_LOG = null;
  function hlDr(M) {   // Ember's drive: one soft-saturation shaper for the whole lead, built the first time Ember plays
    if (!M.lDr) {
      var ac = S.ac, a = gn(ac, HL_DRIN), sh = ac.createWaveShaper(), b = gn(ac, HL_DROUT);
      sh.curve = driveCurve(2.5); sh.oversample = '2x';
      a.connect(sh); sh.connect(b); b.connect(M.leadBus); M.lDr = a;
    }
    return M.lDr;
  }
  function hlEch(M) {   // Sage's echo: into the lead bus, plus a little more of the existing delay send (built once)
    if (!M.lEch) { var ac = S.ac, a = gn(ac, 1); a.connect(M.leadBus); send(ac, a, M.dIn, HL_ECH); M.lEch = a; }
    return M.lEch;
  }
  function leadAt(k, t, v) {
    var M = S.M, mot = MOTS[M.mode];
    if (!mot) return;
    var ev = mot[(M.barIdx >> 2) & 1][M.barIdx & 3][k];
    if (!ev) return;
    var B = BIOMES[M.biome], tn = M.tones, d = ev[1];
    var m = B.root + M.ks + MODES[M.mode].leadOct + tn[d % 5] + 12 * Math.floor(d / 5);
    while (m > 93) m -= 12;
    leadN(t, mtof(m), ev[0] * 15 / M.bpm, v);
  }
  function sparkle(k, t, amt) {
    var M = S.M, B = BIOMES[M.biome];
    if ((k & 1) || R() >= B.spark * amt) return;
    var m = B.root + M.ks + M.tones[(R() * 5) | 0] + B.sparkOct;
    while (m > 100) m -= 12;
    mPluck(M.sparkBus, 'sine', mtof(m), t + (R() < 0.3 ? 30 / M.bpm : 0), 0.03 + R() * 0.02, 0.01, 0.8, 0);
  }

  /* ============================== sequencer ============================== */
  function chordAt(bar) {
    var M = S.M, prog = BIOMES[M.biome][MODES[M.mode].prog], bi = bar & 3;
    // battle / menu: second 8 bars rotate the loop by two chords (a B section over the same motif)
    if ((M.mode === 'battle' || M.mode === 'menu') && ((bar >> 3) & 1)) bi = (bi + 2) & 3;
    return prog[bi];
  }
  function setDelay(t) {
    var M = S.M, d = 45 / M.bpm;   // dotted eighth
    M.dA.delayTime.setTargetAtTime(d, t, 0.05);
    M.dB.delayTime.setTargetAtTime(d, t, 0.05);
  }
  function applyBiome(t) {
    var M = S.M, B = BIOMES[M.biome];
    M.bio.gain.setTargetAtTime(B.lvl, t, 0.1);
    M.vRet.gain.setTargetAtTime(B.verb, t, 0.2);
    M.fb.gain.setTargetAtTime(B.fb, t, 0.1);
    M.bassDry.gain.setTargetAtTime(1 - 0.6 * B.dirt, t, 0.05);
    M.bassWet.gain.setTargetAtTime(0.5 * B.dirt, t, 0.05);
    M.pf = {};
  }
  function setF(node, f, key, t, tau) {
    var M = S.M, old = M.pf[key];
    if (old && Math.abs(f - old) < old * 0.03) return;
    M.pf[key] = f;
    node.frequency.setTargetAtTime(f, t, tau || 0.15);
  }
  function params(t) {
    var M = S.M, B = BIOMES[M.biome], I = M.I, md = M.mode, br = B.bright;
    var af = md === 'battle' ? 900 * Math.pow(2, 1.9 * I) : md === 'boss' ? 1100 * Math.pow(2, 1.5 * I) : md === 'menu' ? 2400 : 1700;
    af *= 1 + 0.45 * gearX(md, M.drive);   // a higher gear opens the arp filter
    if (md === 'boss' && M.sec === 2) af *= 0.6;   // bmus DESPERATION: the arp filter closes to 60% (OVERDRIVE opens it again)
    var pf = md === 'battle' ? 700 + 1600 * I : md === 'boss' ? 800 + 1000 * I : md === 'menu' ? 1500 : 950;
    var lf = md === 'menu' ? 2000 : md === 'boss' ? 2800 : 3600;
    setF(M.arpLP, clamp(af * br, 300, 9000), 'a', t);
    setF(M.padLP, clamp(pf * br, 300, 6000), 'p', t);
    setF(M.leadLP, clamp(lf * br, 800, 8000), 'l', t);
  }
  function beginBar(t) {
    var M = S.M;
    if (M.pBiome >= 0) {
      M.biome = M.pBiome; M.pBiome = -1; M.bar = 0;
      M.bpm = bpmNow(M);
      applyBiome(t); setDelay(t);
    }
    var old = M.lv, mo = MODES[M.mode];
    M.barIdx = M.bar;
    M.chord = chordAt(M.bar);
    M.next = chordAt(M.bar + 1);
    M.tones = M.chord.t;
    M.pat = PATS[((M.bar & 7) >= 4 && R() < 0.2) ? (R() * PATS.length) | 0 : mo.pats[M.bar & 3]];
    M.lv = layers(M.mode, tsFloor(M, layerI(M.mode, M.I, M.drive)));   // TOWER SCORE: the floor minimum (0 = as before)
    // crash on phrase starts and when a layer enters
    M.crash = M.lv.drums >= 0.5 && ((M.barIdx > 0 && (M.barIdx & 7) === 0) ||
      (old.drums < 0.5 && M.mode === 'battle') || (old.lead < 0.5 && M.lv.lead >= 0.5 && M.mode !== 'menu'));
    M.roll = false;
    if (M.intro > 0) M.intro--;
    if (M.hpv > 0) M.hpv--;
    M.bar++;
  }
  function switchMode(t) {
    var M = S.M, prevLv = M.lv;
    M.mode = M.pMode; M.pMode = null;
    releasePad(t);
    secReset(t);   // bmus: a new mode starts at section 0 (a boss section asked for after the setMode is kept)
    if (M.mode === 'boss' && !S.offline) secWant(M);
    M.step = 0; M.bar = 0; M.intro = M.mode === 'menu' ? 2 : 0;
    M.bpm = bpmNow(M);
    M.pf = {};
    if (drives(M.mode)) { if (M.drive > M.lastBD) gearM(t, true); M.lastBD = M.drive; }
    setDelay(t);
    M.lv = { drums: 1, bass: 1, lead: 1 };   // suppress the entry crash in beginBar; accents handled here
    if (M.mode === 'boss') { kick(t, 0.5, 0); crash(t, 0.12); mPluck(M.drum, 'sine', 90, t, 0.28, 0.003, 0.9, 0, 32); }
    else if (M.mode === 'battle' && M.I > 0.25) crash(t, 0.08);
    else M.lv = prevLv;
  }

  function stepMusic(k, t) {
    var M = S.M, md = M.mode, I = M.I, L = M.lv, sd = 15 / M.bpm, c = M.chord, bi = M.barIdx, mo = MODES[md];
    if (md === 'menu') {
      if (k === 0) padChord(t, 16 * sd, 0.04, 0.45, 1.0);
      if (k === 0) bassN(t, bassMidi(c.b), 6 * sd, 0.13, 0.25);
      else if (k === 6) bassN(t, bassMidi(c.b), 2 * sd, 0.08, 0.2);
      else if (k === 8) bassN(t, bassMidi(c.b) + 12, 4 * sd, 0.1, 0.25);
      else if (k === 12) bassN(t, bassMidi(c.b + 7), 4 * sd, 0.1, 0.25);
      if (M.intro <= 0) {
        if (k === 0 || k === 10 || (k === 7 && R() < 0.25)) kick(t, k === 0 ? 0.42 : 0.3, 0.3);
        if (k === 8) snare(t, 0.24);
        if ((k & 1) === 0) hat(t, (k & 3) === 2 ? 0.07 : 0.045, false);
        else if (R() < 0.18) hat(t, 0.022, false);
        if (k === 14 && (bi & 3) === 3) hat(t, 0.05, true);
      }
      if ((k & 1) === 0) arpN(t, M.pat[k], k === 0 ? 0.095 : 0.085, 0.35, mo.arpOct);
      if ((bi & 15) >= 8 || M.hpv > 0) leadAt(k, t, 0.06);   // hlead: the hero sheet's preview plays the lead in every bar
      sparkle(k, t, 0.6);
    } else if (md === 'battle') {
      var Ld = L.drums, Lb = L.bass, Ll = L.lead, gx = gearX(md, M.drive);
      if (k === 0) padChord(t, 16 * sd, 0.03 + 0.012 * (1 - Lb), 0.12, 0.5);
      var a16 = Ll > 0.5 || (I > 0.55 && R() < (I - 0.5) * 1.4);
      if ((k & 1) === 0 || a16) {
        var av = (k & 1) ? 0.05 : 0.075;
        if ((k & 3) === 0) av *= 1.15;
        arpN(t, M.pat[k], av * (1.05 + 0.15 * I) * (Ll > 0.5 ? 0.85 : 1), Ll > 0.5 ? 0.14 : 0.22, mo.arpOct);
      }
      if (Ld > 0.02) {
        if ((k & 3) === 0) kick(t, 0.42 * Ld, 0.45 * Ld);
        if (k === 14 && I > 0.8 && R() < 0.4) kick(t, 0.26 * Ld, 0);
        if (k === 4 || k === 12) snare(t, 0.24 * Ld);
        if ((k & 3) === 2) hat(t, 0.07 * Ld, I > 0.85);
        else if ((k & 1) && ghostHat(I, gx) > 0) hat(t, Ld * ghostHat(I, gx), false);
        if ((bi & fillBars(gx)) === fillBars(gx) && k >= 12) snare(t, (0.1 + 0.05 * (k - 12)) * Ld);
        if (k === 0 && M.crash) crash(t, 0.09 * Ld);
      } else {
        // drums about to enter: snare roll into the next bar
        if (k === 12 && ss(0.2, 0.3, M.I) > 0.5) M.roll = true;
        if (M.roll && k >= 12) snare(t, 0.06 + 0.05 * (k - 12));
      }
      if (Lb > 0.02) {
        if ((k & 1) === 0) bassN(t, bassMidi(c.b) + ((k & 3) === 2 ? 12 : 0), 1.7 * sd, 0.15 * Lb, 0.45 + 0.4 * I);
        else if (I > 0.82) bassN(t, bassMidi(c.b), 0.8 * sd, 0.08 * Lb, 0.4);
      }
      if (Ll > 0.02) leadAt(k, t, 0.065 * Ll);
      sparkle(k, t, 0.5 + I);
    } else if (md === 'boss' && M.sec > 0) {
      bossSec(k, t);
    } else if (md === 'boss') {
      if (k === 0) padChord(t, 16 * sd, 0.028, 0.08, 0.4);
      arpN(t, M.pat[k], (0.045 + 0.035 * I) * ((k & 3) === 0 ? 1.2 : 1), 0.12, mo.arpOct);
      if ((k & 3) === 0) kick(t, 0.45, 0.45);
      if (k === 10 || (k === 14 && I > 0.6)) kick(t, 0.3, 0.25);
      if (k === 4 || k === 12) snare(t, 0.25);
      if (k === 15 && R() < 0.5) snare(t, 0.08);
      hat(t, ((k & 1) ? 0.03 : 0.055) * (0.6 + 0.4 * I), (k & 3) === 2 && I > 0.7);
      if (k === 0 && (bi & 3) === 0) crash(t, 0.1);
      if ((bi & 7) === 7 && k >= 12) tom(t, 230 - 35 * (k - 12), 0.28);
      var gk = k & 3;
      if (gk !== 1) {   // gallop: x . x x
        var bn = k === 15 ? bassMidi(M.next.b) - 1 : bassMidi(c.b) + (k === 14 ? 12 : 0);
        bassN(t, bn, (gk === 0 ? 1.6 : 0.85) * sd, gk === 0 ? 0.17 : 0.12, 0.5 + 0.4 * I);
      }
      if (L.lead > 0.02) leadAt(k, t, 0.06 * L.lead);
      sparkle(k, t, 0.4);
    } else {   // shop
      if (k === 0) padChord(t, 16 * sd, 0.042, 0.9, 1.4);
      if (k === 0) bassN(t, bassMidi(c.b), 11 * sd, 0.1, 0.12);
      if (k === 12) bassN(t, bassMidi(c.b + 7), 3.5 * sd, 0.06, 0.12);
      if ((k & 1) === 0 && (k === 0 || R() < 0.72)) arpN(t, M.pat[k], 0.07, 0.6, mo.arpOct, true);
      if ((k & 1) === 0) shaker(t, (k & 3) === 2 ? 0.035 : 0.02);
      sparkle(k, t, 0.8);
    }
  }

  /* ---- Boss phases change the music (2.0, flag bmus): sections 1-3 and the breath. Section 0 never reaches this code. ---- */
  var BR_BUS = ['arpBus', 'leadBus', 'bassIn', 'sparkBus', 'dWet'];   // what the breath releases (kick, pad, drums stay)
  function breathTo(t, on) {
    var M = S.M, i, p;
    if (!M.brB) { M.brB = {}; for (i = 0; i < BR_BUS.length; i++) M.brB[BR_BUS[i]] = M[BR_BUS[i]].gain.value; }   // the resting levels
    for (i = 0; i < BR_BUS.length; i++) {
      p = M[BR_BUS[i]].gain; hold(p, t);   // breaths are a beat or more apart, so the last ramp is done: start from its end
      p.setValueAtTime(on ? M.brB[BR_BUS[i]] : 0, t);
      p.linearRampToValueAtTime(on ? 0 : M.brB[BR_BUS[i]], t + (on ? 0.06 : 0.03));
    }
  }
  function secReset(t) {   // section 0, no breath, nothing pending (a mode change, Music Off)
    var M = S.M;
    M.sec = 0; M.ks = 0; M.pSec = -1; M.pFig = null; M.catchK = false; M.pBr = -1;
    if (M.br) { M.br = false; breathTo(t, false); }
  }
  function secWant(M) {   // what the game asked for (want) as pending: an engine (re)started mid-fight picks it up on its first beat
    if (want.sec > 0) { M.pSec = want.sec; M.pFig = want.fig && HAS.call(FIGS, want.fig) ? FIGS[want.fig] : FIGS.queen; }
    if (want.br) M.pBr = 1;
  }
  function applySec(t) {   // on a beat: take the pending breath and section
    var M = S.M, n, on;
    if (M.mode !== 'boss') { M.pSec = -1; M.pFig = null; if (M.pBr === 1) M.pBr = -1; }   // sections and the breath are boss music only
    if (M.pBr >= 0) { on = M.pBr === 1; M.pBr = -1; if (on !== M.br) { M.br = on; breathTo(t, on); } }
    if (M.pSec >= 0) {
      n = M.pSec; M.pSec = -1;
      if (M.pFig) { M.fig = M.pFig; M.pFig = null; }
      if (n !== M.sec) {
        if (n >= 2 && M.sec < 2 && M.mode === 'boss') releasePad(t);
        M.sec = n; M.ks = n >= 3 ? 1 : 0; M.pf = {};
        M.sBar = M.step === 0 ? M.bar : M.barIdx;   // the bar the section starts in (beginBar has not run yet on step 0)
        M.catchK = n > 0;   // the lead or figure note that would be sounding now starts at once
      }
    }
  }
  function musicSec(e, n, id) {
    var M = e.M;
    M.pFig = id && HAS.call(FIGS, id) ? FIGS[id] : id ? FIGS.queen : null;
    M.pSec = n === M.sec && !M.pFig ? -1 : n;
  }
  function musicBreath(e, on) { var M = e.M; M.pBr = on === M.br ? -1 : on ? 1 : 0; }
  // The figure: two oscillators of the boss's tell waveform into the lead bus, plucky so it sits under the warnings.
  function figN(t, f, len, v, fg) {
    var M = S.M, ac = S.ac, g = ac.createGain(), p = g.gain, end = t + len + 0.12, oscs = [], i, o;
    v *= fg.lv;
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v * 0.5, t + 0.008);
    p.setTargetAtTime(v * 0.3, t + 0.008, 0.12);
    p.setTargetAtTime(0, t + len * 0.85, 0.03);
    g.connect(M.leadBus);
    for (i = 0; i < 2; i++) {
      o = ac.createOscillator(); o.type = fg.w;
      o.frequency.setValueAtTime(f, t); o.detune.setValueAtTime(i ? 6 : -6, t);
      o.connect(g); o.start(t); o.stop(end); oscs.push(o);
    }
    var lfo = null, lg = null;
    if (fg.vib) {
      lfo = ac.createOscillator(); lg = ac.createGain(); lfo.frequency.value = 5.2;
      lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(fg.vib, t + 0.1);
      lfo.connect(lg); lg.connect(oscs[0].detune); lg.connect(oscs[1].detune);
      lfo.start(t); lfo.stop(end);
    }
    oscs[0].onended = function () { oscs[0].onended = null; cut(oscs[0]); cut(oscs[1]); cut(lfo); cut(lg); cut(g); };
  }
  // Section 1: the lead motif (an octave up) with the figure every other bar; 2 and 3: the figure every bar (3 an octave up).
  function secMel(k, t) {
    var M = S.M, sc = M.sec, B = BIOMES[M.biome], fig = sc >= 2 || ((M.barIdx - M.sBar) & 1) === 1;
    var arr = fig ? M.fig.a : MOTS.boss[(M.barIdx >> 2) & 1][M.barIdx & 3], ev = arr[k], j, ln, d, m;
    ln = ev ? ev[0] : 0; d = ev ? ev[1] : 0;
    if (!ev && M.catchK) for (j = k - 1; j >= 0; j--) if (arr[j]) { if (j + arr[j][0] > k) { ln = arr[j][0] - (k - j); d = arr[j][1]; } break; }
    if (!ln) return;
    m = B.root + M.ks + (fig && sc >= 3 ? 12 : 0) + M.tones[d % 5] + 12 * Math.floor(d / 5);
    while (m > (fig ? 98 : 93)) m -= 12;
    if (fig) { figN(t, mtof(m), ln * 15 / M.bpm, 0.05, M.fig); if (sc >= 3) figN(t, mtof(m - 12), ln * 15 / M.bpm, 0.035, M.fig); }   // OVERDRIVE: doubled an octave down
    else leadN(t, mtof(m), ln * 15 / M.bpm, 0.06);
  }
  function bossSec(k, t) {
    var M = S.M, I = M.I, sd = 15 / M.bpm, c = M.chord, bi = M.barIdx, sc = M.sec, gk = k & 3;
    if (sc !== 2 && k === 0) padChord(t, 16 * sd, sc >= 3 ? 0.042 : 0.028, 0.08, 0.4);   // the pad sits out DESPERATION only
    arpN(t, M.pat[k], (0.045 + 0.035 * I) * (gk === 0 ? 1.2 : 1), 0.12, MODES.boss.arpOct);
    if (sc < 2) {
      if (gk === 0) kick(t, 0.45, 0.45);
      if (k === 10 || (k === 14 && I > 0.6)) kick(t, 0.3, 0.25);
      if (k === 4 || k === 12) snare(t, 0.25);
      if (k === 15 && (bi & 1)) snare(t, 0.08);
      if (k === 0 && (bi & 3) === 0) crash(t, 0.1);
      if ((bi & 7) === 7 && k >= 12) tom(t, 230 - 35 * (k - 12), 0.28);
    } else {
      if (k === 0 || k === 8 || (sc >= 3 && gk === 0)) kick(t, sc >= 3 ? 0.5 : 0.47, 0.45);   // DESPERATION: the kick on beats 1 and 3 only; OVERDRIVE: every beat again
      if (sc >= 3) {
        if ((bi & 1) && k >= 12) snare(t, 0.1 + 0.045 * (k - 12));   // OVERDRIVE: a 16th roll on the last beat of every second bar
        if (k === 0 && (bi & 3) === 0) crash(t, 0.11);
      }
    }
    hat(t, ((k & 1) ? 0.045 : 0.055) * (0.6 + 0.4 * I), gk === 2 && I > 0.7 && sc < 2);   // 16th hats
    if (sc < 2) {
      if (gk !== 1) {   // gallop: x . x x
        var bn = k === 15 ? bassMidi(M.next.b) - 1 : bassMidi(c.b) + (k === 14 ? 12 : 0);
        bassN(t, bn, (gk === 0 ? 1.6 : 0.85) * sd, gk === 0 ? 0.17 : 0.12, 0.5 + 0.4 * I);
      }
    } else bassN(t, bassMidi(c.b), 0.85 * sd, 0.12, 0.5 + 0.4 * I);   // straight 16ths
    secMel(k, t);
    sparkle(k, t, 0.4);
  }

  // Schedule 16th steps until `until`. Mode switches land on a beat, biome switches on a bar.
  function pump(until) {
    var M = S.M, guard = 0;
    while (M.nextT < until && guard++ < 96) {
      var t = M.nextT;
      if (!M.on && (!M.fading || t >= M.stopAt)) break;
      if (M.pMode && (M.step & 3) === 0) switchMode(t);
      if (M.pDrive >= 0 && (M.step & 3) === 0) { try { applyDrive(t); } catch (er) {} }
      if ((M.pSec >= 0 || M.pBr >= 0) && (M.step & 3) === 0) { try { applySec(t); } catch (er) {} }
      if (M.step === 0) beginBar(t);
      if ((M.step & 3) === 0) params(t);
      try { stepMusic(M.step, t); } catch (er) {}
      if (M.tsC || M.tsCB >= 0) { try { tsCtr(M.step, t); } catch (er) {} }   // TOWER SCORE: the counter-line
      M.catchK = false;
      if (M.low && M.on && (M.step === 0 || M.step === 8)) { try { heartM(t, 0.36); } catch (er) {} }
      M.nextT = t + 15 / M.bpm;
      M.step = (M.step + 1) & 15;
    }
  }

  function stopTimer(e) { if (e.timer) { try { clearInterval(e.timer); } catch (er) {} e.timer = 0; } }
  function drop(e) {   // throw an engine away; unlock() builds a new one from `want`
    try { stopTimer(e); if (e.wt) { clearTimeout(e.wt); e.wt = 0; } } catch (er) {}
    try { if (e.ac.state !== 'closed' && typeof e.ac.close === 'function') quiet(e.ac.close()); } catch (er) {}
    if (E === e) { E = null; want.slow = false; rebuilds++; }
  }
  function watch(e) {   // after a resume attempt in a gesture: two failures in a row mark the context dead
    if (e.wt || typeof setTimeout !== 'function') return;
    e.wt = setTimeout(function () {
      e.wt = 0;
      try {
        if (E !== e || (typeof document !== 'undefined' && document.hidden)) return;
        var st = e.ac.state;
        if (st === 'running' || st === 'closed') { e.fail = 0; return; }
        e.fail = (e.fail || 0) + 1; if (e.fail >= 2) e.dead = true;
      } catch (er) {}
    }, 600);
  }
  function tick(e) {
    try {
      var M = e.M, ac = e.ac;
      if (ac.state === 'closed' || (!M.on && !M.fading)) { stopTimer(e); return; }
      var now = ac.currentTime, wall = Date.now(), dt = clamp((wall - M.wall) / 1000, 0, 0.5);
      M.wall = wall;
      M.I += (M.tI - M.I) * (1 - Math.exp(-dt / (M.tI > M.I ? 0.35 : 1.4)));
      S = e; e.cur = null;
      if (M.fading && now >= M.stopAt) { M.fading = false; releasePad(now); stopTimer(e); return; }
      try { tsLiveTick(e, now); } catch (er) {}   // TOWER SCORE: the riser and the keepalive (before the hidden-page return)
      if ((typeof document !== 'undefined' && document.hidden) || ac.state !== 'running') return;
      // Fell behind (hidden tab, stalled main thread, clock jump): restart on a fresh bar, never catch up.
      if (M.nextT < now + 0.015 || M.nextT > now + 5) { releasePad(now); M.nextT = now + 0.08; M.step = 0; }
      pump(now + AHEAD);
    } catch (er) {}
  }
  function ensureTimer(e) {
    if (e.offline || e.timer) return;
    e.timer = setInterval(function () { tick(e); }, TICK_MS);
    tick(e);
  }

  function musicStart(e, t, mode, biome, I) {
    var M = e.M, p = M.out.gain;
    S = e;
    if (M.on) return;
    if (M.fading) {   // restarted during the fade-out: just fade back up
      M.on = true; M.fading = false;
      if (M.mode === 'boss' && !e.offline) secWant(M);   // bmus: back in the section the fight is in
      hold(p, t); p.linearRampToValueAtTime(MUS_OUT, t + 0.4);
      ensureTimer(e);
      return;
    }
    M.on = true; M.mode = mode; M.pMode = null; M.biome = biome; M.pBiome = -1;
    M.I = M.tI = I; M.wall = Date.now();
    M.bpm = bpmNow(M); M.step = 0; M.bar = 0; M.intro = mode === 'menu' ? 2 : 0;
    M.lv = layers(mode, I); M.nextT = t + 0.06; M.lastF = 0; M.pf = {};
    secReset(t); if (mode === 'boss' && !e.offline) secWant(M);   // bmus: a (re)built engine starts in the fight's section
    applyBiome(t); setDelay(t);
    hold(p, t); p.linearRampToValueAtTime(MUS_OUT, t + FADE_IN);
    ensureTimer(e);
  }
  function musicStop(e, t) {
    var M = e.M, p = M.out.gain;
    if (!M.on) return;
    M.on = false; M.fading = true; M.stopAt = t + FADE_OUT;
    hold(p, t); p.linearRampToValueAtTime(0, t + FADE_OUT);
    S = e; secReset(t);   // bmus: no key lift or breath while the music is off (the sfx key goes back at once)
    try { tsRiserOff(e, t); } catch (er) {}   // TOWER SCORE: the riser goes with the music
  }
  function musicMode(e, m) {
    var M = e.M;
    if (!M.on && !M.fading) { if (m !== M.mode) { S = e; secReset(e.ac.currentTime); } M.mode = m; M.pMode = null; return; }
    M.pMode = m === M.mode ? null : m;
  }
  function musicBiome(e, i, t) {
    var M = e.M;
    S = e;
    if (!M.on && !M.fading) { M.biome = i; M.pBiome = -1; applyBiome(t); return; }
    M.pBiome = i === M.biome ? -1 : i;
  }
  function applySlow(e, on, t) {
    var M = e.M, f = M.slowLP.frequency, g = M.slowG.gain;
    hold(f, t); hold(g, t);
    if (on) { f.exponentialRampToValueAtTime(SLOW_HZ, t + 0.12); g.linearRampToValueAtTime(SLOW_DIP, t + 0.12); }
    else { f.exponentialRampToValueAtTime(e.topF, t + 0.2); g.linearRampToValueAtTime(1, t + 0.2); }
  }

  function applyLow(e, on, t) {
    var M = e.M, f = M.lowLP.frequency;
    M.low = on;
    hold(f, t);
    if (on) f.exponentialRampToValueAtTime(LOW_HZ, t + 0.5);
    else f.exponentialRampToValueAtTime(e.topF, t + 0.7);
  }

  /* ============================== lifecycle ============================== */
  function silentPing(ac) {   // older iOS needs a sound started inside the gesture to unlock output
    try {
      var b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource();
      s.buffer = b; s.connect(ac.destination); s.start(0);
      s.onended = function () { s.onended = null; cut(s); };
    } catch (er) {}
  }
  function listen() {
    if (listening || typeof document === 'undefined' || !document.addEventListener) return;
    listening = true;
    document.addEventListener('visibilitychange', function () {
      try {
        if (!E) return;
        var ac = E.ac;
        if (document.hidden) {
          if (IOS) { drop(E); return; }
          if (ac.state === 'running' && typeof ac.suspend === 'function') { E.autoSusp = true; quiet(ac.suspend()); }
        } else if (E.autoSusp) {
          E.autoSusp = false;
          if (ac.state !== 'running' && ac.state !== 'closed') quiet(ac.resume());
        }
      } catch (er) {}
    });
  }
  function nudge(e) {   // a context that dropped out (iOS interruption) gets a resume attempt at most once a second
    try {
      var ac = e.ac, st = ac.state, w = Date.now();
      if (st !== 'running' && st !== 'closed' && w - e.resumeT > 1000 && !(typeof document !== 'undefined' && document.hidden)) {
        e.resumeT = w; quiet(ac.resume());
      }
    } catch (er) {}
  }

  /* ===== TOWER SCORE (2.0.20, cycle 86 lane S; PLAN-2.0 7b "Tower score"; climbmus.js and climbui.js drive it) =====
     Three voices for The Climb, all on the music bus (Music Off, the music volume, slowmo and Last Heart muffles apply):
     - the floor minimum (M.fmin, 0 = off): battle layers are chosen from max(layerI, fmin), so a floor can bring the drums,
       bass or lead in; the rest of the music (arp density, filters) still follows the real intensity. 0 = as before.
     - the counter-line (M.tsC): a quiet two-bar figure in the chord tones, an octave above the lead, on the battle music's
       16th grid (pump), from the first bar after it is switched on; battle music only (not boss, shop or menu).
     - the riser (e.tsR): one sustained Shepard-Risset voice, four sines an octave apart from 110 Hz with raised-cosine
       weights, the pitch gliding up one octave per 16 bars of the playing tempo and wrapping (the top sine, silent, moves
       to the bottom), so it never seems to arrive. Level and pitch hold while asked to hold; off = a 0.3 s fade, then stop.
     Live engine: setCounter / setRiser are a keepalive; with no call for TS_LIVE s (pause, cards, run over, leave, a hidden
     page) the counter stops and the riser fades out. Music stop and a hidden page stop the riser too. */
  var TS_LIVE = 0.3, TS_FADE = 0.3, TS_RG = 0.2, TS_RF = 110, TS_CV = 0.014;   // levels: 6 dB under the hit on the phone model (tscorechk)
  var TS_FIG = [[[0, 3, 4], [3, 3, 3], [6, 2, 2], [8, 6, 3], [14, 2, 1]], [[0, 4, 2], [4, 4, 3], [8, 6, 4], [14, 2, 5]]];
  var tsW = { fmin: 0, ctr: false, lvl: 0, hold: false, wall: -1e9 };   // what the game asked for (kept across engine rebuilds)
  var tsLog = null;                                                  // test: counter-line notes and riser starts/stops
  function tsFloor(M, x) { return M.mode === 'battle' && M.fmin > 0 ? Math.max(x, M.fmin) : x; }
  function tsInit(e) { e.M.fmin = tsW.fmin; e.M.tsC = tsW.ctr; e.M.tsCB = -1; }
  function tsCtr(k, t) {   // from pump(), after stepMusic: one counter-line step
    var M = S.M;
    if (!M.tsC || !M.on || M.mode !== 'battle' || M.pMode || !M.tones) { M.tsCB = -1; return; }
    if (k === 0) M.tsCB++;
    if (M.tsCB < 1) return;   // the first whole bar after it was switched on
    var bar = TS_FIG[M.barIdx & 1], i, ev = null, B = BIOMES[M.biome], tn = M.tones;
    for (i = 0; i < bar.length; i++) if (bar[i][0] === k) { ev = bar[i]; break; }
    if (!ev) return;
    var m = B.root + M.ks + MODES.battle.leadOct + 12 + tn[ev[2] % 5] + 12 * Math.floor(ev[2] / 5);
    while (m > 100) m -= 12;
    var f = mtof(m), len = ev[1] * 15 / M.bpm, v = TS_CV * (k === 0 ? 1.1 : 1);
    mPluck(M.sparkBus, 'sine', f, t, v, 0.012, len * 1.4, 0);
    mPluck(M.sparkBus, 'triangle', f, t, v * 0.3, 0.012, len, 6);
    if (tsLog && tsLog.length < 4000) tsLog.push({ k: 'ctr', t: t, f: f, live: !S.offline });
  }
  function tsRiserMake(e, t) {
    var ac = e.ac, M = e.M, r = { ph: 0, rot: 0, t: t, o: [], g: [], out: gn(ac, 0), dying: false, stopAt: 0 }, i;
    r.out.connect(M.lowLP);
    for (i = 0; i < 4; i++) {
      var o = ac.createOscillator(), g = gn(ac, 0);
      o.type = 'sine'; o.frequency.setValueAtTime(TS_RF * Math.pow(2, i), t);
      o.connect(g); g.connect(r.out); o.start(t);
      r.o.push(o); r.g.push(g);
    }
    e.tsR = r; e.tsN = (e.tsN || 0) + 1;
    if (tsLog && tsLog.length < 4000) tsLog.push({ k: 'rOn', t: t, live: !e.offline });
    return r;
  }
  function tsRiserOff(e, t) {
    var r = e.tsR, i;
    if (!r || r.dying) return;
    r.dying = true; r.stopAt = t + TS_FADE + 0.05;
    hold(r.out.gain, t); r.out.gain.linearRampToValueAtTime(0, t + TS_FADE);
    for (i = 0; i < 4; i++) { try { r.o[i].stop(r.stopAt); } catch (er) {} }
    r.o[0].onended = function () { r.o[0].onended = null; for (var j = 0; j < 4; j++) { cut(r.o[j]); cut(r.g[j]); } cut(r.out); };
    if (tsLog && tsLog.length < 4000) tsLog.push({ k: 'rOff', t: t, live: !e.offline });
  }
  // the riser, every engine tick (live) or every 80 ms of an offline render: lvl 0..0.05 (the game's clRiseLevel), hold = the
  // flood pauses (level and pitch stay), off = fade out and stop
  function tsRiser(e, t, lvl, hld, off) {
    var r = e.tsR, M = e.M, i;
    if (r && r.dying) { if (t < r.stopAt) return; e.tsR = r = null; }   // one voice at a time: a new one after the old has stopped
    if (off || !M.on || !(lvl >= 0)) { if (r) tsRiserOff(e, t); return; }
    if (!r) { if (!(lvl > 0.0005)) return; r = tsRiserMake(e, t); }
    var dt = clamp(t - r.t, 0, 0.5); r.t = t;
    if (!hld) {
      r.ph += dt / (64 * 60 / (M.bpm || 120));   // one octave per 16 bars (64 beats)
      if (r.ph >= 1) { r.ph -= 1; r.rot = (r.rot + 1) & 3; }
    }
    for (i = 0; i < 4; i++) {
      var k = (i + r.rot) & 3, x = (k + r.ph) / 4, w = Math.pow(Math.sin(Math.PI * x), 2), f = TS_RF * Math.pow(2, k + r.ph), fp = r.o[i].frequency;
      if (k === 0 && r.ph < 0.05 && (r.o[i].tsK === 3)) { fp.cancelScheduledValues(t); fp.setValueAtTime(f, t); }   // the wrap: silent top -> bottom
      else fp.setTargetAtTime(f, t, 0.05);
      r.o[i].tsK = k;
      r.g[i].gain.setTargetAtTime(w / 2, t, 0.06);   // the four weights always add up to 2
    }
    r.out.gain.setTargetAtTime(clamp(lvl, 0, 0.05) * TS_RG, t, 0.12);
    r.lvl = lvl;
  }
  function tsLiveTick(e, now) {   // from tick(): the keepalive and the hidden page
    var hid = typeof document !== 'undefined' && document.hidden, dead = performance.now() - tsW.wall > TS_LIVE * 1000;
    if (dead && e.M.tsC) e.M.tsC = false;
    if (e.tsR || (!dead && tsW.lvl > 0.0005)) tsRiser(e, now, tsW.lvl, tsW.hold, dead || hid);
  }
  function tsOffTo(e, u) {   // offline renders: the riser moves in 80 ms steps up to time u (nothing when it was never asked)
    if (!e.tsO) return;
    for (var g = 0; g < 20000 && e.tsO.t + 0.08 <= u; g++) { e.tsO.t += 0.08; tsRiser(e, e.tsO.t, e.tsO.lvl, e.tsO.hold, false); }
  }
  /* ===== end TOWER SCORE ===== */

  /* ============================== public API ============================== */
  var KIT = { tone: tone, noise: noise, fmv: fmv, fm: fm, steps: steps, sawSweep: sawSweep, choir: choir, bell: bell, shard: shard, rpan: rpan, semi: semi, mtof: mtof, R: R };
  var NAMES = [];
  for (var nm in CFG) if (HAS.call(CFG, nm)) NAMES.push(nm);

  window.FXA = {
    unlock: function () {
      try {
        if (E && (E.ac.state === 'closed' || E.dead)) drop(E);
        if (!E) {
          if (!ACtor) return;
          var ac;
          try { ac = new ACtor({ latencyHint: 'interactive' }); } catch (er) { ac = new ACtor(); }
          E = mkEngine(ac, ac.destination, false);
          tsInit(E);   // TOWER SCORE
          listen();
        }
        var c = E.ac;
        if (c.state !== 'running') { quiet(c.resume()); silentPing(c); watch(E); }
        if (want.music && !E.M.on) musicStart(E, c.currentTime, want.mode, want.biome, want.I);
      } catch (er) {}
    },
    sfx: function (name, opts) {
      try {
        var e = E;
        if (!e || typeof name !== 'string' || !HAS.call(CFG, name)) return;
        var st = e.ac.state;
        if (st === 'closed') return;
        if (typeof document !== 'undefined' && document.hidden) return;
        if (st !== 'running') nudge(e);
        play(e, name, opts, e.ac.currentTime);
      } catch (er) {}
    },
    music: {
      start: function () {
        try { want.music = true; if (E) musicStart(E, E.ac.currentTime, want.mode, want.biome, want.I); } catch (er) {}
      },
      stop: function () {
        try { want.music = false; if (E) musicStop(E, E.ac.currentTime); } catch (er) {}
      },
      setMode: function (m) {
        try {
          if (typeof m !== 'string' || !HAS.call(MODES, m)) return;
          if (m !== want.mode) { want.sec = 0; want.fig = null; want.br = false; }   // bmus: only a real mode change resets the section
          want.mode = m;
          if (E) musicMode(E, m);
        } catch (er) {}
      },
      setIntensity: function (v) {
        try {
          v = +v;
          if (v !== v) return;
          want.I = clamp(v, 0, 1);
          if (E) E.M.tI = want.I;
        } catch (er) {}
      },
      setBiome: function (i) {
        try {
          i = +i;
          if (i !== i) return;
          i = clamp(Math.floor(i), 0, BIOMES.length - 1);
          want.biome = i;
          if (E) musicBiome(E, i, E.ac.currentTime);
        } catch (er) {}
      },
      setSlowmo: function (on) {
        try {
          on = !!on;
          if (on === want.slow) return;
          want.slow = on;
          if (E) applySlow(E, on, E.ac.currentTime);
        } catch (er) {}
      },
      setLastHeart: function (on) {
        try {
          on = !!on;
          if (on === want.low) return;
          want.low = on;
          if (E) applyLow(E, on, E.ac.currentTime);
        } catch (er) {}
      },
      setDrive: function (n) {
        try {
          n = +n;
          if (n !== n) return;
          n = clamp(Math.round(n), 0, DRIVE_MAX);
          if (n === want.drive) return;
          want.drive = n;
          if (E) { S = E; musicDrive(E, n); }
        } catch (er) {}
      },
      setSection: function (n, id) {   // bmus: boss section 0..3 (boss music only), id = the boss whose figure plays
        try {
          n = +n;
          if (n !== n || want.mode !== 'boss') return;
          n = clamp(Math.round(n), 0, 3);
          want.sec = n;
          if (typeof id === 'string' && id) want.fig = id;
          if (E) { S = E; musicSec(E, n, typeof id === 'string' ? id : null); }
        } catch (er) {}
      },
      setBreath: function (on) {
        try { on = !!on; if (on && want.mode !== 'boss') return; want.br = on; if (E) musicBreath(E, on); } catch (er) {}
      },
      setHero: function (id, pv) {   // hlead: the hero whose lead plays from the next note (Nova or unknown: the land's own lead);
        try {                         // pv: the hero sheet's preview, the menu plays the lead in every bar for the next 8 bars
          var h = typeof id === 'string' && HAS.call(HLEAD, id) ? id : null;
          if (E) { if (h !== E.M.hero) E.M.lastF = 0; E.M.hero = h; E.M.hpv = pv ? 9 : 0; }   // a new hero: no legato glide from the old one's octave
          want.hero = h;
        } catch (er) {}
      },
      setSuper: function (on) {   // hlead: while a Super runs, battle and boss music double the lead an octave up
        try { on = !!on; if (on === want.sup) return; want.sup = on; if (E) E.M.sup = on; } catch (er) {}
      },
      /* TOWER SCORE (2.0.20 lane S): the Climb's own build-up; see the block above tsFloor */
      setFloorMin: function (x) { try { x = +x; x = x > 0 ? clamp(x, 0, 1) : 0; tsW.fmin = x; if (E) E.M.fmin = x; } catch (er) {} },
      setCounter: function (on) { try { tsW.ctr = !!on; tsW.wall = performance.now(); if (E) E.M.tsC = tsW.ctr; } catch (er) {} },
      setRiser: function (lvl, hld) { try { lvl = +lvl; tsW.lvl = lvl > 0 ? clamp(lvl, 0, 0.05) : 0; tsW.hold = !!hld; tsW.wall = performance.now(); } catch (er) {} },
      tsOff: function () {   // leave / run over / a normal run: everything off at once
        try { tsW.fmin = 0; tsW.ctr = false; tsW.lvl = 0; tsW.wall = -1e9; if (E) { E.M.fmin = 0; E.M.tsC = false; tsRiserOff(E, E.ac.currentTime); } } catch (er) {}
      },
      get tower() { try { var r = E && E.tsR; return { fmin: tsW.fmin, ctr: tsW.ctr, want: tsW.lvl, hold: tsW.hold, voice: r && !r.dying ? 1 : 0, dying: r && r.dying ? 1 : 0, lvl: r ? r.lvl || 0 : 0, ph: r ? r.ph : 0, made: E ? E.tsN || 0 : 0, gain: r ? r.out.gain.value : 0 }; } catch (er) { return null; } },
      get hero() { return want.hero || 'nova'; },
      get superOn() { return want.sup; },
      get preview() { try { return E ? E.M.hpv : 0; } catch (er) { return 0; } },
      get section() { return want.sec; },                                                   // the section the game asked for
      get secNow() { try { return E ? E.M.sec : 0; } catch (er) { return 0; } },             // the one playing
      get keyShift() { try { return E ? E.M.ks : 0; } catch (er) { return 0; } },            // semitones the music and sfx key are lifted
      get breath() { return want.br; },
      get drive() { return want.drive; },
      get bpm() { try { return E ? E.M.bpm : 0; } catch (er) { return 0; } },
      get lastHeart() { return want.low; },
      get playing() { try { return !!(E && E.M.on); } catch (er) { return false; } },
      get mode() { return want.mode; }
    },
    setVolumes: function (s, m) {
      try {
        want.sfxV = num(s, want.sfxV, 0, 1);
        want.musV = num(m, want.musV, 0, 1);
        if (E) {
          var t = E.ac.currentTime;
          E.sfxVol.gain.setTargetAtTime(volCurve(want.sfxV), t, 0.03);
          E.musVol.gain.setTargetAtTime(volCurve(want.musV), t, 0.03);
        }
      } catch (er) {}
    },
    /* 2.0 (PLAN-2.0 F8): a lane registers its own sfx at load. cfg = [min re-trigger s, priority (0 droppable), fatigue,
       level trim dB] as in CFG; voice(t, q, K) plays it at time t with q = {P pitch, g gain, sz size, cb combo, out pan bus,
       kr, key} and K the synth kit (tone, noise, fmv, fm, steps, sawSweep, choir, bell, shard, rpan, semi, mtof, R).
       Returns false for a name that is taken. Call it through sfxDef() in core.js (the test recorder has no engine). */
    def: function (name, cfg, voice) {
      try {
        if (typeof name !== 'string' || typeof voice !== 'function' || HAS.call(CFG, name)) return false;
        cfg = cfg || [];
        var c = [num(cfg[0], 0.05, 0, 5), cfg[1] ? 1 : 0, num(cfg[2], 0.1, 0, 1), num(cfg[3], 0, -24, 24)];
        c[4] = Math.pow(10, c[3] / 20);
        CFG[name] = c;
        SND[name] = function (t, q) { voice(t, q, KIT); };
        NAMES.push(name);
        this._names.push(name);
        return true;
      } catch (er) { return false; }
    },
    /* 2.0: a music colour for land i (a BIOMES row: copy one and change it), so setBiome(i) plays it */
    defBiome: function (i, row) {
      try {
        i = Math.floor(+i);
        if (!(i >= BIOMES.length) || i > 15 || !row || typeof row !== 'object') return false;
        while (BIOMES.length < i) BIOMES.push(BIOMES[0]);
        BIOMES[i] = row;
        return true;
      } catch (er) { return false; }
    },
    /* 2.0: a copy of music colour row i, to change and pass to defBiome */
    biomeRow: function (i) { var b = BIOMES[i | 0], o = {}, k; if (!b) return null; for (k in b) if (HAS.call(b, k)) o[k] = b[k]; return o; },
    get biomes() { return BIOMES.length; },
    get ctx() { return E ? E.ac : null; },
    /* 2.0q (flag mat): the impact body layer on or off (mat.js sets it from v2('mat'); off = the sound before 2.0q) */
    get body() { return BODY; },
    set body(v) { BODY = !!v; },
    _impact: Object.keys(IMPACT),
    _impactT: IMPACT,
    _mats: Object.keys(MATS),
    _mvPick: function (m, nm) { return mvPick(MATS[m] || 0, nm); },
    get rebuilds() { return rebuilds; },
    _hlead: HLEAD,
    get _leadLog() { return HL_LOG; },                                   // test: a list that every lead note is pushed to
    set _leadLog(a) { HL_LOG = a && typeof a.push === 'function' ? a : null; },

    /* ---- debug / test helpers (not needed by the game) ---- */
    _names: NAMES.slice(),
    _tsMix: function (md, I, d, fm) { return layers(md, tsFloor({ mode: md, fmin: +fm || 0 }, layerI(md, I, d))); },   // TOWER SCORE test hook
    get _tsLog() { return tsLog; },
    set _tsLog(a) { tsLog = a && typeof a.push === 'function' ? a : null; },
    _gearMix: function (md, I, d) { var gx = gearX(md, d); return { gx: gx, lv: layers(md, layerI(md, I, d)), hat: md === 'battle' ? ghostHat(I, gx) : 0, fill: fillBars(gx) }; },
    get _voices() { try { return E ? load(E, E.ac.currentTime) : 0; } catch (er) { return 0; } },
    // Render offline: cfg {dur, sr, music: bool, mode, biome, intensity, noFade, events: [[t, kind, a, b]]}
    // kinds: 'sfx' name opts | 'mode' m | 'intensity' v | 'biome' i | 'slowmo' on | 'lastHeart' on | 'drive' n | 'stop' | 'start'
    //   | 'section' n [boss id] | 'breath' on (bmus) | 'hero' id [pv] | 'super' on (hlead; cfg.hero / cfg.sup to start with).
    // Resolves to the rendered AudioBuffer.
    _offline: function (cfg) {
      try {
        cfg = cfg || {};
        var sr = cfg.sr || 44100, dur = cfg.dur || 4, oac = new OACtor(2, Math.ceil(sr * dur), sr);
        var e = mkEngine(oac, oac.destination, true), M = e.M, evs = (cfg.events || []).slice(), i;
        evs.sort(function (a, b) { return a[0] - b[0]; });
        e.sfxVol.gain.value = 1; e.musVol.gain.value = 1;   // offline renders ignore the user volumes
        if (cfg.stats) { cfg.stats.played = e.played = {}; cfg.stats.mvLog = e.mvLog = []; }   // test: sounds that played, variants
        M.hero = typeof cfg.hero === 'string' && HAS.call(HLEAD, cfg.hero) ? cfg.hero : null; M.sup = !!cfg.sup;   // hlead: Nova unless asked
        if (cfg.mute) for (i = 0; i < cfg.mute.length; i++) if (M[cfg.mute[i]] && M[cfg.mute[i]].gain) M[cfg.mute[i]].gain.value = 0;
        e.M.fmin = +cfg.floorMin > 0 ? clamp(+cfg.floorMin, 0, 1) : 0; e.M.tsC = !!cfg.counter; e.M.tsCB = -1;   // TOWER SCORE
        if (cfg.music) {
          musicStart(e, 0, cfg.mode || 'battle', cfg.biome || 0, cfg.intensity || 0);
          if (cfg.noFade) { M.out.gain.cancelScheduledValues(0); M.out.gain.setValueAtTime(MUS_OUT, 0); }
        }
        var pumpTo = function (u) {   // pump() caps steps per call; offline needs to cover long spans
          for (var g = 0; g < 1000 && (M.on || M.fading) && M.nextT < u; g++) { S = e; pump(Math.min(u, M.nextT + 4)); }
          if (e.tsO) { S = e; tsOffTo(e, u); }   // TOWER SCORE: the riser
        };
        for (i = 0; i < evs.length; i++) {
          var ev = evs[i], t = ev[0];
          pumpTo(t);
          S = e;
          if (ev[1] === 'sfx') play(e, ev[2], ev[3], t);
          else if (ev[1] === 'mode') musicMode(e, ev[2]);
          else if (ev[1] === 'intensity') M.I = M.tI = clamp(+ev[2], 0, 1);
          else if (ev[1] === 'biome') musicBiome(e, ev[2], t);
          else if (ev[1] === 'slowmo') applySlow(e, !!ev[2], t);
          else if (ev[1] === 'lastHeart') applyLow(e, !!ev[2], t);
          else if (ev[1] === 'drive') musicDrive(e, clamp(Math.round(+ev[2]), 0, DRIVE_MAX));
          else if (ev[1] === 'section') musicSec(e, clamp(Math.round(+ev[2]), 0, 3), ev[3]);
          else if (ev[1] === 'breath') musicBreath(e, !!ev[2]);
          else if (ev[1] === 'hero') { var h = typeof ev[2] === 'string' && HAS.call(HLEAD, ev[2]) ? ev[2] : null; if (h !== M.hero) M.lastF = 0; M.hero = h; M.hpv = ev[3] ? 9 : 0; }
          else if (ev[1] === 'super') M.sup = !!ev[2];
          else if (ev[1] === 'floorMin') M.fmin = +ev[2] > 0 ? clamp(+ev[2], 0, 1) : 0;   // TOWER SCORE events
          else if (ev[1] === 'counter') M.tsC = !!ev[2];
          else if (ev[1] === 'riser') { if (!e.tsO) e.tsO = { t: t - 0.08 }; e.tsO.lvl = +ev[2] || 0; e.tsO.hold = !!ev[3]; tsOffTo(e, t); }
          else if (ev[1] === 'riserOff') { if (e.tsO) { tsRiserOff(e, t); e.tsO = null; } }
          else if (ev[1] === 'stop') musicStop(e, t);
          else if (ev[1] === 'start') musicStart(e, t, cfg.mode || 'battle', cfg.biome || 0, M.I);
        }
        pumpTo(dur);
        return oac.startRendering();
      } catch (er) { return Promise.reject(er); }
    }
  };
})();
