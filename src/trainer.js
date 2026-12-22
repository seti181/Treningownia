/* Trener: zakładki i podstrony, sesja dnia z zegarem, postęp i punkty, waga, ustawienia, zapis na urządzeniu i synchronizacja z kontem. */
(function () {
'use strict';
const A = window.ATLAS, PL = window.PLAN, V = window.VIEWS, S = window.STORE;
const pl = document.getElementById('player');
// Panele budowane z widoków (Atlas to gotowa treść z budowania).
const panels = {};
['dzis', 'tydzien', 'dziennik', 'postep', 'wiecej', 'waga', 'plan', 'ustawienia', 'bloki', 'blok', 'wpis', 'projekty', 'lydka'].forEach(k => { panels[k] = document.getElementById(k + '-in'); });
const hdr = document.getElementById('hdr-prog');
if (!A || !PL || !V || !S || !pl || !panels.dzis) return;

const byId = {};
A.EX.forEach(e => { byId[e.id] = e; });
// Ćwiczenie z atlasu (z animacją) albo z katalogu bloków (bez animacji: plain).
const exOf = id => byId[id] || (window.BLOCKS && window.BLOCKS.CAT[id]) || { id, name: id, cues: [], plain: true };
const KEY = S.KEY, SKEY = 'treningownia-dzwiek';
const OFF = +window.__TRAINER_OFFSET || 0; // tylko do testów: przesunięcie zegara
const now = () => Date.now() + OFF;
const today = () => PL.ymd(new Date(now()));
const $ = id => document.getElementById(id);
// Aplikacja na Androida (android/, docs/android.md): MainActivity daje obiekt TreningowniaAndroid, na stronie go nie ma.
// Przez niego idą głos, wibracje, ekran włączony w treningu, zapis kopii i kolor pasków telefonu; odpowiedzi wracają przez window.__appNative.
const NATIVE = (() => { try { return window.TreningowniaAndroid || null; } catch (e) { return null; } })();
const APP_INFO = (() => { try { const o = NATIVE ? JSON.parse(NATIVE.info()) : null; return o && typeof o === 'object' ? { version: String(o.version || ''), android: String(o.android || '') } : null; } catch (e) { return null; } })();
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => (n < 10 ? '0' : '') + n;
let reduce = false;
try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* brak */ }

// ================= stan i zapis =================
const DATE = S.DATE;
const canon = S.canon;
let ls = null;
try { ls = window.localStorage; } catch (e) { ls = null; }
function loadLocal() {
  try { const raw = ls && ls.getItem(KEY); if (raw) return S.sanitize(JSON.parse(raw), today()); } catch (e) { /* brak */ }
  return PL.defaults(today());
}
function saveLocal() { try { if (ls) ls.setItem(KEY, JSON.stringify(state)); } catch (e) { /* brak */ } }

let state = loadLocal();
let prog = PL.progress(state, today());
const SYNC = {
  local: 'Dane zapisują się na tym urządzeniu.',
  out: 'Dane zapisują się na tym urządzeniu. Zaloguj się w Ustawieniach, żeby miały kopię na koncie.',
  busy: 'Łączę się z kontem…',
  ok: 'Zsynchronizowane z kontem.',
  offline: 'Bez sieci: dane są na tym urządzeniu i wyślą się, gdy wróci połączenie.',
  error: 'Synchronizacja się nie udała. Dane są na tym urządzeniu, spróbuję ponownie.',
  denied: 'Konto nie ma dostępu do bazy. Sprawdź reguły Firestore w konsoli Firebase.',
  auth: 'Sesja na koncie wygasła. Zaloguj się ponownie w Ustawieniach.'
};
const CFG = (window.CONFIG && window.CONFIG.firebase) || {};
const cloud = window.CLOUD ? window.CLOUD.create({ apiKey: CFG.apiKey, projectId: CFG.projectId, storage: ls }) : null;
const cloudOn = !!(cloud && cloud.configured);
let syncMode = !cloudOn ? 'local' : cloud.account() ? 'busy' : 'out';
let syncing = false, syncAgain = false, syncTimer = 0, lastSync = 0;
function setSync(m) {
  const was = syncMode;
  syncMode = m;
  document.querySelectorAll('.sync').forEach(p => { p.textContent = SYNC[m]; });
  // wylogowanie (także wygaśnięcie sesji) zmienia zawartość Ustawień i Więcej
  if (m !== was && (m === 'auth' || m === 'out' || was === 'auth')) {
    stale.ustawienia = stale.wiecej = true;
    if ((tab === 'ustawienia' || tab === 'wiecej') && !P.open && !typing()) renderPanel(tab);
  }
}
// Prośba, żeby przeglądarka nie czyściła danych przy braku miejsca (raz, po pierwszym zapisie; zainstalowana aplikacja zwykle dostaje zgodę od razu).
let persistAsked = false;
function persist() {
  if (persistAsked) return;
  persistAsked = true;
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* brak */ }); } catch (e) { /* brak */ }
}
function commit() {
  state.updated = now();
  saveLocal();
  persist();
  syncSoon();
  renderAll();
}
// Dane z chmury zmieniły stan: przerysuj, chyba że właśnie trwa trening albo ktoś pisze w polu.
function refresh() { if (P.open) return; if (typing()) pendingRender = true; else renderAll(); }
function syncSoon(ms) {
  if (!cloudOn || !cloud.account()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, ms == null ? 1500 : ms);
}
// Odczyt z chmury, scalenie, zapis scalonego stanu z warunkiem na wersję. Konflikt (inne urządzenie zapisało w międzyczasie)
// = jeszcze raz od odczytu. Nic się nie zapisuje, gdy chmura ma już ten sam stan.
async function syncNow() {
  clearTimeout(syncTimer); syncTimer = 0;
  if (!cloudOn || !cloud.account()) return;
  if (syncing) { syncAgain = true; return; }
  if (navigator.onLine === false) { setSync('offline'); return; }
  syncing = true;
  try {
    for (let tries = 0; tries < 4; tries++) {
      const r = await cloud.get();
      let remote = null;
      if (r.exists && r.json) { try { remote = S.sanitize(JSON.parse(r.json), today()); } catch (e) { remote = null; } }
      const before = canon(state);
      const merged = remote ? S.merge(state, remote) : state;
      if (canon(merged) !== before) { state = merged; saveLocal(); refresh(); }
      if (remote ? canon(state) === canon(remote) : !(state.updated > 0)) break;
      try { await cloud.put(JSON.stringify(state), state.updated, r.exists ? r.updateTime : null); break; }
      catch (e) { if (e.code !== 'conflict' || tries === 3) throw e; }
    }
    lastSync = Date.now();
    setSync('ok');
  } catch (e) {
    setSync(e.code === 'auth' ? 'auth' : e.code === 'denied' ? 'denied' : e.code === 'network' ? 'offline' : 'error');
  }
  syncing = false;
  if (syncAgain) { syncAgain = false; syncSoon(300); }
}
async function doLogin(email, password) {
  if (!email || !password) { ui.lErr = 'empty'; ui.lEmail = email; renderPanel('ustawienia'); focusIn(email ? '#l-pass' : '#l-email'); return; }
  Object.assign(ui, { lBusy: true, lErr: '', lEmail: email });
  renderPanel('ustawienia');
  try {
    await cloud.signIn(email, password);
    Object.assign(ui, { lBusy: false, lErr: '' });
    setSync('busy');
    stale.wiecej = true;
    renderPanel('ustawienia');
    toast('Zalogowano');
    focusIn('[data-act="sync-now"]');
    await syncNow();
  } catch (e) {
    Object.assign(ui, { lBusy: false, lErr: ['network', 'many', 'disabled', 'login'].indexOf(e.code) >= 0 ? e.code : 'other' });
    renderPanel('ustawienia');
    focusIn('#l-pass');
  }
}

// ================= zakładki i widoki =================
// Pasek zakładek; podstrony z Więcej podświetlają zakładkę Więcej.
const TABS = ['dzis', 'tydzien', 'dziennik', 'postep', 'wiecej'];
const SUB = { waga: 'wiecej', atlas: 'wiecej', plan: 'wiecej', ustawienia: 'wiecej', bloki: 'wiecej', blok: 'wiecej', projekty: 'wiecej', lydka: 'wiecej', wpis: '' };
const PAGES = TABS.concat(Object.keys(SUB));
// Zakładka podświetlona dla strony: wpis należy do strony, z której go otwarto.
function topOf(name) {
  if (TABS.indexOf(name) >= 0) return name;
  if (name === 'wpis') return topOf((ui.lg && ui.lg.back) || 'dzis');
  return SUB[name] || 'dzis';
}
let tab = 'dzis', shownDay = today();
const stale = { dzis: true, tydzien: true, dziennik: true, postep: true, wiecej: true, waga: true, plan: true, ustawienia: true, bloki: true, blok: true, wpis: true, projekty: true, lydka: true };
// Szkice formularzy trzymane poza DOM: panel może się przerysować w trakcie pisania (zapis, dane z innego urządzenia).
const ui = {
  rsWhen: 'today', rsDate: '', rsWipe: false, confirm: false, stPhase: 0, stDay: 0, stRung: 0, sound: 'voice', hasVoice: false,
  wToday: '', wEdit: false, wErr: '', wRange: 30, wAll: false, wDel: '', wDate: '', wKg: '', wGoal: null,
  jAll: false, lEmail: '', lErr: '', lBusy: false, bk: null, bkErr: '',
  wkOff: 0, wkOpen: '', wkMove: '', wkAdd: '', lg: null, patAdd: -1, blDel: '', blNew: false, ed: null, edAdd: false, edErr: '', calfLv: 0, calfAsk: false,
  prConfirm: ''
};
function renderPanel(name) {
  const box = panels[name];
  if (!box) return;
  const ae = document.activeElement;
  let sel = null, caret = null;
  if (ae && box.contains(ae)) {
    // wartości z atrybutów (np. id propozycji z tekstem powtórzeń) mogą mieć cudzysłów: zawsze przez CSS.escape
    const q = v => '"' + cssEsc(String(v)) + '"';
    if (ae.id) sel = '#' + cssEsc(ae.id);
    else if (ae.dataset && ae.dataset.act) {
      sel = '[data-act=' + q(ae.dataset.act) + ']';
      ['i', 'v', 's', 'd', 'k'].forEach(k => { if (ae.dataset[k] != null) sel += '[data-' + k + '=' + q(ae.dataset[k]) + ']'; });
    } else if (ae.name) sel = '[name=' + q(ae.name) + '][value=' + q(ae.value) + ']';
    if (ae.tagName === 'INPUT' && ae.type === 'text') { try { caret = [ae.selectionStart, ae.selectionEnd]; } catch (e) { caret = null; } }
  }
  const t = shownDay, sync = SYNC[syncMode];
  ui.acct = cloudOn ? cloud.account() : null;
  if (name === 'dzis') box.innerHTML = V.todayHTML(state, t, sync, now(), prog, ui);
  else if (name === 'tydzien') box.innerHTML = V.weekHTML(state, t, ui, prog);
  else if (name === 'bloki') box.innerHTML = V.libraryHTML(state, ui);
  else if (name === 'blok') box.innerHTML = V.editorHTML(state, ui);
  else if (name === 'projekty') box.innerHTML = V.projectsHTML(state, t, ui);
  else if (name === 'lydka') box.innerHTML = V.calfHTML(state, t, ui);
  else if (name === 'wpis') box.innerHTML = V.logFormHTML(state, t, ui);
  else if (name === 'dziennik') box.innerHTML = V.journalHTML(state, t, prog, ui);
  else if (name === 'postep') box.innerHTML = V.progressHTML(state, t, prog);
  else if (name === 'wiecej') box.innerHTML = V.moreHTML(state, t, ui);
  else if (name === 'waga') { box.innerHTML = V.weightHTML(state, t, ui, sync); mountChart(); }
  else if (name === 'plan') box.innerHTML = V.planHTML(state, t, prog, ui, sync);
  else if (name === 'ustawienia') {
    Object.assign(ui, { sound: effMode(), theme, hasVoice: !!plVoice, cloudOn, standalone: standalone(), canShare: canShareFiles(), app: APP_INFO });
    box.innerHTML = V.settingsHTML(state, t, ui, sync);
  }
  stale[name] = false;
  if (sel) {
    let el2 = null;
    try { el2 = box.querySelector(sel); } catch (e) { el2 = null; }
    if (el2 && !el2.disabled) {
      el2.focus({ preventScroll: true });
      if (caret && el2.type === 'text') { try { el2.setSelectionRange(caret[0], caret[1]); } catch (e) { /* brak */ } }
    }
  }
}
const cssEsc = s => (window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/["\\\n]/g, '\\$&'));
function focusIn(q, select) {
  let n = null;
  try { n = panels[tab] && panels[tab].querySelector(q); } catch (e) { n = null; }
  if (!n) return;
  n.focus({ preventScroll: true });
  if (select && n.select) { try { n.select(); } catch (e) { /* brak */ } }
}
// Świętowanie awansu (wspinanie, bieganie): po zapisie albo po zamknięciu odtwarzacza; zmiana poziomu startowego nie świętuje.
let lvSeen = null, lvQuiet = false;
function checkLevelUp() {
  const c = prog.climb, r = prog.run;
  if (!lvSeen || lvQuiet) { lvSeen = { c: c.i, r: r.i }; lvQuiet = false; return; }
  if (P.open) return;
  const up = c.i > lvSeen.c ? ['Wspinanie', V.gtag(c.name, 'xl'), 'Jeszcze ' + c.toNext + ' pkt do ' + (c.next || 'końca drogi')] : r.i > lvSeen.r ? ['Bieganie', V.rtag(r.short, 'xl'), r.name + (r.next ? ' · jeszcze ' + r.toNext + ' pkt do ' + r.next : '')] : null;
  lvSeen = { c: c.i, r: r.i };
  if (!up || window.__NO_LEVELUP) return; // tylko do testów: bez okna awansu
  const box = $('lvup');
  if (!box) return;
  $('lvup-k').textContent = up[0];
  $('lvup-tag').innerHTML = up[1];
  $('lvup-x').textContent = up[2];
  box.hidden = false;
  box.classList.remove('show'); void box.offsetWidth; box.classList.add('show');
  audioInit();
  beep('done');
  const b = box.querySelector('[data-act="lvup-close"]');
  if (b) b.focus();
}
function closeLevelUp() { const box = $('lvup'); if (box && !box.hidden) { box.hidden = true; const t = $('tb-' + topOf(tab)); if (t) t.focus({ preventScroll: true }); } }
function renderAll() {
  shownDay = today();
  prog = PL.progress(state, shownDay);
  checkLevelUp();
  if (hdr) hdr.innerHTML = V.headChip(prog);
  Object.keys(stale).forEach(k => { stale[k] = true; });
  if (stale[tab] !== undefined) renderPanel(tab);
  paintFeet();
}
// Atlas jest gotowy z budowania; tylko wskazania wagi pod stopami idą za zapisaną wagą.
function paintFeet() {
  const kg = PL.bodyKg(state, shownDay);
  document.querySelectorAll('#tab-atlas [data-arms]').forEach(n => { n.textContent = PL.feet(kg, n.dataset.arms); });
}
function showTab(name, opts) {
  if (PAGES.indexOf(name) < 0) name = 'dzis';
  tab = name;
  const top = topOf(name);
  TABS.forEach(t => {
    const b = $('tb-' + t);
    if (b) { b.setAttribute('aria-selected', t === top ? 'true' : 'false'); b.tabIndex = t === top ? 0 : -1; }
  });
  PAGES.forEach(t => { const p = $('tab-' + t); if (p) p.hidden = t !== name; });
  if (stale[name]) renderPanel(name);
  else if (name === 'waga') fitChart();
  if (!opts || opts.scroll !== false) window.scrollTo({ top: 0, behavior: 'auto' });
  if (opts && opts.focus) { const b = $('tb-' + name); if (b) b.focus(); }
  try { history.replaceState(null, '', name === 'dzis' ? location.pathname + location.search : '#' + name); } catch (e) { /* brak */ }
}
function scrollToEl(id) {
  const n = $(id);
  if (n) setTimeout(() => n.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 30);
}
let toastTimer = 0;
function toast(text) {
  const t = $('toast');
  if (!t) return;
  t.textContent = text;
  t.hidden = false;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { t.hidden = true; }, 300); }, 2800);
}
function newBadges(before, after) { return after.badges.filter((b, i) => b.d && !before.badges[i].d); }
// Awans na poziomie wspinania albo biegania (do komunikatów).
function levelUps(before, after) {
  let s = '';
  if (after.climb.i > before.climb.i) s += ' · wspinanie: nowy poziom ' + after.climb.name;
  if (after.run.i > before.run.i) s += ' · bieganie: nowy poziom ' + after.run.name;
  return s;
}
// Nowe wyzwania i rekordy między dwoma stanami postępu (do komunikatów po zapisie).
function newWins(before, after) {
  const ch = {}, rec = {};
  (before.chDone || []).forEach(c => { ch[c.week + c.id] = 1; });
  (before.recordEvents || []).forEach(r => { rec[r.id + r.d + r.k] = 1; });
  const prj = {};
  (before.projectSends || []).forEach(p => { prj[p.id] = 1; });
  return { ch: (after.chDone || []).filter(c => !ch[c.week + c.id]), rec: (after.recordEvents || []).filter(r => !rec[r.id + r.d + r.k]), prj: (after.projectSends || []).filter(p => !prj[p.id]) };
}
function winsText(w) { return (w.prj || []).map(p => ' · projekt przejdzony: ' + p.name + ' ' + p.grade).concat(w.ch.map(c => ' · wyzwanie: ' + c.name), w.rec.map(r => ' · rekord: ' + r.name.toLowerCase() + ' ' + r.text)).join(''); }
function withGain(fn, label) {
  const before = PL.progress(state, today());
  fn();
  commit();
  const gain = prog.total - before.total;
  const nb = newBadges(before, prog);
  let msg = label || '';
  if (gain > 0) msg += (msg ? ' · ' : '') + '+' + gain + ' pkt';
  msg += levelUps(before, prog);
  if (nb.length) msg += ' · odznaka: ' + nb.map(b => b.name).join(', ');
  if (msg) toast(msg);
}

// ---------- wykres wagi ----------
// Rysowany dla zmierzonej szerokości; palec, mysz albo strzałki wskazują pomiar, a odczyt nad wykresem pokazuje jego wartości.
let wc = null;
function mountChart() {
  wc = null;
  const box = panels.waga && panels.waga.querySelector('#wchart');
  if (!box) return;
  const w = Math.round(box.clientWidth) || 326;
  const m = V.weightChart(state, shownDay, ui.wRange, w);
  if (!m) return;
  box.innerHTML = m.svg;
  wc = { box, m, w, i: -1, read: panels.waga.querySelector('#wc-read') };
  box.addEventListener('pointerdown', chartPoint);
  box.addEventListener('pointermove', chartPoint);
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') chartShow(-1); });
  box.addEventListener('blur', () => chartShow(-1));
  box.addEventListener('keydown', e => {
    if (!wc) return;
    const n = wc.m.pts.length, cur = wc.i < 0 ? n - 1 : wc.i;
    let j = -2;
    if (e.key === 'ArrowLeft') j = Math.max(0, wc.i < 0 ? n - 1 : cur - 1);
    else if (e.key === 'ArrowRight') j = Math.min(n - 1, cur + 1);
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = n - 1;
    else if (e.key === 'Escape') j = -1;
    if (j > -2) { e.preventDefault(); chartShow(j); }
  });
}
function fitChart() {
  if (wc && document.contains(wc.box) && Math.abs(Math.round(wc.box.clientWidth) - wc.w) > 1 && wc.box.clientWidth > 0) mountChart();
}
function chartPoint(e) {
  if (!wc) return;
  const svg = wc.box.firstElementChild;
  if (!svg) return;
  const r = svg.getBoundingClientRect();
  const vx = (e.clientX - r.left) / (r.width || 1) * wc.m.W;
  let best = 0, bd = Infinity;
  wc.m.pts.forEach((p, i) => { const dd = Math.abs(p.x - vx); if (dd < bd) { bd = dd; best = i; } });
  chartShow(best);
}
function chartShow(i) {
  if (!wc || i === wc.i) return;
  wc.i = i;
  const g = wc.box.querySelector('.wc-hover');
  const pts = wc.m.pts, p = pts[i < 0 ? pts.length - 1 : i];
  if (g) {
    if (i < 0) g.style.display = 'none';
    else {
      const x = (Math.round(p.x) + 0.5).toFixed(1);
      const ln = g.querySelector('.wc-cross'), hd = g.querySelector('.wc-hd'), ha = g.querySelector('.wc-ha');
      ln.setAttribute('x1', x); ln.setAttribute('x2', x);
      hd.setAttribute('cx', p.x.toFixed(1)); hd.setAttribute('cy', p.yd.toFixed(1));
      ha.setAttribute('cx', p.x.toFixed(1)); ha.setAttribute('cy', p.ya.toFixed(1));
      g.style.display = '';
    }
  }
  if (wc.read) {
    const ro = V.weightReadout(p, shownDay);
    const put = (q, text) => { const n = wc.read.querySelector(q); if (n) n.textContent = text; };
    put('.wc-when', ro.when); put('.wc-rd', ro.kg); put('.wc-ra', ro.avg);
  }
}
// Po dotyku wskazany punkt zostaje do następnego dotknięcia poza wykresem.
document.addEventListener('pointerdown', e => { if (wc && wc.i >= 0 && !wc.box.contains(e.target)) chartShow(-1); });
let fitTimer = 0;
window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { if (tab === 'waga' && !P.open) fitChart(); }, 150); });

// ---------- kliknięcia w zakładkach ----------
document.addEventListener('click', e => {
  const tb = e.target.closest('[role="tab"][data-tab]');
  if (tb) { showTab(tb.dataset.tab); return; }
  const ex = e.target.closest('[data-ex]');
  if (ex) { startSingle(ex.dataset.ex, ex); return; }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || pl.contains(b)) return;
  const act = b.dataset.act, t = today();
  if (act === 'lvup-close') { closeLevelUp(); return; }
  if (blockAction(act, b, t)) return;
  switch (act) {
    case 'start': startSession(b.dataset.s, b); break;
    case 'tab': showTab(b.dataset.v); break;
    case 'theme': setTheme(isDark() ? 'light' : 'dark'); break;
    case 'morning': withGain(() => { state.morning[t] = b.dataset.v; }, 'Poranna ocena zapisana'); break;
    case 'snooze': state.snooze = PL.addDays(t, 7); commit(); toast('Zostajesz w tej fazie jeszcze tydzień'); break;
    case 'open-gates': showTab('postep', { scroll: false }); scrollToEl('gates-h'); break;
    case 'advance': withGain(() => PL.actAdvance(state, t), PL.PHASES[Math.min(5, state.phase + 1)].name); showTab('dzis'); break;
    case 'back': PL.actBack(state, t); commit(); toast('Wracasz do: ' + PL.PHASES[state.phase].name); showTab('dzis'); break;
    case 'break-continue': state.breakAck = t; commit(); toast('Kontynuujesz od dnia ' + (PL.phaseDay(state, t) + 1)); break;
    case 'go-restart': ui.rsWhen = 'today'; ui.confirm = false; stale.plan = true; showTab('plan', { scroll: false }); scrollToEl('restart'); break;
    case 'restart-ask': ui.confirm = true; renderPanel('plan'); { const c = panels.plan.querySelector('[data-act="restart-do"]'); if (c) c.focus(); } break;
    case 'restart-cancel': ui.confirm = false; renderPanel('plan'); break;
    case 'restart-do': {
      const d = ui.rsWhen === 'today' ? t : ui.rsWhen === 'tomorrow' ? PL.addDays(t, 1) : (DATE.test(ui.rsDate) && ui.rsDate >= t ? ui.rsDate : PL.addDays(t, 1));
      const wipe = ui.rsWipe;
      PL.actRestart(state, d, wipe, now());
      Object.assign(ui, { confirm: false, rsWipe: false, rsWhen: 'today', stPhase: 0, stDay: 0, stRung: 0 });
      commit();
      showTab('dzis');
      toast(d === t ? 'Zaczynasz od nowa: Faza 1, dzień 1' : 'Faza 1 zacznie się ' + PL.longDate(d));
      break;
    }
    case 'stage-set': {
      const ph = ui.stPhase || state.phase;
      const len = PL.PHASES[ph].len;
      const day = len ? Math.max(1, Math.min(len + 14, ui.stDay || (ph === state.phase ? PL.phaseDay(state, t) + 1 : 1))) : 1;
      PL.actSetStage(state, ph, day, t, ph === 4 ? (ui.stRung || state.rung) : 0);
      Object.assign(ui, { stPhase: 0, stDay: 0, stRung: 0 });
      commit();
      toast('Ustawione: ' + PL.PHASES[ph].name + (len ? ', dzień ' + day : ''));
      break;
    }
    case 'w-edit': {
      const cur = state.weight[t];
      Object.assign(ui, { wEdit: true, wErr: '', wToday: cur && typeof cur.kg === 'number' ? V.kg1(cur.kg) : '' });
      stale.dzis = stale.waga = true;
      renderPanel(tab);
      focusIn('.wq-i', true);
      break;
    }
    case 'w-cancel': cancelEdit(); break;
    case 'w-range': Object.assign(ui, { wRange: +b.dataset.v || 0, wAll: false, wDel: '' }); renderPanel('waga'); break;
    case 'w-all': ui.wAll = !ui.wAll; renderPanel('waga'); break;
    case 'w-del': ui.wDel = b.dataset.d; renderPanel('waga'); focusIn('[data-act="w-del-no"]'); break;
    case 'w-del-no': { const d = b.dataset.d; ui.wDel = ''; renderPanel('waga'); focusIn('[data-act="w-del"][data-d="' + d + '"]'); break; }
    case 'w-del-yes': {
      const d = b.dataset.d;
      if (!DATE.test(d) || !state.weight[d]) break;
      PL.delWeight(state, d, now());
      ui.wDel = '';
      if (d === t) Object.assign(ui, { wEdit: false, wToday: '' });
      commit();
      toast('Usunięto pomiar: ' + V.relDay(d, t));
      break;
    }
    case 'w-goal-clear': PL.setGoal(state, null, now()); Object.assign(ui, { wGoal: null, wErr: '' }); commit(); toast('Cel usunięty'); focusIn('#w-goal-kg'); break;
    case 'w-submit': { const f = b.closest('form[data-form]'); if (f) submitForm(f); break; }
    case 'cc': {
      // wykres: odczyt wskazanej kolumny (bez przerysowania panelu)
      const fig = b.closest('.cc'), rd = fig && fig.querySelector('.cc-read');
      if (rd) rd.innerHTML = '<span>' + V.esc(b.dataset.l) + '</span><b>' + V.esc(b.dataset.t) + '</b>';
      if (fig) fig.querySelectorAll('.cc-col').forEach(c => c.classList.toggle('is-cur', c === b));
      break;
    }
    case 'j-all': ui.jAll = !ui.jAll; renderPanel('dziennik'); focusIn('[data-act="j-all"]'); break;
    case 'login': { const f = b.closest('form[data-form]'); if (f) submitForm(f); break; }
    case 'logout': cloud.signOut(); setSync('out'); stale.wiecej = true; renderPanel('ustawienia'); toast('Wylogowano. Dane zostają na tym urządzeniu.'); focusIn('#l-email'); break;
    case 'sync-now': syncNow().then(() => toast(SYNC[syncMode])); break;
    case 'bk-save': saveBackup(false); break;
    case 'bk-share': saveBackup(true); break;
    case 'bk-pick': { const f = $('bk-file'); if (f) { f.value = ''; f.click(); } break; }
    case 'bk-cancel': Object.assign(ui, { bk: null, bkErr: '' }); renderPanel('ustawienia'); focusIn('[data-act="bk-pick"]'); break;
    case 'bk-apply': {
      if (!ui.bk) break;
      const c = ui.bk.counts;
      state = S.merge(state, ui.bk.state);
      Object.assign(ui, { bk: null, bkErr: '' });
      commit();
      toast('Kopia wczytana: ' + c.sessions + ' sesji, ' + c.weights + ' pomiarów wagi');
      focusIn('[data-act="bk-pick"]');
      break;
    }
  }
});
// ---------- bloki treningowe ----------
const BL = window.BLOCKS, CALF = window.CALF;
function blockAction(act, b, t) {
  const d = b.dataset.d, k = b.dataset.k;
  switch (act) {
    // rehabilitacja łydki
    case 'calf-start': CALF.actStart(state, b.dataset.v, t, now()); Object.assign(ui, { calfLv: 0, calfAsk: false }); commit(); toast('Łydka: poziom 1. Biegi zamienione na marsze.'); focusIn('.go'); focusIn('[data-act="start"][data-s="lydka"]'); return true;
    case 'calf-no': CALF.actDismiss(state, now()); commit(); toast('Znajdziesz to w Więcej → Rehabilitacja łydki'); focusIn('.wq-i, .go'); return true;
    case 'calf-am': withGain(() => CALF.setMorning(state, t, b.dataset.v, now()), 'Poranna ocena zapisana'); focusIn('.go'); return true;
    case 'calf-set': { const lv = ui.calfLv || CALF.status(state, t).lv; CALF.actLevel(state, lv, now()); ui.calfLv = 0; commit(); toast('Łydka: poziom ' + lv + ', ' + CALF.LEVELS[lv - 1].name.toLowerCase()); return true; }
    case 'calf-run': CALF.actRun(state, t, now()); commit(); toast('Od dziś marszobieg zamiast biegów'); focusIn('.go'); return true;
    case 'calf-march': CALF.actMarch(state, now()); commit(); toast('Znów marsze zamiast biegów'); focusIn('.go'); return true;
    case 'calf-ask': ui.calfAsk = b.dataset.v === '1'; renderPanel('lydka'); focusIn(ui.calfAsk ? '[data-act="calf-end"]' : '[data-act="calf-ask"]'); return true;
    case 'calf-end': CALF.actEnd(state, t, now()); ui.calfAsk = false; commit(); toast('Rehabilitacja łydki zakończona: biegi wracają do planu'); focusIn('[data-act="calf-start"]'); return true;
    case 'b-start': startBlock(d, k, b); return true;
    case 'b-log': openLog(d, k); return true;
    case 'b-skip': BL.skipItem(state, d, k, b.dataset.v === '1', now()); ui.wkOpen = ''; commit(); toast(b.dataset.v === '1' ? 'Pominięte' : 'Przywrócone'); return true;
    case 'b-remove': BL.removeItem(state, d, k, now()); ui.wkOpen = ''; commit(); toast('Usunięte z dnia'); return true;
    case 'b-move-open': ui.wkOff = Math.round(PL.diff(BL.weekStart(t), BL.weekStart(d)) / 7); ui.wkOpen = ui.wkMove = d + '|' + k; stale.tydzien = true; showTab('tydzien', { scroll: false }); scrollToEl('wk-' + d); return true;
    case 'b-move': {
      const to = b.dataset.v;
      const name = (BL.getBlock(state, (BL.dayItems(state, d).find(x => x.k === k) || {}).b) || {}).name || 'Blok';
      const nk = BL.moveItem(state, d, k, to, now());
      ui.wkMove = ''; ui.wkOpen = nk ? to + '|' + nk : '';
      if (BL.weekStart(to) !== BL.weekStart(PL.addDays(BL.weekStart(t), (ui.wkOff || 0) * 7))) ui.wkOff = Math.round(PL.diff(BL.weekStart(t), BL.weekStart(to)) / 7);
      commit();
      toast(name + ' → ' + (to === t ? 'dziś' : PL.longDate(to)));
      focusIn('[data-act="wk-open"][data-d="' + to + '"][data-k="' + nk + '"]');
      return true;
    }
    // rehabilitacja: zmiany jednego dnia (docs/rehab.md → Changes per day)
    case 'r-skip': PL.rSkip(state, d, b.dataset.s, b.dataset.v === '1', now()); ui.wkOpen = ''; commit(); toast(b.dataset.v === '1' ? 'Pominięte' : 'Przywrócone'); return true;
    case 'r-remove': PL.rRemove(state, d, b.dataset.s, now()); ui.wkOpen = ''; commit(); toast('Usunięte z dnia'); return true;
    case 'r-add': PL.rAdd(state, d, b.dataset.s, now()); ui.wkAdd = ''; commit(); toast('Dodane: ' + PL.rname(b.dataset.s, state.phase)); focusIn('.wk-plus[data-d="' + cssEsc(String(d)) + '"]'); return true;
    case 'r-move-open': { const key = d + '|r:' + b.dataset.s; ui.wkOff = Math.round(PL.diff(BL.weekStart(t), BL.weekStart(d)) / 7); ui.wkOpen = ui.wkMove = key; stale.tydzien = true; showTab('tydzien', { scroll: false }); scrollToEl('wk-' + d); return true; }
    case 'r-move': {
      const to = b.dataset.v, s = b.dataset.s;
      if (!PL.rMove(state, d, s, to, now())) return true;
      ui.wkMove = ''; ui.wkOpen = to + '|r:' + s;
      if (BL.weekStart(to) !== BL.weekStart(PL.addDays(BL.weekStart(t), (ui.wkOff || 0) * 7))) ui.wkOff = Math.round(PL.diff(BL.weekStart(t), BL.weekStart(to)) / 7);
      commit();
      toast(PL.rname(s, state.phase) + ' → ' + (to === t ? 'dziś' : PL.longDate(to)));
      focusIn('[data-act="wk-open"][data-d="' + cssEsc(to) + '"][data-k="' + cssEsc('r:' + s) + '"]');
      return true;
    }
    case 'wk-open': { const key = d + '|' + k; ui.wkOpen = ui.wkOpen === key ? '' : key; ui.wkMove = ''; renderPanel('tydzien'); return true; }
    case 'wk-move': { const key = d + '|' + k; ui.wkMove = ui.wkMove === key ? '' : key; renderPanel('tydzien'); return true; }
    case 'wk-add': ui.wkAdd = d || ''; ui.wkOpen = ''; renderPanel('tydzien'); if (d) focusIn('[data-act="b-add"][data-d="' + d + '"]'); else focusIn('#tydzien-in .wk-plus'); return true;
    case 'b-add': { const bl = BL.getBlock(state, b.dataset.s); BL.addItem(state, d, b.dataset.s, now()); ui.wkAdd = ''; commit(); toast('Dodane: ' + (bl ? bl.name : '')); focusIn('.wk-plus[data-d="' + d + '"]'); return true; }
    case 'wk-prev': case 'wk-next': ui.wkOff = (ui.wkOff || 0) + (act === 'wk-next' ? 1 : -1); Object.assign(ui, { wkOpen: '', wkMove: '', wkAdd: '' }); renderPanel('tydzien'); return true;
    // wpis
    case 'lg-new': openLog(t, '', true); return true;
    case 'lg-set': {
      const p = b.dataset.v.split(':'), f = ui.lg.f, txt = ['place', 'rs', 'dir'].indexOf(p[0]) >= 0, v = txt ? p[1] : +p[1];
      // styl drogi i rodzaj obciążenia zawsze mają wartość; reszta odklikuje się drugim dotknięciem
      f[p[0]] = f[p[0]] === v && p[0] !== 'rs' && p[0] !== 'dir' ? null : v;
      renderPanel('wpis');
      if (p[0] === 'dir') focusIn('#lg-kg');
      return true;
    }
    case 'lg-radd': {
      const f = ui.lg.f;
      const pj = f.rp ? BL.getProject(state, f.rp) : null;
      f.rl = (f.rl || []).concat(f.rl && f.rl.length >= 60 ? [] : [pj ? { g: pj.grade, s: f.rs, p: f.rp } : { g: f.rg, s: f.rs }]);
      renderPanel('wpis'); focusIn('[data-act="lg-radd"]');
      return true;
    }
    case 'lg-rdel': {
      const f = ui.lg.f;
      f.rl = (f.rl || []).filter((r, i) => i !== +b.dataset.v);
      renderPanel('wpis'); focusIn(f.rl.length ? '.rl-list li:nth-child(' + Math.min(+b.dataset.v + 1, f.rl.length) + ') [data-act="lg-rdel"]' : '#lg-rg');
      return true;
    }
    case 'lg-save': saveLog(); return true;
    case 'lg-cancel': closeLog(); return true;
    case 'lg-del': { const lg = ui.lg; BL.delLog(state, lg.d, lg.k, now()); commit(); toast('Wpis usunięty'); closeLog(); return true; }
    // Mój tydzień
    case 'pat-del': { const dw = +b.dataset.v, list = (BL.pattern(state)[dw] || []).slice(); list.splice(+b.dataset.i, 1); BL.setPattern(state, dw, list, now()); commit(); focusIn('[data-act="pat-open"][data-v="' + dw + '"]'); return true; }
    case 'pat-open': ui.patAdd = +b.dataset.v >= 0 && ui.patAdd !== +b.dataset.v ? +b.dataset.v : -1; renderPanel('bloki'); if (ui.patAdd >= 0) focusIn('[data-act="pat-add"][data-v="' + ui.patAdd + '"]'); return true;
    case 'pat-add': { const dw = +b.dataset.v, list = (BL.pattern(state)[dw] || []).concat([b.dataset.s]); BL.setPattern(state, dw, list, now()); ui.patAdd = -1; commit(); focusIn('[data-act="pat-open"][data-v="' + dw + '"]'); return true; }
    case 'rehab-ask': ui.rehabAsk = b.dataset.v === '1'; renderPanel('plan'); focusIn(ui.rehabAsk ? '[data-act="rehab-done"]' : '[data-act="rehab-ask"]'); return true;
    case 'rehab-done':
      state.rehabDone = t; state.rehabDoneAt = now(); ui.rehabAsk = false;
      if (state.phase !== 5) PL.actSetStage(state, 5, 1, t, 0);
      commit(); toast('Rehabilitacja zakończona: profilaktyka na stałe, podciąganie w bibliotece');
      return true;
    case 'rehab-undo': state.rehabDone = null; state.rehabDoneAt = now(); commit(); toast('Rehabilitacja trwa dalej'); return true;
    case 'pat-reset': state.week = null; state.weekAt = now(); commit(); toast('Tydzień startowy przywrócony'); return true;
    // propozycje zwiększeń; poziomy podciągania 4–7 (jedna ręka) najpierw pytają jeszcze raz
    case 'pr-ok': case 'pr-yes': case 'pr-no': {
      const p = BL.proposals(state, t).find(x => x.id === b.dataset.v);
      ui.prConfirm = '';
      if (!p) { renderPanel(tab); return true; }
      if (act === 'pr-ok' && p.confirm) { ui.prConfirm = p.id; renderPanel(tab); focusIn('[data-act="pr-yes"]'); return true; }
      if (act === 'pr-no') { BL.decide(state, p, 'no', t, now()); commit(); toast('Wróci za tydzień'); return true; }
      // punkty za nowy poziom podciągania i odznaki pokazuje komunikat
      withGain(() => BL.applyProposal(state, p, t, now()), 'Przyjęte: ' + p.title);
      return true;
    }
    case 'pr-back': ui.prConfirm = ''; renderPanel(tab); focusIn('[data-act="pr-ok"][data-v="' + cssEsc(b.dataset.v) + '"]'); return true;
    // biblioteka
    case 'bl-edit': { const bl = BL.getBlock(state, b.dataset.v); if (bl) openEditor(JSON.parse(JSON.stringify(bl))); return true; }
    case 'bl-copy': { const id = BL.copyBlock(state, b.dataset.v, now()); commit(); toast('Skopiowane: ' + BL.getBlock(state, id).name); focusIn('[data-act="bl-edit"][data-v="' + id + '"]'); return true; }
    case 'bl-del': ui.blDel = b.dataset.v || ''; renderPanel('bloki'); focusIn(ui.blDel ? '[data-act="bl-del-yes"]' : '[data-act="bl-new"]'); return true;
    case 'bl-del-yes': {
      const id = b.dataset.v, own = !BL.isBuiltin(id);
      BL.deleteBlock(state, id, now());
      if (own) { const pat = BL.pattern(state); for (let i = 0; i < 7; i++) if ((pat[i] || []).indexOf(id) >= 0) BL.setPattern(state, i, pat[i].filter(x => x !== id), now()); }
      ui.blDel = '';
      commit();
      toast(own ? 'Blok usunięty' : 'Przywrócona wersja startowa');
      return true;
    }
    // projekty wspinaczkowe
    case 'pj-new': Object.assign(ui, { pj: { id: '', name: '', grade: (prog.climb && prog.climb.next) || state.climbBase || '6a', start: today(), place: null, note: '' }, pjErr: '', pjDel: '' }); renderPanel('projekty'); focusIn('#pj-name'); return true;
    case 'pj-edit': { const p = BL.getProject(state, b.dataset.v); if (!p) return true; Object.assign(ui, { pj: { id: p.id, name: p.name, grade: p.grade, start: p.start, place: p.place || null, note: p.note || '' }, pjErr: '', pjDel: '' }); renderPanel('projekty'); window.scrollTo({ top: 0, behavior: 'auto' }); focusIn('#pj-name'); return true; }
    case 'pj-place': ui.pj.place = ui.pj.place === b.dataset.v ? null : b.dataset.v; renderPanel('projekty'); return true;
    case 'pj-save': saveProjectForm(); return true;
    case 'pj-cancel': Object.assign(ui, { pj: null, pjErr: '' }); renderPanel('projekty'); focusIn('[data-act="pj-new"]'); return true;
    case 'pj-del': ui.pjDel = b.dataset.v || ''; renderPanel('projekty'); focusIn(ui.pjDel ? '[data-act="pj-del-yes"]' : '[data-act="pj-new"]'); return true;
    case 'pj-del-yes': { const p = BL.getProject(state, b.dataset.v); BL.deleteProject(state, b.dataset.v, now()); ui.pjDel = ''; if (ui.pj && ui.pj.id === b.dataset.v) ui.pj = null; commit(); toast('Projekt usunięty' + (p ? ': ' + p.name : '')); focusIn('[data-act="pj-new"]'); return true; }
    case 'bl-new': ui.blNew = b.dataset.v === '1'; renderPanel('bloki'); focusIn(ui.blNew ? '[data-act="bl-new-t"]' : '[data-act="bl-new"]'); return true;
    case 'bl-new-t': {
      const tr = b.dataset.v, kind = tr === 'bieg' || tr === 'marsz' ? 'run' : tr === 'wspin' ? 'climb' : 'timed';
      ui.blNew = false;
      openEditor({ id: null, name: '', t: tr, kind, min: kind === 'timed' ? 0 : 45, note: '', gap: 30, items: [] });
      return true;
    }
    // edytor
    case 'ed-up': case 'ed-down': {
      const i = +b.dataset.i, j = act === 'ed-up' ? i - 1 : i + 1, it = ui.ed.items;
      if (j < 0 || j >= it.length) return true;
      const x = it[i]; it[i] = it[j]; it[j] = x;
      renderPanel('blok');
      focusIn('[data-act="' + act + '"][data-i="' + j + '"]:not([disabled])') ;
      return true;
    }
    case 'ed-del': ui.ed.items.splice(+b.dataset.i, 1); renderPanel('blok'); focusIn('[data-act="ed-add-open"]'); return true;
    case 'ed-add-open': ui.edAdd = b.dataset.v === '1'; renderPanel('blok'); focusIn(ui.edAdd ? '#ed-add-ex' : '[data-act="ed-add-open"]'); return true;
    case 'ed-add': {
      const sel = $('ed-add-ex');
      if (!sel) return true;
      const id = sel.value, prev = ui.ed.items[ui.ed.items.length - 1], base = BL.itemFor(id);
      // dawka jak w bloku startowym (np. jedną ręką, z ciężarem), inaczej jak poprzednie ćwiczenie
      ui.ed.items.push(base ? Object.assign(base, { note: base.note || '' }) : prev && prev.kind === 'reps' ? { ex: id, kind: 'reps', sets: 3, reps: '10', rest: 60, note: '' } : { ex: id, kind: 'hold', sets: 3, hold: 20, rest: 30, note: '' });
      ui.edAdd = false; ui.edErr = '';
      renderPanel('blok');
      focusIn('.ed-f[data-i="' + (ui.ed.items.length - 1) + '"][data-f="kind"]');
      return true;
    }
    case 'ed-save': saveEditor(); return true;
    case 'ed-cancel': ui.ed = null; showTab('bloki', { scroll: false }); return true;
  }
  return false;
}
function startBlock(d, k, btn) {
  const it = BL.dayItems(state, d).find(x => x.k === k);
  const b = it && BL.dayBlock(state, d, it.b);
  if (!b || (b.kind !== 'timed' && b.kind !== 'run') || !b.items || !b.items.length) { openLog(d, k); return; }
  audioInit();
  openPlayer(BL.sessionOf(b, k), d, false, btn);
}
// Formularz wpisu (podstrona „wpis”): z planu dnia (d, k) albo poza planem (adhoc).
function openLog(d, k, adhoc) {
  let bid = null;
  const e = k ? BL.entryOf(state, d, k) : null;
  if (e) bid = e.b;
  else if (k) { const it = BL.dayItems(state, d).find(x => x.k === k); bid = it ? it.b : null; }
  if (!bid) bid = adhoc ? (BL.calfPhase(state) === 'rehab' ? 'marsz' : 'bieg-spokojny') : null;
  if (!bid) return;
  const f = { km: '', time: '', min: '', rpe: null, pain: null, cp: null, grade: '', routes: '', place: null, note: '', rl: [], rg: state.climbBase || '6a', rs: 'rp', rp: '', kg: '', dir: 'off' };
  if (e) Object.assign(f, {
    km: e.km ? BL.fmtKm(e.km) : '', time: e.sec ? BL.fmtDur(e.sec) : '', min: e.dur && !e.sec ? String(Math.max(1, Math.round(e.dur / 60))) : '',
    rpe: e.rpe == null ? null : e.rpe, pain: e.pain == null ? null : e.pain, cp: e.cp == null ? null : e.cp, grade: e.grade || '', routes: e.routes ? String(e.routes) : '', place: e.place || null, note: e.note || '',
    rl: e.rl ? e.rl.map(r => (r.p ? { g: r.g, s: r.s, p: r.p } : { g: r.g, s: r.s })) : []
  });
  if (f.rl.length) f.rg = f.rl[f.rl.length - 1].g;
  // obciążenie zwisu: z wpisu albo domyślne (ostatni trening / przyjęta propozycja)
  const blk = BL.getBlock(state, bid);
  const kg0 = e ? (typeof e.kg === 'number' ? e.kg : null) : (blk ? BL.hangKg(state, blk) : null);
  if (kg0 != null) { f.kg = BL.kgNum(kg0); f.dir = kg0 > 0 ? 'add' : 'off'; }
  ui.lg = { d, k, b: bid, adhoc: !!adhoc, edit: !!e, back: tab === 'wpis' ? (ui.lg && ui.lg.back) || 'dzis' : tab, f, err: '' };
  stale.wpis = true;
  showTab('wpis');
  focusIn(adhoc ? '#lg-date' : '#lg-km, #lg-kg, #lg-min');
}
function closeLog() {
  const back = (ui.lg && ui.lg.back) || 'dzis';
  ui.lg = null;
  showTab(back, { scroll: false });
}
function saveLog() {
  const lg = ui.lg;
  if (!lg) return;
  const b = BL.dayBlock(state, lg.d, lg.b);
  const t = today();
  const fail = (code, q) => { lg.err = code; renderPanel('wpis'); focusIn(q); };
  if (!b) { fail('b', '#lg-b'); return; }
  if (lg.adhoc && (!DATE.test(lg.d) || lg.d > t)) lg.d = t;
  const f = lg.f, data = { rpe: f.rpe == null ? undefined : f.rpe, pain: f.pain == null ? undefined : f.pain, cp: f.cp == null ? undefined : f.cp, note: (f.note || '').trim().slice(0, 200) };
  // powtórzenia policzone w odtwarzaczu zostają przy poprawianiu wpisu
  const was = lg.edit ? BL.entryOf(state, lg.d, lg.k) : null;
  if (was && was.reps && was.b === b.id) data.reps = was.reps;
  if (b.kind === 'run') {
    const km = f.km ? BL.parseKm(f.km) : null, sec = f.time ? BL.parseTime(f.time) : null;
    if (f.km && km == null) { fail('km', '#lg-km'); return; }
    if (f.time && sec == null) { fail('time', '#lg-time'); return; }
    if (km != null) data.km = km;
    if (sec != null) { data.sec = sec; data.dur = sec; }
  } else {
    const sec = f.min ? BL.parseTime(f.min) : null;
    if (f.min && sec == null) { fail('min', '#lg-min'); return; }
    if (sec != null) data.dur = sec;
    else if (b.kind === 'timed') data.dur = BL.blockSeconds(b);
    if (b.kind === 'climb') {
      if (f.rl && f.rl.length) {
        // z listy dróg: liczba dróg i najtrudniejsza przejdzona liczą się same
        const rs = BL.routeSum(f.rl);
        data.rl = f.rl; data.routes = rs.n;
        if (rs.grade) data.grade = rs.grade;
      } else {
        if (f.grade) data.grade = f.grade;
        if (/^\d{1,3}$/.test(String(f.routes || '').trim())) data.routes = +f.routes;
      }
      if (f.place) data.place = f.place;
    }
    const hg = BL.hangOf(b);
    if (hg) {
      const old = lg.edit ? BL.entryOf(state, lg.d, lg.k) : null;
      data.mm = (old && old.mm) || hg.mm;
      const raw = String(f.kg == null ? '' : f.kg).trim().replace(',', '.');
      if (raw) {
        if (!/^\d{1,3}(\.\d)?$/.test(raw) || +raw > 60) { fail('kg', '#lg-kg'); return; }
        // dociążenie tylko po rehabilitacji (stary wpis z dociążeniem zostaje, jak był)
        data.kg = f.dir === 'add' && (state.rehabDone || (old && old.kg > 0)) ? +raw : -(+raw);
        if (data.kg === 0) data.kg = 0;
      }
    }
  }
  const before = PL.progress(state, t);
  let k = lg.k;
  if (!k) k = BL.addItem(state, lg.d, b.id, now());
  BL.logBlock(state, lg.d, k, b, data, now());
  lg.err = '';
  const back = lg.back || 'dzis';
  ui.lg = null;
  commit();
  const gain = prog.total - before.total;
  const nb = newBadges(before, prog);
  toast((lg.edit ? 'Wpis poprawiony' : 'Zapisane: ' + b.name) + (gain > 0 ? ' · +' + gain + ' pkt' : '') + winsText(newWins(before, prog)) + levelUps(before, prog) + (nb.length ? ' · odznaka: ' + nb.map(x => x.name).join(', ') : ''));
  showTab(back, { scroll: false });
}
function saveProjectForm() {
  const f = ui.pj;
  if (!f) return;
  const fail = (code, q) => { ui.pjErr = code; renderPanel('projekty'); focusIn(q); };
  const name = (f.name || '').trim();
  if (!name) { fail('name', '#pj-name'); return; }
  if (!DATE.test(f.start || '') || f.start > today()) { fail('date', '#pj-start'); return; }
  BL.saveProject(state, { id: f.id || null, name: name.slice(0, 60), grade: BL.GRADE_LIST.indexOf(f.grade) >= 0 ? f.grade : '6a', start: f.start, place: f.place, note: (f.note || '').trim().slice(0, 200) }, now());
  Object.assign(ui, { pj: null, pjErr: '' });
  commit();
  toast((f.id ? 'Projekt poprawiony: ' : 'Nowy projekt: ') + name);
  focusIn('[data-act="pj-new"]');
}
function openEditor(draft) {
  // odcinki biegu nie są ćwiczeniami do edycji: czekają osobno i wracają przy zapisie
  if (draft.kind === 'run' && Array.isArray(draft.items)) { draft.runItems = draft.items; draft.items = []; }
  ui.ed = draft; ui.edAdd = false; ui.edErr = '';
  stale.blok = true;
  showTab('blok');
  focusIn('#ed-name');
}
function saveEditor() {
  const ed = ui.ed;
  if (!ed) return;
  const fail = (code, q) => { ui.edErr = code; renderPanel('blok'); focusIn(q); };
  const name = (ed.name || '').trim();
  if (!name) { fail('name', '#ed-name'); return; }
  const int = (v, lo, hi) => { const n = parseInt(String(v == null ? '' : v).trim(), 10); return /^\s*\d+\s*$/.test(String(v == null ? '' : v)) && n >= lo && n <= hi ? n : null; };
  const out = { id: ed.id || null, name: name.slice(0, 60), t: ed.t, kind: ed.kind, note: (ed.note || '').trim().slice(0, 300), min: 0 };
  if (ed.kind === 'timed') {
    if (!ed.items.length) { fail('items', '[data-act="ed-add-open"]'); return; }
    const gap = int(ed.gap, 0, 300);
    out.gap = gap == null ? 30 : gap;
    // rundy: 1–10, przerwa między rundami 0–300 s
    const rounds = ed.rounds == null || String(ed.rounds).trim() === '' ? 1 : int(ed.rounds, 1, 10);
    const rr = ed.roundRest == null || String(ed.roundRest).trim() === '' ? 60 : int(ed.roundRest, 0, 300);
    if (rounds == null || rr == null) { fail('rounds', rounds == null ? '#ed-rounds' : '#ed-roundRest'); return; }
    if (rounds > 1) { out.rounds = rounds; out.roundRest = rr; }
    if (ed.hiit) out.hiit = true;
    out.items = [];
    for (const it of ed.items) {
      const o = { ex: it.ex, kind: it.kind, note: (it.note || '').trim().slice(0, 80) }, at = f => '.ed-f[data-i="' + ed.items.indexOf(it) + '"][data-f="' + f + '"]';
      // napisy i głos odtwarzacza („Pracuj”, „Marsz”) zostają przy edycji
      ['lbl', 'restLbl', 'doneLbl'].forEach(f => { if (typeof it[f] === 'string' && it[f]) o[f] = it[f]; });
      const blank = v => v == null || String(v).trim() === '';
      if (it.kind === 'time') { o.sets = 1; o.dur = int(it.dur, 5, 7200); if (o.dur == null) { fail('num', at('dur')); return; } }
      else {
        o.sets = int(it.sets, 1, 20); o.rest = int(it.rest, 0, 600);
        if (it.kind === 'hold') o.hold = int(it.hold, 1, 600); else o.reps = String(it.reps || '').trim().slice(0, 20) || null;
        const bad = o.sets == null ? 'sets' : it.kind === 'hold' ? (o.hold == null ? 'hold' : '') : !o.reps ? 'reps' : '';
        if (bad || o.rest == null) { fail('num', at(bad || 'rest')); return; }
        // każda strona osobno: tekst strony z bloku zostaje (np. „Lewa ręka, potem prawa”)
        if (it.sides != null ? it.sides : !!it.side) o.side = typeof it.side === 'string' && it.side ? it.side : 'Lewa, potem prawa';
      }
      if (it.kind === 'hold') {
        // zwisy w serii (7/3): 1 = zwykłe trzymanie
        const rep = blank(it.rep) ? 1 : int(it.rep, 1, 20);
        if (rep == null) { fail('num', at('rep')); return; }
        if (rep > 1) { o.rep = rep; o.repRest = blank(it.repRest) ? 3 : int(it.repRest, 1, 60); if (o.repRest == null) { fail('num', at('repRest')); return; } }
        // odciążenie albo dociążenie zwisu ustawiają wpisy i propozycje, edytor go nie rusza
        if (typeof it.kg === 'number') o.kg = it.kg;
      }
      if (it.kind === 'reps' && !blank(it.kg)) {
        const kg = typeof it.kg === 'number' ? it.kg : /^\s*\d{1,2}([.,]\d{1,2})?\s*$/.test(String(it.kg)) ? parseFloat(String(it.kg).replace(',', '.')) : NaN;
        if (!(kg >= 0.5 && kg <= 60)) { fail('kg', at('kg')); return; }
        o.kg = Math.round(kg * 10) / 10;
      }
      out.items.push(o);
    }
  } else {
    const m = int(ed.min, 0, 600);
    out.min = m == null ? 0 : m;
    if (ed.kind === 'run' && ed.km) { const km = BL.parseKm(ed.km); if (km != null) out.km = km; }
    if (ed.kind === 'run') {
      // strefa tempa i „po teście” zostają; odcinki wracają (jeden odcinek na czas dostaje nowy czas)
      if (ed.zone) out.zone = ed.zone;
      if (ed.after) out.after = ed.after;
      const segs = Array.isArray(ed.runItems) ? JSON.parse(JSON.stringify(ed.runItems)) : [];
      if (segs.length) {
        if (segs.length === 1 && segs[0].kind === 'time' && out.min) segs[0].dur = out.min * 60;
        out.gap = ed.gap == null ? 5 : ed.gap;
        out.items = segs;
      }
    }
  }
  // tempo powtórzeń zapisuje się dla ćwiczenia (to samo w każdym bloku i w odtwarzaczu)
  if (ed.kind === 'timed') ed.items.forEach(it => { if (it.kind === 'reps' && it.tempo && it.tempo !== PL.tempoOf(state, it.ex)) PL.setTempo(state, it.ex, it.tempo, now()); });
  const id = BL.saveBlock(state, out, now());
  ui.ed = null; ui.edErr = '';
  commit();
  toast('Blok zapisany: ' + out.name);
  showTab('bloki', { scroll: false });
  focusIn('[data-act="bl-edit"][data-v="' + id + '"]');
}

// ---------- kopia zapasowa ----------
// W aplikacji na Androida jest tylko „Zapisz kopię”: systemowe okno zapisu ma też Dysk Google.
const canShareFiles = () => { if (NATIVE) return false; try { return typeof File === 'function' && !!navigator.canShare && navigator.canShare({ files: [new File(['{}'], 'k.json', { type: 'application/json' })] }); } catch (e) { return false; } };
const standalone = () => { try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
function saveBackup(share) {
  const name = S.backupName(today());
  const text = JSON.stringify(S.backup(state, now()), null, 1);
  // Android: okno „Zapisz jako” (Pobrane, Dysk Google…); wynik wraca przez __appNative.saved. Pobieranie pliku WebView by po cichu zgubił.
  if (NATIVE) { try { NATIVE.save(name, text); } catch (e) { toast('Nie udało się zapisać kopii.'); } return; }
  const blob = new Blob([text], { type: 'application/json' });
  if (share && canShareFiles()) {
    navigator.share({ files: [new File([blob], name, { type: 'application/json' })], title: name }).catch(() => { /* anulowane */ });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Kopia zapisana: ' + name);
}
// Treść pliku kopii (z wyboru pliku albo od Androida po starcie od nowa) → potwierdzenie w Ustawieniach; null = pliku nie dało się odczytać.
function takeBackup(text) {
  if (typeof text !== 'string') { Object.assign(ui, { bk: null, bkErr: 'Nie udało się odczytać pliku.' }); renderPanel('ustawienia'); return; }
  const res = S.readBackup(text, today());
  // przed potwierdzeniem: ile pozycji z telefonu wczytanie by usunęło (znaczniki usunięcia w kopii)
  if (!res.error) res.loss = S.lossOf(state, S.merge(state, res.state));
  Object.assign(ui, res.error ? { bk: null, bkErr: res.error } : { bk: res, bkErr: '' });
  renderPanel('ustawienia');
  focusIn(res.error ? '[data-act="bk-pick"]' : '[data-act="bk-apply"]');
}
function readBackupFile(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => takeBackup(String(r.result || ''));
  r.onerror = () => takeBackup(null);
  r.readAsText(file);
}
// ---------- formularze wagi ----------
// Zapis działa trzema drogami: kliknięcie przycisku, Enter w polu i zdarzenie submit (np. klawisz „Gotowe” klawiatury ekranowej).
// Pierwsze dwie nie zależą od wysyłania formularzy, które osadzona ramka może blokować.
function submitForm(f) {
  const t = today();
  const val = name => { const n = f.elements && f.elements[name]; return n ? n.value : ''; };
  const fail = (code, q) => { ui.wErr = code; stale.dzis = stale.waga = true; renderPanel(tab); focusIn(q, true); };
  if (f.dataset.form === 'weight-today') {
    const kg = PL.parseKg(val('kg'));
    if (kg == null) { ui.wToday = val('kg'); fail('today', '.wq-i'); return; }
    PL.setWeight(state, t, kg, now());
    Object.assign(ui, { wToday: '', wEdit: false, wErr: '' });
    commit();
    focusIn('[data-act="w-edit"]');
    toast('Waga zapisana: ' + V.kg1(kg) + ' kg');
  } else if (f.dataset.form === 'weight-add') {
    const d = val('d'), kg = PL.parseKg(val('kg'));
    ui.wKg = val('kg');
    if (!DATE.test(d) || d > t || d < '2000-01-01') { fail('add-date', '#w-add-date'); return; }
    ui.wDate = d;
    if (kg == null) { fail('add-kg', '#w-add-kg'); return; }
    PL.setWeight(state, d, kg, now());
    Object.assign(ui, { wKg: '', wErr: '', wDel: '' });
    if (d === t) Object.assign(ui, { wEdit: false, wToday: '' });
    commit();
    toast('Pomiar zapisany: ' + V.relDay(d, t) + ', ' + V.kg1(kg) + ' kg');
  } else if (f.dataset.form === 'blog') {
    saveLog();
  } else if (f.dataset.form === 'block') {
    saveEditor();
  } else if (f.dataset.form === 'project') {
    saveProjectForm();
  } else if (f.dataset.form === 'login') {
    if (ui.lBusy) return;
    doLogin(val('email').trim(), val('password'));
  } else if (f.dataset.form === 'weight-goal') {
    const kg = PL.parseKg(val('kg'));
    if (kg == null) { ui.wGoal = val('kg'); fail('goal', '#w-goal-kg'); return; }
    PL.setGoal(state, kg, now());
    Object.assign(ui, { wGoal: null, wErr: '' });
    commit();
    toast('Cel zapisany: ' + V.kg1(kg) + ' kg');
  }
}
document.addEventListener('submit', e => {
  const f = e.target;
  if (!f || !f.dataset || !f.dataset.form || pl.contains(f)) return;
  e.preventDefault();
  submitForm(f);
});
function cancelEdit() {
  Object.assign(ui, { wEdit: false, wErr: '', wToday: '' });
  stale.dzis = stale.waga = true;
  renderPanel(tab);
  focusIn('[data-act="w-edit"]');
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('lvup') && !$('lvup').hidden) { e.preventDefault(); closeLevelUp(); return; }
  if (P.open || e.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return;
  const n = e.target;
  const f = n && n.tagName === 'INPUT' && n.closest ? n.closest('form[data-form]') : null;
  if (!f) return;
  if (e.key === 'Enter') { e.preventDefault(); submitForm(f); }
  else if (f.dataset.form === 'weight-today' && ui.wEdit && state.weight[today()] && !state.weight[today()].del) { e.preventDefault(); cancelEdit(); }
});
document.addEventListener('change', e => {
  const n = e.target;
  if (pl.contains(n)) return;
  if (n.dataset && n.dataset.act === 'gate') {
    const ph = state.phase, len = (PL.GATES[ph] || []).length, g = state.gates[ph] || [];
    state.gates[ph] = Array.from({ length: len }, (x, j) => (j === +n.dataset.i ? n.checked : !!g[j]));
    commit();
  } else if (n.dataset && n.dataset.act === 'calf-check') {
    const was = state.calf.checks || [];
    Object.assign(state.calf, { checks: CALF.CHECKS.map((x, j) => (j === +n.dataset.i ? n.checked : !!was[j])), at: now() });
    commit();
  } else if (n.id === 'calf-lv') ui.calfLv = +n.value;
  else if (n.name === 'rs-when') {
    ui.rsWhen = n.value;
    const d = $('rs-date');
    if (d) d.hidden = n.value !== 'date';
    if (ui.confirm) renderPanel('plan');
    if (n.value === 'date' && d) d.focus();
  } else if (n.id === 'rs-date') { ui.rsDate = n.value; if (ui.confirm) renderPanel('plan'); }
  else if (n.id === 'rs-wipe') { ui.rsWipe = n.checked; if (ui.confirm) renderPanel('plan'); }
  else if (n.id === 'st-phase') { ui.stPhase = +n.value; ui.stDay = 1; ui.stRung = 0; renderPanel('plan'); }
  else if (n.id === 'st-rung') ui.stRung = +n.value;
  else if (n.name === 'snd') setMode(n.value);
  else if (n.name === 'motyw') setTheme(n.value);
  else if (n.id === 'w-add-date') { ui.wDate = n.value; paintAddHint(); }
  else if (n.id === 'bk-file') readBackupFile(n.files && n.files[0]);
  else if (n.id === 'cy-build' || n.id === 'cy-rec' || n.id === 'cy-start') {
    const c = Object.assign({ start: BL.weekStart(today()), build: 3, recover: 1 }, state.cycle || {});
    if (n.id === 'cy-build') { const v = +n.value; if (!v) { state.cycle = null; } else { c.build = v; state.cycle = c; } }
    else if (n.id === 'cy-rec') { c.recover = +n.value; state.cycle = c; }
    else if (DATE.test(n.value)) { c.start = BL.weekStart(n.value); state.cycle = c; }
    state.cycleAt = now();
    commit();
    toast(state.cycle ? 'Cykl: ' + state.cycle.build + ' tyg. budowania + ' + state.cycle.recover + ' tyg. odciążenia' : 'Bez cyklu');
  }
  else if (n.id === 'lv-climb' || n.id === 'lv-run') {
    if (n.id === 'lv-climb') state.climbBase = n.value; else state.runBase = +n.value;
    state.levelsAt = now();
    lvQuiet = true;
    commit();
    toast(n.id === 'lv-climb' ? 'Wspinanie zaczyna się od ' + n.value : 'Bieganie zaczyna się od: ' + PL.RUN_LEVELS[+n.value][0]);
  }
  else if (n.id === 'lg-b' && ui.lg) { ui.lg.b = n.value; ui.lg.err = ''; renderPanel('wpis'); }
  else if (n.id === 'lg-date' && ui.lg) ui.lg.d = n.value;
  else if (n.id === 'lg-grade' && ui.lg) ui.lg.f.grade = n.value;
  else if (n.id === 'lg-rg' && ui.lg) ui.lg.f.rg = n.value;
  else if (n.id === 'lg-rp' && ui.lg) { ui.lg.f.rp = n.value; renderPanel('wpis'); }
  else if (n.id === 'pj-grade' && ui.pj) ui.pj.grade = n.value;
  else if (n.id === 'pj-start' && ui.pj) ui.pj.start = n.value;
  else if ((n.id === 'ed-t' || n.id === 'ed-kind') && ui.ed) { ui.ed[n.id === 'ed-t' ? 't' : 'kind'] = n.value; if (!ui.ed.items) ui.ed.items = []; renderPanel('blok'); }
  else if (n.classList && n.classList.contains('ed-f') && n.tagName === 'SELECT' && ui.ed && n.dataset.f === 'tempo') {
    const it = ui.ed.items[+n.dataset.i];
    if (it && PL.TEMPOS.indexOf(n.value) >= 0) it.tempo = n.value;
  }
  else if (n.classList && n.classList.contains('ed-f') && n.type === 'checkbox' && ui.ed && n.dataset.f === 'sides') {
    const it = ui.ed.items[+n.dataset.i];
    if (it) it.sides = n.checked;
  }
  else if (n.classList && n.classList.contains('ed-f') && n.tagName === 'SELECT' && ui.ed) {
    const it = ui.ed.items[+n.dataset.i];
    // ciężar jednego rodzaju (np. odciążenie zwisu) nie pasuje do drugiego
    if (it) { if (it.kind !== n.value) delete it.kg; it.kind = n.value; if (n.value === 'hold' && it.hold == null) it.hold = 20; if (n.value === 'reps' && !it.reps) it.reps = '10'; if (n.value === 'time' && it.dur == null) it.dur = 60; if (it.rest == null) it.rest = 30; if (!it.sets) it.sets = 3; }
    renderPanel('blok');
  }
});
document.addEventListener('input', e => {
  const n = e.target;
  if (n.id === 'st-day') ui.stDay = Math.max(1, Math.min(60, parseInt(n.value, 10) || 1));
  else if (n.id === 'rs-date') ui.rsDate = n.value;
  else if (n.classList && n.classList.contains('wq-i')) { ui.wToday = n.value; clearErr(n, 'today'); stale[tab === 'waga' ? 'dzis' : 'waga'] = true; }
  else if (n.id === 'w-add-kg') { ui.wKg = n.value; clearErr(n, 'add-kg'); }
  else if (n.id === 'w-add-date') { ui.wDate = n.value; paintAddHint(); }
  else if (n.id === 'w-goal-kg') { ui.wGoal = n.value; clearErr(n, 'goal'); }
  else if (n.id === 'l-email') ui.lEmail = n.value;
  else if (ui.lg && /^lg-(km|time|min|routes|note|date|kg)$/.test(n.id)) {
    const fld = n.id.slice(3);
    if (fld === 'date') ui.lg.d = n.value; else ui.lg.f[fld] = n.value;
    if (ui.lg.err) { ui.lg.err = ''; n.removeAttribute('aria-invalid'); const hh = $('lg-h'); if (hh) { hh.classList.remove('is-err'); hh.removeAttribute('role'); hh.textContent = ''; } }
    if (fld === 'kg') {
      const kp = $('lg-kgp'), v = parseFloat(String(ui.lg.f.kg).replace(',', '.'));
      if (kp) kp.innerHTML = V.kgLine(state, ui.lg.d, String(ui.lg.f.kg).trim() === '' || !isFinite(v) ? null : (ui.lg.f.dir === 'add' ? v : -v));
    }
    if (fld === 'km' || fld === 'time') { const pc = $('lg-pace'); const km = BL.parseKm(ui.lg.f.km), sec = BL.parseTime(ui.lg.f.time); if (pc) pc.innerHTML = km && sec ? 'Tempo: <b>' + BL.pace(km, sec) + '</b>' : 'Tempo policzy się samo.'; }
  } else if (ui.ed && /^ed-(name|note|min|km|gap|rounds|roundRest)$/.test(n.id)) ui.ed[n.id.slice(3)] = n.value;
  else if (ui.pj && /^pj-(name|note|start)$/.test(n.id)) {
    ui.pj[n.id.slice(3)] = n.value;
    if (ui.pjErr) { ui.pjErr = ''; n.removeAttribute('aria-invalid'); const hh = $('pj-h'); if (hh) { hh.classList.remove('is-err'); hh.removeAttribute('role'); hh.textContent = ''; } }
  }
  else if (ui.ed && n.classList && n.classList.contains('ed-f') && n.tagName === 'INPUT' && n.type !== 'checkbox') {
    const it = ui.ed.items[+n.dataset.i];
    if (it) it[n.dataset.f] = n.value;
    // „Przerwa w serii” pokazuje się przy 2 i więcej razy w serii, bez przerysowania (klawiatura zostaje)
    if (it && n.dataset.f === 'rep') {
      const rr = document.querySelector('.ed-f[data-i="' + (+n.dataset.i) + '"][data-f="repRest"]'), lb = rr && rr.closest('label');
      if (lb) lb.hidden = !(parseInt(n.value, 10) > 1);
    }
  }
});
// Błąd znika przy pierwszym znaku, bez przerysowania panelu (pole nie traci klawiatury ekranowej).
function clearErr(n, code) {
  if (ui.wErr !== code) return;
  ui.wErr = '';
  n.removeAttribute('aria-invalid');
  const h = $(n.getAttribute('aria-describedby') || '');
  if (h) { h.classList.remove('is-err'); h.removeAttribute('role'); }
}
function paintAddHint() {
  const h = $('w-add-h'), dn = $('w-add-date');
  if (!h || !dn) return;
  if (ui.wErr === 'add-date') ui.wErr = '';
  dn.removeAttribute('aria-invalid');
  const e = state.weight[dn.value];
  h.classList.remove('is-err'); h.removeAttribute('role');
  h.textContent = e && !e.del && typeof e.kg === 'number' ? 'Ten dzień ma już pomiar: ' + V.kg1(e.kg) + ' kg. Zapis go zastąpi.' : '';
}
// Panel nie przerysowuje się sam (zegar, dane z innego urządzenia), gdy ktoś właśnie pisze w jego polu.
let pendingRender = false;
function typing() {
  const ae = document.activeElement;
  return !!ae && ae.tagName === 'INPUT' && /^(text|date|number|email|password)$/.test(ae.type) && !!panels[tab] && panels[tab].contains(ae);
}
document.addEventListener('focusout', () => {
  if (pendingRender) setTimeout(() => { if (pendingRender && !typing() && !P.open) { pendingRender = false; renderAll(); } }, 0);
});
const tablist = document.querySelector('[role="tablist"]');
if (tablist) tablist.addEventListener('keydown', e => {
  const i = TABS.indexOf(topOf(tab));
  let j = -1;
  if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
  else if (e.key === 'ArrowLeft') j = (i + TABS.length - 1) % TABS.length;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = TABS.length - 1;
  if (j >= 0) { e.preventDefault(); showTab(TABS[j], { focus: true }); }
});

// ================= atlas: wyszukiwanie =================
// Karty mają data-q (nazwa, dawka, wskazówki, kategoria) bez polskich znaków; zapytanie normalizuje się tak samo.
const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
function filterAtlas(raw) {
  // polska odmiana: dłuższe słowa porównujemy po rdzeniu (łydki ~ łydek, pompki ~ pompka)
  const words = fold(raw).trim().split(/\s+/).filter(Boolean).map(w => (w.length >= 6 ? w.slice(0, -2) : w.length === 5 ? w.slice(0, 4) : w));
  let n = 0;
  document.querySelectorAll('#tab-atlas section.phase').forEach(sec => {
    let k = 0;
    sec.querySelectorAll('.card[data-q]').forEach(c => { const ok = words.every(w => c.dataset.q.indexOf(w) >= 0); c.hidden = !ok; if (ok) k++; });
    sec.hidden = !k;
    const chip = document.querySelector('#tab-atlas .chips [data-sec="' + sec.id + '"]');
    if (chip) chip.hidden = !k;
    n += k;
  });
  const x = $('atlas-x'), em = $('atlas-empty'), live = $('atlas-n');
  if (x) x.hidden = !words.length;
  if (em) { em.hidden = !!n || !words.length; em.textContent = n ? '' : 'Brak ćwiczeń dla „' + raw.trim() + '”. Spróbuj innego słowa, np. zwis, kółka, łydki.'; }
  if (live) live.textContent = words.length ? (n ? n + ' ' + plural(n, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń') : 'Brak ćwiczeń') : '';
}
let atlasTimer = 0;
document.addEventListener('input', e => {
  if (e.target.id !== 'atlas-q') return;
  clearTimeout(atlasTimer);
  const v = e.target.value;
  atlasTimer = setTimeout(() => { filterAtlas(v); const first = document.querySelector('#tab-atlas section.phase:not([hidden])'); if (first && v.trim()) first.scrollIntoView({ block: 'start' }); }, 120);
});
document.addEventListener('keydown', e => {
  if (e.target.id !== 'atlas-q') return;
  if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.target.value = ''; filterAtlas(''); }
  else if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
});
document.addEventListener('click', e => {
  if (e.target.closest('#atlas-x')) { const q = $('atlas-q'); if (q) { q.value = ''; filterAtlas(''); q.focus(); } }
});

// ================= dźwięk, głos, wibracje, blokada ekranu =================
let ac = null, plVoice = null;
let mode = 'voice';
try { const m = localStorage.getItem(SKEY); if (m === 'voice' || m === 'beep' || m === 'off') mode = m; } catch (e) { /* brak */ }
// Głos: w przeglądarce speechSynthesis; w aplikacji na Androida jego mowa w WebView nie działa, więc mówi Android (polski głos syntezatora).
const hasSpeech = !NATIVE && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
function pickVoice() {
  if (NATIVE) {
    let ok = false;
    try { ok = !!NATIVE.voice(); } catch (e) { ok = false; }
    plVoice = ok ? { lang: 'pl-PL' } : null;
  } else {
    if (!hasSpeech) return;
    try {
      const vs = window.speechSynthesis.getVoices() || [];
      plVoice = vs.find(v => /^pl([-_]|$)/i.test(v.lang) && v.localService) || vs.find(v => /^pl([-_]|$)/i.test(v.lang)) || null;
    } catch (e) { plVoice = null; }
  }
  paintSound();
  if (ui.hasVoice !== !!plVoice) { ui.hasVoice = !!plVoice; stale.ustawienia = true; if (tab === 'ustawienia' && !P.open && !typing()) renderPanel('ustawienia'); }
}
function setMode(m) {
  if (['voice', 'beep', 'off'].indexOf(m) < 0) return;
  mode = m;
  try { localStorage.setItem(SKEY, mode); } catch (er) { /* brak */ }
  paintSound();
  stale.ustawienia = true;
}
const effMode = () => (mode === 'voice' && !plVoice ? 'beep' : mode);

// ================= motyw: jak w telefonie, jasny, ciemny =================
// Wybór zostaje na tym telefonie (jak dźwięk), poza stanem i kopią. Ten sam klucz czyta skrypt w <head>
// (THEME_JS w tools/build.js), więc strona od razu rysuje się w wybranym motywie.
const THEME_KEY = 'treningownia-motyw';
let theme = 'auto';
try { const v = localStorage.getItem(THEME_KEY); if (v === 'light' || v === 'dark') theme = v; } catch (e) { /* brak */ }
let darkMq = null;
try { darkMq = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) { darkMq = null; }
// Android: zmianę trybu ciemnego w telefonie przy otwartej aplikacji podaje MainActivity (__appNative.night), bo WebView może jej nie zauważyć.
let nativeNight = null;
const phoneDark = () => (nativeNight != null ? nativeNight : !!(darkMq && darkMq.matches));
const isDark = () => theme === 'dark' || (theme === 'auto' && phoneDark());
// Paski telefonu w aplikacji na Androida: kolor tła strony, ciemne przy otwartym odtwarzaczu (zawsze ciemnym).
function paintBars() { if (NATIVE) { try { NATIVE.bars(!pl.hidden || isDark()); } catch (e) { /* brak */ } } }
function paintTheme() {
  const root = document.documentElement;
  if (theme === 'auto' && nativeNight != null) root.setAttribute('data-theme', nativeNight ? 'dark' : 'light');
  else if (theme === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', theme);
  // pasek telefonu: przy wybranym motywie oba znaczniki dostają jego kolor, przy „jak w telefonie” wracają do swoich (data-c)
  const metas = Array.from(document.querySelectorAll('meta[name="theme-color"]'));
  const own = m => m.getAttribute('data-c') || m.getAttribute('content');
  const of = which => { const m = metas.find(x => (x.getAttribute('media') || '').indexOf(which) >= 0); return m ? own(m) : ''; };
  metas.forEach(m => m.setAttribute('content', theme === 'auto' ? own(m) : (of(theme) || own(m))));
  const b = $('theme-btn');
  if (b) b.setAttribute('aria-pressed', isDark() ? 'true' : 'false');
  document.querySelectorAll('input[name="motyw"]').forEach(r => { r.checked = r.value === theme; });
  paintBars();
}
function setTheme(v) {
  if (['auto', 'light', 'dark'].indexOf(v) < 0) return;
  theme = v;
  try { if (v === 'auto') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, v); } catch (e) { /* brak */ }
  paintTheme();
  stale.ustawienia = true;
}
if (darkMq) { const f = () => paintTheme(); if (darkMq.addEventListener) darkMq.addEventListener('change', f); else if (darkMq.addListener) darkMq.addListener(f); }
paintTheme();
function audioInit() {
  try {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); }
    if (ac && ac.state === 'suspended') ac.resume();
  } catch (e) { ac = null; }
}
function tone(f, d, at, g) {
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = 'triangle'; o.frequency.value = f;
  gn.gain.setValueAtTime(0.0001, at);
  gn.gain.exponentialRampToValueAtTime(g, at + 0.012);
  gn.gain.exponentialRampToValueAtTime(0.0001, at + d);
  o.connect(gn); gn.connect(ac.destination);
  o.start(at); o.stop(at + d + 0.03);
}
// Android dostaje wzór jako tekst „90,70,90” (wibracja, przerwa, wibracja… jak navigator.vibrate).
function buzz(p) { try { if (NATIVE) NATIVE.vibrate(String(p)); else if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* brak */ } }
function beep(kind) {
  if (kind === 'go') buzz(260); else if (kind === 'stop') buzz([90, 70, 90]); else if (kind === 'done') buzz([120, 80, 120, 80, 220]);
  if (effMode() === 'off' || !ac) return;
  try {
    const t = ac.currentTime + 0.01;
    if (kind === 'tick') tone(880, 0.1, t, 0.28);
    else if (kind === 'go') tone(1320, 0.4, t, 0.34);
    else if (kind === 'stop') { tone(700, 0.13, t, 0.3); tone(700, 0.13, t + 0.19, 0.3); }
    else if (kind === 'next') tone(990, 0.15, t, 0.26);
    else if (kind === 'done') { tone(660, 0.16, t, 0.3); tone(880, 0.16, t + 0.18, 0.3); tone(1320, 0.45, t + 0.36, 0.32); }
  } catch (e) { /* brak */ }
}
function speak(text) {
  if (effMode() !== 'voice' || !plVoice) return;
  if (NATIVE) { try { NATIVE.speak(text, 1.05); } catch (e) { /* brak */ } return; }
  try {
    const s = window.speechSynthesis;
    s.cancel();
    const u = new window.SpeechSynthesisUtterance(text);
    u.voice = plVoice; u.lang = plVoice.lang; u.rate = 1.05;
    s.speak(u);
  } catch (e) { /* brak */ }
}
function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10, h = n % 100;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}
function doseWords(b) {
  if (b.kind === 'time' && b.dur < 60) return b.dur + ' ' + plural(b.dur, 'sekunda', 'sekundy', 'sekund');
  if (b.kind === 'time') { const m = Math.round(b.dur / 60); return m + ' ' + plural(m, 'minuta', 'minuty', 'minut'); }
  const sets = b.sets + ' ' + plural(b.sets, 'seria', 'serie', 'serii');
  if (b.kind === 'hold' && b.rep > 1) {
    const rr = b.repRest || 3, w = holdWord(b) === 'Zwis' ? ['zwis', 'zwisy', 'zwisów'] : ['powtórzenie', 'powtórzenia', 'powtórzeń'];
    return sets + ' po ' + b.rep + ' ' + plural(b.rep, w[0], w[1], w[2]) + ': ' + b.hold + ' ' + plural(b.hold, 'sekunda', 'sekundy', 'sekund') + ' trzymania, ' + rr + ' ' + plural(rr, 'sekunda', 'sekundy', 'sekund') + ' przerwy';
  }
  if (b.kind === 'hold') return sets + ' po ' + b.hold + ' ' + plural(b.hold, 'sekundzie', 'sekundy', 'sekund');
  const r = b.reps.replace('–', ' do ');
  return sets + ' po ' + (/m/.test(b.reps) ? r.replace(/(\d+) m\b/, '$1 metrów') : r + ' powtórzeń');
}
function hush() { try { if (NATIVE) NATIVE.hush(); else if (hasSpeech) window.speechSynthesis.cancel(); } catch (e) { /* brak */ } }
let wake = null, wakeOk = null;
// Ekran włączony w treningu: Wake Lock w przeglądarce, flaga okna w aplikacji na Androida.
async function lockScreen() {
  if (NATIVE) { try { NATIVE.awake(true); wakeOk = true; } catch (e) { wakeOk = false; } paintHint(); return; }
  if (wake) return;
  try {
    if (!('wakeLock' in navigator)) { wakeOk = false; return; }
    wake = await navigator.wakeLock.request('screen');
    wakeOk = true;
    wake.addEventListener('release', () => { wake = null; });
  } catch (e) { wakeOk = false; wake = null; }
  paintHint();
}
function unlockScreen() { try { if (NATIVE) NATIVE.awake(false); else if (wake) wake.release(); } catch (e) { /* brak */ } wake = null; }

// ================= odtwarzacz =================
const el = {
  body: $('pl-body'), svg: $('pl-svg'), set: $('pl-set'), paused: $('pl-paused'), view: $('pl-view'),
  ex: $('pl-ex'), left: $('pl-left'), bar: $('pl-bar'), state: $('pl-state'), up: $('pl-upnext'), time: $('pl-time'), unit: $('pl-unit'),
  sub: $('pl-sub'), track: $('pl-track'), name: $('pl-name'), note: $('pl-note'), cues: $('pl-cues'), main: $('pl-main'),
  more: $('pl-more'), skipex: $('pl-skipex'), nx: $('pl-nx'), nxSvg: $('pl-nx-svg'), nxName: $('pl-nx-name'), nxDose: $('pl-nx-dose'),
  hint: $('pl-hint'), live: $('pl-live'), sound: $('pl-sound'), soundT: $('pl-sound-t'), tempo: $('pl-tempo'), tempoT: $('pl-tempo-t'),
  done: $('pl-done'), dnEyebrow: $('dn-eyebrow'), dnTitle: $('dn-title'), dnMsg: $('dn-msg'), dnMsgT: $('dn-msg-t'), dnNote: $('dn-note'), dnSaved: $('dn-saved'),
  sheet: $('pl-sheet'), shD: $('sh-d')
};
const LBL = { prep: 'Przygotuj się', hold: 'Trzymaj', time: 'Ćwicz', reps: 'Ćwicz', rest: 'Przerwa' };
const LEAD = 2, SIDE_LEAD = 3; // s przed pierwszym powtórzeniem (komunikat serii) i na zmianę strony
const sum = a => a.reduce((x, y) => x + y, 0);
const P = { open: false };

function fmt(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + pad(sec % 60); }
function fmtLen(sec) {
  if (sec < 60) return sec + ' s';
  return sec % 60 ? Math.floor(sec / 60) + ' min ' + (sec % 60) + ' s' : sec / 60 + ' min';
}
function estOf(s) {
  if (s.k === 'done') return 0;
  if (s.dur != null) return s.dur;
  if (!PL.countable(s.b)) return PL.repSec(s.b);
  const one = PL.repTop(s.b.reps) * sum(PL.rhythm(s.b.ex, PL.tempoOf(state, s.b.ex)));
  return PL.sidesOf(s.b) ? LEAD + one + SIDE_LEAD + one : LEAD + one;
}
function elapsed() { return ((P.paused ? P.pausedAt : Date.now()) - P.t0) / 1000; }
function setInert(v) {
  ['header.app-head', 'nav.tabs', 'main', 'footer'].forEach(q => { const n = document.querySelector(q); if (n) n.inert = v; });
}

function startSession(sid, btn) {
  const t = today(), dp = PL.dayPlan(t, state);
  // łydkę można zrobić także poza jej dniem (przycisk na stronie łydki) i przed startem planu barku
  const s = dp.sessions.find(x => x.id === sid) || (sid === CALF.SID ? CALF.session(state, t, true) : null);
  if (!s) return;
  audioInit();
  openPlayer(s, t, dp.practice && sid !== CALF.SID, btn);
}
// Ćwiczenie bez animacji: prosta plansza z ikoną rodzaju treningu.
const PLAIN_VB = '0 0 260 195';
function plainSvg(ex) {
  const g = {
    palce: '<rect x="70" y="70" width="120" height="26" rx="6" class="prop pt"/><path d="M98 96v26M118 96v30M138 96v30M158 96v26" class="ring" stroke-width="7" stroke-linecap="round"/>',
    sila: '<circle cx="104" cy="98" r="24" class="ring" stroke-width="8"/><circle cx="156" cy="98" r="24" class="ring" stroke-width="8"/><path d="M104 40v34M156 40v34" class="strap" stroke-width="3"/>',
    rozc: '<path d="M70 140h120" class="strap" stroke-width="4"/><circle cx="130" cy="62" r="12" class="bd"/><path d="M130 76q-6 28-34 52M130 76q10 30 40 52" class="strap" stroke-width="9" stroke-linecap="round" fill="none"/>'
  }[ex.t] || '<circle cx="130" cy="97" r="34" class="ring" stroke-width="8"/>';
  return '<rect x="0" y="0" width="260" height="195" class="halo"/>' + g;
}
function stageView(ex) { return ex.plain ? PLAIN_VB : A.view(ex).map(v => v.toFixed(1)).join(' '); }
function stageSvg(ex, t, pfx) { return ex.plain ? plainSvg(ex) : A.render(ex, t, pfx, { full: true }).svg; }
function stillOf(ex) { return ex.plain ? 0 : A.stillTime(ex); }
function startSingle(exId, btn) {
  const s = PL.singleSession(exId, PL.bodyKg(state, today()));
  if (!s) return;
  audioInit();
  openPlayer(s, today(), true, btn);
}
function openPlayer(session, date, practice, btn) {
  Object.assign(P, {
    open: true, finished: false, session, date, practice, single: !!session.single, steps: PL.steps(session), i: 0,
    paused: false, pausedAt: 0, autoPaused: false, t0: Date.now(), startedAt: Date.now(),
    ex: null, bi: -1, animT: 0, last: 0, beeped: {}, pain: null, partial: false, returnFocus: btn || null, measured: 0, cnt: null, repsBy: {},
    base: { rung: state.rung, rungGreen: state.rungGreen }, key: date + '|' + session.id,
    redo: !practice && PL.isDone(state, date, session.id), before: PL.progress(state, date)
  });
  P.est = P.steps.map(estOf);
  P.cum = [];
  let c = 0;
  P.est.forEach(x => { P.cum.push(c); c += x; });
  P.total = c;
  pl.style.setProperty('--c', 'var(' + (session.track ? BL.TRACKS[session.track].c : PL.PHASES[state.phase].c) + ')');
  el.done.hidden = true; el.sheet.hidden = true; el.body.hidden = false;
  pl.hidden = false;
  document.body.classList.add('in-player');
  setInert(true);
  paintBars();
  lockScreen();
  enterStep(0, 0);
  paintHint();
  el.main.focus({ preventScroll: true });
  cancelAnimationFrame(P.raf);
  P.raf = requestAnimationFrame(loop);
}
function closePlayer() {
  P.open = false;
  cancelAnimationFrame(P.raf);
  pl.hidden = true;
  document.body.classList.remove('in-player');
  setInert(false);
  paintBars();
  unlockScreen();
  hush();
  renderAll();
  let b = P.returnFocus && document.contains(P.returnFocus) ? P.returnFocus : null;
  if (!b && !P.single && !P.session.blockKey) b = panels.dzis.querySelector('[data-act="start"][data-s="' + (P.session && P.session.id) + '"]');
  if (b) b.focus({ preventScroll: true });
}

// Zwisy w serii i trzymanie na stronę (PL.steps): słowo w liczniku i nazwa strony kroku.
const holdWord = b => (/zwis/.test(b.ex) ? 'Zwis' : 'Powtórzenie');
function sideName(s) { const sd = PL.sidesOf(s.b); return sd ? sd[Math.min(1, (s.sd || 0) + (s.sw ? 1 : 0))] : ''; }
function upnextText(i) {
  const n = P.steps[i + 1];
  if (!n) return '';
  if (n.k === 'done') return 'Dalej: koniec i ocena bólu';
  if (n.k === 'rest') return 'Dalej: ' + (n.sw ? 'zmiana strony, ' : 'przerwa ') + fmtLen(n.dur);
  if (n.k === 'prep') return 'Dalej: ' + (n.r > 1 && n.ii === 0 ? 'runda ' + n.r + ', ' : '') + exOf(n.b.ex).name;
  if (n.b.kind === 'time') return 'Dalej: start, ' + fmtLen(n.dur);
  if (n.hs || n.sd != null) {
    const first = (n.h || 1) === 1 && !n.sd;
    return 'Dalej: ' + [first ? 'seria ' + n.set + ' z ' + n.sets : '', n.hs ? holdWord(n.b).toLowerCase() + ' ' + n.h + ' z ' + n.hs : '', n.sd != null ? sideName(n).toLowerCase() : ''].filter(Boolean).join(', ') + ', ' + n.dur + ' s';
  }
  return 'Dalej: seria ' + n.set + ' z ' + n.sets + (n.b.kind === 'hold' ? ', ' + n.dur + ' s' : '');
}
function drawStage(t) { el.svg.innerHTML = stageSvg(P.ex, t, 'pl'); }

function enterStep(i, carry) {
  P.i = i;
  P.t0 = Date.now() - (carry || 0) * 1000;
  if (P.paused) P.pausedAt = Date.now();
  P.beeped = {};
  const s = P.steps[i];
  if (s.k === 'done') { finish(false); return; }
  const kind = s.k === 'work' ? s.b.kind : s.k;
  P.kind = kind;
  pl.dataset.kind = kind;
  P.cnt = kind === 'reps' && PL.countable(s.b) ? countStart(s) : null;
  pl.classList.toggle('is-count', !!P.cnt);
  el.tempo.hidden = !PL.countable(s.b);
  if (!el.tempo.hidden) paintTempo(s.b.ex);
  const ex = exOf(s.b.ex);
  if (ex !== P.ex) {
    P.ex = ex; P.animT = 0;
    el.svg.setAttribute('viewBox', stageView(ex));
    el.svg.setAttribute('aria-label', 'Animacja: ' + ex.name);
    el.view.textContent = ex.view || ''; el.view.hidden = !ex.view;
  }
  if (kind === 'rest' || reduce || ex.plain) drawStage(stillOf(ex)); else drawStage(P.animT);
  if (s.bi !== P.bi) {
    P.bi = s.bi;
    el.body.scrollTop = 0;
    el.name.textContent = ex.name;
    // runda jest w wierszu serii pod nazwą stanu (nagłówek musi się zmieścić na 320 px)
    const nItems = P.session.blocks.length;
    el.ex.textContent = P.single ? 'Ćwiczenie z atlasu' : 'Ćwiczenie ' + (s.ii + 1) + ' z ' + nItems;
    el.cues.innerHTML = '';
    ex.cues.slice(0, 3).forEach(c => { const li = document.createElement('li'); li.textContent = c; el.cues.appendChild(li); });
    // następne ćwiczenie: kolejne na liście albo pierwsze z następnej rundy
    const nb = s.bi + 1 < nItems * (s.rounds || 1) ? P.session.blocks[(s.ii + 1) % nItems] : null;
    if (nb) {
      const ne = exOf(nb.ex);
      el.nxSvg.setAttribute('viewBox', stageView(ne));
      el.nxSvg.innerHTML = stageSvg(ne, stillOf(ne), 'nx');
      el.nxName.textContent = ne.name;
      el.nxDose.textContent = PL.dose(nb) + (nb.note ? ' · ' + nb.note : '');
      el.nx.classList.remove('is-last');
    } else {
      el.nxSvg.innerHTML = '';
      el.nxName.textContent = 'To ostatnie ćwiczenie';
      el.nxDose.textContent = 'Potem krótka ocena bólu';
      el.nx.classList.add('is-last');
    }
  }
  const newRound = s.k === 'prep' && s.r > 1 && s.ii === 0;
  el.state.textContent = newRound ? 'Przerwa' : (kind === 'rest' ? (s.sw ? 'Zmiana strony' : s.b.restLbl) : (s.k === 'work' ? s.b.lbl : '')) || LBL[kind];
  // krótka przerwa między zwisami i zmiana strony są w środku serii
  const inSet = s.k === 'rest' && (s.short || s.sw);
  const setTxt = s.b.kind === 'time' || s.b.sets === 1 ? '' : 'Seria ' + (s.k === 'prep' ? 1 : s.k === 'rest' && !inSet ? s.set + 1 : s.set) + ' z ' + s.b.sets;
  const rTxt = s.rounds > 1 ? 'Runda ' + s.r + ' z ' + s.rounds : '';
  const hTxt = s.hs && (s.k === 'work' || s.short) ? holdWord(s.b) + ' ' + s.h + ' z ' + s.hs : '';
  el.set.textContent = [rTxt, setTxt, hTxt, s.sd != null && s.k !== 'prep' ? sideName(s) : ''].filter(Boolean).join(' · ');
  P.setLine = el.set.textContent;
  paintSide();
  el.up.textContent = upnextText(i);
  let note = s.b.note || '';
  if (s.k === 'prep') note = PL.dose(s.b) + (s.b.note ? ' · ' + s.b.note : '');
  if (s.b.side && s.k !== 'rest') note += (note ? ' · ' : '') + s.b.side;
  el.note.textContent = note;
  if (P.cnt) {
    el.time.textContent = '0';
    el.unit.textContent = 'z ' + P.cnt.top;
  } else if (kind === 'reps') {
    el.time.textContent = s.b.reps.replace(/ na rękę$/, '');
    el.unit.textContent = /m/.test(s.b.reps) ? (/na rękę/.test(s.b.reps) ? 'na rękę' : '') : 'powt.';
  } else el.unit.textContent = '';
  el.more.hidden = !(s.k === 'prep' || s.k === 'rest');
  el.more.textContent = s.k === 'prep' ? '+15 s na przygotowanie' : '+15 s przerwy';
  paintControls();
  paint();
  // dźwięk i komunikat
  let say = '';
  if (kind === 'prep') {
    beep('next');
    say = (s.bi === 0 ? 'Zaczynamy. ' : newRound ? 'Przerwa. Potem runda ' + s.r + ' z ' + s.rounds + ': ' : 'Następne ćwiczenie: ') + ex.name.replace(' — ', ', ') + '. ' + doseWords(s.b) + (s.b.side ? '. ' + s.b.side : '') + '.';
    speak(say);
  } else if (kind === 'hold' || kind === 'time') {
    beep('go');
    const firstHang = (s.h || 1) === 1;
    if (s.b.lbl) speak(s.b.lbl + (kind === 'hold' && s.sets > 1 ? ', ' + s.set + ' z ' + s.sets : '') + (s.dur >= 60 ? ', ' + Math.round(s.dur / 60) + ' ' + plural(Math.round(s.dur / 60), 'minuta', 'minuty', 'minut') : ''));
    else if (s.sd != null && firstHang) speak(sideName(s));
    else if (s.set === 1 && firstHang) speak(kind === 'time' ? 'Start' : 'Trzymaj');
    say = (s.b.lbl || LBL[kind]) + (kind === 'hold' ? ', seria ' + s.set + ' z ' + s.sets : '') + (s.hs ? ', ' + holdWord(s.b).toLowerCase() + ' ' + s.h + ' z ' + s.hs : '') + (s.sd != null ? ', ' + sideName(s).toLowerCase() : '');
  } else if (kind === 'reps') {
    beep('go');
    say = (s.b.lbl ? s.b.lbl + ', ' : 'Seria ' + s.set + ' z ' + s.sets + ', ') + s.b.reps.replace('–', ' do ');
    speak(s.b.lbl ? s.b.lbl + ', ' + s.b.reps : 'Seria ' + s.set + (P.cnt && P.cnt.sides ? '. ' + P.cnt.sides[0] : s.b.side && s.set === 1 ? '. ' + s.b.side : ''));
  } else if (kind === 'rest' && s.short) {
    // krótka przerwa między zwisami: tylko sygnał końca zwisu, bez głosu (co kilka sekund byłby za gęsto)
    say = 'Przerwa ' + s.dur + ' ' + plural(s.dur, 'sekunda', 'sekundy', 'sekund');
  } else if (kind === 'rest' && s.sw) {
    speak('Zmiana. ' + sideName(s));
    say = 'Zmiana strony, potem ' + sideName(s).toLowerCase();
  } else if (kind === 'rest') {
    speak(s.b.restLbl || 'Przerwa');
    say = (s.b.restLbl || 'Przerwa') + ' ' + s.dur + ' ' + plural(s.dur, 'sekunda', 'sekundy', 'sekund');
  }
  el.live.textContent = say ? say.replace(' — ', ', ') : '';
}
function paintControls() {
  const reps = P.kind === 'reps', c = P.cnt;
  const cur = P.steps && P.steps[P.i];
  // pauza działa na zegar: czas, trzymanie i liczenie powtórzeń (seria bez liczenia czeka na „Seria zrobiona”)
  const resume = P.paused && (!reps || !!c);
  el.main.textContent = resume ? 'Wznów' : c ? (c.sides && c.side === 0 ? 'Zmień stronę' : 'Koniec serii') : reps ? ((cur && cur.b && cur.b.doneLbl) || 'Seria zrobiona') : 'Pauza';
  el.main.classList.toggle('is-done-btn', reps && !resume);
  el.main.setAttribute('aria-pressed', resume ? 'true' : 'false');
  el.paused.hidden = !resume;
  pl.classList.toggle('is-paused', resume);
}
function paint() {
  const s = P.steps[P.i];
  if (!s || s.k === 'done') return;
  const e = elapsed();
  if (P.cnt) {
    const c = P.cnt;
    el.time.textContent = String(c.n);
    el.track.style.transform = 'scaleX(' + c.frac.toFixed(4) + ')';
    el.sub.textContent = !c.started ? (c.side ? 'Teraz: ' + c.sides[1].toLowerCase() : 'Liczenie za chwilę')
      : c.pend ? PL.TEMPO_NAMES[c.t] + ' od następnego powtórzenia'
        : PL.TEMPO_NAMES[c.t] + ' · ' + String(sum(c.rh)).replace('.', ',') + ' s na powtórzenie';
  } else if (s.dur != null) {
    el.time.textContent = fmt(s.dur - e);
    el.track.style.transform = 'scaleX(' + Math.min(1, Math.max(0, e / s.dur)).toFixed(4) + ')';
    el.sub.textContent = '';
  } else {
    el.track.style.transform = 'scaleX(0)';
    el.sub.textContent = 'Czas serii ' + fmt(e);
  }
  const doneSec = P.cum[P.i] + Math.min(Math.max(0, e), P.est[P.i]);
  el.bar.style.transform = 'scaleX(' + Math.min(1, doneSec / P.total).toFixed(4) + ')';
  const left = Math.max(0, P.total - doneSec);
  const mins = left < 60 ? 'mniej niż minuta' : 'ok. ' + Math.ceil(left / 60) + ' min';
  el.left.textContent = P.single ? mins : P.practice ? 'próba · ' + mins : mins + ' do końca';
}
function paintHint() {
  if (!P.open) return;
  const first = P.steps && P.i <= 1;
  el.hint.hidden = !(first && wakeOk === false);
  el.hint.textContent = 'Ekran może się wygasić w trakcie. Na czas treningu wydłuż autoblokadę w ustawieniach telefonu.';
}
function setPaused(v) {
  if (v === P.paused) return;
  if (v) { P.paused = true; P.pausedAt = Date.now(); }
  else { P.t0 += Date.now() - P.pausedAt; P.paused = false; P.pausedAt = 0; }
  paintControls();
  paint();
}
function loop(ts) {
  if (!P.open) return;
  P.raf = requestAnimationFrame(loop);
  const dt = P.last ? Math.min(0.1, (ts - P.last) / 1000) : 0;
  P.last = ts;
  if (P.finished) return;
  const s = P.steps[P.i];
  if (s.dur != null && !P.paused) {
    const rem = s.dur - elapsed();
    const c = Math.ceil(rem);
    const ticks = s.k !== 'work' || s.b.kind === 'time' || s.dur >= 15;
    if (ticks && c >= 1 && c <= 3 && !P.beeped[c] && s.dur > 4) { P.beeped[c] = 1; beep('tick'); }
    if (rem <= 0) { advance(Math.min(-rem, 15)); return; }
  }
  if (P.cnt && !P.paused) { countTick(); if (P.finished || !P.open) return; }
  paint();
  if (!P.paused && P.kind !== 'rest' && !reduce && !P.ex.plain) {
    // przy liczeniu animacja idzie w tempie: jedna pętla na powtórzenie (wykrok: dwa)
    if (P.cnt) { const per = P.ex.perLoop || 1; P.animT = P.cnt.started ? ((P.cnt.n % per) + P.cnt.frac) / per * A.prep(P.ex).total : 0; }
    else P.animT += dt;
    drawStage(P.animT);
  }
  if (P.i > 1 && !el.hint.hidden) el.hint.hidden = true;
}
function advance(carry) {
  const s = P.steps[P.i], n = P.steps[P.i + 1];
  if (s && s.k === 'work' && s.b.measure) P.measured = Math.round(elapsed());
  // Koniec napięcia sygnalizuje dwutonowy dźwięk; przed nowym ćwiczeniem i na końcu grają ich własne sygnały.
  if (s.k === 'work' && s.b.kind !== 'reps' && n && n.k === 'rest') beep('stop');
  enterStep(P.i + 1, carry || 0);
}
function goNext() { if (P.finished) return; if (P.cnt) stopCount(true); else advance(0); }
function goBack() {
  if (P.finished) return;
  if ((P.kind !== 'reps' || P.cnt) && elapsed() > 3) enterStep(P.i, 0);
  else enterStep(Math.max(0, P.i - 1), 0);
}
function skipExercise() {
  const bi = P.steps[P.i].bi;
  let j = P.i + 1;
  while (j < P.steps.length && P.steps[j].k !== 'done' && P.steps[j].bi === bi) j++;
  enterStep(j, 0);
}
function mainAction() {
  if (P.finished) return;
  if (P.cnt) { if (P.paused) setPaused(false); else stopCount(false); }
  else if (P.kind === 'reps') advance(0);
  else setPaused(!P.paused);
}

// ---------- liczenie powtórzeń w tempie ----------
// Liczy do górnej granicy zakresu w tempie ćwiczenia (PL.rhythm): sygnał na zmianie fazy, liczba na końcu powtórzenia.
// Po ostatnim powtórzeniu seria kończy się sama; „Koniec serii” kończy wcześniej i zapisuje, ile było.
// Ćwiczenie na stronę liczy najpierw jedną stronę, potem drugą. Zmiana tempa działa od następnego powtórzenia.
function countStart(s) {
  const t = PL.tempoOf(state, s.b.ex);
  return { top: PL.repTop(s.b.reps), sides: PL.sidesOf(s.b), side: 0, got: [], t, rh: PL.rhythm(s.b.ex, t), pend: null, go: LEAD, base: 0, n: 0, started: false, ph: 0, frac: 0 };
}
function countTick() {
  const c = P.cnt, e = elapsed();
  // po ostatnim powtórzeniu chwila na usłyszenie liczby, potem druga strona albo przerwa
  if (c.endAt != null) { if (e >= c.endAt) { c.endAt = null; nextSide(); } return; }
  if (e < c.go) { c.frac = 0; return; }
  if (!c.started) { c.started = true; cue('rep'); }
  let D = sum(c.rh);
  const k = Math.floor((e - c.go) / D), n = Math.min(c.top, c.base + k);
  if (n > c.n) {
    c.n = n;
    sayCount(n);
    if (n >= c.top) { c.got[c.side] = n; c.endAt = e + 0.9; c.frac = 1; return; }
    // nowe tempo od następnego powtórzenia: nowa oś czasu od tej granicy
    if (c.pend) { c.go += k * D; c.base = n; c.rh = c.pend; c.pend = null; D = sum(c.rh); }
    c.ph = 0;
  }
  const w = (e - c.go) - (c.n - c.base) * D;
  let acc = 0, ph = 0;
  while (ph < c.rh.length - 1 && w >= acc + c.rh[ph]) { acc += c.rh[ph]; ph++; }
  if (ph !== c.ph) { c.ph = ph; if (ph > 0) cue('turn'); }
  c.frac = Math.max(0, Math.min(1, w / D));
}
function sayCount(n) {
  if (effMode() === 'voice' && plVoice) speak(String(n)); else cue('rep');
  if (effMode() === 'off') buzz(40);
}
function cue(kind) {
  if (effMode() === 'off' || !ac) return;
  try {
    const t = ac.currentTime + 0.01;
    if (kind === 'turn') tone(620, 0.07, t, 0.16); else tone(990, 0.09, t, 0.24);
  } catch (e) { /* brak */ }
}
// Koniec strony albo serii: przy ćwiczeniu na stronę najpierw druga strona, potem zapis i dalej.
function nextSide() {
  const c = P.cnt;
  if (c.sides && c.side === 0) {
    Object.assign(c, { side: 1, n: 0, base: 0, started: false, ph: 0, frac: 0, go: elapsed() + SIDE_LEAD, endAt: null });
    if (c.pend) { c.rh = c.pend; c.pend = null; }
    beep('next');
    speak(c.sides[1]);
    el.live.textContent = c.sides[1];
    paintSide(); paintControls(); paint();
    return;
  }
  keepSet(c);
  P.cnt = null;
  const n = P.steps[P.i + 1];
  if (n && n.k === 'rest') beep('stop');
  advance(0);
}
// Wynik serii: przy ćwiczeniu na stronę słabsza strona, a bez obu stron seria zostaje niepoliczona.
// Pusty wynik nie zastępuje wcześniejszego (powrót do zrobionej serii i od razu „Dalej”).
function keepSet(c) {
  const g = c.got;
  const v = c.sides ? (g[0] != null && g[1] != null ? Math.min(g[0], g[1]) : null) : g[0] != null ? g[0] : null;
  if (v != null || !Object.prototype.hasOwnProperty.call(P.repsBy, P.i)) P.repsBy[P.i] = v;
}
// „Koniec serii” (all = false; przy pierwszej stronie „Zmień stronę”) albo „Dalej” (all = true: cała seria).
function stopCount(all) {
  const c = P.cnt;
  c.got[c.side] = c.n > 0 ? c.n : null;
  if (all) c.side = 1;
  nextSide();
}
// Przerwanie treningu w trakcie serii: zostaje to, co już policzone.
function keepCount() {
  const c = P.cnt;
  if (!c) return;
  if (c.n > 0) c.got[c.side] = c.n;
  keepSet(c);
}
function paintSide() {
  const c = P.cnt, t = [P.setLine || '', c && c.sides ? c.sides[c.side] : ''].filter(Boolean).join(' · ');
  el.set.textContent = t;
  el.set.hidden = !t;
}
function paintTempo(exId) {
  const t = PL.tempoOf(state, exId), n = PL.TEMPO_NAMES[t];
  el.tempoT.textContent = n;
  el.tempo.dataset.t = t;
  el.tempo.setAttribute('aria-label', 'Tempo powtórzeń: ' + n.toLowerCase() + '. Zmień');
}
// Tempo zapisuje się dla ćwiczenia (bez przerysowania stron pod odtwarzaczem).
function cycleTempo() {
  const s = P.steps[P.i];
  if (!s || !PL.countable(s.b)) return;
  const nx = PL.TEMPOS[(PL.TEMPOS.indexOf(PL.tempoOf(state, s.b.ex)) + 1) % PL.TEMPOS.length];
  PL.setTempo(state, s.b.ex, nx, now());
  state.updated = now(); saveLocal(); persist(); syncSoon();
  stale.blok = true;
  if (P.cnt) { P.cnt.t = nx; const rh = PL.rhythm(s.b.ex, nx); if (P.cnt.started) P.cnt.pend = rh; else P.cnt.rh = rh; }
  paintTempo(s.b.ex);
  paint();
  el.live.textContent = 'Tempo: ' + PL.TEMPO_NAMES[nx].toLowerCase();
}
// Policzone powtórzenia do wpisu bloku: [{ ex, n: [5, 5, 4] }] w kolejności ćwiczeń (null = seria bez liczenia).
// Ćwiczenie bez żadnej policzonej serii (np. przerwany trening) nie trafia do wpisu.
function repsLog() {
  const out = [], pos = {};
  P.steps.forEach((s, i) => {
    if (s.k !== 'work' || !PL.countable(s.b)) return;
    if (!(s.ii in pos)) { pos[s.ii] = out.length; out.push({ ex: s.b.ex, n: [] }); }
    out[pos[s.ii]].n.push(Object.prototype.hasOwnProperty.call(P.repsBy, i) ? P.repsBy[i] : null);
  });
  const got = out.filter(r => r.n.some(v => v != null));
  return got.length ? got : null;
}

// ---------- koniec sesji: ocena bólu, punkty, poziom, odznaki ----------
const MSG = {
  ok: 'Zielone: tak trzymaj, następny trening według planu.',
  warn: 'Żółte: następnym razem ten sam poziom i lżej, aż wróci zielone.',
  bad: 'Czerwone: przerwij ćwiczenie, które bolało, i cofnij się o krok. Ostry ból, przeskakiwanie albo mrowienie: skonsultuj się z fizjoterapeutą.'
};
// Łydka: po jej sesji oraz po marszach i biegach w trakcie jej rehabilitacji pytanie o ból dotyczy łydki, nie barku.
const MSG_CALF = {
  ok: 'Zielone: tak trzymaj.',
  warn: 'Żółte: zostań na tym poziomie, aż ból spadnie do 3.',
  bad: 'Czerwone: następnym razem poziom niżej. Trzask, obrzęk albo brak siły, żeby stanąć na palcach: idź do lekarza.'
};
const MSG_WALK = {
  ok: 'Zielone: następnym razem tak samo.',
  warn: 'Żółte: następnym razem krócej i wolniej.',
  bad: 'Czerwone: zrób 2–3 dni przerwy. Trzask, obrzęk albo brak siły, żeby stanąć na palcach: idź do lekarza.'
};
function calfPain() {
  if (P.session.run) return !!BL.calfMode(state, P.date);
  return P.session.id === CALF.SID || (P.single && exOf(P.session.blocks[0].ex).ph === CALF.SID);
}
// Sesja łydki zaraz po tej sesji barku (null, gdy dziś jej nie ma albo już zrobiona).
function nextCalf() {
  if (P.practice || P.session.blockKey || P.session.id === CALF.SID) return null;
  const ss = PL.dayPlan(P.date, state).sessions, i = ss.findIndex(s => s.id === CALF.SID);
  return i > 0 && ss[i - 1].id === P.session.id && !PL.isDone(state, P.date, CALF.SID) ? ss[i] : null;
}
function logEntry() {
  if (P.session.blockKey) return BL.entryOf(state, P.date, P.session.blockKey);
  return state.log[P.date] && state.log[P.date][P.session.id];
}
const entryPts = e => (P.session.blockKey ? BL.entryPoints(e) : PL.entryPoints(P.session.id, e));
function finish(partial) {
  P.finished = true; P.partial = partial;
  const secs = Math.round((Date.now() - P.startedAt) / 1000);
  beep('done');
  speak(partial ? 'Koniec.' : 'Koniec treningu. Oceń ból.');
  el.live.textContent = partial ? 'Trening przerwany' : 'Sesja zrobiona';
  if (!P.practice && P.session.blockKey) {
    const b = BL.getBlock(state, P.session.blockId) || { id: P.session.blockId, t: P.session.track, kind: 'timed', name: P.session.title };
    const data = { dur: secs, partial };
    if (P.session.run) data.sec = P.measured || secs;
    const hg = BL.hangOf(b);
    if (hg) { data.mm = hg.mm; const kg = BL.hangKg(state, b); if (kg != null) data.kg = kg; }
    const reps = repsLog();
    if (reps) data.reps = reps;
    BL.logBlock(state, P.date, P.session.blockKey, b, data, now());
    commit();
  } else if (!P.practice) {
    const x = { done: true, at: now(), dur: secs, pain: null, label: P.session.label };
    if (partial) x.partial = true;
    (state.log[P.date] = state.log[P.date] || {})[P.session.id] = x;
    commit();
  }
  el.body.hidden = true; el.sheet.hidden = true; el.done.hidden = false;
  pl.dataset.kind = 'done';
  el.bar.style.transform = 'scaleX(' + (partial ? Math.min(1, (P.cum[P.i] || 0) / P.total) : 1) + ')';
  el.left.textContent = '';
  el.ex.textContent = partial ? 'Przerwane' : 'Koniec';
  el.dnEyebrow.textContent = P.session.label + ' · ' + Math.max(1, Math.round(secs / 60)) + ' min' + (P.practice && !P.single ? ' · próba' : '');
  el.dnTitle.textContent = partial ? 'Trening przerwany' : P.single ? 'Ćwiczenie skończone' : P.practice ? 'Próba skończona' : 'Sesja zrobiona';
  el.done.querySelectorAll('[data-pain]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  el.dnMsg.hidden = true;
  el.dnNote.value = '';
  const calf = calfPain(), cs = nextCalf();
  $('dn-q').textContent = calf ? 'Jak mocno bolała łydka?' : 'Jaki był najmocniejszy ból w trakcie?';
  el.dnNote.placeholder = calf ? 'np. ciągnęło nad piętą' : 'np. zwis ciągnął pod pachą';
  $('dn-calf').hidden = !cs;
  if (cs) $('dn-calf').textContent = 'Dalej: łydka, ok. ' + Math.round(PL.seconds(cs) / 60) + ' min';
  el.done.querySelector('[data-pl="close"]').classList.toggle('secondary', !!cs);
  $('dn-note-wrap').hidden = P.practice;
  el.dnSaved.textContent = P.single ? 'Ćwiczenia z atlasu się nie zapisują i nie dają punktów.'
    : P.practice ? 'Próba: nic się nie zapisuje. Plan zaczyna się ' + PL.longDate(state.start) + '.'
    : P.session.run ? 'Zapisane. Dopisz dystans, a policzę tempo.' : hangSaved() ? hangSaved() : P.session.blockKey ? 'Zapisane w dzienniku.'
    : 'Zapisane. Jutro rano zapytam, jak ' + (calf ? 'łydka' : 'bark') + ' po treningu.';
  const rl = $('dn-runlog'), he = P.practice ? null : hangEntry();
  if (rl) {
    rl.hidden = !((P.session.run || he) && !P.practice);
    rl.textContent = P.session.run ? 'Dopisz dystans' : he && typeof he.kg === 'number' ? 'Zmień obciążenie' : 'Dopisz obciążenie';
  }
  paintGain();
  el.dnTitle.focus({ preventScroll: true });
}
// Wpis treningu palców ze zwisem (null dla innych sesji).
function hangEntry() {
  if (!P.session.blockKey) return null;
  const e = logEntry();
  return e && e.mm ? e : null;
}
function hangSaved() {
  const e = P.practice ? null : hangEntry();
  if (!e) return '';
  if (typeof e.kg !== 'number') return 'Zapisane. Dopisz obciążenie, a policzę % wagi.';
  const p = BL.hangPct(state, P.date, e);
  return 'Zapisane: ' + BL.kgText(e.kg) + (p ? ', ' + p + '% wagi' : '') + '. Inne? Zmień poniżej.';
}
function paintGain() {
  const box = $('dn-pts');
  if (!box) return;
  if (P.practice) { box.hidden = true; return; }
  box.hidden = false;
  const before = P.before, after = prog;
  const gain = Math.max(0, after.total - before.total);
  const e = logEntry();
  const lines = [];
  if (P.redo) lines.push(['Ta sesja była już dziś zaliczona, punkty liczą się raz', '']);
  else if (e) {
    const rate = P.session.blockKey ? BL.RATE_PTS : PL.PAIN_PTS;
    const base = entryPts(Object.assign({}, e, { pain: null, rpe: null, cp: null })), rated = e.pain != null || e.cp != null;
    lines.push([e.partial ? 'Przerwany trening (połowa)' : P.session.blockKey ? P.session.title : 'Sesja', '+' + base]);
    lines.push(rated ? ['Ocena bólu', '+' + rate] : ['Oceń ból poniżej', '+' + rate + ' do zdobycia']);
    let other = gain - base - (rated ? rate : 0);
    const w = newWins(before, after);
    w.ch.forEach(c => { lines.push(['Wyzwanie: ' + c.name, '+' + c.pts]); other -= c.pts; });
    w.rec.forEach(r => { lines.push(['Rekord: ' + r.name.toLowerCase(), '+' + r.pts]); other -= r.pts; });
    if (other > 0) {
      const nb = newBadges(before, after).map(b => b.id);
      const label = nb.indexOf('tydzien') >= 0 ? 'Pełny tydzień' : nb.indexOf('powrot') >= 0 ? 'Powrót po przerwie' : PL.STREAK.some(x => x[0] === after.streak) ? after.streak + ' dni z rzędu' : 'Bonus';
      lines.push([label, '+' + other]);
    }
  }
  $('dn-gain').textContent = '+' + gain;
  $('dn-why').innerHTML = lines.map(l => `<li><span>${V.esc(l[0])}</span><b>${V.esc(l[1])}</b></li>`).join('');
  // poziom tego rodzaju treningu (wspinanie: wspinanie, palce, siła; bieganie: bieg); rehabilitacja: tylko suma punktów
  const tr = P.session.track, kind = tr === 'bieg' ? 'run' : (tr === 'wspin' || tr === 'palce' || tr === 'sila') ? 'climb' : '';
  if (kind) {
    const l = after[kind], tag = kind === 'climb' ? V.gtag(l.name) : V.rtag(l.short);
    $('dn-level').innerHTML = (l.i > before[kind].i ? `<p class="dn-up">${kind === 'climb' ? 'Wspinanie' : 'Bieganie'}: nowy poziom ${kind === 'climb' ? V.gtag(l.name, 'lg') : V.rtag(l.short, 'lg')}</p>` : '') +
      `<div class="dn-grade">${tag}<div>${V.bar(l.pct)}<p>${V.levelLine(l)}</p></div></div>`;
  } else $('dn-level').innerHTML = `<p class="dn-tot">Razem ${after.total} pkt</p>`;
  const nb = newBadges(before, after);
  $('dn-badges').innerHTML = nb.length ? '<p class="dn-bh">Nowa odznaka</p><ul>' + nb.map(b => `<li><b>${V.esc(b.name)}</b> ${V.esc(b.desc)}</li>`).join('') + '</ul>' : '';
}
function setPain(v) {
  P.pain = v;
  el.done.querySelectorAll('[data-pain]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.pain === v ? 'true' : 'false'));
  const lv = V.painLevel(v), calf = calfPain();
  let text = (!calf ? MSG : P.session.run ? MSG_WALK : MSG_CALF)[lv];
  if (!P.practice) {
    const e = logEntry();
    if (e) { e[calf && P.session.run ? 'cp' : 'pain'] = v; if (P.session.blockKey) e.at = now(); }
    if (P.session.id === CALF.SID && lv === 'ok') { const s = CALF.status(state, P.date); if (s.need) text += ' Dobre treningi z rzędu: ' + s.good + ' z ' + s.need + '.'; }
    if (P.session.ladder) text += ' ' + ladder(v);
    commit();
    paintGain();
  }
  el.dnMsg.className = 'alert ' + lv;
  el.dnMsgT.textContent = text;
  el.dnMsg.hidden = false;
}
function ladder(p) {
  let r = P.base.rung, g = P.base.rungGreen;
  let msg;
  if (p <= 2) {
    g += 1;
    if (g >= 2 && r < 5) { r += 1; g = 0; msg = 'Drugi trening bez bólu: od następnego razu szczebel ' + r + ' (+' + PL.RUNG_PTS + ' pkt).'; }
    else msg = 'Szczebel ' + r + ': ' + Math.min(g, 2) + '/2 treningów bez bólu.';
  } else if (p >= 6) { g = 0; r = Math.max(1, r - 1); msg = 'Następnym razem szczebel ' + r + '.'; }
  else if (p >= 4) { g = 0; msg = 'Licznik treningów bez bólu wraca do 0/2.'; }
  else msg = 'Szczebel ' + r + ' bez zmian: do awansu liczy się ból 0–2.';
  state.rung = r; state.rungGreen = Math.min(g, 2);
  state.events = (state.events || []).filter(ev => ev.s !== P.key);
  if (r > P.base.rung) PL.addEvent(state, { k: 'rung', r, d: P.date, s: P.key });
  return msg;
}
let noteTimer = 0;
el.dnNote.addEventListener('input', () => {
  if (P.practice) return;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    noteTimer = 0;
    const e = logEntry();
    if (!e) return;
    const v = el.dnNote.value.trim().slice(0, 140);
    if (v) e.note = v; else delete e.note;
    commit();
  }, 700);
});
function flushNote() { if (noteTimer) { clearTimeout(noteTimer); noteTimer = 0; const e = logEntry(); if (e && !P.practice) { const v = el.dnNote.value.trim().slice(0, 140); if (v) e.note = v; else delete e.note; commit(); } } }

// ---------- przerwanie ----------
function openSheet() {
  P.sheetPaused = !P.paused;
  setPaused(true);
  const bi = P.steps[P.i].bi;
  el.shD.textContent = P.single ? 'Ćwiczenie z atlasu się nie zapisuje.' : 'Zrobione ćwiczenia: ' + bi + ' z ' + P.session.blocks.length * Math.max(1, P.session.rounds || 1) + '.' + (P.practice ? ' To próba, więc nic się nie zapisze.' : ' Przerwana sesja daje połowę punktów.');
  el.sheet.hidden = false;
  const r = el.sheet.querySelector('[data-pl="resume"]');
  if (r) r.focus();
}
function closeSheet() {
  el.sheet.hidden = true;
  if (P.sheetPaused) setPaused(false);
  el.main.focus({ preventScroll: true });
}

// ---------- obsługa przycisków odtwarzacza ----------
pl.addEventListener('click', e => {
  const b = e.target.closest('[data-pl],[data-pain]');
  if (!b || !pl.contains(b)) return;
  audioInit();
  if (b.dataset.pain != null) { setPain(+b.dataset.pain); return; }
  switch (b.dataset.pl) {
    case 'main': mainAction(); break;
    case 'next': goNext(); break;
    case 'back': goBack(); break;
    case 'more': P.t0 += 15000; paint(); break;
    case 'skipex': skipExercise(); break;
    case 'exit': if (P.finished) { flushNote(); closePlayer(); } else openSheet(); break;
    case 'resume': closeSheet(); break;
    case 'finish': el.sheet.hidden = true; P.paused = false; keepCount(); finish(true); break;
    case 'quit': closePlayer(); break;
    case 'close': flushNote(); closePlayer(); break;
    case 'calf': { const s = nextCalf(); if (s) { flushNote(); openPlayer(s, P.date, false, P.returnFocus); } break; }
    case 'runlog': { flushNote(); const d = P.date, k = P.session.blockKey; closePlayer(); openLog(d, k); break; }
    case 'tempo': cycleTempo(); break;
    case 'sound': {
      const order = plVoice ? ['voice', 'beep', 'off'] : ['beep', 'off'];
      const cur = order.indexOf(effMode());
      setMode(order[(cur + 1) % order.length]);
      if (mode !== 'off') beep('next');
      break;
    }
  }
});
function paintSound() {
  if (!el.sound) return;
  const m = effMode();
  el.soundT.textContent = m === 'voice' ? 'Głos' : m === 'beep' ? 'Sygnały' : 'Cisza';
  el.sound.dataset.mode = m;
  el.sound.setAttribute('aria-label', 'Dźwięk: ' + (m === 'voice' ? 'sygnały i głos' : m === 'beep' ? 'tylko sygnały' : 'wyciszony') + '. Zmień');
}
// Escape i przycisk Wstecz w telefonie: zamyka pytanie o przerwanie, zamyka zakończony trening albo pyta, czy przerwać.
function playerEscape() {
  if (!el.sheet.hidden) closeSheet();
  else if (P.finished) { flushNote(); closePlayer(); }
  else openSheet();
}
document.addEventListener('keydown', e => {
  if (!P.open) return;
  const tag = (e.target && e.target.tagName) || '';
  if (e.key === 'Escape') {
    e.preventDefault();
    playerEscape();
    return;
  }
  if (P.finished || !el.sheet.hidden || tag === 'INPUT') return;
  if (e.key === ' ' || e.key === 'Enter') { if (tag === 'BUTTON') return; e.preventDefault(); mainAction(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goBack(); }
});
// Krótkie wyjście z aplikacji nie zatrzymuje zegara; po dłuższym (ekran zgasł) trening czeka na „Wznów”.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (syncTimer) syncNow();
    if (P.open && !P.finished && !P.paused) { P.autoPaused = true; P.paused = true; P.pausedAt = Date.now(); }
    return;
  }
  if (P.open) {
    if (P.autoPaused) {
      P.autoPaused = false;
      if (Date.now() - P.pausedAt <= 15000) { P.paused = false; P.pausedAt = 0; }
      paintControls();
    }
    lockScreen();
  }
  if (today() !== shownDay && !P.open) renderAll();
  if (Date.now() - lastSync > 30000) syncSoon(0);
});
window.addEventListener('pagehide', () => { if (syncTimer) syncNow(); });
window.addEventListener('online', () => syncSoon(0));
window.addEventListener('offline', () => { if (cloudOn && cloud.account()) setSync('offline'); });
setInterval(() => {
  if (!P.open && !typing() && (today() !== shownDay || (tab === 'dzis' && panels.dzis.querySelector('.sess-wait')))) renderAll();
  if (!document.hidden && Date.now() - lastSync > 5 * 60000) syncSoon(0);
}, 60000);

// ================= aplikacja na Androida =================
// Przycisk Wstecz w telefonie: okno awansu, odtwarzacz (jak Escape), przycisk „wstecz” podstrony, inna zakładka → Dziś.
// false = nie ma czego cofnąć: MainActivity chowa aplikację (jak ekran główny), stan strony zostaje.
function androidBack() {
  const lv = $('lvup');
  if (lv && !lv.hidden) { closeLevelUp(); return true; }
  if (P.open) { playerEscape(); return true; }
  const box = $('tab-' + tab), b = box && box.querySelector('.back-btn');
  if (b) { b.click(); return true; }
  if (tab !== 'dzis') { showTab('dzis'); return true; }
  return false;
}
if (NATIVE) {
  // Odpowiedzi z MainActivity (evaluateJavascript); tylko proste wartości: true/false/null i tekst.
  window.__appNative = Object.freeze({
    back: androidBack,
    voice: () => pickVoice(),
    saved: (ok, name) => { if (ok === true) toast('Kopia zapisana: ' + String(name || '')); else if (ok === false) toast('Nie udało się zapisać kopii.'); },
    // Wczytaj kopię, gdy Android zamknął aplikację przy otwartym oknie plików: treść pliku przychodzi po starcie od nowa
    opened: text => { showTab('ustawienia'); takeBackup(typeof text === 'string' ? text : null); },
    night: v => { nativeNight = !!v; paintTheme(); }
  });
}

// ================= start =================
paintSound();
if (NATIVE) pickVoice(); // głos Androida może się zgłosić później: __appNative.voice
if (hasSpeech) {
  pickVoice();
  try { window.speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) { window.speechSynthesis.onvoiceschanged = pickVoice; }
}
renderAll();
const h0 = (location.hash || '').replace('#', '');
if (PAGES.indexOf(h0) >= 0) showTab(h0, { scroll: false });
else if (/^faza-|^rozgrzewka$|^ruchy-/.test(h0)) { showTab('atlas', { scroll: false }); scrollToEl(h0); }
else if (h0 === 'bloki-ruchy') { showTab('atlas', { scroll: false }); scrollToEl('ruchy-palce'); }
else showTab('dzis', { scroll: false });
setSync(syncMode);
syncNow();
// Android: strona gotowa, MainActivity wysyła odpowiedzi, które czekały (np. zapis lub plik kopii sprzed startu od nowa)
if (NATIVE) { try { NATIVE.ready(); } catch (e) { /* brak */ } }
// Praca bez sieci (PWA): tylko na https i localhost, nigdy z pliku. Aplikacja na Androida ma wszystko w APK, więc bez service workera.
if (!NATIVE && 'serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* brak */ }); });
}
})();
