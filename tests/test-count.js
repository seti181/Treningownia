// Playwright: liczenie powtórzeń w tempie. Blok „Pompki” na dziś: licznik, tempo średnie (blok) → szybkie od następnego
// powtórzenia, „Koniec serii”, seria kończy się sama, zapis powtórzeń w dzienniku, tempo w edytorze bloku.
// Atlas: rehabilitacja zaczyna wolno, ćwiczenie na stronę liczy lewą, potem prawą; spacer (metry) bez liczenia.
// Ekrany: shots/cnt-*.png (390 i 320 px; odtwarzacz zawsze ciemny).
const { chromium } = require('playwright');
const { check, finish, built, ignorable, OUT, WEB, KEY, go } = require('./check');
const APP = built(WEB);
const errors = [];
const DAY = '2026-12-13';
const seed0 = {
  v: 3, epoch: 0, start: '2026-11-01', phase: 2, phaseStart: '2026-11-25', updated: 10,
  days: { [DAY]: { items: [{ k: 'a1', b: 'sila-pompki' }], at: 5 } }
};

async function open(b, o) {
  const ctx = await b.newContext({ viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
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
    sub: $('pl-sub').textContent, main: $('pl-main').textContent, count: document.getElementById('player').classList.contains('is-count'),
    tempo: $('pl-tempo').hidden ? null : $('pl-tempo-t').textContent, tempoLabel: $('pl-tempo').getAttribute('aria-label')
  };
});
const tap = async (page, q, ms) => { await page.click(q); await page.clock.runFor(ms == null ? 100 : ms); };

(async () => {
  const b = await chromium.launch();
  const ok = check;

  // ---------- 1) blok: licznik w tempie średnim ----------
  let o = await open(b, {});
  let { page, t, st } = o;
  await tap(page, '[data-act="b-start"][data-k="a1"]');
  await tap(page, '[data-pl="next"]'); // rozgrzewka (czas)
  await tap(page, '[data-pl="next"]'); // przygotowanie do pompek
  await tap(page, '[data-pl="next"]'); // seria 1
  let p = await pl(page);
  ok('1 reps set: counter from 0 to the top of the range, tempo button, "Koniec serii"', p.count && p.time === '0' && p.unit === 'z 12' && p.main === 'Koniec serii' && p.tempo === 'Średnio' && /Liczenie za chwilę/.test(p.sub), JSON.stringify(p));
  ok('1 the tempo button is a labelled button', /^Tempo powtórzeń: średnio\. Zmień$/.test(p.tempoLabel || ''), p.tempoLabel);
  await page.clock.runFor(2000 + 3 * 4000 + 100);
  p = await pl(page);
  ok('1 medium: 4 s a rep, 3 reps after 2 + 12 s', p.time === '3' && /Średnio · 4 s na powtórzenie/.test(p.sub), JSON.stringify(p));
  await page.screenshot({ path: OUT + 'cnt-01-liczenie.png' });

  // ---------- 2) tempo szybkie od następnego powtórzenia ----------
  await tap(page, '#pl-tempo', 0);
  p = await pl(page);
  ok('2 tap: Szybko from the next rep, announced, kept for the exercise', p.tempo === 'Szybko' && p.sub === 'Szybko od następnego powtórzenia' && /szybko/.test(await t('#pl-live')) && (await st()).tempo['pompka-klasyczna'].v === 'f', JSON.stringify(p));
  await page.clock.runFor(3900); // koniec 4. powtórzenia w starym tempie
  await page.clock.runFor(4500); // potem 2 s na powtórzenie
  p = await pl(page);
  ok('2 the rep in progress ends at the old pace, then 2 s a rep', p.time === '6' && /Szybko · 2 s na powtórzenie/.test(p.sub), JSON.stringify(p));
  await tap(page, '[data-pl="main"]');
  p = await pl(page);
  ok('2 "Koniec serii": the set ends early, rest starts', p.state === 'Przerwa' && !p.count, JSON.stringify(p));

  // ---------- 3) seria kończy się sama po ostatnim powtórzeniu ----------
  await tap(page, '[data-pl="next"]'); // seria 2
  await page.clock.runFor(2000 + 12 * 2000 - 1000);
  p = await pl(page);
  ok('3 fast is kept for the next set: 11 of 12 after 2 + 23 s', p.time === '11' && p.count && p.tempo === 'Szybko', JSON.stringify(p));
  await page.clock.runFor(1000 + 1000);
  p = await pl(page);
  ok('3 after the last rep and a moment to hear it: rest', p.state === 'Przerwa', JSON.stringify(p));

  // ---------- 3b) pauza w przerwie, potem „Dalej”: liczenie czeka na „Wznów” ----------
  await tap(page, '[data-pl="main"]');
  await tap(page, '[data-pl="next"]');
  await page.clock.runFor(5000);
  p = await pl(page);
  ok('3 paused into a counted set: "Wznów", the count waits', p.main === 'Wznów' && p.time === '0' && p.count, JSON.stringify(p));
  await tap(page, '[data-pl="main"]');
  await page.clock.runFor(2000 + 2 * 2000 + 100);
  p = await pl(page);
  ok('3 "Wznów": counting starts, 2 reps', p.main === 'Koniec serii' && p.time === '2', JSON.stringify(p));

  // ---------- 4) zapis: trening przerwany w trakcie serii ----------
  await tap(page, '[data-pl="exit"]');
  await tap(page, '[data-pl="finish"]');
  const REPS = JSON.stringify([{ ex: 'pompka-klasyczna', n: [6, 12, 2, null] }]);
  const e = (await st()).blog[DAY].a1;
  ok('4 entry: counted reps per set (the interrupted set too), null for a set not done, nothing for an exercise not reached', e && JSON.stringify(e.reps) === REPS, JSON.stringify(e && e.reps));
  await tap(page, '[data-pl="close"]');
  await go(page, 'dziennik');
  ok('4 Dziennik shows them: "6, 12, 2, –"', /Pompka 6, 12, 2, –/.test(await t('#dziennik-in')) && !/łopatek –/.test(await t('#dziennik-in')), (await t('#dziennik-in')).slice(0, 300));
  // poprawienie wpisu (wysiłek) zostawia policzone powtórzenia
  await go(page, 'dzis');
  await tap(page, '#dzis-in [data-act="b-log"][data-k="a1"]', 200);
  await tap(page, '[data-act="lg-set"][data-v="rpe:6"]');
  await tap(page, '[data-act="lg-save"]', 200);
  const e2 = (await st()).blog[DAY].a1;
  ok('4 editing the entry (effort 6) keeps the counted reps', e2.rpe === 6 && JSON.stringify(e2.reps) === REPS, JSON.stringify(e2));

  // ---------- 5) edytor: tempo na ćwiczenie ----------
  await go(page, 'bloki');
  await tap(page, '[data-act="bl-edit"][data-v="sila-pompki"]', 200);
  const sel = await page.evaluate(() => Array.from(document.querySelectorAll('select[data-f="tempo"]')).map(s => s.value));
  ok('5 editor: a tempo choice for each reps exercise, showing the saved one (pompki: Szybko, pompka plus: rehab default Wolno)', sel.join() === 'f,s', sel.join());
  await page.selectOption('select[data-f="tempo"][data-i="2"]', 'm');
  await tap(page, '[data-act="ed-save"]', 200);
  const tp = (await st()).tempo;
  ok('5 saved: pompka plus Średnio, pompki stay Szybko', tp['pompka-plus'] && tp['pompka-plus'].v === 'm' && tp['pompka-klasyczna'].v === 'f', JSON.stringify(tp));
  await o.ctx.close();

  // ---------- 6) Atlas: rehabilitacja wolno, strony po kolei ----------
  o = await open(b, {});
  ({ page, t, st } = o);
  await go(page, 'atlas');
  await tap(page, '[data-ex="wioslowanie"]');
  await tap(page, '[data-pl="next"]');
  p = await pl(page);
  ok('6 rehab exercise starts slow, left side first, "Zmień stronę"', p.tempo === 'Wolno' && /Lewa$/.test(p.set) && p.main === 'Zmień stronę', JSON.stringify(p));
  await page.clock.runFor(2000 + 2 * 6000 + 100);
  p = await pl(page);
  ok('6 slow: 6 s a rep, 2 reps after 2 + 12 s', p.time === '2' && /Wolno · 6 s na powtórzenie/.test(p.sub), JSON.stringify(p));
  await tap(page, '[data-pl="main"]');
  p = await pl(page);
  ok('6 "Zmień stronę": the right side, counter back to 0, then "Koniec serii"', /Prawa$/.test(p.set) && p.time === '0' && /Teraz: prawa/.test(p.sub) && p.main === 'Koniec serii' && p.count, JSON.stringify(p));
  await page.clock.runFor(3000 + 6000 + 100);
  p = await pl(page);
  ok('6 the right side counts after 3 s to switch', p.time === '1', JSON.stringify(p));
  await page.screenshot({ path: OUT + 'cnt-02-strony.png' });
  await tap(page, '[data-pl="exit"]');
  await tap(page, '[data-pl="quit"]');

  // spacer w metrach: bez liczenia, jak dotąd
  await tap(page, '[data-ex="spacer-farmera"]');
  await tap(page, '[data-pl="next"]');
  p = await pl(page);
  ok('6 a walk in metres is not counted: no counter, no tempo, "Seria zrobiona"', !p.count && p.tempo === null && p.main === 'Seria zrobiona', JSON.stringify(p));
  await tap(page, '[data-pl="exit"]');
  await tap(page, '[data-pl="quit"]');

  // łydka: własny rytm z planu (1 s w górę, 1 s na palcach, 3 s w dół)
  await tap(page, '[data-ex="lydka-2n"]');
  await tap(page, '[data-pl="next"]');
  await page.clock.runFor(2000 + 2 * 5000 + 100);
  p = await pl(page);
  ok('6 calf raise: its own slow rhythm, 5 s a rep', p.time === '2' && /Wolno · 5 s na powtórzenie/.test(p.sub), JSON.stringify(p));
  await tap(page, '[data-pl="exit"]');
  await tap(page, '[data-pl="quit"]');
  await o.ctx.close();

  // ---------- 7) 320 px: wiersz stanu z tempem się mieści ----------
  o = await open(b, { w: 320 });
  ({ page } = o);
  await tap(page, '[data-act="b-start"][data-k="a1"]');
  await tap(page, '[data-pl="next"]'); await tap(page, '[data-pl="next"]'); await tap(page, '[data-pl="next"]');
  await page.clock.runFor(2000 + 4000 + 100);
  const fit = await page.evaluate(() => {
    const r = q => document.querySelector(q).getBoundingClientRect(), pl = document.getElementById('player');
    const tb = r('#pl-tempo'), sg = r('#pl-state');
    return { wide: pl.scrollWidth > pl.clientWidth + 1, inside: tb.right <= innerWidth - 8 && tb.height >= 44, row: Math.abs((tb.top + tb.bottom) / 2 - (sg.top + sg.bottom) / 2) < 4 };
  });
  ok('7 320 px: the tempo button fits on the state row and is 44 px high', !fit.wide && fit.inside && fit.row, JSON.stringify(fit));
  await page.screenshot({ path: OUT + 'cnt-03-320.png' });
  await o.ctx.close();

  await b.close();
  finish(errors);
})().catch(e => { console.log('FAIL crashed | ' + (e && e.stack || e)); process.exitCode = 1; });
