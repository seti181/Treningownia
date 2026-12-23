// Aplikacja na Androida (docs/android.md): strona z dist/android/www pod tym samym adresem co w APK
// (https://appassets.androidplatform.net/), z udawanym mostem window.TreningowniaAndroid (jak MainActivity.Bridge).
// Sprawdza: nic nie idzie do sieci (krój z plików), CSP bez Google Fonts, bez service workera, wersja w Ustawieniach,
// głos Androida (także zgłoszony później), zapis kopii przez okno systemu i odpowiedź, gotowość strony (ready),
// kopia wczytana po starcie od nowa (opened), przycisk Wstecz,
// odtwarzacz (ekran włączony, mowa, wibracje, ciemne paski), motyw i tryb ciemny telefonu. Strona bez mostu nic z tego nie wystawia.
// Ze źródła MainActivity.java: podgląd strony tylko w wersji z --inspect, linki na zewnątrz tylko https i http.
// Ekrany: shots/and-*.png (390 i 320 px, jasny i ciemny).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { check, finish, ignorable, built, OUT, ROOT, WEB, go } = require('./check');
const WWW = path.join(ROOT, 'dist', 'android', 'www');
if (!fs.existsSync(path.join(WWW, 'index.html'))) { console.error('Missing dist/android/www/index.html. Run: npm run build'); process.exit(1); }
const HOST = 'https://appassets.androidplatform.net/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const errors = [];

// Udawany most: zapisuje wywołania w window.__calls; voice() oddaje window.__voice.
function fakeBridge(voice) {
  window.__calls = [];
  window.__voice = voice;
  const rec = (n, a) => { window.__calls.push([n].concat(Array.from(a))); };
  window.TreningowniaAndroid = {
    info() { rec('info', arguments); return JSON.stringify({ version: '2026.12.22-test', android: '15', sdk: 35 }); },
    voice() { rec('voice', arguments); return window.__voice === true; },
    speak() { rec('speak', arguments); },
    hush() { rec('hush', arguments); },
    vibrate() { rec('vibrate', arguments); },
    awake() { rec('awake', arguments); },
    bars() { rec('bars', arguments); },
    save() { rec('save', arguments); },
    ready() { rec('ready', arguments); }
  };
}

async function open(b, o) {
  const ctx = await b.newContext({ viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: o.scheme || 'light' });
  const requests = [];
  // jak MainActivity.asset(): pliki z dist/android/www pod adresem aplikacji; każdy inny adres jest błędem testu
  await ctx.route('**/*', async route => {
    const u = new URL(route.request().url());
    requests.push(u.href);
    if (u.origin + '/' !== HOST) return route.abort();
    let p = decodeURIComponent(u.pathname);
    if (p === '/') p = '/index.html';
    const f = path.join(WWW, path.normalize(p));
    if (!f.startsWith(WWW + path.sep) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date(2026, 11, 22, 9, 0) });
  await page.addInitScript(() => { window.__NO_LEVELUP = true; });
  await page.addInitScript(fakeBridge, !!o.voice);
  await page.goto(HOST + 'index.html');
  await page.clock.runFor(300);
  return {
    ctx, page, requests,
    calls: name => page.evaluate(n => window.__calls.filter(c => c[0] === n).map(c => c.slice(1)), name),
    clear: () => page.evaluate(() => { window.__calls.length = 0; }),
    back: () => page.evaluate(() => window.__appNative.back()),
    shown: () => page.evaluate(() => { const p = Array.from(document.querySelectorAll('main > .panel')).find(x => !x.hidden); return p ? p.id.replace('tab-', '') : ''; }),
    toast: async () => ((await page.textContent('#toast')) || '').trim()
  };
}

(async () => {
  const b = await chromium.launch();
  const ok = check;

  // ---------- 1) strona w aplikacji: bez sieci, krój z plików, CSP, bez service workera ----------
  let o = await open(b, { voice: false });
  let { page } = o;
  ok('1 the page loads from the app address and shows Dziś', (await page.isVisible('#dzis-in .sess')) && page.url() === HOST + 'index.html', page.url());
  const fonts = await page.evaluate(() => document.fonts.ready.then(() => Array.from(document.fonts).filter(f => /Archivo/.test(f.family) && f.status === 'loaded').length));
  ok('1 Archivo comes from the files in the app (fonts/*.woff2), loaded', fonts >= 1 && o.requests.some(u => /\/fonts\/archivo-latin(-ext)?\.woff2$/.test(u)), fonts + ' faces');
  ok('1 nothing goes outside the app address', o.requests.length > 1 && o.requests.every(u => u.startsWith(HOST)), o.requests.filter(u => !u.startsWith(HOST)).join(' '));
  const head = await page.evaluate(() => ({
    csp: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '',
    manifest: !!document.querySelector('link[rel="manifest"]'), gf: !!document.querySelector('link[href*="fonts.googleapis"]')
  }));
  ok('1 CSP: fonts only from the app, no Google Fonts, no inline handlers allowed', /font-src 'self'/.test(head.csp) && !/googleapis\.com\/css|gstatic|unsafe-hashes|worker-src|manifest-src/.test(head.csp) && /script-src 'sha256-/.test(head.csp), head.csp.replace(/'sha256-[^']+'/g, 'H'));
  ok('1 no manifest and no Google Fonts link in the page', !head.manifest && !head.gf);
  const sw = await page.evaluate(async () => (navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0));
  ok('1 no service worker in the app', sw === 0 && !o.requests.some(u => /sw\.js/.test(u)), sw + ' registrations');
  const api = await page.evaluate(() => window.__appNative && Object.isFrozen(window.__appNative) && Object.keys(window.__appNative).sort().join());
  ok('1 the answers from Android go to window.__appNative (back, night, opened, saved, voice)', api === 'back,night,opened,saved,voice', String(api));
  ok('1 the page tells Android once that it is ready (answers that waited come after that)', JSON.stringify(await o.calls('ready')) === '[[]]', JSON.stringify(await o.calls('ready')));
  ok('1 light phone, theme "jak w telefonie": light bars at the start', JSON.stringify((await o.calls('bars')).slice(-1)) === '[[false]]', JSON.stringify(await o.calls('bars')));

  // ---------- 2) Ustawienia: wersja, kopia tylko „Zapisz”, głos zgłoszony później ----------
  await go(page, 'ustawienia');
  const app = ((await page.textContent('#aplikacja')) || '').replace(/\s+/g, ' ');
  ok('2 settings: the app version from Android, no "install from Chrome" text', /Aplikacja na Androida, wersja 2026\.12\.22-test\./.test(app) && !/Chrome/.test(app), app);
  ok('2 backup: "Zapisz kopię" and "Wczytaj kopię", no "Wyślij kopię"', (await page.isVisible('[data-act="bk-save"]')) && (await page.isVisible('[data-act="bk-pick"]')) && !(await page.isVisible('[data-act="bk-share"]')));
  ok('2 no Polish voice yet: "Sygnały i głos" disabled', await page.isDisabled('input[name="snd"][value="voice"]'));
  await page.evaluate(() => { window.__voice = true; window.__appNative.voice(); });
  await page.clock.runFor(100);
  ok('2 Android reports the voice later: "Sygnały i głos" enabled, "polski głos telefonu"', !(await page.isDisabled('input[name="snd"][value="voice"]')) && /polski głos telefonu/.test(await page.textContent('#tab-ustawienia')));
  await page.screenshot({ path: OUT + 'and-01-ustawienia-390.png' });

  // zapis kopii: tekst kopii idzie do okna „Zapisz jako”, odpowiedź wraca przez __appNative.saved
  await o.clear();
  await page.click('[data-act="bk-save"]');
  await page.clock.runFor(100);
  const save = await o.calls('save');
  const okBackup = save.length === 1 && await page.evaluate(([n, t]) => /\.json$/.test(n) && !window.STORE.readBackup(t, window.PLAN.ymd(new Date())).error, save[0] || ['', '']);
  ok('2 "Zapisz kopię": one call with a .json name and a backup the app can read back', okBackup, JSON.stringify(save.map(c => [c[0], String(c[1]).length])));
  await page.evaluate(() => window.__appNative.saved(true, 'treningownia-kopia.json'));
  ok('2 saved → toast "Kopia zapisana: <name>"', (await o.toast()) === 'Kopia zapisana: treningownia-kopia.json', await o.toast());
  await page.evaluate(() => window.__appNative.saved(false, 'x.json'));
  ok('2 failed → toast "Nie udało się zapisać kopii."', (await o.toast()) === 'Nie udało się zapisać kopii.', await o.toast());
  await page.evaluate(() => window.__appNative.saved(null, 'x.json'));
  ok('2 cancelled → no new toast', (await o.toast()) === 'Nie udało się zapisać kopii.', await o.toast());

  // Wczytaj kopię, gdy Android zamknął aplikację przy otwartym oknie plików: po starcie od nowa treść przychodzi przez __appNative.opened
  await go(page, 'dzis');
  await page.evaluate(t => window.__appNative.opened(t), (save[0] || [])[1] || '');
  await page.clock.runFor(100);
  ok('2 a backup from Android after a restart → Ustawienia, "Wczytaj" to confirm', (await o.shown()) === 'ustawienia' && (await page.isVisible('[data-act="bk-apply"]')), await o.shown());
  await page.evaluate(() => window.__appNative.opened(null));
  ok('2 a file Android could not read → "Nie udało się odczytać pliku."', /Nie udało się odczytać pliku\./.test(await page.textContent('#tab-ustawienia')) && !(await page.isVisible('[data-act="bk-apply"]')));
  await page.evaluate(() => window.__appNative.opened('to nie kopia'));
  ok('2 another file → "To nie jest plik kopii (zły format)."', /To nie jest plik kopii \(zły format\)\./.test(await page.textContent('#tab-ustawienia')));

  // ---------- 3) przycisk Wstecz ----------
  let r = await o.back();
  ok('3 back from Ustawienia → Więcej', r === true && (await o.shown()) === 'wiecej', (await o.shown()));
  r = await o.back();
  ok('3 back from Więcej → Dziś', r === true && (await o.shown()) === 'dzis', (await o.shown()));
  r = await o.back();
  ok('3 back on Dziś → nothing to go back to (the app goes to the background)', r === false && (await o.shown()) === 'dzis');
  await go(page, 'tydzien');
  r = await o.back();
  ok('3 back from Tydzień → Dziś', r === true && (await o.shown()) === 'dzis', (await o.shown()));
  await go(page, 'atlas');
  r = await o.back();
  ok('3 back from the Atlas → Więcej', r === true && (await o.shown()) === 'wiecej', (await o.shown()));
  await page.evaluate(() => { document.getElementById('lvup').hidden = false; });
  r = await o.back();
  ok('3 back closes the level-up window first', r === true && (await page.isHidden('#lvup')) && (await o.shown()) === 'wiecej');

  // ---------- 4) odtwarzacz: ekran, mowa, wibracje, paski, Wstecz ----------
  await go(page, 'atlas');
  await o.clear();
  await page.click('#tab-atlas .card-go[data-ex]');
  await page.clock.runFor(300);
  ok('4 the player keeps the screen on', JSON.stringify(await o.calls('awake')) === '[[true]]', JSON.stringify(await o.calls('awake')));
  ok('4 the player turns the phone bars dark', JSON.stringify((await o.calls('bars')).slice(-1)) === '[[true]]', JSON.stringify(await o.calls('bars')));
  const said = await o.calls('speak');
  ok('4 Android speaks the start in Polish (rate 1.05)', said.length >= 1 && /^Zaczynamy\. /.test(said[0][0]) && said[0][1] === 1.05, JSON.stringify(said));
  await page.click('[data-pl="next"]');
  await page.clock.runFor(300);
  ok('4 work starts: Android vibrates 260 ms', (await o.calls('vibrate')).some(c => c[0] === '260'), JSON.stringify(await o.calls('vibrate')));
  r = await o.back();
  ok('4 back in the player asks "Przerwać trening?"', r === true && (await page.isVisible('#pl-sheet')));
  r = await o.back();
  ok('4 back again closes the question, the session goes on', r === true && (await page.isHidden('#pl-sheet')) && (await page.isVisible('#player')));
  await page.click('[data-pl="exit"]');
  await page.click('[data-pl="quit"]');
  await page.clock.runFor(300);
  ok('4 leaving the player: screen lock back, voice stopped, light bars again', (await page.isHidden('#player')) && JSON.stringify((await o.calls('awake')).slice(-1)) === '[[false]]' &&
    (await o.calls('hush')).length >= 1 && JSON.stringify((await o.calls('bars')).slice(-1)) === '[[false]]', JSON.stringify({ awake: await o.calls('awake'), bars: await o.calls('bars') }));

  // ---------- 5) motyw i tryb ciemny telefonu ----------
  await o.clear();
  await page.click('#theme-btn');
  ok('5 the header button (dark) turns the bars dark', JSON.stringify((await o.calls('bars')).slice(-1)) === '[[true]]');
  await page.click('#theme-btn');
  await page.evaluate(() => localStorage.removeItem('treningownia-motyw'));
  await go(page, 'ustawienia');
  await page.check('input[name="motyw"][value="auto"]');
  await page.clock.runFor(100);
  await page.evaluate(() => window.__appNative.night(true));
  let th = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  ok('5 the phone switches to dark while the app is open → dark page and bars ("jak w telefonie")', th === 'dark' && JSON.stringify((await o.calls('bars')).slice(-1)) === '[[true]]', String(th));
  await page.evaluate(() => window.__appNative.night(false));
  th = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  ok('5 and back to light', th === 'light' && JSON.stringify((await o.calls('bars')).slice(-1)) === '[[false]]', String(th));
  await o.ctx.close();

  // ---------- 6) ekrany Ustawień: 320 px, ciemny ----------
  for (const [w, scheme] of [[320, 'light'], [390, 'dark'], [320, 'dark']]) {
    o = await open(b, { voice: true, w, scheme });
    await go(o.page, 'ustawienia');
    await o.page.locator('#aplikacja').scrollIntoViewIfNeeded();
    const fits = await o.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    ok('6 settings at ' + w + ' px, ' + scheme + ': no sideways scroll', fits);
    await o.page.screenshot({ path: OUT + 'and-0' + (w === 320 ? (scheme === 'dark' ? 4 : 2) : 3) + '-ustawienia-' + w + '-' + scheme + '.png' });
    await o.ctx.close();
  }

  // ---------- 7) strona (GitHub Pages) bez mostu: nic z tego nie wystawia ----------
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, rt => rt.abort());
  const web = await ctx.newPage();
  web.on('pageerror', e => errors.push('web pageerror: ' + e.message));
  await web.goto(built(WEB));
  const exposed = await web.evaluate(() => typeof window.__appNative + ' ' + typeof window.TreningowniaAndroid);
  ok('7 the web page without the bridge exposes nothing', exposed === 'undefined undefined', exposed);
  await ctx.close();

  // ---------- 8) MainActivity.java (kod Javy nie działa w tym teście: sprawdzamy tylko jego źródło) ----------
  const java = fs.readFileSync(path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'io', 'github', 'seti181', 'treningownia', 'MainActivity.java'), 'utf8');
  const gradle = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
  const debugCalls = java.match(/setWebContentsDebuggingEnabled\(([^)]*)\)/g) || [];
  ok('8 page inspection follows BuildConfig.INSPECT only', debugCalls.length === 1 && debugCalls[0] === 'setWebContentsDebuggingEnabled(BuildConfig.INSPECT)', debugCalls.join(' '));
  ok('8 BuildConfig.INSPECT is false unless the build asks for it (-PtvInspect=true)',
    /buildConfigField 'boolean', 'INSPECT', project\.findProperty\('tvInspect'\) == 'true' \? 'true' : 'false'/.test(gradle) && /buildConfig = true/.test(gradle));
  const links = (java.match(/shouldOverrideUrlLoading[\s\S]*?\n        }\n/) || [''])[0];
  ok('8 links leave the app only for https and http, and errors are caught',
    /!"https"\.equals\(scheme\) && !"http"\.equals\(scheme\)/.test(links) && links.indexOf('!"https"') < links.indexOf('startActivity') && /catch \(RuntimeException e\)/.test(links), links.length + ' chars');

  await b.close();
  finish(errors);
})().catch(e => { console.log('FAIL test crashed | ' + e.message); process.exitCode = 1; });
