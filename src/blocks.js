/* Bloki treningowe: biblioteka (wbudowane + własne), domyślny tydzień, plan konkretnego dnia (przeniesienia, pominięcia),
   dziennik bloków i punkty. Czyste funkcje na stanie, bez DOM. */
(function (G) {
'use strict';
const PL = G.PLAN;
const A = G.ATLAS;

// Rodzaje treningu: kolor (token z page.css), litera na taśmie, punkty za zrobiony blok.
const TRACKS = {
  bieg: { name: 'Bieg', short: 'Bieg', tape: 'B', c: '--p2', pts: 15 },
  marsz: { name: 'Marsz', short: 'Marsz', tape: 'M', c: '--p0', pts: 10 },
  wspin: { name: 'Wspinanie', short: 'Wspin.', tape: 'W', c: '--p4', pts: 15 },
  palce: { name: 'Palce', short: 'Palce', tape: 'P', c: '--p3', pts: 12 },
  sila: { name: 'Siła', short: 'Siła', tape: 'S', c: '--p5', pts: 12 },
  rozc: { name: 'Rozciąganie', short: 'Rozc.', tape: 'R', c: '--p1', pts: 6 }
};
const TRACK_IDS = Object.keys(TRACKS);
// timed: ćwiczenia z zegarem w odtwarzaczu; run: bieg (dystans, czas); climb: wspinanie (drogi, wycena); simple: tylko czas
const KINDS = ['timed', 'run', 'climb', 'simple'];
const RATE_PTS = 2, WEEK_PTS = 25, WEEK_RUNS = 3, WEEK_CLIMBS = 3, HIIT_MAX = 2;
const PLACES = ['Hala', 'Ściana', 'Skała', 'TRS'];
// Styl przejścia drogi. Próba = droga nieprzejdzona: liczy się do liczby dróg, nie do wyceny.
const STYLES = [{ id: 'os', name: 'OS' }, { id: 'fl', name: 'Flash' }, { id: 'rp', name: 'RP' }, { id: 'pr', name: 'Próba' }];
const STYLE_IDS = STYLES.map(s => s.id);
const SENT = s => s === 'os' || s === 'fl' || s === 'rp';
const styleName = id => (STYLES.find(s => s.id === id) || { name: id }).name;
// Lista dróg sesji: liczba dróg, najtrudniejsza przejdzona, najtrudniejsza OS albo flash.
function routeSum(rl) {
  let best = -1, os = -1;
  (rl || []).forEach(r => {
    const i = GRADE_LIST.indexOf(r.g);
    if (!SENT(r.s)) return;
    best = Math.max(best, i);
    if (r.s !== 'rp') os = Math.max(os, i);
  });
  return { n: (rl || []).length, grade: best >= 0 ? GRADE_LIST[best] : null, os: os >= 0 ? GRADE_LIST[os] : null };
}
const CLIMB_NOTE = 'Bez blokowania i dalekich sięgnięć lewą ręką, bez podciągania. Ból barku powyżej 3/10: zejdź z drogi.';
const climbNote = st => (st.rehabDone ? '' : CLIMB_NOTE);

// Ćwiczenia spoza atlasu rehabilitacji. Animacje są w silniku (ATLAS.MOVES); bez animacji (plain) odtwarzacz pokazuje ikonę.
const CAT_LIST = [
  ['rozgrzewka-palce', 'Rozgrzewka palców', 'palce', ['Zaciskaj i otwieraj dłonie, krąż nadgarstkami', 'Kilka lekkich zwisów na dużym chwycie, stopy na ziemi', 'Palce mają być ciepłe przed pierwszym zwisem']],
  ['zwis-20', 'Zwis na listwie 20 mm', 'palce', ['Obie ręce, ręce proste, bez podciągania', 'Łopatki lekko w dół, barki daleko od uszu', 'Stopy na krześle odejmują ciężar: ma być ok. 7 z 10']],
  ['zwis-15', 'Zwis na listwie 15 mm', 'palce', ['Obie ręce, ręce proste, bez podciągania', 'Łopatki lekko w dół, barki daleko od uszu', 'Stopy na krześle odejmują ciężar']],
  ['zwis-otwarty-20', 'Zwis otwartym chwytem, 20 mm', 'palce', ['Otwarty chwyt: palce lekko ugięte, kciuk luźno', 'Obie ręce, ręce proste, bez podciągania', 'Stopy na krześle odejmują ciężar: ma być ok. 7 z 10']],
  ['zwis-otwarty-15', 'Zwis otwartym chwytem, 15 mm', 'palce', ['Otwarty chwyt: palce lekko ugięte, kciuk luźno', 'Obie ręce, ręce proste, bez podciągania', 'Stopy na krześle odejmują ciężar']],
  ['zwis-1r', 'Zwis jednorącz, 20 mm', 'palce', ['Jedna ręka na listwie, ręka prosta, łopatka w dół', 'Stopy na wadze łazienkowej odejmują ciężar: ma być ok. 7 z 10', 'Bez skręcania tułowia; ból barku: zejdź']],
  ['uginanie-palcow', 'Uginanie palców z hantlą', 'palce', ['Siedzisz, przedramię na udzie, dłoń w górę poza kolanem', 'Hantla stacza się do czubków palców, potem zaciśnij pięść i unieś nadgarstek', 'W dół powoli, bez bólu w palcach']],
  ['prostowanie-nadgarstka', 'Prostowanie nadgarstka z hantlą', 'palce', ['Siedzisz, przedramię na udzie, dłoń w dół poza kolanem', 'Unieś dłoń samym nadgarstkiem, przedramię zostaje na udzie', 'Lekka hantla, w dół powoli']],
  ['pompka-klasyczna', 'Pompka', 'sila', ['Ciało w jednej linii od głowy do pięt', 'Łokcie ok. 45° od tułowia', 'W dół do lekkiego dotknięcia klatką, w górę do prostych rąk']],
  ['kolka-podpor', 'Podpór na kółkach', 'sila', ['Ręce proste, kółka przy biodrach', 'Barki w dół, z dala od uszu', 'Kółka lekko na zewnątrz, ciało nieruchome']],
  ['kolka-pompka', 'Pompka na kółkach', 'sila', ['Kółka nisko, kilka centymetrów nad ziemią', 'Kółka blisko siebie, łokcie przy tułowiu', 'Bez bólu barku; łatwiej: na kolanach']],
  ['kolka-deska', 'Deska na kółkach', 'sila', ['Przedramiona w kółkach, ciało w linii', 'Brzuch napięty, biodra nie opadają', 'Kółka nieruchome']],
  ['kolka-kolana', 'Przyciąganie kolan, stopy w kółkach', 'sila', ['Podpór na dłoniach, stopy w kółkach', 'Przyciągnij kolana do klatki, wróć powoli', 'Plecy proste, barki nad dłońmi']],
  ['deska', 'Deska', 'sila', ['Przedramiona pod barkami', 'Ciało w jednej linii, brzuch napięty', 'Oddychaj spokojnie']],
  ['deska-bok', 'Deska bokiem', 'sila', ['Łokieć pod barkiem, biodra w górze', 'Na zmianę: lewa, potem prawa strona', 'Na lewym boku przerwij, gdy bark boli']],
  ['hollow', 'Łódka (hollow)', 'sila', ['Lędźwia przyklejone do podłogi', 'Ręce i nogi nad ziemią, łatwiej: kolana ugięte', 'Głowa lekko uniesiona']],
  ['dead-bug', 'Martwy robak', 'sila', ['Leżenie na plecach, ręce w górę, kolana nad biodrami', 'Na zmianę prostuj przeciwną rękę i nogę', 'Lędźwia cały czas przy podłodze']],
  ['r-lydki', 'Rozciąganie łydek', 'rozc', ['Dłonie o ścianę, noga zakroczna prosta', 'Pięta na ziemi', 'Lewa, potem prawa']],
  ['r-tyl-uda', 'Rozciąganie tyłu uda', 'rozc', ['Noga na podwyższeniu, kolano proste', 'Pochyl się z prostymi plecami', 'Lewa, potem prawa']],
  ['r-przod-uda', 'Rozciąganie przodu uda', 'rozc', ['Pięta do pośladka, kolana razem', 'Biodro lekko w przód', 'Lewa, potem prawa']],
  ['r-biodra', 'Rozciąganie zginaczy biodra', 'rozc', ['Wykrok, kolano tylnej nogi na ziemi', 'Biodra w przód, tułów prosto', 'Lewa, potem prawa']],
  ['r-posladki', 'Rozciąganie pośladków', 'rozc', ['Leżenie, kostka na kolanie drugiej nogi', 'Przyciągnij nogę do klatki', 'Lewa, potem prawa']],
  ['r-plecy', 'Pozycja dziecka', 'rozc', ['Klęk, pośladki na piętach', 'Ręce daleko w przód, czoło w dół', 'Oddychaj w plecy']],
  ['trucht', 'Trucht', 'bieg', ['Spokojnie: da się rozmawiać pełnymi zdaniami', 'Krótki krok, luźne ramiona', 'Oddech nosem i ustami, bez zadyszki']],
  ['bieg-szybko', 'Bieg szybki', 'bieg', ['Mocno, ale równo od początku do końca', 'Wyprostowana sylwetka, praca ramion', 'Nie sprintuj: tempo ma wytrzymać cały odcinek']],
  ['marsz', 'Marsz', 'bieg', ['Spokojny marsz, oddech wraca', 'Ramiona luźno', 'Przygotuj się do następnego odcinka']],
  // drążek w futrynie
  ['dr-zwis', 'Zwis na drążku', 'sila', ['Ręce proste, chwyt na szerokość barków', 'Bez podciągania, ciało luźno w dół', 'Ból barku albo pod pachą: zejdź']],
  ['dr-kolana', 'Unoszenie kolan w zwisie', 'sila', ['Najpierw łopatki w dół, ręce proste', 'Kolana do klatki, bez bujania', 'W dół powoli, nogi nie uderzają w drzwi']],
  ['dr-nogi', 'Unoszenie prostych nóg w zwisie', 'sila', ['Łopatki w dół, ręce proste', 'Proste nogi do poziomu albo wyżej', 'W dół powoli, bez bujania']],
  ['dr-podciaganie', 'Podciąganie nachwytem', 'sila', ['Chwyt nachwytem, trochę szerzej niż barki', 'Najpierw łopatki w dół, potem broda nad drążek', 'Powoli w dół do prostych rąk']],
  ['dr-podchwyt', 'Podciąganie podchwytem', 'sila', ['Chwyt podchwytem, na szerokość barków', 'Łokcie blisko tułowia, broda nad drążek', 'Powoli w dół do prostych rąk']],
  ['dr-lopatkowe', 'Podciąganie łopatkowe na drążku', 'sila', ['Zwis na prostych rękach, chwyt na szerokość barków', 'Ciało w górę tylko dzięki łopatkom, łokcie proste', 'Powoli w dół do luźnego zwisu']],
  ['dr-negatywy', 'Negatywy na drążku', 'sila', ['Na górę ze skrzynki albo krzesła: broda nad drążkiem', 'Opuszczaj się powoli, 3–5 s, do prostych rąk', 'Wróć na skrzynkę, nie podciągaj się']],
  // droga do podciągania jednorącz: drążek w futrynie, po rehabilitacji (owner, 13.12.2026: podciąganie na drążku, kółka do pchania i core)
  ['podciag-zawis-gora', 'Zawis z brodą nad drążkiem', 'sila', ['Na górę ze skrzynki albo podciągnij się', 'Broda nad drążkiem, łokcie przy tułowiu, łopatki w dół', 'Zejdź powoli, bez opadania']],
  ['podciag-zawis-90', 'Zawis z łokciami pod kątem prostym', 'sila', ['Podciągnij się do połowy: łokcie 90°', 'Barki w dół, z dala od uszu', 'Trzymaj bez bujania, potem powoli w dół']],
  ['podciag-lucznik', 'Podciąganie łucznicze', 'sila', ['Chwyt szeroko, przy samej futrynie, ręce proste', 'Ciągnie lewa, prawa prostuje się wzdłuż drążka; potem odwrotnie', 'Broda nad drążek przy ręce, która ciągnie; w dół powoli']],
  ['podciag-nierowne', 'Podciąganie nierówne: drążek i ręcznik', 'sila', ['Jedna ręka na drążku, druga na ręczniku przewieszonym przez drążek', 'Im niżej chwyt na ręczniku, tym trudniej', 'Ciągnie ręka na drążku; potem zamień ręce']],
  ['podciag-1r-guma', 'Podciąganie jednorącz z gumą', 'sila', ['Jedna ręka na drążku, druga trzyma gumę zaczepioną o drążek', 'Guma pomaga tylko tyle, ile trzeba', 'Łopatka w dół, tułów się nie skręca']],
  ['negatyw-1r', 'Negatyw jednorącz', 'sila', ['Na górę obiema rękami albo ze skrzynki', 'Puść drążek jedną ręką i opuszczaj się 5 s do prostej ręki', 'Ból barku albo pod pachą: przerwij']],
  ['podciag-1r', 'Podciąganie jednorącz', 'sila', ['Ręka na drążku, łopatka w dół, druga ręka luźno przy klatce', 'Broda nad drążek bez skręcania tułowia', 'W dół powoli, do prostej ręki']],
  // HIIT i trening więzienny (bez sprzętu)
  ['przysiad', 'Przysiad', 'sila', ['Stopy na szerokość bioder, pięty na ziemi', 'Biodra w tył i w dół, kolana nad palcami', 'Plecy proste, w górę do wyprostu']],
  ['pajacyk', 'Pajacyki', 'sila', ['Skok: nogi w bok, ręce nad głowę', 'Skok: nogi razem, ręce w dół', 'Lekko, na palcach']],
  ['wykrok', 'Wykroki', 'sila', ['Duży krok w przód, oba kolana pod kątem prostym', 'Tylne kolano tuż nad ziemią', 'Na zmianę nogi, tułów prosto']],
  ['wspinaczka', 'Wspinaczka (mountain climbers)', 'sila', ['Podpór na dłoniach, barki nad dłońmi', 'Na zmianę kolano do klatki, szybko', 'Biodra nisko, brzuch napięty']],
  ['burpee', 'Burpee', 'sila', ['Przysiad, dłonie na ziemi, nogi w tył', 'Pompka, nogi do rąk', 'Wyskok z rękami w górę']],
  ['skip-a', 'Skip A (wysokie kolana)', 'sila', ['Bieg w miejscu, kolana do wysokości bioder', 'Na palcach, szybko', 'Ramiona pracują jak w biegu']]
];
const CAT = {};
CAT_LIST.forEach(c => {
  const m = A && A.MOVES ? A.MOVES.find(x => x.id === c[0]) : null;
  CAT[c[0]] = Object.assign(m || { plain: true }, { id: c[0], name: c[1], t: c[2], cues: c[3] });
});

const H = (ex, sets, hold, rest, note) => ({ ex, kind: 'hold', sets, hold, rest, note: note || '' });
const R = (ex, sets, reps, rest, note) => ({ ex, kind: 'reps', sets, reps, rest, note: note || '' });
const T = (ex, dur, note) => ({ ex, kind: 'time', sets: 1, dur, note: note || '' });
// HIIT: Tabata (8 × 20 s pracy, 10 s przerwy) i odcinek obwodu (40 s pracy)
const HI = (ex, note) => Object.assign(H(ex, 8, 20, 10, note), { lbl: 'Pracuj' });
const W40 = (ex, note) => Object.assign(T(ex, 40, note), { lbl: 'Pracuj' });
// odcinki biegu: lbl to napis i głos zamiast „Ćwicz”/„Trzymaj”, restLbl zamiast „Przerwa”, measure = czas tego odcinka idzie do dziennika
const RUN = (o, extra) => Object.assign(o, extra);
// ćwiczenie jedną ręką naraz: odtwarzacz liczy (albo trzyma) lewą, potem prawą
const ONE_HAND = 'Lewa ręka, potem prawa';
// Właściciel nie ma jeszcze hantli (13.12.2026): propozycja zakupu i ciężarów startowych.
const HANTLE_NOTE = 'Hantle do kupienia: komplet regulowany 2 × 20 kg (dwa gryfy, talerze od 0,5 do 5 kg). Na start: uginanie palców ok. 8 kg, prostowanie nadgarstka ok. 2 kg; ciężar zmienisz w edytorze.';
const BUILTIN = [
  { id: 'bieg-spokojny', name: 'Bieg spokojny', kind: 'run', t: 'bieg', min: 40, zone: 'easy', gap: 5, note: '30–40 min tak spokojnie, żeby dało się rozmawiać (wysiłek 3–4 z 10).',
    items: [RUN(T('trucht', 2400, 'Spokojnie: da się rozmawiać'), { lbl: 'Trucht' })] },
  { id: 'bieg-przebiezki', name: 'Bieg z przebieżkami', kind: 'run', t: 'bieg', min: 35, zone: 'easy', gap: 10, after: 'test', note: '30 min spokojnie, potem 6 × 20 s szybciej; między nimi marsz, aż oddech wróci.',
    items: [RUN(T('trucht', 1800, 'Spokojnie'), { lbl: 'Trucht' }), RUN(H('bieg-szybko', 6, 20, 60, 'Szybko i luźno, nie sprint'), { lbl: 'Szybko', restLbl: 'Marsz' })] },
  { id: 'bieg-dlugi', name: 'Długi spokojny bieg', kind: 'run', t: 'bieg', min: 55, zone: 'easy', gap: 5, note: '50–60 min, wysiłek 3–4 z 10. Ma być przyjemnie, nie ciężko.',
    items: [RUN(T('trucht', 3300, 'Spokojnie, równo'), { lbl: 'Trucht' })] },
  { id: 'bieg-test5', name: 'Test 5 km', kind: 'run', t: 'bieg', min: 40, km: 5, zone: 'test', gap: 10, note: 'Po 10 min rozgrzewki: 5 km możliwie równym, mocnym tempem. Na mecie naciśnij „Meta”. Z wyniku policzymy tempa treningowe.',
    items: [RUN(T('trucht', 600, 'Rozgrzewka, ostatnie 2 min trochę szybciej'), { lbl: 'Rozgrzewka' }), RUN(R('bieg-szybko', 1, '5 km', 0, 'Równo i mocno, do mety'), { lbl: 'Test', doneLbl: 'Meta', measure: true, est: 1560 }),
      RUN(T('marsz', 300, 'Schłodzenie'), { lbl: 'Marsz' })] },
  { id: 'bieg-tempo', name: 'Bieg w tempie progowym', kind: 'run', t: 'bieg', min: 40, zone: 'tempo', gap: 10, after: 'test', note: '10 min spokojnie, 20 min w tempie progowym (mocno, ale do utrzymania), 10 min spokojnie.',
    items: [RUN(T('trucht', 600, 'Rozgrzewka'), { lbl: 'Trucht' }), RUN(T('bieg-szybko', 1200, 'Tempo progowe, równo'), { lbl: 'Tempo' }), RUN(T('trucht', 600, 'Schłodzenie'), { lbl: 'Trucht' })] },
  { id: 'bieg-interwaly', name: 'Interwały 6 × 3 min', kind: 'run', t: 'bieg', min: 50, zone: 'interval', gap: 10, after: 'test', note: '10 min spokojnie, 6 × 3 min szybko z 2 min truchtu, 10 min spokojnie.',
    items: [RUN(T('trucht', 600, 'Rozgrzewka'), { lbl: 'Trucht' }), RUN(H('bieg-szybko', 6, 180, 120, 'Tempo interwałowe'), { lbl: 'Szybko', restLbl: 'Trucht' }), RUN(T('trucht', 600, 'Schłodzenie'), { lbl: 'Trucht' })] },
  { id: 'bieg-narastajacy', name: 'Bieg z narastającym tempem', kind: 'run', t: 'bieg', min: 45, zone: 'steady', gap: 5, after: 'test', note: '20 min spokojnie, 15 min średnio, 10 min w tempie progowym.',
    items: [RUN(T('trucht', 1200, 'Spokojnie'), { lbl: 'Trucht' }), RUN(T('trucht', 900, 'Średnio'), { lbl: 'Średnio' }), RUN(T('bieg-szybko', 600, 'Tempo progowe'), { lbl: 'Tempo' })] },
  // Marsz: osobny rodzaj treningu, więc nie liczy się do kilometrów, tempa ani rekordów biegu. W rehabilitacji łydki zastępuje biegi.
  { id: 'marsz', name: 'Marsz', kind: 'run', t: 'marsz', min: 40, gap: 5, note: '40 min energicznym krokiem, bez truchtu.',
    items: [RUN(T('marsz', 2400, 'Energiczny krok, luźne ramiona'), { lbl: 'Marsz' })] },
  { id: 'marsz-dlugi', name: 'Długi marsz', kind: 'run', t: 'marsz', min: 55, gap: 5, note: '55 min energicznym krokiem, najlepiej po płaskim.',
    items: [RUN(T('marsz', 3300, 'Równy krok, luźne ramiona'), { lbl: 'Marsz' })] },
  // Powrót do biegania: proporcje truchtu i marszu zmieniają propozycje (src/calf.js, JOG)
  { id: 'marszobieg', name: 'Marszobieg', kind: 'run', t: 'bieg', min: 32, zone: 'easy', gap: 5, note: '5 min marszu, potem na zmianę trucht i marsz, na koniec 5 min marszu.',
    items: [RUN(T('marsz', 300, 'Rozgrzewka'), { lbl: 'Marsz' }), RUN(H('trucht', 8, 60, 120, 'Bardzo spokojnie'), { lbl: 'Trucht', restLbl: 'Marsz' }), RUN(T('marsz', 300, 'Schłodzenie'), { lbl: 'Marsz' })] },
  { id: 'wspinanie', name: 'Wspinanie', kind: 'climb', t: 'wspin', min: 90, note: 'Hala, ściana, skała albo TRS. Najpierw łatwe drogi na rozgrzewkę.' },
  { id: 'palce-20', name: 'Zwisy na palcach 20 mm', kind: 'timed', t: 'palce', min: 15, gap: 60, note: 'Obie ręce, ręce proste, bez podciągania. Przed wspinaniem albo osobno.',
    items: [T('rozgrzewka-palce', 180), H('zwis-20', 6, 10, 120, 'Ok. 7 z 10 · stopy na krześle, jeśli trzeba')] },
  // Palce z progresją (owner, 13.12.2026). Zwisy obiema rękami z prostymi rękami są dozwolone w rehabilitacji; dociążenie dopiero po niej.
  { id: 'palce-73', name: 'Palce: powtórzenia 7/3', kind: 'timed', t: 'palce', min: 13, gap: 60, note: 'Obie ręce, ręce proste, bez podciągania. 3 serie po 6 zwisów: 7 s zwisu, 3 s przerwy, 3 min między seriami.',
    items: [T('rozgrzewka-palce', 180), Object.assign(H('zwis-20', 3, 7, 180, 'Ok. 6 z 10 · stopy na krześle, jeśli trzeba'), { rep: 6, repRest: 3 })] },
  { id: 'palce-dlugie', name: 'Palce: zwisy długie', kind: 'timed', t: 'palce', min: 9, gap: 60, note: 'Obie ręce, ręce proste, bez podciągania. Dłuższe, lżejsze zwisy na wytrzymałość palców.',
    items: [T('rozgrzewka-palce', 180), H('zwis-20', 4, 20, 60, 'Ok. 5 z 10 · stopy na krześle, jeśli trzeba')] },
  { id: 'palce-otwarty', name: 'Palce: otwarty chwyt', kind: 'timed', t: 'palce', min: 15, gap: 60, note: 'Obie ręce, ręce proste, bez podciągania. Otwarty chwyt, bez zaciskania na listwie.',
    items: [T('rozgrzewka-palce', 180), H('zwis-otwarty-20', 6, 10, 120, 'Ok. 7 z 10 · stopy na krześle, jeśli trzeba')] },
  { id: 'palce-hantle', name: 'Palce: hantle', kind: 'timed', t: 'palce', min: 15, gap: 30, note: HANTLE_NOTE,
    items: [T('rozgrzewka-palce', 120), Object.assign(R('uginanie-palcow', 3, '12–15', 60, 'Pełny zakres palców'), { side: ONE_HAND, kg: 8 }),
      Object.assign(R('prostowanie-nadgarstka', 2, '15', 45, 'Powoli w dół'), { side: ONE_HAND, kg: 2 })] },
  // Po rehabilitacji: zwis jednorącz, stopy na wadze łazienkowej odejmują ciężar.
  { id: 'palce-jednoracz', name: 'Palce: jednorącz', kind: 'timed', t: 'palce', min: 14, gap: 60, afterRehab: true, note: 'Po rehabilitacji. Zwis jedną ręką, ręka prosta, łopatka w dół. Stopy na wadze łazienkowej odejmują ciężar.',
    items: [T('rozgrzewka-palce', 180), Object.assign(H('zwis-1r', 5, 7, 120, 'Ok. 7 z 10 · stopy na wadze'), { side: ONE_HAND })] },
  { id: 'sila-pompki', name: 'Pompki', kind: 'timed', t: 'sila', min: 15, gap: 40, note: 'Pompki bez bólu barku. Ostatnie powtórzenie ma być jeszcze czyste.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), R('pompka-klasyczna', 4, '10–12', 90, 'Masa ciała'), R('pompka-plus', 2, '12', 60, 'Masa ciała')] },
  { id: 'sila-kolka', name: 'Kółka: barki i core', kind: 'timed', t: 'sila', min: 20, gap: 40, note: 'Kółka nisko. Tylko pchanie i core, bez podciągania.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), H('kolka-podpor', 3, 15, 60, 'Kółka na wysokości bioder'), R('kolka-pompka', 3, '8', 90, 'Kółka nisko'),
      H('kolka-deska', 3, 30, 45, 'Przedramiona w kółkach'), R('kolka-kolana', 3, '10', 60, 'Stopy w kółkach')] },
  { id: 'sila-core', name: 'Core', kind: 'timed', t: 'sila', min: 12, gap: 20, note: 'Brzuch i plecy, bez obciążania barku.',
    items: [H('deska', 3, 30, 30), H('deska-bok', 4, 20, 20, 'Na zmianę: lewa, prawa'), H('hollow', 3, 20, 30), R('dead-bug', 3, '10', 30, 'Na każdą stronę')] },
  // Drążek w futrynie. Zwis z prostymi rękami wolno w trakcie rehabilitacji (owner, 24.11.2026).
  { id: 'drazek-zwis', name: 'Drążek: zwis', kind: 'timed', t: 'sila', min: 10, gap: 30, note: 'Zwis z prostymi rękami i core na podłodze. Bez podciągania.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), H('dr-zwis', 4, 15, 60, 'Ręce proste, stopy możesz zostawić na krześle'), H('hollow', 3, 20, 30)] },
  // Unoszenie kolan wymaga aktywnego zwisu: od fazy 4 rehabilitacji (pełny aktywny zwis) albo po jej końcu.
  { id: 'drazek-brzuch', name: 'Drążek: brzuch', kind: 'timed', t: 'sila', min: 15, gap: 40, fromPhase: 4, note: 'Unoszenie kolan w zwisie. Łopatki w dół, bez bujania, bez podciągania.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), H('dr-zwis', 2, 15, 45, 'Ręce proste'), R('dr-kolana', 3, '6–8', 90, 'Bez bujania'), H('hollow', 3, 20, 30)] },
  // HIIT i trening więzienny: najwyżej 2 w tygodniu, nie dzień przed długim biegiem (owner, 30.11.2026); bez propozycji zwiększeń.
  { id: 'hiit-tabata', name: 'HIIT: Tabata', kind: 'timed', t: 'sila', min: 23, gap: 60, hiit: true, note: '4 ćwiczenia, każde 8 × 20 s pracy i 10 s przerwy. Mocno, ale technicznie.',
    items: [Object.assign(T('pajacyk', 180, 'Rozgrzewka: spokojnie'), { lbl: 'Rozgrzewka' }), HI('przysiad'), HI('wspinaczka'), HI('wykrok', 'Na zmianę nogi'), HI('burpee')] },
  { id: 'hiit-obwod', name: 'HIIT: obwód', kind: 'timed', t: 'sila', min: 16, gap: 20, rounds: 3, roundRest: 60, hiit: true, note: '3 rundy po 5 ćwiczeń: 40 s pracy, 20 s przerwy. Pierwsza runda spokojniej, jako rozgrzewka.',
    items: [W40('pajacyk'), W40('przysiad'), W40('wspinaczka'), W40('skip-a'), W40('burpee')] },
  { id: 'wiezienny', name: 'Trening więzienny', kind: 'timed', t: 'sila', min: 22, gap: 15, rounds: 4, roundRest: 60, hiit: true, note: 'Bez sprzętu, jak w celi: 4 rundy, minuta przerwy między nimi. Każda runda trochę szybciej. Pompki bez bólu barku.',
    items: [R('burpee', 1, '5', 0), R('pompka-klasyczna', 1, '8', 0), R('przysiad', 1, '15', 0), R('wykrok', 1, '20', 0, 'Na zmianę nogi'), H('deska', 1, 30, 0)] },
  // Odblokowane dopiero, gdy właściciel zakończy rehabilitację (st.rehabDone). Dawki z ostatniej fazy planu rehabilitacji.
  { id: 'sila-podciaganie', name: 'Podciąganie', kind: 'timed', t: 'sila', min: 25, gap: 60, afterRehab: true, note: 'Po rehabilitacji: daleko od upadku mięśniowego, łopatki w dół przed każdym powtórzeniem.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), H('zwis-aktywny', 3, 10, 60, 'Łopatki w dół przez cały zwis'), R('podciaganie', 4, '3–5', 150, 'Daleko od upadku mięśniowego'),
      R('australijskie', 3, '8–10', 90, 'Ciało proste, klatka do kółek')] },
  { id: 'drazek-sila', name: 'Drążek: podciąganie', kind: 'timed', t: 'sila', min: 25, gap: 60, afterRehab: true, note: 'Po rehabilitacji: nachwyt i podchwyt, daleko od upadku mięśniowego. Łopatki w dół przed każdym powtórzeniem.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), H('dr-zwis', 2, 15, 45, 'Łopatki w dół'), R('dr-podciaganie', 4, '3–5', 150, 'Daleko od upadku mięśniowego'),
      R('dr-podchwyt', 3, '3–5', 150, 'Łokcie blisko tułowia'), R('dr-nogi', 3, '5', 90, 'Bez bujania')] },
  // Droga do podciągania jednorącz (owner, 13.12.2026): 7 poziomów na drążku w futrynie, wszystkie po rehabilitacji (path = poziom, PULL niżej).
  { id: 'podciag-p1', name: 'Podciąganie 1: podstawa', kind: 'timed', t: 'sila', min: 30, gap: 60, afterRehab: true, path: 1, note: 'Poziom 1 z 7. Daleko od upadku mięśniowego, łopatki w dół przed każdym powtórzeniem.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), R('dr-lopatkowe', 2, '8', 60, 'Ręce proste, ruch tylko łopatkami'), R('dr-podciaganie', 5, '3–5', 150, 'Daleko od upadku mięśniowego'),
      R('dr-negatywy', 2, '3', 120, 'Opuszczanie 3–5 s')] },
  { id: 'podciag-p2', name: 'Podciąganie 2: objętość', kind: 'timed', t: 'sila', min: 30, gap: 60, afterRehab: true, path: 2, note: 'Poziom 2 z 7. Więcej powtórzeń, nadal daleko od upadku mięśniowego.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), R('dr-podciaganie', 5, '5–8', 150, 'Łopatki w dół przed każdym powtórzeniem'), R('dr-podchwyt', 2, '5–8', 120, 'Łokcie blisko tułowia')] },
  { id: 'podciag-p3', name: 'Podciąganie 3: siła', kind: 'timed', t: 'sila', min: 35, gap: 60, afterRehab: true, path: 3, note: 'Poziom 3 z 7. Dużo powtórzeń i zawisy: góra i łokcie 90°.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), R('dr-podciaganie', 4, '8–12', 180, 'Ostatnie powtórzenie ma być jeszcze czyste'), H('podciag-zawis-gora', 3, 5, 90, 'Broda nad drążkiem'),
      H('podciag-zawis-90', 3, 5, 90, 'Łokcie 90°')] },
  { id: 'podciag-p4', name: 'Podciąganie 4: łucznik', kind: 'timed', t: 'sila', min: 30, gap: 60, afterRehab: true, path: 4, note: 'Poziom 4 z 7. Jedna ręka ciągnie, druga prosta w bok. Ból barku od 3/10: przerwij.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), Object.assign(R('podciag-lucznik', 4, '3–5', 180, 'Prosta ręka tylko pomaga'), { side: ONE_HAND })] },
  { id: 'podciag-p5', name: 'Podciąganie 5: nierówne', kind: 'timed', t: 'sila', min: 30, gap: 60, afterRehab: true, path: 5, note: 'Poziom 5 z 7. Jedna ręka na drążku, druga na ręczniku. Ból barku od 3/10: przerwij.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), Object.assign(R('podciag-nierowne', 4, '3–5', 180, 'Ręcznik coraz niżej'), { side: ONE_HAND })] },
  { id: 'podciag-p6', name: 'Podciąganie 6: jednorącz z pomocą', kind: 'timed', t: 'sila', min: 35, gap: 60, afterRehab: true, path: 6, note: 'Poziom 6 z 7. Jedna ręka, guma pomaga; negatywy jednorącz. Ból barku od 3/10: przerwij.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), Object.assign(R('podciag-1r-guma', 4, '2–3', 180, 'Guma coraz lżejsza'), { side: ONE_HAND }),
      Object.assign(R('negatyw-1r', 3, '1', 150, 'Opuszczanie 5 s'), { side: ONE_HAND })] },
  { id: 'podciag-p7', name: 'Podciąganie 7: jednorącz', kind: 'timed', t: 'sila', min: 35, gap: 60, afterRehab: true, path: 7, note: 'Poziom 7 z 7: podciąganie jednorącz. Ból barku od 3/10: przerwij.',
    items: [T('rozgrzewka', 120, 'Luźno, w zakresie bez bólu'), Object.assign(R('podciag-1r', 5, '1–3', 180, 'Bez skręcania tułowia'), { side: ONE_HAND })] },
  { id: 'rozc-bieg', name: 'Rozciąganie po biegu', kind: 'timed', t: 'rozc', min: 10, gap: 10, note: 'Zaraz po biegu, spokojnie, do lekkiego ciągnięcia.',
    items: [H('r-lydki', 2, 45, 10, 'Lewa, potem prawa'), H('r-tyl-uda', 2, 45, 10, 'Lewa, potem prawa'), H('r-przod-uda', 2, 45, 10, 'Lewa, potem prawa'), H('r-biodra', 2, 45, 10, 'Lewa, potem prawa')] },
  { id: 'rozc-pelne', name: 'Rozciąganie pełne', kind: 'timed', t: 'rozc', min: 20, gap: 10, note: 'Całe ciało, z rozciąganiem pod pachą z rehabilitacji.',
    items: [H('r-lydki', 2, 45, 10, 'Lewa, potem prawa'), H('r-tyl-uda', 2, 45, 10, 'Lewa, potem prawa'), H('r-przod-uda', 2, 45, 10, 'Lewa, potem prawa'),
      H('r-biodra', 2, 45, 10, 'Lewa, potem prawa'), H('r-posladki', 2, 45, 10, 'Lewa, potem prawa'), H('r-plecy', 2, 45, 10),
      H('rozciaganie-pacha', 3, 25, 10, 'Do lekkiego ciągnięcia pod lewą pachą')] }
];
const BUILTIN_BY = {};
BUILTIN.forEach(b => { BUILTIN_BY[b.id] = b; });
// Domyślny tydzień (0 = niedziela): 3 biegi (na razie tylko spokojne, do testu 5 km), 3 wspinania, siła i rozciąganie w sobotę.
const DEFAULT_WEEK = {
  1: ['bieg-spokojny', 'rozc-bieg'], 2: ['palce-20', 'wspinanie'], 3: ['bieg-spokojny', 'rozc-bieg'], 4: ['wspinanie'],
  5: ['bieg-dlugi', 'rozc-bieg'], 6: ['sila-pompki', 'sila-kolka', 'rozc-pelne'], 0: ['wspinanie']
};

// Mocniejsze biegi: najwyżej jeden w tygodniu, najchętniej w środę. W tygodniu odciążenia biegi ze strefy tempa
// (progowe, interwały, narastające) pokazują się jako spokojny bieg.
const QUALITY = ['bieg-przebiezki', 'bieg-tempo', 'bieg-interwaly', 'bieg-narastajacy'];
const QUALITY_DAYS = [3, 2, 4, 1, 5, 6, 0];
const HARD_ZONE = { tempo: 1, interval: 1, steady: 1 };
const DAY_IN = ['w niedzielę', 'w poniedziałek', 'we wtorek', 'w środę', 'w czwartek', 'w piątek', 'w sobotę'];
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);

const clone = o => JSON.parse(JSON.stringify(o));
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
// Tylko własne klucze: „constructor” czy „toString” nie mogą zwrócić wbudowanej funkcji jako bloku, wpisu albo projektu.
const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

// ---------- rehabilitacja łydki (docs/calf.md) ----------
// '' = nie trwa; 'rehab' = marsze zamiast biegów, bez HIIT i rozciągania łydek; 'run' = marszobieg zamiast biegów.
const calfMode = (st, d) => (G.CALF ? G.CALF.mode(st, d) : '');
const calfPhase = st => (G.CALF ? G.CALF.phase(st) : '');
const isRun = b => !!b && b.kind === 'run' && b.t === 'bieg';
function calfSwap(st, cm, id) {
  const b = getBlock(st, id);
  if (!cm || !isRun(b)) return id;
  return cm === 'run' ? 'marszobieg' : blockSeconds(b) >= 50 * 60 ? 'marsz-dlugi' : 'marsz';
}
// Blok na konkretny dzień: w rehabilitacji łydki rozciąganie idzie bez łydek (biblioteka i edytor pokazują pełny blok).
function dayBlock(st, d, id) {
  const b = getBlock(st, id);
  if (!b || calfMode(st, d) !== 'rehab' || !b.items) return b;
  const items = b.items.filter(x => x.ex !== 'r-lydki');
  return items.length && items.length < b.items.length ? Object.assign({}, b, { items }) : b;
}

// ---------- biblioteka ----------
function exOf(id) { return (A && A.EX.find(e => e.id === id)) || (own(CAT, id) ? CAT[id] : null); }
function exName(id) { const e = exOf(id); return e ? e.name : id; }
// Wszystkie ćwiczenia do wyboru w edytorze: najpierw spoza atlasu (pogrupowane), potem atlas rehabilitacji.
function catalog() {
  const out = CAT_LIST.map(c => ({ id: c[0], name: c[1], group: TRACKS[c[2]].name }));
  if (A) A.EX.forEach(e => out.push({ id: e.id, name: e.name, group: 'Atlas rehabilitacji' }));
  return out;
}
function getBlock(st, id) {
  const o = own(st.blocks, id) ? st.blocks[id] : null;
  if (o && !o.del) return o;
  return own(BUILTIN_BY, id) ? BUILTIN_BY[id] : null;
}
// Dawka ćwiczenia dodanego w edytorze: jak w pierwszym bloku startowym z tym ćwiczeniem (serie albo trzymanie, bez HIIT i obwodów).
function itemFor(ex) {
  for (const b of BUILTIN) {
    if (b.kind !== 'timed' || b.hiit) continue;
    const it = (b.items || []).find(x => x.ex === ex && (x.kind === 'hold' || x.kind === 'reps') && !x.lbl);
    if (it) return clone(it);
  }
  return null;
}
const isBuiltin = id => own(BUILTIN_BY, id);
const isEdited = (st, id) => isBuiltin(id) && own(st.blocks, id) && !!st.blocks[id] && !st.blocks[id].del;
// Ćwiczenia z ciągnięciem tylko po rehabilitacji; aktywny zwis (fromPhase) od tej fazy rehabilitacji.
// HIIT ma skoki, więc czeka na koniec rehabilitacji łydki.
const unlocked = (st, b) => !(b.hiit && calfPhase(st) === 'rehab') && (!!st.rehabDone || (!b.afterRehab && !(b.fromPhase && (st.phase || 1) < b.fromPhase)));
function allBlocks(st) {
  const out = BUILTIN.filter(b => unlocked(st, b)).map(b => getBlock(st, b.id));
  Object.keys(st.blocks || {}).sort().forEach(id => { const b = st.blocks[id]; if (!isBuiltin(id) && b && !b.del) out.push(b); });
  return out;
}
// HIIT: wbudowany blok z flagą albo kopia z flagą (edytor ją zachowuje).
function isHiit(st, id) { const b = getBlock(st, id); return !!(b && (b.hiit || (isBuiltin(id) && BUILTIN_BY[id].hiit))); }
// Długi bieg albo test 5 km: dzień przed nim bez HIIT.
const longRun = b => isRun(b) && (b.zone === 'test' || blockSeconds(b) >= 50 * 60);
// Ostrzeżenia tygodnia od poniedziałku from: więcej niż HIIT_MAX razy HIIT, HIIT dzień przed długim biegiem.
// Tylko podpowiedź: plan się nie zmienia sam.
function hiitNotes(st, from) {
  const out = [];
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = PL.addDays(from, i), h = dayView(st, d).filter(x => !x.skip && isHiit(st, x.b));
    if (!h.length) continue;
    n += h.length;
    if (calfMode(st, d) === 'rehab') out.push({ kind: 'day', d, text: 'Łydka w rehabilitacji, a HIIT ma skoki. Pomiń go albo przesuń.' });
    const next = PL.addDays(d, 1), r = dayView(st, next).find(y => !y.skip && longRun(y.block));
    if (r) out.push({ kind: 'day', d, text: cap1(DAY_IN[PL.dow(d)]) + ' HIIT, a ' + DAY_IN[PL.dow(next)] + ' ' + r.block.name.toLowerCase() + '. Lepiej przesuń HIIT.' });
  }
  if (n > HIIT_MAX) out.unshift({ kind: 'week', n, text: 'HIIT w tym tygodniu: ' + n + ' razy. Najwyżej ' + HIIT_MAX + ', resztę przesuń albo pomiń.' });
  return out;
}
function newId(now) { return 'u' + Math.round(now || Date.now()).toString(36); }
function saveBlock(st, b, now) {
  st.blocks = st.blocks || {};
  const x = clone(b);
  if (!x.id) x.id = newId(now);
  x.at = now || Date.now();
  st.blocks[x.id] = x;
  return x.id;
}
// Własny blok znika; wbudowany wraca do wersji domyślnej (znacznik usunięcia zmiany).
function deleteBlock(st, id, now) { st.blocks = st.blocks || {}; st.blocks[id] = { del: true, at: now || Date.now() }; }
function copyBlock(st, id, now) {
  const b = getBlock(st, id);
  if (!b) return null;
  const x = clone(b);
  delete x.at;
  x.id = newId(now);
  x.name = (b.name + ' (kopia)').slice(0, 60);
  return saveBlock(st, x, now);
}
function blockSeconds(b) {
  if ((b.kind === 'timed' || b.kind === 'run') && b.items && b.items.length) return PL.seconds({ gap: b.gap == null ? 30 : b.gap, blocks: b.items, rounds: b.rounds, roundRest: b.roundRest });
  return (b.min || 0) * 60;
}
function blockMinutes(b) { return Math.max(1, Math.round(blockSeconds(b) / 60)); }
// Sesja dla odtwarzacza.
function sessionOf(b, key) {
  const o = { id: 'blok', label: TRACKS[b.t].name, short: '', title: b.name, gap: b.gap == null ? 30 : b.gap, blocks: clone(b.items || []), blockKey: key, blockId: b.id, track: b.t, run: b.kind === 'run' };
  if (b.rounds > 1) { o.rounds = b.rounds; o.roundRest = b.roundRest || 0; }
  return o;
}

// ---------- tydzień i dni ----------
const pattern = st => st.week || DEFAULT_WEEK;
// Plan dnia: zapisana zmiana dnia (przeniesienie, pominięcie, dodanie) albo domyślny tydzień.
// W rehabilitacji łydki biegi z planu to marsze (po sprawdzianie marszobieg), a HIIT wypada. Dzień zmieniony ręcznie już w trakcie
// rehabilitacji zostaje, jak był. Co już zapisane w danym miejscu planu (bieg albo marsz), też zostaje.
function dayItems(st, d) {
  const cm = calfMode(st, d), t0 = (st.calf && st.calf.t0) || 0;
  const o = st.days && st.days[d];
  if (o && !o.del && Array.isArray(o.items)) return o.items.map(x => ({ k: x.k, b: cm && (o.at || 0) < t0 && !entryOf(st, d, x.k) ? calfSwap(st, cm, x.b) : x.b, skip: !!x.skip }));
  const rec = isRecovery(st, d), log = t0 && own(st.blog, d) ? st.blog[d] : {};
  const out = [];
  (pattern(st)[PL.dow(d)] || []).forEach((b0, i) => {
    const bl = getBlock(st, b0), slot = 'p' + i + '-';
    const was = isRun(bl) ? Object.keys(log).find(k => k.indexOf(slot) === 0 && !log[k].del && (log[k].t === 'bieg' || log[k].t === 'marsz')) : null;
    if (was) { out.push({ k: was, b: log[was].b, skip: false }); return; }
    if (cm === 'rehab' && isHiit(st, b0) && !entryOf(st, d, slot + b0)) return;
    const b = calfSwap(st, cm, rec && isRun(bl) && HARD_ZONE[bl.zone] ? 'bieg-spokojny' : b0);
    out.push({ k: slot + b, b, skip: false });
  });
  return out;
}
function entryOf(st, d, k) { const l = own(st.blog, d) ? st.blog[d] : null; const e = own(l, k) ? l[k] : null; return e && !e.del ? e : null; }
// Dzień do wyświetlenia: zaplanowane bloki (z wpisem, jeśli jest) i dopisane poza planem.
function dayView(st, d) {
  const items = dayItems(st, d).map(x => Object.assign(x, { block: dayBlock(st, d, x.b), entry: entryOf(st, d, x.k) }));
  const seen = {};
  items.forEach(x => { seen[x.k] = 1; });
  const l = (st.blog && st.blog[d]) || {};
  Object.keys(l).sort((a, b) => (l[a].at || 0) - (l[b].at || 0)).forEach(k => {
    if (seen[k] || !l[k] || l[k].del) return;
    items.push({ k, b: l[k].b, skip: false, extra: true, block: getBlock(st, l[k].b), entry: l[k] });
  });
  return items;
}
function setDay(st, d, items, now) { st.days = st.days || {}; st.days[d] = { items: items.map(x => { const o = { k: x.k, b: x.b }; if (x.skip) o.skip = true; return o; }), at: now || Date.now() }; }
function uniqueKey(items, k) { let n = k, i = 2; while (items.some(x => x.k === n)) n = k + '-' + i++; return n; }
function addItem(st, d, b, now) {
  const items = dayItems(st, d);
  const k = uniqueKey(items, 'a' + Math.round(now || Date.now()).toString(36));
  items.push({ k, b });
  setDay(st, d, items, now);
  return k;
}
function removeItem(st, d, k, now) { setDay(st, d, dayItems(st, d).filter(x => x.k !== k), now); }
function skipItem(st, d, k, v, now) { setDay(st, d, dayItems(st, d).map(x => (x.k === k ? Object.assign(x, { skip: !!v }) : x)), now); }
function moveItem(st, from, k, to, now) {
  if (from === to) return k;
  const src = dayItems(st, from), it = src.find(x => x.k === k);
  if (!it) return null;
  setDay(st, from, src.filter(x => x.k !== k), now);
  const dst = dayItems(st, to);
  const nk = uniqueKey(dst, k);
  dst.push({ k: nk, b: it.b });
  setDay(st, to, dst, now);
  return nk;
}
function setPattern(st, dw, list, now) {
  const w = clone(pattern(st));
  w[dw] = list.slice(0, 8);
  st.week = w;
  st.weekAt = now || Date.now();
}

// ---------- dziennik bloków ----------
// data: { dur (s), km, sec, rpe, pain (bark), cp (łydka, przy biegach i marszach), grade, routes, rl: [{ g, s }], place, kg, mm, note, partial }
function logBlock(st, d, k, b, data, now) {
  st.blog = st.blog || {};
  const e = { b: b.id, t: b.t, kind: b.kind, name: b.name, done: true, at: now || Date.now() };
  ['dur', 'km', 'sec', 'rpe', 'pain', 'cp', 'routes', 'kg', 'mm'].forEach(f => { if (typeof data[f] === 'number' && isFinite(data[f])) e[f] = data[f]; });
  if (Array.isArray(data.rl) && data.rl.length) e.rl = data.rl.map(r => (r.p ? { g: r.g, s: r.s, p: r.p } : { g: r.g, s: r.s }));
  ['grade', 'place', 'note'].forEach(f => { if (typeof data[f] === 'string' && data[f]) e[f] = data[f]; });
  if (Array.isArray(data.reps) && data.reps.length) e.reps = data.reps.map(r => ({ ex: r.ex, n: r.n.slice() }));
  if (data.partial) e.partial = true;
  (st.blog[d] = st.blog[d] || {})[k] = e;
  return e;
}
function delLog(st, d, k, now) { st.blog = st.blog || {}; (st.blog[d] = st.blog[d] || {})[k] = { del: true, at: now || Date.now() }; }
function entries(st) {
  const out = [];
  Object.keys(st.blog || {}).sort().forEach(d => {
    const l = st.blog[d];
    Object.keys(l).sort((a, b) => (l[a].at || 0) - (l[b].at || 0)).forEach(k => { const e = l[k]; if (e && !e.del && e.done) out.push({ d, k, e }); });
  });
  return out;
}
function entryPoints(e) {
  const tr = TRACKS[e.t];
  let p = tr ? tr.pts : 8;
  if (e.partial) p = Math.round(p / 2);
  if (e.rpe != null || e.pain != null || e.cp != null) p += RATE_PTS;
  return p;
}
// ---------- chwytotablica: obciążenie ----------
// kg we wpisie: ujemne = odciążenie (stopy na wadze łazienkowej), dodatnie = dociążenie (dopiero po rehabilitacji), 0 = pełna waga.
// mm: listwa (20 albo 15). Procent wagi liczy się z wagi z najbliższego dnia, nigdy nie jest zapisywany.
const HANG_MM = { 'zwis-20': 20, 'zwis-15': 15, 'zwis-otwarty-20': 20, 'zwis-otwarty-15': 15, 'zwis-1r': 20 };
// następna, węższa listwa w propozycjach (zwis jednorącz zostaje na 20 mm)
const NEXT_MM = { 'zwis-20': 'zwis-15', 'zwis-otwarty-20': 'zwis-otwarty-15' };
const HANG_ADD_MAX = 10; // dociążenie w propozycjach najwyżej do 10 kg, dalej tylko po rozmowie z właścicielem
function hangOf(b) {
  const items = (b && b.items) || [];
  const i = items.findIndex(x => x.kind === 'hold' && HANG_MM[x.ex]);
  return i < 0 ? null : { i, x: items[i], mm: HANG_MM[items[i].ex] };
}
// Zwis jednorącz ma inny procent wagi niż zwis obiema rękami: nie wchodzi do rekordów ani do wykresu listew.
const ONE_ARM = { 'zwis-1r': 1 };
const twoHands = (st, e) => { const h = hangOf(getBlock(st, e.b)); return !(h && own(ONE_ARM, h.x.ex)); };
// Obciążenie na następny trening: nowsze z dwóch (cel w bloku po przyjętej propozycji, ostatni wpis bloku na tej listwie).
// Dociążenie tylko po rehabilitacji: gdy rehabilitacja znów trwa, dodatnie obciążenie staje się pełną wagą.
function hangKg(st, b) {
  const h = hangOf(b);
  if (!h) return null;
  const last = entries(st).filter(x => x.e.b === b.id && typeof x.e.kg === 'number' && x.e.mm === h.mm).slice(-1)[0];
  const kg = last && (last.e.at || 0) >= (b.at || 0) ? last.e.kg : typeof h.x.kg === 'number' ? h.x.kg : last ? last.e.kg : null;
  return kg != null && kg > 0 && !st.rehabDone ? 0 : kg;
}
const bodyKg = PL.bodyKg;
function hangPct(st, d, e) {
  if (!e || typeof e.kg !== 'number') return null;
  const bw = bodyKg(st, d);
  return bw ? Math.round((bw + e.kg) / bw * 100) : null;
}
const kgNum = v => String(Math.round(Math.abs(v) * 10) / 10).replace('.', ',');
const kgText = kg => (kg === 0 ? 'pełna waga' : (kg < 0 ? 'odciążenie ' : 'dociążenie ') + kgNum(kg) + ' kg');

// Poniedziałek tygodnia, w którym jest dzień d.
function weekStart(d) { return PL.addDays(d, -((PL.dow(d) + 6) % 7)); }
// Marsz w rehabilitacji łydki zastępuje bieg w liczniku tygodnia i w „Pełnym tygodniu” (kilometry i rekordy liczą się tylko z biegów).
const asRun = (st, x) => x.e.t === 'bieg' || (x.e.t === 'marsz' && !!calfMode(st, x.d));
const calfWeek = (st, from) => !!calfMode(st, from) || !!calfMode(st, PL.addDays(from, 6));
function weekStats(st, d) {
  const from = weekStart(d), to = PL.addDays(from, 6);
  const s = { from, to, runs: 0, climbs: 0, km: 0, blocks: 0, minutes: 0, calf: calfWeek(st, from) };
  entries(st).forEach(x => {
    if (x.d < from || x.d > to) return;
    s.blocks++;
    if (asRun(st, x)) s.runs++;
    if (x.e.t === 'bieg') s.km += x.e.km || 0;
    if (x.e.t === 'wspin') s.climbs++;
    s.minutes += Math.round((x.e.dur || 0) / 60);
  });
  s.km = Math.round(s.km * 10) / 10;
  s.full = s.runs >= WEEK_RUNS && s.climbs >= WEEK_CLIMBS;
  return s;
}

// ---------- wyzwania tygodnia ----------
// Co tydzień (pn–nd) 4 wyzwania: pełny tydzień, kilometry, i dwa rotujące. Cele liczone z 4 tygodni PRZED tygodniem,
// więc nie zmieniają się w trakcie. Kilometry rosną najwyżej o 10% tygodniowo (bezpieczne tempo zwiększania objętości).
const CH_POOL = ['dlugi', 'palce2', 'sila2', 'rozc3', 'dni5', 'drogi', 'plan'];
const CH_REF = '2026-01-05'; // poniedziałek, od którego liczy się rotacja
const REC_PTS = 10;
const ceil1 = v => Math.ceil(v - 1e-9);
function weekIndex(from) { return Math.floor(PL.diff(CH_REF, from) / 7); }
function challenges(st, from, all) {
  all = all || entries(st);
  const to = PL.addDays(from, 6), back = PL.addDays(from, -28);
  const prev = all.filter(x => x.d >= back && x.d < from);
  const wk = all.filter(x => x.d >= from && x.d <= to);
  let kmPrev = 0, longPrev = 0, routesPrev = 0;
  prev.forEach(x => { if (x.e.t === 'bieg') { kmPrev += x.e.km || 0; longPrev = Math.max(longPrev, x.e.km || 0); } if (x.e.t === 'wspin') routesPrev += x.e.routes || 0; });
  const recovery = isRecovery(st, from);
  const kmT = recovery ? Math.max(6, ceil1(kmPrev / 4 * 0.6)) : Math.max(10, ceil1(kmPrev / 4 * 1.1));
  const longT = Math.min(21, Math.max(8, Math.floor(longPrev) + 1));
  const routesT = Math.max(15, ceil1(routesPrev / 4 * 1.1));
  // zaplanowane bloki tygodnia (dla „bez pomijania”)
  const planned = [];
  for (let i = 0; i < 7; i++) { const d = PL.addDays(from, i); dayItems(st, d).forEach(x => planned.push({ d, k: x.k })); }
  const cDays = G.CALF ? G.CALF.weekDays(st, from) : 0;
  const DEFS = {
    pelny: { name: 'Pełny tydzień', desc: WEEK_RUNS + (calfWeek(st, from) ? ' biegi albo marsze i ' : ' biegi i ') + WEEK_CLIMBS + ' wspinania', target: WEEK_RUNS + WEEK_CLIMBS, pts: WEEK_PTS, unit: '', val: a => Math.min(a.runs, WEEK_RUNS) + Math.min(a.climbs, WEEK_CLIMBS) },
    km: { name: recovery ? 'Kilometry na luzie' : 'Kilometry tygodnia', desc: 'Przebiegnij ' + kmT + ' km' + (recovery ? ' (tydzień odciążenia)' : ''), target: kmT, pts: 20, unit: 'km', val: a => a.km },
    dlugi: { name: 'Długi bieg', desc: 'Jeden bieg co najmniej ' + longT + ' km', target: longT, pts: 15, unit: 'km', val: a => a.longest },
    palce2: { name: 'Palce dwa razy', desc: '2 treningi palców', target: 2, pts: 15, unit: '', val: a => a.palce },
    sila2: { name: 'Siła dwa razy', desc: '2 bloki siłowe', target: 2, pts: 15, unit: '', val: a => a.sila },
    rozc3: { name: 'Rozciąganie trzy razy', desc: '3 bloki rozciągania', target: 3, pts: 10, unit: '', val: a => a.rozc },
    dni5: { name: 'Pięć dni', desc: '5 dni z blokami treningowymi', target: 5, pts: 15, unit: 'dni', val: a => a.days },
    drogi: { name: 'Drogi', desc: routesT + ' dróg we wspinaniu', target: routesT, pts: 15, unit: 'dróg', val: a => a.routes },
    lydka: { name: 'Łydka regularnie', desc: cDays === 1 ? 'Trening łydki' : 'Wszystkie treningi łydki: ' + cDays, target: cDays, pts: 15, unit: '', val: a => a.lydka },
    plan: { name: 'Plan bez pomijania', desc: 'Wszystkie ' + planned.length + ' zaplanowane bloki zrobione', target: planned.length, pts: 20, unit: '', val: a => a.planDone }
  };
  const i = weekIndex(from), n = CH_POOL.length;
  const ids = ['pelny', 'km', CH_POOL[((i % n) + n) % n], CH_POOL[(((i + 3) % n) + n) % n]];
  if (!planned.length) ids[ids.indexOf('plan')] = ids.indexOf('dni5') < 0 ? 'dni5' : 'rozc3';
  if (recovery && ids.indexOf('dlugi') >= 0) ids[ids.indexOf('dlugi')] = ids.indexOf('rozc3') < 0 ? 'rozc3' : 'dni5';
  // rehabilitacja łydki: bez celów biegowych (chyba że bieg z początku tygodnia już je zaliczył)
  if (calfWeek(st, from)) {
    const runsW = wk.filter(x => x.e.t === 'bieg'), free = ['dni5', 'rozc3', 'sila2', 'palce2'].filter(id => ids.indexOf(id) < 0);
    if (runsW.reduce((a, x) => a + (x.e.km || 0), 0) < kmT) ids[1] = cDays ? 'lydka' : free.shift();
    if (ids.indexOf('dlugi') >= 0 && !runsW.some(x => x.e.km >= longT)) ids[ids.indexOf('dlugi')] = free.shift();
  }
  const acc = { runs: 0, climbs: 0, km: 0, longest: 0, palce: 0, sila: 0, rozc: 0, routes: 0, days: 0, planDone: 0, lydka: 0 };
  const out = ids.map(id => Object.assign({ id, value: 0, done: false, doneDay: null }, DEFS[id]));
  const isPlanned = {};
  planned.forEach(p => { isPlanned[p.d + '|' + p.k] = 1; });
  for (let j = 0; j < 7; j++) {
    const d = PL.addDays(from, j), day = wk.filter(x => x.d === d);
    if (day.length) acc.days += 1;
    if (cDays && PL.isDone(st, d, G.CALF.SID)) acc.lydka++;
    day.forEach(x => {
      const e = x.e;
      if (asRun(st, x)) acc.runs++;
      if (e.t === 'bieg') { acc.km += e.km || 0; acc.longest = Math.max(acc.longest, e.km || 0); }
      if (e.t === 'wspin') { acc.climbs++; acc.routes += e.routes || 0; }
      if (e.t === 'palce') acc.palce++;
      if (e.t === 'sila') acc.sila++;
      if (e.t === 'rozc') acc.rozc++;
      if (isPlanned[d + '|' + x.k]) acc.planDone++;
    });
    out.forEach(c => {
      c.value = Math.round(c.val(acc) * 10) / 10;
      if (!c.done && c.target > 0 && c.value >= c.target) { c.done = true; c.doneDay = d; }
    });
  }
  out.forEach(c => { delete c.val; });
  return out;
}

// ---------- rekordy ----------
const REC_DEFS = [
  { id: 'km', name: 'Najdłuższy bieg' },
  { id: 'tempo5', name: 'Najlepsze tempo od 5 km' },
  { id: 'tempo10', name: 'Najlepsze tempo od 10 km' },
  { id: 'tydzien', name: 'Najwięcej km w tygodniu' },
  { id: 'grade', name: 'Najtrudniejsza droga' },
  { id: 'drogi', name: 'Najwięcej dróg na jednym wspinaniu' },
  { id: 'os', name: 'Najtrudniejszy OS albo flash' },
  { id: 'zwis20', name: 'Najmocniejszy zwis 20 mm' },
  { id: 'zwis15', name: 'Najmocniejszy zwis 15 mm' }
];
function recText(id, v) {
  if (id === 'km' || id === 'tydzien') return fmtKm(v) + ' km';
  if (id === 'tempo5' || id === 'tempo10') { const p = Math.round(v); return Math.floor(p / 60) + ':' + pad(p % 60) + '/km'; }
  if (id === 'grade' || id === 'os') return GRADE_LIST[v];
  if (id === 'zwis20' || id === 'zwis15') return v + '% wagi';
  return v + ' ' + (v === 1 ? 'droga' : v % 10 >= 2 && v % 10 <= 4 && (v % 100 < 12 || v % 100 > 14) ? 'drogi' : 'dróg');
}
// Rekordy z całego dziennika: aktualnie najlepsze wartości i zdarzenia „pobity rekord” (pierwsza wartość tylko ustawia poprzeczkę).
// st (opcjonalnie): waga do rekordów zwisów w procentach wagi.
function records(all, st) {
  const best = {}, events = [];
  const beat = (id, v, x, lower) => {
    const b = best[id];
    if (b && !(lower ? v < b.value - 1e-9 : v > b.value + 1e-9)) return;
    if (b) events.push({ id, d: x.d, k: x.k, value: v, prev: b.value, text: recText(id, v), name: REC_DEFS.find(r => r.id === id).name, pts: REC_PTS });
    best[id] = { value: v, d: x.d, k: x.k, text: recText(id, v) };
  };
  const weekKm = {};
  let bestPrevWeek = 0, curW = null;
  const awardedW = {};
  all.forEach(x => {
    const e = x.e;
    const w = weekStart(x.d);
    if (w !== curW) { if (curW) bestPrevWeek = Math.max(bestPrevWeek, weekKm[curW] || 0); curW = w; }
    if (e.t === 'bieg' && e.km) {
      beat('km', e.km, x, false);
      if (e.sec && e.km >= 5) beat('tempo5', e.sec / e.km, x, true);
      if (e.sec && e.km >= 10) beat('tempo10', e.sec / e.km, x, true);
      weekKm[w] = Math.round(((weekKm[w] || 0) + e.km) * 100) / 100;
      // tydzień: rekord, gdy suma tego tygodnia przebije najlepszy z poprzednich (raz na tydzień)
      if (!best.tydzien || weekKm[w] > best.tydzien.value) {
        if (best.tydzien && bestPrevWeek > 0 && weekKm[w] > bestPrevWeek && !awardedW[w]) {
          awardedW[w] = 1;
          events.push({ id: 'tydzien', d: x.d, k: x.k, value: weekKm[w], prev: bestPrevWeek, text: recText('tydzien', weekKm[w]), name: REC_DEFS[3].name, pts: REC_PTS });
        }
        best.tydzien = { value: weekKm[w], d: x.d, k: x.k, text: recText('tydzien', weekKm[w]) };
      }
    }
    if (e.t === 'wspin') {
      if (e.grade) beat('grade', GRADE_LIST.indexOf(e.grade), x, false);
      if (e.routes) beat('drogi', e.routes, x, false);
      const os = e.rl ? routeSum(e.rl).os : null;
      if (os) beat('os', GRADE_LIST.indexOf(os), x, false);
    }
    if (st && e.t === 'palce' && e.mm && !e.partial && twoHands(st, e)) {
      const p = hangPct(st, x.d, e);
      if (p) beat('zwis' + e.mm, p, x, false);
    }
  });
  return { best, events };
}

// ---------- projekty wspinaczkowe ----------
// projects: { id: { name, grade, place?, start, note?, at } | { del, at } }. Próba na projekcie to droga z listy dróg z polem p
// (id projektu). Projekt jest przejdzony od pierwszej takiej drogi w stylu OS, Flash albo RP. Próby, sesje i przejście
// liczą się z dziennika za każdym razem, nic z tego nie jest zapisywane osobno.
const PROJECT_PTS = 20;
function getProject(st, id) { const p = own(st.projects, id) ? st.projects[id] : null; return p && !p.del ? p : null; }
function saveProject(st, p, now) {
  st.projects = st.projects || {};
  const id = p.id || 'p' + Math.round(now || Date.now()).toString(36);
  const x = { id, name: p.name, grade: p.grade, start: p.start, at: now || Date.now() };
  if (p.place) x.place = p.place;
  if (p.note) x.note = p.note;
  st.projects[id] = x;
  return id;
}
function deleteProject(st, id, now) { st.projects = st.projects || {}; st.projects[id] = { del: true, at: now || Date.now() }; }
// Wszystkie projekty z próbami: { id, name, grade, place, start, note, tries, sessions, last, sent: { d, k, s, tries } | null }.
// Próby po przejściu już się nie liczą. Kolejność: w trakcie (najnowsza próba albo start na górze), potem przejdzone (najnowsze na górze).
function projectList(st) {
  const by = Object.create(null);
  Object.keys(st.projects || {}).forEach(id => {
    const p = getProject(st, id);
    if (p) by[id] = { id, name: p.name, grade: p.grade, place: p.place || null, start: p.start, note: p.note || '', tries: 0, sessions: 0, last: null, sent: null };
  });
  entries(st).forEach(x => {
    if (x.e.t !== 'wspin' || !x.e.rl) return;
    const inSession = Object.create(null);
    x.e.rl.forEach(r => {
      const p = by[r.p];
      if (!p || p.sent) return;
      p.tries++;
      if (!inSession[r.p]) { inSession[r.p] = 1; p.sessions++; }
      p.last = x.d;
      if (SENT(r.s)) p.sent = { d: x.d, k: x.k, s: r.s, tries: p.tries };
    });
  });
  const list = Object.keys(by).map(id => by[id]);
  const recent = p => p.last || p.start || '';
  const active = list.filter(p => !p.sent).sort((a, b) => (recent(a) < recent(b) ? 1 : recent(a) > recent(b) ? -1 : 0));
  const sent = list.filter(p => p.sent).sort((a, b) => (a.sent.d < b.sent.d ? 1 : a.sent.d > b.sent.d ? -1 : 0));
  return { active, sent };
}
// Przejścia projektów od najstarszego (do punktów i odznaki).
function projectSends(st) {
  return projectList(st).sent.map(p => ({ id: p.id, name: p.name, grade: p.grade, d: p.sent.d, k: p.sent.k, s: p.sent.s, tries: p.sent.tries, pts: PROJECT_PTS }))
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

// ---------- prawdziwa forma ----------
// Wspinanie: najtrudniejsza zapisana droga z ostatnich 30 dni.
function climbForm(st, today) {
  const from = PL.addDays(today, -29);
  let best = null;
  entries(st).forEach(x => {
    if (x.e.t !== 'wspin' || !x.e.grade || x.d < from || x.d > today) return;
    const i = GRADE_LIST.indexOf(x.e.grade);
    if (!best || i > best.i) best = { i, grade: x.e.grade, d: x.d };
  });
  return best;
}
// Bieganie: przewidywany półmaraton (wzór Riegela: T2 = T1 * (D2 / D1) ^ 1,06) z najlepszego biegu od 3 km w ostatnich 60 dniach.
const HM = 21.0975;
function runForm(st, today) {
  const from = PL.addDays(today, -59);
  let best = null;
  entries(st).forEach(x => {
    const e = x.e;
    if (e.t !== 'bieg' || !(e.km >= 3) || !e.sec || x.d < from || x.d > today) return;
    const hm = e.sec * Math.pow(HM / e.km, 1.06);
    if (!best || hm < best.hm) best = { hm: Math.round(hm), km: e.km, sec: e.sec, d: x.d };
  });
  return best;
}

// ---------- cykl: budowanie i odciążenie ----------
// cycle = { start: poniedziałek, build: tygodnie budowania, recover: tygodnie odciążenia }. Bez cyklu: zawsze budowanie.
function phaseOf(st, d) {
  const c = st.cycle;
  if (!c || !c.start || !(c.build > 0)) return null;
  const w = Math.floor(PL.diff(weekStart(c.start), weekStart(d)) / 7);
  if (w < 0) return null;
  const len = c.build + (c.recover || 0), pos = w % len;
  return pos < c.build ? { kind: 'budowa', name: 'Budowanie', week: pos + 1, of: c.build } : { kind: 'odciazenie', name: 'Odciążenie', week: pos - c.build + 1, of: c.recover };
}
const isRecovery = (st, d) => { const p = phaseOf(st, d); return !!p && p.kind === 'odciazenie'; };

// ---------- propozycje zwiększeń ----------
// Nigdy nic nie zmienia samo: propozycja to karta z „Przyjmij” / „Nie teraz”. Odrzucona wraca po 7 dniach.
function shoulderAlarm(st, today) {
  const from = PL.addDays(today, -6);
  const pain = entries(st).some(x => x.d >= from && x.d <= today && x.e.pain >= 4);
  const red = Object.keys(st.morning || {}).some(d => d >= from && d <= today && st.morning[d] === 'red');
  return pain || red;
}
function lastOf(st, id, n, since) {
  return entries(st).filter(x => x.e.b === id && (x.e.at || 0) > (since || 0) && !x.e.partial).slice(-n);
}
const easy = (xs, rpe, n) => xs.length >= n && xs.every(x => x.e.rpe != null && x.e.rpe <= rpe && (x.e.pain == null || x.e.pain <= 2));
const bumpReps = r => String(r).replace(/\d+/g, n => String(+n + 1));
// Palce, jeden krok naraz, gdy dwa ostatnie treningi były lekkie (wysiłek do 6) i bez bólu:
// - zwisy krótkie (do 15 s): mniej odciążenia (po 2 kg) → +2 s do 15 s → 15 mm (10 s) → po rehabilitacji +2 kg i znów 10 s, do +10 kg;
// - powtórzenia 7/3 (rep): mniej odciążenia → seria więcej, do 5 → 15 mm (3 serie) → po rehabilitacji +2 kg i znów 3 serie, do +10 kg;
// - zwisy długie (od 20 s): +5 s do 30 s → mniej odciążenia i znów 20 s → 15 mm (20 s); bez dociążenia;
// - jednorącz: tylko mniej odciążenia; dalej po rozmowie z właścicielem.
// W id jest stan, z którego krok wychodzi (listwa, obciążenie), więc te same liczby w kolejnym cyklu dają nową propozycję.
const EASY_WHY = '. Dwa ostatnie treningi były lekkie i bez bólu.';
function fingerStep(st, b, h, xs) {
  if (!easy(xs, 6, 2)) return null;
  const it = h.i, x = h.x, kg = hangKg(st, b), id = 'palce:' + b.id + ':';
  const P = (key, text, edit) => ({ id: id + key, block: b.id, title: b.name, text, edit: Object.assign({ item: it }, edit) });
  const less = typeof kg === 'number' && kg < 0 ? Math.min(0, Math.round((kg + 2) * 10) / 10) : null;
  const lessText = less == null ? '' : less === 0 ? 'Zwisy bez odciążenia, na pełnej wadze' : 'Odciążenie ' + kgNum(less) + ' kg zamiast ' + kgNum(kg) + ' kg';
  const next = own(NEXT_MM, x.ex) ? NEXT_MM[x.ex] : null, name15 = b.name.replace('20 mm', '15 mm');
  const more = typeof kg === 'number' && kg >= 0 && kg < HANG_ADD_MAX ? Math.min(HANG_ADD_MAX, Math.round((kg + 2) * 10) / 10) : null;
  const was = kg > 0 ? ' z ' + kgNum(kg) + ' kg' : ' na pełnej wadze', tag = ':' + x.ex + (kg > 0 ? ':' + kg : '');
  if (x.ex === 'zwis-1r') return less != null ? P('kg:' + less, lessText + EASY_WHY, { kg: less }) : null;
  if (x.rep > 1) {
    if (less != null) return P('kg:' + less, lessText + EASY_WHY, { kg: less });
    if (x.sets < 5) return P('sets' + tag + ':' + (x.sets + 1), (x.sets + 1) + ' serie zamiast ' + x.sets + EASY_WHY, { sets: x.sets + 1 });
    if (next) return P('15mm', 'Czas na listwę 15 mm: znów 3 serie.', { ex: next, sets: 3, kg: null, name: name15 });
    if (st.rehabDone && more != null) return P('add:' + more, 'Dociążenie ' + kgNum(more) + ' kg (plecak) i 3 serie zamiast ' + x.sets + was + EASY_WHY, { kg: more, sets: 3 });
    return null;
  }
  if (x.hold >= 20) {
    if (x.hold < 30) return P(x.ex + ':' + x.hold + (kg ? ':' + kg : ''), 'Zwisy ' + Math.min(30, x.hold + 5) + ' s zamiast ' + x.hold + ' s' + EASY_WHY, { hold: Math.min(30, x.hold + 5) });
    if (less != null) return P('kg:' + less, lessText + ' i znów zwisy 20 s' + EASY_WHY, { kg: less, hold: 20 });
    if (next) return P('15mm', 'Czas na listwę 15 mm: zaczynasz od 20 s na zwis.', { ex: next, hold: 20, kg: null, name: name15 });
    return null;
  }
  if (less != null) return P('kg:' + less, lessText + EASY_WHY, { kg: less });
  if (x.hold < 15) return P(x.ex + ':' + x.hold + (kg > 0 ? ':' + kg : ''), 'Zwisy ' + Math.min(15, x.hold + 2) + ' s zamiast ' + x.hold + ' s' + EASY_WHY, { hold: Math.min(15, x.hold + 2) });
  if (next) return P('15mm', 'Czas na listwę 15 mm: zaczynasz od 10 s na zwis.', { ex: next, hold: 10, kg: null, name: name15 });
  // po rehabilitacji: 15 mm po 15 s na pełnej wadze → dociążenie +2 kg i znów 10 s, potem czas do 15 s; najwyżej +10 kg (owner, 25.11.2026)
  if (st.rehabDone && more != null) return P('add:' + more, 'Dociążenie ' + kgNum(more) + ' kg (plecak) i zwisy 10 s zamiast ' + x.hold + ' s' + was + EASY_WHY, { kg: more, hold: 10 });
  return null;
}
// Hantle: cięższa, gdy dwa ostatnie treningi miały górną granicę zakresu w każdej serii (policzone w odtwarzaczu),
// wysiłek do 7 i ból do 2. Krok: +1 kg do 5 kg, wyżej +2,5 kg (talerz 1,25 kg z każdej strony).
function weightStep(b, xs) {
  if (!(xs.length >= 2 && xs.every(x => x.e.rpe != null && x.e.rpe <= 7 && (x.e.pain == null || x.e.pain <= 2)))) return null;
  for (let it = 0; it < (b.items || []).length; it++) {
    const x = b.items[it];
    if (x.kind !== 'reps' || !(x.kg > 0) || !PL.countable(x)) continue;
    const top = PL.repTop(x.reps);
    const full = xs.every(y => { const r = (y.e.reps || []).find(q => q.ex === x.ex); return !!r && r.n.length >= x.sets && r.n.slice(0, x.sets).every(v => v != null && v >= top); });
    if (!full) continue;
    const nk = Math.round((x.kg + (x.kg < 5 ? 1 : 2.5)) * 10) / 10;
    return { id: 'hantle:' + b.id + ':' + x.ex + ':' + nk, block: b.id, title: b.name, text: exName(x.ex) + ': ' + kgNum(nk) + ' kg zamiast ' + kgNum(x.kg) + ' kg. W dwóch ostatnich treningach ' + top + ' powtórzeń w każdej serii, lekko i bez bólu.', edit: { item: it, kg: nk } };
  }
  return null;
}
// ---------- droga do podciągania jednorącz (owner, 13.12.2026) ----------
// pull = { lv: 1..7, up: { '2': 'YYYY-MM-DD', … } (pierwsze wejście na poziom: +25 pkt), at }. Działa dopiero po rehabilitacji.
// Poziom wyżej: propozycja, gdy dwa ostatnie treningi bieżącego poziomu (od zmiany poziomu albo bloku) miały górną granicę
// zakresu w każdej serii głównego ćwiczenia (policzone w odtwarzaczu), wysiłek do 7 i ból barku do 2; tylko w tygodniu
// budowania i gdy zwiększenia nie są wstrzymane. Poziomy 4–7 (jedna ręka): przyjęcie wymaga drugiego potwierdzenia, a ból barku
// od 3 w ostatnim treningu wstrzymuje drogę. Ból barku od 4 w ostatnim treningu: propozycja poziomu niżej (zawsze).
const PULL = [
  { lv: 1, id: 'podciag-p1', name: 'Podstawa', main: 'dr-podciaganie' },
  { lv: 2, id: 'podciag-p2', name: 'Objętość', main: 'dr-podciaganie' },
  { lv: 3, id: 'podciag-p3', name: 'Siła', main: 'dr-podciaganie' },
  { lv: 4, id: 'podciag-p4', name: 'Łucznik', main: 'podciag-lucznik' },
  { lv: 5, id: 'podciag-p5', name: 'Nierówne', main: 'podciag-nierowne' },
  { lv: 6, id: 'podciag-p6', name: 'Jednorącz z pomocą', main: 'podciag-1r-guma' },
  { lv: 7, id: 'podciag-p7', name: 'Jednorącz', main: 'podciag-1r' }
];
const PULL_BY = {};
PULL.forEach(p => { PULL_BY[p.id] = p; });
const PULL_PTS = 25, PULL_CONFIRM = 4, PULL_STOP = 3, PULL_DOWN = 4;
const pullLv = st => { const v = st.pull && st.pull.lv; return v >= 1 && v <= PULL.length ? Math.round(v) : 1; };
const pullOf = id => (own(PULL_BY, id) ? PULL_BY[id] : null);
// Główne ćwiczenie poziomu w bloku (także po edycji) i jego górna granica: cel „5 × 5”.
function pullMain(st, L) {
  const b = getBlock(st, L.id), i = b ? (b.items || []).findIndex(x => x.ex === L.main && x.kind === 'reps' && PL.countable(x)) : -1;
  return i < 0 ? null : { b, i, x: b.items[i], top: PL.repTop(b.items[i].reps) };
}
const pullGoal = m => m.x.sets + ' × ' + m.top + (m.x.side ? ' na rękę' : '');
function pullFull(m, e) {
  const r = (e.reps || []).find(q => q.ex === m.x.ex);
  return !!r && r.n.length >= m.x.sets && r.n.slice(0, m.x.sets).every(v => v != null && v >= m.top);
}
// Ostatnie treningi bieżącego poziomu od zmiany poziomu (albo jego bloku).
function pullRecent(st, n) {
  const L = PULL[pullLv(st) - 1], b = getBlock(st, L.id);
  return lastOf(st, L.id, n, Math.max((st.pull && st.pull.at) || 0, isEdited(st, L.id) && b ? b.at || 0 : 0));
}
// Wstrzymanie na poziomach 4–7: ból barku od 3 w ostatnim treningu tego poziomu.
function pullPause(st) {
  if (!st.rehabDone || pullLv(st) < PULL_CONFIRM) return null;
  const last = pullRecent(st, 1)[0];
  return last && last.e.pain >= PULL_STOP ? { d: last.d, pain: last.e.pain } : null;
}
function pullProps(st, upOk) {
  if (!st.rehabDone) return [];
  const lv = pullLv(st), L = PULL[lv - 1], at = (st.pull && st.pull.at) || 0, got = (st.pull && st.pull.up) || {};
  const xs = pullRecent(st, 2), last = xs[xs.length - 1];
  if (last && last.e.pain >= PULL_DOWN && lv > 1) {
    const D = PULL[lv - 2];
    return [{ id: 'pull:down:' + lv + ':' + last.d, block: D.id, title: 'Podciąganie: poziom ' + D.lv + ', ' + D.name.toLowerCase(), pull: { lv: D.lv },
      text: 'Ból barku ' + last.e.pain + '/10 w ostatnim treningu poziomu ' + lv + '. Wróć poziom niżej, a wyżej znów wtedy, gdy będzie lekko i bez bólu.' }];
  }
  if (!upOk || lv >= PULL.length || pullPause(st)) return [];
  const m = pullMain(st, L);
  if (!m || xs.length < 2 || !xs.every(x => x.e.rpe != null && x.e.rpe <= 7 && (x.e.pain == null || x.e.pain <= 2) && pullFull(m, x.e))) return [];
  const N = PULL[lv], fresh = !own(got, String(N.lv));
  return [{ id: 'pull:up:' + N.lv + ':' + at, block: N.id, title: 'Podciąganie: poziom ' + N.lv + ', ' + N.name.toLowerCase(), pull: { lv: N.lv }, confirm: N.lv >= PULL_CONFIRM,
    text: 'W dwóch ostatnich treningach ' + pullGoal(m) + ', lekko i bez bólu barku.' + (N.lv === PULL_CONFIRM ? ' Od teraz ciągnie głównie jedna ręka.' : '') + (fresh ? ' +' + PULL_PTS + ' pkt za nowy poziom.' : '') }];
}
// Zmiana poziomu: w Moim tygodniu blok poprzedniego poziomu zamienia się na nowy; dzień, w którym stary poziom jest już zrobiony,
// zostaje, jak był. Pierwsze wejście na poziom zapisuje datę (punkty).
function setPull(st, lv, today, now) {
  const from = PULL[pullLv(st) - 1].id, to = PULL[lv - 1].id, up = Object.assign({}, (st.pull && st.pull.up) || {});
  if (lv > 1 && !own(up, String(lv))) up[lv] = today;
  if (from !== to) {
    const items = dayItems(st, today);
    if (!own(st.days, today) && items.some(x => x.b === from && entryOf(st, today, x.k))) setDay(st, today, items, now);
    const w = pattern(st);
    Object.keys(w).forEach(dw => { if ((w[dw] || []).indexOf(from) >= 0) setPattern(st, +dw, w[dw].map(id => (id === from ? to : id)), now); });
  }
  st.pull = { lv, up, at: now || Date.now() };
}
// Punkty za nowe poziomy (w dniu wejścia) i dzień pierwszego podciągnięcia jednorącz (policzone w odtwarzaczu, obie ręce).
function pullUps(st) {
  const up = (st.pull && st.pull.up) || {};
  return Object.keys(up).filter(k => /^[2-7]$/.test(k)).sort().map(k => ({ lv: +k, d: up[k], name: PULL[+k - 1].name, pts: PULL_PTS }));
}
function firstOneArm(st) {
  const x = entries(st).find(y => (y.e.reps || []).some(r => r.ex === 'podciag-1r' && r.n.some(v => v >= 1)));
  return x ? x.d : null;
}
function proposals(st, today) {
  const decided = id => { const p = own(st.props, id) ? st.props[id] : null; return p && !p.del && (p.s === 'ok' || PL.diff(p.d, today) < 7); };
  // łydka: poziom wyżej albo niżej, także w tygodniu odciążenia; dopóki trwa jej rehabilitacja, biegi nie rosną i nie ma testu 5 km
  const calf = !!calfMode(st, today);
  const out = calf ? G.CALF.proposals(st, today).filter(p => !decided(p.id)) : [];
  const add = p => { if (!decided(p.id)) out.push(p); };
  const alarm = shoulderAlarm(st, today), recovery = isRecovery(st, today);
  // podciąganie: poziom niżej zawsze, wyżej tylko w tygodniu budowania i bez wstrzymanych zwiększeń
  pullProps(st, !recovery && !alarm).forEach(add);
  if (recovery) return out;
  allBlocks(st).forEach(b => {
    if (alarm) return;
    const since = isEdited(st, b.id) || !isBuiltin(b.id) ? (b.at || 0) : 0;
    if (b.kind === 'timed' && b.t === 'palce') {
      const xs = lastOf(st, b.id, 2, since), h = hangOf(b);
      const p = h ? fingerStep(st, b, h, xs) : null, w = weightStep(b, xs);
      if (p) add(p);
      if (w) add(w);
    } else if (b.kind === 'timed' && b.t === 'sila') {
      // droga do podciągania ma własne kroki (poziomy), bez „+1 powtórzenie”
      if (isHiit(st, b.id) || own(PULL_BY, b.id) || !easy(lastOf(st, b.id, 2, since), 6, 2)) return;
      const items = (b.items || []).map(x => (x.kind === 'reps' ? Object.assign({}, x, { reps: bumpReps(x.reps) }) : x.kind === 'hold' ? Object.assign({}, x, { hold: Math.min(60, x.hold + 5) }) : x));
      const sig = (b.items || []).map(x => x.reps || x.hold || '').join('/');
      add({ id: 'sila:' + b.id + ':' + sig, block: b.id, title: b.name, text: '+1 powtórzenie w każdej serii i +5 s w trzymaniu. Dwa ostatnie treningi były lekkie i bez bólu.', edit: { items } });
    } else if (!calf && b.kind === 'run' && b.zone === 'easy' && b.items && b.items.length === 1 && b.items[0].kind === 'time') {
      const long = b.items[0].dur >= 50 * 60, cap = long ? 120 * 60 : 60 * 60;
      const xs = lastOf(st, b.id, long ? 1 : 2, since);
      if (!easy(xs, long ? 5 : 4, long ? 1 : 2) || b.items[0].dur >= cap) return;
      const dur = Math.min(cap, b.items[0].dur + 300);
      add({ id: 'bieg:' + b.id + ':' + dur, block: b.id, title: b.name, text: (long ? 'Długi bieg' : 'Spokojny bieg') + ' ' + Math.round(dur / 60) + ' min zamiast ' + Math.round(b.items[0].dur / 60) + ' min (+5 min, objętość rośnie najwyżej o 10% tygodniowo).', edit: { item: 0, dur, min: Math.round(dur / 60) } });
    }
  });
  if (calf) return out;
  // mocniejsze biegi po teście 5 km, krok po kroku i tylko jeden mocniejszy bieg w tygodniu (owner, 25.11.2026):
  // 1) spokojny bieg (najchętniej środowy) → bieg z przebieżkami, 2) po 3 lekkich biegach z przebieżkami → tempo progowe,
  // 3) po 2 biegach w tempie z wysiłkiem do 7 → odcinek progowy +5 min, najwyżej 30 min
  if (!alarm && paces(st, today)) {
    const w = pattern(st), dayOf = id => QUALITY_DAYS.find(dw => (w[dw] || []).indexOf(id) >= 0);
    const quality = Object.keys(w).some(dw => (w[dw] || []).some(id => QUALITY.indexOf(id) >= 0));
    const okAt = id => { const p = st.props && st.props[id]; return p && !p.del && p.s === 'ok' ? p.at || 0 : 0; };
    if (!quality) {
      const dw = dayOf('bieg-spokojny');
      if (dw != null) add({ id: 'bieg:q1', block: 'bieg-przebiezki', title: 'Przebieżki po teście', text: cap1(DAY_IN[dw]) + ' bieg z przebieżkami zamiast spokojnego: 30 min spokojnie i 6 × 20 s szybciej. Pozostałe biegi bez zmian.', week: { dw, from: 'bieg-spokojny', to: 'bieg-przebiezki' } });
    } else {
      const dw = dayOf('bieg-przebiezki');
      if (dw != null && easy(lastOf(st, 'bieg-przebiezki', 3, okAt('bieg:q1')), 6, 3)) {
        add({ id: 'bieg:q2', block: 'bieg-tempo', title: 'Bieg w tempie progowym', text: cap1(DAY_IN[dw]) + ' tempo progowe zamiast przebieżek: 10 min spokojnie, 20 min mocno, ale do utrzymania, 10 min spokojnie. Trzy biegi z przebieżkami były lekkie.', week: { dw, from: 'bieg-przebiezki', to: 'bieg-tempo' } });
      }
      const tb = getBlock(st, 'bieg-tempo'), ti = tb && (tb.items || []).findIndex(x => x.kind === 'time' && x.ex === 'bieg-szybko');
      if (dayOf('bieg-tempo') != null && ti >= 0 && tb.items[ti].dur < 1800) {
        const since = Math.max(isEdited(st, 'bieg-tempo') ? tb.at || 0 : 0, okAt('bieg:q2'));
        const cur = tb.items[ti].dur, dur = Math.min(1800, cur + 300);
        if (easy(lastOf(st, 'bieg-tempo', 2, since), 7, 2)) add({ id: 'tempo:bieg-tempo:' + dur, block: 'bieg-tempo', title: tb.name, text: 'Odcinek progowy ' + Math.round(dur / 60) + ' min zamiast ' + Math.round(cur / 60) + ' min. Dwa ostatnie biegi w tempie były do utrzymania (wysiłek do 7).', edit: { item: ti, dur, min: (tb.min || 40) + Math.round((dur - cur) / 60) } });
      }
    }
  }
  // test 5 km: po 6 biegach, gdy nie było testu od 8 tygodni; zastępuje najbliższy spokojny bieg od poniedziałku
  const runs = entries(st).filter(x => x.e.t === 'bieg');
  const lastTest = runs.filter(x => x.e.b === 'bieg-test5').slice(-1)[0];
  if (runs.length >= 6 && (!lastTest || PL.diff(lastTest.d, today) > 56)) {
    let from = weekStart(today);
    if (from <= today) from = PL.addDays(from, 7);
    for (let i = 0; i < 14; i++) {
      const d = PL.addDays(from, i), it = dayItems(st, d).find(x => x.b === 'bieg-spokojny' && !x.skip);
      if (it) { add({ id: 'test:' + weekStart(d), block: 'bieg-test5', title: 'Test 5 km', text: 'Zaplanuj test 5 km na ' + PL.longDate(d) + ' zamiast spokojnego biegu. Z wyniku policzę tempa treningowe.', plan: { d, k: it.k } }); break; }
    }
  }
  return out;
}
// Przyjęcie propozycji: zmienia blok (jak w edytorze) albo plan dnia i zapisuje decyzję w props.
function applyProposal(st, p, today, now) {
  if (p.calf) G.CALF.apply(st, p.calf, today, now);
  if (p.pull) setPull(st, p.pull.lv, today, now);
  if (p.edit) {
    const b = clone(getBlock(st, p.block));
    if (p.edit.items) b.items = clone(p.edit.items);
    if (p.edit.item != null) {
      const x = b.items[p.edit.item];
      if (p.edit.hold != null) x.hold = p.edit.hold;
      if (p.edit.sets != null) x.sets = p.edit.sets;
      if (p.edit.ex) x.ex = p.edit.ex;
      if (p.edit.dur != null) x.dur = p.edit.dur;
      if (p.edit.kg === null) delete x.kg;
      else if (typeof p.edit.kg === 'number') x.kg = p.edit.kg;
    }
    if (p.edit.min != null) b.min = p.edit.min;
    if (p.edit.name) b.name = p.edit.name;
    saveBlock(st, b, now);
  }
  if (p.plan) {
    removeItem(st, p.plan.d, p.plan.k, now);
    addItem(st, p.plan.d, p.block, now);
  }
  // zmiana Mojego tygodnia: jeden blok w jednym dniu zamieniony na inny
  if (p.week) setPattern(st, p.week.dw, (pattern(st)[p.week.dw] || []).map(id => (id === p.week.from ? p.week.to : id)), now);
  decide(st, p, 'ok', today, now);
}
function decide(st, p, s, today, now) { st.props = st.props || {}; st.props[p.id] = { s, d: today, at: now || Date.now(), text: (p.title + ': ' + p.text).slice(0, 200) }; }

// ---------- tempa treningowe ----------
// Z ostatniego testu 5 km (blok bieg-test5, od 4,9 km, z czasem, w ostatnich 120 dniach). Strefy jako mnożniki tempa testu.
const ZONES = {
  easy: { name: 'spokojne', k: [1.22, 1.32] }, steady: { name: 'średnie', k: [1.12, 1.18] }, tempo: { name: 'progowe', k: [1.04, 1.08] },
  interval: { name: 'interwałowe', k: [0.97, 1.01] }, strides: { name: 'przebieżki', k: [0.88, 0.94] }
};
function paces(st, today) {
  const from = PL.addDays(today, -119);
  let test = null;
  // tylko wiarygodny wynik: tempo między 2:30 a 15:00 na km
  const ok = e => e.km >= 4.9 && e.sec && e.sec / e.km >= 150 && e.sec / e.km <= 900;
  entries(st).forEach(x => { if (x.e.b === 'bieg-test5' && ok(x.e) && x.d >= from && x.d <= today && (!test || x.d >= test.d)) test = { d: x.d, km: x.e.km, sec: x.e.sec }; });
  if (!test) return null;
  const p = test.sec / test.km, z = {};
  Object.keys(ZONES).forEach(k => { z[k] = { name: ZONES[k].name, lo: Math.round(p * ZONES[k].k[0]), hi: Math.round(p * ZONES[k].k[1]) }; });
  return { test, pace: Math.round(p), zones: z };
}
const fmtPace = s => Math.floor(s / 60) + ':' + pad(Math.round(s) % 60);
// Tekst tempa dla bloku biegowego: zakres ze strefy albo podpowiedź bez testu.
function paceText(b, pc) {
  if (!b || b.kind !== 'run' || !b.zone) return '';
  if (b.zone === 'test') return pc ? 'Ostatni test: ' + fmtPace(pc.pace) + '/km' : 'Wynik ustawi Twoje tempa treningowe';
  if (!pc) return b.zone === 'easy' ? 'Tempo: na rozmowę (tempa po teście 5 km)' : 'Najpierw test 5 km: z niego policzę tempo';
  const z = pc.zones[b.zone];
  return z ? 'Tempo ' + z.name + ': ' + fmtPace(z.lo) + '–' + fmtPace(z.hi) + '/km' : '';
}

// ---------- dane do wykresów ----------
// Tygodnie biegania (od najstarszego): suma km, najdłuższy bieg, przewidywany półmaraton na koniec tygodnia.
function runWeeks(st, today, n) {
  const all = entries(st).filter(x => x.e.t === 'bieg');
  const cur = weekStart(today), out = [];
  for (let i = n - 1; i >= 0; i--) {
    const from = PL.addDays(cur, -7 * i), to = PL.addDays(from, 6);
    let km = 0, long = 0;
    all.forEach(x => { if (x.d >= from && x.d <= to) { km += x.e.km || 0; long = Math.max(long, x.e.km || 0); } });
    const f = runForm(st, to < today ? to : today);
    out.push({ from, to, km: Math.round(km * 10) / 10, long, hm: f ? f.hm : null });
  }
  return out;
}
// Wspinanie z ostatnich dni: przejścia według wyceny i stylu (piramida; sesja bez listy dróg liczy się jako jedna droga
// o najtrudniejszej wycenie), miejsca, najtrudniejsza droga w miesiącach.
function climbStats(st, today, days, months) {
  const from = PL.addDays(today, -(days - 1));
  const byGrade = {}, byPlace = {}, byStyle = {};
  let sessions = 0;
  const cl = entries(st).filter(x => x.e.t === 'wspin');
  cl.forEach(x => {
    if (x.d < from || x.d > today) return;
    sessions++;
    if (x.e.rl && x.e.rl.length) x.e.rl.forEach(r => {
      if (!SENT(r.s)) return;
      byGrade[r.g] = (byGrade[r.g] || 0) + 1;
      const s = byStyle[r.g] = byStyle[r.g] || {};
      s[r.s] = (s[r.s] || 0) + 1;
    });
    else if (x.e.grade) byGrade[x.e.grade] = (byGrade[x.e.grade] || 0) + 1;
    const p = x.e.place || 'Bez miejsca';
    byPlace[p] = (byPlace[p] || 0) + 1;
  });
  const monthly = [];
  const t = PL.parse(today);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(t.getFullYear(), t.getMonth() - i, 1, 12);
    const key = d.getFullYear() + '-' + pad(d.getMonth() + 1);
    let best = -1;
    cl.forEach(x => { if (x.d.slice(0, 7) === key && x.e.grade) best = Math.max(best, GRADE_LIST.indexOf(x.e.grade)); });
    monthly.push({ key, month: d.getMonth(), year: d.getFullYear(), grade: best >= 0 ? GRADE_LIST[best] : null, i: best });
  }
  return { sessions, byGrade, byStyle, byPlace, monthly };
}
// Tygodnie palców (od najstarszego): najmocniejszy zwis w procentach wagi na 20 mm i 15 mm.
function fingerWeeks(st, today, n) {
  const all = entries(st).filter(x => x.e.t === 'palce' && x.e.mm && !x.e.partial && twoHands(st, x.e));
  const cur = weekStart(today), out = [];
  for (let i = n - 1; i >= 0; i--) {
    const from = PL.addDays(cur, -7 * i), to = PL.addDays(from, 6), w = { from, to, p20: null, p15: null };
    all.forEach(x => {
      if (x.d < from || x.d > to) return;
      const p = hangPct(st, x.d, x.e), f = 'p' + x.e.mm;
      if (p && (w[f] == null || p > w[f])) w[f] = p;
    });
    out.push(w);
  }
  return out;
}

// ---------- czas, dystans, tempo ----------
const pad = n => (n < 10 ? '0' : '') + n;
function fmtDur(sec) {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
}
function fmtKm(km) { return (Math.round(km * 100) / 100).toString().replace('.', ','); }
function pace(km, sec) { if (!(km > 0) || !(sec > 0)) return ''; const p = Math.round(sec / km); return Math.floor(p / 60) + ':' + pad(p % 60) + '/km'; }
// „34:10”, „1:05:30”, „34” (minuty), „34 min”, „45,5”; null, gdy nie da się odczytać.
function parseTime(s) {
  const t = String(s == null ? '' : s).trim().replace(/\s*min$/i, '').replace(',', '.');
  if (!t) return null;
  let m = /^(\d{1,2}):(\d{2}):(\d{2})$/.exec(t);
  if (m) return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
  m = /^(\d{1,3}):(\d{2})$/.exec(t);
  if (m && +m[2] < 60) return (+m[1]) * 60 + (+m[2]);
  m = /^(\d{1,3}(?:\.\d+)?)$/.exec(t);
  if (m && +m[1] > 0 && +m[1] <= 600) return Math.round(+m[1] * 60);
  return null;
}
function parseKm(s) {
  const m = /^(\d{1,3})(?:[.,](\d{1,2}))?\s*(?:km)?$/i.exec(String(s == null ? '' : s).trim());
  if (!m) return null;
  const v = parseFloat(m[1] + '.' + (m[2] || '0'));
  return v > 0 && v <= 200 ? v : null;
}
const GRADE_LIST = ['4a', '4b', '4c', '5a', '5b', '5c', '6a', '6a+', '6b', '6b+', '6c', '6c+', '7a', '7a+', '7b', '7b+', '7c', '7c+', '8a'];

const API = {
  TRACKS, TRACK_IDS, KINDS, PLACES, STYLES, STYLE_IDS, SENT, styleName, routeSum, HANG_MM, NEXT_MM, HANG_ADD_MAX, ONE_HAND, HANTLE_NOTE, hangOf, hangKg, bodyKg, hangPct, kgNum, kgText, fingerWeeks, CLIMB_NOTE, climbNote, CAT, BUILTIN, DEFAULT_WEEK, RATE_PTS, WEEK_PTS, WEEK_RUNS, WEEK_CLIMBS, GRADE_LIST,
  exOf, exName, catalog, itemFor, getBlock, isBuiltin, isEdited, allBlocks, isHiit, longRun, hiitNotes, HIIT_MAX, saveBlock, deleteBlock, copyBlock, blockSeconds, blockMinutes, sessionOf,
  pattern, dayItems, dayBlock, dayView, calfMode, calfPhase, isRun, entryOf, addItem, removeItem, skipItem, moveItem, setPattern,
  logBlock, delLog, entries, entryPoints, weekStart, weekStats, fmtDur, fmtKm, pace, parseTime, parseKm,
  challenges, records, recText, REC_DEFS, REC_PTS, CH_POOL, weekIndex, climbForm, runForm, HM, ZONES, paces, paceText, fmtPace,
  phaseOf, isRecovery, shoulderAlarm, proposals, applyProposal, decide, runWeeks, climbStats,
  PROJECT_PTS, getProject, saveProject, deleteProject, projectList, projectSends,
  PULL, PULL_PTS, PULL_CONFIRM, PULL_STOP, PULL_DOWN, pullLv, pullOf, pullMain, pullGoal, pullPause, pullRecent, setPull, pullUps, firstOneArm
};
G.BLOCKS = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
