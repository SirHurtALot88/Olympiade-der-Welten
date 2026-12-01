# Offene Punkte (Backlog)

Stand 30.11. Regel (Chris, 30.11.): gefundene Fehler sofort beheben oder hier eintragen. Wer beim Arbeiten etwas findet, das
nicht in den eigenen Auftrag passt, trägt es in die Tabelle ein (Punkt, Bereich, Stand, Quelle) und markiert es als erledigt,
sobald es behoben ist.

| Punkt | Bereich | Stand | Quelle |
|---|---|---|---|
| Hockey kürzer: rho je Spiel fällt unter 0,75, erst die Validität heben (Rezept/Kanäle), nicht die Uhr | Arena, Rangtreue | offen | `docs/design/spieldauer-alle-formate-30-11.md`, `docs/design/lange-disziplinen-kuerzen-30-11.md` |
| Breaking, I-Spy und Mini-DM sind bei k=6 zu kurz (TDM erledigt 01.12.: Serie aus 3 bis 5 Gefechten) | Arena, Spieldauer | offen | `docs/design/dauer-nach-kadergroesse-30-11.md` (Abschnitt 4), `docs/design/spieldauer-alle-formate-30-11.md` |
| Hatz: Zielbogen im echten Spiel prüfen | Arena, Spurt | offen | `docs/design/spieldauer-alle-formate-30-11.md` |
| Basketball und die Bühnen-Durchgänge im echten Spiel ansehen | Arena, Abnahme | offen | `docs/design/basketball-dreier-bau-29-11.md`, `docs/design/buehne-mehr-inhalt-29-11.md` |
| Takeshi-Band und Goal-Line-Kopfzeile ohne Bild geprüft (Sichtprüfung am Bild fehlt) | Arena, HUD | offen | `docs/design/takeshi-langer-kurs-30-11.md`, `docs/design/football-goalline-bau-30-11.md` |
| Climbing-Wand mit horizontaler Stoßkante | Arena, Climbing | offen | `docs/design/climbing-lange-route-30-11.md` |
| PixelLab-Kulissen für die Climbing-Gebiete und den Takeshi-Burghof, sobald Guthaben da ist | Assets | wartet auf Guthaben | `docs/design/climbing-assets-18-11.md`, `docs/design/takeshi-langer-kurs-30-11.md` |
| Takeshi Pp ~22 (Optimum < 15 bräuchte ein neues Rezept; Pflichtschranke 25 hält) | Arena, Pp-Abnahme | offen | `docs/design/takeshi-langer-kurs-30-11.md` |
| E1-/PP-Anker nach der ersten Saison aus echten Spielständen nachziehen (Climbing, Takeshi, Spielzeit, Dauer) | Wertungsskalen | wartet auf Saison 1 | `docs/design/pp-skala-18-11.md` Abschnitt 8, `docs/design/ergebnisskala-18-11.md` |
| Verlängerung: gezeigt = gebucht (Fall Calista, 6,72 gezeigt, 7,19 gebucht): die Moral steckt jetzt in `expectedSalary` selbst | Verträge | erledigt 30.11. | `lib/contracts/contract-renewal-service.ts`, `tests/contract-renewal-service.test.ts` |
| `salary` bei front_loaded/back_loaded war das Jahresgehalt, abgezogen wurde die erste Plan-Rate (Fall Abu-T, 2,17 gegen 2,60) | Verträge, Finanzen | erledigt 30.11. | `gehaltAusJahresplan` in `lib/foundation/player-economy-contract.ts` |
| Veraltete Saison-Beschriftung im `yearlySalarySchedule` („Season 2/3/4" bei Saison 3 bis 5) | Verträge | erledigt 30.11. (neue Pläne richtig, Bestand wird beim Lesen abgeleitet) | `planBeschriftungsBasis`, `jahresplanMitSaisonLabels` in `lib/contracts/vertragslaufzeit.ts` |
| CLAUDE.md, Abschnitt Finanzen: Satz zur Quote auf Verkaufserlöse war überholt | Doku | erledigt 30.11. | `lib/market/transferfenster-gemeinsam.ts` |
| `scripts/e2e-saisonende-am-save-abbild.ts`: ohne Saisonabschluss hing die Kette bei `season_rewards`, Verkaufsprüfung veraltet | Skripte | erledigt 30.11. | `scripts/e2e-saisonende-am-save-abbild.ts` |
| Online-Raum mit Ramona als dritter Person (Raum kennt heute Gastgeber und einen Mitspieler, `resolveFrankyParticipant`, Presets nur Chris/Franky) | Mehrspieler, Raum | offen | `docs/design/neues-spiel-modern-30-11.md` Frage 6 |
| Fog of War ging beim Speichern verloren (`buildScenarioMeta` ohne `scoutingNebelAus`) | Persistenz | erledigt 30.11. | `lib/persistence/scenario-meta.ts`, `tests/neues-spiel-start-modern.test.ts` |
| „Manuell sichern“ machte die Sicherung zum aktiven Spielstand (Server aktiviert jeden Klon) | Spielstände | erledigt 30.11. (Startseite aktiviert den bisherigen wieder) | `app/HomePageClient.tsx` |
| `?newGame=1`-Absicht (`newGameIntentRef`) in der Shell hat keinen Absender mehr | Shell | offen | `lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx` |
| Seitenscroll der Arena-Seite in der App: Gesamthöhe 1947 px bei Viewport 1080 (2221 bei 1440), schon vor dem Kampfstart gemessen (Aufnahmen 01.12., Spielstand-Kopie), Arena füllt nicht das Fenster ohne Scroll | Arena, App-Seite | offen | `scripts/dauer-tdm-app-aufnahmen.mjs` (Feld `scroll` in `docs/design/dauer-tdm-minidm-01-12/app-messung.jsonl`) |
