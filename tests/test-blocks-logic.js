// Bloki bez przeglądarki: domyślny tydzień, przeniesienia i pominięcia, dziennik, punkty i premia za pełny tydzień,
// walidacja i scalanie dwóch urządzeń, czas i tempo.
const { check, finish } = require('./check');
require('../src/core.js'); const PL = require('../src/plan.js'); const BL = require('../src/blocks.js'); const S = require('../src/store.js');
const MON = '2026-11-23', at = n => 1795000000000 + n;
const names = (st, d) => BL.dayView(st, d).map(x => x.b).join(',');

// domyślny tydzień
const st = PL.defaults(MON);
check('default week: 3 runs and 3 climbs, Sunday is a climb', [0, 1, 2, 3, 4, 5, 6].reduce((n, i) => n + BL.dayItems(st, PL.addDays(MON, i)).filter(x => BL.getBlock(st, x.b).t === 'bieg').length, 0) === 3
  && [0, 1, 2, 3, 4, 5, 6].reduce((n, i) => n + BL.dayItems(st, PL.addDays(MON, i)).filter(x => BL.getBlock(st, x.b).t === 'wspin').length, 0) === 3 && /wspinanie/.test(names(st, '2026-11-29')));
check('every built-in timed block uses known exercises', BL.BUILTIN.filter(b => b.kind === 'timed').every(b => b.items.every(i => BL.exOf(i.ex))));
const A = require('../src/core.js');
const noAnim = Object.keys(BL.CAT).filter(id => BL.CAT[id].plain || !BL.CAT[id].seq);
check('every block exercise has an animation', !noAnim.length, noAnim.join(', '));
const bad = A.MOVES.filter(m => { try { A.render(m, A.stillTime(m), 't'); const v = A.view(m); return !v.every(isFinite); } catch (e) { return true; } });
check('every move renders with a finite frame', !bad.length, bad.map(m => m.id).join(', '));
const PULL = /podciag|podchwyt|wioslow|australij|negatyw|lopatkowe|zwis-aktywny/;
check('no pulling exercises in built-in blocks while rehab is on (rehab rule)', !BL.BUILTIN.some(b => !b.afterRehab && (b.items || []).some(i => PULL.test(i.ex))));
const rd = PL.defaults(MON);
check('pulling block hidden while rehab is on', !BL.allBlocks(rd).some(b => (b.items || []).some(i => PULL.test(i.ex))) && BL.climbNote(rd).length > 0);
rd.rehabDone = MON;
check('after the owner ends rehab: pulling block unlocked, no shoulder note on climbing', BL.allBlocks(rd).some(b => b.id === 'sila-podciaganie') && BL.climbNote(rd) === '');
check('rehabDone survives sanitize', S.sanitize(JSON.parse(JSON.stringify(rd)), MON).rehabDone === MON);

// drążek, HIIT i rundy (owner, 30.11.2026)
const xPh = PL.defaults(MON);
const xHas = (st2, id) => BL.allBlocks(st2).some(b => b.id === id);
check('bar: straight-arm hang block available while rehab is on', xHas(xPh, 'drazek-zwis') && BL.BUILTIN.find(b => b.id === 'drazek-zwis').items.every(i => !/kolana|nogi|podciag|podchwyt/.test(i.ex)));
xPh.phase = 3;
check('bar: knee raises (active hang) hidden before rehab phase 4, pull-ups hidden', !xHas(xPh, 'drazek-brzuch') && !xHas(xPh, 'drazek-sila'));
xPh.phase = 4;
check('bar: knee raises unlocked in rehab phase 4, pull-ups still hidden', xHas(xPh, 'drazek-brzuch') && !xHas(xPh, 'drazek-sila'));
xPh.phase = 1; xPh.rehabDone = MON;
check('bar: after rehab everything on the bar is unlocked', xHas(xPh, 'drazek-brzuch') && xHas(xPh, 'drazek-sila'));
const xOb = BL.getBlock(xPh, 'hiit-obwod'), xObs = BL.sessionOf(xOb, 'k'), xObSteps = PL.steps(xObs);
check('rounds: circuit runs 3 × 5 exercises with 60 s between rounds', xObSteps.filter(x => x.k === 'work').length === 15 && xObSteps.filter(x => x.k === 'prep' && x.ii === 0 && x.r > 1).every(x => x.dur === 60)
  && xObSteps.filter(x => x.k === 'prep' && x.ii > 0).every(x => x.dur === 20) && xObSteps.filter(x => x.k === 'prep').length === 15);
check('rounds: block time counts every round', BL.blockSeconds(xOb) === 10 + 3 * (5 * 40 + 4 * 20) + 2 * 60, String(BL.blockSeconds(xOb)));
check('rounds: a block without rounds runs once', PL.steps(BL.sessionOf(BL.getBlock(xPh, 'sila-core'), 'k')).filter(x => x.k === 'work').length === 3 + 4 + 3 + 3);
const xTb = BL.getBlock(xPh, 'hiit-tabata');
check('Tabata: 4 exercises × 8 × 20 s work, 10 s rest', xTb.items.slice(1).every(i => i.kind === 'hold' && i.sets === 8 && i.hold === 20 && i.rest === 10 && i.lbl === 'Pracuj'));
check('HIIT blocks are marked, pull-up bar and other strength blocks are not', BL.isHiit(xPh, 'hiit-tabata') && BL.isHiit(xPh, 'hiit-obwod') && BL.isHiit(xPh, 'wiezienny') && !BL.isHiit(xPh, 'sila-core') && !BL.isHiit(xPh, 'drazek-zwis'));
// ostrzeżenia: Friday is the long run in the default week
const xHw = PL.defaults(MON);
check('HIIT notes: none in the default week', BL.hiitNotes(xHw, MON).length === 0);
BL.addItem(xHw, '2026-11-26', 'hiit-tabata', at(500));
check('HIIT notes: a HIIT on Thursday before Friday\'s long run is flagged', (() => { const n = BL.hiitNotes(xHw, MON); return n.length === 1 && n[0].kind === 'day' && n[0].d === '2026-11-26' && /w czwartek HIIT/i.test(n[0].text); })(), JSON.stringify(BL.hiitNotes(xHw, MON)));
BL.addItem(xHw, MON, 'hiit-obwod', at(501)); BL.addItem(xHw, '2026-11-25', 'wiezienny', at(502));
check('HIIT notes: a third HIIT in a week is flagged', BL.hiitNotes(xHw, MON)[0].kind === 'week' && BL.hiitNotes(xHw, MON)[0].n === 3);
const xWedK = BL.dayItems(xHw, '2026-11-25').find(x => x.b === 'wiezienny').k;
BL.skipItem(xHw, '2026-11-25', xWedK, true, at(503));
check('HIIT notes: a skipped HIIT does not count', !BL.hiitNotes(xHw, MON).some(n => n.kind === 'week'));
// HIIT bez propozycji zwiększeń
const xHp = PL.defaults(MON);
['2026-11-24', '2026-11-26'].forEach((d, i) => BL.logBlock(xHp, d, 'h' + i, BL.getBlock(xHp, 'hiit-tabata'), { rpe: 5, pain: 0 }, at(600 + i)));
check('HIIT: no progression proposals', !BL.proposals(xHp, '2026-11-27').some(p => p.block === 'hiit-tabata'));
// rundy i HIIT przechodzą przez sanitize; zły zakres znika
const xCs = S.sanitize({ blocks: { u1: { id: 'u1', name: 'Mój obwód', kind: 'timed', t: 'sila', hiit: true, rounds: 4, roundRest: 45, gap: 15, items: [{ ex: 'przysiad', kind: 'time', dur: 30, lbl: 'Pracuj' }], at: 1 },
  u2: { id: 'u2', name: 'Zły', kind: 'timed', t: 'sila', hiit: 'tak', rounds: 99, items: [{ ex: 'przysiad', kind: 'time', dur: 30 }], at: 1 } } }, MON);
check('sanitize: rounds, round rest and the HIIT mark survive; bad values are dropped', xCs.blocks.u1.rounds === 4 && xCs.blocks.u1.roundRest === 45 && xCs.blocks.u1.hiit === true && xCs.blocks.u1.items[0].lbl === 'Pracuj'
  && !('rounds' in xCs.blocks.u2) && !('hiit' in xCs.blocks.u2));
const xMA = S.sanitize({ updated: 1 }, MON), xMB = S.sanitize({ updated: 2, blocks: { u1: xCs.blocks.u1 } }, MON);
check('merge: a block with rounds comes over from the other device whole', S.merge(xMA, xMB).blocks.u1.rounds === 4 && S.canon(S.merge(xMA, xMB)) === S.canon(S.merge(xMB, xMA)));

// przeniesienie, pominięcie, dodanie, usunięcie
BL.moveItem(st, '2026-11-24', 'p0-palce-20', '2026-11-25', at(1));
check('move: gone from Tuesday, added to Wednesday', names(st, '2026-11-24') === 'wspinanie' && names(st, '2026-11-25') === 'bieg-spokojny,rozc-bieg,palce-20');
BL.skipItem(st, MON, 'p1-rozc-bieg', true, at(2));
check('skip keeps the block, marked skipped', BL.dayView(st, MON).find(x => x.k === 'p1-rozc-bieg').skip === true);
const k = BL.addItem(st, '2026-11-28', 'sila-core', at(3));
BL.removeItem(st, '2026-11-28', 'p2-rozc-pelne', at(4));
check('add and remove on one day', names(st, '2026-11-28') === 'sila-pompki,sila-kolka,sila-core' && /^a/.test(k));
check('other weeks still follow the pattern', names(st, '2026-12-01') === 'palce-20,wspinanie');
BL.setPattern(st, 3, ['wspinanie'], at(5));
check('pattern change applies to days without changes only', names(st, '2026-12-02') === 'wspinanie' && names(st, '2026-11-25') === 'bieg-spokojny,rozc-bieg,palce-20');

// dziennik i punkty
const g = id => BL.getBlock(st, id);
const p0 = PL.progress(st, MON).total;
BL.logBlock(st, MON, 'p0-bieg-spokojny', g('bieg-spokojny'), { km: 6.5, sec: 2100, dur: 2100, rpe: 4 }, at(10));
const p1 = PL.progress(st, MON);
check('run: 15 + 2 for effort, first-run badge', p1.total - p0 === 17 && p1.badges.find(b => b.id === 'bieg1').d === MON, String(p1.total - p0));
check('pace', BL.pace(6.5, 2100) === '5:23/km' && BL.fmtDur(2100) === '35:00' && BL.fmtDur(3930) === '1:05:30');
check('time parsing', BL.parseTime('34:10') === 2050 && BL.parseTime('1:05:30') === 3930 && BL.parseTime('40') === 2400 && BL.parseTime('40 min') === 2400 && BL.parseTime('abc') === null && BL.parseTime('12:75') === null);
check('km parsing', BL.parseKm('6,5') === 6.5 && BL.parseKm('10 km') === 10 && BL.parseKm('x') === null && BL.parseKm('0') === null);
// pełny tydzień: 3 biegi i 3 wspinania -> +25 raz
const add = (d, kk, id, data) => BL.logBlock(st, d, kk, g(id), data || {}, at(Math.random() * 1000 | 0));
add('2026-11-24', 'p0-wspinanie', 'wspinanie', { grade: '6a+', routes: 8, dur: 5400 });
add('2026-11-25', 'p0-bieg-przebiezki', 'bieg-przebiezki', { km: 5 });
add('2026-11-26', 'p0-wspinanie', 'wspinanie');
const before = PL.progress(st, '2026-11-29');
add('2026-11-27', 'p0-bieg-dlugi', 'bieg-dlugi', { km: 10 });
add('2026-11-29', 'p0-wspinanie', 'wspinanie', { pain: 1 });
const full = PL.progress(st, '2026-11-29');
const extra = full.chDone.filter(c => !before.chDone.some(x => x.id === c.id && x.week === c.week)).reduce((n, c) => n + c.pts, 0) + (full.recordEvents.length - before.recordEvents.length) * BL.REC_PTS;
check('full week: +25 once (as a challenge), badge, counted in stats', full.fullWeeks === 1 && full.chDone.filter(c => c.id === 'pelny').length === 1 && full.total - before.total === 15 + 15 + 2 + extra && full.badges.find(b => b.id === 'tydzien').d === '2026-11-29', (full.total - before.total) + ' = 32 + ' + extra);
const ws = BL.weekStats(st, '2026-11-26');
check('week stats', ws.runs === 3 && ws.climbs === 3 && ws.km === 21.5 && ws.full && ws.from === MON);
check('streak counts every training day', full.best >= 5, 'best ' + full.best);
check('logged extra block shows on its day', (() => { add('2026-11-28', 'xextra', 'rozc-pelne'); return BL.dayView(st, '2026-11-28').some(x => x.k === 'xextra' && x.extra); })());

// wyzwania tygodnia
const chw = BL.challenges(st, MON);
check('challenges: 4 per week, full week and km always there', chw.length === 4 && chw[0].id === 'pelny' && chw[1].id === 'km', chw.map(c => c.id + ' ' + c.value + '/' + c.target).join(', '));
check('challenges: rotation differs between weeks', BL.challenges(st, '2026-11-30').slice(2).map(c => c.id).join() !== chw.slice(2).map(c => c.id).join());
const fresh = PL.defaults(MON);
check('km target: at least 10 km with no history', BL.challenges(fresh, MON)[1].target === 10);
const hist = PL.defaults(MON);
for (let w = 1; w <= 4; w++) BL.logBlock(hist, PL.addDays(MON, -7 * w), 'p0-bieg-dlugi', g('bieg-dlugi'), { km: 20 }, at(w));
const kmT = BL.challenges(hist, MON)[1].target;
check('km target: last 4 weeks average + 10% (20 km a week -> 22)', kmT === 22, String(kmT));
check('km target is fixed during the week', (() => { BL.logBlock(hist, MON, 'p0-bieg-spokojny', g('bieg-spokojny'), { km: 30 }, at(9)); return BL.challenges(hist, MON)[1].target === 22 && BL.challenges(hist, MON)[1].done; })());
const pr = PL.progress(st, '2026-11-29');
check('challenge points and badge in progress', pr.chDone.some(c => c.id === 'pelny' && c.d === '2026-11-29') && pr.chDone.some(c => c.id === 'km') && pr.badges.find(b => b.id === 'wyzwanie1').d, pr.chDone.map(c => c.id + '@' + c.d).join(', '));

// rekordy
const rs = PL.defaults(MON), rg = id => BL.getBlock(rs, id);
BL.logBlock(rs, MON, 'p0-bieg-spokojny', rg('bieg-spokojny'), { km: 6, sec: 2160 }, at(1));
check('records: first values only set the bar', BL.records(BL.entries(rs)).events.length === 0 && BL.records(BL.entries(rs)).best.km.text === '6 km');
BL.logBlock(rs, '2026-11-25', 'p0-bieg-przebiezki', rg('bieg-przebiezki'), { km: 7, sec: 2400 }, at(2));
BL.logBlock(rs, '2026-11-24', 'p1-wspinanie', rg('wspinanie'), { grade: '6a', routes: 10 }, at(3));
BL.logBlock(rs, '2026-11-26', 'p0-wspinanie', rg('wspinanie'), { grade: '6a+', routes: 9 }, at(4));
const rr = BL.records(BL.entries(rs));
check('records: longest run, pace, hardest grade beaten; fewer routes is no record', rr.events.map(e => e.id).join() === 'km,tempo5,grade' && rr.best.tempo5.text === '5:43/km' && rr.best.grade.text === '6a+' && rr.best.drogi.text === '10 dróg', rr.events.map(e => e.id).join());
BL.logBlock(rs, '2026-12-01', 'p0-bieg-spokojny', rg('bieg-spokojny'), { km: 5 }, at(5));
BL.logBlock(rs, '2026-12-03', 'p0-bieg-spokojny', rg('bieg-spokojny'), { km: 9 }, at(6));
const rw = BL.records(BL.entries(rs));
check('records: week km beaten once when a week passes the best earlier week', rw.events.filter(e => e.id === 'tydzien').length === 1 && rw.best.tydzien.text === '14 km', rw.events.map(e => e.id + '@' + e.d).join());
const prr = PL.progress(rs, '2026-12-03');
check('record points: +10 each, badge', prr.recordEvents.length === rw.events.length && prr.badges.find(b => b.id === 'rekord1').d === '2026-11-25');

// poziomy: wspinanie i bieganie osobno
const lv = PL.defaults(MON), lg = id => BL.getBlock(lv, id);
let lp = PL.progress(lv, MON);
check('levels: climbing starts at 6a, running at Start', lp.climb.name === '6a' && lp.run.name === 'Start' && lp.climb.toNext === 120);
BL.logBlock(lv, MON, 'p0-bieg-spokojny', lg('bieg-spokojny'), { km: 6, sec: 2160, rpe: 4 }, at(1));
BL.logBlock(lv, '2026-11-24', 'p1-wspinanie', lg('wspinanie'), { grade: '6a', routes: 10, rpe: 6 }, at(2));
BL.logBlock(lv, '2026-11-25', 'p1-rozc-bieg', lg('rozc-bieg'), {}, at(3));
lp = PL.progress(lv, '2026-11-25');
check('levels: climbing gets climbing points only, running gets runs only, stretching and the 3-day streak only the total', lp.climb.pts === 17 && lp.run.pts === 17 && lp.total === 17 + 17 + 6 + 10, lp.climb.pts + ' / ' + lp.run.pts + ' / ' + lp.total);
const lad = PL.ladder(PL.RUN_LEVELS, PL.RUN_STEP, 0, 100);
check('ladder: 100 running points = Start (40) + Truchtacz (60) -> Biegacz, 90 to go', lad.name === 'Biegacz' && lad.toNext === 90 && lad.pct === 0, JSON.stringify(lad));
check('ladder: the last level is the top', PL.ladder(PL.RUN_LEVELS, PL.RUN_STEP, 0, 1e6).name === '1:20' && PL.ladder(PL.RUN_LEVELS, PL.RUN_STEP, 0, 1e6).top);
check('climb form: hardest grade in 30 days', BL.climbForm(lv, '2026-11-25').grade === '6a' && !BL.climbForm(lv, '2027-01-30'));
const rf = BL.runForm(lv, '2026-11-25');
check('run form: Riegel half-marathon prediction (6 km in 36:00 -> 2:16:30)', rf && Math.abs(rf.hm - Math.round(2160 * Math.pow(21.0975 / 6, 1.06))) <= 1 && BL.fmtDur(rf.hm) === '2:16:30', rf && BL.fmtDur(rf.hm));
lv.climbBase = '6b'; lv.levelsAt = at(9);
check('starting level: climbing from 6b', PL.progress(lv, '2026-11-25').climb.name === '6b');
const lv2 = S.merge(S.sanitize(JSON.parse(JSON.stringify(lv)), MON), S.sanitize({}, MON));
check('starting levels sync with the later change', lv2.climbBase === '6b');

// cykl i propozycje
const cy = PL.defaults(MON), cg = id => BL.getBlock(cy, id);
check('cycle: 3 weeks build, then 1 recovery, repeating', BL.phaseOf(cy, '2026-11-25').kind === 'budowa' && BL.phaseOf(cy, '2026-12-08').week === 3 && BL.phaseOf(cy, '2026-12-16').kind === 'odciazenie' && BL.phaseOf(cy, '2026-12-21').kind === 'budowa');
BL.logBlock(cy, MON, 'a1', cg('palce-20'), { rpe: 5, pain: 0 }, at(1));
check('no proposal after one easy finger session', !BL.proposals(cy, MON).some(p => /^palce/.test(p.id)));
BL.logBlock(cy, '2026-11-25', 'a2', cg('palce-20'), { rpe: 6 }, at(2));
let pp = BL.proposals(cy, '2026-11-25').find(p => /^palce/.test(p.id));
check('two easy finger sessions: +2 s per hang', pp && pp.edit.hold === 12, pp && pp.text);
BL.decide(cy, pp, 'no', '2026-11-25', at(3));
check('declined: hidden for 7 days, back after', !BL.proposals(cy, '2026-11-27').some(p => p.id === pp.id) && BL.proposals(cy, '2026-12-02').some(p => p.id === pp.id));
BL.applyProposal(cy, pp, '2026-12-02', at(4));
check('accepted: the block changes, no new proposal until 2 more sessions', cg('palce-20').items[1].hold === 12 && BL.isEdited(cy, 'palce-20') && !BL.proposals(cy, '2026-12-02').some(p => /^palce/.test(p.id)));
BL.logBlock(cy, '2026-12-03', 'a3', cg('palce-20'), { rpe: 5 }, at(5)); BL.logBlock(cy, '2026-12-04', 'a4', cg('palce-20'), { rpe: 5 }, at(6));
check('next step after two more easy sessions: 14 s', (BL.proposals(cy, '2026-12-04').find(p => /^palce/.test(p.id)) || {}).edit.hold === 14);
const hard = PL.defaults(MON);
BL.logBlock(hard, MON, 'h1', BL.getBlock(hard, 'sila-pompki'), { rpe: 5 }, at(1)); BL.logBlock(hard, '2026-11-24', 'h2', BL.getBlock(hard, 'sila-pompki'), { rpe: 5, pain: 4 }, at(2));
check('shoulder pain 4: no increases', BL.shoulderAlarm(hard, '2026-11-25') && !BL.proposals(hard, '2026-11-25').length);
const sp = PL.defaults(MON);
BL.logBlock(sp, MON, 's1', BL.getBlock(sp, 'sila-pompki'), { rpe: 6 }, at(1)); BL.logBlock(sp, '2026-11-24', 's2', BL.getBlock(sp, 'sila-pompki'), { rpe: 4 }, at(2));
const sprop = BL.proposals(sp, '2026-11-25').find(p => /^sila/.test(p.id));
check('push-ups: +1 rep per set', sprop && sprop.edit.items[1].reps === '11–13' && sprop.edit.items[2].reps === '13', sprop && JSON.stringify(sprop.edit.items.map(x => x.reps)));
check('recovery week: no proposals, km target at 60%', !BL.proposals(cy, '2026-12-16').length && /odciążenia/.test(BL.challenges(cy, '2026-12-14')[1].desc));
const tr = PL.defaults(MON);
for (let i = 0; i < 6; i++) BL.logBlock(tr, PL.addDays(MON, i), 'r' + i, BL.getBlock(tr, 'bieg-spokojny'), { km: 6, sec: 2300, rpe: 3 }, at(10 + i));
const tp = BL.proposals(tr, '2026-11-28').find(p => /^test/.test(p.id));
check('after 6 runs: plan the 5 km test on the next easy-run day', tp && tp.plan.d === '2026-11-30', tp && tp.text);
BL.applyProposal(tr, tp, '2026-11-28', at(20));
check('accepted: the test replaces that easy run', names(tr, '2026-11-30') === 'rozc-bieg,bieg-test5');

// lista dróg: wycena i liczba dróg z listy, piramida według stylu, rekord OS/flash
check('route list: hardest sent grade (attempts do not count) and the count', (() => { const r = BL.routeSum([{ g: '6a', s: 'os' }, { g: '6b', s: 'pr' }, { g: '6a+', s: 'rp' }, { g: '6a', s: 'fl' }]); return r.n === 4 && r.grade === '6a+' && r.os === '6a'; })());
const cl = PL.defaults(MON), wsp = BL.getBlock(cl, 'wspinanie');
BL.logBlock(cl, MON, 'c1', wsp, { rl: [{ g: '6a', s: 'os' }, { g: '6a', s: 'rp' }], grade: '6a', routes: 2 }, at(1));
BL.logBlock(cl, '2026-11-24', 'c2', wsp, { rl: [{ g: '6a+', s: 'fl' }, { g: '6b', s: 'pr' }, { g: '6a', s: 'os' }], grade: '6a+', routes: 3 }, at(2));
BL.logBlock(cl, '2026-11-25', 'c3', wsp, { grade: '5c', routes: 4 }, at(3));
const cst = BL.climbStats(cl, '2026-11-25', 90, 6);
check('pyramid counts sent routes by grade and style; a session without a list counts its hardest grade once', cst.byGrade['6a'] === 3 && cst.byGrade['6a+'] === 1 && !cst.byGrade['6b'] && cst.byGrade['5c'] === 1 && cst.byStyle['6a'].os === 2 && cst.byStyle['6a'].rp === 1, JSON.stringify(cst.byGrade));
const cr = BL.records(BL.entries(cl));
check('record: hardest OS or flash beaten', cr.events.some(e => e.id === 'os' && e.text === '6a+') && cr.best.os.text === '6a+', cr.events.map(e => e.id).join());
const clean2 = S.sanitize(JSON.parse(JSON.stringify(cl)), MON);
check('route list survives sanitize, bad routes dropped', S.canon(clean2.blog) === S.canon(cl.blog) && !S.sanitize({ blog: { [MON]: { c1: Object.assign({}, cl.blog[MON].c1, { rl: [{ g: '9z', s: 'os' }, { g: '6a', s: 'xx' }] }) } } }, MON).blog[MON].c1.rl);

// powtórzenia policzone w odtwarzaczu: zapis we wpisie, walidacja, widok w dzienniku
const rp = PL.defaults(MON), pomp = BL.getBlock(rp, 'sila-pompki');
const rpIn = [{ ex: 'pompka-klasyczna', n: [12, 11, null, 9] }];
BL.logBlock(rp, MON, 'p1', pomp, { dur: 900, reps: rpIn }, at(1));
rpIn[0].n[0] = 99;
check('counted reps go into the entry as a copy', JSON.stringify(rp.blog[MON].p1.reps) === '[{"ex":"pompka-klasyczna","n":[12,11,null,9]}]');
check('counted reps survive sanitize', S.canon(S.sanitize(JSON.parse(JSON.stringify(rp)), MON).blog) === S.canon(rp.blog));
const rpBad = S.sanitize(JSON.parse('{"blog":{"' + MON + '":{"p1":{"b":"sila-pompki","t":"sila","kind":"timed","name":"Pompki","done":true,"at":1,"reps":[{"ex":"pompka-klasyczna","n":[12.4,-1,"5",null,600]},{"ex":"constructor","n":[5]},{"ex":"pompka-plus","n":"12"},{"ex":"pompka-plus","n":[null]}]},"p2":{"b":"sila-pompki","t":"sila","kind":"timed","name":"Pompki","done":true,"at":1,"reps":[{"ex":"pompka-plus","n":[null,null]}]}}}}'), MON);
check('sanitize: counted reps keep whole numbers only, no prototype ids, nothing when nothing was counted', JSON.stringify(rpBad.blog[MON].p1.reps) === '[{"ex":"pompka-klasyczna","n":[12,null,null,null,null]},{"ex":"pompka-plus","n":[null]}]' && !('reps' in rpBad.blog[MON].p2), JSON.stringify(rpBad.blog[MON]));
require('../src/views.js'); require('../src/blocks-views.js');
const rpLine = String(globalThis.VIEWS.entryDetail(rp.blog[MON].p1, rp, MON));
check('journal line: exercise name and reps per set, a dash for a set not counted', /Pompka 12, 11, –, 9/.test(rpLine), rpLine);

// chwytotablica: obciążenie, procent wagi, propozycje, rekord
const hb = PL.defaults(MON), hg = id => BL.getBlock(hb, id);
check('hang: block palce-20 has a 20 mm hold', BL.hangOf(hg('palce-20')).mm === 20 && !BL.hangOf(hg('sila-pompki')));
check('hang: no default load before the first session', BL.hangKg(hb, hg('palce-20')) === null);
PL.setWeight(hb, '2026-11-20', 70, at(0));
BL.logBlock(hb, MON, 'z1', hg('palce-20'), { rpe: 5, pain: 0, kg: -10, mm: 20 }, at(1));
check('hang: % of body weight from the nearest weight (70 kg, 10 kg off = 86%)', BL.hangPct(hb, MON, BL.entryOf(hb, MON, 'z1')) === 86 && BL.kgText(-10) === 'odciążenie 10 kg' && BL.kgText(0) === 'pełna waga');
check('hang: next default load = last session', BL.hangKg(hb, hg('palce-20')) === -10);
BL.logBlock(hb, '2026-11-25', 'z2', hg('palce-20'), { rpe: 6, kg: -10, mm: 20 }, at(2));
const hp = BL.proposals(hb, '2026-11-25').find(p => /^palce/.test(p.id));
check('two easy sessions with weight off: 2 kg less off first (before longer hangs)', hp && hp.edit.kg === -8 && hp.edit.hold == null, hp && hp.text);
BL.applyProposal(hb, hp, '2026-11-25', at(3));
check('accepted: the block holds the new load, the next default is -8 kg', hg('palce-20').items[1].kg === -8 && BL.hangKg(hb, hg('palce-20')) === -8);
BL.logBlock(hb, '2026-11-27', 'z3', hg('palce-20'), { rpe: 5, kg: -8, mm: 20 }, at(4));
const hr = BL.records(BL.entries(hb), hb);
check('record: strongest 20 mm hang in % of body weight', hr.best.zwis20.text === '89% wagi' && hr.events.some(e => e.id === 'zwis20'), JSON.stringify(hr.best.zwis20));
const fw = BL.fingerWeeks(hb, '2026-11-29', 2);
check('finger chart data: best % per week', fw[1].p20 === 89 && fw[1].p15 === null && fw[0].p20 == null, JSON.stringify(fw));
const hz = PL.defaults(MON);
BL.logBlock(hz, MON, 'y1', BL.getBlock(hz, 'palce-20'), { rpe: 5, kg: 0, mm: 20 }, at(1)); BL.logBlock(hz, '2026-11-24', 'y2', BL.getBlock(hz, 'palce-20'), { rpe: 5, kg: 0, mm: 20 }, at(2));
check('full body weight: proposals go on to longer hangs', (BL.proposals(hz, '2026-11-24').find(p => /^palce/.test(p.id)) || {}).edit.hold === 12);
const clean3 = S.sanitize(JSON.parse(JSON.stringify(hb)), MON);
check('load and edge survive sanitize, block target too', clean3.blog[MON].z1.kg === -10 && clean3.blog[MON].z1.mm === 20 && clean3.blocks['palce-20'].items[1].kg === -8);
const ha = S.sanitize({}, MON), hb2 = S.sanitize({}, MON);
BL.logBlock(ha, MON, 'z1', BL.getBlock(ha, 'palce-20'), { kg: -6, mm: 20 }, at(10));
BL.logBlock(hb2, MON, 'z1', BL.getBlock(hb2, 'palce-20'), { kg: -4, mm: 20 }, at(11));
check('merge: the later load entry wins', S.merge(ha, hb2).blog[MON].z1.kg === -4 && S.merge(hb2, ha).blog[MON].z1.kg === -4);
const cs = S.sanitize(JSON.parse(JSON.stringify(cy)), MON);
check('cycle and decisions survive sanitize and merge', cs.cycle.build === 3 && Object.keys(cs.props).length === 1 && Object.keys(S.merge(S.sanitize({}, MON), cs).props).length === 1);

// ochrona serii: jeden dzień odpoczynku w tygodniu
const sh = PL.defaults(MON), sb = BL.getBlock(sh, 'rozc-bieg');
['2026-11-23', '2026-11-24', '2026-11-26', '2026-11-27'].forEach((d, i) => BL.logBlock(sh, d, 'k' + i, sb, {}, at(i)));
let sp2 = PL.progress(sh, '2026-11-27');
check('streak: one rest day in a week keeps it (4 training days -> streak 4)', sp2.streak === 4 && sp2.shields.join() === '2026-11-25', sp2.streak + ' ' + sp2.shields.join());
BL.logBlock(sh, '2026-11-29', 'k9', sb, {}, at(9));
sp2 = PL.progress(sh, '2026-11-29');
check('streak: a second rest day in the same week breaks it', sp2.streak === 1, String(sp2.streak));
check('streak: still alive the day after a rest day if the week has a shield left', PL.progress(sh, '2026-12-01').streak === 1 && PL.progress(sh, '2026-12-02').streak === 0);

// waga: tempo, prognoza celu, za szybki spadek
const wt = PL.defaults(MON);
for (let i = 0; i <= 35; i++) PL.setWeight(wt, PL.addDays('2026-10-20', i), 72 - i * 0.07, at(i));
PL.setGoal(wt, 56, at(99));
const wst = PL.weightStats(wt, '2026-11-24');
check('weight: rate per week (about -0,5 kg) and the goal date', Math.abs(wst.rate + 0.49) < 0.03 && /^202[78]-/.test(wst.eta) && !wst.fast, wst.rate + ' ' + wst.eta);
const wf = PL.defaults(MON);
for (let i = 0; i <= 21; i++) PL.setWeight(wf, PL.addDays('2026-11-03', i), 72 - i * 0.15, at(i));
check('weight: losing over 1% a week for two weeks is flagged', PL.weightStats(wf, '2026-11-24').fast);

// biblioteka: edycja wbudowanego, kopia, własny blok, usunięcie
const ed = JSON.parse(JSON.stringify(g('palce-20'))); ed.items[1].sets = 5;
BL.saveBlock(st, ed, at(20));
check('edit a built-in block: override, flagged', g('palce-20').items[1].sets === 5 && BL.isEdited(st, 'palce-20'));
BL.deleteBlock(st, 'palce-20', at(21));
check('reset a built-in block to the start version', g('palce-20').items[1].sets === 6 && !BL.isEdited(st, 'palce-20'));
const cid = BL.copyBlock(st, 'sila-pompki', at(22));
check('copy is an own block', !BL.isBuiltin(cid) && /kopia/.test(g(cid).name) && BL.allBlocks(st).some(b => b.id === cid));

// walidacja i scalanie
const clean = S.sanitize(JSON.parse(JSON.stringify(st)), MON);
check('sanitize keeps blocks, week, days and log', S.canon(clean.blog) === S.canon(st.blog) && S.canon(clean.days) === S.canon(st.days) && S.canon(clean.week) === S.canon(st.week) && !!clean.blocks[cid]);
const junk = S.sanitize({ blocks: { 'ZŁY': {}, ok1: { kind: 'zz', t: 'bieg' } }, blog: { [MON]: { 'p0-x': { done: true, b: 'x1', t: 'nie' } } }, week: { 1: ['<b>'] } }, MON);
check('sanitize drops invalid blocks and entries', !Object.keys(junk.blocks).length && !Object.keys(junk.blog).length && junk.week[1].length === 0);
const a = S.sanitize({}, MON), b = S.sanitize({}, MON);
BL.logBlock(a, MON, 'p0-bieg-spokojny', g('bieg-spokojny'), { km: 5 }, at(30)); a.updated = at(30);
BL.moveItem(b, '2026-11-24', 'p0-palce-20', '2026-11-26', at(31)); BL.setPattern(b, 6, ['sila-core'], at(32)); b.updated = at(32);
const m = S.merge(a, b);
check('merge: log from one device, plan changes from the other', !!BL.entryOf(m, MON, 'p0-bieg-spokojny') && names(m, '2026-11-26') === 'wspinanie,palce-20' && m.week[6].join() === 'sila-core');
BL.delLog(b, MON, 'p0-bieg-spokojny', at(40));
check('merge: later deletion marker wins', !BL.entryOf(S.merge(m, b), MON, 'p0-bieg-spokojny'));
const wiped = S.sanitize({}, MON); wiped.epoch = at(50); wiped.updated = at(50);
check('rehab history wipe keeps blocks and their log', !!BL.entryOf(S.merge(m, wiped), MON, 'p0-bieg-spokojny'));
const r = PL.defaults(MON); BL.logBlock(r, MON, 'p0-bieg-spokojny', g('bieg-spokojny'), { km: 5 }, at(60)); PL.actRestart(r, MON, true, at(61));
check('restart with wipe keeps the block log', !!BL.entryOf(r, MON, 'p0-bieg-spokojny'));

// mocniejsze biegi po teście 5 km: przebieżki → tempo progowe → dłuższy odcinek progowy; jeden mocniejszy bieg w tygodniu
const q = PL.defaults(MON); // cykl od 23.11: budowanie do 13.12, odciążenie 14–20.12
const qb = id => BL.getBlock(q, id);
const run = (d, id, rpe, n) => BL.logBlock(q, d, 'x' + n, qb(id), { km: 6, sec: 2100, rpe }, at(100 + n));
const qp = (d, id) => BL.proposals(q, d).find(p => p.id === id);
const accept = (d, id, n) => BL.applyProposal(q, qp(d, id), d, at(100 + n));
check('quality runs: nothing before the 5 km test (easy-only rule)', !BL.proposals(q, '2026-11-25').some(p => /^bieg:q|^tempo:/.test(p.id)));
BL.logBlock(q, MON, 'p0-bieg-spokojny', qb('bieg-test5'), { km: 5, sec: 1500, rpe: 9 }, at(100));
const q1 = qp('2026-11-24', 'bieg:q1');
check('after the test: strides proposed for Wednesday instead of the easy run', q1 && q1.week.dw === 3 && /W środę bieg z przebieżkami/.test(q1.text), q1 && q1.text);
accept('2026-11-24', 'bieg:q1', 1);
check('accepted: Wednesday is strides from now on, other runs unchanged', BL.dayItems(q, '2026-11-25').some(x => x.b === 'bieg-przebiezki') && BL.dayItems(q, '2026-11-23').some(x => x.b === 'bieg-spokojny') && BL.dayItems(q, '2026-11-27').some(x => x.b === 'bieg-dlugi'));
check('one quality run a week: no second strides proposal', !qp('2026-11-26', 'bieg:q1'));
run('2026-11-25', 'bieg-przebiezki', 5, 2); run('2026-12-02', 'bieg-przebiezki', 8, 3);
check('tempo not yet: only 2 strides runs, one of them hard', !qp('2026-12-03', 'bieg:q2'));
run('2026-12-09', 'bieg-przebiezki', 6, 4); run('2026-12-10', 'bieg-przebiezki', 5, 5);
check('still not: one of the last 3 strides runs was effort 8', !qp('2026-12-11', 'bieg:q2'));
run('2026-12-11', 'bieg-przebiezki', 4, 6);
const q2 = qp('2026-12-11', 'bieg:q2');
check('3 light strides runs in a row: tempo proposed for Wednesday', q2 && q2.week.to === 'bieg-tempo' && /W środę tempo progowe/.test(q2.text), q2 && q2.text);
accept('2026-12-11', 'bieg:q2', 7);
check('accepted: Wednesday is the tempo run, strides gone', BL.pattern(q)[3].indexOf('bieg-tempo') >= 0 && BL.pattern(q)[3].indexOf('bieg-przebiezki') < 0);
check('recovery week: the tempo run shows as an easy run', BL.dayItems(q, '2026-12-16').some(x => x.b === 'bieg-spokojny') && !BL.dayItems(q, '2026-12-16').some(x => x.b === 'bieg-tempo'));
check('back to building: the tempo run is back', BL.dayItems(q, '2026-12-23').some(x => x.b === 'bieg-tempo'));
run('2026-12-23', 'bieg-tempo', 7, 8); run('2026-12-26', 'bieg-tempo', 6, 9);
const t1 = qp('2026-12-27', 'tempo:bieg-tempo:1500');
check('2 tempo runs up to effort 7: threshold part 25 min instead of 20', t1 && /25 min zamiast 20 min/.test(t1.text), t1 && t1.text);
BL.logBlock(q, '2026-12-27', 'x10', qb('bieg-spokojny'), { km: 5, pain: 5 }, at(110));
check('shoulder pain 4+ in the last week pauses run proposals too', !qp('2026-12-27', 'tempo:bieg-tempo:1500'));
BL.delLog(q, '2026-12-27', 'x10', at(111));
accept('2026-12-27', 'tempo:bieg-tempo:1500', 12);
check('accepted: tempo block 25 min threshold, 45 min in all', qb('bieg-tempo').items[1].dur === 1500 && qb('bieg-tempo').min === 45);
check('the next step needs 2 new tempo runs', !BL.proposals(q, '2026-12-28').some(p => /^tempo:/.test(p.id)));
run('2026-12-30', 'bieg-tempo', 7, 13); run('2027-01-02', 'bieg-tempo', 7, 14);
accept('2027-01-02', 'tempo:bieg-tempo:1800', 15);
run('2027-01-06', 'bieg-tempo', 5, 16); run('2027-01-09', 'bieg-tempo', 5, 17);
check('threshold part stops at 30 min', qb('bieg-tempo').items[1].dur === 1800 && !BL.proposals(q, '2027-01-09').some(p => /^tempo:/.test(p.id)));

// projekty wspinaczkowe: próby z listy dróg, przejście, punkty, odznaka, walidacja i scalanie
const pj = PL.defaults(MON);
const rysa = BL.saveProject(pj, { name: 'Rysa', grade: '7a', start: '2026-11-20', place: 'Skała' }, at(70));
const luk = BL.saveProject(pj, { name: 'Łuk', grade: '6c', start: '2026-11-21' }, at(71));
const pj0 = PL.progress(pj, '2026-11-30');
check('project: new one is active, no tries, no points', BL.projectList(pj).active.length === 2 && BL.projectList(pj).active.every(p => p.tries === 0) && pj0.total === 0);
const climb = g('wspinanie');
BL.logBlock(pj, MON, 'p0-wspinanie', climb, { rl: [{ g: '7a', s: 'pr', p: rysa }, { g: '6b', s: 'rp' }, { g: '7a', s: 'pr', p: rysa }, { g: '6c', s: 'pr', p: luk }] }, at(72));
let pl = BL.projectList(pj), ry = pl.active.find(p => p.id === rysa);
check('project: tries and sessions from the route list', ry.tries === 2 && ry.sessions === 1 && ry.last === MON && !ry.sent);
check('project: an entry keeps the project id on its routes', BL.entryOf(pj, MON, 'p0-wspinanie').rl[0].p === rysa && !BL.entryOf(pj, MON, 'p0-wspinanie').rl[1].p);
const pjBefore = PL.progress(pj, '2026-11-30');
BL.logBlock(pj, '2026-11-25', 'p0-wspinanie', climb, { rl: [{ g: '7a', s: 'pr', p: rysa }, { g: '7a', s: 'rp', p: rysa }, { g: '7a', s: 'pr', p: rysa }] }, at(73));
pl = BL.projectList(pj); ry = pl.sent.find(p => p.id === rysa);
const pjAfter = PL.progress(pj, '2026-11-30');
const sendPts = pjAfter.byEntry['2026-11-25|prj:' + rysa];
check('project: RP marks it sent on that day, tries after the send do not count', !!ry && ry.sent.d === '2026-11-25' && ry.sent.s === 'rp' && ry.sent.tries === 4 && ry.tries === 4 && ry.sessions === 2 && pl.active.length === 1);
check('project: a send earns +20 on its day, counts to the climbing level, badge', sendPts === BL.PROJECT_PTS && pjAfter.climb.pts - pjBefore.climb.pts >= BL.PROJECT_PTS && pjAfter.badges.find(b => b.id === 'projekt1').d === '2026-11-25' && pjAfter.projectSends.length === 1);
BL.deleteProject(pj, rysa, at(74));
check('project: deleting it removes it and its send points, the log stays', !BL.projectList(pj).sent.length && !PL.progress(pj, '2026-11-30').byEntry['2026-11-25|prj:' + rysa] && !!BL.entryOf(pj, '2026-11-25', 'p0-wspinanie'));
const pjc = S.sanitize(JSON.parse(JSON.stringify(pj)), MON);
check('project: sanitize keeps projects, deletion markers and route project ids', pjc.projects[luk].name === 'Łuk' && pjc.projects[rysa].del === true && pjc.blog[MON]['p0-wspinanie'].rl[3].p === luk);
const pjBad = S.sanitize({ projects: { 'ZŁY': { name: 'x', grade: '7a', start: MON }, ok2: { name: 'y', grade: '9z', start: MON }, ok3: { name: '', grade: '6a', start: MON, place: 'Księżyc' } } }, MON);
check('project: sanitize drops bad ids and grades, unknown places, names default', !pjBad.projects['ZŁY'] && !pjBad.projects.ok2 && pjBad.projects.ok3.name === 'Projekt' && !pjBad.projects.ok3.place);
const pa = S.sanitize({}, MON), pb = S.sanitize({}, MON);
const pid = BL.saveProject(pa, { name: 'Stary', grade: '6b', start: MON }, at(80)); pa.updated = at(80);
pb.projects[pid] = { id: pid, name: 'Nowy', grade: '6b+', start: MON, at: at(81) }; pb.updated = at(79);
check('project: merge keeps the later edit, whichever device is newer overall', S.merge(pa, pb).projects[pid].name === 'Nowy' && S.merge(pb, pa).projects[pid].name === 'Nowy');

// chwytotablica po rehabilitacji: dociążenie +2 kg (plecak) i znów 10 s, potem czas do 15 s; najwyżej +10 kg
const hAdd = PL.defaults(MON), hgw = () => BL.getBlock(hAdd, 'palce-20');
PL.setWeight(hAdd, '2026-11-20', 70, at(0));
const set15 = (hold, kg, n) => { const x = JSON.parse(JSON.stringify(hgw())); Object.assign(x.items[1], { ex: 'zwis-15', hold, kg }); BL.saveBlock(hAdd, x, at(n)); };
const hangs = (kg, rpe, n) => { BL.logBlock(hAdd, '2026-12-01', 'h' + n, hgw(), { rpe, pain: 0, kg, mm: 15 }, at(n)); BL.logBlock(hAdd, '2026-12-03', 'h' + n + 'b', hgw(), { rpe, pain: 0, kg, mm: 15 }, at(n + 1)); };
const addP = d => BL.proposals(hAdd, d || '2026-12-03').find(p => /^palce:palce-20:add:/.test(p.id));
set15(15, 0, 200); hangs(0, 5, 201);
check('rehab on: 15 mm at 15 s on full weight, no added weight proposed (rehab rule)', !addP() && !BL.proposals(hAdd, '2026-12-03').some(p => /^palce/.test(p.id)));
hAdd.rehabDone = '2026-12-02';
const a1 = addP();
check('after rehab: +2 kg added (backpack) and back to 10 s', a1 && a1.edit.kg === 2 && a1.edit.hold === 10 && /Dociążenie 2 kg \(plecak\) i zwisy 10 s zamiast 15 s na pełnej wadze/.test(a1.text), a1 && a1.text);
BL.applyProposal(hAdd, a1, '2026-12-03', at(210));
check('accepted: the block holds +2 kg at 10 s, the next default load is +2 kg', hgw().items[1].kg === 2 && hgw().items[1].hold === 10 && BL.hangKg(hAdd, hgw()) === 2);
hangs(2, 6, 211);
const a2 = BL.proposals(hAdd, '2026-12-03').find(p => /^palce/.test(p.id));
check('with added weight: hangs grow +2 s first', a2 && a2.edit.hold === 12 && a2.edit.kg == null, a2 && a2.text);
set15(15, 4, 220); hangs(4, 8, 221);
check('a hard session (effort 8): no step', !addP());
hangs(4, 5, 223); hangs(4, 5, 225); // te same dwa dni: dwie lekkie pary, żeby ostatnie dwa wpisy były lekkie
const a3 = addP();
check('at 15 s with +4 kg: +6 kg and 10 s', a3 && a3.edit.kg === 6 && /zamiast 15 s z 4 kg/.test(a3.text), a3 && a3.text);
set15(15, 10, 230); hangs(10, 5, 231);
check('added weight stops at +10 kg (owner to decide more)', !addP() && BL.HANG_ADD_MAX === 10);
hAdd.rehabDone = null;
check('rehab switched back on: a saved added weight becomes full weight', BL.hangKg(hAdd, hgw()) === 0);

// wrogi plik kopii z nazwami z Object.prototype: nic z tego nie wchodzi do stanu, punkty są liczbą, ekrany się rysują
require('../src/views.js'); require('../src/blocks-views.js'); const V = globalThis.VIEWS;
const PD = '2026-11-25', pat = 1795500000000;
const evilBk = S.readBackup(JSON.stringify({ app: 'treningownia', format: 1, exported: '2026-11-25T08:00:00Z', state: {
  start: '2026-11-01', updated: pat,
  blocks: { 'moj-x': { name: 'X', kind: 'simple', t: 'toString', at: pat }, constructor: { name: 'Y', kind: 'simple', t: 'bieg', at: pat },
    'moj-r': { name: 'R', kind: 'run', t: 'bieg', zone: 'valueOf', at: pat } },
  blog: { [PD]: { e1: { b: 'moj-x', t: 'hasOwnProperty', kind: 'simple', name: 'Y', done: true, at: pat, dur: 600 }, constructor: { b: 'bieg-spokojny', t: 'bieg', done: true, at: pat } } },
  days: { [PD]: { items: [{ k: 'constructor', b: 'constructor' }, { k: 'a1', b: 'bieg-spokojny' }], at: pat } },
  log: { [PD]: { constructor: { done: true, at: pat, dur: 600 } } },
  projects: { constructor: { name: 'P', grade: '7a', start: PD, at: pat } },
  props: { constructor: { s: 'ok', d: PD, at: pat }, toString: { s: 'ok', d: PD, at: pat } }
} }), PD);
const es = evilBk.state, protoKeys = ['constructor', 'toString', 'hasOwnProperty', 'valueOf'];
const ownKeys = o => Object.keys(o || {});
check('crafted backup: no Object.prototype names as ids, keys, tracks or zones', !evilBk.error && !es.blocks['moj-x'] && !ownKeys(es.blocks).some(k => protoKeys.indexOf(k) >= 0) && es.blocks['moj-r'] && !es.blocks['moj-r'].zone
  && !ownKeys(es.blog[PD]).some(k => protoKeys.indexOf(k) >= 0) && es.days[PD].items.length === 1 && !ownKeys(es.log[PD]).length && !ownKeys(es.projects).length && !ownKeys(es.props).length, JSON.stringify({ b: ownKeys(es.blocks), d: es.days[PD] }));
const em = S.merge(S.sanitize({}, PD), es), eprog = PL.progress(em, PD);
check('crafted backup: points stay a number, no built-in function comes back as a block', typeof eprog.total === 'number' && isFinite(eprog.total) && BL.getBlock(em, 'constructor') === null && BL.getProject(em, 'constructor') === null && BL.entryOf(em, PD, 'constructor') === null, String(eprog.total));
let renderErr = '';
try { V.todayHTML(em, PD, '', pat, eprog, {}); V.weekHTML(em, PD, {}, eprog); V.journalHTML(em, PD, eprog, {}); V.progressHTML(em, PD, eprog); V.projectsHTML(em, PD, {}); } catch (e) { renderErr = e.message; }
check('crafted backup: Dziś, Tydzień, Dziennik, Postęp and Projekty still render', !renderErr, renderErr);

// wczytanie kopii: ile pozycji z telefonu by zniknęło (pokazywane przed potwierdzeniem)
const mine = S.sanitize({}, PD); PL.setWeight(mine, '2026-11-24', 70, 1000);
BL.logBlock(mine, '2026-11-24', 'k1', BL.getBlock(mine, 'bieg-spokojny'), { km: 5 }, 1000); mine.updated = 1000;
const delBk = S.readBackup(JSON.stringify({ app: 'treningownia', format: 1, exported: 'x', state: { start: '2026-11-01', updated: 2000,
  weight: { '2026-11-24': { del: true, at: 9e15 } }, blog: { '2026-11-24': { k1: { del: true, at: 9e15 } } } } }), PD);
check('backup import: a file with deletion markers would remove 2 items, and says so', S.lossOf(mine, S.merge(mine, delBk.state)) === 2);
const ownBk = S.readBackup(JSON.stringify(S.backup(mine, 3000)), PD);
check('backup import: your own backup removes nothing', S.lossOf(mine, S.merge(mine, ownBk.state)) === 0);

// palce z progresją (owner, 13.12.2026): 7/3, długie zwisy, otwarty chwyt, hantle, jednorącz po rehabilitacji
const fp = PL.defaults(MON), fg = id => BL.getBlock(fp, id), fHas = id => BL.allBlocks(fp).some(b => b.id === id);
check('fingers: new blocks in the library while rehab is on, one-arm hangs hidden', ['palce-73', 'palce-dlugie', 'palce-otwarty', 'palce-hantle'].every(fHas) && !fHas('palce-jednoracz'));
check('fingers: no added weight on any built-in hang (rehab rule)', BL.BUILTIN.every(b => (b.items || []).every(i => !(BL.HANG_MM[i.ex] && i.kg > 0))));
const f73 = fg('palce-73'), f73s = PL.steps(BL.sessionOf(f73, 'k')), f73w = f73s.filter(s => s.k === 'work' && s.b.ex === 'zwis-20');
check('7/3: 3 sets of 6 hangs, 7 s on and 3 s off, 3 min between sets', f73w.length === 18 && f73w.every(s => s.dur === 7) && f73s.filter(s => s.short).length === 15 && f73s.filter(s => s.short).every(s => s.dur === 3)
  && f73s.filter(s => s.k === 'rest' && !s.short && s.b.ex === 'zwis-20').map(s => s.dur).join() === '180,180' && f73w[7].set === 2 && f73w[7].h === 2 && f73w[7].hs === 6);
check('7/3: block time from the hangs (13 min) and the dose line', BL.blockMinutes(f73) === 13 && PL.dose(f73.items[1]) === '3 × 6 × 7/3 s', BL.blockMinutes(f73) + ' ' + PL.dose(f73.items[1]));
const fdl = fg('palce-dlugie'), fot = fg('palce-otwarty'), fha = fg('palce-hantle');
check('long hangs 4 × 20 s and open hand 6 × 10 s on 20 mm', fdl.items.some(i => i.ex === 'zwis-20' && i.hold === 20 && i.sets === 4) && BL.hangOf(fot).mm === 20 && BL.hangOf(fot).x.ex === 'zwis-otwarty-20');
check('dumbbells: one hand at a time, starting weights, dose line with kg', fha.items.filter(i => i.kind === 'reps').every(i => PL.sidesOf(i) && PL.sidesOf(i).join() === 'Lewa,Prawa' && i.kg > 0) && PL.dose(fha.items[1]) === '3 × 12–15 · 8 kg' && !BL.hangOf(fha));
fp.rehabDone = MON;
const f1r = fg('palce-jednoracz'), f1s = PL.steps(BL.sessionOf(f1r, 'k')), f1w = f1s.filter(s => s.k === 'work' && s.b.ex === 'zwis-1r');
check('one-arm hangs: unlocked after rehab, left then right with a 10 s switch', fHas('palce-jednoracz') && f1w.length === 10 && f1w[0].sd === 0 && f1w[1].sd === 1 && f1s.filter(s => s.sw).length === 5 && f1s.filter(s => s.sw).every(s => s.dur === PL.SWITCH) && BL.blockMinutes(f1r) === 14, BL.blockMinutes(f1r) + ' min');
fp.rehabDone = null;
// propozycje: dwa lekkie treningi (wysiłek do 6, ból do 2) → jeden krok
const fx = (id, n, data, from) => { const s = PL.defaults(MON); s.rehabDone = from || null; for (let i = 0; i < n; i++) BL.logBlock(s, PL.addDays(MON, i * 2), 'f' + i, BL.getBlock(s, id), Object.assign({ rpe: 5, pain: 0 }, data || {}), at(i + 1)); return s; };
const fprop = (s, id) => BL.proposals(s, PL.addDays(MON, 6)).find(p => p.block === id && /^palce/.test(p.id));
let fs = fx('palce-73', 2, { kg: -10, mm: 20 }), fq = fprop(fs, 'palce-73');
check('7/3 with weight off: 2 kg less off first', fq && fq.edit.kg === -8 && fq.edit.sets == null, fq && fq.text);
fs = fx('palce-73', 2, { kg: 0, mm: 20 }); fq = fprop(fs, 'palce-73');
check('7/3 at full weight: one more set (4 instead of 3)', fq && fq.edit.sets === 4 && fq.id === 'palce:palce-73:sets:zwis-20:4' && /^4 serie zamiast 3/.test(fq.text), fq && fq.id);
BL.applyProposal(fs, fq, PL.addDays(MON, 6), at(50));
check('7/3 accepted: the block has 4 sets now, 6 hangs each', BL.getBlock(fs, 'palce-73').items[1].sets === 4 && BL.getBlock(fs, 'palce-73').items[1].rep === 6);
const f5 = PL.defaults(MON); f5.blocks = { 'palce-73': Object.assign(JSON.parse(JSON.stringify(f73)), { at: at(0) }) }; f5.blocks['palce-73'].items[1].sets = 5;
[0, 1].forEach(i => BL.logBlock(f5, PL.addDays(MON, i * 2), 'f' + i, BL.getBlock(f5, 'palce-73'), { rpe: 5, kg: 0, mm: 20 }, at(i + 1)));
fq = fprop(f5, 'palce-73');
check('7/3 at 5 sets: on to 15 mm with 3 sets', fq && fq.edit.ex === 'zwis-15' && fq.edit.sets === 3 && fq.edit.kg === null, fq && fq.text);
fs = fx('palce-dlugie', 2, { kg: 0, mm: 20 }); fq = fprop(fs, 'palce-dlugie');
check('long hangs: +5 s (25 instead of 20)', fq && fq.edit.hold === 25, fq && fq.text);
fs = fx('palce-otwarty', 2, { kg: 0, mm: 20 }); fq = fprop(fs, 'palce-otwarty');
check('open hand: +2 s first, then on to the 15 mm open hang', fq && fq.edit.hold === 12 && BL.NEXT_MM['zwis-otwarty-20'] === 'zwis-otwarty-15' && !!BL.exOf('zwis-otwarty-15'));
fs = fx('palce-jednoracz', 2, { kg: -30, mm: 20 }, MON); fq = fprop(fs, 'palce-jednoracz');
check('one-arm: only less weight off (28 instead of 30 kg)', fq && fq.edit.kg === -28 && fq.edit.hold == null && fq.edit.sets == null, fq && fq.text);
fs = fx('palce-jednoracz', 2, { kg: 0, mm: 20 }, MON);
check('one-arm at full weight: no proposal (next step only with the owner)', !fprop(fs, 'palce-jednoracz'));
PL.setWeight(fs, '2026-11-20', 70, at(0));
BL.logBlock(fs, PL.addDays(MON, 5), 'f9', BL.getBlock(fs, 'palce-20'), { rpe: 5, kg: -10, mm: 20 }, at(9));
const frec = BL.records(BL.entries(fs), fs).best.zwis20, fwk = BL.fingerWeeks(fs, PL.addDays(MON, 6), 1)[0];
check('one-arm hangs (100% here) stay out of the 20 mm record and chart, two hands (86%) count', frec && frec.text === '86% wagi' && fwk.p20 === 86, JSON.stringify({ frec, fwk }));
fs = fx('palce-73', 2, { rpe: 7, kg: 0, mm: 20 });
check('7/3: effort 7 is not easy enough for a finger step', !fprop(fs, 'palce-73'));
// hantle: cięższa po dwóch treningach z górną granicą w każdej serii (policzone), wysiłek do 7
const reps2 = (a, b) => [{ ex: 'uginanie-palcow', n: a }, { ex: 'prostowanie-nadgarstka', n: b }];
const wprop = s => BL.proposals(s, PL.addDays(MON, 6)).find(p => /^hantle/.test(p.id));
fs = fx('palce-hantle', 2, { rpe: 7, reps: reps2([15, 15, 15], [15, 15]) }); fq = wprop(fs);
check('dumbbells: top of the range in every set twice: 10,5 kg instead of 8 kg', fq && fq.edit.item === 1 && fq.edit.kg === 10.5 && fq.id === 'hantle:palce-hantle:uginanie-palcow:10.5' && /10,5 kg zamiast 8 kg/.test(fq.text), fq && fq.text);
BL.applyProposal(fs, fq, PL.addDays(MON, 6), at(60));
check('dumbbells accepted: the block holds 10,5 kg', BL.getBlock(fs, 'palce-hantle').items[1].kg === 10.5 && PL.dose(BL.getBlock(fs, 'palce-hantle').items[1]) === '3 × 12–15 · 10,5 kg');
fs = fx('palce-hantle', 2, { rpe: 6, reps: reps2([15, 14, 15], [15, 14]) });
check('dumbbells: 14 of 15 in a set means no step yet', !wprop(fs));
fs = fx('palce-hantle', 2, { rpe: 8, reps: reps2([15, 15, 15], [15, 15]) });
check('dumbbells: effort 8 means no step', !wprop(fs));
fs = fx('palce-hantle', 2, { rpe: 6 });
check('dumbbells: nothing counted, no step (the player has to count)', !wprop(fs));
const fw2 = fx('palce-hantle', 2, { rpe: 6, reps: reps2([12, 12, 12], [15, 15]) }); fq = wprop(fw2);
check('dumbbells: light weight steps by 1 kg (2 to 3 kg)', fq && fq.edit.item === 2 && fq.edit.kg === 3, fq && fq.text);
// edytor: dawka nowego ćwiczenia z bloku startowego
const fi = BL.itemFor('uginanie-palcow'), fj = BL.itemFor('zwis-1r');
check('editor: a new exercise gets the start dose (one hand, weight, 7/3 …)', fi.kind === 'reps' && fi.kg === 8 && fi.side === BL.ONE_HAND && fj.side === BL.ONE_HAND && BL.itemFor('zwis-20').kind === 'hold' && BL.itemFor('nie-ma') === null);
// walidacja: zwisy w serii i ciężar przeżywają sanitize, śmieci odpadają
const fcl = S.sanitize({ blocks: { u9: { id: 'u9', name: 'Moje 7/3', kind: 'timed', t: 'palce', gap: 60, at: 5, items: [
  { ex: 'zwis-20', kind: 'hold', sets: 3, hold: 7, rest: 180, rep: 6, repRest: 3, kg: -10 }, { ex: 'zwis-20', kind: 'hold', sets: 2, hold: 7, rest: 60, rep: 99, repRest: 5 },
  { ex: 'zwis-15', kind: 'hold', sets: 2, hold: 7, rest: 60, rep: 4, repRest: 'x' }, { ex: 'uginanie-palcow', kind: 'reps', sets: 3, reps: '12', rest: 60, kg: 8.25, side: 'Lewa, potem prawa' }] } } }, MON);
const fci = fcl.blocks.u9.items;
check('sanitize: hangs per set and weight kept, out-of-range dropped', fci[0].rep === 6 && fci[0].repRest === 3 && fci[0].kg === -10 && fci[1].rep == null && fci[2].rep === 4 && fci[2].repRest === 3 && fci[3].kg === 8.3 && fci[3].side === 'Lewa, potem prawa', JSON.stringify(fci));

// droga do podciągania jednorącz (owner, 13.12.2026): 7 poziomów na drążku w futrynie po rehabilitacji, poziom wyżej tylko jako propozycja
const PB = id => BL.BUILTIN.find(b => b.id === id), uHas = (s, id) => BL.allBlocks(s).some(b => b.id === id);
const uNew = done => { const s = PL.defaults(MON); s.rehabDone = done ? MON : null; return s; };
const ulog = (s, d, k, lv, data, n) => BL.logBlock(s, d, k, BL.getBlock(s, BL.PULL[lv - 1].id), Object.assign({ rpe: 6, pain: 0 }, data), at(n));
const uprops = (s, d) => BL.proposals(s, d || '2026-11-27').filter(p => p.pull);
const r1 = n => ({ reps: [{ ex: 'podciaganie', n }] });
const two = (s, lv, a, b, n0) => { ulog(s, '2026-11-24', 'u' + n0, lv, a, n0); ulog(s, '2026-11-26', 'u' + (n0 + 1), lv, b || a, n0 + 1); };
let us = uNew(false);
check('pull path: 7 levels, all after rehab, hidden while it is on', BL.PULL.length === 7 && BL.PULL.every((L, i) => L.lv === i + 1 && PB(L.id).afterRehab && PB(L.id).path === L.lv && !uHas(us, L.id)));
// owner, 13–14.12.2026: podciąganie i zwisy na drążku w futrynie (droga i rehabilitacja); kółka zostają do wiosłowania, pchania i core
const onBar = id => { const x = BL.exOf(id), p = (x && x.props) || []; return p.some(q => q.t === 'bar') && !p.some(q => q.t === 'rings'); };
check('pull path: every exercise is drawn on the door-frame bar, none on rings', BL.PULL.every(L => PB(L.id).items.filter(i => i.kind !== 'time').every(i => onBar(i.ex))),
  BL.PULL.map(L => PB(L.id).items.filter(i => i.kind !== 'time' && !onBar(i.ex)).map(i => i.ex).join()).join(' '));
const rRings = A.EX.filter(e => (e.props || []).some(p => p.t === 'rings')).map(e => e.id);
check('rehab: every hang and pull-up is on the bar; only the ring row stays on rings', rRings.join() === 'australijskie'
  && ['zwis-podparty', 'zwis-pasywny', 'lopatkowe-podparte', 'kolka-z-nogami', 'zwis-aktywny', 'lopatkowe-pelne', 'negatywy', 'podciaganie-guma', 'podciaganie'].every(onBar), rRings.join());
check('ring push and core work stays on rings', ['kolka-podpor', 'kolka-pompka', 'kolka-deska', 'kolka-kolana'].every(id => BL.CAT[id].props.some(p => p.t === 'rings' || p.t === 'footrings')));
check('pull path: every level exercise is a pulling one (caught by the rehab rule) and known', BL.PULL.every(L => PB(L.id).items.filter(i => i.kind !== 'time').every(i => PULL.test(i.ex) && !!BL.exOf(i.ex))));
check('pull path: levels 4–7 are one arm at a time (left, then right)', BL.PULL.slice(3).every(L => PB(L.id).items.filter(i => i.kind === 'reps').every(i => PL.sidesOf(i) && PL.sidesOf(i).join() === 'Lewa,Prawa')));
two(us, 1, r1([5, 5, 5, 5, 5]), null, 1);
check('pull path: no proposal while rehab is on, even after two full sessions', !uprops(us).length && !BL.pullPause(us));
us.rehabDone = MON;
let uq = uprops(us)[0];
check('pull path: unlocked after rehab, level 1, goal 5 × 5', BL.PULL.every(L => uHas(us, L.id)) && BL.pullLv(us) === 1 && BL.pullGoal(BL.pullMain(us, BL.PULL[0])) === '5 × 5');
check('pull path: two sessions with 5 × 5 counted, effort to 7, no pain: level 2 proposed with +25', uq && uq.id === 'pull:up:2:0' && uq.pull.lv === 2 && !uq.confirm && uq.block === 'podciag-p2' && /W dwóch ostatnich treningach 5 × 5/.test(uq.text) && /\+25 pkt/.test(uq.text), uq && uq.text);
us = uNew(true); ulog(us, '2026-11-26', 'u1', 1, r1([5, 5, 5, 5, 5]), 1);
check('pull path: one session is not enough', !uprops(us).length);
us = uNew(true); two(us, 1, r1([5, 5, 5, 5, 5]), Object.assign({ rpe: 8 }, r1([5, 5, 5, 5, 5])), 1);
check('pull path: effort 8 in one of them: no step', !uprops(us).length);
us = uNew(true); two(us, 1, r1([5, 5, 5, 5, 4]), r1([5, 5, 5, 5, 5]), 1);
check('pull path: one set short of the top: no step', !uprops(us).length);
us = uNew(true); two(us, 1, Object.assign({ pain: 3 }, r1([5, 5, 5, 5, 5])), r1([5, 5, 5, 5, 5]), 1);
check('pull path: shoulder pain 3 in one of them: no step', !uprops(us).length);
us = uNew(true); two(us, 1, {}, null, 1);
check('pull path: nothing counted in the player: no step', !uprops(us).length);
us = uNew(true); two(us, 1, r1([5, 5, 5, 5, 5]), null, 1);
check('pull path: no generic "+1 rep" proposal for path blocks', !BL.proposals(us, '2026-11-27').some(p => /^sila:podciag-p/.test(p.id)));
check('pull path: no step in a recovery week', !uprops(us, '2026-12-15').length && BL.isRecovery(us, '2026-12-15'));
// przyjęcie: poziom 2, w Moim tygodniu poziom 1 zamienia się na 2, dzień z zrobionym poziomem 1 zostaje, jak był
BL.setPattern(us, 5, ['podciag-p1'], at(3)); BL.setPattern(us, 4, ['podciag-p1', 'rozc-bieg'], at(4));
ulog(us, '2026-11-27', 'p0-podciag-p1', 1, Object.assign({ rpe: 5 }, r1([5, 5, 5, 5, 5])), 5);
const ub = PL.progress(us, '2026-11-27');
uq = uprops(us)[0];
BL.applyProposal(us, uq, '2026-11-27', at(10));
const ua = PL.progress(us, '2026-11-27');
check('pull path: accepted: level 2, date kept, decision saved', BL.pullLv(us) === 2 && us.pull.up['2'] === '2026-11-27' && us.pull.at === at(10) && us.props[uq.id].s === 'ok');
check('pull path: Mój tydzień swaps level 1 for 2, today (done) stays as it was', BL.pattern(us)[5].join() === 'podciag-p2' && BL.pattern(us)[4].join() === 'podciag-p2,rozc-bieg'
  && names(us, '2026-11-27') === 'podciag-p1' && names(us, '2026-12-03') === 'podciag-p2,rozc-bieg' && names(us, '2026-12-04') === 'podciag-p2', names(us, '2026-11-27') + ' / ' + names(us, '2026-12-03'));
check('pull path: +25 on the day (climbing level too), in the journal data', ua.total - ub.total === BL.PULL_PTS && ua.byEntry['2026-11-27|pull:2'] === 25 && ua.climb.pts - ub.climb.pts === 25 && ua.pullUps.length === 1 && ua.pullUps[0].name === 'Objętość');
check('pull path: the accepted step does not come back, the next level needs new sessions', !uprops(us).length);
// poziom niżej i znowu wyżej: punkty tylko za pierwszy raz
BL.setPull(us, 1, '2026-11-28', at(11)); BL.setPull(us, 2, '2026-11-29', at(12));
const ua2 = PL.progress(us, '2026-11-29');
check('pull path: down and up again: no second +25', ua2.total === ua.total && us.pull.up['2'] === '2026-11-27' && BL.pattern(us)[5].join() === 'podciag-p2');
// poziom 3 → 4: drugie potwierdzenie
const u3 = uNew(true); u3.pull = { lv: 3, up: { 2: '2026-11-10', 3: '2026-11-17' }, at: at(0) };
two(u3, 3, { reps: [{ ex: 'podciaganie', n: [12, 12, 12, 12] }] }, null, 1);
uq = uprops(u3)[0];
check('pull path: level 4 (one arm) needs a second confirmation, goal 4 × 12', uq && uq.pull.lv === 4 && uq.confirm === true && /4 × 12/.test(uq.text), uq && uq.text);
// poziomy 4–7: ból barku od 3 wstrzymuje, od 4 propozycja poziomu niżej (także w tygodniu odciążenia i przy alarmie)
const u4 = uNew(true); u4.pull = { lv: 4, up: { 2: '2026-11-10', 3: '2026-11-17', 4: '2026-11-20' }, at: at(0) };
const arch = n => ({ reps: [{ ex: 'podciag-lucznik', n }] });
check('pull path: level 4 goal is per arm', BL.pullGoal(BL.pullMain(u4, BL.PULL[3])) === '4 × 5 na rękę');
two(u4, 4, arch([5, 5, 5, 5]), Object.assign({ pain: 3 }, arch([5, 5, 5, 5])), 1);
check('pull path: level 4 with shoulder pain 3: paused, no step and no step down', BL.pullPause(u4) && BL.pullPause(u4).pain === 3 && !uprops(u4).length);
ulog(u4, '2026-12-15', 'u9', 4, Object.assign({ pain: 4 }, arch([3, 3, 2, 2])), 9);
uq = uprops(u4, '2026-12-15')[0];
check('pull path: shoulder pain 4: level 3 proposed even in a recovery week with the alarm on', uq && uq.id === 'pull:down:4:2026-12-15' && uq.pull.lv === 3 && !uq.confirm && BL.shoulderAlarm(u4, '2026-12-15') && BL.isRecovery(u4, '2026-12-15'), uq && uq.text);
BL.applyProposal(u4, uq, '2026-12-15', at(20));
check('pull path: down accepted: level 3, earlier dates kept, the pause is over',BL.pullLv(u4) === 3 && u4.pull.up['4'] === '2026-11-20' && !BL.pullPause(u4));
const ul2 = uNew(true); ul2.pull = { lv: 2, up: { 2: '2026-11-10' }, at: at(0) };
ulog(ul2, '2026-11-26', 'u1', 2, { pain: 2 }, 1);
check('pull path: pain 2 on levels 1–3 is fine (no pause, no step down)', !BL.pullPause(ul2) && !uprops(ul2).some(p => /^pull:down/.test(p.id)));
// odznaka: pierwsze podciągnięcie jednorącz (policzone, obie ręce)
const u7 = uNew(true); u7.pull = { lv: 7, up: {}, at: at(0) };
ulog(u7, '2026-11-24', 'u1', 7, { reps: [{ ex: 'podciag-1r', n: [0, 0, 0, 0, 0] }] }, 1);
check('one-arm badge: not for zero counted reps', !PL.progress(u7, '2026-11-27').badges.find(b => b.id === 'jednoracz').d && BL.firstOneArm(u7) === null);
ulog(u7, '2026-11-26', 'u2', 7, { reps: [{ ex: 'podciag-1r', n: [1, 0, 0, 0, 0] }] }, 2);
check('one-arm badge: the first counted one-arm pull-up', PL.progress(u7, '2026-11-27').badges.find(b => b.id === 'jednoracz').d === '2026-11-26' && !uprops(u7).length);
// walidacja: stan drogi
const ucl = S.sanitize({ pull: { lv: 9, up: { 1: '2026-11-01', 2: '2026-11-02', 8: '2026-11-03', constructor: '2026-11-04', 3: 'wczoraj' }, at: 5 } }, MON);
check('sanitize: pull level out of range → 1, only levels 2–7 with real dates', ucl.pull.lv === 1 && JSON.stringify(ucl.pull.up) === '{"2":"2026-11-02"}' && ucl.pull.at === 5, JSON.stringify(ucl.pull));
check('sanitize: a good pull state stays', JSON.stringify(S.sanitize({ pull: { lv: 4, up: { 2: '2026-11-02', 4: '2026-11-20' }, at: 7 } }, MON).pull) === '{"lv":4,"up":{"2":"2026-11-02","4":"2026-11-20"},"at":7}');
finish([]);
