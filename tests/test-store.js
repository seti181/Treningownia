// Stan bez przeglądarki: walidacja, scalanie dwóch kopii (dwa urządzenia), znaczniki usunięcia, czyszczenie historii, plik kopii.
const { check, finish } = require('./check');
require('../src/core.js'); require('../src/plan.js');
const S = require('../src/store.js');
const T = (d, h, m) => new Date(2026, 10, d, h, m || 0).getTime();
const base = () => S.sanitize({
  start: '2026-11-01', phase: 1, phaseStart: '2026-11-01', updated: T(1, 18, 30),
  log: { '2026-11-01': { rano: { done: true, at: T(1, 7, 40), dur: 960, pain: 2, label: 'Rano' } } }
}, '2026-11-01');

// sanitize
const junk = S.sanitize({ phase: 9, start: 'wczoraj', hack: 1, log: { 'zły': {}, '2026-11-02': { 'X!': { done: true } } }, weight: { '2026-11-02': { kg: 9999 } } }, '2026-11-05');
check('sanitize keeps only known keys and valid values', junk.phase === 1 && junk.start === '2026-11-05' && !('hack' in junk) && !Object.keys(junk.log).length && !Object.keys(junk.weight).length && junk.v === 3);

// merge: logi z obu stron, nowszy stan bazą
const a = base(), b = base();
a.morning['2026-11-02'] = 'green'; a.updated = T(2, 8);
b.log['2026-11-02'] = { rano: { done: true, at: T(2, 7, 50), dur: 990, pain: 3, label: 'Rano' } }; b.phase = 2; b.updated = T(2, 9);
const m = S.merge(a, b);
check('merge: sessions and morning answers from both devices', m.morning['2026-11-02'] === 'green' && m.log['2026-11-02'].rano.pain === 3 && m.log['2026-11-01'].rano);
check('merge: newer device sets the plan', m.phase === 2);
check('merge is symmetric', S.canon(S.merge(a, b)) === S.canon(S.merge(b, a)));
check('merge with itself changes nothing', S.canon(S.merge(m, m)) === S.canon(m));

// waga: późniejszy zapis dnia wygrywa, także znacznik usunięcia
const w1 = base(), w2 = base();
w1.weight['2026-11-02'] = { kg: 72, at: T(2, 7) };
w2.weight['2026-11-02'] = { del: true, at: T(2, 9) };
w2.weight['2026-11-01'] = { kg: 72.4, at: T(1, 7) };
w1.weightGoal = 56; w1.weightGoalAt = T(2, 7);
const mw = S.merge(w1, w2);
check('weight: deletion marker wins over an older entry', mw.weight['2026-11-02'].del === true && mw.weight['2026-11-01'].kg === 72.4);
check('weight: goal follows the later change', mw.weightGoal === 56);
const old = base(); old.weight['2026-11-02'] = { kg: 72, at: T(2, 7) }; old.updated = 5;
check('weight: stale copy does not bring a deleted entry back', S.merge(mw, old).weight['2026-11-02'].del === true);

// czyszczenie historii (nowa epoka) wygrywa w całości, waga zostaje
const wiped = base(); wiped.epoch = T(3, 10); wiped.log = {}; wiped.updated = T(3, 10); wiped.weight = { '2026-10-30': { kg: 73, at: 1 } };
const mx = S.merge(mw, wiped);
check('history wiped elsewhere: plan clean, weight kept from both', mx.epoch === wiped.epoch && !Object.keys(mx.log).length && mx.weight['2026-10-30'] && mx.weight['2026-11-01'] && mx.weightGoal === 56);

// kopia zapasowa
const bk = S.backup(m, T(3, 12));
const r = S.readBackup(JSON.stringify(bk), '2026-11-03');
check('backup: round trip gives the same state', !r.error && S.canon(r.state) === S.canon(m) && r.counts.sessions === 2 && r.exported === bk.exported, JSON.stringify(r.counts));
check('backup: file name', S.backupName('2026-11-24') === 'treningownia-kopia-2026-11-24.json');
check('backup: wrong file is refused', !!S.readBackup('{"a":1}', '2026-11-03').error && !!S.readBackup('nie json', '2026-11-03').error);
check('backup: newer format is refused', /nowszej wersji/.test(S.readBackup(JSON.stringify(Object.assign({}, bk, { format: 9 })), '2026-11-03').error || ''));
const imp = S.merge(S.sanitize({}, '2026-11-24'), r.state);
check('backup: importing into an empty device restores everything', S.canon(imp) === S.canon(m));
// wrogi plik kopii: klucz __proto__ w props nie podmienia prototypu
const evil = S.sanitize(JSON.parse('{"props":{"__proto__":{"s":"ok","d":"2026-11-01","at":1,"text":"x"},"bieg:a:30":{"s":"no","d":"2026-11-01","at":1}}}'), '2026-11-03');
check('sanitize: a "__proto__" proposal id is dropped', Object.getPrototypeOf(evil.props) === Object.prototype && evil.props.s === undefined && Object.keys(evil.props).join() === 'bieg:a:30');

// zmiany dnia w rehabilitacji: późniejszy zapis dnia wygrywa, także po wyczyszczeniu historii na drugim urządzeniu
const r1 = base(), r2 = base();
r1.rdays['2026-11-03'] = { b: [{ s: 'rano' }], ph: 1, at: T(2, 8) };
r2.rdays['2026-11-03'] = { b: [], ph: 1, at: T(2, 9) };
r2.rdays['2026-11-04'] = { c: 'skip', at: T(2, 9) };
const rm = S.merge(r1, r2);
check('merge: rehab day changes, the later one wins per day', rm.rdays['2026-11-03'].b.length === 0 && rm.rdays['2026-11-04'].c === 'skip' && S.canon(S.merge(r2, r1)) === S.canon(rm));
const rw = base(); rw.epoch = T(3, 8); rw.updated = T(3, 8);
check('merge: rehab day changes survive a history wipe on the other device', S.merge(rw, r1).rdays['2026-11-03'].b[0].s === 'rano');
const rs = S.sanitize({ rdays: { '2026-11-05': { b: [{ s: 'rano' }, { s: 'rano' }, { s: 'lydka' }, { s: 'constructor' }, { s: 'sila', skip: true }], ph: 2, c: 'x', at: 5 }, 'zły': { b: [] }, '2026-11-06': { del: true, at: 3 }, '2026-11-07': { c: 'off', at: 4 } } }, '2026-11-01');
check('sanitize: rehab day changes keep known sessions once, the calf only in c', JSON.stringify(rs.rdays['2026-11-05']) === '{"at":5,"b":[{"s":"rano"},{"s":"sila","skip":true}],"ph":2}' && rs.rdays['2026-11-06'].del && rs.rdays['2026-11-07'].c === 'off' && !('zły' in rs.rdays), JSON.stringify(rs.rdays));
check('sanitize keeps rehab day changes through a round trip', S.canon(S.sanitize(JSON.parse(JSON.stringify(rm)), '2026-11-01')) === S.canon(rm));

// tempo liczenia na ćwiczenie: późniejszy wybór wygrywa, także po wyczyszczeniu historii na drugim urządzeniu
const t1 = base(), t2 = base();
t1.tempo = { 'pompka-klasyczna': { v: 'f', at: T(2, 8) }, podciaganie: { v: 's', at: T(2, 8) } };
t2.tempo = { 'pompka-klasyczna': { v: 's', at: T(2, 9) }, 'pompka-plus': { v: 'm', at: T(2, 7) } };
const tm = S.merge(t1, t2);
check('merge: tempo per exercise, the later choice wins', tm.tempo['pompka-klasyczna'].v === 's' && tm.tempo.podciaganie.v === 's' && tm.tempo['pompka-plus'].v === 'm' && S.canon(S.merge(t2, t1)) === S.canon(tm), JSON.stringify(tm.tempo));
const tw = base(); tw.epoch = T(3, 8); tw.updated = T(3, 8);
check('merge: tempo survives a history wipe on the other device', S.merge(tw, t1).tempo['pompka-klasyczna'].v === 'f');
const ts = S.sanitize(JSON.parse('{"tempo":{"pompka-klasyczna":{"v":"f","at":4,"x":1},"podciaganie":{"v":"bardzo","at":4},"constructor":{"v":"s","at":4},"__proto__":{"v":"s","at":4},"Zły!":{"v":"m","at":4},"negatywy":"s"}}'), '2026-11-01');
check('sanitize: tempo keeps known values for real ids only', JSON.stringify(ts.tempo) === '{"pompka-klasyczna":{"v":"f","at":4}}' && Object.getPrototypeOf(ts.tempo) === Object.prototype, JSON.stringify(ts.tempo));
check('sanitize keeps tempo through a round trip', S.canon(S.sanitize(JSON.parse(JSON.stringify(tm)), '2026-11-01').tempo) === S.canon(tm.tempo));

// zwisy w serii (7/3), strona i ciężar w ćwiczeniu bloku: edycja z jednego urządzenia przechodzi na drugie, późniejsza wygrywa
require('../src/blocks.js');
const blk = (at, sets, kg) => ({ id: 'palce-73', name: 'Palce: powtórzenia 7/3', kind: 'timed', t: 'palce', gap: 60, at, items: [
  { ex: 'zwis-20', kind: 'hold', sets, hold: 7, rest: 180, rep: 6, repRest: 3 }, { ex: 'uginanie-palcow', kind: 'reps', sets: 3, reps: '12–15', rest: 60, side: 'Lewa ręka, potem prawa', kg }] });
const h1 = base(), h2 = base();
h1.blocks = S.sanitize({ blocks: { 'palce-73': blk(T(4, 8), 4, 8) } }, '2026-11-01').blocks;
h2.blocks = S.sanitize({ blocks: { 'palce-73': blk(T(4, 9), 5, 10.5) } }, '2026-11-01').blocks;
const hm = S.merge(h1, h2), hi = hm.blocks['palce-73'].items;
check('merge: block items keep hangs per set, side and weight; the later edit wins', hi[0].sets === 5 && hi[0].rep === 6 && hi[0].repRest === 3 && hi[1].side === 'Lewa ręka, potem prawa' && hi[1].kg === 10.5 && S.canon(S.merge(h2, h1)) === S.canon(hm), JSON.stringify(hi));
check('sanitize keeps them through a round trip', S.canon(S.sanitize(JSON.parse(JSON.stringify(hm)), '2026-11-01').blocks) === S.canon(hm.blocks));

// droga do podciągania: poziom z późniejszej zmiany, daty nowych poziomów z obu stron (wcześniejsza zostaje)
const u1 = base(), u2 = base();
u1.pull = { lv: 3, up: { 2: '2026-11-05', 3: '2026-11-12' }, at: T(5, 8) };
u2.pull = { lv: 2, up: { 2: '2026-11-06' }, at: T(5, 9) };
const um = S.merge(u1, u2);
check('merge: pull level from the later change, level dates from both (earlier kept)', um.pull.lv === 2 && um.pull.at === T(5, 9) && um.pull.up['2'] === '2026-11-05' && um.pull.up['3'] === '2026-11-12' && S.canon(S.merge(u2, u1)) === S.canon(um), JSON.stringify(um.pull));
const uw = base(); uw.epoch = T(6, 8); uw.updated = T(6, 8);
check('merge: the pull path survives a history wipe on the other device', S.merge(uw, u1).pull.lv === 3 && S.merge(uw, u1).pull.up['3'] === '2026-11-12' && S.merge(u1, uw).pull.lv === 3);
check('merge: two fresh states keep level 1', JSON.stringify(S.merge(base(), base()).pull) === '{"lv":1,"up":{},"at":0}');
check('sanitize keeps the pull path through a round trip', S.canon(S.sanitize(JSON.parse(JSON.stringify(um)), '2026-11-01').pull) === S.canon(um.pull));
finish([]);
