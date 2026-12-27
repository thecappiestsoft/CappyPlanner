# Dostępność – CappyPlanner

Cel: WCAG 2.2, poziom AA. Wzorzec: cappy-a11y v1.
Ostatni przegląd: 2026-12-27 (axe-core w Chrome, klawiatura sprawdzona skryptem, szerokość 320 px czyli powiększenie 400%, zwiększone odstępy tekstu, ograniczony ruch, czytanie kodu).
Czytnik ekranu (NVDA) i test ręczny: jeszcze nie wykonane.

Błędy WCAG w axe przed i po poprawkach: 484 → 0. Liczone łącznie na wszystkich sprawdzonych ekranach, po polsku i angielsku, przy 1280 i 320 px. Test automatyczny wykrywa tylko część problemów.

## Spełnione

- [x] Język strony zmienia się razem z przełącznikiem PL/EN (3.1.1)
- [x] Link „Przejdź do treści”, `<main>`, nagłówek główny i tytuł strony z nazwą ekranu (1.3.1, 2.4.1, 2.4.2)
- [x] Po przerysowaniu ekranu fokus klawiatury zostaje na miejscu, a po zmianie ekranu przechodzi na treść (2.4.3)
- [x] Kontrast tekstu co najmniej 4,5 : 1 na sprawdzonych ekranach (1.4.3)
- [x] Szerokość 320 px (powiększenie 400%) i zwiększone odstępy tekstu bez przewijania strony w bok (1.4.10, 1.4.12)
- [x] Plan działa z klawiatury, a Esc i potem Tab wychodzi z niego (2.1.1, 2.1.2)
- [x] Klawisze 1–3, T, M, + i − działają tylko wtedy, gdy fokus jest na planie (2.1.4)
- [x] Zaznaczone zadanie jest ogłaszane: nazwa, daty, postęp, kolumna i osoby (4.1.3)
- [x] Datę, czas, kolumnę i zależności można zmienić bez przeciągania: strzałkami albo w panelu bocznym (2.5.7)
- [x] Menu działa jak w programie: Enter, strzałki, Esc (2.1.1)
- [x] Okna mają nazwę, zatrzymują w sobie fokus i oddają go po zamknięciu (2.4.3, 4.1.2)
- [x] Komunikaty są ogłaszane (4.1.3)
- [x] Animacje wyłącza ustawienie systemu „ogranicz ruch” (2.3.3)

## Do zrobienia

- [ ] Test z NVDA i ręczny test klawiaturą.

## Znane ograniczenia

- Wykres Gantta jest rysunkiem. Te same daty są w tabeli obok i w ogłoszeniach.
- W kalendarzu i na tablicy Kanban czytnik słyszy zaznaczone zadanie, ale nie cały układ naraz.
- Wspólna praca na żywo nie była sprawdzana z czytnikiem ekranu.

## Zgłaszanie problemów

Problemy z dostępnością: zakładka Issues w tym repozytorium albo kontakt przez cappysoft.pl.
