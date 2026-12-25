/* CappyPlanner · gotowe przykłady (daty od najbliższego poniedziałku) */
'use strict';
(function () {
const { t, uid } = KP;
/** spec: [nazwa, przesunięcie (dni kalendarzowe od startu), dni robocze, { ...opcje }] ; opcje: p (postęp), who: [indeksy osób], dep: [indeksy], grp: true, in: indeks grupy, ms: kamień milowy, col: indeks kolumny */
function build(title, people, spec, o = {}) {
  const keep = KP.P; const P = KP.newProject(); KP.P = P; P.title = title; const S = KP.d2n(P.start);
  P.people = people.map(([n, c], i) => ({ id: 'p' + (i + 1), name: n, color: c || KP.COLORS[i % KP.COLORS.length] }));
  if (o.columns) P.columns = o.columns.map(([n, c, d], i) => ({ id: 'c' + (i + 1), name: n, color: c, done: !!d }));
  const ids = [];
  spec.forEach(([name, off, dur, x = {}], i) => {
    const tk = KP.newTask(name, KP.nextWork(S + off), dur, { id: uid('t') }); ids.push(tk.id);
    if (x.ms) { tk.ms = true; tk.dur = 0; }
    if (x.who) tk.who = x.who.map(k => 'p' + (k + 1)); if (x.notes) tk.notes = x.notes; if (x.prio) tk.prio = x.prio; if (x.tags) tk.tags = x.tags; if (x.check) tk.check = x.check.map(([tx, d]) => ({ t: tx, done: !!d })); if (x.color) tk.color = x.color;
    if (x.in != null) tk.parent = ids[x.in]; if (x.dep) tk.deps = x.dep.map(k => ids[k]);
    tk.progress = x.p || 0; const cols = P.columns; tk.col = x.col != null ? cols[x.col].id : x.p >= 100 ? KP.doneCol().id : x.p > 0 ? cols[1].id : cols[0].id;
    P.tasks.push(tk);
  });
  KP.schedule(); KP.P = keep; return P;
}
KP.TEMPLATES = [
  { id: 'school', icon: '🎓', name: () => t('Projekt grupowy w szkole', 'School group project'), make: () => build(t('Projekt: Ekologiczna szkoła', 'Project: Green school'), [['Ola', '#db2777'], ['Kuba', '#2563eb'], ['Zosia', '#16a34a'], ['Tomek', '#ea580c']], [
    [t('Przygotowanie', 'Preparation'), 0, 1, { grp: 1 }],
    [t('Wybór tematu', 'Pick a topic'), 0, 2, { in: 0, p: 100, who: [0, 1, 2, 3] }],
    [t('Podział ról', 'Split the roles'), 2, 1, { in: 0, p: 100, who: [0], dep: [1] }],
    [t('Plan działań', 'Action plan'), 3, 2, { in: 0, p: 60, who: [1], dep: [2], check: [[t('cele', 'goals'), 1], [t('terminy', 'deadlines'), 1], [t('budżet', 'budget'), 0]] }],
    [t('Badania', 'Research'), 7, 1, { grp: 1 }],
    [t('Ankieta wśród uczniów', 'Student survey'), 7, 5, { in: 4, p: 20, who: [2], dep: [3], prio: 'high', tags: [t('ankieta', 'survey')] }],
    [t('Pomiary zużycia prądu', 'Measure power use'), 7, 4, { in: 4, who: [3], dep: [3] }],
    [t('Analiza wyników', 'Analyse results'), 14, 3, { in: 4, who: [1, 2], dep: [5, 6] }],
    [t('Prezentacja', 'Presentation'), 17, 1, { grp: 1 }],
    [t('Slajdy', 'Slides'), 17, 3, { in: 8, who: [0], dep: [7] }],
    [t('Plakat', 'Poster'), 17, 2, { in: 8, who: [3], dep: [7], prio: 'low' }],
    [t('Próba wystąpienia', 'Rehearsal'), 22, 1, { in: 8, who: [0, 1, 2, 3], dep: [9, 10] }],
    [t('Wystąpienie przed klasą', 'Class presentation'), 23, 0, { ms: true, dep: [11], prio: 'high' }],
  ]) },
  { id: 'trip', icon: '🚌', name: () => t('Organizacja wycieczki', 'Planning a school trip'), make: () => build(t('Wycieczka do Krakowa', 'Trip to Kraków'), [['Pani Anna', '#9333ea'], ['Samorząd', '#0891b2'], [t('Rodzice', 'Parents'), '#ca8a04']], [
    [t('Wybór terminu i programu', 'Date & programme'), 0, 3, { p: 100, who: [0] }],
    [t('Zgoda dyrekcji', 'Head’s approval'), 3, 0, { ms: true, dep: [0], p: 100 }],
    [t('Rezerwacja autokaru', 'Book the coach'), 4, 2, { p: 100, who: [0], dep: [1] }],
    [t('Rezerwacja noclegu', 'Book accommodation'), 4, 3, { p: 50, who: [0], dep: [1] }],
    [t('Zbieranie zgód i wpłat', 'Collect consents & payments'), 4, 10, { p: 30, who: [2, 1], dep: [1], check: [[t('lista uczniów', 'student list'), 1], [t('zgody', 'consents'), 0], [t('wpłaty', 'payments'), 0]] }],
    [t('Bilety do muzeów', 'Museum tickets'), 9, 2, { who: [1], dep: [3] }],
    [t('Ubezpieczenie', 'Insurance'), 12, 1, { who: [0], dep: [4], prio: 'high' }],
    [t('Spotkanie informacyjne', 'Info meeting'), 15, 1, { who: [0, 2], dep: [4] }],
    [t('Wyjazd!', 'Departure!'), 18, 0, { ms: true, dep: [2, 5, 6, 7], prio: 'high' }],
  ]) },
  { id: 'game', icon: '🎮', name: () => t('Tworzenie gry (sprinty)', 'Making a game (sprints)'), make: () => build(t('Gra „Kapi Quest”', '“Kapi Quest” game'), [['Ola', '#db2777'], ['Kuba', '#2563eb'], ['Zosia', '#16a34a']], [
    [t('Sprint 1 – prototyp', 'Sprint 1 – prototype'), 0, 1, { grp: 1 }],
    [t('Dokument projektu gry', 'Game design document'), 0, 3, { in: 0, p: 100, who: [0], tags: ['design'] }],
    [t('Ruch postaci', 'Character movement'), 3, 4, { in: 0, p: 80, who: [1], dep: [1], tags: ['kod'] }],
    [t('Szkice grafiki', 'Art sketches'), 3, 3, { in: 0, p: 100, who: [2], dep: [1], tags: [t('grafika', 'art')] }],
    [t('Sprint 2 – poziomy', 'Sprint 2 – levels'), 10, 1, { grp: 1 }],
    [t('Edytor poziomów', 'Level editor'), 10, 4, { in: 4, p: 30, who: [1], dep: [2], tags: ['kod'] }],
    [t('Poziom 1: Las', 'Level 1: Forest'), 12, 3, { in: 4, who: [0], dep: [3], col: 2, p: 70 }],
    [t('Muzyka i dźwięki', 'Music & sound'), 10, 5, { in: 4, who: [2], tags: [t('dźwięk', 'sound')] }],
    [t('Sprint 3 – testy', 'Sprint 3 – testing'), 17, 1, { grp: 1 }],
    [t('Testy z kolegami', 'Playtests'), 17, 3, { in: 8, who: [0, 1, 2], dep: [5, 6, 7], prio: 'high' }],
    [t('Poprawki błędów', 'Bug fixing'), 20, 3, { in: 8, who: [1], dep: [9] }],
    [t('Premiera na itch.io', 'Release on itch.io'), 25, 0, { ms: true, dep: [10], prio: 'high' }],
  ]) },
  { id: 'exam', icon: '📚', name: () => t('Plan nauki do egzaminu', 'Exam study plan'), make: () => build(t('Egzamin ósmoklasisty – nauka', 'Final exam – study plan'), [[t('Ja', 'Me'), '#2563eb']], [
    [t('Matematyka', 'Maths'), 0, 1, { grp: 1, color: '#2563eb' }],
    [t('Ułamki i procenty', 'Fractions & percentages'), 0, 4, { in: 0, p: 100, who: [0] }],
    [t('Geometria', 'Geometry'), 7, 5, { in: 0, p: 40, who: [0], dep: [1] }],
    [t('Zadania tekstowe', 'Word problems'), 14, 5, { in: 0, who: [0], dep: [2] }],
    [t('Polski', 'Polish'), 0, 1, { grp: 1, color: '#db2777' }],
    [t('Lektury – powtórka', 'Set books review'), 0, 10, { in: 4, p: 50, who: [0], check: [[t('Pan Tadeusz', 'Pan Tadeusz'), 1], [t('Kamienie na szaniec', 'Stones for the Rampart'), 1], [t('Opowieść wigilijna', 'A Christmas Carol'), 0]] }],
    [t('Rozprawka – ćwiczenia', 'Essay practice'), 14, 5, { in: 4, who: [0] }],
    [t('Angielski', 'English'), 0, 1, { grp: 1, color: '#16a34a' }],
    [t('Słownictwo (fiszki)', 'Vocabulary (flashcards)'), 0, 15, { in: 7, p: 30, who: [0] }],
    [t('Testy próbne', 'Mock tests'), 21, 1, { grp: 1, color: '#ea580c' }],
    [t('Próbny egzamin', 'Mock exam'), 21, 3, { in: 9, who: [0], dep: [3, 6, 8], prio: 'high' }],
    [t('Egzamin!', 'Exam day!'), 28, 0, { ms: true, dep: [10], prio: 'high' }],
  ]) },
  { id: 'web', icon: '🌐', name: () => t('Strona WWW (Kanban)', 'Website (Kanban)'), make: () => { const P = build(t('Strona koła informatycznego', 'Coding club website'), [['Ola', '#db2777'], ['Kuba', '#2563eb'], ['Zosia', '#16a34a']], [
    [t('Makieta w CappyMockup', 'Mockup in CappyMockup'), 0, 2, { p: 100, who: [0], tags: ['design'] }],
    [t('Logo z kapibarą', 'Capybara logo'), 0, 3, { p: 100, who: [2], tags: [t('grafika', 'art')] }],
    [t('Szablon HTML + CSS', 'HTML + CSS template'), 2, 4, { p: 60, who: [1], dep: [0], tags: ['kod'] }],
    [t('Galeria zdjęć', 'Photo gallery'), 6, 3, { p: 30, who: [1], dep: [2], tags: ['kod'] }],
    [t('Teksty „O nas”', '“About us” texts'), 3, 2, { col: 2, p: 90, who: [0], tags: [t('treść', 'content')] }],
    [t('Formularz kontaktowy', 'Contact form'), 8, 2, { who: [1], dep: [2], tags: ['kod'], prio: 'low' }],
    [t('Testy na telefonie', 'Test on phones'), 10, 2, { who: [2], dep: [3, 5], prio: 'high' }],
    [t('Publikacja (GitHub Pages)', 'Publish (GitHub Pages)'), 12, 1, { who: [1], dep: [6] }],
  ]); P.view.tab = 'kanban'; return P; } },
];
KP.template = id => KP.TEMPLATES.find(x => x.id === id);
})();
