# 🦫 CappyPlanner

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [CappyPlanner na CappySoft.pl](https://cappysoft.pl/2026/12/18/cappyplanner/)

**Harmonogram Gantta połączony z tablicą Kanban, działający w przeglądarce.** Projekt planujesz na osi czasu: kto, co i do kiedy robi, oraz co musi poczekać na co. Postęp śledzisz na tablicy z kolumnami „Do zrobienia → W toku → Gotowe”. To samo zadanie widać w obu miejscach, więc przeniesienie karty do „Gotowe” od razu zmienia wykres.

Program jest pomyślany dla uczniów i nauczycieli: projekty grupowe, wycieczki, plany nauki, koła zainteresowań. Działa bez instalacji i bez internetu, a pliki zostają na Twoim komputerze.

👉 **Uruchom:** otwórz `index.html` albo jednoplikową wersję `dist/CappyPlanner.html`.

---

## Co potrafi

### 📊 Harmonogram (Gantt)
- Tabela zadań (start, koniec, dni robocze, postęp, osoby) obok osi czasu w skali **dni, tygodni albo miesięcy**.
- Paski przeciąga się myszą:
  - **środek** przesuwa zadanie,
  - **prawy brzeg** zmienia długość,
  - **trójkącik** u dołu ustawia postęp,
  - **kółko** na końcu przeciągnięte na inne zadanie tworzy **zależność** („B zaczyna się po A”). Następne zadania przesuwają się wtedy same.
- **Grupy zadań** (Tab robi z zadania podzadanie). Daty i postęp grupy liczą się z podzadań, a przeciągnięcie grupy przesuwa całość.
- **Kamienie milowe** ◆, linia „dziś” i zadania po terminie oznaczone na czerwono.
- **Ścieżka krytyczna** ❗: zadania bez zapasu, których opóźnienie przesunie koniec projektu.
- **Dni robocze**: weekendy i **święta w Polsce** (także ruchome: Wielkanoc, Boże Ciało, Zielone Świątki) są pomijane. Dni pracy i własne dni wolne ustawisz w panelu projektu.

### 🗂 Kanban
- Karty z terminem, osobami, tagami, postępem, listą kontrolną i liczbą zależności.
- Przeciąganie kart między kolumnami i w obrębie kolumny. Kolumna „Gotowe” ustawia 100%, a pierwsza kolumna 0%.
- Własne kolumny: nazwa, kolor, kolejność i **limit kart (WIP)** z ostrzeżeniem.

### 📅 Kalendarz
- Widok miesiąca z zadaniami rozciągniętymi na dni robocze oraz nazwami świąt.

### Panel zadania i projektu
- Zadanie: nazwa, daty, długość, postęp (suwak i szybkie przyciski), kolumna, osoby, priorytet, kolor, tagi, poprzedniki, **lista kontrolna** (może sama liczyć postęp) i notatki.
- Projekt: wykres postępu, najbliższe terminy, zespół (z liczbą zadań każdej osoby), kalendarz pracy.
- Wyszukiwanie i filtr „czyje zadania”, cofanie i ponawianie, autozapis, PL / EN, tryb ciemny.

### 🙂 Kim jestem (bez kont)
- Imię i kolor wybierasz z zespołu albo wpisujesz. Zapisują się **tylko w tej przeglądarce**: nie ma kont, haseł ani serwera.
- **⭐ Moje** filtruje Twoje zadania, a panel projektu pokazuje „📌 Moje zadania” na najbliższy tydzień.
- **💬 Komentarze** do zadań z podpisem autora i informacja „ostatnio zmienił(a)”. Zapisują się w pliku projektu, więc działają też przy przesyłaniu sobie pliku `.CappyPlanner`.

### 👥 Wspólna praca na żywo (bez przechowywania danych)
- **👥 Razem → Utwórz pokój** tworzy link. Kto go otworzy, widzi projekt i każdą zmianę na bieżąco: na wykresie, w Kanbanie i w kalendarzu. Widać też, kto jest w pokoju i które zadanie ma zaznaczone.
- **Kod i QR**: w tym samym oknie jest kod QR z linkiem, a „Pokaż krótki kod” daje kod w rodzaju `K7MX-4QTR` do wpisania w 👥 Razem. Krótki kod działa, dopóki otwarta jest karta, która go pokazuje; link działa jak dawniej. Kto zna kod, może edytować projekt, więc po zebraniu grupy można go wyłączyć. Kod podaje link przez zaszyfrowany pokój [CappyRoom](https://github.com/thecappiestsoft/CappyRoom) (`js/kapi-room.js`, kopia modułu, nie zmieniać tutaj).
- **Nic nie jest przechowywane na serwerze.** Program działa jako zwykła strona (np. GitHub Pages):
  - Dane idą **bezpośrednio między przeglądarkami** (WebRTC) i są szyfrowane (AES-GCM) kluczem z części linku po `#`, której przeglądarka nigdy nie wysyła do serwera.
  - Do zestawienia połączenia służą publiczne brokery MQTT przez szyfrowany WebSocket (`broker.emqx.io`, `broker.hivemq.com`). Dostają wyłącznie zaszyfrowane wiadomości, bez zatrzymywania (QoS 0, bez `retain`).
  - Gdy sieć (np. szkolna) blokuje połączenie bezpośrednie, te same zaszyfrowane wiadomości idą przez broker. W oknie współpracy widać wtedy „przez przekaźnik”.
  - Zamiast publicznych brokerów można wpisać własne w ustawieniach przeglądarki: `localStorage['kapiplanner.prefs'].brokers`.
- Zmiany łączą się bez konfliktów, bo każde zadanie, osoba, kolumna i komentarz ma własną wersję. Jednoczesna edycja różnych zadań nigdy się nie gubi, a przy tym samym polu wygrywa późniejsza zmiana.
- Ctrl+Z cofa tylko Twoje zmiany. Po odświeżeniu strony wracasz do pokoju.
- Projekt zostaje tylko na urządzeniach uczestników (autozapis). Warto zapisać go też do pliku 💾.
- **Kto ma link, może edytować projekt.** Wysyłaj go tylko swojemu zespołowi.

## Zapis, eksport, import i druk

| Rodzaj | Formaty |
|---|---|
| Projekt | **`.CappyPlanner`** (JSON) z autozapisem w przeglądarce i listą ostatnich projektów |
| Obrazy | PNG, JPG, SVG: harmonogram, tablica Kanban albo oba |
| Dokumenty | PDF, **Word** (raport: postęp, wykres, tabela, listy kontrolne), **PowerPoint** (podsumowanie, harmonogram, Kanban, zadania osób), raport HTML, Markdown |
| Arkusze i dane | **Excel** (arkusz zadań i kolorowy wykres Gantta zbudowany z komórek), CSV, **iCalendar `.ics`** (terminy do Kalendarza Google, Outlooka, telefonu) |
| Inne programy | **MS Project / ProjectLibre** (XML MSPDI), **GanttProject** (`.gan`) |
| Import | `.CappyPlanner`, **Trello** (JSON z tablicy), MS Project / ProjectLibre (XML), GanttProject, CSV |

**🖨️ Druk** (Ctrl+P): harmonogram, Kanban albo oba, na papierze A4, A3 lub Letter, poziomo albo pionowo, opcjonalnie z tabelą zadań. Tryb **🖤 oszczędzania tuszu** rysuje paski tylko obramowaniem, bez kolorowych teł, i jest widoczny w podglądzie przed drukiem.

## Gotowe przykłady
- 🎓 projekt grupowy w szkole (przygotowanie, badania, prezentacja);
- 🚌 organizacja wycieczki;
- 🎮 tworzenie gry w sprintach;
- 📚 plan nauki do egzaminu ósmoklasisty;
- 🌐 strona WWW koła informatycznego (otwiera się w widoku Kanban).

## Skróty

| Klawisz | Działanie |
|---|---|
| Enter | nowe zadanie pod zaznaczonym |
| M | nowy kamień milowy |
| F2 / dwuklik | zmiana nazwy |
| Tab / Shift+Tab | zrób podzadaniem / wyciągnij z grupy |
| ↑ ↓ | poprzednie / następne zadanie |
| Alt+↑ / Alt+↓ | przesuń zadanie w górę / w dół listy |
| ← → (Shift) | przesuń zadanie o dzień roboczy (o 5 dni) |
| + / − | wydłuż / skróć o dzień |
| Del | usuń zadanie lub zaznaczoną zależność |
| Ctrl+D | duplikuj |
| 1 / 2 / 3 | Gantt / Kanban / Kalendarz |
| T | przewiń do dziś |
| Ctrl+F | szukaj |
| Ctrl+Z / Ctrl+Y | cofnij / ponów |
| Ctrl+S / Ctrl+O | zapisz / otwórz |
| Ctrl+E / Ctrl+P | eksport / druk |
| F1 | pomoc |

Adres `index.html?template=trip&view=kanban&lang=en&dark=1` otwiera wybrany przykład, widok, język i motyw.

## Budowa

Czysty JavaScript bez bibliotek i bez kroku budowania.

- `js/kapi-office.js`: wspólny moduł CappyOffice (DOCX, PDF, PPTX, XLSX, ZIP, BMP, druk); nie zmieniać w aplikacji
- `js/util.js`: tekst, pobieranie
- `js/model.js`: daty jako numery dni, dni robocze i święta, zadania, grupy, harmonogram zależności, ścieżka krytyczna, historia
- `js/templates.js`: przykłady (daty liczone od najbliższego poniedziałku)
- `js/gantt.js`: wykres Gantta: oś czasu, paski, strzałki zależności, eksport SVG
- `js/views.js`: widoki Gantt, Kanban i Kalendarz, przeciąganie myszą
- `js/office.js`: podłączenie CappyOffice do aplikacji
- `js/io.js`: eksporty, importy, druk
- `js/collab.js`: „kim jestem”, wersje zmian (LWW), szyfrowanie, minimalny klient MQTT przez WebSocket, WebRTC, uczestnicy
- `js/ui.js`: menu, panel zadania i projektu, okna (także „Kim jestem” i „Wspólna praca”), klawiatura
- `js/app.js`: start, zapis i odczyt, autozapis, logo
- `tools/test.py`: testy w Chromium (Playwright):
  - model: dni robocze, święta, zależności, ścieżka krytyczna,
  - przykłady,
  - mysz: przesuwanie, długość, postęp, zależności,
  - klawiatura i grupy, panel zadania,
  - Kanban (przeciąganie kart, WIP), kalendarz,
  - druk czarno-biały, wszystkie eksporty, importy (CSV, MS Project, GanttProject, Trello), LibreOffice,
  - „kim jestem”, komentarze, wspólna praca dwóch przeglądarek (WebRTC i tryb przekaźnika, jednoczesne zmiany, cofanie, powrót po odświeżeniu) z lokalnym brokerem `tools/mqtt_broker.py`
- `tools/safe-test.js` (`node tools/safe-test.js`, Chrome albo Edge): dane z pliku, importu, pamięci przeglądarki, adresu i od współpracujących osób nie mogą stać się kodem
- `tools/bundle.js`: wersja w jednym pliku `dist/CappyPlanner.html`

```
pip install playwright pypdf python-docx python-pptx openpyxl
python -m playwright install chromium
python tools/test.py
```

## Źródła

- H. L. Gantt, *Work, Wages, and Profits*, The Engineering Magazine Co., 1910: pierwowzór wykresu harmonogramu.
- J. E. Kelley, M. R. Walker, *Critical-Path Planning and Scheduling*, Proceedings of the Eastern Joint Computer Conference, 1959: metoda ścieżki krytycznej.
- D. J. Anderson, *Kanban: Successful Evolutionary Change for Your Technology Business*, Blue Hole Press, 2010: tablica Kanban i limity WIP.
- *Ustawa z dnia 18 stycznia 1951 r. o dniach wolnych od pracy* (Dz.U. 1951 nr 4 poz. 28, z późn. zm.): wykaz świąt w Polsce, w tym Wigilia od 2025 r.
- J.-M. Oudin (1940), opisany w: D. E. Knuth, *The Art of Computer Programming*, t. 1, Addison-Wesley: algorytm daty Wielkanocy.
- RFC 5545, *Internet Calendaring and Scheduling Core Object Specification (iCalendar)*, IETF, 2009.
- ECMA-376, *Office Open XML File Formats*: DOCX, PPTX, XLSX.
- Microsoft, *Project XML Data Interchange Schema (MSPDI)*: format XML MS Project i ProjectLibre.
- GanttProject, dokumentacja formatu `.gan`, ganttproject.biz.
- Trello, eksport tablicy do JSON (Menu → Drukuj, eksportuj i udostępniaj).
- OASIS, *MQTT Version 3.1.1*, 2014; W3C, *WebRTC: Real-Time Communication in Browsers*; W3C, *Web Cryptography API* (AES-GCM).
- L. Lamport, *Time, Clocks, and the Ordering of Events in a Distributed System*, Communications of the ACM 21(7), 1978: zegar logiczny wersji.
- M. Shapiro i in., *Conflict-free Replicated Data Types*, SSS 2011: rejestry „ostatni zapis wygrywa” (LWW).

## Program na Windows, macOS i Linux

Gotowe wersje, które działają bez internetu i przeglądarki, są w [wydaniach](https://github.com/thecappiestsoft/CappyPlanner/releases/latest). Nie mają płatnego podpisu, więc przy pierwszym uruchomieniu system pokaże ostrzeżenie.

Buduje je GitHub Actions z folderu [`desktop/`](desktop): podnieś wersję w `desktop/package.json`, scal zmianę i dodaj tag z tym samym numerem, np. `v1.0.1`. Paczki trafią do szkicu wydania.

## Licencja

Kod: [MIT](LICENSE). © 2026 [CappySoft.pl](https://cappysoft.pl)

Test kodu i QR: `node tools/code-test.js` (Chrome albo Edge).
