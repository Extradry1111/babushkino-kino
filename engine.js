'use strict';
/* ---------- Хранилище (IndexedDB, запасной вариант в памяти) ---------- */
const DB = (() => {
  const mem = {};
  const open = new Promise(res => {
    try {
      const r = indexedDB.open('babkino', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  const op = async (mode, fn) => {
    const d = await open; if (!d) return undefined;
    return new Promise(res => {
      try {
        const rq = fn(d.transaction('kv', mode).objectStore('kv'));
        rq.onsuccess = () => res(rq.result); rq.onerror = () => res(undefined);
      } catch (e) { res(undefined); }
    });
  };
  // Картинки и голос храним как байты: так надёжнее на iPhone
  return {
    async get(k) { if (k in mem) return mem[k]; const v = await op('readonly', s => s.get(k)); return v && v.__b ? new Blob([v.__b], { type: v.t }) : v; },
    async set(k, v) { mem[k] = v; const raw = v instanceof Blob ? { __b: await v.arrayBuffer(), t: v.type } : v; await op('readwrite', s => s.put(raw, k)); },
    async del(k) { delete mem[k]; await op('readwrite', s => s.delete(k)); },
  };
})();

/* ---------- Художник: бесплатный сервис, 1 кадр примерно в 45 секунд ---------- */
const Painter = (() => {
  const GAP = 46500, BASE = window.KINO_IMG || 'https://image.pollinations.ai/prompt/';
  const ready = new Map(), jobs = [], subs = new Set();
  let busy = false, last = +(safeLS('kino_last') || 0);
  function safeLS(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  const sleep = t => new Promise(r => setTimeout(r, t));
  const url = (p, seed) => BASE + encodeURIComponent(p.slice(0, 700)) + `?width=576&height=1024&seed=${seed}&model=flux&safe=true`;
  const key = (p, seed) => 'img:' + seed + ':' + p;
  const load = (src, cors) => new Promise((ok, no) => {
    const i = new Image(); if (cors) i.crossOrigin = 'anonymous';
    i.onload = () => ok(i); i.onerror = no; i.src = src;
  });
  async function fromBlob(b) { return load(URL.createObjectURL(b)); }
  async function once(j) {
    const u = url(j.p, j.seed);
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 70000);
    let r;
    try { r = await fetch(u, { signal: ctl.signal }); }
    catch (e) {
      // Если сайт не разрешает читать картинку напрямую, покажем её как есть (без сохранения видео)
      const im = await load(u); im.tainted = true; return im;
    } finally { clearTimeout(tm); }
    if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image')) throw new Error('limit ' + r.status);
    const b = await r.blob(), im = await fromBlob(b);
    DB.set(key(j.p, j.seed), b); return im;
  }
  async function run() {
    if (busy) return; busy = true;
    while (jobs.length) {
      jobs.sort((a, b) => a.pr - b.pr);
      const left = last + GAP - Date.now();
      if (left > 0) { await sleep(Math.min(left, 1000)); continue; }
      const j = jobs.shift(); api.now = j; tell();
      try {
        const im = await once(j); last = Date.now(); safeLS('kino_last', last);
        ready.set(key(j.p, j.seed), im); j.ok(im);
      } catch (e) {
        last = Date.now() - GAP + 16000;
        if (++j.n < 7) jobs.push(j); else j.ok(null);
      }
      api.now = null; tell();
    }
    busy = false;
  }
  const tell = () => subs.forEach(f => f());
  const wanted = new Map();
  const api = {
    now: null, subs,
    // pr меньше = раньше
    want(p, seed, pr = 5) {
      const k = key(p, seed);
      if (wanted.has(k)) { const j = jobs.find(x => key(x.p, x.seed) === k); if (j) j.pr = Math.min(j.pr, pr); return wanted.get(k); }
      const pm = (async () => {
        const b = await DB.get(k);
        if (b) { try { const im = await fromBlob(b); ready.set(k, im); tell(); return im; } catch (e) {} }
        return new Promise(ok => { jobs.push({ p, seed, pr, ok, n: 0 }); run(); });
      })();
      wanted.set(k, pm);
      pm.then(im => { if (!im) wanted.delete(k); });
      return pm;
    },
    got: (p, seed) => ready.get(key(p, seed)),
    dropLow(pr) { for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].pr >= pr) { wanted.delete(key(jobs[i].p, jobs[i].seed)); jobs[i].ok(null); jobs.splice(i, 1); } },
    eta: () => Math.max(0, Math.ceil((last + GAP - Date.now()) / 1000)),
  };
  return api;
})();

const LIB = {}; // картинки из библиотеки
function lib(name) {
  if (!LIB[name]) { const i = new Image(); i.src = 'img/' + name + '.jpg'; LIB[name] = i; }
  return LIB[name];
}

/* ---------- Звук: музыка, дождь, удары ---------- */
const Sound = (() => {
  let ac, master, out, timer, next = 0, step = 0, mood = 'l', rain;
  const PROG = { // аккорды в полутонах от ля
    l: [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10]],
    s: [[0, 3, 7, 12], [5, 8, 12, 17], [-4, 0, 3, 8], [-5, -1, 2, 7]],
    t: [[0, 3, 7, 12], [1, 5, 8, 13], [0, 3, 6, 12], [-5, -1, 2, 8]],
    h: [[3, 7, 10, 15], [-2, 2, 5, 10], [0, 3, 7, 12], [-4, 0, 3, 8]],
  };
  const f = n => 220 * Math.pow(2, n / 12);
  function init() {
    if (ac) { ac.resume(); return ac; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    const comp = ac.createDynamicsCompressor();
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const rev = ac.createConvolver(); rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = .32;
    master.connect(comp); master.connect(rev); rev.connect(wet); wet.connect(comp);
    out = comp; comp.connect(ac.destination);
    const nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 1400; lp.Q.value = .4;
    rain = ac.createGain(); rain.gain.value = 0; ns.connect(lp); lp.connect(rain); rain.connect(comp); ns.start();
    return ac;
  }
  function key(freq, t, v, d = 2.2) {
    const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(6000, freq * 7), t); lp.frequency.exponentialRampToValueAtTime(freq * 1.6, t + d * .6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0006, t + d);
    [[1, .8, 'triangle'], [2.003, .22, 'sine'], [3.01, .08, 'sine']].forEach(([m, a, w]) => {
      const o = ac.createOscillator(), x = ac.createGain(); o.type = w; o.frequency.value = freq * m; x.gain.value = a; o.connect(x); x.connect(lp); o.start(t); o.stop(t + d);
    });
    lp.connect(g); g.connect(master);
  }
  function pad(freq, t, d, v) {
    const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 850;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d * 1.15);
    [-6, 5].forEach(c => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = c; o.connect(lp); o.start(t); o.stop(t + d * 1.2); });
    lp.connect(g); g.connect(master);
  }
  const PAT = { l: [0, 2, 1, 3, 2, 1, 3, 2], s: [0, null, 2, null, 1, null, 3, null], t: [0, 0, null, 1, 0, 0, null, 2], h: [0, 1, 2, 3, 2, 3, 1, 2] };
  const SPD = { l: .36, s: .42, t: .3, h: .31 };
  function tick() {
    if (!ac || ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + .06;
    while (next < ac.currentTime + .35) {
      const s = SPD[mood], ch = PROG[mood][Math.floor(step / 8) % 4], i = step % 8, n = PAT[mood][i];
      if (i === 0) { key(f(ch[0] - 12), next, .2, 3); ch.slice(0, 3).forEach(x => pad(f(x), next, s * 8, .028)); }
      if (n != null) key(f(ch[n] + (mood === 't' ? 0 : 12)), next, .07 + Math.random() * .035);
      if (mood !== 't' && i === 4 && step % 16 === 4) key(f(ch[3] + 12), next, .09, 2.8);
      next += s; step++;
    }
  }
  return {
    init, get ac() { return ac; }, get out() { return out; },
    start() { init(); clearInterval(timer); step = 0; next = 0; master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(.75, ac.currentTime, .6); timer = setInterval(tick, 90); },
    stop() { if (!ac) return; clearInterval(timer); master.gain.setTargetAtTime(0, ac.currentTime, .5); rain.gain.setTargetAtTime(0, ac.currentTime, .3); },
    mood(m) { mood = m; }, duck(on) { if (ac) master.gain.setTargetAtTime(on ? .34 : .75, ac.currentTime, .25); },
    rain(v) { if (ac) rain.gain.setTargetAtTime(v, ac.currentTime, .6); },
    hit() {
      if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(34, t + .7);
      g.gain.setValueAtTime(.7, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.5); o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.5);
      [0, 1, 6].forEach(n => pad(f(n - 12), t, .9, .09));
    },
  };
})();

/* ---------- Голос диктора ---------- */
const Voice = (() => {
  const ss = window.speechSynthesis; let vs = [], keep;
  const upd = () => { try { vs = ss.getVoices().filter(v => /^ru/i.test(v.lang)); } catch (e) {} };
  if (ss) { upd(); ss.onvoiceschanged = upd; }
  const TONE = { n: [1, .94], h: [1.25, .98], m: [.68, .92], e: [.82, .86], r: [1.4, 1], v: [.55, .9] };
  return {
    get ok() { return vs.length > 0; },
    say(text, who) {
      return new Promise(res => {
        if (!ss) return res();
        if (!vs.length) upd(); if (!vs.length) return res();
        const u = new SpeechSynthesisUtterance(text), t = TONE[who] || TONE.n;
        const male = vs.find(v => /yuri|dmitr|pavel|male\b/i.test(v.name) && !/female/i.test(v.name));
        u.voice = (who === 'm' || who === 'v') && male ? male : vs.find(v => /milena|irina|svetlana|google/i.test(v.name)) || vs[0];
        u.lang = 'ru-RU'; u.pitch = (male && u.voice === male) ? .95 : t[0]; u.rate = t[1];
        u.onend = u.onerror = () => res(); keep = u; ss.speak(u);
      });
    },
    stop() { try { ss && ss.cancel(); } catch (e) {} },
  };
})();

/* ---------- Кинопроектор ---------- */
const W = 720; let H = 1280;
class Projector {
  /* scenes: {img(): Image, who, name, mood, text, voice: Blob|null, kind:'title'|'scene'|'credits', rain, snow} */
  constructor(canvas, scenes, { onEnd, silent = false } = {}) {
    Object.assign(this, { canvas, scenes, onEnd, silent });
    H = silent ? 1280 : Math.round(Math.max(1080, Math.min(1620, W * innerHeight / Math.min(innerWidth, 560)))); canvas.width = W; canvas.height = H; this.c = canvas.getContext('2d');
    this.i = -1; this.prev = null; this.paused = false; this.dead = false; this.t = 0; this.last = 0;
    this.parts = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .3 + Math.random() * .7, p: Math.random() * 6 }));
    const g = document.createElement('canvas'); g.width = g.height = 180; const gc = g.getContext('2d'), id = gc.createImageData(180, 180);
    for (let k = 0; k < id.data.length; k += 4) { const v = Math.random() * 255; id.data[k] = id.data[k + 1] = id.data[k + 2] = v; id.data[k + 3] = 20; } gc.putImageData(id, 0, 0); this.grain = g;
  }
  play() { Sound.start(); this.next(); this.loop(performance.now()); }
  next() {
    if (this.dead) return;
    Voice.stop(); this.stopClip();
    this.prev = this.cur ? { s: this.cur, im: this.im, t: this.t, i: this.i } : null;
    this.i++; if (this.i >= this.scenes.length) { this.finish(); return; }
    const s = this.cur = this.scenes[this.i]; this.t = 0; this.im = s.img(); this.done = false; this.voiceEnd = 0;
    Sound.mood(s.mood || 'l'); Sound.rain(s.rain ? .05 : 0);
    if (s.mood === 't' && s.kind === 'scene' && s.hit) Sound.hit();
    const n = (s.text || '').length;
    this.min = s.kind === 'title' ? 3.2 : s.kind === 'credits' ? 7 : 2.2 + n * .062;
    this.max = this.min; const id = this.i;
    const fin = () => { if (this.i === id) { this.voiceEnd = this.t; this.done = true; Sound.duck(false); } };
    if (s.kind === 'scene') {
      if (s.voice) { this.max = 60; Sound.duck(true); this.clip(s.voice).then(fin); }
      else if (!this.silent && Voice.ok) { this.max = 6 + n * .17; Sound.duck(true); setTimeout(() => { if (this.i === id && !this.dead) Voice.say(s.text, s.who).then(fin); }, 350); }
    }
  }
  async clip(blob) {
    try {
      const buf = await new Promise(async (ok, no) => { const ab = await blob.arrayBuffer(); const p = Sound.ac.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
      if (this.dead) return;
      return new Promise(r => { const s = this.src = Sound.ac.createBufferSource(), g = Sound.ac.createGain(); g.gain.value = 1.5; s.buffer = buf; s.connect(g); g.connect(Sound.out); s.onended = r; s.start(); });
    } catch (e) {}
  }
  stopClip() { try { this.src && (this.src.onended = null, this.src.stop()); } catch (e) {} this.src = null; }
  pause(p) {
    this.paused = p; const ss = window.speechSynthesis;
    try { p ? ss.pause() : ss.resume(); } catch (e) {}
    if (Sound.ac) p ? Sound.ac.suspend() : Sound.ac.resume();
  }
  finish() { if (this.dead) return; this.stop(); this.onEnd && this.onEnd(); }
  stop() { this.dead = true; if (this.paused) this.pause(false); cancelAnimationFrame(this.raf); Voice.stop(); this.stopClip(); Sound.duck(false); Sound.stop(); }
  loop(now) {
    if (this.dead) return;
    const dt = Math.min(.1, (now - (this.last || now)) / 1000); this.last = now;
    if (!this.paused) {
      this.t += dt; if (this.prev) this.prev.t += dt;
      const s = this.cur, im2 = s && s.img(); if (im2 && im2 !== this.im && im2.complete && im2.naturalWidth) { this.prev = { s, im: this.im, t: this.t, i: this.i }; this.im = im2; this.swap = this.t; }
      this.draw();
      const over = this.done ? this.t > Math.max(this.voiceEnd + .7, this.min * .7) : this.t > this.max;
      if (over) { this.swap = 0; this.next(); }
    }
    if (!this.dead) this.raf = requestAnimationFrame(t => this.loop(t));
  }
  photo(im, s, t, i, a) {
    const c = this.c; if (!im || !im.complete || !im.naturalWidth) { c.globalAlpha = a; c.fillStyle = '#2a0812'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; return; }
    const k = 1 - Math.exp(-t / 9), punch = s.hit ? .1 * (1 - Math.exp(-t * 7)) : 0, v = i % 4;
    const z = 1.06 + punch + (v === 1 ? .2 * (1 - k) : .2 * k), b = Math.max(W / im.naturalWidth, H / im.naturalHeight) * z;
    const w = im.naturalWidth * b, h = im.naturalHeight * b, px = v === 2 ? .2 + .6 * k : v === 3 ? .8 - .6 * k : .5, py = v === 0 ? .3 : .22 + .2 * k;
    const sh = s.hit && t < .5 ? (1 - t / .5) * 12 : 0;
    c.globalAlpha = a; c.drawImage(im, (W - w) * px + Math.sin(t * 90) * sh, (H - h) * py + Math.cos(t * 77) * sh, w, h);
    const tint = { t: '#0a2450', s: '#22304f', l: '#7a2a10', h: '#9a5a10' }[s.mood] || '#000';
    c.globalAlpha = a * .16; c.fillStyle = tint; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  }
  draw() {
    const c = this.c, s = this.cur, t = this.t; c.fillStyle = '#0d0205'; c.fillRect(0, 0, W, H);
    const base = this.swap || 0, f = Math.min(1, (t - base) / .8);
    if (this.prev && f < 1) this.photo(this.prev.im, this.prev.s, this.prev.t, this.prev.i, 1);
    this.photo(this.im, s, t, this.i, this.prev ? f : Math.min(1, t / .8));
    if (f >= 1) this.prev = null;
    if (s.mood === 'l' || s.mood === 'h') { const x = W * (.5 + .5 * Math.sin(t * .35 + this.i)), g = c.createRadialGradient(x, 120, 20, x, 120, 560); g.addColorStop(0, 'rgba(255,190,110,.28)'); g.addColorStop(1, 'rgba(255,150,80,0)'); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
    for (const p of this.parts) {
      if (s.rain) { const y = (p.y + t * 1500 * p.z) % (H + 60) - 60, x = (p.x + W * 2 - y * .12) % W; c.strokeStyle = `rgba(200,220,255,${.28 * p.z})`; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6 * p.z, y + 48 * p.z); c.stroke(); }
      else { const y = (p.y - t * 22 * p.z + H * 9) % H, x = p.x + Math.sin(t * .6 + p.p) * 26; c.fillStyle = `rgba(255,226,180,${(.16 + .16 * Math.sin(t * 1.4 + p.p)) * p.z})`; c.beginPath(); c.arc(x, y, 2.6 * p.z + .6, 0, 7); c.fill(); }
    }
    const v = c.createRadialGradient(W / 2, H * .42, H * .3, W / 2, H / 2, H * .72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,0,4,.66)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    c.save(); c.translate(-Math.random() * 180, -Math.random() * 180); c.fillStyle = c.createPattern(this.grain, 'repeat'); c.fillRect(0, 0, W + 180, H + 180); c.restore();
    if (s.kind === 'scene') this.sub(s, t); else this.title(s, t);
  }
  wrap(text, font, max) { const c = this.c; c.font = font; const out = []; let l = ''; for (const w of String(text).split(/\s+/)) { const n = l ? l + ' ' + w : w; if (c.measureText(n).width > max && l) { out.push(l); l = w; } else l = n; } if (l) out.push(l); return out; }
  sub(s, t) {
    const c = this.c; let fs = 42, ls; do { ls = this.wrap(s.text, `600 ${fs}px Golos,sans-serif`, W - 110); fs -= 2; } while (ls.length > 6 && fs > 26); fs += 2;
    const lh = fs * 1.27, top = H - 118 - ls.length * lh, g = c.createLinearGradient(0, top - 190, 0, H); g.addColorStop(0, 'rgba(16,1,6,0)'); g.addColorStop(.45, 'rgba(16,1,6,.78)'); g.addColorStop(1, 'rgba(16,1,6,.93)'); c.fillStyle = g; c.fillRect(0, top - 190, W, H);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    if (s.name) { c.font = '400 40px Oran,Georgia,serif'; c.fillStyle = '#f5b942'; c.globalAlpha = Math.min(1, t / .5); c.fillText(s.name, W / 2, top - 28); c.globalAlpha = 1; }
    let k = 0; const speed = 9; c.fillStyle = '#fff6e6';
    ls.forEach((l, li) => {
      c.font = `600 ${fs}px Golos,sans-serif`; let x = (W - c.measureText(l).width) / 2; c.textAlign = 'left';
      for (const w of l.split(' ')) { const a = Math.max(0, Math.min(1, (t - .25) * speed * .6 - k * .32)); c.globalAlpha = a; c.fillText(w, x, top + lh * (li + .8) + (1 - a) * 14); x += c.measureText(w + ' ').width; k++; }
      c.globalAlpha = 1;
    });
  }
  title(s, t) {
    const c = this.c, a = Math.min(1, t / .7); c.fillStyle = `rgba(16,1,6,${.5 * a})`; c.fillRect(0, 0, W, H); c.globalAlpha = a; c.textAlign = 'center';
    if (s.kind === 'title') {
      c.fillStyle = '#f5b942'; c.font = '600 32px Golos,sans-serif'; c.fillText(s.over || '', W / 2, H * .36);
      const ls = this.wrap(s.text, '400 92px Oran,Georgia,serif', W - 90); c.fillStyle = '#fff1d8'; ls.forEach((l, i) => c.fillText(l, W / 2, H * .36 + 112 + i * 96 + (1 - a) * 24));
      if (s.under) { c.font = '500 34px Golos,sans-serif'; c.fillStyle = '#ffdcc0'; this.wrap(s.under, c.font, W - 120).forEach((l, i) => c.fillText(l, W / 2, H * .36 + 150 + ls.length * 96 + i * 44)); }
    } else {
      let y = H * .86 - Math.min(t, 6) * 105;
      for (const [r, n] of s.credits) { c.fillStyle = '#f5b942'; c.font = '500 30px Golos,sans-serif'; c.fillText(r, W / 2, y); c.fillStyle = '#fff1d8'; const ls = this.wrap(n, '400 62px Oran,Georgia,serif', W - 90); ls.forEach((l, i) => c.fillText(l, W / 2, y + 66 + i * 64)); y += 110 + ls.length * 64; }
    }
    c.globalAlpha = 1;
  }
}
