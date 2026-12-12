/* Widoki rehabilitacji łydki: karty na Dziś (start, poranna ocena) i strona Więcej → Rehabilitacja łydki.
   Dopisuje funkcje do window.VIEWS (czyste funkcje, bez DOM). */
(function (G) {
'use strict';
const PL = G.PLAN, C = G.CALF, V = G.VIEWS;
const { esc, ICON } = V;
const LV = C.LEVELS.length;
const legName = c => (c.side === 'l' ? 'lewa' : 'prawa');
const levelTape = lv => `<span class="tape" style="--c:var(--calf)"><span>Ł${lv}</span></span>`;
const legButtons = act => `<button type="button" class="chip-btn primary" data-act="${act}" data-v="r">Prawa</button><button type="button" class="chip-btn primary" data-act="${act}" data-v="l">Lewa</button>`;

// ---------- Dziś ----------
function calfTodayHTML(st, today) {
  const c = st.calf || {};
  // nigdy nieużywana: jednorazowe pytanie, która noga
  if (!c.at) {
    return `<div class="alert ask" id="calf-start"><p><b>Kontuzja łydki? Która noga?</b> Dołożę ćwiczenia łydki po rehabilitacji barku (wtorek, czwartek, sobota), a biegi zamienię na marsze.</p>` +
      `<div class="choices">${legButtons('calf-start')}<button type="button" class="chip-btn" data-act="calf-no">Nie potrzebuję</button></div></div>`;
  }
  if (!C.mode(st, today)) return '';
  let h = '';
  if (C.askMorning(st, today)) {
    h += `<div class="alert ask"><p><b>Jak łydka dziś rano, po wczorajszym treningu?</b> <span class="pts-hint">+${PL.MORNING_PTS} pkt</span></p><div class="choices">
<button type="button" class="chip-btn ok" data-act="calf-am" data-v="ok"><i></i>Jak zwykle</button>
<button type="button" class="chip-btn bad" data-act="calf-am" data-v="bad"><i></i>Bardziej napięta albo boli</button></div></div>`;
  }
  const s = C.status(st, today);
  if (s.bad && s.i === 0) h += `<div class="alert bad"><p><b>Łydka po ostatnim treningu ma się gorzej.</b> Zrób 2–3 dni przerwy od ćwiczeń łydki i marszów, potem spróbuj znowu. Jeśli nie mija przez tydzień, idź do fizjoterapeuty.</p></div>`;
  if (s.lv === LV && C.phase(st) === 'rehab' && s.good >= 3) h += `<div class="alert ask"><p><b>Łydka: czas na sprawdzian przed bieganiem.</b> Trzy dobre treningi ze skokami na jednej nodze za Tobą.</p><div class="choices"><button type="button" class="chip-btn primary" data-act="tab" data-v="lydka">Sprawdź</button></div></div>`;
  return h;
}
// Jedna linia do menu Więcej.
function calfSum(st, today) {
  const ph = C.phase(st);
  if (!ph) return '';
  const s = C.status(st, today);
  return ph === 'run' ? 'Powrót do biegania: marszobieg' : 'Poziom ' + s.lv + ' z ' + LV + ' · ' + s.name.toLowerCase();
}

// ---------- strona ----------
const RULES = `<section class="card rules"><h2>Zasady bólu</h2><ul class="rl">
<li><span class="dot ok"></span><b>0–3</b> w trakcie i poranek jak zwykle: tak trzymaj. Lekki dyskomfort jest w porządku.</li>
<li><span class="dot warn"></span><b>4–5</b>: zostań na tym poziomie, aż ból spadnie.</li>
<li><span class="dot bad"></span><b>6+</b>, ostry ból albo rano łydka bardziej napięta: poziom niżej.</li></ul>
<p>Na wspinaniu schodź z drogi, nie zeskakuj.</p>
<p>Obrzęk, ciepło albo zaczerwienienie łydki, trzask w chwili urazu, brak siły, żeby stanąć na palcach: najpierw idź do lekarza.</p></section>`;

function statusCard(st, today, s) {
  const c = st.calf, i = s.i, step = C.STEPS[i], done = PL.isDone(st, today, C.SID);
  const mins = Math.round(PL.seconds({ gap: 30, blocks: C.blocks(i, c.side) }) / 60);
  const last = Object.keys(st.log).filter(d => d <= today && PL.isDone(st, d, C.SID)).sort().pop();
  return `<section class="card status"><p class="st-main">${levelTape(s.lv)}<b>Poziom ${s.lv} z ${LV}: ${esc(s.name.toLowerCase())}</b></p><dl class="st-dl">` +
    `<div><dt>Dawka</dt><dd>${step.sets} × ${esc(step.reps)}</dd></div>` +
    (s.need ? `<div><dt>Dobre treningi z rzędu</dt><dd>${s.good} z ${s.need}</dd></div>` : '') +
    `<div><dt>Noga</dt><dd>${legName(c)}</dd></div><div><dt>Ostatni trening</dt><dd>${last ? esc(V.relDay(last, today)) : 'jeszcze nie było'}</dd></div></dl>` +
    `<button type="button" class="go secondary" data-act="start" data-s="${C.SID}">${done ? 'Zrób jeszcze raz' : 'Zacznij teraz'}, ok. ${mins} min</button></section>`;
}
function levelsCard(st, s, ui) {
  const sel = ui.calfLv || s.lv;
  return `<section class="card form"><h2>Poziomy</h2><ol class="calf-steps">` + C.LEVELS.map((l, i) => {
    const n = i + 1, cls = n === s.lv ? 'is-cur' : n < s.lv ? 'is-done' : '';
    return `<li class="${cls}"${n === s.lv ? ' aria-current="step"' : ''}><span class="cl-n">${n < s.lv ? ICON.check : n}</span><span class="cl-t"><b>${esc(l.name)}</b><small>${esc(l.dose)} · dalej: ${esc(l.next)}</small></span></li>`;
  }).join('') + '</ol>' +
    `<p>Poziomy 1–5 robisz z prostymi i ugiętymi kolanami, zawsze też wspięcia w siadzie z plecakiem. Gdy wiesz, gdzie jesteś, ustaw poziom ręcznie.</p>` +
    `<div class="row"><label class="fld"><span>Poziom</span><select id="calf-lv">${C.LEVELS.map((l, i) => `<option value="${i + 1}"${i + 1 === sel ? ' selected' : ''}>${i + 1}. ${esc(l.name)}</option>`).join('')}</select></label>` +
    `<button type="button" class="chip-btn" data-act="calf-set">Ustaw poziom</button></div></section>`;
}
function checksCard(st, s) {
  const c = st.calf, open = s.lv === LV;
  return `<section class="card gates-card" id="calf-checks"><h2 class="w-h2">Sprawdzian przed bieganiem</h2>` +
    `<p class="pg-lead">${open ? 'Zaznacz to, co już wychodzi. Pięć pierwszych punktów otwiera bieganie.' : 'Zrobisz go na poziomie ' + LV + ', po podskokach na jednej nodze.'}</p><ul class="gates">` +
    C.CHECKS.map((t, i) => `<li><label><input type="checkbox" data-act="calf-check" data-i="${i}"${(c.checks || [])[i] ? ' checked' : ''}${open ? '' : ' disabled'}><span>${esc(t)}</span></label></li>`).join('') +
    `</ul><div class="choices"><button type="button" class="chip-btn primary" data-act="calf-run"${open && C.ready(st) ? '' : ' disabled'}>Wracam do biegania</button></div></section>`;
}
function runCard(st) {
  const j = C.jogStep(st);
  return `<section class="card form"><h2>Powrót do biegania</h2><p>Zamiast biegów masz w planie marszobieg${j >= 0 ? ': <b>' + esc(C.jogText(j)) + '</b> (krok ' + (j + 1) + ' z ' + C.JOG.length + ')' : ''}. Po trzech bez bólu zaproponuję następny krok, a na końcu zwykłe biegi.</p>` +
    `<div class="choices"><button type="button" class="chip-btn" data-act="calf-march">Wróć do marszów</button></div></section>`;
}
function endCard(ui) {
  return `<section class="card form" id="calf-end"><h2>Koniec rehabilitacji łydki</h2>` + (ui.calfAsk
    ? `<div class="confirm" role="alertdialog" aria-labelledby="ce-q"><p id="ce-q"><b>Na pewno?</b> Biegi, HIIT i test 5 km wrócą do planu od razu, a ćwiczenia łydki znikną. Historia i punkty zostają.</p><div class="choices"><button type="button" class="chip-btn primary" data-act="calf-end">Tak, łydka zdrowa</button><button type="button" class="chip-btn" data-act="calf-ask" data-v="0">Anuluj</button></div></div>`
    : `<p>Łydka zdrowa i biegasz bez bólu? Zakończ, a zwykłe biegi wrócą do planu.</p><button type="button" class="go secondary" data-act="calf-ask" data-v="1">Zakończ rehabilitację łydki…</button>`) + '</section>';
}
function calfHTML(st, today, ui) {
  const c = st.calf || {}, ph = C.phase(st);
  let h = V.subHead('Rehabilitacja łydki', ph === 'run' ? 'Powrót do biegania' : 'Łydka');
  if (!ph) {
    h += `<section class="card form"><h2>${c.end ? 'Zacznij od nowa' : 'Zacznij'}</h2><p>${c.end ? 'Rehabilitacja łydki zakończona ' + esc(V.longNoDay(c.end)) + '. Gdy kontuzja wróci, wybierz nogę.' : 'Wybierz nogę. Ćwiczenia łydki dojdą po rehabilitacji barku we wtorki, czwartki i soboty, a biegi zamienią się na marsze.'}</p>` +
      `<div class="choices">${legButtons('calf-start')}</div></section>`;
    return h + RULES;
  }
  const s = C.status(st, today);
  h += statusCard(st, today, s);
  if (ph === 'run') h += runCard(st);
  h += levelsCard(st, s, ui);
  if (ph === 'rehab') h += checksCard(st, s);
  h += `<h2 class="sub-h">Ból łydki po sesjach</h2>${V.painChartHTML(st, today, true)}`;
  return h + RULES + endCard(ui);
}

Object.assign(V, { calfTodayHTML, calfSum, calfHTML });
if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
