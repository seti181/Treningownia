// Playwright: rehabilitacja łydki na telefonie. Czwartek 3.12: wybór nogi na Dziś, sesja barku i zaraz po niej łydka, piątek: poranne
// pytanie i marsz zamiast biegu, strona łydki, poziomy, sprawdzian i powrót do biegania; 320 px i ciemny motyw.
// Ekrany: shots/l-*.png
const { chromium } = require('playwright');
const { check, finish, built, ignorable, OUT, WEB, KEY, go } = require('./check');
const APP = built(WEB);
const errors = [];
const seed0 = { v: 3, epoch: 0, start: '2026-11-01', phase: 2, phaseStart: '2026-11-25', updated: 10, log: { '2026-12-02': { sila: { done: true, at: 5, dur: 2800, pain: 1, label: 'Trening' } } }, morning: { '2026-12-03': 'green' } };

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }, o.ctx || {}));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: o.time });
  await page.addInitScript(() => { window.__NO_LEVELUP = true; });
  if (o.seed) await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify(o.seed)]);
  await page.goto(APP + (o.hash || ''));
  await page.clock.runFor(300);
  return { ctx, page, t: async q => ((await page.textContent(q)) || '').replace(/\s+/g, ' ').trim(), st: () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY) };
}
const wide = page => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
const toDone = async page => { let n = 0; while (!(await page.isVisible('#pl-done')) && n++ < 150) await page.click('[data-pl="next"]'); };

(async () => {
  const b = await chromium.launch();
  let o = await open(b, { time: new Date(2026, 11, 3, 18, 0), seed: seed0 });
  let { page, t, st } = o;
  const ok = check;

  // 1) start: pytanie na Dziś, jedno dotknięcie
  ok('1 Dziś asks once which leg', /Kontuzja łydki\? Która noga\?/.test(await t('#calf-start')) && !(await page.isVisible('[data-act="start"][data-s="lydka"]')));
  await page.screenshot({ path: OUT + 'l-01-start.png', fullPage: true });
  await page.click('[data-act="calf-start"][data-v="l"]'); await page.clock.runFor(200);
  let s = await st();
  ok('1 one tap: rehab starts today, the question is gone', s.calf.side === 'l' && s.calf.start === '2026-12-03' && !(await page.isVisible('#calf-start')) && /biegi zamienione na marsze/i.test(await t('#toast')), JSON.stringify(s.calf));
  ok('1 heading and cards: shoulder session, then the calf', /Rehabilitacja barku i łydki/.test(await t('#dzis-in')) && /Zaraz po niej łydka, ok\. 15 min/.test(await t('#dzis-in .sess:has([data-s="lekki"])')) && /Poziom 1: obie nogi, podłoga/.test(await t('#dzis-in .sess:has([data-s="lydka"])')), await t('#dzis-in .sess:has([data-s="lydka"])'));
  ok('1 the training section says why there are marches', /Łydka · marsze zamiast biegów/.test(await t('#dzis-in')));
  await page.screenshot({ path: OUT + 'l-02-dzis.png', fullPage: true });

  // 2) sesja barku, a zaraz po niej łydka
  await page.click('[data-act="start"][data-s="lekki"]'); await page.clock.runFor(300);
  await toDone(page);
  ok('2 after the shoulder: rate the shoulder, then one button to the calf', /Jaki był najmocniejszy ból/.test(await t('#dn-q')) && (await t('#dn-calf')) === 'Dalej: łydka, ok. 15 min' && (await page.isVisible('#dn-calf')));
  await page.click('[data-pain="1"]'); await page.clock.runFor(100);
  await page.screenshot({ path: OUT + 'l-03-bark-koniec.png', fullPage: true });
  await page.click('#dn-calf'); await page.clock.runFor(300);
  ok('2 the calf session runs in the same player', (await page.isVisible('#pl-body')) && (await t('#pl-name')) === 'Wspięcia na palce' && (await t('#pl-ex')) === 'Ćwiczenie 1 z 3', await t('#pl-name'));
  await page.click('[data-pl="next"]'); await page.clock.runFor(300);
  ok('2 15 repetitions counted from 0, slow, close-up figure', (await t('#pl-time')) === '0' && (await t('#pl-unit')) === 'z 15' && (await t('#pl-tempo-t')) === 'Wolno' && (await page.locator('#pl-svg .bd').count()) > 5, await t('#pl-time') + ' ' + await t('#pl-unit'));
  await page.screenshot({ path: OUT + 'l-04-player.png' });
  await toDone(page);
  ok('2 the question is about the calf, no second calf button', (await t('#dn-q')) === 'Jak mocno bolała łydka?' && !(await page.isVisible('#dn-calf')) && /jak łydka po treningu/.test(await t('#dn-saved')));
  await page.click('[data-pain="2"]'); await page.clock.runFor(200);
  ok('2 counts towards the next level: 1 of 3', /Dobre treningi z rzędu: 1 z 3/.test(await t('#dn-msg-t')) && (await t('#dn-gain')) === '+8', await t('#dn-msg-t') + ' ' + await t('#dn-gain'));
  await page.screenshot({ path: OUT + 'l-05-lydka-koniec.png', fullPage: true });
  await page.click('[data-pl="close"]'); await page.clock.runFor(300);
  s = await st();
  ok('2 both sessions logged with their own pain', s.log['2026-12-03'].lekki.pain === 1 && s.log['2026-12-03'].lydka.pain === 2 && !s.log['2026-12-03'].lydka.partial);
  ok('2 both cards done on Dziś', (await page.locator('#dzis-in .sess.is-done').count()) === 2);

  // 3) tydzień, biblioteka, strona łydki
  await go(page, 'tydzien');
  ok('3 planner: Friday is a long march, Wednesday still a run', /Długi marsz/.test(await t('#wk-2026-12-04')) && !/bieg/i.test((await t('#wk-2026-12-04')).replace('Rozciąganie po biegu', '')) && /Bieg spokojny/.test(await t('#wk-2026-12-02')) && /Biegi i marsze 0\/3/.test(await t('.wk-sum')), await t('#wk-2026-12-04'));
  ok('3 planner: Saturday has its own rows for the shoulder and the calf', (await page.locator('#wk-2026-12-05 .wk-rehab').count()) === 2 && /Bark: lekki dzień/.test(await t('#wk-2026-12-05')) && /Łydka ?Poziom 1/.test(await t('#wk-2026-12-05')), await t('#wk-2026-12-05'));
  await page.screenshot({ path: OUT + 'l-06-tydzien.png', fullPage: true });
  await go(page, 'bloki');
  ok('3 library: march blocks, HIIT waits for the calf', /Marsz ?ok\. 40 min · \+10 pkt/.test(await t('#bloki-in')) && /HIIT wróci po rehabilitacji łydki/.test(await t('#bloki-in')) && !/HIIT: Tabata/.test(await t('#bloki-in')));
  await page.screenshot({ path: OUT + 'l-07-bloki.png', fullPage: true });
  await go(page, 'lydka');
  ok('3 calf page: level, count, leg, checks locked until level 7', /Poziom 1 z 7: obie nogi, podłoga/.test(await t('#lydka-in .status')) && /1 z 3/.test(await t('#lydka-in .status')) && /lewa/.test(await t('#lydka-in .status')) && (await page.isDisabled('[data-act="calf-check"] >> nth=0')) && (await page.isDisabled('[data-act="calf-run"]')), await t('#lydka-in .status'));
  await page.screenshot({ path: OUT + 'l-08-lydka.png', fullPage: true });

  // 4) piątek rano: pytanie o łydkę, marsz z oceną bólu łydki
  // nowa karta z zegarem na piątek i tym samym stanem (setFixedTime z przeładowaniem bywał niestabilny: strona zostawała w czwartku)
  const thu = await st();
  await o.ctx.close();
  o = await open(b, { time: new Date(2026, 11, 4, 8, 0), seed: thu });
  ({ page, t, st } = o);
  await go(page, 'dzis');
  ok('4 Friday: two morning questions, shoulder and calf', /Jak bark dziś rano/.test(await t('#dzis-in')) && /Jak łydka dziś rano/.test(await t('#dzis-in')));
  await page.click('[data-act="calf-am"][data-v="ok"]'); await page.clock.runFor(200);
  ok('4 answered: +2, the calf question is gone, the shoulder one stays', /\+2 pkt/.test(await t('#toast')) && !/Jak łydka dziś rano/.test(await t('#dzis-in')) && /Jak bark dziś rano/.test(await t('#dzis-in')), await t('#toast'));
  const card = '#dzis-in .blk >> nth=0';
  ok('4 long march on Dziś with the calf rule', /Długi marsz/.test(await t(card)) && /Łydka: ból najwyżej 3\/10 i bez utykania/.test(await t(card)) && /\+12 pkt/.test(await t(card)), await t(card));
  await page.screenshot({ path: OUT + 'l-09-piatek.png', fullPage: true });
  await page.click('#dzis-in .blk [data-act="b-start"] >> nth=0'); await page.clock.runFor(300);
  await page.click('[data-pl="next"]'); await page.clock.runFor(200);
  ok('4 march in the player', (await t('#pl-state')) === 'Marsz' && (await t('#pl-name')) === 'Marsz');
  await toDone(page);
  await page.click('[data-pain="4"]'); await page.clock.runFor(200);
  ok('4 pain goes to the calf, not the shoulder', (await t('#dn-q')) === 'Jak mocno bolała łydka?' && /krócej i wolniej/.test(await t('#dn-msg-t')) && (await st()).blog['2026-12-04']['p0-marsz-dlugi'].cp === 4 && (await st()).blog['2026-12-04']['p0-marsz-dlugi'].pain == null);
  await page.click('#dn-runlog'); await page.clock.runFor(200);
  ok('4 log form: distance, time and calf pain', (await page.isVisible('#lg-km')) && /Ból łydki w trakcie/.test(await t('#wpis-in')) && !/Ból barku/.test(await t('#wpis-in')) && (await page.getAttribute('[data-v="cp:4"]', 'aria-pressed')) === 'true');
  await page.fill('#lg-km', '5'); await page.fill('#lg-time', '55:00'); await page.click('[data-act="lg-save"]'); await page.clock.runFor(200);
  ok('4 saved on the card', /5 km · 55:00 · 11:00\/km · łydka 4\/10/.test(await t('#dzis-in .blk.is-done')), await t('#dzis-in .blk.is-done'));
  await go(page, 'dziennik');
  ok('4 journal: march, calf morning, calf session', /Długi marsz ?Marsz/.test(await t('#dziennik-in')) && /łydka jak zwykle/.test(await t('#dziennik-in')) && /Łydka/.test(await t('#dziennik-in .jr-day >> nth=1')));
  await page.screenshot({ path: OUT + 'l-10-dziennik.png', fullPage: true });

  // 5) poziom ręcznie, sprawdzian, marszobieg, koniec
  await go(page, 'lydka');
  await page.selectOption('#calf-lv', '7'); await page.click('[data-act="calf-set"]'); await page.clock.runFor(200);
  ok('5 level 7 by hand opens the checks', /Poziom 7 z 7/.test(await t('#lydka-in .status')) && !(await page.isDisabled('[data-act="calf-check"] >> nth=0')) && (await page.isDisabled('[data-act="calf-run"]')));
  for (let i = 0; i < 5; i++) { await page.check('[data-act="calf-check"][data-i="' + i + '"]'); await page.clock.runFor(100); }
  ok('5 five checks: the button opens, the focus stays on the last box', !(await page.isDisabled('[data-act="calf-run"]')) && (await page.evaluate(() => document.activeElement.dataset.i)) === '4');
  await page.locator('#calf-checks').screenshot({ path: OUT + 'l-11-sprawdzian.png' });
  await page.click('[data-act="calf-run"]'); await page.clock.runFor(200);
  ok('5 back to running: walk-jog, step 1 of 3', /8 × 1 min truchtu i 2 min marszu/.test(await t('#lydka-in')) && /krok 1 z 3/.test(await t('#lydka-in')));
  await page.screenshot({ path: OUT + 'l-12-powrot.png', fullPage: true });
  await go(page, 'tydzien'); await page.click('[data-act="wk-next"]'); await page.clock.runFor(100);
  ok('5 next week: walk-jogs instead of runs', /Marszobieg/.test(await t('#wk-2026-12-07')) && /Marszobieg/.test(await t('#wk-2026-12-11')));
  await go(page, 'lydka');
  await page.click('[data-act="calf-ask"]'); await page.clock.runFor(100);
  ok('5 ending asks first, focus on the answer', (await page.isVisible('#calf-end .confirm')) && (await page.evaluate(() => document.activeElement.dataset.act)) === 'calf-end');
  await page.click('[data-act="calf-end"]'); await page.clock.runFor(200);
  ok('5 ended: can be started again, runs are back', /Rehabilitacja łydki zakończona 4 grudnia/.test(await t('#lydka-in')) && (await page.isVisible('[data-act="calf-start"]')));
  await go(page, 'tydzien');
  ok('5 next week has its runs again', /Bieg spokojny/.test(await t('#wk-2026-12-07')) && !/Łydka/.test(await t('#wk-2026-12-08')));
  await o.ctx.close();

  // 6) atlas: kategoria Łydka
  {
    const a = await open(b, { time: new Date(2026, 11, 3, 18, 0), hash: '#ruchy-lydka' });
    await a.page.clock.runFor(600);
    ok('6 atlas: the calf section has 12 cards', (await a.page.locator('#ruchy-lydka .card').count()) === 12 && (await a.page.isVisible('#ruchy-lydka')));
    await a.page.locator('#ruchy-lydka').screenshot({ path: OUT + 'l-13-atlas.png' });
    await a.page.click('[data-ex="lydka-1s"]'); await a.page.clock.runFor(300);
    ok('6 try one from the atlas: the pain question is about the calf', (await a.t('#pl-name')) === 'Wspięcia na jednej nodze, na stopniu');
    await a.page.click('[data-pl="exit"]'); await a.page.click('[data-pl="finish"]'); await a.page.clock.runFor(100);
    ok('6 single exercise: nothing logged, calf question', (await a.t('#dn-q')) === 'Jak mocno bolała łydka?' && (await a.st()) === null);
    await a.ctx.close();
  }
  // 7) „Nie potrzebuję”: karta znika na stałe
  {
    const a = await open(b, { time: new Date(2026, 11, 3, 18, 0), seed: seed0 });
    await a.page.click('[data-act="calf-no"]'); await a.page.clock.runFor(200);
    await a.page.reload(); await a.page.clock.runFor(300);
    ok('7 dismissed: the question does not come back, runs stay', !(await a.page.isVisible('#calf-start')) && (await a.st()).calf.start === null && (await a.page.isVisible('[data-act="start"][data-s="lekki"]')));
    await a.ctx.close();
  }
  // 8) 320 px i ciemny motyw
  const run = JSON.parse(JSON.stringify(seed0));
  run.calf = { side: 'l', start: '2026-11-20', run: null, end: null, step: 4, since: 1, t0: 1, checks: [], am: {}, at: 5 };
  run.log['2026-12-01'] = { lydka: { done: true, at: 9, dur: 900, pain: 2, label: 'Łydka' } };
  for (const [name, c] of [['small', { viewport: { width: 320, height: 640 } }], ['dark', { colorScheme: 'dark' }]]) {
    const a = await open(b, { time: new Date(2026, 11, 3, 18, 0), ctx: c, seed: name === 'small' ? run : run });
    for (const pg of ['dzis', 'tydzien', 'lydka', 'bloki', 'wiecej', 'postep']) {
      await go(a.page, pg);
      ok('8 ' + name + ': ' + pg + ' fits', !(await wide(a.page)));
      if (pg !== 'bloki' && pg !== 'postep') await a.page.screenshot({ path: OUT + 'l-2x-' + name + '-' + pg + '.png', fullPage: true });
    }
    await go(a.page, 'dzis');
    await a.page.click('[data-act="start"][data-s="lydka"]'); await a.page.clock.runFor(300);
    await a.page.click('[data-pl="next"]'); await a.page.clock.runFor(200);
    ok('8 ' + name + ': one-leg set in the player, sore leg first', /Lewa noga, potem prawa/.test(await a.t('#pl-note')), await a.t('#pl-note'));
    await a.page.screenshot({ path: OUT + 'l-2x-' + name + '-player.png' });
    await a.ctx.close();
  }
  await b.close();
  finish(errors);
})().catch(e => { console.log('FAIL test crashed | ' + e.stack); process.exitCode = 1; process.exit(1); });
