// Motyw: przycisk w nagłówku (jasny ↔ ciemny) i Ustawienia → Wygląd (jak w telefonie, jasny, ciemny).
// Najpierw skrypt z <head> w Node (bez mignięcia złych kolorów, skrót w CSP), potem Playwright: telefon jasny i ciemny,
// zapis po przeładowaniu, pasek telefonu (theme-color), odtwarzacz zawsze ciemny, nagłówek na 320 px. Ekrany: shots/th-*.png
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');
const { check, finish, built, ignorable, OUT, WEB, KEY, ROOT, go } = require('./check');
const APP = built(WEB);
const errors = [];
const TKEY = 'treningownia-motyw';
const LIGHT = '#F2F3F1', DARK = '#0B0C0E';

// ---------- 1) skrypt w <head>, w Node ----------
const html = fs.readFileSync(path.join(ROOT, WEB), 'utf8');
const head = html.slice(0, html.indexOf('</head>'));
const m = head.match(/<script>([^<]*)<\/script>/);
const js = m ? m[1] : '';
check('1 head: one small script reads the saved theme before the page draws', !!js && /treningownia-motyw/.test(js) && head.indexOf('<script>') > head.indexOf('name="theme-color"'));
const csp = (head.match(/Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
check('1 head: the script is allowed by the CSP (its sha256 is listed)', csp.indexOf("'sha256-" + crypto.createHash('sha256').update(js, 'utf8').digest('base64') + "'") >= 0);
function runHead(saved, broken) {
  const attrs = {}, metas = [{ c: LIGHT }, { c: DARK }];
  const doc = {
    documentElement: { setAttribute: (k, v) => { attrs[k] = v; } },
    querySelectorAll: () => metas.map(x => ({ setAttribute: (k, v) => { if (k === 'content') x.c = v; } }))
  };
  const ls = { getItem: () => { if (broken) throw new Error('blocked'); return saved; } };
  new Function('document', 'localStorage', js)(doc, ls); // eslint-disable-line no-new-func
  return { theme: attrs['data-theme'], metas: metas.map(x => x.c) };
}
const hd = runHead('dark'), hl = runHead('light'), ha = runHead(null), hx = runHead('auto'), hb = runHead('dark', true), hj = runHead('constructor');
check('1 head: saved dark → data-theme dark and a dark phone bar', hd.theme === 'dark' && hd.metas.join() === DARK + ',' + DARK, JSON.stringify(hd));
check('1 head: saved light → data-theme light and a light phone bar', hl.theme === 'light' && hl.metas.join() === LIGHT + ',' + LIGHT, JSON.stringify(hl));
check('1 head: nothing saved, auto or junk → the phone decides, nothing changed', [ha, hx, hj].every(r => r.theme === undefined && r.metas.join() === LIGHT + ',' + DARK));
check('1 head: blocked storage does not break the page', hb.theme === undefined);

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: o.scheme || 'light' }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', x => { if (x.type() === 'error' && !ignorable(x.text())) errors.push(x.text()); });
  await page.clock.install({ time: new Date(2026, 11, 13, 9, 0) });
  await page.addInitScript(() => { window.__NO_LEVELUP = true; });
  if (o.seed) await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify(o.seed)]);
  await page.goto(APP);
  await page.clock.runFor(300);
  return { ctx, page };
}
const look = page => page.evaluate(tk => {
  const btn = document.getElementById('theme-btn');
  const shown = q => { const e = btn.querySelector(q); return !!e && getComputedStyle(e).display !== 'none'; };
  return {
    theme: document.documentElement.getAttribute('data-theme'),
    pressed: btn.getAttribute('aria-pressed'),
    moon: shown('.th-moon'), sun: shown('.th-sun'),
    bg: getComputedStyle(document.body).backgroundColor,
    metas: Array.from(document.querySelectorAll('meta[name="theme-color"]')).map(x => x.getAttribute('content')).join(),
    saved: localStorage.getItem(tk),
    radio: (document.querySelector('input[name="motyw"]:checked') || {}).value || null
  };
}, TKEY);
const BG_L = 'rgb(242, 243, 241)', BG_D = 'rgb(11, 12, 14)';
const tap = async (page, q) => { await page.click(q); await page.clock.runFor(200); };

(async () => {
  const b = await chromium.launch();
  const ok = check;

  // ---------- 2) jasny telefon: przycisk włącza ciemny ----------
  let { ctx, page } = await open(b, {});
  let s = await look(page);
  ok('2 light phone: follows the phone, moon on the button, not pressed', s.theme === null && s.pressed === 'false' && s.moon && !s.sun && s.bg === BG_L && s.saved === null, JSON.stringify(s));
  ok('2 the button is a real labelled button, 44 px', await page.evaluate(() => { const e = document.getElementById('theme-btn'), r = e.getBoundingClientRect(); return e.tagName === 'BUTTON' && e.type === 'button' && e.getAttribute('aria-label') === 'Ciemny motyw' && r.width >= 44 && r.height >= 44; }));
  await tap(page, '#theme-btn');
  s = await look(page);
  ok('2 tap: dark at once, sun on the button, pressed, saved on this phone', s.theme === 'dark' && s.pressed === 'true' && s.sun && !s.moon && s.bg === BG_D && s.saved === 'dark', JSON.stringify(s));
  ok('2 tap: the phone bar turns dark too', s.metas === DARK + ',' + DARK, s.metas);
  ok('2 the app state is not touched (the theme stays outside the backup)', !/motyw|theme/.test((await page.evaluate(k => localStorage.getItem(k), KEY)) || ''));
  await page.screenshot({ path: OUT + 'th-01-dark-dzis.png' });

  // ---------- 3) po przeładowaniu zostaje ciemny ----------
  await page.reload(); await page.clock.runFor(300);
  s = await look(page);
  ok('3 reload: still dark, button still pressed', s.theme === 'dark' && s.pressed === 'true' && s.bg === BG_D, JSON.stringify(s));
  ok('3 the player stays dark in any theme', await page.evaluate(() => getComputedStyle(document.querySelector('.player')).getPropertyValue('--bg').trim().toUpperCase() === '#0B0C0E'));

  // ---------- 4) Ustawienia → Wygląd ----------
  await go(page, 'wiecej');
  ok('4 Więcej: Ustawienia mention the look', /wygląd/.test(await page.textContent('#wiecej-in')));
  await go(page, 'ustawienia');
  s = await look(page);
  ok('4 Ustawienia: Wygląd with three choices, Ciemny checked', /Wygląd/.test(await page.textContent('#ustawienia-in')) && (await page.locator('input[name="motyw"]').count()) === 3 && s.radio === 'dark', JSON.stringify(s));
  await page.check('input[name="motyw"][value="auto"]'); await page.clock.runFor(200);
  s = await look(page);
  ok('4 Jak w telefonie: back to the phone theme (light), nothing saved, own bar colours', s.theme === null && s.pressed === 'false' && s.bg === BG_L && s.saved === null && s.metas === LIGHT + ',' + DARK, JSON.stringify(s));
  await page.screenshot({ path: OUT + 'th-02-ustawienia.png', fullPage: true });
  await page.check('input[name="motyw"][value="dark"]'); await page.clock.runFor(200);
  s = await look(page);
  ok('4 Ciemny: dark and saved', s.theme === 'dark' && s.saved === 'dark' && s.bg === BG_D, JSON.stringify(s));
  await tap(page, '#theme-btn');
  s = await look(page);
  ok('4 header button on Ustawienia: light, and Jasny gets checked there', s.theme === 'light' && s.saved === 'light' && s.radio === 'light' && s.pressed === 'false' && s.metas === LIGHT + ',' + LIGHT, JSON.stringify(s));
  ok('4 the player stays dark in the light theme too', await page.evaluate(() => getComputedStyle(document.querySelector('.player')).getPropertyValue('--bg').trim().toUpperCase() === '#0B0C0E'));
  await ctx.close();

  // ---------- 5) ciemny telefon: przycisk włącza jasny; zmiana w telefonie przy „jak w telefonie” ----------
  ({ ctx, page } = await open(b, { scheme: 'dark' }));
  s = await look(page);
  ok('5 dark phone: follows the phone, sun on the button, pressed', s.theme === null && s.pressed === 'true' && s.sun && s.bg === BG_D, JSON.stringify(s));
  await page.emulateMedia({ colorScheme: 'light' }); await page.clock.runFor(100);
  await page.waitForFunction(() => document.getElementById('theme-btn').getAttribute('aria-pressed') === 'false', null, { polling: 50, timeout: 3000 }).catch(() => {}); // zdarzenie zmiany przychodzi z następną klatką
  s = await look(page);
  ok('5 the phone switches to light: the app and the button follow', s.theme === null && s.pressed === 'false' && s.moon && s.bg === BG_L, JSON.stringify(s));
  await page.emulateMedia({ colorScheme: 'dark' }); await page.clock.runFor(100);
  await tap(page, '#theme-btn');
  s = await look(page);
  ok('5 tap on a dark phone: light, saved', s.theme === 'light' && s.pressed === 'false' && s.moon && s.bg === BG_L && s.saved === 'light', JSON.stringify(s));
  await page.screenshot({ path: OUT + 'th-03-light-on-dark-phone.png' });
  await ctx.close();

  // ---------- 6) nagłówek na 320 px z szerokimi znacznikami: wszystko się mieści ----------
  const seed = { v: 3, epoch: 0, start: '2026-11-01', phase: 2, phaseStart: '2026-11-25', updated: 10, climbBase: '7b+', runBase: 6 };
  for (const scheme of ['light', 'dark']) {
    ({ ctx, page } = await open(b, { w: 320, scheme, seed }));
    const fit = await page.evaluate(() => {
      const r = q => document.querySelector(q).getBoundingClientRect();
      const chip = r('#hdr-prog .hp'), btn = r('#theme-btn'), logo = r('.brand-ico');
      return { wide: document.documentElement.scrollWidth > innerWidth, inside: btn.right <= innerWidth - 8, apart: chip.right <= btn.left && logo.right <= chip.left, txt: document.getElementById('hdr-prog').textContent };
    });
    ok('6 320 px ' + scheme + ': logo, wide level tags and the button fit side by side', !fit.wide && fit.inside && fit.apart && /Półmar/.test(fit.txt), JSON.stringify(fit));
    await page.screenshot({ path: OUT + 'th-04-320-' + scheme + '.png' });
    await ctx.close();
  }

  await b.close();
  finish(errors);
})().catch(e => { console.log('FAIL crashed | ' + (e && e.stack || e)); process.exitCode = 1; });
