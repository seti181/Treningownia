// Playwright: droga do podciągania jednorącz (owner, 13.12.2026). Rehabilitacja trwa: karta drogi zamknięta, bez bloków.
// Atlas: kategoria Jednorącz. Po rehabilitacji: propozycja poziomu 2 z +25 pkt, dziennik, karta drogi z bieżącym poziomem;
// poziom 4 (jedna ręka) pyta jeszcze raz; ból barku 3 wstrzymuje drogę (karta na Dziś), łucznik w odtwarzaczu lewa, potem prawa.
// Ekrany: shots/pull-*.png (390 i 320 px, jasny i ciemny; odtwarzacz zawsze ciemny).
const { chromium } = require('playwright');
const { check, finish, built, ignorable, OUT, WEB, KEY, go } = require('./check');
const APP = built(WEB);
const errors = [];
const DAY = '2026-12-13';
const entry = (b, name, at, x) => Object.assign({ b, t: 'sila', kind: 'timed', name, done: true, at, rpe: 6, pain: 0 }, x);
const base = { v: 3, epoch: 0, start: '2026-11-01', phase: 2, phaseStart: '2026-11-25', updated: 10 };
const after = (o) => Object.assign({}, base, { phase: 5, phaseStart: '2026-12-01', rehabDone: '2026-12-01', rehabDoneAt: 1 }, o);
const P1 = 'Podciąganie 1: podstawa', P3 = 'Podciąganie 3: siła', P4 = 'Podciąganie 4: łucznik';
const pull = n => ({ reps: [{ ex: 'dr-podciaganie', n }] });
const seedUp = after({ blog: {
  '2026-12-09': { x1: entry('podciag-p1', P1, 100, pull([5, 5, 5, 5, 5])) },
  '2026-12-11': { x2: entry('podciag-p1', P1, 200, pull([5, 5, 5, 5, 5])) } } });
const seed34 = after({ pull: { lv: 3, up: { 2: '2026-11-20', 3: '2026-11-27' }, at: 50 }, blog: {
  '2026-12-09': { x1: entry('podciag-p3', P3, 100, pull([12, 12, 12, 12])) },
  '2026-12-11': { x2: entry('podciag-p3', P3, 200, pull([12, 12, 12, 12])) } } });
const seedStop = after({ pull: { lv: 4, up: { 2: '2026-11-10', 3: '2026-11-20', 4: '2026-12-01' }, at: 50 },
  days: { [DAY]: { items: [{ k: 'a1', b: 'podciag-p4' }], at: 5 } },
  blog: { '2026-12-11': { x1: entry('podciag-p4', P4, 200, { pain: 3, reps: [{ ex: 'podciag-lucznik', n: [5, 4, 4, 3] }] }) } } });

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }, o.ctx || {}));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date(2026, 11, 13, 9, 0) });
  await page.addInitScript(() => { window.__NO_LEVELUP = true; });
  await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify(o.seed)]);
  await page.goto(APP + (o.hash || ''));
  await page.clock.runFor(300);
  return {
    ctx, page,
    t: async q => ((await page.textContent(q)) || '').replace(/\s+/g, ' ').trim(),
    st: () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY)
  };
}
const tap = async (page, q, ms) => { await page.click(q); await page.clock.runFor(ms == null ? 150 : ms); };
const wide = page => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
const focused = (page, act) => page.evaluate(a => !!document.activeElement && document.activeElement.dataset.act === a, act);

(async () => {
  const b = await chromium.launch();
  const ok = check;

  // ---------- 1) rehabilitacja trwa: droga zamknięta; Atlas z kategorią Jednorącz ----------
  let o = await open(b, { seed: base });
  let { page, t, st } = o;
  await go(page, 'bloki');
  ok('1 rehab on: the path card is locked, 7 levels, no buttons', (await page.getAttribute('#droga', 'class')).includes('is-locked') && /Po rehabilitacji barku/.test(await t('#droga'))
    && (await page.locator('#droga .pp li').count()) === 7 && (await page.locator('#droga button').count()) === 0 && (await page.locator('#droga [aria-current]').count()) === 0, await t('#droga'));
  ok('1 rehab on: no path blocks in the library', (await page.locator('[data-act="bl-edit"][data-v^="podciag-p"]').count()) === 0);
  await page.locator('#droga').screenshot({ path: OUT + 'pull-01-zamknieta.png' });
  await go(page, 'atlas');
  ok('1 Atlas: a "Jednorącz" category with the 7 path moves; the bar scapular pulls and negatives under Drążek', (await t('#tab-atlas .chips li[data-sec="ruchy-podciag"]')) === 'Jednorącz' && (await page.locator('#ruchy-podciag .card').count()) === 7
    && (await page.locator('#ruchy-podciag .card[data-id="podciag-1r"]').count()) === 1 && /Drążek w futrynie/.test(await t('#ruchy-podciag .phase-meta'))
    && (await page.locator('#ruchy-drazek .card[data-id="dr-lopatkowe"], #ruchy-drazek .card[data-id="dr-negatywy"]').count()) === 2);
  await page.locator('#ruchy-podciag .card[data-id="podciag-lucznik"]').screenshot({ path: OUT + 'pull-02-atlas-lucznik.png' });
  await o.ctx.close();

  // ---------- 2) po rehabilitacji: poziom 2 jako propozycja, +25 pkt, dziennik, karta drogi ----------
  o = await open(b, { seed: seedUp });
  ({ page, t, st } = o);
  const up2 = '[data-act="pr-ok"][data-v="pull:up:2:0"]';
  ok('2 Dziś: level 2 proposed after two sessions of 5 × 5', await page.isVisible(up2) && /Podciąganie: poziom 2, objętość/.test(await t('.props')) && /W dwóch ostatnich treningach 5 × 5/.test(await t('.props')) && /\+25 pkt za nowy poziom/.test(await t('.props')), await t('.props'));
  await page.locator('.props').screenshot({ path: OUT + 'pull-03-propozycja.png' });
  await tap(page, up2);
  let s = await st();
  ok('2 accepted at once (no second question below level 4): level 2, +25 in the message', s.pull.lv === 2 && s.pull.up['2'] === DAY && /Przyjęte: Podciąganie: poziom 2, objętość · \+25 pkt/.test(await t('#toast')) && !(await page.isVisible(up2)), await t('#toast'));
  await go(page, 'dziennik');
  ok('2 journal: the plan change, then "Podciąganie: nowy poziom 2", Objętość, +25', /Zmiana planu\s*Podciąganie: poziom 2, objętość: W dwóch/.test(await t('.jr-day >> nth=0')) && /Podciąganie: nowy poziom 2\s*Objętość\s*\+25/.test(await t('.jr-day >> nth=0')), await t('.jr-day >> nth=0'));
  await go(page, 'bloki');
  ok('2 library: the path card shows level 2 as now, level 1 done, the blocks are there', !(await page.getAttribute('#droga', 'class')).includes('is-locked') && /Teraz: poziom 2, objętość/.test(await t('#droga'))
    && (await t('#droga [aria-current="step"]')) === '2Objętość' && (await page.locator('#droga .pp .is-done').count()) === 1 && (await page.locator('[data-act="bl-edit"][data-v^="podciag-p"]').count()) === 7, await t('#droga'));
  await page.locator('#droga').screenshot({ path: OUT + 'pull-04-droga.png' });
  await o.ctx.close();

  // ---------- 3) poziom 4 (jedna ręka): drugie potwierdzenie ----------
  o = await open(b, { seed: seed34 });
  ({ page, t, st } = o);
  const up4 = '[data-act="pr-ok"][data-v="pull:up:4:50"]';
  await tap(page, up4);
  ok('3 level 4: "Przyjmij" asks again first, nothing changes yet', /Na pewno\?/.test(await t('.props .confirm')) && /Tak, poziom 4/.test(await t('.props .confirm')) && await focused(page, 'pr-yes') && (await st()).pull.lv === 3);
  await page.evaluate(() => document.querySelector('.props .confirm').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: OUT + 'pull-05-potwierdz.png' });
  await tap(page, '[data-act="pr-back"]');
  ok('3 "Jeszcze nie": the question closes, focus back on "Przyjmij", still level 3', !(await page.isVisible('.props .confirm')) && await focused(page, 'pr-ok') && (await st()).pull.lv === 3);
  await tap(page, up4);
  await tap(page, '[data-act="pr-yes"]');
  s = await st();
  ok('3 "Tak, poziom 4": level 4, +25', s.pull.lv === 4 && s.pull.up['4'] === DAY && /poziom 4, łucznik · \+25 pkt/.test(await t('#toast')), await t('#toast'));
  await o.ctx.close();

  // ---------- 4) 320 px, ciemny: droga wstrzymana (ból barku 3), łucznik lewa, potem prawa ----------
  o = await open(b, { seed: seedStop, w: 320, ctx: { colorScheme: 'dark' } });
  ({ page, t, st } = o);
  const card = '#dzis-in .sess:has([data-k="a1"])';
  ok('4 Dziś card: level 4 of 7, the goal per arm, paused by shoulder pain 3', /Poziom 4 z 7 · dalej po dwóch treningach 4 × 5 na rękę/.test(await t(card)) && /Ból barku 3\/10 w ostatnim treningu: droga wstrzymana/.test(await t(card)), await t(card));
  ok('4 no proposals while paused', !(await page.isVisible('.props')));
  ok('4 320 px: Dziś fits', !(await wide(page)));
  await page.screenshot({ path: OUT + 'pull-06-dzis-320-ciemny.png', fullPage: true });
  await go(page, 'bloki');
  ok('4 320 px: the path card fits and says it is paused', !(await wide(page)) && /droga wstrzymana/.test(await t('#droga')));
  await page.locator('#droga').screenshot({ path: OUT + 'pull-07-droga-320-ciemny.png' });
  await go(page, 'dzis');
  await tap(page, '[data-act="b-start"][data-k="a1"]', 300);
  await tap(page, '[data-pl="next"]'); await tap(page, '[data-pl="next"]');
  const note = await t('#pl-note');
  ok('4 player: archer pull-ups 4 × 3–5, left arm, then right', /^4 × 3–5/.test(note) && /Lewa ręka, potem prawa/.test(note), note);
  await tap(page, '[data-pl="next"]');
  ok('4 player: counted, left arm first, fits at 320 px', (await page.evaluate(() => document.getElementById('player').classList.contains('is-count'))) && /Lewa$/.test(await t('#pl-set'))
    && await page.evaluate(() => { const p = document.getElementById('player'); return p.scrollWidth <= p.clientWidth + 1; }), await t('#pl-set'));
  await page.screenshot({ path: OUT + 'pull-08-lucznik-320.png' });
  await o.ctx.close();

  await b.close();
  finish(errors);
})().catch(e => { console.log('FAIL crashed | ' + (e && e.stack || e)); process.exitCode = 1; });
