// Vehicles, road, fire and signs are drawn here in code. People and horses come from img/.
const Art = (() => {
const TAU = Math.PI * 2, LINE = '#17131f';
let px = 2; const cache = {};
function sprite(key, w, h, draw) { // origin: bottom centre, 4 units above the edge
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = Math.ceil(w * px); c.height = Math.ceil(h * px);
  const g = c.getContext('2d'); g.scale(px, px); g.translate(w / 2, h - 4); g.lineJoin = g.lineCap = 'round'; draw(g);
  return cache[key] = { c, w, h };
}
const put = (g, s, x, y, flip) => { if (flip) { g.save(); g.translate(x, y); g.scale(-1, 1); g.drawImage(s.c, -s.w / 2, -s.h + 4, s.w, s.h); g.restore(); } else g.drawImage(s.c, x - s.w / 2, y - s.h + 4, s.w, s.h); };
const shape = (g, fill, f, lw = 1.1) => { g.beginPath(); f(g); g.fillStyle = fill; g.lineWidth = lw; g.strokeStyle = LINE; g.stroke(); g.fill(); };
const limb = (g, col, w, ...p) => { for (const [c, k] of [[LINE, w + 1.6], [col, w]]) { g.strokeStyle = c; g.lineWidth = k; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); } };
const dot = (g, col, x, y, r) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

// People are pictures: img/*.webp, 4 px per unit, frames of 30x40 units with the feet 4 above the edge. Columns: stand, walk, fist up, arms up.
const IMG = {}, SIDES = ['left', 'right'], LOOKS = 8; let side = 'left';
const load = Promise.all([...SIDES, 'crew', 'horse'].map(n => { const i = IMG[n] = new Image(); i.src = `img/${n}.webp`; return i.decode().catch(() => {}); }));
const cut = (g, n, row, col, w = 30, h = 40, z = 1.15) => { const i = IMG[n]; if (i.naturalWidth) g.drawImage(i, col * w * 4, row * h * 4, w * 4, h * 4, -w / 2 * z, (4 - h) * z, w * z, h * z); };
const COL = [0, 1, 0, 3, 2];
const camp = other => other ? SIDES[+(side === 'left')] : side; // the rival group comes from the other side
const person = (g, i, pose, mad, other) => cut(g, camp(other), i % LOOKS, !mad && pose === 4 ? 0 : COL[pose]); // a quiet person never raises a fist
const cop = (g, pose, who = 0) => cut(g, 'crew', who & 1, COL[pose]), hood = (g, pose) => cut(g, 'crew', 2, COL[pose]), kid = (g, pose) => cut(g, 'crew', 3, COL[pose]);
const horse = (g, f) => cut(g, 'horse', 0, f, 62, 56, 1);
function shield(g) {
  g.fillStyle = '#cfeaffa0'; g.strokeStyle = '#eef8ff'; g.lineWidth = 1.3; g.beginPath(); g.roundRect(-6.2, -15, 12.4, 15.5, 3); g.fill(); g.strokeStyle = LINE; g.lineWidth = 2.2; g.stroke(); g.strokeStyle = '#f3faff'; g.lineWidth = 1; g.stroke();
  g.fillStyle = '#1d4fae'; g.fillRect(-5, -10, 10, 3.8); g.fillStyle = '#fff'; g.fillRect(-3.6, -8.6, 7.2, 1); g.fillStyle = '#fff8'; g.beginPath(); g.moveTo(-4.4, -13.6); g.lineTo(-1.4, -13.6); g.lineTo(-4.4, -4); g.fill();
}
// Vehicles are "sprite stacks": thin slices piled up, so one drawing works from every angle.
function vehicle(key, o) {
  if (cache[key]) return cache[key];
  const { l, w, h, wall, roof, stripe, cab = 0, top } = o, out = [];
  for (let i = 0; i <= h; i++) {
    const c = document.createElement('canvas'), S = px, cw = l + 8, ch = w + 8; c.width = Math.ceil(cw * S); c.height = Math.ceil(ch * S);
    const g = c.getContext('2d'); g.scale(S, S); g.translate(cw / 2, ch / 2);
    const box = (x0, x1, y, col, r = 3) => { g.fillStyle = col; g.beginPath(); g.roundRect(x0, -y, x1 - x0, y * 2, r); g.fill(); };
    const L2 = l / 2, W2 = w / 2, cabH = cab ? h - 3 : h;
    if (i < 4) { box(-L2 + 1, L2 - 1, W2 - 2, '#1b1824', 1); g.fillStyle = '#0c0a11'; for (const x of cab ? [-L2 + 9, -L2 + 19, L2 - 11] : [-L2 + 8, L2 - 9]) for (const s of [-1, 1]) { g.beginPath(); g.roundRect(x - 5, s * W2 - 2.4, 10, 4.8, 1.5); g.fill(); } }
    else {
      const t = (i - 4) / h, sh = i === h || (cab && i === cabH);
      const wl = stripe && i >= h * .42 && i <= h * .6 ? stripe : wall;
      if (cab) { if (i <= h) box(-L2, L2 - cab - 2, W2, i === h ? roof : wl); if (i <= cabH) box(L2 - cab, L2, W2 - .5, i === cabH ? roof : wl, 4); }
      else if (i < h * .62) box(-L2, L2, W2, wl, 4); else box(-L2 + l * .16, L2 - l * .2, W2 - 1.4, i === h ? roof : '#1d2438', 4);
      if (cab && i > cabH * .52 && i < cabH - 1) { g.fillStyle = '#1c2a44'; g.fillRect(L2 - 3.4, -W2 + 2.4, 3.6, w - 4.8); g.fillRect(L2 - cab + 3, -W2 - .1, cab - 8, 1.6); g.fillRect(L2 - cab + 3, W2 - 1.5, cab - 8, 1.6); }
      if (i === 5 || i === 6) { g.fillStyle = '#fff6cf'; for (const s of [-1, 1]) g.fillRect(L2 - 1.6, s * (W2 - 4.5) - 1.8, 2.2, 3.6); g.fillStyle = '#ff3b30'; for (const s of [-1, 1]) g.fillRect(-L2 - .4, s * (W2 - 4) - 1.6, 1.8, 3.2); }
      if (!sh) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(16,12,30,${.42 - t * .34})`; g.fillRect(-cw, -ch, cw * 2, ch * 2); }
      if (i === h && top) top(g);
    }
    out.push(c);
  }
  return cache[key] = { out, l: l + 8, w: w + 8, h };
}
function stack(g, v, x, y, a) { v.out.forEach((c, i) => { g.save(); g.translate(x, y - i); g.rotate(a); g.drawImage(c, -v.l / 2, -v.w / 2, v.l, v.w); g.restore(); }); }
const label = (g, t, x, y, s, col, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.font = `800 ${s}px Assistant,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(t, 0, 0); g.restore(); };
const truck = () => vehicle('truck', { l: 64, w: 30, h: 22, wall: '#e6eaf2', roof: '#fbfcff', stripe: '#1c55c0', cab: 19, top(g) { g.strokeStyle = '#b9c2d3'; g.lineWidth = 1; g.strokeRect(-28, -11, 34, 22); g.fillStyle = '#cfd6e4'; g.fillRect(-26, -9, 8, 18); label(g, 'משטרה', -9, 0, 7.5, '#1c55c0', Math.PI / 2); } });
const turret = () => vehicle('turret', { l: 14, w: 12, h: 5, wall: '#4a5570', roof: '#7f8cab' });
const van = () => vehicle('van', { l: 48, w: 24, h: 18, wall: '#e6eaf2', roof: '#fbfcff', stripe: '#1c55c0' });
const amb = () => vehicle('amb', { l: 50, w: 24, h: 20, wall: '#fbfbfb', roof: '#ffffff', stripe: '#e0322b', cab: 13, top(g) { g.strokeStyle = '#e0322b'; g.lineWidth = 1.8; for (const s of [0, Math.PI]) { g.save(); g.translate(-7, 0); g.rotate(s); g.beginPath(); g.moveTo(0, -7); g.lineTo(6, 3.5); g.lineTo(-6, 3.5); g.closePath(); g.stroke(); g.restore(); } } });
const CARS = ['#d9dde6', '#c43d34', '#2f67b8', '#2a2a33', '#e7b93a', '#7d8794'];
const car = i => vehicle('car' + i, { l: 38, w: 19, h: 12, wall: CARS[i], roof: CARS[i] });

function drop(g, x, y, k) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - 7 * k); g.bezierCurveTo(x + 6 * k, y, x + 5 * k, y + 6 * k, x, y + 6 * k); g.bezierCurveTo(x - 5 * k, y + 6 * k, x - 6 * k, y, x, y - 7 * k); g.fill(); }
function cuffs(g, x, y) { g.strokeStyle = '#17131f'; g.lineWidth = 3; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * 6.2, y + 2, 4.6, 0, TAU); g.stroke(); } g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 4, y - 3.4); g.quadraticCurveTo(x, y - 9, x + 4, y - 3.4); g.stroke(); }
const SIGNS = { left: [['די!', 11], ['די כבר', 7], ['עד מתי?', 5.8], ['לא!', 11], ['אין חניה', 5.4]], right: [['די!', 11], ['נו באמת', 5.4], ['עד מתי?', 5.8], ['כן!', 11], ['חם פה', 7.4]] };
function sign(g, i, other) { const [t, size] = SIGNS[camp(other)][i]; limb(g, '#a9784a', 1.4, 0, 0, 0, -12); shape(g, ['#fffdf5', '#ffe27a', '#fffdf5'][i % 3], g => g.roundRect(-11, -25, 22, 14, 1.5)); label(g, t, 0, -17.6, size, i % 2 ? '#c3271d' : '#1d1829'); }
function flag(g, x, y, t) { // plain national flag, waved by every camp in every Israeli protest
  g.strokeStyle = LINE; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 27); g.stroke();
  const wv = u => Math.sin(t * 5 + u * .42 + x) * 1.5 * (u / 18), band = (a, b, c) => { g.fillStyle = c; g.beginPath(); for (let u = 0; u <= 20; u += 4) g.lineTo(x + u, y - 27 + a + wv(u)); for (let u = 20; u >= 0; u -= 4) g.lineTo(x + u, y - 27 + b + wv(u)); g.fill(); };
  band(-.7, 14.7, LINE); band(0, 14, '#fff'); band(1.6, 3.8, '#1f5fd0'); band(10.2, 12.4, '#1f5fd0');
  g.strokeStyle = '#1f5fd0'; g.lineWidth = .8; const cx = x + 10, cy = y - 20 + wv(10); for (const s of [1, -1]) { g.beginPath(); for (let k = 0; k < 4; k++) g.lineTo(cx + Math.sin(k * TAU / 3) * 2.9, cy - Math.cos(k * TAU / 3) * 2.9 * s); g.stroke(); }
}
function fire(g, x, y, hp, t) {
  const k = .45 + hp / 180; for (const [a, b] of [[-11, 3], [11, 2], [0, 5]]) { limb(g, '#5a3a24', 4, x - a, y + 2, x + a * .6, y - b); }
  for (const [c, r, o] of [['#e8391c', 1, 0], ['#ff8a1f', .72, 1.7], ['#ffd84a', .44, 3.1]]) {
    g.fillStyle = c; g.beginPath(); const w = 13 * r * k, h = 34 * r * k; g.moveTo(x - w, y);
    for (let i = 0; i <= 4; i++) { const u = i / 4, fx = x - w + u * 2 * w, top = h * (.5 + .5 * Math.sin(u * Math.PI)) * (.8 + .28 * Math.sin(t * 11 + i * 2.1 + o + x)); g.quadraticCurveTo(fx - w * .28, y - top * .5, fx + Math.sin(t * 8 + i + o) * 2, y - top); g.quadraticCurveTo(fx + w * .18, y - top * .42, fx + w * .25, y - h * .22); }
    g.lineTo(x + w, y); g.quadraticCurveTo(x, y + 6 * r, x - w, y); g.fill();
  }
}

function ground(g, x0, y0, x1, y1) {
  let sd = 7; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  rect('#5b5548', x0, y0, x1 - x0, y1 - y0);
  // railway on the left
  rect('#857b6c', -62, y0, 112, y1 - y0); for (let i = 0; i < 900; i++) rect(R() < .5 ? '#6f665a' : '#9d9383', -62 + R() * 112, y0 + R() * (y1 - y0), 1.6, 1.6);
  for (const tx of [-34, 14]) { for (let y = Math.floor(y0 / 11) * 11; y < y1; y += 11) rect('#5d4433', tx - 15, y, 30, 4.4); for (const s of [-9, 9]) { rect('#3b3a44', tx + s - 1.8, y0, 3.6, y1 - y0); rect('#c9ced8', tx + s - .8, y0, 1.5, y1 - y0); } }
  // road
  rect('#7b7686', 50, y0, 380, y1 - y0);
  for (let i = 0; i < 2600; i++) rect(R() < .5 ? '#ffffff0d' : '#0000001a', 50 + R() * 380, y0 + R() * (y1 - y0), 1 + R() * 2.4, 1 + R() * 2.4);
  for (let i = 0; i < 9; i++) { g.fillStyle = '#0000001c'; g.beginPath(); g.ellipse(70 + R() * 340, y0 + R() * (y1 - y0), 12 + R() * 26, 6 + R() * 12, R(), 0, TAU); g.fill(); }
  g.strokeStyle = '#4e4a58'; g.lineWidth = 1; for (let i = 0; i < 12; i++) { let x = 70 + R() * 340, y = y0 + R() * (y1 - y0); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x += (R() - .5) * 20, y += R() * 13); g.stroke(); }
  for (const x of [146, 240, 334]) for (let y = Math.floor(y0 / 46) * 46; y < y1; y += 46) rect('#f2f0ea', x - 1.6, y, 3.2, 24);
  rect('#f2c21c', 60, y0, 3.6, y1 - y0); rect('#f2c21c', 416.4, y0, 3.6, y1 - y0);
  for (const [x, y] of [[99, 520], [287, 520], [193, 240], [381, 240]]) { g.fillStyle = '#f2f0ea'; g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 8, y - 8); g.lineTo(x + 2.2, y - 8); g.lineTo(x + 2.2, y + 20); g.lineTo(x - 2.2, y + 20); g.lineTo(x - 2.2, y - 8); g.lineTo(x - 8, y - 8); g.fill(); }
  // guard rail and wall
  rect('#0004', 50, y0, 6, y1 - y0); rect('#d8dbe2', 43, y0, 5, y1 - y0); rect('#8d919d', 48, y0, 2, y1 - y0); for (let y = y0; y < y1; y += 24) rect('#5e616c', 42, y, 9, 3);
  rect('#b3a892', 432, y0, 80, y1 - y0); for (let y = Math.floor(y0 / 30) * 30; y < y1; y += 30) rect('#9b907b', 446, y, 66, 1.4);
  rect('#d6cbb4', 432, y0, 9, y1 - y0); rect('#8f8570', 441, y0, 4, y1 - y0);
  for (let y = Math.floor(y0 / 120) * 120 + 40; y < y1; y += 120) { g.fillStyle = '#0003'; g.beginPath(); g.ellipse(486, y + 10, 24, 13, 0, 0, TAU); g.fill(); for (const [a, b, r, c] of [[-7, 2, 14, '#35633a'], [8, 0, 15, '#3f7545'], [0, -9, 14, '#54904f']]) dot(g, c, 482 + a, y + b, r); }
  // city, with solar water heaters on the roofs
  const block = (x, y, w, h) => {
    const c = ['#cfc4ae', '#d9d2c4', '#b8b2ab', '#c9b79c', '#a9a7b4'][R() * 5 | 0], f = 46; rect('#0005', x + 6, y + 8, w, h + f); rect(c, x, y, w, h); g.strokeStyle = '#0003'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    rect('#0002', x, y + h, w, f); g.fillStyle = c; g.globalAlpha = .6; g.fillRect(x, y + h, w, f); g.globalAlpha = 1; rect('#1d182c73', x, y + h, w, f);
    for (let a = x + 8; a < x + w - 12; a += 17) for (let b = y + h + 7; b < y + h + f - 12; b += 19) rect(R() < .42 ? '#ffd98a' : '#2c2940', a, b, 9, 11);
    for (let i = 0; i < 3; i++) { const a = x + 14 + R() * (w - 50), b = y + 14 + R() * (h - 40); rect('#2f4d7c', a, b + 7, 22, 12); g.fillStyle = '#fafafa'; g.beginPath(); g.roundRect(a - 1, b, 24, 7, 3.5); g.fill(); }
  };
  for (let x = 520; x < x1; x += 138) for (let y = Math.floor(y0 / 176) * 176; y < y1; y += 176) block(x, y + R() * 14, 110 + R() * 14, 104 + R() * 12);
  for (let x = -200; x > x0 - 140; x -= 138) for (let y = Math.floor(y0 / 176) * 176 - 70; y < y1; y += 176) block(x, y + R() * 14, 110 + R() * 14, 104 + R() * 12);
  // hydrants: painted bay on the asphalt
  for (const [x, y] of Sim.HYDRANTS) { g.strokeStyle = '#4db8ff'; g.lineWidth = 3; g.setLineDash([9, 7]); g.beginPath(); g.ellipse(x, y, 40, 34, 0, 0, TAU); g.stroke(); g.setLineDash([]); g.fillStyle = '#4db8ff30'; g.fill(); }
  stack(g, van(), 110, 726, -.25); stack(g, van(), 372, 728, -2.9);
}
function hydrant(g) { shape(g, '#d8281e', g => g.roundRect(-4.5, -16, 9, 16, 2)); shape(g, '#d8281e', g => { g.arc(0, -16, 5.4, Math.PI, TAU); g.closePath(); }); shape(g, '#ffcb1f', g => g.rect(-8, -12.5, 16, 4)); }
function bridge(g, x0, x1) {
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const gr = g.createLinearGradient(0, 26, 0, 52); gr.addColorStop(0, '#000a'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.fillRect(x0, 26, x1 - x0, 26);
  rect('#8b8794', x0, -34, x1 - x0, 34); rect('#a9a5b1', x0, -2, x1 - x0, 28); rect('#777381', x0, 21, x1 - x0, 5); rect('#d5d2db', x0, -7, x1 - x0, 5); rect('#d5d2db', x0, -38, x1 - x0, 5);
  for (let x = Math.floor(x0 / 60) * 60; x < x1; x += 60) rect('#8b8794', x, 0, 1.5, 22);
  for (const [x, w, a, b] of [[88, 132, 'השלום', '1'], [262, 132, 'ירושלים', '431']]) { g.fillStyle = '#0b5cb0'; g.beginPath(); g.roundRect(x, -6, w, 34, 4); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 2.5, -3.5, w - 5, 29, 3); g.stroke(); label(g, a, x + w * .6, 11.6, 19, '#fff'); g.lineWidth = 1.6; g.beginPath(); g.roundRect(x + 9, 2, 32, 18, 3); g.stroke(); label(g, b, x + 25, 11.8, 14, '#fff'); }
}
return { drop, cuffs, TAU, LOOKS, sprite, put, limb, dot, label, person, hood, cop, kid, shield, horse, load, SIDES, get side() { return side; }, set side(v) { side = v; this.reset(px); }, truck, turret, van, amb, car, CARS, stack, sign, flag, fire, ground, bridge, hydrant, reset(p) { px = p; for (const k in cache) delete cache[k]; } };
})();
