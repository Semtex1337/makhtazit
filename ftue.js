// First-time lessons. Each one starts when its situation really happens for the first time: the game freezes, lights
// the thing that matters, and goes on only when the player does the action itself. What was learned is remembered.
//   find()  the situation, returns the thing to point at      at(o)   [x, y, radius] on the road to light up
//   go      what unfreezes: pad | road | cuffs | ok | a card  lit     page parts that stay lit
//   line(o) one short line while the player is doing it       done(o) learned    lost(o) the situation is gone
self.Ftue = (G) => {
  const { K } = Sim, near = Sim.dist, S = () => G.s, T = () => S().truck, touch = () => document.body.classList.contains('touch');
  const open = k => !(S().lock[k] > S().round), ev = k => S().event && S().event.k === k && S().event.t > 1 && S().event;
  const agent = f => S().people.find(p => p.ag && p.seen && p.st !== 'held' && f(p)), going = p => S().squads.some(q => q.tg === p.id), free = () => S().squads.some(q => !q.out && !q.post);
  const hyd = () => Sim.HYDRANTS.map(([x, y]) => ({ x, y })).sort((a, b) => near(a, T()) - near(b, T()))[0], hot = n => S().zones.find(z => z.n >= n);
  const tool = (k, round, find, at, t, d) => ({ card: k, go: k, lit: `.card[data-k^=${k}]`, find: () => S().round >= round && open(k === 'sq' ? 'sq0' : k) && !seen['c_' + k] && find(), at, t, d });
  const LESSONS = {
    rocket: { go: 'road', lit: '#keys', slow: .5, find: () => S().shots.find(f => f.t > .3 && Math.hypot(f.tx - T().x, f.ty - T().y) < K.fw.r), at: f => [f.tx, f.ty, K.fw.r + 12], t: 'זיקוק!', get d() { return touch() ? 'יום העצמאות הקדים השנה. הוא ינחת בעיגול האדום, אז גררו את המכתזית הצידה.' : 'יום העצמאות הקדים השנה. הוא ינחת בעיגול האדום, אז סעו הצידה עם A או D.'; }, line: () => 'צאו מהעיגול האדום, נו!', lost: f => !S().shots.includes(f) },
    fill: { go: 'road', lit: '#tank,#keys', find: () => (T().dry || S().water < 22 || (S().hold && seen.fire && !S().fires.length && S().water < 95)) && hyd(), start: () => { S().water = Math.min(S().water, 20); }, at: h => [h.x, h.y, 56], t: 'המים נגמרים', get d() { return touch() ? 'גררו את המכתזית לעיגול הכחול שליד הברז. המיכל מתמלא כל עוד לא מתיזים. החשבון על העירייה.' : 'סעו עם WASD לעיגול הכחול שליד הברז. המיכל מתמלא כל עוד לא מתיזים. החשבון על העירייה.'; }, line: () => T().hyd ? T().jet ? 'די להתיז רגע, אחרת לא יתמלא' : 'מתמלא. קחו אוויר' : touch() ? 'גררו את המכתזית לעיגול הכחול' : 'סעו עם WASD לעיגול הכחול', done: () => S().water >= 95 },
    fire: { go: 'pad', lit: '#joy,#keys', find: () => !T().dry && S().fires.find(f => f.hp > 30), at: f => [f.x, f.y - 10, 46], t: 'מדורה!', get d() { return touch() ? 'ל"ג בעומר זה לא היום. גררו את העיגול הצהוב עד שהכוונת על האש, והחזיקו עד שהיא נכבית.' : 'ל"ג בעומר זה לא היום. כוונו עם העכבר על האש, והחזיקו את הכפתור לחוץ עד שהיא נכבית.'; }, line: () => 'החזיקו את הכוונת על האש עד שהיא נכבית', done: f => f.hp <= 0, lost: () => T().dry },
    cuffs: { go: 'cuffs', find: () => seen.ag && free() && agent(p => !Sim.guard(S(), p) && !going(p)), at: p => { const b = G.bubbleAt(p); return [b.x, b.y, 34]; }, t: 'נשאר לבד, המסכן', d: 'לחצו על האזיקים, והיס"מ יוצא לעצור אותו.', line: p => Sim.guard(S(), p) ? 'החברים שלו חזרו. עוד קצת מים' : 'היס"מ בדרך. שיכין תעודת זהות', done: p => p.st === 'held', lost: p => !going(p) || p.gone },
    ag: { go: 'pad', lit: '#joy,#keys', find: () => !T().dry && agent(p => Sim.guard(S(), p) && !going(p)), at: p => [p.x, p.y - 14, 60], t: 'מתסיס!', d: 'רעול הפנים מחמם פה את כולם. המספר הכחול הוא כמה כועסים מגינים עליו. קררו אותם עד שהמספר הופך לאזיקים.', line: p => (Sim.guard(S(), p) === 1 ? 'נשאר אחד עקשן' : `עוד ${Sim.guard(S(), p)} מגינים עליו`) + '. תמשיכו להתיז', done: p => !Sim.guard(S(), p), lost: p => p.st === 'held' || p.gone || T().dry },
    amb: { go: 'ok', find: () => ev('amb'), at: () => [S().amb.x, Math.max(84, S().amb.y), 54], t: 'אמבולנס תקוע', d: 'צפירות לא יעזרו פה. פנו לו את הנתיב המסומן: זוזו משם, כבו מדורות וקררו את מי שמסומן באדום. הפס הצהוב הוא הזמן שנשאר.' },
    car: { go: 'pa', lit: '.card[data-k=pa]', find: () => ev('car'), at: e => [e.x, e.y, 66], t: 'נהג נלכד בקהל', d: 'הוא רק הקשיב לוויז. גררו את הכריזה אל המכונית, והקהל יפנה לה דרך.' },
    child: { go: 'road', lit: '#keys', find: () => ev('child'), at: e => [e.x, e.y, 40], t: 'ילדה איבדה את אמא', d: 'סעו אליה, והיא תלך אחריכם עד לאמא שלה בצד השני. אמא כבר התקשרה לכולם.' },
    rival: { go: 'sq', lit: '.card[data-k^=sq]', find: () => S().event && S().event.t > 2.5 && free() && ev('rival'), at: e => [Math.max(e.ox + 40, (e.x + e.ox) / 2), e.oy, 56], t: 'קבוצה יריבה מתקרבת', d: 'רק זה היה חסר. גררו יחידת יס"מ לקו שבין הקבוצות, והשאירו אותה שם.' },
    calm: { go: 'ok', lit: '#trust', find: () => S().phase === 'play' && T().jet && T().jet.calm > 2 && (G.calmT() > .35) && T().jet, at: j => [j.x, j.y, 46], t: 'אלה אנשים שקטים', d: 'הם באו לעמוד עם שלט. מי שנרטב בלי סיבה מתעצבן, והאמון יורד. אמון 0, והלילה נגמר.' },
    chaos: { go: 'ok', lit: '#chaos', find: () => S().chaos > 30 && (S().fires[0] || S().zones[0]), at: o => [o.x, o.y, 56], t: 'הבלאגן עולה', d: 'מדורות וכועסים מעלים אותו. טפלו במוקד, והוא יירד. בלאגן 100, והלילה נגמר. "יהיה בסדר" זו לא תוכנית.' },
    pa: tool('pa', 2, () => agent(p => Sim.near(S(), p, K.paR, Sim.isCalm) > 4), p => [p.x, p.y, K.paR], 'כלי חדש: כריזה', 'השקטים שומעים ומתרחקים, וככה המים פוגעים רק בכועסים. גררו אותה אל המתסיס. הוא לא יקשיב, הם כן.'),
    sq: tool('sq', 3, () => free() && hot(6), z => [z.x, z.y + 34, 56], 'כלי חדש: הצבת יס"מ', 'יחידה שעומדת ליד מוקד מרגיעה אותו רק מהמבט, והכעס לא מתפשט. גררו אחת לשם.'),
    horse: tool('horse', 4, () => hot(7), z => [z.x, z.y, 56], 'כלי חדש: פרשים', 'כן, סוסים. הם דוהרים בקו ישר מהבסיס ומפזרים כועסים לצדדים. גררו אותם אל המוקד.'),
    stun: tool('stun', 5, () => Sim.stunSpot(S()), p => [p.x, p.y, K.stunR + 6], 'כלי חדש: רימון הלם', 'הוא עושה בום ומפזר את הכועסים שבעיגול הגדול. בעיגול הקטן אסור שיהיה אף אחד. כאן פנוי: גררו אותו לפה ושחררו.'),
  };
  const KEY = 'kav-hamayim-ftue'; let seen = {}, L = null, gap = 0, rnd = 0, idle = 0, tries = {}, line = '';
  try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {} }; // private windows just start over
  const $ = q => document.querySelector(q), tip = $('#tip'), hand = $('#hand'), OPEN = { pa: 2, sq0: 3, sq1: 3, horse: 4, stun: 5 };
  const learn = k => { if (!seen[k]) { seen[k] = 1; save(); } };
  function close() { document.body.classList.remove('frz'); document.querySelectorAll('.lit').forEach(e => e.classList.remove('lit')); tip.classList.add('hide'); hand.classList.add('hide'); }
  function stop(ok) { const l = L; close(); L = null; line = ''; G.say(''); gap = ok && (l.k === 'ag' || l.k === 'fire') ? 0 : 1.2; if (ok) { learn(l.k); if (l.card) learn('c_' + l.card); if (l.done || l.k === 'rocket') G.cheer(); } else tries[l.k] = (tries[l.k] || 0) + 1; }
  function start(k, o) {
    const l = L = { ...LESSONS[k], k, o, age: 0, frozen: !tries[k] || k === 'cuffs' }; if (l.start) l.start(); if (l.go in S().cd) S().cd[l.go] = 0; /* the tool a frozen lesson asks for is always ready */ idle = 0; if (!l.frozen) return;
    document.body.classList.add('frz'); if (l.lit) document.querySelectorAll(l.lit).forEach(e => e.classList.add('lit'));
    tip.querySelector('b').textContent = l.t; tip.querySelector('span').textContent = l.d; $('#ok').classList.toggle('hide', l.go !== 'ok'); tip.classList.remove('hide', 'bump'); G.freeze(l.go);
    place(); if (l.go === 'ok') $('#ok').focus({ preventScroll: true });
  }
  function place() { // the card sits on the half of the road the lesson is not about
    const [, y] = G.screen(...L.at(L.o)), v = G.view(), land = v.vw > v.vh, top = land ? 14 : $('#hud').getBoundingClientRect().bottom + 12, bot = land ? 14 : $('#deck').offsetHeight + 12, low = y < (top + v.vh - bot) / 2;
    tip.style.top = low ? '' : top + 'px'; tip.style.bottom = low ? bot + 'px' : '';
  }
  addEventListener('resize', () => setTimeout(() => L && L.frozen && place()));
  // The player did something while frozen. Returns true when the action may go through.
  function act(kind) {
    if (!L || !L.frozen) return true; if (L.go !== kind || (L.age < .35 && kind !== 'cuffs')) { if (L.go !== kind) { tip.classList.remove('bump'); void tip.offsetWidth; tip.classList.add('bump'); } return false; }
    L.frozen = false; close(); if (!L.done && L.k !== 'rocket') stop(true); return true;
  }
  function tick(dt) { // returns the speed of the world: 0 frozen, 1 normal
    if (S().phase !== 'play') { if (L) { close(); L = null; } return 1; }
    for (const k in OPEN) if (S().round >= OPEN[k]) learn('o_' + k);
    if (S().got && !seen.cuffs && !(L && L.k === 'cuffs')) { learn('cuffs'); learn('ag'); } // did it without being asked
    if (S().hold && !S().fires.length && !L) learn('fire'); // put it out before being asked
    if (S().hold && seen.fill && !S().fires.length && !L) { S().hold = false; line = ''; G.say('רעול פנים נכנס לקהל. אולי סתם קר לו. חכו רגע', 9000); }
    if (S().round !== rnd) { rnd = S().round; gap = Math.max(gap, 1.7); } // let the round title be read first
    idle += dt; gap -= dt;
    if (L) {
      L.age += dt; if (!L.frozen) { if (L.done && L.done(L.o)) stop(true); else if (L.lost && L.lost(L.o)) stop(false); }
      if (L && !L.frozen && L.line) { const t = L.line(L.o); if (t !== line || !$('#say').classList.contains('on')) G.say(line = t, 1e6); }
    }
    if (!L || !L.frozen) for (const k in LESSONS) {
      // only a rocket or an empty tank may interrupt a lesson in progress
      if (L && !(k === 'rocket' && L.k !== 'rocket') && !(k === 'fill' && T().dry && L.k !== 'fill' && L.k !== 'rocket')) continue;
      if (seen[k] || tries[k] > 3 || (gap > 0 && k !== 'rocket')) continue; const o = LESSONS[k].find(); if (o) { if (L) stop(false); start(k, o); break; }
    }
    return L ? L.frozen ? 0 : L.slow || 1 : 1;
  }
  function pointer(now) { // the hand shows the exact gesture, and comes back if the player hesitates
    const show = L && (L.frozen || (idle > 3.5 && L.line)) && L.go !== 'ok' && (touch() || L.go !== 'road'); /* keys have no gesture to show */ hand.classList.toggle('hide', !show); if (!show) return;
    const u = (now % 1.7) / 1.7, e = u < .2 ? 0 : u > .8 ? 1 : (1 - Math.cos((u - .2) / .6 * Math.PI)) / 2, [x, y] = G.screen(...L.at(L.o)); let a, b;
    if (L.go === 'pad' && !touch()) { a = G.screen(G.spot().x, G.spot().y); b = [x, y]; }
    else if (L.go === 'pad') { const r = $('#joy').getBoundingClientRect(), s = G.spot(), [sx, sy] = G.screen(s.x, s.y), d = Math.max(1, Math.hypot(x - sx, y - sy)), m = Math.min(58, d / 2.6); a = [r.left + r.width / 2, r.top + r.height / 2]; b = [a[0] + (x - sx) / d * m, a[1] + (y - sy) / d * m]; }
    else if (L.go === 'road') { a = G.screen(T().x, T().y); b = L.k === 'rocket' ? [a[0] + (T().x > 240 ? -1 : 1) * 95 * G.view().sc, a[1]] : [x, y]; }
    else if (L.go === 'cuffs') { a = b = [x, y]; }
    else { const r = $(`.card[data-k^=${L.go}]`).getBoundingClientRect(); a = [r.left + r.width / 2, r.top + r.height / 2]; b = [x, y]; }
    const tap = L.go === 'cuffs' ? 1 - .22 * Math.abs(Math.sin(now * 5)) : u < .2 || u > .85 ? 1 : .9; hand.style.transform = `translate(${a[0] + (b[0] - a[0]) * e}px,${a[1] + (b[1] - a[1]) * e}px) scale(${tap})`; hand.style.opacity = u > .92 ? (1 - u) / .08 : 1;
  }
  $('#ok').onclick = () => act('ok');
  $('#skip').onclick = () => { for (const k in LESSONS) seen[k] = 1; for (const k in OPEN) seen['o_' + k] = 1; for (const k of ['pa', 'sq', 'horse', 'stun']) seen['c_' + k] = 1; save(); close(); L = null; line = ''; G.say(''); S().lock = {}; S().hold = false; };
  return {
    tick, act, pointer, get now() { return L; }, frozen: go => !!L && L.frozen && (!go || L.go === go), busy: () => idle = 0,
    used: k => { const c = k.startsWith('sq') ? 'sq' : k; learn('c_' + c); if (LESSONS[c]) learn(c); }, isNew: k => !seen['c_' + (k.startsWith('sq') ? 'sq' : k)],
    boom: hit => { if (L && L.k === 'rocket' && !L.frozen) stop(!hit); }, active: k => !!L && L.k === k,
    begin: () => { close(); L = null; tries = {}; rnd = 0; gap = 1.7; line = ''; const lock = {}; for (const k in OPEN) if (!seen['o_' + k]) lock[k] = OPEN[k]; return { first: !seen.cuffs, lock }; },
    fresh: () => !Object.keys(seen).length, reset: () => { seen = {}; save(); }, seen: () => seen,
  };
};
