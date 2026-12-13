// Logika planu (bez przeglądarki): kalendarz faz, długości sesji, poranek żółty/czerwony, HTML zakładki Dziś.
const { check, finish } = require('./check');
require('../src/core.js'); const PL = require('../src/plan.js'); const V = require('../src/views.js');
const ids = (d, s) => PL.dayPlan(d, s).sessions.map(x => x.id).join(',');
const mins = (d, s) => PL.dayPlan(d, s).sessions.map(x => Math.round(PL.seconds(x) / 60));
const st = PL.defaults();
function show(d, s){ const dp = PL.dayPlan(d, s); return d + ' ' + (dp.practice?'[próba] ':'') + 'F'+dp.phase+' d'+(dp.day+1)+' :: ' + dp.sessions.map(x => x.label+': '+x.title+' ('+Math.round(PL.seconds(x)/60)+' min, '+PL.steps(x).length+' kroków)').join(' | ') + (dp.notes.length? ' + '+dp.notes.map(n=>n.tag).join(','):'') + (dp.advice? ' ['+dp.advice.level+']':''); }
console.log(show('2026-10-31', st));
for (let i=0;i<8;i++) console.log(show(PL.addDays('2026-11-01', i), st));
const s2 = Object.assign(PL.defaults(), {phase:2, phaseStart:'2026-11-08'});
for (let i=0;i<7;i++) console.log(show(PL.addDays('2026-11-08', i), s2));
const s3 = Object.assign(PL.defaults(), {phase:3, phaseStart:'2026-11-29'});
console.log(show('2026-11-30', s3));
const s4 = Object.assign(PL.defaults(), {phase:4, phaseStart:'2026-12-20', rung:3});
console.log(show('2026-12-21', s4)); console.log(show('2026-12-22', s4));
const s5 = Object.assign(PL.defaults(), {phase:5, phaseStart:'2027-01-10'});
console.log(show('2027-01-11', s5));
// tygodniowy układ i długości sesji (liczby muszą zgadzać się z dokumentem planu)
check('before start: practice mode, two sessions', PL.dayPlan('2026-10-31', st).practice && ids('2026-10-31', st) === 'rano,wieczor');
check('F1: morning and after-work session every day', [0, 1, 2, 3, 4, 5, 6, 7].every(i => ids(PL.addDays('2026-11-01', i), st) === 'rano,wieczor'));
check('F1: about 16 and 19 min', mins('2026-11-01', st).join() === '16,19', mins('2026-11-01', st).join(' + ') + ' min');
check('F2: strength Mon/Wed/Fri, light day otherwise', [0, 1, 2, 3, 4, 5, 6].every(i => { const d = PL.addDays('2026-11-08', i); return ids(d, s2) === ([1, 3, 5].includes(PL.dow(d)) ? 'sila' : 'lekki'); }));
check('F2 about 48 min, light day 10 min', mins('2026-11-09', s2)[0] === 48 && mins('2026-11-08', s2)[0] === 10);
check('F3 about 56 min', mins('2026-11-30', s3)[0] === 56);
check('F4: ladder Mon/Thu (about 36 min), light day otherwise', ids('2026-12-21', s4) === 'drabinka' && ids('2026-12-24', s4) === 'drabinka' && ids('2026-12-22', s4) === 'lekki' && mins('2026-12-21', s4)[0] === 36);
check('F5: maintenance Mon/Thu (about 19 min)', ids('2027-01-11', s5) === 'sila' && ids('2027-01-14', s5) === 'sila' && ids('2027-01-12', s5) === 'lekki' && mins('2027-01-11', s5)[0] === 19);
// yellow / red mornings
const sy = PL.defaults(); sy.morning['2026-11-04'] = 'yellow'; console.log('yellow F1', show('2026-11-04', sy), PL.dayPlan('2026-11-04', sy).sessions[0].blocks[1].hold+'s', PL.dayPlan('2026-11-04', sy).sessions[0].blocks[1].note);
const sr = PL.defaults(); sr.morning['2026-11-07'] = 'red'; console.log('red F1', show('2026-11-07', sr));
check('yellow morning in F1: 10 s holds at about 30%', PL.dayPlan('2026-11-04', sy).sessions[0].blocks[1].hold === 10 && /30%/.test(PL.dayPlan('2026-11-04', sy).sessions[0].blocks[1].note || ''));
check('red morning: only the light session', ids('2026-11-07', sr) === 'lekki');
const s2y = Object.assign(PL.defaults(), {phase:2, phaseStart:'2026-11-08'}); s2y.morning['2026-11-09']='yellow'; console.log('yellow F2', show('2026-11-09', s2y), PL.dayPlan('2026-11-09', s2y).sessions[0].blocks[6].sets+' sets');
check('yellow morning in F2: one set fewer', PL.dayPlan('2026-11-09', s2y).sessions[0].blocks[6].sets === PL.dayPlan('2026-11-09', s2).sessions[0].blocks[6].sets - 1);
// waga pod stopami: masa ciała minus kg na rękach z planu, w dawkach i w progach faz 1 i 2
const hang = (phase, off, weight, d) => {
  const s = Object.assign(PL.defaults('2026-11-01'), { phase, phaseStart: '2026-11-01', dayOffset: off, weight: weight || {} });
  return [0, 1, 2].map(i => PL.dayPlan(PL.addDays(d || '2026-11-02', i), s)).flatMap(p => p.sessions).flatMap(x => x.blocks).filter(b => /^(zwis-podparty|lopatkowe-podparte|kolka-z-nogami)$/.test(b.ex)).map(b => b.note)[0];
};
const w70 = { '2026-11-01': { kg: 70, at: 1 } }, w80 = { '2026-11-01': { kg: 79.6, at: 1 } };
check('scale reading in F1: body weight minus the kg on the arms', /^Waga pod stopami 50–55 kg ·/.test(hang(1, 0, w70)) && /^Waga pod stopami ok\. 38 kg ·/.test(hang(1, 6, w70)), hang(1, 0, w70) + ' | ' + hang(1, 6, w70));
check('scale reading in F2 and F3', hang(2, 0, w70) === 'Waga pod stopami 38 → 25 kg' && hang(3, 0, w70) === 'Waga pod stopami 40 → 20 kg');
check('heavier: the same kg on the arms, so a higher reading', hang(2, 0, w80) === 'Waga pod stopami 48 → 35 kg', hang(2, 0, w80));
check('no weight logged: how much less than the body weight', hang(2, 0) === 'Waga pod stopami: 32 → 45 kg mniej, niż ważysz', hang(2, 0));
check('a weight from more than 30 days ago is not used', /mniej, niż ważysz/.test(hang(2, 0, w70, '2026-12-02')) && hang(2, 0, w70, '2026-11-25') === 'Waga pod stopami 38 → 25 kg');
check('a deleted weight is not used', /mniej, niż ważysz/.test(hang(2, 0, { '2026-11-01': { del: true, at: 2 } })));
check('single exercise from the Atlas: the same reading', PL.singleSession('kolka-z-nogami', 70).blocks[0].note === 'Waga pod stopami 40 → 20 kg');
check('gates 1 and 2: the same reading as the last dose of the phase', /\(waga pod stopami ok\. 38 kg\)/.test(PL.gatesOf(1, 70)[1]) && /\(waga pod stopami ok\. 25 kg\)/.test(PL.gatesOf(2, 70)[1]), PL.gatesOf(2, 70)[1]);
check('gate 3 does not move with the weight: almost a full hang', [null, 60, 70, 80].every(kg => /\(waga poniżej 10 kg\)/.test(PL.gatesOf(3, kg)[0])));
check('gates without a weight: how much less than the body weight', /\(waga pod stopami: ok\. 32 kg mniej, niż ważysz\)/.test(PL.gatesOf(1, null)[1]) && PL.gatesOf(4, null).length === 1 && PL.gatesOf(5, 70).length === 0);
// steps sanity for day-1 morning
const am = PL.dayPlan('2026-11-01', st).sessions[0];
const stp = PL.steps(am);
console.log(stp.slice(0,6).map(x => x.k+':'+(x.b?x.b.ex:'')+':'+(x.set||'')+':'+(x.dur==null?'reps':x.dur)).join('  '));
// HTML renders
const h = V.todayHTML(st, '2026-10-31', 'test', Date.now(), PL.progress(st, '2026-10-31'));
check('Today panel before start offers a try-out', /Wypróbuj/.test(h), h.length + ' chars');
const st2 = PL.defaults(); const at = new Date(2026,10,1,7,30).getTime(); st2.log['2026-11-01'] = {rano:{done:true,pain:2,at,label:'Rano'}};
const h2 = V.todayHTML(st2, '2026-11-02', 'x', at, PL.progress(st2, '2026-11-02'));
check('morning check is asked after a training day', /Jak bark dziś rano/.test(h2));
const h2b = V.todayHTML(st2, '2026-11-01', 'x', at + 3600e3, PL.progress(st2, '2026-11-01'));
check('after-work session waits about 6 h after the morning one', (h2b.match(/Najlepiej po [0-9:]+/) || [''])[0] === 'Najlepiej po 13:30');
check('done session shows its pain score', /Zrobione · ból 2\/10/.test(h2b));
const st3 = PL.defaults('2026-11-01'); st3.dayOffset = 7; const h3 = V.todayHTML(st3, '2026-11-09', 'x', 0, PL.progress(st3, '2026-11-09'));
check('phase gate alert when the phase length is reached', /Za Tobą typowa liczba dni/.test(h3));

// zmiany dnia w rehabilitacji: pomiń, usuń, dodaj, przenieś (docs/rehab.md → Changes per day)
const sc = Object.assign(PL.defaults('2026-11-01'), { phase: 2, phaseStart: '2026-11-08' });
const MON2 = '2026-11-09', TUE2 = '2026-11-10', WED2 = '2026-11-11';
const allIds = (d, s) => PL.dayPlan(d, s).all.map(x => x.id + (x.skip ? '-' : '')).join(',');
check('F2 week pattern: strength Mon/Wed/Fri, light days between', ids(MON2, sc) === 'sila' && ids(TUE2, sc) === 'lekki' && ids(WED2, sc) === 'sila');
PL.rSkip(sc, MON2, 'sila', true, 1000);
check('skip: off the to-do list, still in the day as skipped', ids(MON2, sc) === '' && allIds(MON2, sc) === 'sila-');
PL.rSkip(sc, MON2, 'sila', false, 1001);
check('restore: back on the list', ids(MON2, sc) === 'sila');
PL.rMove(sc, MON2, 'sila', TUE2, 1002);
check('move: strength from Monday to Tuesday, before the light session', ids(MON2, sc) === '' && ids(TUE2, sc) === 'sila,lekki');
const rn = PL.rehabNotes(sc, MON2, 7, MON2);
check('warning: strength two days in a row (Tue and Wed)', rn.length === 1 && rn[0].kind === 'bark' && rn[0].d === WED2 && /\(Wt i Śr\)/.test(rn[0].text), JSON.stringify(rn));
PL.rRemove(sc, TUE2, 'lekki', 1003);
check('remove: only strength left on Tuesday', ids(TUE2, sc) === 'sila');
check('add: the sessions of this phase that the day does not have', PL.rehabAddable(sc, TUE2).join() === 'lekki' && PL.rehabAddable(sc, MON2).join() === 'sila,lekki');
PL.rAdd(sc, MON2, 'lekki', 1004);
check('add: a light session on Monday', ids(MON2, sc) === 'lekki');
check('no warnings about days already gone', PL.rehabNotes(sc, MON2, 7, '2026-11-12').length === 0);
sc.log[MON2] = { sila: { done: true, at: 1, dur: 2800, pain: 1, label: 'Trening' } };
check('a session done that day stays listed after the plan changes', ids(MON2, sc) === 'lekki,sila' && PL.rehabAddable(sc, MON2).length === 0);
const sred = Object.assign(PL.defaults('2026-11-01'), { phase: 2, phaseStart: '2026-11-08' });
PL.rAdd(sred, TUE2, 'sila', 2000); sred.morning[TUE2] = 'red';
check('red morning: only the light session, also with strength added', ids(TUE2, sred) === 'lekki' && PL.dayPlan(TUE2, sred).sessions[0].label === 'Dziś lżej');
check('red morning: no strength warning for that day', !PL.rehabNotes(sred, MON2, 7, MON2).some(n => n.d === TUE2 || n.prev === TUE2));
PL.rSkip(sred, TUE2, 'lekki', true, 2001);
check('red morning: skipping the light session skips the shoulder that day', ids(TUE2, sred) === '' && allIds(TUE2, sred) === 'lekki-');
const sy2 = Object.assign(PL.defaults('2026-11-01'), { phase: 2, phaseStart: '2026-11-08' });
PL.rAdd(sy2, TUE2, 'sila', 3000); sy2.morning[TUE2] = 'yellow';
check('yellow morning: one set fewer also in an added strength session', PL.dayPlan(TUE2, sy2).sessions[0].blocks[6].sets === PL.dayPlan(MON2, s2).sessions[0].blocks[6].sets - 1);
const sp = Object.assign(PL.defaults('2026-11-01'), { phase: 2, phaseStart: '2026-11-08' });
PL.rRemove(sp, '2026-11-16', 'sila', 4000);
check('a change made in F2 holds in F2', ids('2026-11-16', sp) === '');
PL.actAdvance(sp, '2026-11-15');
check('after moving to F3 that day follows the plan again', ids('2026-11-16', sp) === 'sila' && /Cięższe/.test(PL.dayPlan('2026-11-16', sp).sessions[0].title));
const s1 = PL.defaults('2026-11-01');
PL.rRemove(s1, '2026-11-03', 'wieczor', 5000);
check('F1: remove the after-work session for one day only', ids('2026-11-03', s1) === 'rano' && ids('2026-11-04', s1) === 'rano,wieczor');
const sg = PL.defaults('2026-11-01');
PL.rAdd(sg, '__proto__', 'rano', 6000); PL.rAdd(sg, '2026-11-03', 'toString', 6001); PL.rSkip(sg, 'jutro', 'rano', true, 6002);
check('changes ignore anything but a real date and a known session', Object.keys(sg.rdays).length === 0 && !PL.rMove(sg, '2026-11-03', 'constructor', '2026-11-04', 6003) && ({}).rano === undefined);
check('names for the planner', PL.rname('sila', 2) === 'Bark: siła' && PL.rname('sila', 5) === 'Bark: profilaktyka' && PL.rname('lydka', 2) === 'Łydka');
const sd = Object.assign(PL.defaults('2026-11-01'), { phase: 5, phaseStart: '2027-01-10', rehabDone: '2027-01-10' });
check('after rehab: maintenance Mon/Thu, no light days in the plan', ids('2027-01-11', sd) === 'sila' && ids('2027-01-12', sd) === '');
const hs = V.todayHTML(sc, TUE2, 'x', 0, PL.progress(sc, TUE2));
check('Today: rehab cards can be moved and skipped', /data-act="r-move-open"[^>]*data-s="sila"/.test(hs) && /data-act="r-skip"[^>]*data-s="sila"/.test(hs));

// liczenie powtórzeń i tempo
check('count: to the top of the range, never distances', PL.repTop('3–5') === 5 && PL.repTop('10') === 10 && PL.repTop('12–15') === 15 && PL.repTop('30 m') === 0 && PL.repTop('20 m na rękę') === 0 && PL.repTop('5 km') === 0 && PL.repTop('') === 0 && PL.repTop(null) === 0 && PL.repTop('500') === 0);
check('count: reps only, no hops', PL.countable({ ex: 'pompka-klasyczna', kind: 'reps', reps: '10–12' }) && !PL.countable({ ex: 'lydka-skoki', kind: 'reps', reps: '10' }) && !PL.countable({ ex: 'pompka-klasyczna', kind: 'hold', hold: 10 }) && !PL.countable({ ex: 'spacer-farmera', kind: 'reps', reps: '30 m' }) && !PL.countable(null));
check('tempo: rehab exercises start slow (the plan: slowly and under control), the rest medium', PL.tempoDefault('podciaganie') === 's' && PL.tempoDefault('wioslowanie') === 's' && PL.tempoDefault('lydka-2n') === 's' && PL.tempoDefault('pompka-klasyczna') === 'm');
check('tempo: seconds per phase, own rhythms for negatives, calf raises and the push-up pause', PL.rhythm('pompka-klasyczna', 's').join() === '3,3' && PL.rhythm('pompka-klasyczna', 'm').join() === '2,2' && PL.rhythm('pompka-klasyczna', 'f').join() === '1,1' && PL.rhythm('negatywy', 's').join() === '5,3' && PL.rhythm('lydka-1n', 's').join() === '1,1,3' && PL.rhythm('pompki-blok', 'm').join() === '2,1,2,1' && PL.rhythm('pompka-klasyczna', 'zzz').join() === '2,2' && PL.rhythm('constructor', 's').join() === '3,3');
const stt = PL.defaults('2026-12-01');
check('tempo: saved per exercise, wrong ids and values refused', PL.tempoOf(stt, 'pompka-klasyczna') === 'm' && PL.setTempo(stt, 'pompka-klasyczna', 'f', 5) && PL.tempoOf(stt, 'pompka-klasyczna') === 'f' && stt.tempo['pompka-klasyczna'].at === 5 &&
  !PL.setTempo(stt, 'constructor', 'f', 6) && !PL.setTempo(stt, '__proto__', 's', 6) && !PL.setTempo(stt, 'pompka-plus', 'x', 6) && !PL.setTempo(stt, 'Zły!', 's', 6) && PL.tempoOf(stt, 'toString') === 'm' && Object.keys(stt.tempo).join() === 'pompka-klasyczna');
check('sides: left then right as the plan says, otherwise first and second', PL.sidesOf({ side: 'Lewa ręka, potem prawa' }).join() === 'Lewa,Prawa' && PL.sidesOf({ side: 'Prawa noga, potem lewa' }).join() === 'Prawa,Lewa' && PL.sidesOf({ side: 'Każda strona' }).join() === 'Pierwsza strona,Druga strona' && PL.sidesOf({ side: '' }) === null && PL.sidesOf(null) === null);
finish([]);
