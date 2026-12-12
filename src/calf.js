/* Rehabilitacja łydki: poziomy, sesja po rehabilitacji barku, propozycje poziomu wyżej albo niżej, sprawdzian przed bieganiem
   i powrót do biegania przez marszobieg. Czyste funkcje na stanie, bez DOM. Opis: docs/calf.md. */
(function (G) {
'use strict';
const PL = G.PLAN;
// Sesje łydki leżą w st.log obok sesji barku, pod id „lydka”. Dni: wtorek, czwartek, sobota.
const SID = 'lydka', DAYS = [2, 4, 6];
const GOOD = 3, SHARP = 6, RUN_OK = 2, RUN_BAD = 4; // ból w skali 0–10
const LEVELS = [
  { name: 'Obie nogi, podłoga', dose: '3 × 15', next: '3 dobre treningi' },
  { name: 'Obie nogi, stopień', dose: '3 × 15', next: '3 dobre treningi' },
  { name: 'Jedna noga, podłoga', dose: '3 × 8–12', next: '3 dobre treningi' },
  { name: 'Jedna noga, stopień', dose: 'od 3 × 8', next: '20 powtórzeń w serii' },
  { name: 'Jedna noga z plecakiem', dose: '3 × 8–12', next: '3 dobre treningi' },
  { name: 'Podskoki na obu nogach', dose: '3 × 10', next: '3 dobre treningi' },
  { name: 'Podskoki na jednej nodze', dose: '3 × 8', next: 'sprawdzian przed bieganiem' }
];
// Kolejne stopnie: lv = poziom, need = dobre treningi z rzędu do propozycji następnego stopnia (0 = ostatni, dalej tylko sprawdzian).
// Poziom 4 rośnie powtórzeniami do 20 w jednej serii: dopiero wtedy dochodzi ciężar.
const STEPS = [
  { lv: 1, sets: 3, reps: '15', need: 3 }, { lv: 2, sets: 3, reps: '15', need: 3 }, { lv: 3, sets: 3, reps: '8–12', need: 3 },
  { lv: 4, sets: 3, reps: '8', need: 2 }, { lv: 4, sets: 3, reps: '10', need: 2 }, { lv: 4, sets: 3, reps: '12', need: 2 },
  { lv: 4, sets: 2, reps: '15', need: 2 }, { lv: 4, sets: 2, reps: '18', need: 2 }, { lv: 4, sets: 2, reps: '20', need: 2 },
  { lv: 5, sets: 3, reps: '8–12', need: 3 }, { lv: 6, sets: 3, reps: '10', need: 3 }, { lv: 7, sets: 3, reps: '8', need: 0 }
];
// Sprawdzian przed bieganiem: pierwsze NEED punktów jest obowiązkowe, ostatni to trudniejszy cel ze sportu.
const CHECKS = [
  'Chodzisz bez bólu', 'Skaczesz na jednej nodze bez bólu', 'Wspięcia na jednej nodze nie bolą',
  'Nie boli, gdy uciskasz łydkę', 'Nie boli, gdy rozciągasz łydkę',
  'Dodatkowo, cel ze sportu: co najmniej 30 wspięć na jednej nodze, a chora noga słabsza najwyżej o 10%'
];
const NEED = 5;
// Powrót do biegania: [powtórzenia, trucht (s), marsz (s)]; po 3 marszobiegach bez bólu następny krok, po ostatnim zwykłe biegi.
const JOG = [[8, 60, 120], [8, 120, 60], [5, 300, 60]];

const isObj = o => !!o && typeof o === 'object';
const conf = st => (isObj(st.calf) ? st.calf : null);
// Etap bez daty: '' (nie trwa), 'rehab' (marsze zamiast biegów), 'run' (po sprawdzianie: marszobieg).
function phase(st) {
  const c = conf(st);
  return !c || !c.start || c.end ? '' : c.run ? 'run' : 'rehab';
}
// To samo dla konkretnego dnia, żeby dni sprzed kontuzji i po niej pokazywały to, co było wtedy w planie.
function mode(st, d) {
  const c = conf(st);
  if (!c || !c.start || d < c.start || (c.end && d >= c.end)) return '';
  return c.run && d >= c.run ? 'run' : 'rehab';
}
const stepOf = st => Math.max(0, Math.min(STEPS.length - 1, (conf(st) || {}).step | 0));
const R = (ex, sets, reps, note, side) => ({ ex, kind: 'reps', sets, reps, rest: 45, note: note || '', side: side || '' });
function blocks(i, side) {
  const s = STEPS[i], both = side === 'l' ? 'Lewa noga, potem prawa' : 'Prawa noga, potem lewa';
  const sit = R('lydka-siedzac', 3, '15', 'Plecak 5–10 kg na kolanach');
  const warm = R('lydka-2n', 1, '15', 'Rozgrzewka: lekko, obie nogi');
  const pack = R('lydka-plecak', 3, '8–12', 'Plecak, na start ok. 3–5 kg', both);
  if (s.lv === 1) return [R('lydka-2n', s.sets, s.reps, 'Kolana proste'), R('lydka-2n-ugiete', s.sets, s.reps, 'Kolana ugięte'), sit];
  if (s.lv === 2) return [R('lydka-2s', s.sets, s.reps, 'Kolana proste'), R('lydka-2s-ugiete', s.sets, s.reps, 'Kolana ugięte'), sit];
  if (s.lv === 3) return [R('lydka-1n', s.sets, s.reps, 'Kolano proste', both), R('lydka-1n-ugiete', s.sets, s.reps, 'Kolano ugięte', both), sit];
  if (s.lv === 4) return [R('lydka-1s', s.sets, s.reps, 'Kolano proste', both), R('lydka-1s-ugiete', s.sets, s.reps, 'Kolano ugięte', both), sit];
  if (s.lv === 5) return [warm, pack, R('lydka-1s-ugiete', 2, '12', 'Kolano ugięte, bez plecaka', both), sit];
  if (s.lv === 6) return [warm, R('lydka-skoki', s.sets, s.reps, 'Nisko i miękko'), pack, sit];
  return [warm, R('lydka-skoki-1n', s.sets, s.reps, 'Nisko i miękko', both), pack, sit];
}
// Sesja na dzień d (null, gdy tego dnia łydka odpoczywa). Dzień po treningu łydki zawsze wolny; force = z przycisku na stronie łydki.
function session(st, d, force) {
  if (!mode(st, d)) return null;
  const done = PL.isDone(st, d, SID);
  if (!force && !done && (DAYS.indexOf(PL.dow(d)) < 0 || PL.isDone(st, PL.addDays(d, -1), SID))) return null;
  const i = stepOf(st), s = STEPS[i];
  return { id: SID, label: 'Łydka', short: 'Łydka', title: 'Poziom ' + s.lv + ': ' + LEVELS[s.lv - 1].name.toLowerCase(), gap: 30, blocks: blocks(i, conf(st).side) };
}
// Dni łydki w tygodniu od poniedziałku from (do wyzwania tygodnia).
function weekDays(st, from) {
  let n = 0;
  // dni z łydką w planie (także pominiętą i przeniesioną ręcznie) albo zrobioną
  for (let i = 0; i < 7; i++) { const d = PL.addDays(from, i); if (mode(st, d) && (PL.isDone(st, d, SID) || PL.rehabItems(st, d).some(x => x.s === SID))) n++; }
  return n;
}

// ---------- postęp ----------
// Treningi od ostatniej zmiany stopnia. Dobry: ból do 3/10 i poranek jak zwykle. Bez oceny bólu albo przerwany: nie liczy się i nie przeszkadza.
function sessions(st) {
  const c = conf(st), log = st.log || {};
  return !c ? [] : Object.keys(log).sort().filter(d => log[d][SID] && log[d][SID].done && (log[d][SID].at || 0) > (c.since || 0)).map(d => ({ d, e: log[d][SID] }));
}
function quality(st, x, pain, good, sharp) {
  if (conf(st).am[PL.addDays(x.d, 1)] === 'bad' || (pain != null && pain >= sharp)) return 'bad';
  return pain == null || x.e.partial ? '' : pain <= good ? 'good' : 'same';
}
// Dobre treningi z rzędu na końcu listy; bad = ostatni był zły; wait = po ostatnim nie było jeszcze porannej oceny.
function streak(st, xs, today, painOf, good, sharp) {
  let n = 0;
  for (let k = xs.length - 1; k >= 0; k--) {
    const q = quality(st, xs[k], painOf(xs[k]), good, sharp);
    if (q === 'good') n++; else if (q) break;
  }
  const last = xs[xs.length - 1] || null;
  return { n, last, bad: !!last && quality(st, last, painOf(last), good, sharp) === 'bad',
    wait: !!last && (last.d >= today || (last.d === PL.addDays(today, -1) && !conf(st).am[today])) };
}
function status(st, today) {
  const i = stepOf(st), s = STEPS[i], k = streak(st, sessions(st).filter(x => x.d <= today), today, x => x.e.pain, GOOD, SHARP);
  return { i, lv: s.lv, name: LEVELS[s.lv - 1].name, need: s.need, good: s.need ? Math.min(k.n, s.need) : k.n, last: k.last, bad: k.bad,
    up: s.need > 0 && !k.bad && !k.wait && k.n >= s.need };
}
// Poranne pytanie o łydkę: wczoraj był trening łydki albo marszobieg, a dziś nie ma jeszcze odpowiedzi.
function askMorning(st, today) {
  const y = PL.addDays(today, -1);
  if (!mode(st, today) || conf(st).am[today]) return false;
  return PL.isDone(st, y, SID) || jogs(st).some(x => x.d === y);
}

// ---------- propozycje (nic nie zmienia się samo) ----------
const stepText = i => { const s = STEPS[i]; return LEVELS[s.lv - 1].name + ', ' + s.sets + ' × ' + s.reps; };
const jogText = j => JOG[j][0] + ' × ' + JOG[j][1] / 60 + ' min truchtu i ' + JOG[j][2] / 60 + ' min marszu';
function jogs(st) {
  const BL = G.BLOCKS;
  return BL ? BL.entries(st).filter(x => x.e.b === 'marszobieg' && !x.e.partial && (x.e.at || 0) > ((conf(st) || {}).since || 0)) : [];
}
// Krok marszobiegu z bloku w bibliotece (-1, gdy właściciel zmienił go po swojemu).
function jogStep(st) {
  const b = G.BLOCKS && G.BLOCKS.getBlock(st, 'marszobieg'), x = b && (b.items || []).find(i => i.ex === 'trucht');
  return x ? JOG.findIndex(j => j[0] === x.sets && j[1] === x.hold && j[2] === x.rest) : -1;
}
function proposals(st, today) {
  const ph = mode(st, today), c = conf(st);
  if (!ph) return [];
  const mark = (c.since || 0).toString(36), out = [];
  const s = status(st, today);
  if (s.bad && s.i > 0) {
    const to = s.i - 1, same = STEPS[to].lv === s.lv;
    out.push({ id: 'lydka:nizej:' + s.last.d, title: same ? 'Łydka: mniej powtórzeń' : 'Łydka: poziom ' + STEPS[to].lv, calf: { step: to },
      text: stepText(to) + '. Ostatnio był ostry ból albo rano łydka była bardziej napięta.' });
  } else if (s.up) {
    const to = s.i + 1, same = STEPS[to].lv === s.lv;
    out.push({ id: 'lydka:wyzej:' + to + ':' + mark, title: same ? 'Łydka: więcej powtórzeń' : 'Łydka: poziom ' + STEPS[to].lv, calf: { step: to },
      text: stepText(to) + '. ' + (s.need === 2 ? 'Dwa' : 'Trzy') + ' ostatnie treningi z bólem do ' + GOOD + '/10 i spokojnym porankiem.' });
  }
  if (ph === 'run') {
    const k = streak(st, jogs(st).filter(x => x.d <= today), today, x => x.e.cp, RUN_OK, RUN_BAD), j = jogStep(st);
    if (k.bad) {
      out.push(j > 0 ? { id: 'lydka:bieg-nizej:' + k.last.d, title: 'Marszobieg: krok wstecz', calf: { jog: j - 1 }, text: jogText(j - 1) + '. Ostatnio łydka bolała albo rano była bardziej napięta.' }
        : { id: 'lydka:marsz:' + k.last.d, title: 'Łydka: znów marsze', calf: { march: true }, text: 'Marsze zamiast marszobiegów, aż sprawdzian przed bieganiem znów wyjdzie bez bólu.' });
    } else if (!k.wait && k.n >= 3) {
      out.push(j >= 0 && j < JOG.length - 1 ? { id: 'lydka:bieg-wyzej:' + (j + 1) + ':' + mark, title: 'Marszobieg: więcej truchtu', calf: { jog: j + 1 }, text: jogText(j + 1) + '. Trzy ostatnie marszobiegi były bez bólu.' }
        : { id: 'lydka:biegi:' + mark, title: 'Łydka: wracają biegi', calf: { end: true }, text: 'Zwykłe biegi wracają do Twojego tygodnia, rehabilitacja łydki się kończy. Trzy ostatnie marszobiegi były bez bólu.' });
    }
  }
  return out;
}
function apply(st, o, today, now) {
  if (typeof o.step === 'number') actStep(st, o.step, now);
  if (typeof o.jog === 'number') setJog(st, o.jog, now);
  if (o.march) actMarch(st, now);
  if (o.end) actEnd(st, today, now);
}

// ---------- zmiany ----------
const touch = (st, now, x) => { st.calf = Object.assign({ side: null, start: null, run: null, end: null, step: 0, since: 0, t0: 0, checks: [], am: {} }, conf(st), x, { at: now }); };
function actStart(st, side, today, now) { touch(st, now, { side: side === 'l' ? 'l' : 'r', start: today, run: null, end: null, step: 0, since: now, t0: now, checks: [] }); }
// „Nie potrzebuję”: karta startowa na Dziś już się nie pokaże (strona w Więcej zostaje).
function actDismiss(st, now) { touch(st, now, {}); }
function actStep(st, i, now) { touch(st, now, { step: Math.max(0, Math.min(STEPS.length - 1, i | 0)), since: now }); }
function actLevel(st, lv, now) { actStep(st, STEPS.findIndex(s => s.lv === lv), now); }
function setJog(st, j, now) {
  const b = JSON.parse(JSON.stringify(G.BLOCKS.getBlock(st, 'marszobieg'))), x = (b.items || []).find(i => i.ex === 'trucht');
  if (x && JOG[j] && jogStep(st) !== j) { x.sets = JOG[j][0]; x.hold = JOG[j][1]; x.rest = JOG[j][2]; G.BLOCKS.saveBlock(st, b, now); }
  touch(st, now, { since: now });
}
const ready = st => { const c = conf(st); return !!c && CHECKS.slice(0, NEED).every((t, i) => !!(c.checks || [])[i]); };
function actRun(st, today, now) { if (ready(st)) { setJog(st, 0, now); touch(st, now, { run: today, since: now }); } }
function actMarch(st, now) { touch(st, now, { run: null, checks: [], since: now }); }
function actEnd(st, today, now) { touch(st, now, { end: today }); }
function setMorning(st, d, v, now) { touch(st, now, { am: Object.assign({}, conf(st) && conf(st).am, { [d]: v === 'bad' ? 'bad' : 'ok' }) }); }

const API = { SID, DAYS, LEVELS, STEPS, CHECKS, NEED, JOG, phase, mode, stepOf, blocks, session, weekDays, sessions, status, askMorning, jogStep, jogText, proposals, apply, ready,
  actStart, actDismiss, actStep, actLevel, actRun, actMarch, actEnd, setMorning };
G.CALF = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
