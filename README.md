# Klient Hub

PWA (web appa instalowalna na telefonie) do zarządzania rozmowami z klientami:

- **Rozmowy** — lista klientów ze statusem (Nowy / Odpowiedziany / Negocjacje / Wygrany / Odrzucony), wątek wiadomości, notatki, wyszukiwarka.
- **Drafty — approve** — generujesz draft odpowiedzi (szablon lub AI przez własny klucz API), a na telefonie zatwierdzasz go jednym tapem: treść kopiuje się do schowka, gotowa do wklejenia w rozmowie (np. na Behance). Drafty można też edytować lub odrzucić; wysłane trafiają do historii.
- **Ustawienia** — klucz API (dowolny compatible z OpenAI, bez niego działają wbudowane szablony PL/EN), powiadomienia, eksport/import JSON, czyszczenie danych.

Dane trzymane są wyłącznie lokalnie w przeglądarce telefonu (localStorage). Aplikacja działa offline po pierwszej wizycie (service worker).

## Hosting

Folder to statyczna strona — można ją wrzucić na GitHub Pages, Netlify Drop lub dowolny serwer. Na telefonie: otwórz link → „Dodaj do ekranu home”.

## Development

Bez builda, bez zależności. Podgląd lokalnie:

```
python3 -m http.server 8080
# http://localhost:8080
```

Ikony generowane skryptem `tools/gen_icons.py` (czysty Python).