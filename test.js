// node test.js : bots play the rules. Doing nothing and blind spraying must lose; careful play must win.
const S = require('./sim.js'), assert = require('assert');
const D = S.dist;
const aim = (t, p) => ({ x: p.x, y: p.y });
const bots = {
  idle: () => ({}),
  spray: (s) => { const p = s.people[(s.t | 0) * 13 % s.people.length], h = { x: 390, y: 600 }; if (s.water < 5) s.fill = 1; if (s.water > 90) s.fill = 0; return { to: s.fill ? h : { x: 240, y: 590 }, aim: aim(s.truck, p) }; },
  force: (s) => { for (const k of ['horse', 'stun']) { const p = s.people[(s.t * 7 | 0) % s.people.length]; S.send(s, k, p.x, p.y); } return bots.spray(s); },
  careful: (s) => {
    if (s.t < (s.think || 0)) return s.last; s.think = s.t + .5; // human-ish reaction time
    const t = s.truck, ags = s.people.filter(p => p.ag && p.seen && p.st !== 'held').sort((a, b) => D(a, t) - D(b, t));
    for (const a of ags) if (!S.guard(s, a) && !s.squads.some(q => q.tg === a.id) && s.squads.some(q => !q.out && !q.post && q.tg == null)) S.arrest(s, a);
    const goal = [...ags.filter(a => S.guard(s, a)), ...s.fires, ...s.zones][0], o = {};
    if (goal) { if (S.near(s, goal, 45, S.isCalm) > 6) S.send(s, 'pa', goal.x, goal.y); o.to = { x: goal.x, y: 590 }; o.aim = aim(t, goal); }
    const e = s.event;
    if (e && e.t > 1.5) {
      if (e.k === 'car') S.send(s, 'pa', e.x, e.y);
      if (e.k === 'rival' && !e.sent) { const q = s.squads.findIndex(q => !q.out); if (q >= 0) { S.send(s, 'sq' + q, (e.x + e.ox) / 2, e.oy); e.sent = 1; } }
      if (e.k === 'child') o.to = e.st === 'lost' ? { x: e.x, y: 560 } : { x: e.mx, y: e.my };
      if (e.k === 'amb') { const b = s.people.find(p => S.isHot(p) && Math.abs(p.x - 193) < 34 && p.y > s.amb.y); o.to = { x: 330, y: 590 }; if (b) o.aim = aim(t, b); }
    }
    if (s.water < 12) s.fill = 1; if (s.water > 90) s.fill = 0;
    if (s.fill) { const h = S.HYDRANTS.map(([x, y]) => ({ x, y })).sort((a, b) => D(a, t) - D(b, t))[0]; o.to = h; if (D(h, t) < 50) o.aim = null; }
    const f = s.shots.find(f => f.t > .2 && D({ x: f.tx, y: f.ty }, t) < 46); if (f && s.dodge !== 0) o.to = { x: f.tx + (f.tx > 240 ? -80 : 80), y: 590 };
    return s.last = o;
  },
};
const want = { idle: w => w === 0, spray: w => w === 0, force: w => w === 0, careful: w => w >= 8, first: w => w >= 8 };
bots.first = bots.careful; // same player on a first night: guided opening, tools open one per round
// Plays one night. choose(s) picks the upgrade after each round.
const LOCK = { pa: 2, sq0: 3, sq1: 3, horse: 4, stun: 5 };
function night(bot, seed, choose = s => s.offer[s.rnd() * s.offer.length | 0], opts) {
  const s = S.create(seed, opts); if (s.hold) assert(s.fires.length === 1 && !s.people.some(p => p.ag), 'the guided round opens with one fire and nobody else');
  while (s.t < 600 && s.phase !== 'won' && s.phase !== 'chaos' && s.phase !== 'trust') {
    if (s.phase === 'clear') {
      assert(s.got === s.need && new Set(s.offer).size === s.offer.length && s.offer.some(k => S.UPS[k].jet) && !s.offer.some(k => s.up[k]), 'a round ends with everyone caught and three fresh upgrades');
      const n = s.round; S.pick(s, choose(s)); assert(s.round === n + 1 && s.phase === 'play' && !s.fires.length, 'picking starts the next round');
    }
    if (s.hold && !s.fires.length) s.hold = false; // the game lifts it after the refill lesson
    S.step(s, 1 / 30, bot(s) || {}); s.ev.length = 0;
    if (s.round === 5 && !s.spot) { const q = S.stunSpot(s); if (q) { s.spot = 1; night.spots = (night.spots || 0) + 1; assert(!S.near(s, q, S.K.stunMin, () => true) && S.near(s, q, S.K.stunR, S.isHot) > 3, 'the grenade lesson points at an empty spot beside angry people'); } }
    assert(s.truck.y >= S.K.strip[0] && s.truck.y <= S.K.strip[1], 'the truck stays at the bottom');
    for (const p of s.people) assert(Number.isFinite(p.x + p.y + p.h), 'NaN');
  }
  return s;
}
if (typeof module !== 'undefined' && require.main !== module) module.exports = { bots, night };
else if (!process.argv[2]) { // one process per bot, all at once
  const read = f => require('fs').readFileSync(__dirname + f, 'utf8'), [, line, src] = read('/game.js').match(/\n(const BAD = \/\^\(\?:(.*)\)\$\/, rude = .*)/), rude = Function(line + 'return rude')();
  assert(read('/../firestore.rules').includes(`n.matches("${src}")`), 'the rules and the game must block the same names');
  for (const n of 'יואל השרמוטה|שרמוטה|שרמוווטה|בן זונה|בנזונה|זונה1|ז ו נ ה|הזונות|זין|לך לזין|כוס אמק|כוסאמק|כוסעמק|כוס אוחתק|תזדיין|מזדיינים|מניאק|נאצי|מוות לערבים|מוות לשמאל|FUCK you|f u c k|fuuuck|sh1t|Bitch|nigger|ben zona|Sharmuta|kus emek'.split('|')) assert(rude(n), `${n} got through`);
  for (const n of 'דק המלך|יואל האיום|חני ושוש|אלחנן|בית שחי שעיר|שר מוטי|מוטי|זיו|זיו ניר|זיו נחום|זיינב|עזדין|עז דינה|אנס|בן זיו|בן זוג|מזון|אמזונה|ביזיון|חיזיון|מאזין|מזין|זינגר|עזוביה|קוסם|כוסברה|קוסטה|מכוסה|כסא מלך|נאצ׳וס|רומניה|תחת אש|חרמון|שוטר מתוסכל|קפלניסט|ביביסט|Assaf|Zain|Nazih|Peacock|Dickson|Arizona|Sussex|Ashton|Reshit|therapist|Yoel 1337'.split('|')) assert(!rude(n), `${n} is a fine name`);
  const { spawn } = require('child_process'); let left = 0;
  for (const b in bots) { left++; spawn(process.execPath, [__filename, b], { stdio: 'inherit' }).on('exit', c => { if (c) process.exitCode = 1; if (!--left) console.log(process.exitCode ? 'FAILED' : 'ok'); }); }
} else {
  const b = process.argv[2], out = [], P = S.K.pts, top = S.create(1).total * P.caught + 4 * P.ev + 100 * P.trust + P.par * P.sec;
  assert(require('fs').readFileSync(__dirname + '/../firestore.rules', 'utf8').includes(`score <= ${top};`), `the rules must let a perfect night in: ${top}`);
  for (let seed = 1; seed <= 12; seed++) {
    const s = night(bots[b], seed, undefined, b === 'first' ? { first: true, lock: LOCK } : undefined); if (s.phase === 'won') assert(s.caught === s.total, 'a win means every instigator was caught');
    assert(Number.isInteger(s.pts) && s.pts <= top && (s.phase === 'won' ? s.pts > s.total * P.caught + s.evOk * P.ev : s.pts === s.caught * P.caught + s.evOk * P.ev), `points ${s.pts}`);
    out.push(`${s.phase}@${s.t | 0} r${s.round} t${s.trust | 0} ${s.caught}/${s.total} ${s.stars ?? ''} ${s.pts}p`);
  }
  console.log(b.padEnd(8), out.join(' | '));
  if (b === 'idle') { // water has to get there: nothing at the target right away, wet within half a second, and the same again after letting go
    const s = S.create(1, { first: true }), f = s.fires[0], on = n => { for (let i = 0; i < n; i++) S.step(s, 1 / 60, { aim: f }); }; s.water = 100;
    for (let k = 0; k < 2; k++) { const h = f.hp; on(4); assert(f.hp >= h && !s.truck.jet && s.truck.fly > 0, 'the stream flies first'); on(26); assert(f.hp < h && s.truck.jet, 'then it lands'); S.step(s, 1 / 60, {}); assert(!s.truck.fly && !s.truck.jet, 'letting go stops it'); }
  }
  if (b === 'first') assert(night.spots >= 10, `the grenade lesson found a spot in ${night.spots} of 12 nights`);
  const wins = out.filter(r => r.startsWith('won')).length; assert(want[b](wins), `${b}: ${wins} wins of 12`);
}
