{
const $ = q => document.querySelector(q), { W, H, L, R, K } = Sim, { TAU } = Art, cv = $('#c'), g = cv.getContext('2d');
const calmFx = matchMedia('(prefers-reduced-motion:reduce)').matches;
let s, mode = 'menu', paused = false, now = 0, view = {}, groundC, lightC = document.createElement('canvas'), lg = lightC.getContext('2d');
let parts = [], wet = [], pops = [], cars = [], shake = 0, flash = 0, told = {}, to = null, driveId = null, arm = null, drag = null, ghost = null, aim = { x: 240, y: 300 }, spray = false, keys = {};

// ---------- view
function resize() {
  const vw = innerWidth, vh = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), port = vh >= vw, play = mode !== 'menu';
  cv.width = vw * dpr; cv.height = vh * dpr;
  const top = port && play ? $('#hud').getBoundingClientRect().bottom - 6 : 0, bot = port && play ? $('#deck').offsetHeight - 6 : 0;
  const sc = port ? Math.min(vw / 436, (vh - top - bot) / 706) : vh / 740, k = Math.max(sc, port ? vw / 520 : 0);
  view = { vw, vh, dpr, sc: play ? sc : k, ox: 0, oy: 0 }; view.ox = (vw - W * view.sc) / 2; view.oy = play ? top + (vh - top - bot - 706 * view.sc) / 2 - (port ? 18 * view.sc : -10 * view.sc) : port ? 0 : 20;
  Art.reset(view.sc * dpr);
  view.x0 = -view.ox / view.sc; view.x1 = (vw - view.ox) / view.sc; view.y0 = -view.oy / view.sc; view.y1 = (vh - view.oy) / view.sc;
  groundC = document.createElement('canvas'); groundC.width = cv.width; groundC.height = cv.height; const q = groundC.getContext('2d'); world(q); Art.ground(q, view.x0 - 4, view.y0 - 4, view.x1 + 4, view.y1 + 4);
  lightC.width = Math.ceil(vw / 4); lightC.height = Math.ceil(vh / 4); icons();
}
const world = q => q.setTransform(view.sc * view.dpr, 0, 0, view.sc * view.dpr, view.ox * view.dpr, view.oy * view.dpr);
const toWorld = (x, y) => ({ x: (x - view.ox) / view.sc, y: (y - view.oy) / view.sc });

// ---------- sprites
const kid = p => Art.sprite('kid' + p, 30, 40, q => Art.kid(q, p));
const person = (i, p, m, o) => Art.sprite(`p${i}_${p}_${m}_${o}`, 36, 48, q => { Art.person(q, i, p, m, o); if (!m) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = '#4a4470'; q.globalAlpha = .2; q.fillRect(-20, -40, 40, 60); } }); // quiet people are muted so trouble stands out
const hood = p => Art.sprite('h' + p, 36, 48, q => Art.hood(q, p)), cop = (p, who = 0) => Art.sprite('c' + p + who, 36, 48, q => Art.cop(q, p, who));
const shield = () => Art.sprite('sh', 18, 24, Art.shield), horse = f => Art.sprite('ho' + f, 62, 56, q => Art.horse(q, f)), sign = (i, o) => Art.sprite('si' + i + !!o, 28, 34, q => Art.sign(q, i, o)), hyd = () => Art.sprite('hy', 22, 30, Art.hydrant);

// ---------- lights
const glowCache = {};
function glow(col) { if (glowCache[col]) return glowCache[col]; const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, col); r.addColorStop(.4, col + '88'); r.addColorStop(1, col + '00'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); return glowCache[col] = c; }
const lamp = (q, col, x, y, r, a = 1, sq = 1) => { q.globalAlpha = a; q.drawImage(glow(col), x - r, y - r * sq, r * 2, r * 2 * sq); };
function lights() {
  lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.globalAlpha = 1; lg.fillStyle = s.phase === 'won' ? '#8d84a4' : '#5f5788'; lg.fillRect(0, 0, lightC.width, lightC.height);
  lg.globalCompositeOperation = 'lighter'; const k = view.sc / 4; lg.setTransform(k, 0, 0, k, view.ox / 4, view.oy / 4);
  for (const y of [60, 250, 440, 630]) for (const x of [112, 368]) lamp(lg, '#ffd9a0', x, y, 165, .62, .85);
  for (let x = 560; x < view.x1 + 100; x += 200) for (let y = 40; y < H + 200; y += 230) { lamp(lg, '#ffd9a0', x, y, 170, .4); lamp(lg, '#ffd9a0', 480 - x - 120, y, 170, .4); }
  for (const f of s.shots) { const [x, y] = arc(f); lamp(lg, '#ff7ad0', x, y, 80, .9); }
  for (const f of s.fires) lamp(lg, '#ff9238', f.x, f.y, 120 + Math.sin(now * 13 + f.x) * 7, .5 + f.hp / 200);
  for (const p of s.people) if (p.ag && p.st === 'rile') lamp(lg, '#ff5a45', p.x, p.y - 14, 70, .8);
  const t = s.truck; for (const d of [60, 105]) lamp(lg, '#fff2cc', t.x + Math.cos(t.a) * d, t.y + Math.sin(t.a) * d, d * .7, .5);
  const b = calmFx ? .5 : .5 + .5 * Math.sin(now * 8); lamp(lg, '#3f7bff', t.x, t.y, 105, .55 * b + .15); lamp(lg, '#3f7bff', 110, 720, 100, .5 * (1 - b) + .1); lamp(lg, '#ff4a4a', 372, 722, 100, .5 * b);
  if (s.amb) { lamp(lg, '#ff4a4a', s.amb.x, s.amb.y, 120, .7 * b + .2); lamp(lg, '#fff2cc', s.amb.x, s.amb.y + 70, 70, .6); }
  for (const c of cars) lamp(lg, '#fff2cc', c.x, c.y + c.d * 48, 46, .7);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.drawImage(lightC, 0, 0, cv.width, cv.height); g.globalCompositeOperation = 'source-over';
}

// ---------- drawing
function drawPerson(p) {
  const t = now * 7 + p.id * 1.7, step = p.mv ? 1 + (Math.floor(t) & 1) : 0, i = p.id % Art.LOOKS, flip = p.dir < 0;
  if (p.ag) {
    if (p.st === 'held') { Art.put(g, hood(step), p.x, p.y, flip); Art.put(g, cop(step), p.x + 10, p.y + 1.5, flip); return; }
    const pose = p.stun > 0 ? 0 : p.st === 'rile' ? (Math.sin(t * .6) > 0 ? 3 : 4) : step, wob = p.stun > 0 ? Math.sin(now * 22) * 1.6 : 0;
    Art.put(g, hood(pose), p.x + wob, p.y, flip);
    if (p.st === 'rile' && p.stun <= 0) { const fx = p.x + (flip ? -7.6 : 7.6), fy = p.y - 26; Art.limb(g, '#c9271d', 1.7, fx, fy + 1, fx, fy - 6); if (Math.random() < .5) part({ x: fx, y: fy - 7, vx: (Math.random() - .5) * 8, vy: -20, r: 2.5, gr: 7, life: 1, col: '#ff8a7d', a: .3 }); }
    return;
  }
  const hot = p.h > K.hot, vio = p.h > K.violent, hop = hot && !p.mv ? Math.abs(Math.sin(t * .8)) * (vio ? 6 : 3) : p.mv ? 0 : Math.abs(Math.sin(t * .35)) * .8, y = p.y - hop;
  const pose = p.mv ? step : hot ? (Math.sin(t * .5 + i) > 0 ? 3 : 4) : p.scare > 0 ? 3 : p.amb > 0 ? 4 : (p.look * 97 % 1) < .22 && Math.sin(now * 1.3 + p.id) > .2 ? 4 : 0, pr = p.look * 1000 % 1, hand = flip ? -1 : 1;
  if (pr < .07 && !p.leave) Art.flag(g, p.x + 6 * hand, y - 7, now);
  Art.put(g, person(i, pose, hot ? 1 : 0, p.rv ? 1 : 0), p.x, y, flip);
  if (pr > .1 && pr < .2 && !p.leave) Art.put(g, sign(p.id % 5, p.rv), p.x + 4 * hand, y - 9);
  if (pr > .9 && !hot) { g.fillStyle = '#17131f'; g.fillRect(p.x + 5 * hand - 1.8, y - 14, 3.6, 5.6); g.fillStyle = '#dff2ff'; g.fillRect(p.x + 5 * hand - 1.1, y - 13.3, 2.2, 4.2); }
}
function drawSquad(q, list) {
  const back = Math.sin(q.a) < -.2, dx = Math.cos(q.a) * 7, dy = Math.sin(q.a) * 4;
  q.cops.forEach((c, j) => list.push([c.y, () => { const st = c.mv ? 1 + (Math.floor(now * 9 + c.x) & 1) : 0; Art.put(g, cop(st, j & 1), c.x, c.y, dx < 0); if (!q.out) Art.put(g, shield(), c.x + dx, c.y + (back ? 1.5 : dy + 1)); }]));
}
const oval = (x, y, r, col, sq = .42) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, TAU); g.fill(); };
const ring = (x, y, r, col, lw = 2, dash, sq = .85) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, TAU); g.stroke(); g.setLineDash([]); };
function part(p) { p.t = 0; parts.push(p); if (parts.length > 380) parts.shift(); }
const pop = (t, x, y, col = '#fff', big) => { x = Sim.clamp(x, 90, 390); while (pops.some(p => p.life < 1 && Math.abs(p.x - x) < 95 && Math.abs(p.y - y) < 25)) y -= 26; pops.push({ t, x, y, col, life: 0, big }); };

function draw() {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(groundC, 0, 0);
  const sh = shake * view.sc * view.dpr; world(g); if (sh > .2) g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  for (const w of wet) { g.globalAlpha = .3 * (1 - w.t / 12); oval(w.x, w.y, w.r, '#1b2b52', .62); g.globalAlpha = .16 * (1 - w.t / 12); oval(w.x - w.r * .2, w.y - w.r * .15, w.r * .45, '#bfe2ff', .4); } g.globalAlpha = 1;
  for (const z of s.zones) { const a = Math.min(.5, z.heat * .5); g.globalAlpha = a; g.drawImage(glow('#ff3a1f'), z.x - z.r * 1.5, z.y - z.r * 1.2, z.r * 3, z.r * 2.4); g.globalAlpha = 1; }
  for (const w of s.pud) { const a = 1 - w.t / 10; g.globalAlpha = .6 * Math.min(1, a * 2); oval(w.x, w.y, w.r, '#2b86d6', .7); g.globalAlpha = .9 * a; ring(w.x, w.y, w.r - 2, '#bfe8ff', 2, null, .7); } g.globalAlpha = 1;
  if (s.amb && mode === 'play') lane(s.amb);
  const list = [], ev = s.event;
  for (const p of s.people) if (p.rv) oval(p.x, p.y, 10, '#b36bffaa');
  for (const p of s.people) { oval(p.x, p.y, 6.4, p.h > K.violent && !p.ag ? '#ff3a1fcc' : p.h > K.hot && !p.ag ? '#ff8a3a99' : '#0006'); list.push([p.y, () => drawPerson(p)]); }
  for (const q of s.squads) { for (const c of q.cops) oval(c.x, c.y, 6.6, '#2f6bff88'); drawSquad(q, list); }
  for (const f of s.fires) { oval(f.x, f.y + 3, 17, '#0007'); list.push([f.y, () => Art.fire(g, f.x, f.y, f.hp, now)]); if (Math.random() < .22) part({ x: f.x, y: f.y - 24, vx: 5, vy: -26, r: 5, gr: 9, life: 2.2, col: '#2a2530', a: .3 }); }
  for (const [x, y] of Sim.HYDRANTS) list.push([y - 6, () => Art.put(g, hyd(), x + (x > 240 ? 22 : -20), y - 6)]);
  const t = s.truck; g.save(); g.translate(t.x + 4, t.y + 5); g.rotate(t.a); g.fillStyle = '#0007'; g.beginPath(); g.roundRect(-34, -17, 68, 34, 6); g.fill(); g.restore();
  if (t.jet) t.ja = Math.atan2(t.jet.y - t.y, t.jet.x - t.x); else if (spraying()) { const p = Sim.snap(s, aim), a = t.ja ?? t.a, d = Math.atan2(p.y - t.y, p.x - t.x) - a; t.ja = a + Math.atan2(Math.sin(d), Math.cos(d)) * .25; } const ja = t.ja ?? t.a;
  list.push([t.y + 10, () => { Art.stack(g, Art.truck(), t.x, t.y, t.a); const px = t.x + Math.cos(t.a) * 4, py = t.y + Math.sin(t.a) * 4 - 22; Art.stack(g, Art.turret(), px, py, ja); Art.limb(g, '#aab4c9', 3, px, py - 5, px + Math.cos(ja) * 15, py - 7 + Math.sin(ja) * 15); const b = calmFx || Math.sin(now * 8) > 0, lx = t.x + Math.cos(t.a) * 20, ly = t.y + Math.sin(t.a) * 20 - 20; for (const k of [-1, 1]) Art.dot(g, (k > 0) === b ? '#7fb4ff' : '#1b3f9b', lx - Math.sin(t.a) * 8 * k, ly + Math.cos(t.a) * 8 * k, 3); }]);
  if (s.amb) { const a = s.amb; list.push([a.y + 10, () => { oval(a.x + 3, a.y + 6, 18, '#0007', 1.3); Art.stack(g, Art.amb(), a.x, a.y, Math.PI / 2); const b = Math.sin(now * 9) > 0; for (const k of [-1, 1]) Art.dot(g, (k > 0) === b ? '#ff8d85' : '#a81d1a', a.x + k * 7, a.y - 5, 3); }]); }
  if (s.horses) { const h = s.horses; for (const k of [-1, 0, 1]) { const x = h.x - Math.sin(h.a) * 24 * k, y = h.y + Math.cos(h.a) * 24 * k + Math.abs(k) * 6; oval(x, y, 17, '#0006'); list.push([y, () => Art.put(g, horse(Math.floor(now * 12 + k) & 3), x, y - Math.abs(Math.sin(now * 14 + k)) * 3, Math.cos(h.a) < 0)]); } }
  for (const c of [ev && ev.k === 'car' ? ev : null, s.away]) if (c) list.push([c.y + 8, () => { oval(c.x + 3, c.y + 4, 15, '#0007', 1.5); Art.stack(g, Art.car(4), c.x, c.y, -Math.PI / 2); if (Math.sin(now * 9) > 0) for (const k of [-1, 1]) { Art.dot(g, '#ffb020', c.x + k * 7, c.y + 14, 2.4); Art.dot(g, '#ffb020', c.x + k * 7, c.y - 20, 2.4); } }]);
  if (ev && ev.k === 'child') {
    list.push([ev.y, () => { oval(ev.x, ev.y, 5, '#0007'); Art.put(g, kid(ev.st === 'follow' ? 1 + (Math.floor(now * 9) & 1) : 0), ev.x, ev.y - (ev.st === 'lost' ? Math.abs(Math.sin(now * 5)) * 2 : 0)); }]);
    list.push([ev.my, () => { oval(ev.mx, ev.my, 6.4, '#0007'); Art.put(g, person(1, Math.sin(now * 6) > 0 ? 3 : 4, 0), ev.mx, ev.my, ev.mx > 240); }]);
  }
  for (const c of cars) list.push([c.y, () => Art.stack(g, Art.car(c.i), c.x, c.y, c.d * Math.PI / 2)]);
  list.sort((a, b) => a[0] - b[0]); for (const e of list) e[1]();
  for (const p of parts) if (p.col === '#2a2530') puff(p);
  Art.bridge(g, view.x0 - 9, view.x1 + 9);
  lights(); world(g);
  // things that shine
  g.globalCompositeOperation = 'lighter'; for (const f of s.fires) lamp(g, '#ff7a22', f.x, f.y - 12, 40, .4); for (const p of s.people) if (p.ag && p.st === 'rile' && p.stun <= 0) lamp(g, '#ff4a35', p.x + (p.dir < 0 ? -7.6 : 7.6), p.y - 33, 17, .95); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  for (const p of parts) if (p.col !== '#2a2530') puff(p);
  water(); if (mode === 'play') rockets(); overlays();
  if (lesson.frozen()) spotlight(lesson.now);
  if (flash > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,255,255,${flash * (calmFx ? .15 : .4)})`; g.fillRect(0, 0, cv.width, cv.height); }
}
function spotlight(l) { // everything goes dark except the thing the lesson is about, and our own truck
  const [x, y, rad] = l.at(l.o), t = s.truck, p = Math.sin(now * 5) * 3; g.fillStyle = 'rgba(12,9,22,.74)'; g.beginPath(); g.rect(view.x0 - 9, view.y0 - 9, view.x1 - view.x0 + 18, view.y1 - view.y0 + 18);
  g.moveTo(x + rad, y); g.arc(x, y, rad, 0, TAU, true); if (Math.hypot(x - t.x, y - t.y) > rad + 44) { g.moveTo(t.x + 42, t.y - 6); g.arc(t.x, t.y - 6, 42, 0, TAU, true); } g.fill();
  g.strokeStyle = '#ffcb1f'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, rad + 3 + p, 0, TAU); g.stroke();
  const q = ghost || (l.k === 'stun' && { k: 'stun', x, y }); if (q) preview(q.k, q.x, q.y); // what is being dragged stays bright; the grenade also shows its two circles on the safe spot
}
function puff(p) { const u = p.t / p.life; g.globalAlpha = p.a * (1 - u); Art.dot(g, p.col, p.x, p.y - (p.z || 0), p.r + (p.gr || 0) * p.t); g.globalAlpha = 1; }
// one stream from the nozzle to each landing point, then a hop from there to the next angry person
function water() {
  const t = s.truck, j = t.jet, f = Math.min(1, t.fly); if (!f || !t.tr) return; const wide = s.up.wide, lw = wide ? 1.7 : s.up.twin ? .8 : 1;
  const line = (P, k) => { g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[13, '#8fd6ff30'], [7.5, wide ? '#a9e0ff80' : '#a9e0ffb0'], [3.4, wide ? '#ffffffa0' : '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (w < 5) { g.setLineDash([22, 7]); g.lineDashOffset = -now * 420; } g.stroke(); g.setLineDash([]); } };
  const splash = (x, y, a, rad, n) => { for (let i = 0; i < n; i++) { const v = Math.random(), b = a + (Math.random() - .5) * 2.2; part({ x: x + (Math.random() - .5) * rad * .8, y: y + (Math.random() - .5) * rad * .5, vx: Math.cos(b) * 70 * v, vy: Math.sin(b) * 46 * v, z: 2, vz: 60 + 60 * v, r: 1.4 + v * 1.6, life: .5, col: '#e4f6ff', a: .95 }); } };
  const ends = j ? j.ends : s.up.twin ? [Sim.flow(s, 1, -1), Sim.flow(s, 1, 1)] : [Sim.flow(s, 1, 0)];
  ends.forEach((e, i) => {
    const side = ends.length > 1 ? i * 2 - 1 : 0, a = Math.atan2(e.y - t.y, e.x - t.x), x = t.x + Math.cos(t.a) * 4 + Math.cos(a) * 16, y = t.y + Math.sin(t.a) * 4 - 29 + Math.sin(a) * 16; d = Math.hypot(e.x - x, e.y - y), P = [[x, y]]; for (let n = 1; n <= 18; n++) { const u = n / 18 * f, q = Sim.flow(s, u, side), v = 1 - u; P.push([q.x + (x - t.x) * v, q.y + (y - t.y) * v - Math.sin(u * Math.PI) * (12 + d * .05)]); } line(P, lw); if (!j) return splash(...P[18], a, 14, 2); splash(e.x, e.y, a, j.r, 4);
    if (Math.random() < .5) part({ x: e.x, y: e.y - 6, vx: Math.cos(a) * 22, vy: Math.sin(a) * 16 - 8, r: j.r * .27, gr: 26, life: .6, col: '#d9f1ff', a: .22 });
    if (Math.random() < .2) { wet.push({ x: e.x + (Math.random() - .5) * j.r * 1.3, y: e.y + (Math.random() - .5) * j.r, r: 11 + Math.random() * 14, t: 0 }); if (wet.length > 130) wet.shift(); }
  });
  if (j) for (const h of j.hops) { line(Array.from({ length: 9 }, (_, n) => { const u = n / 8; return [h.fx + (h.x - h.fx) * u, h.fy + (h.y - h.fy) * u - Math.sin(u * Math.PI) * 26]; }), .6); splash(h.x, h.y, Math.atan2(h.y - h.fy, h.x - h.fx), 24, 2); }
}
// fireworks aimed at the truck: the landing ring closes as the rocket arrives
const arc = f => [f.x + (f.tx - f.x) * f.t, f.y + (f.ty - f.y) * f.t - Math.sin(f.t * Math.PI) * 60];
function rockets() {
  for (const f of s.shots) {
    g.globalAlpha = .22; oval(f.tx, f.ty, K.fw.r, '#ff3a1f', .8); g.globalAlpha = 1; ring(f.tx, f.ty, K.fw.r, '#ff5436', 3.5, null, .8); ring(f.tx, f.ty, K.fw.r * (1.9 - f.t * .9), '#ffcb1f', 2.5, [8, 6], .8);
    const [x, y] = arc(f), [a, b] = arc({ ...f, t: Math.max(0, f.t - .04) }); Art.limb(g, '#ff7ad0', 3.4, a, b, x, y); g.globalCompositeOperation = 'lighter'; lamp(g, '#ff9ade', x, y, 24, .9); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 2; i++) part({ x: a, y: b, vx: (Math.random() - .5) * 40, vy: (Math.random() - .5) * 40, r: 1.8, life: .45, col: ['#ffd76a', '#ff9ade', '#fff'][i + (Math.random() * 2 | 0)], a: 1 });
  }
}
const txt = (t, x, y, sz, col, lw = 4) => { g.font = `700 ${sz}px Karantina,Assistant,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = '#17131f'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
function overlays() {
  for (const z of s.zones) { ring(z.x, z.y, z.r + 6, z.heat > .75 ? '#ff5436' : '#ffa03a', 2.4, [10, 7]); }
  for (const p of s.people) if (p.ag && p.hold > 0 && p.st !== 'held') { g.strokeStyle = '#7fe08a'; g.lineWidth = 3.4; g.beginPath(); g.arc(p.x, p.y - 34, 8, -TAU / 4, -TAU / 4 + TAU * Math.min(1, p.hold)); g.stroke(); }
  if (mode !== 'play') return drawPops();
  for (const q of s.squads) if (s.phase === 'play' && (q.m < 97 || q.out)) { g.fillStyle = '#17131f'; g.fillRect(q.x - 17, q.y - 42, 34, 6); g.fillStyle = q.out ? '#ffcb1f' : q.m < 40 ? '#ff5436' : '#7fe08a'; g.fillRect(q.x - 16, q.y - 41, 32 * q.m / 100, 4); }
  if (s.pa) { const u = now * 1.4 % 1; for (const k of [0, .33, .66]) ring(s.pa.x, s.pa.y, K.paR * ((u + k) % 1), `rgba(255,255,255,${.6 * (1 - (u + k) % 1)})`, 2.5); }
  const t = s.truck;
  if (s.up.shield && s.phase === 'play') { g.globalAlpha = t.net ? .25 : .9; ring(t.x, t.y - 6, 44, '#7fe0ff', t.net ? 1.5 : 3, t.net ? [4, 7] : null, .95); g.globalAlpha = 1; }
  if (s.phase === 'play') reticle();
  if (s.first && s.round === 1 && !s.caught) for (const p of s.people) if (p.ag && !p.seen) arrow(p.x, p.y - 34);
  if (t.jam > 0) txt('איי!', t.x, t.y - 62, 30, '#ff8a75');
  else if (s.shots.some(f => Math.hypot(f.tx - t.x, f.ty - t.y) < K.fw.r)) txt('זוזו!', t.x, t.y - 62, 34, '#ff8a75');
  if (t.jet) { for (const e of t.jet.ends) ring(e.x, e.y, t.jet.r, t.jet.calm > 2 ? '#ffcb1f' : '#fff', 3); if (t.jet.calm > 2) txt('לא אלה!', t.jet.x, t.jet.y - 42, 24, '#ffcb1f'); }
  else if (spraying() && t.dry && !t.filling && !lesson.frozen()) txt('אין מים', t.x, t.y - 62, 28, '#8fd6ff');
  { g.fillStyle = '#17131f'; g.fillRect(t.x - 24, t.y + 38, 48, 8); g.fillStyle = s.water < 28 ? '#ff8a3a' : '#58c4ff'; g.fillRect(t.x - 22.5, t.y + 39.5, 45 * s.water / 100, 5); }
  if (t.hyd && t.jet && s.water < 70) txt('די להתיז, ממלאים', Sim.clamp(t.x, 150, 330), t.y - 62, 26, '#8fd6ff');
  else if (t.filling) txt('מתמלא', t.x, t.y - 62, 26, '#8fd6ff');
  else if (s.water < 28) { const h = Sim.HYDRANTS.map(([x, y]) => ({ x, y })).sort((a, b) => Sim.dist(a, t) - Sim.dist(b, t))[0]; g.strokeStyle = '#58c4ff'; g.lineWidth = 4; g.lineCap = 'round'; g.setLineDash([2, 11]); g.lineDashOffset = -now * 40; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]); ring(h.x, h.y, 40 + Math.sin(now * 6) * 5, '#58c4ff', 4); txt('מילוי מים', h.x, h.y + 4, 24, '#8fd6ff'); }
  if (s.phase === 'play') { marker(); for (const p of s.people) if (p.ag && p.seen && p.st !== 'held') bubble(p); }
  if (ghost) preview(ghost.k, ghost.x, ghost.y);
  drawPops();
}
// The button over an instigator always shows the next thing to do: water first, then arrest.
const bubbleAt = p => ({ x: p.x, y: p.y < 105 ? p.y + 24 : p.y - 50 });
function bubble(p) {
  const n = Sim.guard(s, p), b = bubbleAt(p), q = s.squads.find(q => q.tg === p.id), R0 = n ? 13 : 16 + (q ? 0 : Math.sin(now * 7) * 1.8);
  if (q) { g.strokeStyle = '#8fb4ff'; g.lineWidth = 3; g.setLineDash([7, 7]); g.lineDashOffset = -now * 40; g.beginPath(); g.moveTo(q.x, q.y - 10); g.lineTo(p.x, p.y - 10); g.stroke(); g.setLineDash([]); }
  Art.dot(g, '#17131f', b.x, b.y, R0 + 2.5); Art.dot(g, n ? '#1f86d6' : q ? '#fff' : '#ffcb1f', b.x, b.y, R0);
  if (n) { Art.drop(g, b.x - 5, b.y, 1); txt(n, b.x + 5, b.y + 1, 19, '#fff', 3); }
  else if (q) g.drawImage(cop(0).c, b.x - 11, b.y - 15, 22, 29.3);
  else { Art.cuffs(g, b.x, b.y); if (s.caught < 3) txt('לחצו למעצר', b.x, b.y + (b.y > p.y ? 27 : -27), 24, '#ffcb1f'); }
}
function reticle() { // where the water will go. It stays put between touches
  const a = Sim.snap(s, aim), on = s.truck.jet, c = a.lock ? '#ffcb1f' : '#fff'; g.globalAlpha = on ? 1 : .75;
  if (!on) ring(a.x, a.y, s.up.wide ? 54 : K.jetR, c, 2.5, [7, 7]);
  if (spray && wait > 0) { g.strokeStyle = '#8fd6ff'; g.lineWidth = 5; g.beginPath(); g.ellipse(a.x, a.y, 38, 38 * .85, 0, -Math.PI / 2, TAU * (1 - wait / READY) - Math.PI / 2); g.stroke(); } // pressure building up
  g.strokeStyle = '#17131f'; for (const [w, k] of [[5, '#17131f'], [2.4, c]]) { g.lineWidth = w; g.strokeStyle = k; g.lineCap = 'round'; g.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(a.x + x * 5, a.y + y * 5); g.lineTo(a.x + x * 12, a.y + y * 12); } g.stroke(); } g.globalAlpha = 1;
}
function lane(a) { // the lane the ambulance needs, with whoever refuses to move marked in red
  const y0 = Math.max(26, a.y + 26); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(a.x - 32, y0, 64, 720 - y0);
  g.lineWidth = 5; g.lineCap = 'butt'; for (let y = y0 + (now * 50 % 46); y < 700; y += 46) { g.strokeStyle = 'rgba(255,84,70,.55)'; g.beginPath(); g.moveTo(a.x - 15, y); g.lineTo(a.x, y + 11); g.lineTo(a.x + 15, y); g.stroke(); }
  for (const p of s.people) if (Sim.isHot(p) && Math.abs(p.x - a.x) < 34 && p.y > a.y) ring(p.x, p.y, 11, '#ff5436', 3, null, .5);
}
const arrow = (x, y) => { const d = Math.sin(now * 7) * 4; g.fillStyle = '#ffcb1f'; g.strokeStyle = '#17131f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y + d); g.lineTo(x - 12, y - 15 + d); g.lineTo(x - 5, y - 15 + d); g.lineTo(x - 5, y - 28 + d); g.lineTo(x + 5, y - 28 + d); g.lineTo(x + 5, y - 15 + d); g.lineTo(x + 12, y - 15 + d); g.closePath(); g.stroke(); g.fill(); };
function marker() { // points at the exact spot where the event wants its action
  const e = s.event; if (!e) return; const pulse = Math.sin(now * 6) * 4;
  if (e.k === 'car') { ring(e.x, e.y, 62 + pulse, '#ffcb1f', 4, [12, 8]); arrow(e.x, e.y - 34); }
  if (e.k === 'child') { const [x, y] = e.st === 'lost' ? [e.x, e.y] : [e.mx, e.my]; ring(x, y, 30 + pulse, '#ffcb1f', 4, [10, 7]); if (e.st === 'lost') { Art.dot(g, '#ffffffc8', x, y - 9, 17); Art.put(g, kid(0), x, y); txt('אמא?', x + 34, y - 18, 22, '#fff'); } arrow(x, y - 34); }
  if (e.k === 'amb') arrow(e.x, Math.max(92, s.amb.y - 24));
  if (e.k === 'rival') { const x = Math.max(e.ox + 40, (e.x + e.ox) / 2); g.globalAlpha = .55 + Math.sin(now * 6) * .2; for (let j = 0; j < 6; j++) Art.put(g, cop(0), x, e.oy + (j - 2.5) * 15); g.globalAlpha = 1; ring(x, e.oy, 50 + pulse, '#ffcb1f', 4, [12, 8], 1); arrow(x, e.oy - 52); }
}
function preview(k, x, y) {
  x = Sim.clamp(x, L + 10, R - 10); y = Sim.clamp(y, 40, 705); const ok = s.cd[k] === undefined || s.cd[k] <= 0;
  if (k[0] === 's' && k[1] === 'q') { const a = Sim.facing(s, x, y), q = s.squads[+k[2]]; g.strokeStyle = '#ffffff70'; g.lineWidth = 2; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(x, y); g.stroke(); g.setLineDash([]); g.globalAlpha = .7; for (let j = 0; j < 6; j++) Art.put(g, cop(0), x - Math.sin(a) * (j - 2.5) * 15, y + Math.cos(a) * (j - 2.5) * 15); g.globalAlpha = 1; }
  else if (k === 'pa') { ring(x, y, K.paR, '#fff', 3); txt(`שקטים שיתרחקו: ${Sim.near(s, { x, y }, K.paR, Sim.isCalm)}`, x, y - 8, 26, '#fff'); }
  else if (k === 'stun') { const n = Sim.near(s, { x, y }, K.stunMin, () => true); ring(x, y, K.stunR, '#ffffff99', 2, [8, 6]); ring(x, y, K.stunMin, n ? '#ff5436' : '#7fe08a', 3.4); txt(n ? 'השתגעתם? יש פה אנשים' : 'פה סבבה', x, y - 44, 25, n ? '#ff8a75' : '#a7f0ae'); }
  else { const a = Math.atan2(y - 720, x - 240), d = Math.hypot(x - 240, y - 720) + 95, ex = 240 + Math.cos(a) * d, ey = 720 + Math.sin(a) * d; g.lineCap = 'round'; g.strokeStyle = '#ffcb1f38'; g.lineWidth = 80; g.beginPath(); g.moveTo(240, 720); g.lineTo(ex, ey); g.stroke(); g.strokeStyle = '#ffcb1f'; g.lineWidth = 3; for (let u = .2; u < 1; u += .16) { const px = 240 + Math.cos(a) * d * u, py = 720 + Math.sin(a) * d * u; g.beginPath(); g.moveTo(px + Math.cos(a + 2.4) * 11, py + Math.sin(a + 2.4) * 11); g.lineTo(px, py); g.lineTo(px + Math.cos(a - 2.4) * 11, py + Math.sin(a - 2.4) * 11); g.stroke(); } }
  if (!ok) txt('שנייה, נו', x, y + 30, 24, '#ffcb1f');
}
function drawPops() { for (const p of pops) { const u = p.life / 1.5; g.globalAlpha = Math.min(1, 3 - u * 3); txt(p.t, p.x, p.y - 34 - u * 26, (p.big === 2 ? 62 : p.big === 3 ? 42 : p.big ? 34 : 26) * Math.min(1, .6 + p.life * 4), p.col, 5); g.globalAlpha = 1; } }

// ---------- sound, all synthesised
let AC, out, hiss, crowdN, siren, band, beatAt = 0, beatN = 0;
function audio() {
  if (AC) return; try { AC = new (self.AudioContext || webkitAudioContext)(); } catch { return; }
  out = AC.createGain(); out.gain.value = opt.sound ? .5 : 0; out.connect(AC.destination);
  const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; audio.b = b;
  const loop = (type, f, q) => { const n = AC.createBufferSource(), fl = AC.createBiquadFilter(), a = AC.createGain(); n.buffer = b; n.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; a.gain.value = 0; n.connect(fl).connect(a).connect(out); n.start(); return a; };
  band = AC.createGain(); band.gain.value = 0; band.connect(out);
  hiss = loop('highpass', 1700, .6); crowdN = loop('bandpass', 520, 1.1);
  const o = AC.createOscillator(); siren = AC.createGain(); siren.gain.value = 0; o.type = 'triangle'; o.connect(siren).connect(out); o.start(); siren.o = o;
}
function beep(f, t, type = 'square', v = .12, to, at, bus = out) { if (!AC) return; const o = AC.createOscillator(), a = AC.createGain(), n = at || AC.currentTime; o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + t); a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(.001, n + t); o.connect(a).connect(bus); o.start(n); o.stop(n + t); }
function noise(t, f, v, at, bus = out) { if (!AC) return; const n = AC.createBufferSource(), l = AC.createBiquadFilter(), a = AC.createGain(), c = at || AC.currentTime; n.buffer = audio.b; l.type = 'lowpass'; l.frequency.setValueAtTime(f, c); l.frequency.exponentialRampToValueAtTime(90, c + t); a.gain.setValueAtTime(v, c); a.gain.exponentialRampToValueAtTime(.001, c + t); n.connect(l).connect(a).connect(bus); n.start(c, Math.random()); n.stop(c + t); }
// The protest band: stadium drums and vuvuzelas. Notes are booked a little ahead, so the beat holds even when a frame is late.
const BEAT = .23, HITS = [[0, 2, 4, 5, 6, 8, 9, 10, 11, 12, 14], [0, 3, 6, 8, 10, 12, 13, 14]];
function horn(at, t, v) {
  const lp = AC.createBiquadFilter(), a = AC.createGain(), f = 233 * (.96 + Math.random() * .08); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 2.5;
  for (const k of [1, 1.008]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * .93, at); o.frequency.exponentialRampToValueAtTime(f * k, at + .07); o.connect(lp); o.start(at); o.stop(at + t + .1); }
  a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(v, at + .05); a.gain.setValueAtTime(v, at + t - .04); a.gain.linearRampToValueAtTime(0, at + t + .06); lp.connect(a).connect(band);
}
function play(hot) {
  const n = AC.currentTime; if (beatAt < n) beatAt = n + .05;
  for (; beatAt < n + .35; beatAt += BEAT, beatN++) {
    const i = beatN % 16, hit = HITS[(beatN >> 6) & 1].includes(i), at = beatAt + Math.random() * .01;
    if (hit) { beep(125, .28, 'sine', i ? .75 : 1, 48, at, band); beep(340, .13, 'triangle', .5, 150, at, band); /* the skin, which phone speakers can play */ noise(.05, 1600, .35, at, band); }
    noise(.05, 7000, hit ? .28 : .12, at + BEAT / 2 * (i & 1), band);
    if (i === 0 && Math.random() < .3 + hot) horn(at, 1.2, .13); // one long blast
    if (i === 8 && Math.random() < .15 + hot) for (const [d, t] of [[0, .16], [2, .16], [4, .7]]) horn(at + d * BEAT, t, .12); // tu tu tuuu
  }
}
function mix() { if (!AC) return; const n = AC.currentTime, on = mode === 'play' && !paused, hot = s.people.reduce((a, p) => a + p.h, 0) / (s.people.length || 1), live = on && s.phase === 'play' && !lesson.frozen(); band.gain.setTargetAtTime(live ? .4 + hot * .45 : 0, n, live ? .15 : .04); if (live) play(hot); hiss.gain.setTargetAtTime(on && s.truck.fly ? .2 : 0, n, .05); crowdN.gain.setTargetAtTime(on ? .1 + hot * .5 : 0, n, .2); siren.gain.setTargetAtTime(on && s.amb ? .035 : 0, n, .1); siren.o.frequency.setTargetAtTime(now * 1.4 % 1 < .5 ? 760 : 560, n, .02); }

// ---------- messages: the street teaches first, one short line second
let sayT; const say = (t, ms = 5200) => { if (mode !== 'play' || s.phase !== 'play') return; const e = $('#say'); e.textContent = t; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms); };
const once = (k, t, ms) => { if (!told[k] && mode === 'play' && s.phase === 'play') { told[k] = 1; say(t, ms); } };
function events() {
  for (const e of s.ev) {
    const { k, x, y } = e;
    if (k === 'seen') { pop('מתסיס!', x, y, '#ff8a75', 1); beep(300, .2, 'sawtooth', .07, 520); }
    if (k === 'fire') { noise(.5, 900, .3); }
    if (k === 'out') { pop('כובתה!', x, y, '#a9e0ff'); noise(.6, 3000, .15); for (let i = 0; i < 9; i++) part({ x, y: y - 8, vx: (Math.random() - .5) * 26, vy: -24, r: 7, gr: 14, life: 1.5, col: '#e8eef4', a: .35 }); }
    if (k === 'arrest') { buzz(40); pop('נעצר, ביי', x, y, '#a7f0ae', 1); if (e.hush) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; part({ x, y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 160, r: 4, gr: 5, life: .7, col: '#a7f0ae', a: .7 }); } beep(520, .1); setTimeout(() => beep(780, .16), 90); }
    if (k === 'guard') { pop('צפוף מדי למעצר', x, y, '#ffcb1f'); }
    if (k === 'calm') { buzz([30, 40, 30]); pop('הוא רק עמד שם!', x, y, '#ffcb1f'); }
    if (k === 'launch') { noise(.5, 6000, .12); beep(500, .7, 'sine', .07, 1700); }
    if (k === 'boom') { lesson.boom(e.hit); if (e.hit) buzz(160); if (e.hit) once('jam', 'חטפתם זיקוק. המים נעצרים לרגע', 2500); noise(.35, 2600, e.hit ? .6 : .25); shake = calmFx ? 0 : e.hit ? 8 : 2; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, v = 50 + Math.random() * 70; part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7, r: 2.6, life: .55, col: ['#ff9ade', '#ffd76a', '#9adcff'][i % 3], a: 1 }); } if (e.hit) pop(`-${K.fw.leak} מים`, x, y - 30, '#8fd6ff'); }
    if (k === 'net') { pop('יורט!', x, y - 20, '#7fe0ff'); beep(900, .12, 'triangle', .2, 500); }
    if (k === 'gain') pop(`+${K.gain} מים`, s.truck.x, s.truck.y, '#8fd6ff');
    if (k === 'clear') { pop('נרגעו. סוף סוף', x, y, '#a7f0ae'); beep(440, .2, 'sine', .14, 660); }
    if (k === 'retreat') { pop('הפסקת קפה', x, y, '#ffcb1f'); beep(420, .4, 'triangle', .14, 180); once('back', 'היחידה יצאה להפסקת קפה. עוד כמה שניות אפשר לשלוח אותה שוב', 4000); }
    if (k === 'empty') { if (lesson.seenFill()) say('יבש לגמרי. סעו לעיגול הכחול שליד הברז'); beep(200, .3, 'square', .07, 90); }
    if (k === 'order') beep(620, .06, 'square', .06);
    if (k === 'pa') { for (let i = 0; i < 9; i++) setTimeout(() => beep(170 + Math.random() * 130, .09, 'sawtooth', .07), i * 105); pop('נא להתפזר, תודה!', x, y, '#fff'); }
    if (k === 'stun') { buzz([60, 30, 120]); flash = 1; shake = calmFx ? 0 : 9; noise(.7, 5000, .8); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; part({ x, y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 60, r: 5, gr: 16, life: .8, col: '#ffffff', a: .5 }); } if (e.bad) pop(e.bad === 1 ? 'אחד נפגע' : `${e.bad} נפגעו`, x, y, '#ff8a75', 1); }
    if (k === 'throw') { const T = .7, D = (e.tx - x) / T, E = (e.ty - y) / T; part({ x, y, vx: D, vy: E, z: 22, vz: 110, gz: 1, r: 2, life: T, col: '#8fe0a0', a: 1 }); if (Math.random() < .5) noise(.12, 4000, .05); }
    if (k === 'event') { buzz(70); beep(880, .12, 'square', .1); setTimeout(() => beep(660, .2, 'square', .1), 140); }
    if (k === 'found') { pop('בואי איתי', x, y, '#fff'); beep(700, .15, 'sine', .2, 1000); }
    if (k === 'done') { pop(e.ok ? { amb: 'עבר! רק בריאות', car: 'יצא! וויז מתנצל', child: 'אמא!', rival: 'כל אחד לפינה שלו' }[e.e] : 'אוי, פספסתם', x, y + 20, e.ok ? '#a7f0ae' : '#ff8a75', 1); pop(e.ok ? `+${K.ok} אמון` : `-${K.miss} אמון`, x, y + 48, e.ok ? '#a7f0ae' : '#ff8a75'); if (e.ok) { beep(523, .12, 'triangle', .2); setTimeout(() => beep(784, .25, 'triangle', .2), 120); } else beep(240, .5, 'sawtooth', .1, 90); }
    if (k === 'start') { pops.push({ t: `סיבוב ${s.round} מתוך ${K.rounds.length}`, x: 240, y: 330, col: '#fff', life: 0, big: 2 }, { t: s.hold ? 'נתחיל במדורה קטנה' : `עצרו ${s.need} מתסיסים`, x: 240, y: 382, col: '#ffcb1f', life: 0, big: 3 }); if (e.angry) say('האמון ברצפה, אז באו עוד אנשים כועסים', 3600); }
    if (k === 'more') { if (s.caught) say(e.n === 1 ? 'עוד מתסיס הגיע. מי הזמין אותו?' : `עוד ${e.n} מתסיסים הגיעו. מי הזמין אותם?`, 3000); }
    if (k === 'clear!') cleared();
    if (k === 'end') { buzz(250); finish(e.how); }
  }
  s.ev.length = 0;
}
const EVENTS = {
  amb: ['אמבולנס תקוע', e => ({ truck: 'זה אתם שחוסמים! זוזו הצידה', fire: 'מי שם מדורה בנתיב? כבו אותה', crowd: 'קררו את מי שמסומן באדום' })[s.amb && s.amb.stop] || 'לא לחנות בנתיב המסומן, גם לא לדקה'],
  car: ['נהג נלכד בקהל', () => 'גררו את הכריזה אל המכונית'],
  child: ['ילדה איבדה את אמא', e => e.st === 'lost' ? 'סעו אליה' : 'הובילו אותה לאמא, בצד השני'],
  rival: ['קבוצה יריבה מתקרבת', e => e.hold > 0 ? 'הקו מחזיק! לא לגעת' : 'גררו יס"מ למקום המסומן, בין הקבוצות'],
}, WAIT = { amb: 32, car: 20, child: 24, rival: 20 };
function banner() {
  const e = mode === 'play' && s.phase === 'play' && s.event, b = $('#ev'); b.classList.toggle('on', !!e);
  for (const k in card) card[k].classList.toggle('hint', !!e && (e.k === 'car' ? k === 'pa' : e.k === 'rival' && k[1] === 'q' && !e.hold));
  if (!e) return; const [t, d] = EVENTS[e.k], set = (q, v) => { const n = b.querySelector(q); if (n.textContent !== v) n.textContent = v; };
  set('b', t); set('span', d(e)); b.querySelector('i').style.width = Math.max(0, e.left / WAIT[e.k] * 100) + '%';
}
const UP = { // name, what changes on the street
  straight: ['זרם ישר', 'בלי פיתולים ובלי תירוצים. פוגע מיד, ומקרר כל כועס ומדורה בדרך'],
  twin: ['זרם כפול', 'שני זרמים במחיר של אחד ורבע'], hop: ['מים קופצים', 'המים ניתזים הלאה, אל הכועס הבא. שכולם ייהנו'], wide: ['רסס עדין', 'כמו מזרקה בכיכר: רחב, חלש, וכמעט לא מפריע לשקטים'], asphalt: ['ספונג׳ה', 'איפה שהתזתם, 10 שניות בלי כעס ובלי מדורות'],
  tank: ['מיכלית צמודה', 'בונוסים, כמו בהייטק: 30 מים ונקודת אמון על כל מעצר ומדורה שכבתה'], shield: ['כיפת זיקוקים', 'מיירטת זיקוק אחד כל 5 שניות'], hush: ['מעצר מרגיע', 'רואים אזיקים ונהיים מלאכים: כל מעצר מקרר סביבו ומכבה מדורות'], talk: ['שוטרי הידברות', '"בוא נדבר רגע, אחי". יס"מ שעומד ליד אנשים מרגיע אותם בלי מים'], third: ['תגבורת', `החבר׳ה מהצפון הגיעו: יחידה שעוצרת לבד כל מתסיס חשוף. עולה ${K.third} אמון`],
};
function upIcon(cv, k) {
  const d = view.dpr || 1; cv.width = cv.height = 60 * d; const q = cv.getContext('2d'); q.scale(d, d); q.lineCap = q.lineJoin = 'round';
  const flow = (c, w, ...p) => { for (const [col, k] of [['#17131f', w + 3], [c, w]]) { q.strokeStyle = col; q.lineWidth = k; q.beginPath(); q.moveTo(p[0], p[1]); if (p.length > 4) q.quadraticCurveTo(p[2], p[3], p[4], p[5]); else q.lineTo(p[2], p[3]); q.stroke(); } }, B = '#58c4ff';
  const oval = (x, y, rx, ry, c) => { q.fillStyle = c; q.strokeStyle = '#17131f'; q.lineWidth = 1.6; q.beginPath(); q.ellipse(x, y, rx, ry, 0, 0, TAU); q.fill(); q.stroke(); }, at = (x, y, z, f) => { q.save(); q.translate(x, y); q.scale(z, z); f(q); q.restore(); };
  if (k === 'g1') { at(20, 52, 1.15, q => Art.fire(q, 0, 0, 90, 1)); at(43, 54, 1.25, q => Art.hood(q, 4)); }
  if (k === 'g2') { at(30, 56, 1.55, q => Art.person(q, 1, 0, 0)); at(47, 17, 1.5, q => { Art.dot(q, B, 0, 0, 8); Art.drop(q, 0, 0, 1); }); flow('#ff5436', 4, 37, 27, 57, 7); }
  if (k === 'g3') for (const [y, c, w] of [[17, '#ff5436', 46], [39, '#fff', 7]]) { q.fillStyle = '#052f5e'; q.beginPath(); q.roundRect(5, y - 6, 50, 13, 6); q.fill(); q.fillStyle = c; q.beginPath(); q.roundRect(55 - 2 - w, y - 4, w, 9, 4); q.fill(); }
  if (k === 'straight') { flow(B, 9, 30, 56, 30, 16); oval(30, 13, 12, 8, '#dff4ff'); q.strokeStyle = '#ff5436'; q.lineWidth = 2.5; q.beginPath(); q.arc(30, 13, 5, 0, TAU); q.stroke(); }
  if (k === 'twin') for (const x of [20, 40]) { flow(B, 7, x, 55, x, 16); oval(x, 13, 9, 7, '#dff4ff'); }
  if (k === 'hop') { flow(B, 7, 12, 56, 14, 26); flow(B, 5, 15, 25, 28, -8, 45, 24); oval(14, 24, 9, 7, '#dff4ff'); oval(46, 27, 8, 6, '#dff4ff'); at(46, 54, .95, q => Art.person(q, 2, 3, 1)); }
  if (k === 'wide') { q.fillStyle = B + 'aa'; q.beginPath(); q.moveTo(30, 57); q.lineTo(5, 20); q.lineTo(55, 20); q.fill(); oval(30, 18, 26, 13, '#dff4ff'); }
  if (k === 'asphalt') { oval(30, 42, 26, 13, '#2f7fc4'); at(30, 42, .95, q => Art.fire(q, 0, 0, 70, 1)); flow('#ff5436', 4, 12, 12, 48, 50); }
  if (k === 'tank') { at(25, 33, 3, q => Art.drop(q, 0, 0, 1)); q.fillStyle = B; q.beginPath(); q.arc(44, 17, 11, 0, TAU); q.fill(); flow('#fff', 3, 38.5, 17, 49.5, 17); flow('#fff', 3, 44, 11.5, 44, 22.5); }
  if (k === 'shield') { q.strokeStyle = '#7fe0ff'; q.lineWidth = 4; q.beginPath(); q.arc(30, 50, 26, Math.PI * 1.08, Math.PI * 1.92); q.stroke(); for (let i = 0; i < 5; i++) { const a = Math.PI * (1.18 + i * .16); q.lineWidth = 1.6; q.beginPath(); q.moveTo(30, 50); q.lineTo(30 + Math.cos(a) * 26, 50 + Math.sin(a) * 26); q.stroke(); } for (let i = 0; i < 8; i++) flow(['#ff7ad0', '#ffcb1f'][i % 2], 2, 44 + Math.cos(i * .785) * 4, 15 + Math.sin(i * .785) * 4, 44 + Math.cos(i * .785) * 10, 15 + Math.sin(i * .785) * 10); }
  if (k === 'hush') { for (const [r, a] of [[27, .3], [20, .5]]) { q.globalAlpha = a; q.fillStyle = '#7fe08a'; q.beginPath(); q.arc(30, 30, r, 0, TAU); q.fill(); } q.globalAlpha = 1; oval(30, 30, 15, 15, '#ffcb1f'); at(30, 28, 1.05, q => Art.cuffs(q, 0, 0)); }
  if (k === 'talk') { at(20, 56, 1.35, q => Art.cop(q, 0)); q.fillStyle = '#fff'; q.strokeStyle = '#17131f'; q.lineWidth = 1.8; q.beginPath(); q.roundRect(31, 7, 26, 18, 6); q.fill(); q.stroke(); for (const x of [38, 44, 50]) { q.fillStyle = '#0b5cb0'; q.beginPath(); q.arc(x, 16, 2.2, 0, TAU); q.fill(); } }
  if (k === 'third') for (const [x, y, z] of [[13, 50, 1.1], [47, 50, 1.1], [30, 56, 1.35]]) at(x, y, z, q => { Art.cop(q, 0); q.translate(-2, 1); q.scale(.9, .9); Art.shield(q); });
}
const chips = () => Object.keys(s.up).map(k => `<canvas data-u="${k}" role="img" aria-label="${UP[k][0].replace(/"/g, '&quot;')}"></canvas>`).join(''), paint = e => e.querySelectorAll('canvas[data-u]').forEach(c => upIcon(c, c.dataset.u));
let openT = 0;
function cleared() { // round over: a short breath, then one upgrade out of three
  to = driveId = null; drop(); $('#ev').classList.remove('on'); $('#say').classList.remove('on');
  [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, .22, 'triangle', .18), i * 110)); pops.push({ t: 'שקט פה. חשוד', x: 240, y: 330, col: '#a7f0ae', life: 0, big: 2 });
  const e = $('#pick'); setTimeout(() => {
    if (s.phase !== 'clear' || mode !== 'play') return; openT = performance.now();
    e.querySelector('h2').textContent = `עברנו סיבוב ${s.round}`;
    e.querySelector('p').innerHTML = (s.scar ? `על הבלאגן משלמים: <b>-${s.scar} אמון</b>. ` : '') + (s.round === 1 ? 'בחרו צ׳ופר לכל הלילה. גם האמון עובר איתכם לסיבוב הבא' : 'בחרו צ׳ופר אחד לכל הלילה');
    $('#ups').innerHTML = s.offer.map(k => { const w = Sim.UPS[k].with.find(o => s.up[o]); return `<button class="up" data-p="${k}"><canvas data-u="${k}"></canvas><span><b>${UP[k][0]}</b>${UP[k][1]}${w ? `<em>הולך מצוין עם ${UP[w][0]}</em>` : ''}</span></button>`; }).join('');
    $('#heal').textContent = `לוותר על הצ׳ופר ולקבל +${K.heal} אמון (עכשיו ${Math.round(s.trust)})`;
    $('#own').innerHTML = chips(); $('#own').classList.toggle('hide', !Object.keys(s.up).length); e.classList.remove('hide'); $('#deck').classList.add('hide'); paint(e);
  }, 1500);
}
function choose(k) { if (performance.now() - openT < 350 || !Sim.pick(s, k)) return; $('#pick').classList.add('hide'); $('#deck').classList.remove('hide'); parts = []; pops = []; wet = []; beep(660, .12, 'triangle', .2, 990); }
$('#pick').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) choose(b.dataset.p); });
function finish(how) {
  to = driveId = null; drop(); $('#ev').classList.remove('on'); $('#say').classList.remove('on');
  const won = how === 'won', e = $('#end');
  e.querySelector('h2').textContent = won ? 'הכביש נפתח' : how === 'chaos' ? 'איזה בלאגן' : 'זומנתם לשימוע';
  e.querySelector('p').textContent = won ? (s.stars === 3 ? 'כל המתסיסים נעצרו, הקהל הלך הביתה בשלום, והכביש חזר להיות סתם פקק.' : s.evOk < s.evAll ? 'הכביש פתוח, אבל היו פאשלות. לכוכב השלישי צריך לפתור את כל האירועים.' : 'הכביש פתוח, אבל יותר מדי אנשים שקטים הלכו הביתה רטובים.') : how === 'chaos' ? 'יותר מדי מוקדים בערו יחד. בפעם הבאה תפסו את המתסיס מהר, לפני שהוא פותח קבוצת וואטסאפ.' : 'יותר מדי אנשים שלא עשו כלום חטפו מים. בפעם הבאה: קודם כריזה, אחר כך מקלחת.';
  $('#stars').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < s.stars ? 'y' : ''}"><path d="M12 1.6l3.2 6.9 7.5.9-5.600 5.100 1.500 7.400L12 18.200l-6.600 3.700 1.500-7.400L1.300 9.400l7.500-.9z"/></svg>`).join('');
  const m = Math.floor(s.time / 60), c = Math.floor(s.time % 60);
  e.querySelector('.stats').innerHTML = [[Math.round(s.trust), 'אמון'], [`${s.round}/${K.rounds.length}`, 'סיבוב'], [`${s.evOk}/${s.evAll}`, 'אירועים'], [`${m}:${String(c).padStart(2, '0')}`, 'זמן']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');
  $('#had').innerHTML = chips(); paint($('#had')); pts = s.pts; $('#pts').innerHTML = `<b>${num(pts)}</b> נקודות` + (DB ? '. לטבלת השיאים' : ''); $('#pts').disabled = !DB;
  if (won) [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .3, 'triangle', .2), i * 130)); else beep(300, 1, 'sawtooth', .12, 70);
  setTimeout(() => { if (s.phase === how) { mode = 'end'; e.classList.remove('hide'); $('#deck').classList.add('hide'); } }, won ? 3600 : 1500);
}

// ---------- controls
const CARDS = [['sq0', 'יס"מ א'], ['sq1', 'יס"מ ב'], ['horse', 'פרשים'], ['stun', 'רימון הלם'], ['pa', 'כריזה']];
$('#cards').innerHTML = CARDS.map(([k, n], i) => `<button class="card" data-k="${k}" aria-label="${n.replace(/"/g, '&quot;')}, מקש ${i + 1}"><canvas></canvas><b>${n}</b>${k[1] === 'q' ? '<s></s>' : ''}<u></u></button>`).join('') + '<div class="card" id="tank"><u></u><b></b><small>מים</small></div>';
const card = {}; document.querySelectorAll('.card[data-k]').forEach(e => card[e.dataset.k] = e);
function icons() {
  for (const k in card) {
    const c = card[k].querySelector('canvas'), w = c.clientWidth || 52, h = c.clientHeight || 42, d = view.dpr; c.width = w * d; c.height = h * d; const q = c.getContext('2d'), z = h / 34 * d; q.setTransform(z, 0, 0, z, w * d / 2, h * d - 3 * z);
    if (k[1] === 'q') for (const x of [-11, 11, 0]) { q.save(); q.translate(x, x ? -1 : 0); q.scale(.88, .88); Art.cop(q, 0, x > 0 ? 1 : 0); q.translate(-2, 1); q.scale(.9, .9); Art.shield(q); q.restore(); }
    if (k === 'horse') { q.scale(.72, .72); q.translate(-3, 0); Art.horse(q, 1); }
    if (k === 'stun') { q.lineJoin = 'round'; q.strokeStyle = '#17131f'; q.lineWidth = 1.6; q.save(); q.translate(0, -13); q.rotate(.35); q.fillStyle = '#4d5a45'; q.beginPath(); q.roundRect(-6, -8, 12, 20, 3); q.fill(); q.stroke(); q.fillStyle = '#d8f23c'; q.fillRect(-5.3, -2, 10.600, 4); q.fillStyle = '#aab4c9'; q.beginPath(); q.roundRect(-3.500, -13, 7, 5, 1); q.fill(); q.stroke(); q.beginPath(); q.arc(6.500, -12, 3.400, 0, TAU); q.stroke(); q.restore(); }
    if (k === 'pa') { q.lineJoin = q.lineCap = 'round'; q.strokeStyle = '#17131f'; q.lineWidth = 1.6; q.fillStyle = '#fff'; q.beginPath(); q.moveTo(-9, -18); q.lineTo(6, -26); q.lineTo(6, -5); q.lineTo(-9, -12); q.closePath(); q.fill(); q.stroke(); q.fillStyle = '#ff5436'; q.beginPath(); q.roundRect(-14, -19, 6, 8, 2); q.fill(); q.stroke(); q.strokeStyle = '#ffcb1f'; q.lineWidth = 2.2; for (const r of [6, 11]) { q.beginPath(); q.arc(6, -15.500, r, -.7, .7); q.stroke(); } }
  }
}
const allowed = k => { if (s.lock[k] > s.round) { say(`סבלנות. הכלי הזה נפתח בסיבוב ${s.lock[k]}`, 1800); return false; } return !lesson.frozen() || lesson.frozen(k[1] === 'q' ? 'sq' : k) || lesson.act('-'); };
const drop = () => { arm = drag = ghost = null; for (const k in card) card[k].classList.remove('on'); };
function pick(k) { if (!allowed(k)) return; const was = arm; drop(); if (was !== k) { arm = k; card[k].classList.add('on'); } }
function fireCard(k, p) {
  if (Sim.send(s, k, p.x, p.y)) { lesson.act(k[1] === 'q' ? 'sq' : k); lesson.used(k); } else say(k[1] === 'q' ? 'היחידה בהפסקת קפה' : 'עוד לא מוכן, שנייה', 1500);
  drop();
}
const lift = e => e.pointerType === 'touch' ? 46 : 0; // keep the target visible above the finger
for (const k in card) {
  const el = card[k];
  el.addEventListener('pointerdown', e => { if (mode !== 'play' || s.phase !== 'play') return; e.preventDefault(); audio(); if (!allowed(k)) return; try { el.setPointerCapture(e.pointerId); } catch {} drag = { k, id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; });
  el.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 14 && !drag.far) { drag.far = true; arm = null; for (const q in card) card[q].classList.toggle('on', q === k); } if (drag.far) ghost = { k, ...toWorld(e.clientX, e.clientY - lift(e)) }; });
  el.addEventListener('pointerup', e => { if (!drag || drag.id !== e.pointerId) return; const far = drag.far, r = el.getBoundingClientRect(), back = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; drag = null; if (!far) pick(k); else if (back) drop(); else fireCard(k, toWorld(e.clientX, e.clientY - lift(e))); });
  el.addEventListener('pointercancel', drop);
  el.addEventListener('click', e => { if (!e.detail && mode === 'play') pick(k); }); // keyboard activation
}
// Touch: pressing the road drives there, the yellow pad aims the water, pressing an instigator sends the police.
// Computer: WASD drives, the mouse aims and its button sprays, and only an instigator who is ready for handcuffs is a button.
const hands = document.body.classList; hands.toggle('touch', matchMedia('(pointer:coarse)').matches);
addEventListener('pointerdown', e => hands.toggle('touch', e.pointerType !== 'mouse'), true); // a laptop with a touch screen can switch hands
const mouse = e => e.pointerType === 'mouse', point = e => { aim = toWorld(e.clientX, e.clientY); nudge(0, 0); };
function hit(x, y, cuffs) { let best = null, bd = 34; for (const p of s.people) if (p.ag && p.seen && p.st !== 'held' && !(cuffs && (Sim.guard(s, p) || s.squads.some(q => q.tg === p.id)))) for (const q of [bubbleAt(p), { x: p.x, y: p.y - 12 }]) { const d = Math.hypot(view.ox + q.x * view.sc - x, view.oy + q.y * view.sc - y); if (d < bd) { bd = d; best = p; } } return best; }
const steer = e => { to = toWorld(e.clientX, e.clientY - (e.pointerType === 'touch' ? 40 : 0)); };
cv.addEventListener('pointerdown', e => {
  if (mode !== 'play' || s.phase !== 'play' || e.button > 0) return; audio(); if (arm) return fireCard(arm, toWorld(e.clientX, e.clientY));
  const fz = lesson.frozen(), p = (!fz || lesson.frozen('cuffs')) && hit(e.clientX, e.clientY, mouse(e)); lesson.busy();
  if (mouse(e) && !p) { point(e); jid = e.pointerId; spray = true; wait = 0; lesson.act('pad'); try { cv.setPointerCapture(jid); } catch {} return; }
  if (fz && !p && !lesson.act('road')) { if (lesson.frozen('road')) driveId = e.pointerId; return; }
  if (p) { if (!Sim.arrest(s, p)) say('כל היחידות עסוקות. סבלנות', 1600); else if (lesson.act('cuffs') && Sim.guard(s, p)) once('wait', 'היחידה תחכה לידו. קררו במים את מי שמגן עליו'); return; }
  driveId = e.pointerId; steer(e); try { cv.setPointerCapture(e.pointerId); } catch {}
});
cv.addEventListener('pointermove', e => {
  if (mouse(e) && mode === 'play') { point(e); if (e.pointerId === jid) { lesson.busy(); if (lesson.frozen('pad')) lesson.act('pad'); } cv.style.cursor = !arm && hit(e.clientX, e.clientY, true) ? 'pointer' : ''; }
  if (e.pointerId === driveId) { lesson.busy(); if (!lesson.frozen() || (lesson.frozen('road') && lesson.act('road'))) steer(e); } else if (arm && mode === 'play') ghost = { k: arm, ...toWorld(e.clientX, e.clientY) };
});
cv.addEventListener('contextmenu', e => e.preventDefault());
// The pad is a trackpad for the water spot: touching it sprays where you last aimed after a moment to aim (READY), dragging moves the spot, letting go leaves it there.
const J = $('#joy'), knob = J.firstElementChild, GAIN = 2.6, READY = .3; let jid = null, jp = null, wait = 0; // GAIN: road pixels per thumb pixel. READY: seconds. A mouse aims before it clicks, so it has none
const nudge = (dx, dy) => { aim = { x: Sim.clamp(aim.x + dx, L, R), y: Sim.clamp(aim.y + dy, ...K.reach) }; };
const showKnob = () => { const x = (aim.x - 240) / 174, y = (aim.y - 250) / 205, m = J.offsetWidth * .3 / Math.max(1, Math.hypot(x, y)); knob.style.transform = `translate(${x * m}px,${y * m}px)`; };
J.addEventListener('pointerdown', e => { if (mode !== 'play' || s.phase !== 'play') return; audio(); jid = e.pointerId; jp = [e.clientX, e.clientY]; lesson.busy(); lesson.act('pad'); spray = true; wait = READY; try { J.setPointerCapture(jid); } catch {} });
J.addEventListener('pointermove', e => { if (e.pointerId !== jid) return; lesson.busy(); if (lesson.frozen('pad')) lesson.act('pad'); if (!lesson.frozen()) spray = true; nudge((e.clientX - jp[0]) * GAIN / view.sc, (e.clientY - jp[1]) * GAIN / view.sc); jp = [e.clientX, e.clientY]; });
for (const el of [cv, J]) for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId === driveId) driveId = null; if (e.pointerId === jid) { jid = null; spray = false; } });
addEventListener('keydown', e => { keys[e.code] = 1; if (mode !== 'play' || paused) return; if (!e.repeat && (DIR[e.code] || e.code === 'Space')) lesson.act(DIR[e.code] ? 'road' : 'pad'); const n = +e.key; if (s.phase === 'clear') { if (n >= 1 && n <= 3 && !$('#pick').classList.contains('hide')) choose(s.offer[n - 1]); return; } if (n >= 1 && n <= 5) pick(CARDS[n - 1][0]); if (e.code === 'Escape') drop(); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => { delete keys[e.code]; }); addEventListener('blur', () => { keys = {}; driveId = null; });
const rest = () => { paused = document.hidden || !!document.querySelector('dialog[open]'); mix(); }; // also silences the crowd and the siren
document.addEventListener('visibilitychange', rest);

// ---------- settings, kept between visits. Until the player picks a side, each visit shows one at random
const opt = { sound: true, buzz: true }; try { Object.assign(opt, JSON.parse(localStorage.getItem('makhtazit-set'))); } catch {}
const setOpt = o => { Object.assign(opt, o); if (out) out.gain.value = opt.sound ? .5 : 0; try { localStorage.setItem('makhtazit-set', JSON.stringify(opt)); } catch {} };
const buzz = p => { if (opt.buzz && navigator.vibrate) navigator.vibrate(p); };
const paint0 = () => paint($('#start')), box = $('#set');
$('#sound').checked = opt.sound; $('#sound').onchange = e => { audio(); setOpt({ sound: e.target.checked }); beep(660, .1, 'triangle', .2); };
$('#buzz').checked = opt.buzz && !!navigator.vibrate; $('#buzz').disabled = !navigator.vibrate; $('#nobuzz').classList.toggle('hide', !!navigator.vibrate); $('#buzz').onchange = e => { setOpt({ buzz: e.target.checked }); buzz(60); };
$('#joyl').checked = hands.toggle('joyl', !!opt.joyl); $('#joyl').onchange = e => { hands.toggle('joyl', e.target.checked); setOpt({ joyl: e.target.checked }); };
box.querySelectorAll('[name=side]').forEach(r => r.onchange = () => { Art.side = r.value; setOpt({ side: r.value }); paint0(); draw(); });
document.querySelectorAll('.gear').forEach(b => b.onclick = () => { drop(); driveId = to = null; box.querySelector(`[value=${Art.side}]`).checked = true; box.showModal(); rest(); });
for (const d of document.querySelectorAll('dialog')) { d.onclose = rest; d.lastElementChild.onclick = () => d.close(); d.onclick = e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }; }

// ---------- high scores: Firestore over plain REST, no SDK. One row per name, like an arcade machine, and firestore.rules only lets a row go up
// ponytail: the browser reports its own score. App Check stops plain scripts, not someone patient with this page's console. If it happens: replay the night on a server
const DB = { id: 'makhtazit', app: '1:1050303156863:web:df81c035951eed3f26e54a', key: 'AIzaSyAetBF3x5Zi5xMgnXHTiC1rgeSX3ffpRVg', site: '6LelIFMuAAAAAJ3euNwRPh1rvUDNnvT-vlBu7ALb' }; // Firebase project, web app, web API key, reCAPTCHA Enterprise key: all public by design. null: points and no table
// No swearing: whole words, then pieces that are rude anywhere. Read as typed and again with letters only (ז ו נ ה). The same list is in firestore.rules
const BAD = /^(?:(.*[^א-תa-z])?[הבל]?(זו+נ(ה|ות)|זי+ן|זיו+(ן|נים)|זובי|[כק]ו+ס(ית)?|חרא|חאר(ה|ות)|שמוק|אונס|סקס|מפגר(ת|ים)?|כושי(ת|ם)?|ניגר|ass|arse|cock|dick|kus|zona|zayin|manyak|fags?|cum|sex|rape|rapist|(bull)?sh[i1]+t(ty|head)?|tits|boobs|nazis?|kys)([^א-תa-z].*)?|.*(שרמו+ט([^י]|$)|שרמו+תה|שרלילה|(ב[ןנ]|בת)זו+נ|בןכלב|[מת]זדי+[ןנ]|זדיי+[ןנ]|זיי+ן|מזיי+נ|זיי+נ[תו]|[כק]ו+ס[אע]ו?י?[מח]|כוסומו|כס[אע]מק|כסאומו|עלה?זובי|מניא[קכ]|מנאיי?[קכ]|קוקסינל|ערבוש|תמצו+ץ|מוצצת|פדופיל|פורנו|ימחשמ|מוו+תל|היטלר|נאצי|fu+c+k|fck|b[i1]+tch|n[i1]+gg(a|er)|cunt|whore|slut|pussy|penis|asshole|bastard|fagg?ot|retard|hitler|porn|dildo|jizz|blowjob|suckm|benzona|sharmo?u+ta|ku+s+(emek|[ie]ma|o+mo|omak)).*)$/, rude = n => [n.toLowerCase(), n.toLowerCase().replace(/[^א-תa-z]/g, '')].some(t => BAD.test(t));
const board = $('#board'), num = n => n.toLocaleString('he'), note = t => $('#note').textContent = t; let pts = 0, asked = 0; // pts: last night's points, until they are on the table
const send = async (url, method, body, head) => { const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...head }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(8000) }); if (!r.ok) throw r.status; return r.json(); };
let pass, till = 0; // App Check: Google vouches that this is a browser on our site. Nothing of it loads before the table opens, and one pass lasts about an hour
const check = () => { if (pass && Date.now() < till) return pass; till = Infinity; return pass = Promise.race([vouch(), new Promise((_, no) => setTimeout(no, 12000))]).catch(() => { pass = null; throw 'check'; }); };
async function vouch() {
  if (!self.grecaptcha) await new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: 'https://www.google.com/recaptcha/enterprise.js?render=' + DB.site, onload: ok, onerror: no })));
  await new Promise(ok => grecaptcha.enterprise.ready(ok)); const recaptchaEnterpriseToken = await grecaptcha.enterprise.execute(DB.site, { action: 'board' });
  const r = await send(`https://firebaseappcheck.googleapis.com/v1/projects/${DB.id}/apps/${DB.app}:exchangeRecaptchaEnterpriseToken?key=${DB.key}`, 'POST', { recaptchaEnterpriseToken }); till = Date.now() + parseInt(r.ttl) * 1000 - 60000; return r.token;
}
const ask = async (path, method, body) => send(`https://firestore.googleapis.com/v1/projects/${DB.id}/databases/(default)/documents${path}`, method, body, { 'X-Firebase-AppCheck': await check() });
const sorry = (e, t) => e === 'check' && navigator.onLine ? 'גוגל לא השתכנעה שאתם בני אדם. אם יש לכם חוסם פרסומות, כבו אותו ונסו שוב' : t;
async function rows() {
  const me = ++asked; note('רגע, סופרים...');
  try {
    const got = await ask(':runQuery', 'POST', { structuredQuery: { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }], limit: 10 } }); if (me !== asked) return;
    const who = d => decodeURIComponent(d.name.split('/').pop()), list = got.filter(r => r.document && !rude(who(r.document))).map(({ document: d }) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), n = who(d); a.textContent = n; b.textContent = num(+d.fields.score.integerValue); li.append(a, b); li.classList.toggle('me', n === opt.name); return li; });
    $('#rows').replaceChildren(...list); note(list.length ? '' : 'עוד אין פה אף אחד. הזדמנות.');
  } catch (e) { if (me === asked) note(sorry(e, 'הטבלה לא עונה כרגע. נסו שוב עוד מעט')); }
}
function openBoard() { $('#put').classList.toggle('hide', !pts); $('#put p').innerHTML = `עשיתם <b>${num(pts)}</b> נקודות. השם יופיע לכולם`; $('#name').value = opt.name || ''; $('#rows').replaceChildren(); board.showModal(); rest(); rows(); }
$('#top').onclick = $('#pts').onclick = () => { if (DB) openBoard(); }; $('#top').classList.toggle('hide', !DB);
$('#put').onsubmit = async e => {
  e.preventDefault(); const go = $('#put button'), n = $('#name').value.trim().replace(/ +/g, ' '); if (go.disabled) return; if (rude(n)) return note('השם הזה לא עובר ליד סבתא. בחרו שם אחר'); go.disabled = true;
  try { await ask('/scores/' + encodeURIComponent(n), 'PATCH', { fields: { score: { integerValue: pts } } }); pts = 0; setOpt({ name: n }); $('#put').classList.add('hide'); rows(); }
  catch (e) { asked++; note(e === 403 ? `השם ${n} כבר בטבלה, עם ניקוד לפחות כזה. שברו אותו או בחרו שם אחר` : sorry(e, 'לא הצלחנו לרשום אתכם. נסו שוב עוד מעט')); }
  go.disabled = false;
};
function begin() { audio(); if (AC) AC.resume(); s = Sim.create(Date.now() & 0xffff, lesson.begin()); mode = 'play'; hud.c = hud.q = hud.n = undefined; hud.t = -9; parts = []; pops = []; cars = []; told = {}; to = driveId = jid = null; spray = false; aim = { x: 240, y: 300 }; wet = []; for (const q of ['#start', '#end', '#pick']) $(q).classList.add('hide'); $('#hud').classList.remove('hide'); $('#deck').classList.remove('hide'); resize(); }
$('#go').onclick = $('#again').onclick = begin; $('#redo').onclick = () => { lesson.reset(); begin(); };

// ---------- loop
function hud() {
  const set = (id, v) => { const e = $(id); e.querySelector('i').style.width = v + '%'; e.querySelector('b').textContent = Math.round(v); };
  set('#chaos', s.chaos); set('#trust', s.trust); $('#cnt').textContent = `${s.got}/${s.need}`; $('#rnd').textContent = `${s.round}/${K.rounds.length}`;
  for (const k in card) { const u = card[k].querySelector('u'), q = k[1] === 'q' ? s.squads[+k[2]] : null, v = q ? (q.out ? q.out / 9 : 0) : s.cd[k] / K.cd[k]; u.style.transform = `scaleY(${v})`; if (q) { const b = card[k].querySelector('s'); b.style.width = q.m + '%'; b.style.background = q.m < 40 ? '#ff5436' : '#7fe08a'; } }
  const T = $('#tank'); T.querySelector('u').style.transform = `scaleY(${s.water / 100})`; T.querySelector('b').textContent = Math.round(s.water) + '%'; T.classList.toggle('low', s.water < 20 && !s.truck.filling);
  $('#msg').style.bottom = (view.vh >= view.vw ? $('#deck').offsetHeight + 8 : 16) + 'px'; banner();
  if (!(now - hud.n < .5)) { if (s.phase === 'play' && s.chaos > 12 && s.chaos > hud.c + .2) hud.t = now; hud.c = s.chaos; hud.n = now; } // compared twice a second: the rise per frame is tiny
  $('#chaos').classList.toggle('up', now - hud.t < .7);
  if (s.trust < hud.q - .8) { const q = $('#trust').classList; q.remove('hit'); void $('#trust').offsetWidth; q.add('hit'); hud.q = s.trust; } else if (s.trust > hud.q || hud.q === undefined) hud.q = s.trust; else hud.q -= .02;
  for (const k in card) { const l = s.lock[k] > s.round; card[k].classList.toggle('lock', l); if (l) card[k].dataset.l = 'סיבוב ' + s.lock[k]; card[k].classList.toggle('new', !l && s.lock[k] > 1 && lesson.isNew(k)); }
}
let last = 0, acc = 0, hudT = 0;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; if (paused) return; now += dt; tick(dt); draw();
  if ((hudT -= dt) < 0) { hudT = .08; if (mode !== 'menu') hud(); mix(); }
}
const DIR = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1] }; let rolling = false;
const spraying = () => spray || !!keys.Space; // space sprays too, for trackpads
function tick(dt) {
  if (mode === 'play' && !paused) { const v = lesson.tick(dt); if (keys.Space || Object.keys(DIR).some(k => keys[k])) lesson.busy(); lesson.pointer(now); if (!v) { showKnob(); return; } dt *= v; }
  let kx = 0, ky = 0; for (const k in DIR) if (keys[k]) { kx += DIR[k][0]; ky += DIR[k][1]; }
  if (driveId === null && (kx || ky || rolling)) { to = { x: s.truck.x + kx * 60, y: s.truck.y + ky * 60 }; rolling = !!(kx || ky); } // keys drive to a point just ahead, and to where the truck is once they are up
  wait -= dt; const on = keys.Space || (spray && wait <= 0); if (mode === 'play') showKnob();
  const inp = mode === 'play' ? { to, aim: on ? aim : null } : {}; if (acc + dt >= 1 / 60 && driveId === null) to = null;
  acc += dt; while (acc >= 1 / 60) { acc -= 1 / 60; if (mode === 'menu' && (s.t > 40 || s.phase !== 'play')) s = Sim.create(Date.now() & 0xffff); Sim.step(s, 1 / 60, inp); }
  events(); shake = Math.max(0, shake - dt * 22); flash = Math.max(0, flash - dt * 4);
  for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vz !== undefined) { p.z += p.vz * dt; p.vz -= 360 * dt; if (p.z < 0) p.z = 0; } }
  parts = parts.filter(p => p.t < p.life); for (const p of pops) p.life += dt; pops = pops.filter(p => p.life < 1.5);
  if (s.phase === 'won' && s.endT > 1.8 && Math.random() < dt * 3.2) { const i = Math.random() * 4 | 0, d = i < 2 ? 1 : -1, x = [99, 193, 287, 381][i]; if (!cars.some(c => c.x === x && Math.abs(c.y - (d > 0 ? -40 : 800)) < 90)) cars.push({ x, d, y: d > 0 ? -40 : 800, i: Math.random() * 6 | 0 }); }
  for (const c of cars) if (!(Math.abs(s.truck.x - c.x) < 36 && (s.truck.y - c.y) * c.d > 0 && (s.truck.y - c.y) * c.d < 82)) c.y += c.d * 190 * dt; cars = cars.filter(c => c.y > -60 && c.y < 830);
  for (const w of wet) w.t += dt; wet = wet.filter(w => w.t < 12);
}
// ---------- first-time lessons
const lesson = Ftue({
  get s() { return s; }, view: () => view, screen: (x, y) => [view.ox + x * view.sc, view.oy + y * view.sc], spot: () => aim, bubbleAt: p => bubbleAt(p), calmT: () => s.calmT || 0,
  say: (t, ms) => t ? say(t, ms) : $('#say').classList.remove('on'), cheer: () => { beep(660, .1, 'triangle', .2); setTimeout(() => beep(990, .18, 'triangle', .2), 90); pops.push({ t: ['אלופים!', 'אש עליכם!', 'כפיים!'][Math.random() * 3 | 0], x: 240, y: 470, col: '#a7f0ae', life: 0, big: 1 }); },
  freeze: go => { beep(520, .12, 'sine', .2, 780); if (go !== 'road') driveId = null; to = null; drop(); }, // a finger resting on the stick keeps spraying once the game goes on
});
lesson.seenFill = () => lesson.seen().fill; $('#redo').classList.toggle('hide', lesson.fresh()); view.dpr = Math.min(devicePixelRatio || 1, 2);
s = Sim.create(5); for (let i = 0; i < 60 * 13; i++) Sim.step(s, 1 / 60, {}); s.ev.length = 0; // the menu opens mid-event
addEventListener('resize', resize); resize(); draw(); if (document.fonts) document.fonts.ready.then(() => { resize(); draw(); }); requestAnimationFrame(frame);
Art.load.then(() => { Art.side = opt.side || Art.SIDES[Math.random() * 2 | 0]; paint0(); icons(); draw(); });
self.__game = { get s() { return s; }, begin, tick, draw, hud, view: () => view, to: p => to = p, aim: p => { if (p) aim = { x: p.x, y: p.y }; spray = !!p; }, spot: () => aim, lesson, mode: () => mode, pause: v => paused = v };
}
