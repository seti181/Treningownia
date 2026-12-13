// Playwright: bloki palców (owner, 13.12.2026). Odtwarzacz: powtórzenia 7/3 (zwis, krótka przerwa, zwis …, przerwa między seriami),
// hantle jedną ręką (liczenie lewa, potem prawa, ciężar w dawce). Edytor: razy w serii i przerwa w serii, każda strona osobno,
// ciężar przy powtórzeniach, odciążenie zwisu i odcinki biegu zostają, nowe ćwiczenie z dawką startową.
// Ekrany: shots/fing-*.png (390 i 320 px, jasny i ciemny; odtwarzacz zawsze ciemny).
const { chromium } = require('playwright');
const { check, finish, built, ignorable, OUT, WEB, KEY, go } = require('./check');
const APP = built(WEB);
const errors = [];
const DAY = '2026-12-13';
const P20 = { id: 'palce-20', name: 'Zwisy na palcach 20 mm', kind: 'timed', t: 'palce', min: 15, gap: 60, at: 6, note: 'Obie ręce.',
  items: [{ ex: 'rozgrzewka-palce', kind: 'time', sets: 1, dur: 180, note: '' }, { ex: 'zwis-20', kind: 'hold', sets: 6, hold: 10, rest: 120, note: '', kg: -8 }] };
const seed0 = {
  v: 3, epoch: 0, start: '2026-11-01', phase: 2, phaseStart: '2026-11-25', updated: 10,
  days: { [DAY]: { items: [{ k: 'a1', b: 'palce-73' }, { k: 'a2', b: 'palce-hantle' }], at: 5 } },
  blocks: { 'palce-20': P20 }
};

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }, o.ctx || {}));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date(2026, 11, 13, 9, 0) });
  await page.addInitScript(() => { window.__NO_LEVELUP = true; });
  await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify(o.seed || seed0)]);
  await page.goto(APP);
  await page.clock.runFor(300);
  return {
    ctx, page,
    t: async q => ((await page.textContent(q)) || '').replace(/\s+/g, ' ').trim(),
    st: () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY)
  };
}
const pl = page => page.evaluate(() => {
  const $ = id => document.getElementById(id);
  return {
    state: $('pl-state').textContent, set: $('pl-set').textContent, time: $('pl-time').textContent, unit: $('pl-unit').textContent,
    up: $('pl-upnext').textContent, note: $('pl-note').textContent, main: $('pl-main').textContent, live: $('pl-live').textContent,
    count: document.getElementById('player').classList.contains('is-count')
  };
});
const tap = async (page, q, ms) => { await page.click(q); await page.clock.runFor(ms == null ? 100 : ms); };
const next = async (page, n) => { for (let i = 0; i < (n || 1); i++) await tap(page, '[data-pl="next"]'); };
const block = async (st, id) => (await st()).blocks[id];

(async () => {
  const b = await chromium.launch();
  const ok = check;

  // ---------- 1) 7/3: zwis, 3 s przerwy, następny zwis; przerwa między seriami ----------
  let o = await open(b, {});
  let { page, t, st } = o;
  await tap(page, '[data-act="b-start"][data-k="a1"]');
  await next(page, 2); // rozgrzewka, przygotowanie do zwisów
  let p = await pl(page);
  ok('1 before the hangs: the dose says 3 × 6 × 7/3 s, next is set 1, hang 1 of 6', /^3 × 6 × 7\/3 s/.test(p.note) && p.up === 'Dalej: seria 1 z 3, zwis 1 z 6, 7 s', JSON.stringify(p));
  await next(page);
  p = await pl(page);
  ok('1 hang 1: "Trzymaj", set 1 of 3, hang 1 of 6, 7 s, then a 3 s rest', p.state === 'Trzymaj' && p.set === 'Seria 1 z 3 · Zwis 1 z 6' && p.time === '0:07' && p.up === 'Dalej: przerwa 3 s' && /zwis 1 z 6/.test(p.live), JSON.stringify(p));
  await page.screenshot({ path: OUT + 'fing-01-73.png' });
  await page.clock.runFor(7100);
  p = await pl(page);
  ok('1 after 7 s: a short rest inside the set, next is hang 2', p.state === 'Przerwa' && p.set === 'Seria 1 z 3 · Zwis 1 z 6' && p.up === 'Dalej: zwis 2 z 6, 7 s', JSON.stringify(p));
  await page.clock.runFor(3000);
  p = await pl(page);
  ok('1 after 3 s: hang 2 of 6 by itself', p.state === 'Trzymaj' && p.set === 'Seria 1 z 3 · Zwis 2 z 6', JSON.stringify(p));
  await next(page, 9); // zwisy 3–6 z przerwami, potem przerwa między seriami
  p = await pl(page);
  ok('1 after hang 6: the set rest (3 min), next is set 2, hang 1', p.state === 'Przerwa' && p.set === 'Seria 2 z 3' && p.time === '3:00' && p.up === 'Dalej: seria 2 z 3, zwis 1 z 6, 7 s', JSON.stringify(p));
  await tap(page, '[data-pl="exit"]');
  await tap(page, '[data-pl="quit"]');

  // ---------- 2) hantle: lewa, potem prawa, ciężar w dawce ----------
  await tap(page, '[data-act="b-start"][data-k="a2"]');
  await next(page, 2);
  p = await pl(page);
  ok('2 before the curls: dose with 8 kg, one hand at a time', /^3 × 12–15 · 8 kg/.test(p.note) && /Lewa ręka, potem prawa/.test(p.note), p.note);
  await next(page);
  p = await pl(page);
  ok('2 set 1: counted, left hand first, "Zmień stronę"', p.count && /Lewa$/.test(p.set) && p.main === 'Zmień stronę' && p.unit === 'z 15', JSON.stringify(p));
  await page.clock.runFor(2000 + 3 * 4000 + 100);
  p = await pl(page);
  ok('2 medium: 3 reps on the left after 2 + 12 s', p.time === '3', JSON.stringify(p));
  await page.screenshot({ path: OUT + 'fing-02-hantle.png' });
  await tap(page, '[data-pl="main"]');
  await page.clock.runFor(3000 + 2 * 4000 + 100);
  p = await pl(page);
  ok('2 right hand: 2 reps, then "Koniec serii"', /Prawa$/.test(p.set) && p.time === '2' && p.main === 'Koniec serii', JSON.stringify(p));
  await tap(page, '[data-pl="main"]');
  await tap(page, '[data-pl="exit"]');
  await tap(page, '[data-pl="finish"]');
  const e = (await st()).blog[DAY].a2;
  ok('2 entry: a one-hand set counts the weaker hand (3 left, 2 right = 2)', e && JSON.stringify(e.reps) === JSON.stringify([{ ex: 'uginanie-palcow', n: [2, null, null] }]), JSON.stringify(e && e.reps));
  await tap(page, '[data-pl="close"]');
  await o.ctx.close();

  // ---------- 3) edytor: razy w serii, każda strona osobno, ciężar ----------
  o = await open(b, {});
  ({ page, t, st } = o);
  await go(page, 'bloki');
  await tap(page, '[data-act="bl-edit"][data-v="palce-73"]', 200);
  const f = (i, fld) => `.ed-f[data-i="${i}"][data-f="${fld}"]`;
  const vis = q => page.evaluate(s => { const n = document.querySelector(s); return !!n && !n.closest('label').hidden; }, q);
  ok('3 7/3 in the editor: 6 times in a set, 3 s rest in the set', (await page.inputValue(f(1, 'rep'))) === '6' && (await page.inputValue(f(1, 'repRest'))) === '3' && await vis(f(1, 'repRest')), await page.inputValue(f(1, 'rep')));
  await tap(page, '[data-act="ed-cancel"]', 200);
  await tap(page, '[data-act="bl-edit"][data-v="palce-dlugie"]', 200);
  ok('3 a plain hold: 1 time in a set, the rest in the set hidden', (await page.inputValue(f(1, 'rep'))) === '1' && !(await vis(f(1, 'repRest'))));
  await page.fill(f(1, 'rep'), '5');
  ok('3 typing 5: the rest in the set shows up, the field keeps focus', await vis(f(1, 'repRest')) && await page.evaluate(s => document.activeElement === document.querySelector(s), f(1, 'rep')));
  await page.fill(f(1, 'repRest'), '4');
  await page.check(f(1, 'sides'));
  await page.screenshot({ path: OUT + 'fing-03-edytor.png', fullPage: true });
  await tap(page, '[data-act="ed-save"]', 200);
  let x = (await block(st, 'palce-dlugie')).items[1];
  ok('3 saved: 5 hangs per set, 4 s between, each side on its own', x.rep === 5 && x.repRest === 4 && x.side === 'Lewa, potem prawa', JSON.stringify(x));

  // hantle: ciężar z przecinkiem, zły ciężar, bez stron
  await tap(page, '[data-act="bl-edit"][data-v="palce-hantle"]', 200);
  ok('3 dumbbells in the editor: 8 kg, one hand at a time ticked', (await page.inputValue(f(1, 'kg'))) === '8' && await page.isChecked(f(1, 'sides')) && (await page.inputValue(f(2, 'kg'))) === '2');
  await page.fill(f(1, 'kg'), 'dużo');
  await tap(page, '[data-act="ed-save"]', 200);
  ok('3 a wrong weight: message, focus on the field, nothing saved', /Ciężar: od 0,5 do 60 kg/.test(await t('#ed-h')) && await page.evaluate(s => document.activeElement === document.querySelector(s), f(1, 'kg')) && !(await st()).blocks['palce-hantle']);
  await page.fill(f(1, 'kg'), '9,5');
  await page.uncheck(f(2, 'sides'));
  await tap(page, '[data-act="ed-save"]', 200);
  const hb = await block(st, 'palce-hantle');
  ok('3 saved: 9,5 kg, the wrist curl without sides, the other fields kept', hb.items[1].kg === 9.5 && hb.items[1].side === 'Lewa ręka, potem prawa' && !hb.items[2].side && hb.items[2].kg === 2 && hb.items[1].reps === '12–15', JSON.stringify(hb.items));

  // odciążenie zwisu (z propozycji) zostaje przy edycji
  await tap(page, '[data-act="bl-edit"][data-v="palce-20"]', 200);
  await page.fill(f(1, 'sets'), '5');
  await tap(page, '[data-act="ed-save"]', 200);
  x = (await block(st, 'palce-20')).items[1];
  ok('3 editing a hang keeps its weight off (-8 kg)', x.sets === 5 && x.kg === -8 && !x.rep, JSON.stringify(x));

  // nowe ćwiczenie: dawka z bloku startowego
  await tap(page, '[data-act="bl-new"][data-v="1"]');
  await tap(page, '[data-act="bl-new-t"][data-v="palce"]', 200);
  await page.fill('#ed-name', 'Moje palce');
  await tap(page, '[data-act="ed-add-open"][data-v="1"]');
  await page.selectOption('#ed-add-ex', 'uginanie-palcow');
  await tap(page, '[data-act="ed-add"]', 200);
  ok('3 a new exercise gets the start dose: 3 × 12–15, 8 kg, one hand at a time', (await page.inputValue(f(0, 'reps'))) === '12–15' && (await page.inputValue(f(0, 'kg'))) === '8' && await page.isChecked(f(0, 'sides')));
  await tap(page, '[data-act="ed-cancel"]', 200);

  // bieg: odcinki i strefa zostają; jeden odcinek dostaje nowy czas
  await tap(page, '[data-act="bl-edit"][data-v="bieg-spokojny"]', 200);
  await page.fill('#ed-min', '45');
  await tap(page, '[data-act="ed-save"]', 200);
  const rb = await block(st, 'bieg-spokojny');
  ok('3 an easy run saved in the editor keeps its segment (now 45 min) and zone', rb.items && rb.items.length === 1 && rb.items[0].dur === 2700 && rb.items[0].lbl === 'Trucht' && rb.zone === 'easy' && rb.min === 45, JSON.stringify(rb));
  await tap(page, '[data-act="bl-edit"][data-v="marszobieg"]', 200);
  ok('3 a run with several segments says they stay', /Odcinki w odtwarzaczu zostają bez zmian: Marsz, Trucht, Marsz/.test(await t('#tab-blok')), (await t('#tab-blok')).slice(0, 400));
  await tap(page, '[data-act="ed-save"]', 200);
  const mb = await block(st, 'marszobieg');
  ok('3 saved: all 3 segments are still there', mb.items && mb.items.length === 3 && mb.items[1].sets === 8 && mb.items[1].restLbl === 'Marsz', JSON.stringify(mb && mb.items));
  await o.ctx.close();

  // ---------- 4) ekrany: 320 px ciemny, edytor i odtwarzacz ----------
  o = await open(b, { w: 320, ctx: { colorScheme: 'dark' } });
  ({ page } = o);
  await go(page, 'bloki');
  await tap(page, '[data-act="bl-edit"][data-v="palce-hantle"]', 200);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  ok('4 320 px: the editor with weight and sides fits', !wide);
  await page.screenshot({ path: OUT + 'fing-04-edytor-320-ciemny.png', fullPage: true });
  await tap(page, '[data-act="ed-cancel"]', 200);
  await go(page, 'dzis');
  await tap(page, '[data-act="b-start"][data-k="a1"]');
  await next(page, 3);
  const fit = await page.evaluate(() => { const pl = document.getElementById('player'); return pl.scrollWidth <= pl.clientWidth + 1; });
  ok('4 320 px: the 7/3 player fits', fit);
  await page.screenshot({ path: OUT + 'fing-05-73-320.png' });
  await o.ctx.close();

  await b.close();
  finish(errors);
})().catch(e => { console.log('FAIL crashed | ' + (e && e.stack || e)); process.exitCode = 1; });
