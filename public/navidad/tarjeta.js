(() => {
'use strict';
const q = new URLSearchParams(location.search);
const CAPTURE = q.has('capture'), PRINT = q.has('print');
const REDUCED = !CAPTURE && !PRINT && matchMedia('(prefers-reduced-motion: reduce)').matches;
if (CAPTURE) document.body.classList.add('capture');
if (PRINT) document.body.classList.add('print');

const $ = id => document.getElementById(id);
const card = $('card'), cv = $('sky'), ctx = cv.getContext('2d');
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ease = v => 1 - Math.pow(1 - clamp(v), 3);
const TAU = Math.PI * 2;

// seeded random so every render (web, video, PDF) looks the same
let seed = 20261225;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- words ----------
const words = [];
document.querySelectorAll('.reveal').forEach(p => {
  const parts = p.textContent.trim().split(/(?<= )/);
  p.textContent = '';
  parts.forEach((part, i) => {
    const s = document.createElement('span'); s.className = 'w'; s.textContent = part; p.appendChild(s);
    words.push({ el: s, at: +p.dataset.at + i * 0.085 });
  });
});

// ---------- scene data ----------
const TREE = { cx: 216, top: 54, h: 198, r: 100 };
const sprite = color => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff6da'); gr.addColorStop(.16, color); gr.addColorStop(.36, color + '66'); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
};
const SPR = { gold: sprite('#fbe39b'), deep: sprite('#d4a94a'), leaf: sprite('#4fa57c'), pine: sprite('#2f7d63'),
  white: sprite('#ffd98a'), red: sprite('#e0525c') };

const radiusAt = h => TREE.r * (0.05 + 0.95 * h) * (0.66 + 0.34 * ((h * 6.2) % 1));
const leaves = [];
for (let i = 0; i < 2300; i++) {
  const h = Math.pow(rnd(), 0.62), k = rnd();
  leaves.push({ h, th: rnd() * TAU, rad: radiusAt(h) * (0.45 + 0.55 * Math.sqrt(rnd())),
    s: k < .9 ? 4 + rnd() * 4.5 : 8 + rnd() * 4,
    c: k < .34 ? SPR.leaf : k < .56 ? SPR.pine : k < .76 ? SPR.deep : k < .92 ? SPR.gold : SPR.white,
    d: 0.25 + (1 - h) * 1.7 + rnd() * 0.5, ph: rnd() * TAU,
    fx: (rnd() - .5) * 520, fy: 200 + rnd() * 420 });
}
for (let i = 0; i < 230; i++) {               // spiral garland
  const h = i / 230;
  leaves.push({ h, th: h * 4.6 * TAU, rad: radiusAt(h) * 0.35 + TREE.r * h * 0.66, s: 6.5, c: SPR.gold,
    d: 1.6 + h * 1.5, ph: i * 0.35, fx: (rnd() - .5) * 300, fy: 200 + rnd() * 200, glow: true });
}
for (let i = 0; i < 30; i++) {                // baubles
  const h = 0.16 + 0.82 * (i / 30);
  leaves.push({ h, th: i * 2.39996, rad: radiusAt(h) * 0.98, s: 13, c: i % 3 === 0 ? SPR.red : i % 3 === 1 ? SPR.gold : SPR.white,
    d: 2.3 + rnd() * 0.9, ph: rnd() * TAU, fx: (rnd() - .5) * 200, fy: 240, glow: true });
}
const stars = Array.from({ length: 70 }, () => ({ x: -500 + rnd() * 1432, y: -100 + rnd() * 968, r: .35 + rnd() * .95, ph: rnd() * TAU, f: .6 + rnd() * 1.6 }));

function burst(x, y, n, speed) {
  return { x, y, p: Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + rnd() * .25, v: speed * (.45 + rnd() * .55), c: rnd() < .7 ? SPR.gold : SPR.white, s: 4 + rnd() * 4 })) };
}
const SHOWS = [[12.6, 70, 112], [13.3, 366, 90], [14.1, 88, 168], [15.0, 346, 160], [15.9, 80, 80], [16.6, 358, 130]]
  .map(([at, x, y]) => ({ at, ...burst(x, y, 54, 66) }));
let taps = [];

// ---------- view ----------
let u = 1, ox = 0, oy = 0, dpr = 1, W = 432, H = 768;
function resize() {
  const r = card.getBoundingClientRect();
  u = r.width / 432;
  if (PRINT) { dpr = 4; ox = oy = 0; W = 432; H = 768; }
  else { dpr = Math.min(devicePixelRatio || 1, CAPTURE ? 3 : 2); ox = r.left; oy = r.top; W = innerWidth; H = innerHeight; }
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}

let spinExtra = 0, spinVel = 0, lean = 0, leanTarget = 0;

function dot(img, x, y, s, a) { if (a <= 0.01) return; ctx.globalAlpha = a > 1 ? 1 : a; ctx.drawImage(img, x - s / 2, y - s / 2, s, s); }

function drawFire(b, age) {
  if (age < 0 || age > 2.1) return;
  const k = 1 - Math.exp(-age * 2.6), fade = 1 - clamp((age - .5) / 1.6);
  for (const p of b.p) {
    for (let j = 0; j < 4; j++) {             // short trail
      const kk = 1 - Math.exp(-Math.max(0, age - j * .05) * 2.6);
      const d = p.v * (j ? kk : k);
      dot(p.c, b.x + Math.cos(p.a) * d, b.y + Math.sin(p.a) * d + 22 * age * age, p.s * (1 - j * .2), fade * (1 - j * .25));
    }
  }
}

function draw(t, clock) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * ox, dpr * oy);
  ctx.globalCompositeOperation = 'lighter';

  for (const s of stars) {
    ctx.globalAlpha = .18 + .42 * (0.5 + 0.5 * Math.sin(clock * s.f + s.ph));
    const R = s.r * 2.8, m = R * .16; ctx.fillStyle = '#e8c468'; ctx.beginPath(); ctx.moveTo(s.x, s.y - R); ctx.lineTo(s.x + m, s.y - m); ctx.lineTo(s.x + R, s.y); ctx.lineTo(s.x + m, s.y + m); ctx.lineTo(s.x, s.y + R); ctx.lineTo(s.x - m, s.y + m); ctx.lineTo(s.x - R, s.y); ctx.lineTo(s.x - m, s.y - m); ctx.fill();
  }

  const { cx, top, h: th } = TREE;
  // ground glow
  const g = ease((t - .6) / 2.4);
  if (g > 0) {
    ctx.save(); ctx.translate(cx, top + th + 8); ctx.scale(1, .16);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 130);
    gr.addColorStop(0, `rgba(251,227,155,${.34 * g})`); gr.addColorStop(1, 'rgba(251,227,155,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 130, 0, TAU); ctx.fill(); ctx.restore();
  }

  // tree
  const rot = clock * .32 + spinExtra;
  for (const p of leaves) {
    const e = ease((t - p.d) / 1.5);
    if (e <= 0) continue;
    const a = p.th + rot, z = Math.sin(a) * p.rad, sc = 1 + z / 520;
    let x = cx + Math.cos(a) * p.rad * sc + lean * (1 - p.h) * 9;
    let y = top + p.h * th + z * .13;
    if (e < 1) {
      const sw = (1 - e) * 2.4;
      x += p.fx * (1 - e) * Math.cos(sw); y += p.fy * (1 - e) + Math.sin(sw * 2) * 24 * (1 - e);
    }
    const depth = .42 + .58 * (z / (TREE.r * 1.1) * .5 + .5);
    const tw = p.glow ? .72 + .28 * Math.sin(clock * 3.2 - p.ph) : .84 + .16 * Math.sin(clock * 1.7 + p.ph);
    dot(p.c, x, y, p.s * sc * .9, depth * tw * Math.min(1, e * 1.6) * .82);
  }

  // top star
  const se = clamp((t - 3.1) / .7);
  if (se > 0) {
    const sx = cx + lean * 9, sy = top - 6, pop = 1 + Math.sin(se * Math.PI) * .7, flare = Math.max(0, 1 - Math.abs(t - 3.7) / .9);
    dot(SPR.gold, sx, sy, (58 + 90 * flare + 5 * Math.sin(clock * 2)) * ease(se), .8 * se);
    ctx.save(); ctx.translate(sx, sy);
    ctx.strokeStyle = '#fbe39b'; ctx.lineWidth = .7;
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + clock * .12, len = (i % 2 ? 17 : 30) * ease(se) * (1 + flare);
      ctx.globalAlpha = .5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = se; ctx.fillStyle = '#ffefb8'; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 4.6 : 11.5) * ease(se) * pop;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
  }

  for (const b of SHOWS) {
    let age = t - b.at;
    if (!CAPTURE && !PRINT && age > 5) age = (t - b.at) % 6.5;   // keep celebrating on screen
    drawFire(b, age);
  }
  const now = performance.now() / 1000;
  taps = taps.filter(b => now - b.at < 2.1);
  for (const b of taps) drawFire(b, now - b.at);

  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// ---------- DOM reveal ----------
function rise(el, t, at, dur, dist = 8) {
  const e = ease((t - at) / dur);
  el.style.opacity = e;
  el.style.transform = e < 1 ? `translateY(calc(${(1 - e) * dist} * var(--u)))` : 'none';
}
const big = $('big'), small = $('small'), seal = $('seal'), rule = $('rule'), hint = $('hint');
function dom(t, clock) {
  for (const w of words) rise(w.el, t, w.at, .7);
  rise(rule, t, 9.2, .8, 0);
  const b = clamp((t - 11.0) / 1.7);                 // hand-written style wipe
  big.style.opacity = b > 0 ? 1 : 0;
  big.style.clipPath = b < 1 ? `inset(-30% ${(1 - b) * 100}% -30% 0)` : 'none';
  rise(small, t, 12.4, 1);
  const shine = `${100 - ((clock * 28) % 220 - 40)}% 0`;
  big.style.backgroundPosition = small.style.backgroundPosition = shine;
  rise(seal, t, 13.2, 1.2, 14);
  hint.style.opacity = Math.min(clamp((t - 15) / 1), clamp((22 - t) / 1)) * .9;
}

// ---------- music: "Noche de Paz" (F. Gruber, 1818, public domain) ----------
const BEAT = .54;
const N = { C3: 130.81, G2: 98, F2: 87.31, E3: 164.81, G3: 196, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33 };
const MELODY = 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:6';
const CHORDS = [['C3', 'E3', 'G3'], ['C3', 'E3', 'G3'], ['C3', 'E3', 'G3'], ['C3', 'E3', 'G3'], ['G2', 'B3', 'D4'], ['G2', 'B3', 'D4'], ['C3', 'E3', 'G3'], ['C3', 'E3', 'G3'], ['C3', 'E3', 'G3'], ['G2', 'B3', 'D4'], ['C3', 'E3', 'G3'], ['C3', 'E3', 'G3']];

function score(ac, dest, start) {
  const bus = ac.createGain(), echo = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
  echo.delayTime.value = .27; fb.gain.value = .33; wet.gain.value = .3;
  bus.connect(dest); bus.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(dest);
  const tone = (f, at, dur, vol, attack) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(.0001, at + dur);
    o.connect(g); g.connect(bus); o.start(at); o.stop(at + dur + .05);
  };
  let at = start;
  for (const item of MELODY.split(' ')) {             // music-box voice
    const [n, b] = item.split(':'), f = N[n], d = +b * BEAT;
    tone(f * 2, at, d + 1.5, .13, .006); tone(f * 4, at, d * .6 + .35, .028, .004);
    tone(f * 6.02, at, .28, .012, .003); tone(f, at, d + .8, .05, .02);
    at += d;
  }
  CHORDS.forEach((ch, i) => ch.forEach((n, j) => tone(N[n], start + i * 3 * BEAT + j * .09, 3 * BEAT + 1.2, j ? .022 : .05, .35)));
  return bus;
}

let ac = null, master = null, loopTimer = 0, soundOn = true;
function stopMusic() { clearTimeout(loopTimer); if (master) { master.disconnect(); master = null; } }
function playMusic() {
  stopMusic();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!soundOn || !AC) return;
  ac = ac || new AC(); ac.resume();
  master = ac.createGain(); master.gain.value = 2.4; master.connect(ac.destination);
  score(ac, master, ac.currentTime + .5);
  loopTimer = setTimeout(playMusic, (36 * BEAT + 3) * 1000);
}

// ---------- run ----------
const cover = $('cover');
let t0 = null;
const now = () => performance.now() / 1000;

function frame() {
  const clock = now();
  const t = REDUCED && t0 !== null ? 21 : t0 === null ? 0 : clock - t0;
  spinExtra += spinVel; spinVel *= .94; lean += (leanTarget - lean) * .05;
  draw(t, REDUCED ? 3 : clock);
  dom(t, REDUCED ? 3 : clock);
  requestAnimationFrame(frame);
}

function open() {
  cover.style.transition = 'opacity .9s, visibility .9s';
  cover.style.opacity = 0; cover.style.visibility = 'hidden';
  t0 = now() + .3; playMusic();
}
$('open').addEventListener('click', open);
$('replay').addEventListener('click', () => { t0 = now(); playMusic(); });
$('sound').addEventListener('click', e => {
  soundOn = !soundOn; e.currentTarget.setAttribute('aria-pressed', soundOn);
  soundOn ? playMusic() : stopMusic();
});
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

let down = null;
card.addEventListener('pointerdown', e => {
  if (e.target.closest('button') || t0 === null) return;
  down = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false };
});
addEventListener('pointermove', e => {
  leanTarget = (e.clientX / innerWidth - .5) * 2;
  if (!down) return;
  const dx = e.clientX - down.last; down.last = e.clientX;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
  spinVel += dx * .0007;
});
addEventListener('pointerup', e => {
  if (down && !down.moved) taps.push({ at: now(), ...burst((e.clientX - ox) / u, (e.clientY - oy) / u, 40, 60) });
  down = null;
});
addEventListener('pointercancel', () => down = null);
addEventListener('resize', resize);

document.fonts.ready.then(() => {
  resize();
  if (CAPTURE) {
    // video timeline: a short cover first (good thumbnail), then the scene
    window.__seek = T => {
      const c = 1 - clamp((T - 1.5) / .8);
      cover.style.opacity = c; cover.style.visibility = c > 0 ? 'visible' : 'hidden';
      const t = Math.max(0, T - 1.6);
      draw(t, T); dom(t, T);
    };
    __seek(0);
  } else if (PRINT) {
    dom(99, 0); hint.style.opacity = 0;
    big.style.backgroundPosition = small.style.backgroundPosition = '';
    draw(14.55, 6);
  } else {
    requestAnimationFrame(frame);
  }
  window.__ready = true;
});
})();
