// Rehabilitacja łydki bez przeglądarki: dni i sesje, poziomy i propozycje, marsze zamiast biegów, wyzwania, sprawdzian,
// powrót do biegania, walidacja i scalanie. Start w czwartek 3.12.2026.
const { check, finish } = require('./check');
const A = require('../src/core.js'), PL = require('../src/plan.js'), C = require('../src/calf.js'), BL = require('../src/blocks.js'), S = require('../src/store.js');
require('../src/views.js'); require('../src/blocks-views.js'); const V = require('../src/calf-views.js');
const MON = '2026-11-30', THU = '2026-12-03', T0 = new Date(2026, 11, 3, 8).getTime();
const at = d => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), 18).getTime();
const names = (st, d) => BL.dayItems(st, d).map(x => x.b).join(',');
const fresh = () => { const st = PL.defaults('2026-11-01'); C.actStart(st, 'l', THU, T0); return st; };
const train = (st, d, pain, x) => { (st.log[d] = st.log[d] || {}).lydka = Object.assign({ done: true, at: at(d), dur: 900, pain, label: 'Łydka' }, x); };
const prop = (st, d) => BL.proposals(st, d).filter(p => /^lydka:/.test(p.id))[0];

// wyłączona: nic się nie zmienia
const off = PL.defaults('2026-11-01');
check('off by default: no session, runs stay runs', !C.phase(off) && !C.session(off, THU) && names(off, '2026-12-04') === 'bieg-dlugi,rozc-bieg' && !BL.proposals(off, THU).length);

// dni i sesja
const st = fresh();
check('sessions on Tuesday, Thursday and Saturday only', [0, 1, 2, 3, 4, 5, 6, 7].filter(i => C.session(st, PL.addDays(THU, i))).map(i => PL.dow(PL.addDays(THU, i))).join() === '4,6,2,4');
check('the calf session comes last, after the shoulder session', PL.dayPlan(THU, st).sessions.map(s => s.id).join() === 'rano,wieczor,lydka' && PL.dayPlan('2026-12-04', st).sessions.map(s => s.id).join() === 'rano,wieczor');
const ids = new Set(A.EX.filter(e => e.ph === 'lydka').map(e => e.id));
check('12 calf exercises, all animated', ids.size === 12 && [...ids].every(id => { const e = A.EX.find(x => x.id === id); A.render(e, A.stillTime(e), 't'); return A.view(e).every(isFinite) && e.cues.length === 3; }));
const mins = C.STEPS.map((s, i) => Math.round(PL.seconds({ gap: 30, blocks: C.blocks(i, 'r') }) / 60));
check('every step: known exercises, 13 to 18 minutes', C.STEPS.every((s, i) => C.blocks(i, 'r').every(b => ids.has(b.ex))) && mins.every(m => m >= 13 && m <= 18), mins.join(', '));
check('every calf exercise is used by some level', [...ids].every(id => C.STEPS.some((s, i) => C.blocks(i, 'r').some(b => b.ex === id))));
check('levels 1 to 4 do straight and bent knees, every level does seated raises', C.STEPS.every((s, i) => { const x = C.blocks(i, 'r').map(b => b.ex); return x.indexOf('lydka-siedzac') >= 0 && (s.lv > 4 || x.some(e => /ugiete/.test(e))); }));
check('one-leg sets start with the sore leg', C.blocks(2, 'r')[0].side === 'Prawa noga, potem lewa' && C.blocks(2, 'l')[0].side === 'Lewa noga, potem prawa' && !C.blocks(0, 'r')[0].side);
check('done a day late: the next day is a rest day', (() => { const x = fresh(); train(x, '2026-12-04', 1); return !!C.session(x, '2026-12-04') && !C.session(x, '2026-12-05'); })());
check('the button on the calf page works on any day', !!C.session(st, '2026-12-04', true) && !C.session(off, THU, true));

// dziennik wspólny z barkiem, ale bez wpływu na jego plan
const lg = fresh();
train(lg, THU, 2);
check('a calf session is not a shoulder training day', !PL.hasLog(lg, THU) && PL.phaseDay(lg, '2026-12-05') === 0 && PL.lastTraining(lg, '2026-12-05') === null);
const pg = PL.progress(lg, THU);
check('points: 6 for the session, 2 for the pain rating, the day counts to the streak', pg.total === 8 && pg.byEntry[THU + '|lydka'] === 8 && pg.streak === 1 && pg.sessions === 1, String(pg.total));
C.setMorning(lg, '2026-12-04', 'ok', T0 + 9);
check('morning answer +2, not asked twice', PL.progress(lg, '2026-12-04').total === 10 && !C.askMorning(lg, '2026-12-04'));
check('morning question only the day after a calf session', (() => { const x = fresh(); train(x, THU, 2); return C.askMorning(x, '2026-12-04') && !C.askMorning(x, THU) && !C.askMorning(x, '2026-12-05'); })());

// poziomy: trzy dobre treningi i spokojny poranek
const up = fresh();
[THU, '2026-12-05', '2026-12-08'].forEach(d => { train(up, d, 3); });
['2026-12-04', '2026-12-06'].forEach(d => C.setMorning(up, d, 'ok', T0 + 9));
check('third good session: no proposal before the next morning', C.status(up, '2026-12-08').good === 3 && !prop(up, '2026-12-08') && !prop(up, '2026-12-09'));
C.setMorning(up, '2026-12-09', 'ok', T0 + 9);
const p1 = prop(up, '2026-12-09');
check('then level 2 is proposed, nothing changes by itself', p1 && p1.title === 'Łydka: poziom 2' && /Obie nogi, stopień, 3 × 15/.test(p1.text) && C.stepOf(up) === 0, p1 && p1.text);
const no = JSON.parse(JSON.stringify(up));
BL.decide(no, p1, 'no', '2026-12-09', at('2026-12-09'));
check('declined: hidden for 7 days, then back', !prop(no, '2026-12-15') && !!prop(no, '2026-12-16'));
BL.applyProposal(up, p1, '2026-12-09', at('2026-12-09'));
check('accepted: level 2, counting starts again', C.status(up, '2026-12-09').lv === 2 && C.status(up, '2026-12-09').good === 0 && !prop(up, '2026-12-09') && up.props[p1.id].s === 'ok');
check('a missed morning answer does not block the next level', (() => { const x = fresh(); [THU, '2026-12-05', '2026-12-08'].forEach(d => train(x, d, 1)); return !prop(x, '2026-12-09') && !!prop(x, '2026-12-10'); })());
check('pain 4 to 5: same level, the count starts again', (() => { const x = fresh(); train(x, THU, 2); train(x, '2026-12-05', 5); train(x, '2026-12-08', 2); const s = C.status(x, '2026-12-10'); return s.good === 1 && !s.bad && !prop(x, '2026-12-10'); })());
check('an unrated or interrupted session neither counts nor breaks the row', (() => { const x = fresh(); train(x, THU, 2); train(x, '2026-12-05', null); train(x, '2026-12-08', 1, { partial: true }); train(x, '2026-12-10', 2); return C.status(x, '2026-12-12').good === 2; })());
// krok wstecz
C.actStep(up, 2, at('2026-12-09'));
train(up, '2026-12-10', 7);
const dn = prop(up, '2026-12-10');
check('sharp pain: one level down is proposed at once', dn && dn.title === 'Łydka: poziom 2' && dn.calf.step === 1, dn && dn.text);
up.log['2026-12-10'].lydka.pain = 2; C.setMorning(up, '2026-12-11', 'bad', T0 + 9);
check('a tighter calf the next morning: one level down too', (prop(up, '2026-12-11') || {}).calf.step === 1);
BL.applyProposal(up, prop(up, '2026-12-11'), '2026-12-11', at('2026-12-11'));
check('accepted: back on level 2, and it can be proposed again later', C.status(up, '2026-12-11').lv === 2 && !prop(up, '2026-12-11'));
['2026-12-12', '2026-12-15', '2026-12-17'].forEach(d => train(up, d, 1));
check('up again after going back (the old decision does not block it)', (prop(up, '2026-12-19') || {}).calf.step === 2);
check('level 1 has nothing below: advice instead of a proposal', (() => { const x = fresh(); train(x, THU, 8); return C.status(x, THU).bad && !prop(x, THU) && /2–3 dni przerwy/.test(V.calfTodayHTML(x, '2026-12-04')); })());
check('level 4 grows by repetitions up to 20 in one set, then weight', (() => {
  const x = fresh(); C.actLevel(x, 4, T0 + 1); const seen = [];
  for (let d = THU, n = 0; n < 40 && C.status(x, d).lv === 4; n++, d = PL.addDays(d, 2)) { const p = prop(x, d); if (p) { BL.applyProposal(x, p, d, at(d)); seen.push(p.text.split('.')[0]); } train(x, d, 1, { at: at(d) + 1 }); }
  return seen.length === 6 && /3 × 10/.test(seen[0]) && /2 × 20/.test(seen[4]) && /plecakiem/.test(seen[5]);
})());
check('calf proposals also come in a recovery week', (() => { const x = fresh(); ['2026-12-10', '2026-12-12', '2026-12-15'].forEach(d => train(x, d, 1)); return BL.isRecovery(x, '2026-12-17') && BL.proposals(x, '2026-12-17').length === 1; })());

// tydzień: marsze zamiast biegów, bez rozciągania łydek, bez HIIT
check('runs become marches of the same length from the start day, earlier days keep their runs', names(st, '2026-12-04') === 'marsz-dlugi,rozc-bieg' && names(st, '2026-12-07') === 'marsz,rozc-bieg' && names(st, MON) === 'bieg-spokojny,rozc-bieg'
  && BL.blockMinutes(BL.getBlock(st, 'marsz')) === 40 && BL.blockMinutes(BL.getBlock(st, 'marsz-dlugi')) === BL.blockMinutes(BL.getBlock(st, 'bieg-dlugi')));
check('climbing, fingers and strength stay', names(st, '2026-12-08') === 'palce-20,wspinanie' && names(st, '2026-12-12') === 'sila-pompki,sila-kolka,rozc-pelne');
const str = BL.dayView(st, '2026-12-07').find(x => x.b === 'rozc-bieg').block;
check('stretching runs without the calf stretch, the library keeps the full block', str.items.length === 3 && !str.items.some(i => i.ex === 'r-lydki') && BL.getBlock(st, 'rozc-bieg').items.length === 4);
check('HIIT: gone from the library and from my week', (() => { const x = fresh(); BL.setPattern(x, 6, ['sila-core', 'hiit-tabata'], T0); return !BL.allBlocks(x).some(b => b.hiit) && names(x, '2026-12-12') === 'sila-core'; })());
check('HIIT planned by hand: a warning', (() => { const x = fresh(); BL.addItem(x, '2026-12-12', 'hiit-tabata', T0 + 5); return BL.hiitNotes(x, '2026-12-07').some(n => n.d === '2026-12-12' && /skoki/.test(n.text)); })());
check('a day changed before the injury: its run is a march too; changed later: stays as set', (() => {
  const x = PL.defaults('2026-11-01'); BL.addItem(x, '2026-12-09', 'sila-core', T0 - 1000); C.actStart(x, 'l', THU, T0);
  BL.addItem(x, '2026-12-11', 'bieg-spokojny', T0 + 1000);
  return names(x, '2026-12-09') === 'marsz,rozc-bieg,sila-core' && names(x, '2026-12-11') === 'marsz-dlugi,rozc-bieg,bieg-spokojny';
})());
check('a run logged earlier on the start day stays in its place', (() => {
  const x = PL.defaults('2026-11-01'), fri = '2026-12-04'; BL.logBlock(x, fri, 'p0-bieg-dlugi', BL.getBlock(x, 'bieg-dlugi'), { km: 9 }, at(fri)); C.actStart(x, 'l', fri, at(fri) + 1);
  const v = BL.dayView(x, fri); return v.length === 2 && v[0].b === 'bieg-dlugi' && !!v[0].entry;
})());

// marsz: 10 punktów, pełny tydzień tak, kilometry i rekordy biegu nie
const mr = fresh(), mb = BL.getBlock(mr, 'marsz');
BL.logBlock(mr, '2026-12-07', 'p0-marsz', mb, { km: 20, sec: 14400, cp: 2 }, at('2026-12-07'));
const mp = PL.progress(mr, '2026-12-07'), mw = BL.weekStats(mr, '2026-12-07');
check('march: 10 points + 2 for the calf rating', mp.byEntry['2026-12-07|b:p0-marsz'] === 12);
check('march: no km, no run records, no running level, no predicted half marathon', mw.km === 0 && mp.km === 0 && mp.runs === 0 && mp.run.pts === 0 && !BL.records(BL.entries(mr), mr).best.km && !BL.runForm(mr, '2026-12-07'));
check('march: counts as a run in the week count while the calf is in rehab', mw.runs === 1 && mw.calf && BL.challenges(mr, '2026-12-07')[0].value === 1 && /biegi albo marsze/.test(BL.challenges(mr, '2026-12-07')[0].desc));
check('calf pain on a march is not shoulder pain', (() => { const x = fresh(); BL.logBlock(x, '2026-12-07', 'p0-marsz', mb, { cp: 6 }, at('2026-12-07')); return !BL.shoulderAlarm(x, '2026-12-08'); })());
check('march without an injury: does not count as a run', (() => { const x = PL.defaults('2026-11-01'); BL.logBlock(x, '2026-12-07', 'a1', mb, { km: 5 }, at('2026-12-07')); return BL.weekStats(x, '2026-12-07').runs === 0; })());

// wyzwania: bez celów biegowych
const chW = BL.challenges(fresh(), '2026-12-07').map(c => c.id);
check('challenges in a calf week: calf sessions instead of km, no long run', chW[1] === 'lydka' && chW.indexOf('km') < 0 && chW.indexOf('dlugi') < 0 && new Set(chW).size === 4, chW.join());
check('earlier weeks keep their challenges', BL.challenges(fresh(), '2026-11-23').map(c => c.id).join() === BL.challenges(off, '2026-11-23').map(c => c.id).join());
check('km already done this week before the injury: the challenge stays done', (() => { const x = PL.defaults('2026-11-01'); BL.logBlock(x, MON, 'p0-bieg-spokojny', BL.getBlock(x, 'bieg-spokojny'), { km: 12 }, at(MON)); C.actStart(x, 'l', THU, T0); const c = BL.challenges(x, MON)[1]; return c.id === 'km' && c.done; })());
check('first week: only the calf days that are left count', (() => { const x = fresh(); train(x, THU, 1); train(x, '2026-12-05', 1); const c = BL.challenges(x, MON).find(y => y.id === 'lydka'); return c.target === 2 && c.done && c.doneDay === '2026-12-05'; })());

// biegowe propozycje i test 5 km czekają
const rn = PL.defaults('2026-11-01');
for (let i = 0; i < 6; i++) BL.logBlock(rn, PL.addDays('2026-11-24', i), 'r' + i, BL.getBlock(rn, 'bieg-spokojny'), { km: 6, sec: 2300, rpe: 3 }, at('2026-11-24') + i);
check('6 runs: without the injury the app proposes the 5 km test and longer runs', ['test:', 'bieg:'].every(k => BL.proposals(rn, THU).some(p => p.id.indexOf(k) === 0)));
C.actStart(rn, 'l', THU, T0);
check('in calf rehab neither is proposed', !BL.proposals(rn, THU).length);

// sprawdzian i powrót do biegania
const rb = fresh(); C.actLevel(rb, 7, T0 + 1);
rb.calf.checks = [true, true, true, true, false, true];
C.actRun(rb, '2026-12-14', at('2026-12-14'));
check('one required check missing: running stays closed', C.phase(rb) === 'rehab' && !C.ready(rb));
rb.calf.checks = [true, true, true, true, true, false];
C.actRun(rb, '2026-12-14', at('2026-12-14'));
check('five checks open walk-jogs: instead of runs, from that day', C.phase(rb) === 'run' && names(rb, '2026-12-16') === 'marszobieg,rozc-bieg' && names(rb, '2026-12-18') === 'marszobieg,rozc-bieg' && names(rb, '2026-12-11') === 'marsz-dlugi,rozc-bieg');
check('HIIT and calf stretches are back, calf sessions go on', BL.allBlocks(rb).some(b => b.hiit) && BL.dayView(rb, '2026-12-16')[1].block.items.length === 4 && !!C.session(rb, '2026-12-15'));
const jog = (d, cp) => BL.logBlock(rb, d, 'p0-marszobieg', BL.getBlock(rb, 'marszobieg'), { km: 4, sec: 1900, cp }, at(d));
['2026-12-16', '2026-12-18', '2026-12-21'].forEach(d => jog(d, 1));
const j1 = BL.proposals(rb, '2026-12-23').find(p => /marszobieg/i.test(p.title));
check('3 walk-jogs without pain: more jogging proposed', j1 && /8 × 2 min truchtu i 1 min marszu/.test(j1.text), j1 && j1.text);
BL.applyProposal(rb, j1, '2026-12-23', at('2026-12-23'));
check('accepted: the block changes', C.jogStep(rb) === 1 && BL.getBlock(rb, 'marszobieg').items[1].hold === 120);
jog('2026-12-25', 5);
check('pain 5 on a walk-jog: one step back', /krok wstecz/.test((BL.proposals(rb, '2026-12-25').find(p => /bieg-nizej/.test(p.id)) || {}).title));
C.apply(rb, { jog: 2 }, '2026-12-26', at('2026-12-26'));
['2026-12-28', '2026-12-30', '2027-01-01'].forEach(d => jog(d, 0));
const je = BL.proposals(rb, '2027-01-03').find(p => /lydka:biegi/.test(p.id));
check('after the last step: normal runs proposed', !!je, je && je.text);
BL.applyProposal(rb, je, '2027-01-03', at('2027-01-03'));
check('accepted: runs are back, past days keep what was done', !C.phase(rb) && names(rb, '2027-01-04') === 'bieg-spokojny,rozc-bieg' && names(rb, '2026-12-16') === 'marszobieg,rozc-bieg' && !C.session(rb, '2027-01-05'));

// zapis: walidacja, scalanie, czyszczenie historii barku
const full = fresh(); train(full, THU, 2); C.setMorning(full, '2026-12-04', 'ok', T0 + 5); BL.saveProject(full, { name: 'Rysa', grade: '7a', start: MON }, T0);
const cl = S.sanitize(JSON.parse(JSON.stringify(full)), MON);
check('sanitize keeps the calf settings, mornings, sessions and pain', S.canon(cl.calf) === S.canon(full.calf) && cl.log[THU].lydka.pain === 2 && S.sanitize(JSON.parse(JSON.stringify(mr)), MON).blog['2026-12-07']['p0-marsz'].cp === 2);
const junk = S.sanitize({ calf: { side: 'x', start: 'wczoraj', step: 999, checks: 'tak', am: { zly: 'ok', [THU]: 'hm', __proto__: { a: 1 } }, at: 5 } }, MON).calf;
check('sanitize drops bad calf values', junk.side === null && junk.start === null && junk.step === 0 && !junk.checks.length && !Object.keys(junk.am).length);
check('an old state without the calf key gets the defaults', S.canon(S.sanitize({ start: MON }, MON).calf) === S.canon(PL.defaults(MON).calf));
const a = S.sanitize(JSON.parse(JSON.stringify(full)), MON), b = S.sanitize(JSON.parse(JSON.stringify(full)), MON);
a.updated = 10; b.updated = 20;
C.actStep(a, 2, T0 + 500); C.setMorning(b, '2026-12-06', 'bad', T0 + 100);
const m = S.merge(a, b);
check('merge: the later settings win, mornings from both sides', m.calf.step === 2 && m.calf.am['2026-12-06'] === 'bad' && m.calf.am['2026-12-04'] === 'ok' && S.canon(m) === S.canon(S.merge(b, a)));
const w = S.sanitize(JSON.parse(JSON.stringify(full)), MON);
w.log[THU].rano = { done: true, at: T0, dur: 900, pain: 1, label: 'Rano' };
PL.actRestart(w, THU, true, T0 + 900);
check('shoulder history wipe: calf rehab, its sessions and climbing projects stay', !w.log[THU].rano && w.log[THU].lydka.pain === 2 && w.calf.start === THU && Object.keys(w.projects).length === 1);
const late = S.sanitize(JSON.parse(JSON.stringify(full)), MON); train(late, '2026-12-05', 1); late.updated = T0 + 5000;
check('wipe on one device: calf sessions from the other one come over', S.merge(w, late).log['2026-12-05'].lydka.pain === 1 && S.merge(w, late).epoch === w.epoch);

// ekrany rysują się w każdym etapie
let err = '';
[off, st, up, rb, full, (() => { const x = fresh(); C.actLevel(x, 7, T0); return x; })()].forEach(x => ['2026-12-03', '2026-12-04', '2026-12-12', '2027-01-04'].forEach(d => {
  try { const p = PL.progress(x, d); V.todayHTML(x, d, '', at(d), p, {}); V.weekHTML(x, d, {}, p); V.journalHTML(x, d, p, {}); V.progressHTML(x, d, p); V.moreHTML(x, d, {}); V.calfHTML(x, d, {}); V.calfHTML(x, d, { calfAsk: true, calfLv: 3 }); V.libraryHTML(x, {}); }
  catch (e) { err = d + ' ' + e.stack.split('\n').slice(0, 3).join(' '); }
}));
check('every screen renders in every phase', !err, err);

// zmiany dnia: łydka przeniesiona, dodana, pominięta, usunięta (bark tego dnia zostaje według planu)
const cids = (x, d) => PL.dayPlan(d, x).sessions.map(s => s.id).join();
const sm = fresh(), W7 = '2026-12-07';
PL.rMove(sm, '2026-12-05', 'lydka', '2026-12-06', T0 + 1);
check('calf moved from Saturday to Sunday', cids(sm, '2026-12-05') === 'rano,wieczor' && cids(sm, '2026-12-06') === 'rano,wieczor,lydka');
check('a calf change leaves the shoulder sessions to the plan', !sm.rdays['2026-12-05'].b && !sm.rdays['2026-12-06'].b);
PL.rMove(sm, '2026-12-08', 'lydka', '2026-12-09', T0 + 2);
check('calf moved from Tuesday to Wednesday: Thursday after it is free', cids(sm, '2026-12-08') === 'rano,wieczor' && cids(sm, '2026-12-09') === 'rano,wieczor,lydka' && cids(sm, '2026-12-10') === 'rano,wieczor');
check('no warning: the day after a moved calf session stays free', !PL.rehabNotes(sm, W7, 7, W7).some(n => n.kind === 'lydka'));
PL.rAdd(sm, '2026-12-10', 'lydka', T0 + 3);
const cn = PL.rehabNotes(sm, W7, 7, W7);
check('warning: calf two days in a row (Wed and Thu)', cn.length === 1 && cn[0].kind === 'lydka' && cn[0].d === '2026-12-10' && /\(Śr i Cz\)/.test(cn[0].text), JSON.stringify(cn));
PL.rSkip(sm, '2026-12-12', 'lydka', true, T0 + 4);
check('a skipped calf session still counts in the week (challenge target)', !cids(sm, '2026-12-12').includes('lydka') && C.weekDays(sm, W7) === 3, String(C.weekDays(sm, W7)));
PL.rRemove(sm, '2026-12-12', 'lydka', T0 + 5);
check('a removed one does not', C.weekDays(sm, W7) === 2 && BL.challenges(sm, W7).find(c => c.id === 'lydka').target === 2);
const pre = PL.defaults('2026-11-01');
PL.rRemove(pre, '2026-12-08', 'lydka', T0 - 1000); C.actStart(pre, 'l', THU, T0);
check('a calf change made before the calf rehab started does not count', cids(pre, '2026-12-08') === 'rano,wieczor,lydka');
check('add list: the calf only while its rehab is on', PL.rehabAddable(off, '2026-12-08').indexOf('lydka') < 0 && PL.rehabAddable(sm, '2026-12-08').indexOf('lydka') >= 0);
finish([]);
