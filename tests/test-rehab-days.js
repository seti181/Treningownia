// Playwright: zmiany dnia w rehabilitacji na telefonie. Czwartek 3.12 (faza 2, łydka w trakcie): Pomiń i Przywróć na Dziś,
// Przenieś łydkę na piątek, Dodaj w Tydzień, menu wiersza barku (Pomiń, Usuń z dnia), ostrzeżenia, zapis po przeładowaniu;
// 320 px i ciemny motyw. Ekrany: shots/rd-*.png
const { chromium } = require('playwright');
const { check, finish, built, ignorable, OUT, WEB, KEY, go } = require('./check');
const APP = built(WEB);
const errors = [];
const THU = '2026-12-03', FRI = '2026-12-04', SAT = '2026-12-05';
const seed0 = {
  v: 3, epoch: 0, start: '2026-11-01', phase: 2, phaseStart: '2026-11-25', updated: 10,
  log: { '2026-12-02': { sila: { done: true, at: 5, dur: 2800, pain: 1, label: 'Trening' } } }, morning: { [THU]: 'green' },
  calf: { side: 'l', start: '2026-11-20', run: null, end: null, step: 0, since: 1, t0: 1, checks: [], am: {}, at: 5 }
};

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }, o.ctx || {}));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: o.time });
  await page.addInitScript(() => { window.__NO_LEVELUP = true; });
  await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify(o.seed)]);
  await page.goto(APP);
  await page.clock.runFor(300);
  return { ctx, page, t: async q => ((await page.textContent(q)) || '').replace(/\s+/g, ' ').trim(), st: () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY) };
}
const wide = page => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
const rows = (page, d) => page.locator('#wk-' + d + ' .wk-rehab');
const tap = async (page, q) => { await page.click(q); await page.clock.runFor(200); };

(async () => {
  const b = await chromium.launch();
  const o = await open(b, { time: new Date(2026, 11, 3, 18, 0), seed: seed0 });
  const { page, t, st } = o, ok = check;

  // 1) Dziś: każda sesja ma Zacznij, Przenieś i Pomiń; pominięta zostaje na liście z Przywróć
  ok('1 Dziś: shoulder and calf cards with start, move and skip', /Rehabilitacja barku i łydki ?Zmień dni/.test(await t('#dzis-in')) &&
    (await page.isVisible('[data-act="start"][data-s="lekki"]')) && (await page.isVisible('[data-act="r-move-open"][data-s="lekki"]')) &&
    (await page.isVisible('[data-act="r-skip"][data-s="lydka"][data-v="1"]')));
  await tap(page, '[data-act="r-skip"][data-s="lekki"][data-v="1"]');
  let s = await st();
  ok('1 skip: card stays as skipped, with a way back', (await t('#toast')) === 'Pominięte' && /Pominięte ?Przywróć/.test(await t('#dzis-in .sess.is-skip')) &&
    !(await page.isVisible('[data-act="start"][data-s="lekki"]')) && s.rdays[THU].b[0].s === 'lekki' && s.rdays[THU].b[0].skip === true, JSON.stringify(s.rdays));
  await page.screenshot({ path: OUT + 'rd-01-dzis-skip.png', fullPage: true });
  await tap(page, '[data-act="r-skip"][data-s="lekki"][data-v="0"]');
  ok('1 restore: the session is back', (await t('#toast')) === 'Przywrócone' && (await page.isVisible('[data-act="start"][data-s="lekki"]')) && !(await page.isVisible('#dzis-in .sess.is-skip')));

  // 2) Przenieś łydkę z Dziś: Tydzień z otwartą listą dni, potem piątek; sobota robi się wolna
  await tap(page, '[data-act="r-move-open"][data-s="lydka"]');
  const mv = `[data-act="r-move"][data-d="${THU}"][data-s="lydka"][data-v="${FRI}"]`;
  ok('2 move from Dziś opens the week with the day list', (await page.isVisible('#tab-tydzien')) && (await page.isVisible(mv)));
  await page.screenshot({ path: OUT + 'rd-02-move.png', fullPage: true });
  await tap(page, mv);
  s = await st();
  ok('2 calf moved to Friday, its menu stays open there', /^Łydka → /.test(await t('#toast')) && (await rows(page, THU).count()) === 1 &&
    (await page.locator(`#wk-${FRI} [data-act="wk-open"][data-s="lydka"]`).count()) === 1 && s.rdays[THU].c === 'off' && s.rdays[FRI].c === 'on' &&
    (await page.evaluate(() => document.activeElement.dataset.s + ' ' + document.activeElement.dataset.d)) === 'lydka ' + FRI, await t('#toast'));
  ok('2 the day after the moved session is free: no calf on Saturday, no warning', (await page.locator(`#wk-${SAT} [data-s="lydka"]`).count()) === 0 && !/Łydka dwa dni/.test(await t('#tydzien-in')));

  // 3) Dodaj w Tydzień: grupa Rehabilitacja z tym, czego dzień nie ma; łydka dzień po dniu ostrzega
  await tap(page, `[data-act="wk-add"][data-d="${THU}"]`);
  ok('3 add: the rehab group offers what Thursday lacks', /Dodaj: ?Rehabilitacja/.test(await t(`#wk-${THU}`)) &&
    (await page.locator(`[data-act="r-add"][data-d="${THU}"][data-s="lydka"]`).count()) === 1 && (await page.locator(`[data-act="r-add"][data-d="${THU}"][data-s="sila"]`).count()) === 1 &&
    (await page.locator(`[data-act="r-add"][data-d="${THU}"][data-s="lekki"]`).count()) === 0, await t(`#wk-${THU} .pick`));
  await page.locator(`#wk-${THU}`).screenshot({ path: OUT + 'rd-03-dodaj.png' });
  await tap(page, `[data-act="r-add"][data-d="${THU}"][data-s="lydka"]`);
  ok('3 calf back on Thursday: two days in a row, the app warns and moves nothing', (await t('#toast')) === 'Dodane: Łydka' && (await rows(page, THU).count()) === 2 &&
    /Łydka dwa dni z rzędu \(Cz i Pt\)/.test(await t('#tydzien-in .wk-warn')) && (await page.locator(`#wk-${FRI} [data-s="lydka"]`).count()) >= 1);
  await go(page, 'dzis');
  ok('3 Dziś: the warning sits on the calf card', /Łydka dwa dni z rzędu \(Cz i Pt\)/.test(await t('#dzis-in .sess:has([data-s="lydka"])')) && !/dwa dni z rzędu/.test(await t('#dzis-in .sess:has([data-s="lekki"])')));

  // 4) menu wiersza barku: Pomiń w piątek, Usuń z dnia w sobotę, Dodaj siłę w sobotę, Przywróć w piątek
  await go(page, 'tydzien');
  await tap(page, `#wk-${FRI} [data-act="wk-open"][data-s="sila"]`);
  ok('4 shoulder row menu: move, skip, remove; no start on another day', (await t(`#wk-${FRI} .wk-acts`)) === 'PrzenieśPomińUsuń z dnia', await t(`#wk-${FRI} .wk-acts`));
  await tap(page, `[data-act="r-skip"][data-d="${FRI}"][data-s="sila"][data-v="1"]`);
  ok('4 skipped strength stays in the day, crossed out', /Bark: siła ?pominięte/.test(await t(`#wk-${FRI} .wk-s.is-skip`)));
  await tap(page, `#wk-${SAT} [data-act="wk-open"][data-s="lekki"]`);
  await tap(page, `[data-act="r-remove"][data-d="${SAT}"][data-s="lekki"]`);
  ok('4 removed from Saturday: no rehab rows left that day', (await t('#toast')) === 'Usunięte z dnia' && (await rows(page, SAT).count()) === 0);
  await tap(page, `[data-act="wk-add"][data-d="${SAT}"]`);
  await tap(page, `[data-act="r-add"][data-d="${SAT}"][data-s="sila"]`);
  ok('4 strength added on Saturday; Friday is skipped, so no strength warning', /Bark: siła/.test(await t(`#wk-${SAT}`)) && !/Siła barku dwa dni/.test(await t('#tydzien-in')));
  await tap(page, `#wk-${FRI} [data-act="wk-open"][data-s="sila"]`);
  await tap(page, `[data-act="r-skip"][data-d="${FRI}"][data-s="sila"][data-v="0"]`);
  ok('4 Friday back: strength two days in a row (Pt i So) is flagged', /Siła barku dwa dni z rzędu \(Pt i So\)/.test(await t('#tydzien-in')));
  await page.screenshot({ path: OUT + 'rd-04-tydzien.png', fullPage: true });

  // 5) zapis: to, co aplikacja zapisała, otwarte od nowa daje ten sam plan dnia. Nowa karta z zapisanym stanem, nie przeładowanie:
  // w CI (13.12.2026) przeładowanie po długim teście gubiło localStorage kontekstu testowego (trzymany w pamięci), aplikacja nic nie traciła.
  const end = await st();
  await o.ctx.close();
  {
    const r = await open(b, { time: new Date(2026, 11, 3, 18, 0), seed: end });
    await go(r.page, 'tydzien');
    const why = 'rows ' + [await rows(r.page, THU).count(), await rows(r.page, FRI).count(), await rows(r.page, SAT).count()] + ' | rdays ' + JSON.stringify(end && end.rdays);
    ok('5 saved and opened again: Thursday light + calf, Friday strength + calf, Saturday strength', (await rows(r.page, THU).count()) === 2 && (await rows(r.page, FRI).count()) === 2 &&
      (await rows(r.page, SAT).count()) === 1 && /Bark: siła/.test(await r.t(`#wk-${SAT}`)), why);
    await r.ctx.close();
  }

  // 6) 320 px i ciemny motyw: Dziś i Tydzień z otwartym menu i listą Dodaj
  for (const [name, c] of [['small', { viewport: { width: 320, height: 640 } }], ['dark', { colorScheme: 'dark' }]]) {
    const a = await open(b, { time: new Date(2026, 11, 3, 18, 0), ctx: c, seed: end });
    ok('6 ' + name + ': Dziś fits', !(await wide(a.page)));
    await a.page.screenshot({ path: OUT + 'rd-2x-' + name + '-dzis.png', fullPage: true });
    await go(a.page, 'tydzien');
    await tap(a.page, `#wk-${FRI} [data-act="wk-open"][data-s="lydka"]`);
    await tap(a.page, `[data-act="wk-move"][data-d="${FRI}"][data-s="lydka"]`);
    await tap(a.page, `[data-act="wk-add"][data-d="${SAT}"]`);
    ok('6 ' + name + ': Tydzień with menus fits', !(await wide(a.page)) && (await a.page.isVisible(`[data-act="r-add"][data-d="${SAT}"][data-s="lekki"]`)));
    await a.page.screenshot({ path: OUT + 'rd-2x-' + name + '-tydzien.png', fullPage: true });
    await a.ctx.close();
  }
  await b.close();
  finish(errors);
})().catch(e => { console.log('FAIL test crashed | ' + e.stack); process.exitCode = 1; process.exit(1); });
