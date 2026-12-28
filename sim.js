// Game rules only: no DOM, no drawing. index.html renders it, test.js plays it with bots.
// World is 480 x 740 units, y grows toward the police base at the bottom.
(function (root) {
const W = 480, H = 740, L = 66, R = 414;
const K = { // every tuning number lives here
  jetR: 30, jetV: 1200, drain: 6, refill: 55, guard: 6, strip: [540, 612], reach: [45, 455], snap: 46, // reach: how far up and down the road water can land
  hot: .45, violent: .8, agRange: 78, fireRange: 82,
  rounds: [{ n: [1, 1] }, { n: [2, 3] }, { n: [4, 4] }, { n: [5, 5], crowd: 12 }, { n: [6, 6], crowd: 18 }], gap: 24, // instigators per wave inside each round
  fw: { every: 6.5, fly: 1.35, r: 38, jam: .9, leak: 10, net: 5, max: 3 }, heal: 15, gain: 30, third: 12, ok: 6, miss: 10, scar: .3, // scar: trust lost per point of the round's worst chaos
  pts: { caught: 100, ev: 500, trust: 20, sec: 5, par: 600 }, // points: per instigator and per event, and for a full night also per point of trust and per second under par
  cd: { horse: 17, stun: 14, pa: 12 }, stunR: 84, stunMin: 30, paR: 98,
};
const SPOTS = [[130, 150], [250, 110], [355, 185], [165, 300], [330, 330], [215, 430]];
const HYDRANTS = [[400, 600], [80, 600]];
const BASE = [[150, 690], [330, 690], [240, 700]];
// Upgrades, one per round, kept for the night. Every stream carries every water upgrade, so they multiply.
// jet: changes the water itself (each offer has at least one). with: what it combines with.
const UPS = {
  straight: { jet: 1, with: ['twin', 'hop'] }, twin: { jet: 1, with: ['hop', 'asphalt'] }, hop: { jet: 1, with: ['twin', 'asphalt'] }, wide: { jet: 1, with: ['twin', 'asphalt'] }, asphalt: { jet: 1, with: ['hop', 'twin'] },
  tank: { with: ['hush', 'twin'] }, shield: { with: [] }, hush: { with: ['tank', 'third'] }, talk: { with: ['third', 'hush'] }, third: { with: ['hush', 'talk'] },
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// first: the guided opening round. lock: tool -> the round it opens in, for players who have not met it yet.
function create(seed = 1, { first = false, lock = {} } = {}) {
  const s = { first, lock, hold: false, rnd: rng(seed), t: 0, trust: 75, round: 0, caught: 0, total: K.rounds.reduce((a, r) => a + sum(r.n), 0), up: {}, evOk: 0, hurt: 0, id: 0, ev: [] };
  const later = ['car', 'child', 'rival']; s.evq = ['amb']; while (later.length) s.evq.push(later.splice(s.rnd() * later.length | 0, 1)[0]); s.evAll = s.evq.length;
  round(s);
  return s;
}
const sum = a => a.reduce((x, y) => x + y, 0);
// A round is a fresh street. Only public trust and the upgrades carry over: trust is the health bar of the night.
function round(s) {
  const n = K.rounds[s.round++].n;
  Object.assign(s, { phase: 'play', offer: null, chaos: 0, peak: 0, water: 100, wave: 0, got: 0, need: sum(n), people: [], fires: [], zones: [], shots: [], pud: [], amb: null, away: null, event: null, evDone: s.round === 1, horses: null, pa: null, cd: { horse: 0, stun: 0, pa: 0 } });
  s.truck = { x: 240, y: 590, tx: 240, ty: 590, vx: 0, vy: 0, a: -Math.PI / 2, jet: null, fly: 0, jam: 0, net: 0, hop: [] };
  s.squads = BASE.slice(0, s.up.third ? 3 : 2).map(([x, y], i) => ({ i, x, y, tx: x, ty: y, a: -Math.PI / 2, m: 100, out: 0, cops: Array.from({ length: 6 }, (_, j) => ({ x: x + (j - 2.5) * 14, y, mv: 0 })) }));
  for (const [x, y] of SPOTS) for (let i = 0; i < (s.first && s.round === 1 ? 13 : 20); i++) crowd(s, x, y);
  s.hold = s.first && s.round === 1; if (s.hold) { s.water = 40; s.fires.push({ id: s.id++, x: 312, y: 340, hp: 100, t: 0 }); s.ev.push({ k: 'start', n: 0 }); } else wave(s); // guided: one fire and no instigators until hold is lifted
}
function offer(s) { // three different upgrades, never one you own, always at least one that changes the water
  const left = Object.keys(UPS).filter(k => !s.up[k] && (k !== 'third' || s.trust > 25)), out = [];
  const take = from => { const k = from[s.rnd() * from.length | 0]; if (k) { out.push(k); left.splice(left.indexOf(k), 1); } };
  take(left.filter(k => UPS[k].jet)); take(left); take(left); return out;
}
function pick(s, k) { // an upgrade, or 'heal' to give it up for trust
  if (s.phase !== 'clear' || (k !== 'heal' && !s.offer.includes(k))) return false;
  if (k === 'heal') trust(s, K.heal); else { s.up[k] = 1; if (k === 'third') trust(s, -K.third); }
  round(s); return true;
}
function crowd(s, x, y, from) {
  const a = s.rnd() * 6.283, r = Math.sqrt(s.rnd()) * 58;
  const hx = clamp(x + Math.cos(a) * r, L + 8, R - 8), hy = clamp(y + Math.sin(a) * r, 46, 560);
  const p = { id: s.id++, x: from ? from[0] : hx, y: from ? from[1] : hy, hx, hy, vx: 0, vy: 0, h: s.rnd() * .2, wet: 0, legit: 0, scare: 0, sx: 0, sy: 0, calm: 0, look: s.rnd(), mv: 0, thr: s.rnd() * 3 };
  s.people.push(p); return p;
}
function wave(s) {
  const r = K.rounds[s.round - 1], n = r.n[s.wave++], first = s.wave === 1, angry = first && s.round > 1 && s.trust < 45; s.waveT = 0;
  for (let i = 0; i < n; i++) {
    const p = crowd(s, 0, 0, [120 + s.rnd() * 240, 14]);
    Object.assign(p, { ag: 1, seen: 0, st: 'walk', clock: 0, stun: 0, hold: 0, lit: 0, h: 1, fw: (s.round === 1 && first ? s.first ? 99 : 8 : 3) + s.rnd() * 3 }); aim(s, p);
  }
  // Public trust is not just a score: when it is low, more and angrier people show up.
  const extra = first ? (r.crowd || 0) + (angry ? 20 : 0) : 0;
  for (let i = 0; i < extra; i++) { const sp = SPOTS[i % SPOTS.length], p = crowd(s, sp[0], sp[1], [i % 2 ? L : R, 60 + s.rnd() * 300]); if (angry) p.h = .36; }
  s.ev.push({ k: first && !(s.first && s.round === 1) ? 'start' : 'more', n, angry });
}
function aim(s, p) { // instigators look for quiet people far from police
  let best = -1e9;
  for (const [x, y] of SPOTS) {
    const o = { x, y }, police = Math.min(dist(o, s.truck), ...s.squads.map(q => dist(o, q)));
    const taken = s.people.filter(q => q.ag && q !== p && Math.hypot(q.gx - x, q.gy - y) < 40).length;
    const v = Math.min(police, 260) - taken * 150 - s.fires.filter(f => dist(f, o) < 70).length * 90 + s.rnd() * 110;
    if (v > best) { best = v; p.gx = x + (s.rnd() - .5) * 30; p.gy = y + (s.rnd() - .5) * 30; }
  }
  p.st = 'walk'; p.clock = 0; p.lit = 0;
}
// A police line cuts the line of sight, so anger does not jump over it.
function cut(s, a, b) {
  for (const q of s.squads) {
    if (q.out) continue;
    const c = q.cops[0], d = q.cops[5], o = (p, r, t) => (r.x - p.x) * (t.y - p.y) - (r.y - p.y) * (t.x - p.x);
    if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true;
  }
  return false;
}
const near = (s, o, r, f) => { let n = 0; for (const p of s.people) if (f(p) && dist(p, o) < r) n++; return n; };
const isHot = p => !p.ag && p.h > K.hot, isCalm = p => !p.ag && p.h <= K.hot;
const trust = (s, d) => { s.trust = clamp(s.trust + d, 0, 100); };

// Facing for a line dropped at (x,y): toward the nearest trouble.
function facing(s, x, y) {
  if (s.event && s.event.k === 'rival') return Math.atan2(s.event.y - y, s.event.x - x) || 0;
  let b = null, bd = 260;
  for (const o of [...s.people.filter(p => p.ag), ...s.fires, ...s.zones]) { const d = Math.hypot(o.x - x, o.y - y); if (d < bd && d > 4) { bd = d; b = o; } }
  return b ? Math.atan2(b.y - y, b.x - x) : -Math.PI / 2;
}
function send(s, k, x, y) {
  if (s.phase !== 'play' || s.lock[k] > s.round) return false;
  x = clamp(x, L + 10, R - 10); y = clamp(y, 40, 705);
  if (k === 'sq0' || k === 'sq1') {
    const q = s.squads[+k[2]]; if (q.out) return false;
    q.a = facing(s, x, y); q.tx = x; q.ty = y; q.tg = null; q.post = !!(s.event && s.event.k === 'rival'); s.ev.push({ k: 'order', x, y }); return true;
  }
  if (s.cd[k] > 0) return false;
  s.cd[k] = K.cd[k];
  if (k === 'horse') {
    const a = Math.atan2(y - 720, x - 240), d = Math.hypot(x - 240, y - 720) + 95;
    s.horses = { x: 240, y: 720, a, left: d, back: 0, hit: new Set() };
  } else if (k === 'stun') {
    const bad = near(s, { x, y }, K.stunMin, () => true);
    if (bad) { trust(s, -2.5 * bad); s.hurt += bad; }
    for (const p of s.people) { const d = dist(p, { x, y }); if (d < K.stunR) { run(p, p.x - x, p.y - y, 1.7); if (p.ag) p.stun = Math.max(p.stun, .8); else p.h = clamp(p.h + (p.h > K.hot ? -.32 : .16), 0, 1); } }
    s.ev.push({ k: 'stun', x, y, bad });
  } else if (k === 'pa') { s.pa = { x, y, t: 4.5 }; s.ev.push({ k: 'pa', x, y }); }
  return true;
}
// A spot worth a stun grenade: nobody close enough to be hurt (with room for a finger's error), no police line on it, many angry people in range and few calm ones. Null when there is none right now.
function stunSpot(s) {
  let best = null, top = 3;
  for (const z of s.zones) for (let i = 0; i < 16; i++) for (let r = 36; r <= K.stunR + 12; r += 8) {
    const p = { x: z.x + Math.cos(i * Math.PI / 8) * r, y: z.y + Math.sin(i * Math.PI / 8) * r }; if (p.x < L + 24 || p.x > R - 24 || p.y < 110 || p.y > 460 || near(s, p, K.stunMin + 12, () => true) || s.squads.some(q => dist(q, p) < 55)) continue;
    const n = near(s, p, K.stunR - 6, isHot) - near(s, p, K.stunR, isCalm); if (n > top) { top = n; best = p; }
  }
  return best;
}
// How many angry people still shield an instigator. 0 means the police can take them.
const guard = (s, p) => Math.max(0, near(s, p, 42, isHot) - K.guard);
function arrest(s, p) { // tap an instigator: the closest free squad goes after them
  if (s.phase !== 'play' || !p.seen || p.st === 'held') return false;
  const q = s.squads.filter(q => !q.out && !q.post).sort((a, b) => (a.tg != null && a.tg !== p.id) - (b.tg != null && b.tg !== p.id) || dist(a, p) - dist(b, p))[0];
  if (!q) return false;
  for (const o of s.squads) if (o.tg === p.id) o.tg = null;
  q.tg = p.id; s.ev.push({ k: 'order', x: p.x, y: p.y }); return true;
}
function run(p, dx, dy, t) { const d = Math.hypot(dx, dy) || 1; p.sx = dx / d; p.sy = dy / d; p.scare = t; }

function step(s, dt, inp) {
  if (s.phase !== 'play') { after(s, dt); return; }
  s.t += dt;
  for (const k in s.cd) s.cd[k] = Math.max(0, s.cd[k] - dt);
  drive(s, dt, inp.to); jet(s, dt, inp.aim); police(s, dt); cavalry(s, dt); events(s, dt); instigators(s, dt); shots(s, dt); people(s, dt); zones(s);
  // chaos
  let v = 0; for (const p of s.people) if (!p.ag && p.h > K.violent) v++;
  const up = Math.min(v, 40) * .026 + s.fires.length * .19;
  s.chaos = clamp(s.chaos + (up > .3 ? up : -1.6) * dt, 0, 100); if (s.first && s.round === 1) { s.chaos = Math.min(s.chaos, 45); s.trust = Math.max(s.trust, 45); } s.peak = Math.max(s.peak, s.chaos); // the guided round cannot be lost
  // waves, then the next round
  s.waveT += dt;
  let ags = s.people.reduce((n, p) => n + (p.ag && p.st !== 'held' ? 1 : 0), 0); const last = s.wave === K.rounds[s.round - 1].n.length;
  if (s.hold) s.waveT = 0; else if (!last && (!s.wave || s.waveT > K.gap || (!ags && s.waveT > 4))) { wave(s); ags = 1; }
  if (s.chaos >= 100) end(s, 'chaos');
  else if (s.trust <= 0) end(s, 'trust');
  else if (last && !ags && s.evDone && !s.fires.length && !s.zones.length && !s.event && !s.amb && !s.away) {
    s.scar = Math.round(s.peak * K.scar); trust(s, -s.scar); // the street forgets, the public does not
    if (s.trust <= 0) end(s, 'trust'); else if (s.round === K.rounds.length) end(s, 'won');
    else { s.phase = 'clear'; s.endT = 0; s.truck.jet = null; s.shots = []; s.offer = offer(s); s.ev.push({ k: 'clear!', n: s.round }); }
  }
}
function end(s, how) {
  s.phase = how; s.endT = 0; s.time = s.t; s.truck.jet = null;
  const P = K.pts; s.pts = s.caught * P.caught + s.evOk * P.ev + (how === 'won' ? Math.round(s.trust) * P.trust + Math.max(0, Math.floor(P.par - s.t)) * P.sec : 0);
  s.stars = how !== 'won' ? 0 : 1 + (s.trust >= 60) + (s.evOk === s.evAll);
  s.ev.push({ k: 'end', how });
}
function after(s, dt) { // epilogue: on a win the crowd clears the road and traffic returns
  s.endT += dt;
  const good = s.phase === 'won' || s.phase === 'clear';
  if (good) for (const p of s.people) { if (s.phase === 'won') p.leave = 1; p.h = Math.min(p.h, .2); p.scare = 0; }
  if (good) { for (const q of s.squads) { q.out = 1; q.m = 100; [q.tx, q.ty] = BASE[q.i]; } police(s, dt); }
  people(s, dt);
}

// The truck glides to wherever the finger points, always facing the crowd, like an arcade ship.
function drive(s, dt, to) {
  const t = s.truck; if (to) { t.tx = clamp(to.x, L + 20, R - 20); t.ty = clamp(to.y, ...K.strip); }
  const dx = t.tx - t.x, dy = t.ty - t.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; let sp = Math.min(290, d * 6);
  const nose = { x: t.x + ux * 22, y: t.y + uy * 34 }; t.blocked = false;
  if (d > 6) for (const p of s.people) if (dist(p, nose) < 22) { t.blocked = true; if (isCalm(p) && p.scare <= 0) run(p, (p.x - t.x) || 1, (p.y - t.y) * .3, .35); }
  if (t.blocked) sp = Math.min(sp, 85); // never drives over people: it slows down while they step aside
  t.vx += (ux * sp - t.vx) * Math.min(1, dt * 10); t.vy += (uy * sp - t.vy) * Math.min(1, dt * 10);
  for (const f of solids(s)) { const fx = f.x - t.x, fy = f.y - t.y, fd = Math.hypot(fx, fy) || 1, v = (t.vx * fx + t.vy * fy) / fd; if (fd < 46 && v > 0) { t.vx -= fx / fd * v; t.vy -= fy / fd * v; } }
  t.x = clamp(t.x + t.vx * dt, L + 20, R - 20); t.y = clamp(t.y + t.vy * dt, ...K.strip);
  t.a += (-Math.PI / 2 + clamp(t.vx / 260, -1, 1) * .42 - t.a) * Math.min(1, dt * 9);
  t.hyd = HYDRANTS.some(([x, y]) => Math.hypot(t.x - x, t.y - y) < 56); t.filling = t.hyd && !t.fly && s.water < 100; // spraying and filling never happen together
  if (t.filling) s.water = Math.min(100, s.water + K.refill * dt);
}

// The player moves a spot on the road (inp.aim) and it stays where they left it. Near a fire or an instigator it locks on.
function snap(s, a) {
  const o = { x: clamp(a.x, L, R), y: clamp(a.y, ...K.reach) }; let best = K.snap, hit = null;
  for (const c of [...s.fires, ...s.people.filter(p => p.ag && p.seen && p.st !== 'held')]) { const d = dist(c, o); if (d < best) { best = d; hit = c; } }
  return hit ? { x: hit.x, y: Math.min(hit.y, K.reach[1]), lock: 1 } : { ...o, lock: 0 };
}
// Water takes time to fly, so the stream bends behind the aim like a snake and sways a little. u: 0 at the nozzle, 1 where it lands.
// side is the lane of a double stream (-1, 1), or 0. The straight upgrade removes both, and its stream pierces: it also hits everything angry on the way.
function flow(s, u, side) {
  const t = s.truck, tr = t.tr, now = tr[tr.length - 1], d = dist(now, t), old = s.up.straight ? 0 : (.04 + d / 2200) * u; let i = tr.length - 1; while (i > 0 && s.t - tr[i].t < old) i--;
  const a = tr[i], dx = a.x - t.x, dy = a.y - t.y, l = Math.hypot(dx, dy) || 1, sway = s.up.straight ? 0 : Math.sin(s.t * 9 - u * 6.5) * (6 + d * .022) * (side ? side * (Math.sin(u * Math.PI) * 1.2 + .35 * u) : Math.min(1, u * 1.7)), off = sway + side * 18 * u; // two streams braid, then meet on the target
  return { x: t.x + dx * u - dy / l * off, y: t.y + dy * u + dx / l * off };
}
function jet(s, dt, aim) {
  const t = s.truck, U = s.up; t.jam = Math.max(0, t.jam - dt); if (s.water >= 15) t.dry = false; // an empty tank needs some pressure back before it sprays
  if (!aim || s.water <= 0 || t.dry || t.jam > 0) { t.jet = t.tr = null; t.fly = 0; return; }
  s.water = Math.max(0, s.water - K.drain * (U.twin ? 1.25 : 1) * dt); if (!s.water) { t.dry = true; s.ev.push({ k: 'empty' }); }
  const g = snap(s, aim); (t.tr = t.tr || []).push({ x: g.x, y: g.y, t: s.t }); if (t.tr.length > 40) t.tr.shift();
  const e = flow(s, 1, 0), d = dist(e, t) || 1, ux = (e.x - t.x) / d, uy = (e.y - t.y) / d;
  if (t.fly < 1 && (t.fly += K.jetV / d * dt) < 1) return; // fly: how much of the way the front of the water has covered. It touches nothing until it lands
  const rad = U.wide ? 54 : K.jetR, soft = U.wide ? .35 : 1, ends = U.twin ? [flow(s, 1, -1), flow(s, 1, 1)] : [e], hops = []; let calm = 0;
  ends.forEach((c, i) => {
    calm += soak(s, dt, c, ux, uy, rad, (U.wide ? .85 : 1) * (U.straight ? 1.35 : 1), soft, U.straight ? d : 0);
    if (!U.hop) return;
    let h = t.hop[i]; const ok = p => p && !p.gone && (p.ag ? p.seen && p.st !== 'held' && p.stun < 1.6 : p.h > K.hot) && dist(p, c) > rad && dist(p, c) < 150 && !hops.some(o => dist(o, p) < 40);
    if (!ok(h)) h = t.hop[i] = s.people.filter(ok).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (h) { const o = { x: h.x, y: h.y, fx: c.x, fy: c.y }; hops.push(o); soak(s, dt, o, 0, 0, 28, .8, 0, 0); }
  });
  if (calm > 1) { trust(s, -Math.min(calm, 9) * .24 * soft * dt); s.calmT = (s.calmT || 0) + dt * soft; if (s.calmT > .7) { s.calmT = 0; s.ev.push({ k: 'calm', x: e.x, y: e.y, n: calm }); } }
  s.fires = s.fires.filter(f => f.hp > 0);
  if (U.asphalt) for (const c of [...ends, ...hops]) { const w = s.pud.find(w => dist(w, c) < 20); if (w) w.t = 0; else s.pud.push({ x: c.x, y: c.y, t: 0, r: rad + 14 }); }
  t.jet = { x: e.x, y: e.y, calm: calm * soft, ends, hops, r: rad, lock: g.lock };
}
// Water landing at c. soft 0 = only angry people are touched. pierce = how far back along the stream it still hits angry people and fires. Returns how many calm people got wet.
function soak(s, dt, c, ux, uy, rad, power, soft, pierce) {
  let calm = 0; const back = o => { const px = o.x - c.x, py = o.y - c.y, along = -(px * ux + py * uy); return along > 0 && Math.abs(px * uy - py * ux) < 18 ? along : 1e9; };
  for (const p of s.people) {
    if (dist(p, c) > rad) { const b = soft ? back(p) : 1e9; if (b > 55 && !(b < pierce && (p.ag || p.h > K.hot || p.legit > 0))) continue; }
    if (p.ag) { if (p.seen) p.stun = 1.7; continue; }
    if (p.h > K.hot) p.legit = 2.6; else if (!soft && p.legit <= 0) continue;
    p.vx += ux * 460 * soft * dt; p.vy += uy * 460 * soft * dt; p.wet = 2.5;
    if (p.legit > 0) { const was = p.h; p.h = Math.max(0, p.h - 1.15 * power * dt); if (was >= .3 && p.h < .3 && s.rnd() < .5) p.leave = 1; }
    else { p.h = Math.min(1, p.h + .3 * soft * dt); calm++; }
  }
  for (const f of s.fires) if (f.hp > 0 && (dist(f, c) < rad + 4 || back(f) < pierce)) { f.hp -= 62 * power * dt; if (f.hp <= 0) out(s, f); }
  return calm;
}
const gain = s => { if (s.up.tank) { s.water = Math.min(100, s.water + K.gain); trust(s, 1); s.ev.push({ k: 'gain' }); } };
function out(s, f) { f.hp = 0; s.ev.push({ k: 'out', x: f.x, y: f.y }); gain(s); }
const damp = (s, o) => s.pud.some(w => dist(w, o) < w.r);
// Fireworks: an instigator nobody deals with shoots at the truck. The landing spot is marked, so keep moving.
function shots(s, dt) {
  const t = s.truck; t.net = Math.max(0, t.net - dt);
  for (const p of s.people) if (p.ag && p.st === 'rile' && p.stun <= 0 && (p.fw -= dt) <= 0 && s.shots.length < K.fw.max) { p.fw = K.fw.every + s.rnd() * 2; s.shots.push({ x: p.x, y: p.y - 34, tx: clamp(t.x + t.vx * .3, L + 20, R - 20), ty: t.y, t: 0 }); s.ev.push({ k: 'launch' }); }
  for (const f of s.shots) if ((f.t += dt / K.fw.fly) >= 1) {
    let hit = Math.hypot(t.x - f.tx, t.y - f.ty) < K.fw.r;
    if (hit && s.up.shield && !t.net) { t.net = K.fw.net; s.ev.push({ k: 'net', x: t.x, y: t.y }); hit = false; }
    if (hit) { t.jam = K.fw.jam; s.water = Math.max(0, s.water - K.fw.leak); }
    s.ev.push({ k: 'boom', x: f.tx, y: f.ty, hit });
  }
  s.shots = s.shots.filter(f => f.t < 1);
  for (const w of s.pud) w.t += dt; s.pud = s.pud.filter(w => w.t < 10);
}

function police(s, dt) {
  for (const q of s.squads) {
    const v = near(s, q, 105, p => !p.ag && p.h > K.violent);
    if (q.out) { q.out = Math.max(0, q.out - dt); q.m = Math.min(100, q.m + 11 * dt); }
    else { q.m = clamp(q.m + (v ? -v * 1.05 : 5) * dt, 0, 100); if (q.m <= 0) { q.out = 9; q.tg = null; [q.tx, q.ty] = BASE[q.i]; q.a = -Math.PI / 2; s.ev.push({ k: 'retreat', x: q.x, y: q.y }); } }
    if (q.i === 2 && q.tg == null && !q.out) { const p = s.people.find(p => p.ag && p.seen && p.st !== 'held' && !guard(s, p) && !s.squads.some(o => o.tg === p.id)); if (p) q.tg = p.id; } // reinforcements act alone
    if (q.tg != null) { const p = s.people.find(p => p.id === q.tg); if (!p || p.st === 'held') q.tg = null; else { q.tx = clamp(p.x, L + 10, R - 10); q.ty = clamp(p.y + 20, 40, 705); q.a = Math.atan2(p.y - q.y, p.x - q.x); } }
    const d = Math.hypot(q.tx - q.x, q.ty - q.y), st = Math.min(d, 82 * dt); if (d > .1) { q.x += (q.tx - q.x) / d * st; q.y += (q.ty - q.y) / d * st; }
    let ag = null, bd = 92; if (!q.out && !q.post) for (const p of s.people) if (q.tg == null || p.id === q.tg) if (p.ag && p.seen && p.st !== 'held') { const e = dist(p, q); if (e < bd) { bd = e; ag = p; } }
    const nx = -Math.sin(q.a), ny = Math.cos(q.a);
    const mates = ag ? [...q.cops].sort((a, b) => dist(a, ag) - dist(b, ag)).slice(0, 2) : [];
    q.cops.forEach((c, j) => {
      let gx = q.x + nx * (j - 2.5) * 15, gy = q.y + ny * (j - 2.5) * 15, sp = 112;
      if (mates.includes(c)) { gx = ag.x; gy = ag.y; sp = 92; }
      const e = Math.hypot(gx - c.x, gy - c.y), m = Math.min(e, sp * dt); c.mv = e > 2 ? 1 : 0;
      if (e > .5) { c.x += (gx - c.x) / e * m; c.y += (gy - c.y) / e * m; }
      if (s.amb && Math.abs(c.x - s.amb.x) < 26 && c.y > s.amb.y - 20 && c.y - s.amb.y < 90) c.x += (c.x < s.amb.x ? -1 : 1) * 130 * dt;
    });
    if (ag && mates.some(c => dist(c, ag) < 20)) {
      if (guard(s, ag)) { if (!ag.told || s.t - ag.told > 5) { ag.told = s.t; s.ev.push({ k: 'guard', x: ag.x, y: ag.y }); } }
      else if ((ag.hold += dt / 1.5) >= 1) {
        ag.st = 'held'; ag.q = q.i; s.caught++; s.got++; s.ev.push({ k: 'arrest', x: ag.x, y: ag.y, hush: !!s.up.hush }); gain(s);
        if (s.up.hush) { for (const p of s.people) if (!p.ag && dist(p, ag) < 130) { p.h *= .2; p.calm = 4; } for (const f of s.fires) if (dist(f, ag) < 130) out(s, f); s.fires = s.fires.filter(f => f.hp > 0); }
      }
    }
  }
}

function cavalry(s, dt) {
  const h = s.horses; if (!h) return;
  const sp = h.back ? 120 : 190, m = sp * dt; h.x += Math.cos(h.a) * m; h.y += Math.sin(h.a) * m; h.left -= m;
  h.x = clamp(h.x, L + 14, R - 14);
  if (!h.back) for (const p of s.people) if (!h.hit.has(p.id) && dist(p, h) < 44) {
    h.hit.add(p.id); const side = (p.x - h.x) * -Math.sin(h.a) + (p.y - h.y) * Math.cos(h.a) >= 0 ? 1 : -1;
    run(p, -Math.sin(h.a) * side, Math.cos(h.a) * side, 1.3);
    if (p.ag) p.stun = Math.max(p.stun, .5);
    else if (p.h > K.hot) { p.h = Math.max(0, p.h - .5); if (p.h < .3 && s.rnd() < .4) p.leave = 1; }
    else { p.h += .14; trust(s, -.45); h.calm = (h.calm || 0) + 1; }
  }
  if (h.left <= 0) {
    if (h.back) { s.horses = null; return; }
    if (h.calm > 5) s.ev.push({ k: 'calm', x: h.x, y: h.y, n: h.calm });
    h.back = 1; h.a = Math.atan2(760 - h.y, 240 - h.x); h.left = Math.hypot(760 - h.y, 240 - h.x);
  }
}

// Side events: something happens (A) and one specific action answers it (B). Never "spray harder".
//   amb   ambulance stuck in the crowd   -> clear its lane, starting with your own truck
//   car   driver trapped by the crowd    -> announcement on top of the car
//   child lost girl beside the road      -> drive to her and lead her to her mother on the other side
//   rival second group marching in       -> police line between the two groups
const solids = s => s.event && s.event.k === 'car' && s.event.st === 'stuck' ? [...s.fires, s.event] : s.fires;
function startEvent(s) {
  const k = s.evq.shift(), e = s.event = { k, t: 0, st: 'wait', left: { amb: 32, car: 20, child: 24, rival: 20 }[k] };
  if (k === 'amb') { s.amb = { x: 193, y: -60, n: 0 }; e.x = 193; e.y = 60; }
  if (k === 'car') {
    e.st = 'stuck'; e.x = s.rnd() < .5 ? 193 : 287; e.y = 235; s.cd.pa = 0;
    s.people.filter(p => isCalm(p) && !p.leave).sort((a, b) => dist(a, e) - dist(b, e)).slice(0, 16).forEach((p, i) => { p.hx = e.x + Math.cos(i * .393) * 38; p.hy = e.y + Math.sin(i * .393) * 42; });
  }
  if (k === 'child') { const left = s.rnd() < .5; e.st = 'lost'; e.x = left ? L + 22 : R - 22; e.mx = left ? R - 14 : L + 14; e.y = e.my = 532; }
  if (k === 'rival') { e.x = R + 45; e.y = 430; e.ox = 215; e.oy = 430; e.hold = 0; for (let i = 0; i < 14; i++) { const p = crowd(s, 240, 300, [R + 20 + s.rnd() * 50, 400 + s.rnd() * 60]); p.hx = R + 12 + (i % 4) * 17; p.hy = 400 + (i / 4 | 0) * 19; p.rv = 1; p.h = 0; } }
  s.ev.push({ k: 'event', e: k });
}
function finish(s, ok, x, y) {
  const k = s.event.k; s.event = null; for (const q of s.squads) q.post = false; if (ok) s.evOk++; trust(s, ok ? K.ok : -K.miss); s.ev.push({ k: 'done', e: k, ok, x, y });
}
function step1(s, o, dt, up) { // people make room for a vehicle; returns whoever refuses
  let n = 0; for (const p of s.people) {
    const dy = (p.y - o.y) * up, dx = p.x - o.x; if (dy < -20 || dy > 175 || Math.abs(dx) > 34) continue;
    if (isCalm(p) || o.force) { p.x += (dx < 0 ? -1 : 1) * 85 * dt; p.amb = .5; } else { n++; if (dy > 0 && dy < 48 && Math.abs(dx) < 20) o.stop = 'crowd'; }
  } return n;
}
function events(s, dt) {
  if (!s.event) { if (!s.evDone && s.waveT > 5) { s.evDone = true; startEvent(s); } }
  const a = s.amb; if (a) { // may outlive its event, so it always gets through in the end
    a.stop = null; a.n = step1(s, a, dt, 1);
    if (!a.force) {
      for (const f of s.fires) if (Math.abs(f.x - a.x) < 36 && f.y > a.y && f.y - a.y < 60) a.stop = 'fire';
      if (Math.abs(s.truck.x - a.x) < 36 && s.truck.y > a.y && s.truck.y - a.y < 90) a.stop = 'truck';
    }
    if (!a.stop) a.y += 78 * dt; if (a.y > H + 40) { s.amb = null; if (s.event && s.event.k === 'amb') finish(s, true, a.x, 620); }
  }
  const c = s.away; if (c) { c.force = 1; step1(s, c, dt, -1); c.y -= Math.min(170, (c.v += 90 * dt)) * dt; if (c.y < -50) s.away = null; }
  const e = s.event; if (!e) return; e.t += dt; e.left -= dt;
  if (e.k === 'amb') { e.y = Math.max(60, a.y); if (e.left <= 0) { a.force = 1; finish(s, false, a.x, Math.max(80, a.y)); } }
  else if (e.k === 'car') {
    const heard = s.pa && dist(s.pa, e) < 80, crowdNear = s.people.filter(p => dist(p, e) < 74);
    if (heard || e.left <= 0) {
      for (const p of crowdNear) { const d = dist(p, e) || 1; if (heard) { p.hx = clamp(e.x + (p.x - e.x) / d * 125, L + 8, R - 8); p.hy = clamp(e.y + (p.y - e.y) / d * 110, 50, 560); run(p, p.x - e.x, p.y - e.y, .9); } else if (!p.ag) p.h = Math.max(p.h, .7); }
      s.away = { x: e.x, y: e.y, v: 0 }; finish(s, heard, e.x, e.y);
    }
  } else if (e.k === 'child') {
    const t = s.truck, mom = { x: e.mx, y: e.my };
    if (e.st === 'lost' && dist(t, e) < 62) { e.st = 'follow'; s.ev.push({ k: 'found', x: e.x, y: e.y }); }
    if (e.st === 'follow') { const g = dist(e, mom) < 95 ? mom : t, d = dist(g, e); if (d > (g === t ? 46 : 2)) { e.x += (g.x - e.x) / d * 135 * dt; e.y += (g.y - e.y) / d * 135 * dt; } if (dist(e, mom) < 16) return finish(s, true, e.mx, e.my); }
    if (e.left <= 0) finish(s, false, e.x, e.y);
  } else {
    const g = s.people.filter(p => p.rv && !p.leave); if (!g.length) return finish(s, true, e.x, e.y);
    e.x = g.reduce((a, p) => a + p.x, 0) / g.length; e.y = g.reduce((a, p) => a + p.y, 0) / g.length;
    if (cut(s, e, { x: e.ox, y: e.oy })) { if ((e.hold += dt) > 3) { for (const p of g) { p.leave = 1; p.hx = 400; } return finish(s, true, e.x, e.y); } }
    else { for (const p of g) p.hx -= 12.5 * dt; }
    if (e.x - e.ox < 74 || e.left <= 0) { for (const p of s.people) if (!p.ag && dist(p, { x: (e.x + e.ox) / 2, y: e.oy }) < 80) { p.h = .8; p.rv = 0; } for (const p of g) p.rv = 0; finish(s, false, (e.x + e.ox) / 2, e.oy); }
  }
}

// A lit flare heats whoever stands close. In the guided round it is always the 15 nearest, enough guards to teach cooling.
function rile(s, p) {
  const o = s.people.filter(o => !o.ag && !o.leave), list = s.first && s.round === 1 ? o.sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 15) : o.filter(o => dist(o, p) < 50);
  for (const o of list) o.h = Math.max(o.h, .6 + s.rnd() * .35);
}
function instigators(s, dt) {
  for (const p of s.people) if (p.ag) {
    p.clock += dt; p.stun = Math.max(0, p.stun - dt);
    if (p.st === 'held') continue;
    let cop = null, bd = 74; for (const q of s.squads) if (!q.out) for (const c of q.cops) { const d = dist(c, p); if (d < bd) { bd = d; cop = c; } }
    const safe = near(s, p, 42, isHot) > 6;
    if (cop && !safe && p.seen) { p.st = 'flee'; p.gx = p.x + (p.x - cop.x); p.gy = Math.min(440, p.y + (p.y - cop.y)); p.clock = 0; if (bd > 20) p.hold = Math.max(0, p.hold - dt); }
    else if (p.st === 'flee') { if (p.clock > .8) aim(s, p); }
    else if (p.st === 'walk') { if (Math.hypot(p.gx - p.x, p.gy - p.y) < 14 || p.clock > 9) { p.st = 'rile'; p.clock = 0; if (!p.seen) { p.seen = 1; rile(s, p); s.ev.push({ k: 'seen', x: p.x, y: p.y }); } } }
    else {
      if (!p.lit && p.clock > 4.5 && p.stun <= 0) { p.lit = 1; if (s.fires.length < 6 && p.y < K.reach[1] - 6 && !damp(s, p) && !s.fires.some(f => dist(f, p) < 70)) { s.fires.push({ id: s.id++, x: clamp(p.x, L + 24, R - 24), y: p.y + 6, hp: 100, t: 0 }); s.ev.push({ k: 'fire', x: p.x, y: p.y }); } }
      if (p.clock > 13) aim(s, p);
    }
  }
  for (const f of s.fires) { f.t += dt; f.hp = Math.min(100, f.hp + 4 * dt); }
}

function people(s, dt) {
  const P = s.people, n = P.length, t = s.truck;
  for (const p of P) { p.nx = p.ny = 0; p.sum = 0; p.cnt = 0; }
  // ponytail: O(n^2) neighbour scan, fine to ~250 people; use a grid when crowds grow past that
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = P[i], b = P[j], dx = a.x - b.x; if (dx > 26 || dx < -26) continue;
    const dy = a.y - b.y; if (dy > 26 || dy < -26) continue; const d = Math.hypot(dx, dy) || .01;
    if (d < 13) { const f = (13 - d) / d; a.nx += dx * f; a.ny += dy * f; b.nx -= dx * f; b.ny -= dy * f; }
    if (!a.ag && !b.ag) { a.sum += b.h; a.cnt++; b.sum += a.h; b.cnt++; }
  }
  const ags = P.filter(p => p.ag && p.st !== 'held'), cops = s.squads.flatMap(q => q.cops), block = solids(s);
  for (const p of P) {
    p.scare = Math.max(0, p.scare - dt); p.wet = Math.max(0, p.wet - dt); p.legit = Math.max(0, p.legit - dt); p.calm = Math.max(0, p.calm - dt); p.amb = Math.max(0, (p.amb || 0) - dt);
    let gx = 0, gy = 0, sp = 0;
    if (p.ag) {
      if (p.st === 'held') { const b = BASE[p.q]; gx = b[0] - p.x; gy = 770 - p.y; sp = 74; if (p.y > 745) p.gone = 1; }
      else if (p.stun <= 0 && p.st !== 'rile') { gx = p.gx - p.x; gy = p.gy - p.y; sp = p.st === 'flee' ? 70 : 52; }
    } else {
      if (s.phase === 'play') {
        let src = 0, tgt = null, td = 210;
        for (const a of ags) { const d = dist(a, p); if (d < td) { td = d; tgt = a; } if (a.st === 'rile' && a.stun <= 0 && d < K.agRange && !cut(s, a, p)) src += .2 * (1 - d / K.agRange) + .04; }
        for (const f of s.fires) { const d = dist(f, p); if (d < td) { td = d; tgt = f; } if (d < K.fireRange && !cut(s, f, p)) src += .07; }
        const cooled = p.calm > 0 || p.wet > 0 || (s.pud.length && damp(s, p)); if (cooled) src = 0;
        const av = p.cnt ? p.sum / p.cnt : 0; if (av > p.h && !cooled) src += (av - p.h) * .22;
        let cool = .028; for (const c of cops) if (dist(c, p) < (s.up.talk ? 80 : 46)) { cool = s.up.talk ? .34 : .06; break; }
        p.h = clamp(p.h + (src - cool) * dt, 0, 1);
        if (p.h > K.hot && !p.leave) { if (tgt && td > 40) { gx = tgt.x - p.x; gy = tgt.y - p.y; sp = 40; } }
        else if (!p.leave) { gx = p.hx - p.x; gy = p.hy - p.y; sp = Math.hypot(gx, gy) > 10 ? 26 : 0; }
        if (s.pa && p.h <= K.hot + .1 && dist(p, s.pa) < K.paR) { // announcement: quiet people walk out of the area
          let o = s.pa, od = 1e9; for (const a of [...s.fires, ...ags]) { const d = dist(a, s.pa); if (d < K.paR && dist(a, p) < od) { od = dist(a, p); o = a; } }
          run(p, p.x - o.x + (s.rnd() - .5) * 20, p.y - o.y + 10, .5); p.calm = 6;
        }
        if (p.h > K.violent) { p.thr -= dt; if (p.thr <= 0) { p.thr = 2.5 + s.rnd() * 4; let c = null, cd = 130; for (const q of [...cops, t]) { const d = dist(q, p); if (d < cd) { cd = d; c = q; } } if (c) s.ev.push({ k: 'throw', x: p.x, y: p.y, tx: c.x, ty: c.y }); } }
      }
      if (p.leave) { gx = p.hx < 240 ? -60 : 60; gy = -8; sp = 48; if (p.x < L - 34 || p.x > R + 34) p.gone = 1; }
      if (p.scare > 0) { gx = p.sx; gy = p.sy; sp = 88; }
    }
    const gd = Math.hypot(gx, gy) || 1; let vx = gx / gd * sp + p.nx * 7, vy = gy / gd * sp + p.ny * 7;
    if (p.st !== 'held') {
      for (const c of cops) { const d = dist(c, p); if (d < 17) { const f = (17 - d) * 14 / (d || 1); vx += (p.x - c.x) * f; vy += (p.y - c.y) * f; } }
      for (const f of block) { const d = dist(f, p); if (d < 25) { const k = (25 - d) * 8 / (d || 1); vx += (p.x - f.x) * k; vy += (p.y - f.y) * k; } }
      const ca = Math.cos(t.a), sa = Math.sin(t.a), rx = p.x - t.x, ry = p.y - t.y, lx = rx * ca + ry * sa, ly = -rx * sa + ry * ca; // truck is a solid box
      if (Math.abs(lx) < 36 && Math.abs(ly) < 21) { const k = (21 - Math.abs(ly)) * 12 * (ly < 0 ? -1 : 1); vx += -sa * k; vy += ca * k; }
    }
    p.vx *= Math.exp(-5 * dt); p.vy *= Math.exp(-5 * dt);
    p.x += (vx + p.vx) * dt; p.y += (vy + p.vy) * dt; p.mv = Math.hypot(vx, vy) > 14 ? 1 : 0; if (Math.abs(vx) > 6) p.dir = vx < 0 ? -1 : 1;
    if (!p.leave && !p.rv) p.x = clamp(p.x, L, R); p.y = clamp(p.y, 10, 760);
  }
  if (s.pa && (s.pa.t -= dt) <= 0) s.pa = null;
  s.people = P.filter(p => !p.gone);
}

function zones(s) { // group angry people into readable hotspots
  const Z = [];
  for (const p of s.people) if (isHot(p)) {
    let z = Z.find(z => Math.hypot(z.x - p.x, z.y - p.y) < 74);
    if (!z) Z.push(z = { x: p.x, y: p.y, n: 0, h: 0 });
    z.x += (p.x - z.x) / (z.n + 1); z.y += (p.y - z.y) / (z.n + 1); z.n++; z.h += p.h;
  }
  const was = s.zones; s.zones = Z.filter(z => z.n >= 6);
  for (const z of s.zones) { const o = was.find(o => Math.hypot(o.x - z.x, o.y - z.y) < 60); z.r = 26 + Math.sqrt(z.n) * 9; if (o) { z.x = o.x + (z.x - o.x) * .12; z.y = o.y + (z.y - o.y) * .12; z.r = o.r + (z.r - o.r) * .08; } z.heat = z.h / z.n; z.born = o ? o.born : s.t; }
  for (const o of was) if (s.t - o.born > 4 && !s.zones.some(z => Math.hypot(o.x - z.x, o.y - z.y) < 60)) s.ev.push({ k: 'clear', x: o.x, y: o.y });
}

const Sim = { W, H, L, R, K, UPS, SPOTS, HYDRANTS, BASE, create, step, pick, snap, flow, send, arrest, guard, facing, stunSpot, near, isCalm, isHot, dist, clamp };
if (typeof module !== 'undefined') module.exports = Sim; else root.Sim = Sim;
})(this);
