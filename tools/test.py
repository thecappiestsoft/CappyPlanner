"""Testy CappyPlanner w prawdziwej przeglądarce (Playwright + Chromium).
Użycie: python3 tools/test.py [--out katalog]
Sprawdza: model (dni robocze, święta, harmonogram, ścieżka krytyczna), przykłady, Gantt (mysz: przesuwanie, długość,
postęp, zależności), klawiaturę, grupy, Kanban (przeciąganie kart), kalendarz, panel zadania, cofanie, druk
oszczędzający tusz, wszystkie eksporty, importy (CSV, MS Project, GanttProject, Trello) i ponowne otwarcie projektu."""
import sys, os, json, time, threading, http.server, functools, socketserver, zipfile, shutil, subprocess, shlex
from xml.dom import minidom
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools')); from mqtt_broker import start as start_broker
BROKER = start_broker()
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '/tmp/kpl-test'
os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.TCPServer): allow_reuse_address = True
srv = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails, errs = [], []
def ok(cond, msg):
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: fails.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e) + ' @ ' + (e.stack or '')[:300]))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    URL = f'http://127.0.0.1:{PORT}/index.html?nostart=1&lang=pl'
    def home():
        pg.goto(URL); pg.wait_for_timeout(400); pg.evaluate('window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined;')
    home()
    E = lambda js: pg.evaluate('async () => { ' + js + ' }')
    wait = lambda ms=60: pg.wait_for_timeout(ms)
    blank = "KP.app.newProject(null); KP.P.view.narrow = true; KP.P.start = '2027-03-01'; KP.P.tasks = []; KP.P.holidays = KP.plHolidays(2027); KP.clearHist(); KP.render();"

    print('1. Model: dni robocze, święta, harmonogram')
    r = E("const h = KP.plHolidays(2027).map(x => x.d); return [h.includes('2027-03-29'), h.includes('2027-05-27'), h.includes('2027-11-11'), h.includes('2026-12-24') || KP.plHolidays(2026).some(x => x.d === '2026-12-24')];")
    ok(r == [True, True, True, True], f'święta w Polsce (Wielkanoc, Boże Ciało, 11.11, Wigilia) {r}')
    E(blank)
    r = E("const s = KP.d2n('2027-03-05'); return [KP.dow(s), KP.n2d(KP.endOf(s, 3)), KP.n2d(KP.nextWork(KP.d2n('2027-03-28'))), KP.workBetween(KP.d2n('2027-03-01'), KP.d2n('2027-03-14'))];")
    ok(r == [4, '2027-03-09', '2027-03-30', 10], f'piątek + 3 dni rob. = wtorek, po Wielkanocy wtorek, 10 dni w 2 tyg. {r}')
    r = E("""const a = KP.newTask('A', KP.d2n('2027-03-01'), 5), b = KP.newTask('B', KP.d2n('2027-03-01'), 2), c = KP.newTask('C', KP.d2n('2027-03-01'), 1); b.deps = [a.id]; c.deps = [b.id];
      const x = KP.newTask('X', KP.d2n('2027-03-01'), 2); KP.P.tasks.push(a, b, c, x); KP.schedule(); const C = KP.calc(); const cr = KP.critical();
      return [KP.n2d(C.get(b.id).s), KP.n2d(C.get(c.id).s), cr.has(a.id) && cr.has(b.id) && cr.has(c.id), cr.has(x.id), KP.wouldCycle(c.id, a.id)];""")
    ok(r == ['2027-03-08', '2027-03-10', True, False, True], f'zależności przesuwają zadania, ścieżka krytyczna, wykrywanie pętli {r}')

    n = len(errs); r = E("const w = () => new Promise(f => setTimeout(f, 90)), out = []; KP.app.newProject(null); await w(); out.push(KP.views.sel === KP.P.tasks[0].id); KP.app.newProject(null); KP.P.tasks = []; KP.render(); await w(); out.push(KP.views.sel); KP.app.newProject(null); KP.app.newProject(KP.template('school')); await w(); out.push(KP.views.sel); return out;")
    ok(r == [True, None, None] and len(errs) == n, f'pusty projekt zaznacza pierwsze zadanie, ale nie w projekcie otwartym zaraz po nim {r}')

    print('2. Przykłady')
    r = E("""const out = []; for (const tp of KP.TEMPLATES) { KP.app.newProject(tp); const g = KP.gantt.svg({}), k = KP.io.kanbanSVG({}); out.push([tp.id, KP.P.tasks.length, /NaN|undefined|Infinity/.test(g + k), KP.P.tasks.filter(t => (t.deps || []).length).length]); } return out;""")
    ok(all(not x[2] and x[1] >= 8 for x in r), 'przykłady bez błędów: ' + ', '.join(f'{x[0]}({x[1]} zad., {x[3]} zależn.)' for x in r))
    for tab in ('gantt', 'kanban', 'cal'):
        E(f"KP.ui.setTab('{tab}');"); wait(50)
        r = E(f"return getComputedStyle(document.querySelector('.v-{tab}')).display !== 'none' && document.querySelector('.v-{tab}').innerHTML.length > 500;"); ok(r, f'widok {tab} się wyświetla')

    print('3. Gantt – mysz')
    E(blank + " KP.ui.setTab('gantt'); KP.P.view.zoom = 'day'; const a = KP.newTask('Alfa', KP.d2n('2027-03-01'), 3), b2 = KP.newTask('Beta', KP.d2n('2027-03-08'), 2); a.id = 'tA'; b2.id = 'tB'; KP.P.tasks.push(a, b2); KP.render(); KP.views.select('tA'); await new Promise(r => setTimeout(r, 60));")
    def box(sel): return pg.locator(sel).first.bounding_box()
    bb = box('[data-bar="tA"] rect'); x0, y0 = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 20, y0, steps=3); pg.mouse.move(x0 + 64, y0, steps=4); pg.mouse.up(); wait(80)
    r = E("return KP.task('tA').start;"); ok(r == '2027-03-03', f'przeciągnięcie paska przesuwa start o 2 dni ({r})')
    bb = box('[data-bar="tA"] [data-h="rs"]'); x0, y0 = bb['x'] + 4, bb['y'] + bb['height'] / 2
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 20, y0, steps=3); pg.mouse.move(x0 + 128, y0, steps=4); pg.mouse.up(); wait(80)
    r = E("return KP.task('tA').dur;"); ok(r == 5, f'prawy brzeg zmienia długość (3 → {r} dni rob.)')
    bb = box('[data-bar="tA"] [data-h="pg"]'); bar = box('[data-bar="tA"] rect'); x0, y0 = bb['x'] + bb['width'] / 2, bb['y'] + 3
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 10, y0, steps=2); pg.mouse.move(bar['x'] + bar['width'] * 0.5, y0, steps=4); pg.mouse.up(); wait(80)
    r = E("return [KP.task('tA').progress, KP.col(KP.task('tA').col).name];"); ok(40 <= r[0] <= 70 and r[1] == 'W toku', f'suwak postępu ustawia % i kolumnę Kanban {r}')
    bb = box('[data-bar="tA"] [data-h="dep"]'); tb = box('.g-row[data-id="tB"]'); gs = box('#gSvg'); x0, y0 = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 30, y0 + 10, steps=3); pg.mouse.move(gs['x'] + 40, tb['y'] + tb['height'] / 2, steps=6); pg.mouse.up(); wait(100)
    r = E("const C = KP.calc(); return [KP.task('tB').deps, KP.n2d(C.get('tB').s), KP.n2d(C.get('tA').e)];"); ok(r[0] == ['tA'] and r[1] > r[2], f'przeciągnięcie kółka tworzy zależność i przesuwa następnika {r}')
    E("KP.views.selDep = 'tA>tB'; KP.render();"); pg.keyboard.press('Delete'); wait(50); r = E("return KP.task('tB').deps.length;"); ok(r == 0, 'zaznaczoną strzałkę usuwa Delete')
    pg.locator('.g-row[data-id="tB"] .gname').dblclick(); wait(80); pg.keyboard.press('Control+a'); pg.keyboard.type('Beta 2'); pg.keyboard.press('Enter'); wait(50)
    r = E("return KP.task('tB').name;"); ok(r == 'Beta 2', f'dwuklik zmienia nazwę w tabeli ({r})')
    E("KP.ui.undo();"); r = E("return KP.task('tB').name;"); ok(r == 'Beta', 'Ctrl+Z cofa zmianę nazwy')

    print('4. Klawiatura i grupy')
    E("KP.views.select('tB'); document.activeElement.blur();"); pg.keyboard.press('Enter'); wait(80)
    r = E("return [KP.P.tasks.length, KP.P.tasks[2].name, document.activeElement && document.activeElement.dataset.f];"); ok(r[0] == 3 and r[2] == 'name', f'Enter dodaje zadanie i ustawia kursor w nazwie {r}')
    pg.keyboard.type('Gamma'); pg.keyboard.press('Enter'); wait(50); r = E("return KP.P.tasks[2].name;"); ok(r == 'Gamma', 'wpisanie nazwy w panelu')
    pg.keyboard.press('Tab'); wait(50); r = E("const g = KP.P.tasks[2]; return [g.parent, KP.isGroup(KP.task('tB'))];"); ok(r == ['tB', True], f'Tab robi podzadanie, poprzednie staje się grupą {r}')
    r = E("const C = KP.calc(); const g = C.get('tB'); return [g.group, KP.n2d(g.s) === KP.n2d(C.get(KP.P.tasks[2].id).s)];"); ok(r == [True, True], 'grupa liczy daty z podzadań')
    pg.keyboard.press('Shift+Tab'); wait(50); r = E("return KP.P.tasks[2].parent || null;"); ok(r is None, 'Shift+Tab wyciąga z grupy')
    s0 = E("return KP.task(KP.views.sel).start;"); pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowRight'); wait(40); s1 = E("return KP.task(KP.views.sel).start;")
    ok(s1 > s0, f'strzałka w prawo przesuwa zadanie ({s0} → {s1})')
    d0 = E("return KP.task(KP.views.sel).dur;"); pg.keyboard.press('+'); wait(30); ok(E("return KP.task(KP.views.sel).dur;") == d0 + 1, '„+” wydłuża zadanie')
    pg.keyboard.press('m'); wait(60); r = E("const t = KP.task(KP.views.sel); return [t.ms, t.dur];"); ok(r == [True, 0], 'M dodaje kamień milowy')
    n = E("return KP.P.tasks.length;"); E("document.activeElement.blur();"); pg.keyboard.press('Delete'); wait(50); ok(E("return KP.P.tasks.length;") == n - 1, 'Delete usuwa zadanie')
    pg.keyboard.press('Control+z'); wait(50); ok(E("return KP.P.tasks.length;") == n, 'Ctrl+Z przywraca')

    print('5. Panel zadania')
    E("KP.views.select('tA');"); wait(40)
    pg.fill('#insp [data-f="dur"]', '4'); pg.press('#insp [data-f="dur"]', 'Tab'); wait(40); ok(E("return KP.task('tA').dur;") == 4, 'zmiana liczby dni roboczych')
    pg.fill('#insp [data-f="start"]', '2027-03-26'); pg.dispatch_event('#insp [data-f="start"]', 'change'); wait(40); r = E("const C = KP.calc(); return [KP.n2d(C.get('tA').e)];"); ok(r == ['2027-04-01'], f'koniec pomija weekend i Poniedziałek Wielkanocny {r}')
    E("KP.P.people.push({ id: 'pX', name: 'Ola', color: '#db2777' }); KP.render();"); pg.click('#insp [data-who="pX"]'); wait(30); ok(E("return KP.task('tA').who;") == ['pX'], 'przypisanie osoby')
    pg.fill('#insp [data-f="cknew"]', 'punkt 1'); pg.press('#insp [data-f="cknew"]', 'Enter'); wait(40); pg.fill('#insp [data-f="cknew"]', 'punkt 2'); pg.press('#insp [data-f="cknew"]', 'Enter'); wait(40)
    pg.check('#insp [data-f="cksync"]'); wait(30); pg.check('#insp [data-ck="0"]'); wait(40); r = E("const t = KP.task('tA'); return [t.check.length, t.progress];"); ok(r == [2, 50], f'lista kontrolna steruje postępem {r}')
    pg.select_option('#insp [data-f="col"]', 'c4'); wait(40); ok(E("return KP.task('tA').progress;") == 100, 'kolumna „Gotowe” ustawia 100%')
    E("KP.views.select(null);"); wait(30); r = E("return !!document.querySelector('#insp .ring-row') && !!document.querySelector('#insp [data-wd]');"); ok(r, 'panel projektu: postęp, zespół, kalendarz pracy')
    pg.click('#insp [data-wd="5"]'); wait(30); ok(5 in E("return KP.P.workdays;"), 'sobota jako dzień roboczy'); pg.click('#insp [data-wd="5"]')

    print('6. Kanban')
    E("KP.app.newProject(KP.template('web')); KP.ui.setTab('kanban'); await new Promise(r => setTimeout(r, 80));")
    card = E("const c = KP.P.tasks.find(x => !KP.isGroup(x) && x.col === KP.P.columns[0].id); return c.id;")
    src = box(f'.kb-card[data-id="{card}"]'); dst = box(f'.kb-col[data-col="{E("return KP.doneCol().id;")}"] .kb-list')
    pg.mouse.move(src['x'] + 30, src['y'] + 15); pg.mouse.down(); pg.mouse.move(src['x'] + 50, src['y'] + 30, steps=3); pg.mouse.move(dst['x'] + 60, dst['y'] + dst['height'] - 5, steps=10); pg.mouse.up(); wait(100)
    r = E(f"const t = KP.task('{card}'); return [t.col === KP.doneCol().id, t.progress];"); ok(r == [True, 100], f'przeciągnięcie karty do „Gotowe” = 100% {r}')
    pg.click('[data-addto="c1"]'); wait(80); r = E("const t = KP.task(KP.views.sel); return [t.col, !!document.querySelector(`.kb-card[data-id=\"${t.id}\"]`)];"); ok(r == ['c1', True], f'„Dodaj kartę” w kolumnie {r}')
    pg.click('[data-colmenu="c2"]'); wait(40); ok(pg.locator('.menu .m-it').count() >= 6, 'menu kolumny'); pg.keyboard.press('Escape'); E("KP.ui.closeMenus();")
    E("KP.P.columns[1].wip = 1; KP.render();"); ok(E("return document.querySelector('.kb-col[data-col=\"c2\"]').classList.contains('over') || KP.P.tasks.filter(x => x.col === 'c2').length <= 1;"), 'przekroczenie limitu WIP jest oznaczone')
    E("KP.views.filter.q = 'zzzz'; KP.render();"); ok(E("return document.querySelectorAll('.kb-card').length;") == 0, 'wyszukiwanie filtruje karty'); E("KP.views.filter.q = ''; KP.render();")

    print('7. Kalendarz')
    E("KP.ui.setTab('cal');"); m0 = E("return KP.P.view.cal.slice();"); pg.click('[data-cal="1"]'); wait(30); m1 = E("return KP.P.view.cal.slice();")
    ok((m1[0] * 12 + m1[1]) - (m0[0] * 12 + m0[1]) == 1, f'następny miesiąc {m0} → {m1}')
    pg.click('[data-cal="0"]'); wait(30); ok(E("return document.querySelectorAll('.cal-d').length;") == 42 and E("return !!document.querySelector('.cal-d.today');"), 'siatka 6 tygodni z dzisiejszym dniem')

    print('8. Druk oszczędzający tusz')
    r = E("""const out = {}; for (const tp of KP.TEMPLATES) { KP.app.newProject(tp); for (const v of ['gantt', 'kanban']) { const svg = KP.io.svgOf(v, { mono: true, title: 'x' }); const cols = new Set([...svg.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{3,6})"/g)].map(x => x[1].toLowerCase())); const bad = [...cols].filter(c => { const n = c.length === 4 ? c.slice(1).split('').map(h => parseInt(h + h, 16)) : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.max(...n) - Math.min(...n) > 12; }); if (bad.length) out[tp.id + ':' + v] = bad.join(','); } } return out;""")
    ok(not r, f'tylko czerń, biel i szarości: {r}')
    E("KP.ui.printDlg(); document.querySelector('[data-o=\"mono\"][data-v=\"true\"]').click();"); r = E("const s = document.querySelector('.modal .exp-prev').innerHTML; return !/#ea580c|#2563eb|#db2777/i.test(s) && /#000/.test(s);"); ok(r, 'podgląd druku pokazuje wersję czarno-białą'); E("KP.ui.closeModal(); KP.prefs.printOpts = null;")

    print('9. Eksporty')
    E("KP.app.newProject(KP.template('school')); await new Promise(r => setTimeout(r, 100));")
    ids = E("return KP.io.formats().map(f => f.id);"); files = {}; got = []
    def on_dl(d): got.append(d)
    for i, fid in enumerate(ids):
        if i and i % 6 == 0: home(); E("KP.app.newProject(KP.template('school'));")
        n = 2 if fid in ('png', 'jpg', 'svg') else 1; got.clear(); pg.on('download', on_dl)
        E(f"const f = KP.io.formats().find(x => x.id === '{fid}'); await f.run({{ view: 'both', scale: 1, quality: .9, paper: 'a4', orient: 'landscape', title: true, mono: false }});")
        for _ in range(100):
            if len(got) >= n: break
            wait(100)
        pg.remove_listener('download', on_dl)
        for k, d in enumerate(got[:n]): path = os.path.join(OUT, d.suggested_filename); d.save_as(path); files[fid if k == 0 else fid + '2'] = path
        if len(got) < n: ok(False, f'{fid}: brak pobrania')
    for fid, path in files.items(): ok(os.path.getsize(path) > 200, f'{fid}: {os.path.basename(path)} ({os.path.getsize(path)} B)')
    from pypdf import PdfReader
    ok(len(PdfReader(files['pdf']).pages) == 2, 'PDF: 2 strony (Gantt i Kanban)')
    import docx
    dd = docx.Document(files['docx']); txt = '\n'.join(p.text for p in dd.paragraphs); ok('Ekologiczna' in txt and len(dd.tables) >= 1 and len(dd.inline_shapes) >= 2, f'DOCX: raport, tabela ({len(dd.tables)}), wykresy ({len(dd.inline_shapes)})')
    import pptx
    pr = pptx.Presentation(files['pptx']); ok(len(pr.slides) >= 3, f'PPTX: {len(pr.slides)} slajdy')
    import openpyxl
    wb = openpyxl.load_workbook(files['xlsx']); ok(len(wb.sheetnames) == 2 and wb[wb.sheetnames[0]].max_row >= 14, f'XLSX: arkusze {wb.sheetnames}, {wb[wb.sheetnames[0]].max_row} wierszy')
    fills = sum(1 for row in wb[wb.sheetnames[1]].iter_rows() for c in row if c.fill and c.fill.fgColor and c.fill.fgColor.rgb not in (None, '00000000', 'FFFFFFFF')); ok(fills > 40, f'XLSX: Gantt z kolorowych komórek ({fills})')
    for k in ('msp', 'gan'): minidom.parse(files[k]); ok(True, f'{k}: poprawny XML')
    ics = open(files['ics'], encoding='utf-8').read(); ok(ics.count('BEGIN:VEVENT') == 10 and 'DTSTART;VALUE=DATE:' in ics, f'ICS: {ics.count("BEGIN:VEVENT")} wydarzeń')
    md = open(files['md'], encoding='utf-8').read(); ok('Ekologiczna' in md and '|' in md, 'Markdown: tabela zadań')
    csv = open(files['csv'], encoding='utf-8-sig').read(); ok(csv.count('\n') >= 13 and ';' in csv, 'CSV: wiersze zadań')
    H = open(files['html'], encoding='utf-8').read(); ok('<svg' in H and 'CappySoft' in H, 'raport HTML z wykresem')

    print('10. Importy i ponowne otwarcie')
    home()
    def openf(key, name):
        with open(files[key], 'rb') as fh: data = list(fh.read())
        return E(f"KP.app.newProject(null); const f = new File([new Uint8Array({json.dumps(data)})], '{name}'); await KP.io.openFile(f); const C = KP.calc(); return [KP.P.tasks.length, KP.P.tasks.filter(t => (t.deps || []).length).length, KP.P.people.length, KP.P.tasks.filter(t => t.parent).length, KP.n2d(Math.min(...KP.P.tasks.map(t => C.get(t.id).s)))];")
    ref = E("KP.app.newProject(KP.template('school')); const C = KP.calc(); return [KP.P.tasks.length, KP.P.tasks.filter(t => (t.deps || []).length).length, KP.P.people.length, KP.P.tasks.filter(t => t.parent).length, KP.n2d(Math.min(...KP.P.tasks.map(t => C.get(t.id).s)))];")
    r = openf('kpl', 'x.CappyPlanner'); ok(r == ref, f'ponowne otwarcie .CappyPlanner {r}')
    r = openf('csv', 'x.csv'); ok(r[0] == ref[0] and r[1] == ref[1] and r[2] == ref[2] and r[3] == ref[3], f'import CSV {r} ~ {ref}')
    r = openf('msp', 'x.xml'); ok(r[0] == ref[0] and r[1] == ref[1] and r[3] == ref[3] and r[4] == ref[4], f'import MS Project {r}')
    r = openf('gan', 'x.gan'); ok(r[0] == ref[0] and r[1] == ref[1] and r[3] == ref[3], f'import GanttProject {r}')
    trello = {'name': 'Tablica', 'lists': [{'id': 'L1', 'name': 'Do zrobienia', 'closed': False}, {'id': 'L2', 'name': 'Zrobione', 'closed': False}], 'members': [{'id': 'M1', 'fullName': 'Ola Nowak'}],
              'cards': [{'id': 'C1', 'name': 'Karta 1', 'idList': 'L1', 'idMembers': ['M1'], 'due': '2027-05-10T10:00:00.000Z', 'desc': 'opis', 'closed': False, 'labels': [{'name': 'pilne'}]}, {'id': 'C2', 'name': 'Karta 2', 'idList': 'L2', 'idMembers': [], 'closed': False, 'labels': []}], 'checklists': [{'idCard': 'C1', 'checkItems': [{'name': 'a', 'state': 'complete'}, {'name': 'b', 'state': 'incomplete'}]}]}
    r = E(f"const f = new File([{json.dumps(json.dumps(trello))}], 'trello.json'); await KP.io.openFile(f); const a = KP.P.tasks.find(t => t.name === 'Karta 1'), b2 = KP.P.tasks.find(t => t.name === 'Karta 2'); return [KP.P.tasks.length, KP.P.people.length, a.check.length, a.tags, KP.col(b2.col).name];")
    ok(r == [2, 1, 2, ['pilne'], 'Zrobione'], f'import Trello (listy, osoby, checklisty, etykiety) {r}')

    print('11. LibreOffice')
    so = shutil.which('soffice') or shutil.which('libreoffice')
    if so:
        for k in ('docx', 'pptx', 'xlsx'):
            od = os.path.join(OUT, 'lo-' + k); shutil.rmtree(od, ignore_errors=True); os.makedirs(od, exist_ok=True)
            subprocess.run(f'{shlex.quote(so)} --headless --convert-to pdf --outdir {shlex.quote(od)} {shlex.quote(files[k])}', shell=True, capture_output=True, timeout=180)
            ok(any(f.endswith('.pdf') for f in os.listdir(od)), f'LibreOffice otwiera {k}')
    else: print('  – brak LibreOffice, pomijam')

    print('12. Angielski, ciemny interfejs, ekran startowy, skala')
    E("KP.app.setLang('en');"); r = E("return [document.querySelector('[data-menu=file]').textContent, document.querySelector('#addBtn').textContent];"); ok(r == ['File', '＋ Task'], f'interfejs po angielsku {r}')
    E("KP.app.theme();"); ok(E("return document.body.classList.contains('dark');"), 'ciemny interfejs'); E("KP.app.theme(); KP.app.setLang('pl');")
    E("KP.ui.start();"); r = E("return document.querySelectorAll('.st-card').length;"); ok(r == len(E("return KP.TEMPLATES;")) + 1, f'ekran startowy ({r} kart)'); E("KP.ui.closeModal();")
    E("KP.ui.setTab('gantt');"); widths = []
    for z in ('day', 'week', 'month'): E(f"KP.ui.setZoom('{z}');"); wait(30); widths.append(E("return +document.querySelector('#gSvg').getAttribute('width');"))
    ok(widths[0] > widths[1] > widths[2], f'skala dni / tygodnie / miesiące {widths}')
    E("KP.ui.exportDlg();"); ok(E("return document.querySelectorAll('.exp-it').length;") == len(ids), 'okno eksportu'); E("KP.ui.closeModal();")

    print('13. Kim jestem (tylko na tym urządzeniu)')
    home(); E("KP.app.newProject(KP.template('school'));")
    pg.click('#meBtn'); wait(60); pg.click('.modal [data-pick="p2"]'); pg.click('.modal [data-ok]'); wait(60)
    r = E("return [KP.me().name, KP.myPerson() && KP.myPerson().id, JSON.parse(localStorage.getItem('kapiplanner.prefs')).me.name];"); ok(r == ['Kuba', 'p2', 'Kuba'], f'wybór siebie z zespołu, zapis tylko w przeglądarce {r}')
    pg.click('#mineBtn'); wait(50); r = E("return [KP.views.filter.who, document.querySelectorAll('.g-row:not(.dim):not(.grp)').length, KP.P.tasks.filter(t => (t.who || []).includes('p2')).length];"); ok(r[0] == 'p2' and r[1] == r[2], f'„⭐ Moje” pokazuje moje zadania {r}'); pg.click('#mineBtn')
    E("KP.views.select(null);"); ok(E("return !!document.querySelector('#insp .mine');"), 'panel projektu: „Moje zadania”')
    tid = E("const t = KP.P.tasks.find(x => !KP.isGroup(x)); KP.views.select(t.id); return t.id;"); wait(40)
    pg.fill('#insp [data-f="cmnew"]', 'Zrobię to jutro'); pg.press('#insp [data-f="cmnew"]', 'Enter'); wait(60)
    r = E(f"return [KP.P.comments.length, KP.P.comments[0].who, KP.P.comments[0].task === '{tid}', document.querySelectorAll('#insp .cm').length];"); ok(r == [1, 'Kuba', True, 1], f'komentarz z podpisem autora {r}')
    pg.fill('#insp [data-f="name"]', 'Wybór tematu (nowy)'); wait(80); r = E(f"return KP.task('{tid}').ed;"); ok(r and r['n'] == 'Kuba', f'podpis „ostatnio zmienił(a)” {r and r["n"]}')
    r = E("return JSON.parse(KP.app.serialize()).comments.length;"); ok(r == 1, 'komentarze zapisują się w pliku projektu')

    print('14. Wspólna praca na żywo')
    ctx2 = b.new_context(viewport={'width': 1300, 'height': 850}); pg2 = ctx2.new_page()
    pg2.on('pageerror', lambda e: errs.append('B: ' + str(e))); pg2.on('console', lambda m: errs.append('B: ' + m.text) if m.type == 'error' else None)
    E2 = lambda js: pg2.evaluate('async () => { ' + js + ' }')
    setup = f"KP.collab.brokers = ['ws://127.0.0.1:{BROKER}/mqtt']; KP.collab.bc = false;"
    def until(fn, ms=12000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if fn(): return True
            except Exception: pass
            pg.wait_for_timeout(150)
        return False
    def room(relay):
        E(setup + f" KP.collab.forceRelay = {str(relay).lower()}; KP.app.newProject(KP.template('school')); await KP.collab.create(); KP.render();")
        link = E("return KP.collab.link();")
        pg2.goto(URL); pg2.wait_for_timeout(300); E2(setup + f" KP.collab.forceRelay = {str(relay).lower()}; KP.setMe('Ola', '#db2777'); KP.app.newProject(KP.template('trip'));")
        E2(f"location.hash = {json.dumps(link[link.index('#'):])};")
        return link
    link = room(False)
    ok('#kp=' in link and len(link.split('#kp=')[1]) > 30, 'link do pokoju z kluczem po „#”')
    ok(until(lambda: E2("return KP.P.tasks.length;") == E("return KP.P.tasks.length;") and E2("return KP.P.title;") == E("return KP.P.title;")), f'dołączający dostaje projekt ({E2("return KP.P.title;")})')
    ok(until(lambda: E("return KP.collab.status().p2p;") == 1 and E2("return KP.collab.status().p2p;") == 1), f'połączenie bezpośrednie WebRTC {E("return KP.collab.status();")}')
    ok(E("return document.querySelectorAll('#peers .pe').length;") == 2, 'uczestnicy widoczni w pasku')
    t1, t2 = E("const L = KP.P.tasks.filter(x => !KP.isGroup(x)); return [L[0].id, L[1].id];")
    E(f"KP.change(() => {{ KP.task('{t1}').name = 'Zmiana od Kuby'; }});"); E2(f"KP.change(() => {{ KP.setProgress(KP.task('{t2}'), 40); }});")
    ok(until(lambda: E2(f"return KP.task('{t1}').name;") == 'Zmiana od Kuby' and E(f"return KP.task('{t2}').progress;") == 40), 'jednoczesne zmiany dwóch osób łączą się u obu')
    r = E2(f"return KP.task('{t1}').ed;"); ok(r and r['n'] == 'Kuba', 'u drugiej osoby widać autora zmiany')
    E2(f"KP.views.select('{t1}');"); ok(until(lambda: E(f"return !!document.querySelector('.g-row.peer-mark[data-id=\"{t1}\"]');")), 'zaznaczenie drugiej osoby widać na wykresie')
    E2(f"KP.change(() => {{ KP.P.comments.push({{ id: 'kx', task: '{t1}', who: 'Ola', c: '#db2777', by: KP.me().id, at: new Date().toISOString(), text: 'ok!' }}); }}, {{ noSchedule: true }});")
    ok(until(lambda: E("return KP.P.comments.some(c => c.id === 'kx');")), 'komentarz dociera do drugiej osoby')
    n = E("return KP.P.tasks.length;"); E2(f"KP.ui.delTask('{t2}');"); ok(until(lambda: E("return KP.P.tasks.length;") == n - 1), 'usunięcie zadania u wszystkich')
    E2("KP.ui.undo();"); ok(until(lambda: E("return KP.P.tasks.length;") == n), 'cofnięcie (Ctrl+Z) też się synchronizuje')
    ok(E("return KP.task('" + t1 + "').name;") == 'Zmiana od Kuby' and E2("return KP.task('" + t1 + "').name;") == 'Zmiana od Kuby', 'cofnięcie u jednej osoby nie kasuje zmian drugiej')
    # zmiana od drugiej osoby przychodzi w trakcie przeciągania; zaraz po upuszczeniu – własna zmiana. Obie muszą dotrzeć do obu osób.
    E("document.body.classList.add('g-dragging');"); E2(f"KP.change(() => {{ KP.task('{t2}').name = 'Ola w trakcie'; }});"); pg.wait_for_timeout(900)
    ok(E(f"return KP.task('{t2}').name;") != 'Ola w trakcie', 'w trakcie przeciągania cudze zmiany czekają')
    E(f"document.body.classList.remove('g-dragging'); KP.change(() => {{ KP.task('{t1}').name = 'Po upuszczeniu'; }});")
    ok(until(lambda: E2(f"return KP.task('{t1}').name;") == 'Po upuszczeniu' and E(f"return KP.task('{t2}').name;") == 'Ola w trakcie'), 'po przeciągnięciu własna zmiana dociera, a czekająca zmiana drugiej osoby też jest')
    E(f"const tk = KP.task('{t1}'); KP.change(() => {{ tk.start = KP.n2d(KP.d2n(tk.start) + 7); }});"); ok(until(lambda: E2(f"return KP.calc().get('{t1}').s;") == E(f"return KP.calc().get('{t1}').s;")), 'przesunięcie zadania przesuwa też zależne u drugiej osoby')
    ok(until(lambda: json.dumps(E("return [KP.P.tasks.map(t => [t.id, t.start, t.dur, t.progress, t.name]), KP.P.people.length];")) == json.dumps(E2("return [KP.P.tasks.map(t => [t.id, t.start, t.dur, t.progress, t.name]), KP.P.people.length];"))), 'oba projekty są identyczne')
    E("KP.collab.leave();"); ok(until(lambda: E2("return KP.collab.peers.size;") == 0), 'wyjście z pokoju widać u drugiej osoby')
    E2("KP.collab.leave();")
    link = room(True)
    ok(until(lambda: E2("return KP.P.tasks.length;") == E("return KP.P.tasks.length;") and E2("return KP.P.title;") == E("return KP.P.title;")), 'tryb przekaźnika (sieć blokuje WebRTC): projekt dociera')
    E(f"KP.change(() => {{ KP.P.tasks[2].name = 'Przez przekaźnik'; }});"); ok(until(lambda: E2("return KP.P.tasks[2].name;") == 'Przez przekaźnik'), 'tryb przekaźnika: zmiany docierają')
    ok(E("return [...KP.collab.peers.values()][0].via;") == 'relay', 'oznaczenie „przez przekaźnik”')
    E2("KP.change(() => { KP.P.title = 'Wspólny tytuł'; }, { noSchedule: true });"); ok(until(lambda: E("return KP.P.title;") == 'Wspólny tytuł'), 'zmiana nazwy projektu')
    E2(f"KP.prefs.brokers = ['ws://127.0.0.1:{BROKER}/mqtt']; KP.savePrefs();"); pg2.reload(); pg2.wait_for_timeout(400)
    r0 = until(lambda: E2("return !!KP.collab.room && KP.collab.peers.size === 1 && KP.P.title === 'Wspólny tytuł';")); ok(r0, 'odświeżenie strony wraca do pokoju')
    pg2.click('#collabBtn'); pg2.wait_for_timeout(100); ok(pg2.locator('.modal .co-p').count() == 2, 'okno współpracy pokazuje uczestników')
    E("KP.collab.leave();"); E2("KP.collab.leave();"); ctx2.close()
    b.close()

errs = [e for e in errs if 'favicon' not in e]
ok(not errs, 'brak błędów w konsoli' + (': ' + '; '.join(errs[:5]) if errs else ''))
print('\nWynik:', 'OK' if not fails else f'BŁĘDY ({len(fails)})')
sys.exit(1 if fails else 0)
