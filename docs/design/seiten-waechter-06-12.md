# Seiten-Wächter: erster Lauf am Live-Abbild (06.12.)

Werkzeug: `scripts/seiten-waechter.mjs` (Start: `docs/regeln/ui-stil.md`, Abschnitt „Seiten-Wächter: wie starten“). Backlog #3.
Lauf: Abbild `live-save` vom 06.12. 19:20, Spielstand `new-game-1795114260527-nzr0z9`, Team Death Peaches (`D-P`), Dev-Server auf der Kopie, 1920×1080.

## Stand des Laufs: nur teilweise aussagekräftig

Der Lauf wurde nach zwei Problemen abgebrochen, bevor alle Ansichten und Fenstergrößen durch waren:

1. **Speicher:** Der Dev-Server wurde im knappen Speicher mehrfach vom OOM-Killer beendet (anon-rss 6 GB), der Headless-Browser stürzte bei Spielplan-, Transfermarkt- und Gebäude-Seite ab (`Target crashed`). Das ist Umgebung, aber auch ein Hinweis, dass diese Seiten viel Speicher ziehen.
2. **Sperre:** Der Lauf hielt die Aufnahme-Sperre zu lange. Danach eingebaut: Zeitlimit je Ansicht (`--max-ansicht`, Standard 420 s), Ergebnisse werden nach jeder Ansicht geschrieben, `--anhaengen` für Durchgänge je Fenstergröße, Stelle „Ansicht nicht erreicht“ (Art `navigation`).
3. **Fehler im Wächter, am Ergebnis erkannt und behoben:** Die Bereitschaftsprüfung ließ die **alte** Seite durchgehen, wenn ein Klick auf die Schiene nicht ankam. Alle Funde zu Inbox, Saisonstand, Spielplan, Taktik, Arena, Battle Arena (Kachel „Duell · 2 / 1 / 0“) sind deshalb Wiederholungen der Home-Seite und **ungültig**. Seither meldet der Wächter „Ansicht nicht erreicht“ statt die falsche Seite zu prüfen. Die Ursache, warum der Klick auf die Schiene bei diesen Ansichten nicht ankommt (Hydration, Dev-Kompilierung oder echter Fehler), ist **offen** und sollte als Erstes mit einem Lauf am Prod-Build (`npm run build && npm start`, mehr Speicher) geklärt werden.

**Noch nicht geprüft (gültig):** Training-Gebäude, Transfermarkt, Scouting, Kredite, Finanzen, Ranks, Historie (+Unterseiten), Leaders, Sponsoren, Lexikon, Generator, Einstellungen, Changelog, Extras, sowie 2560×1440 und 1710×1112.

## Echte Funde (nach Schwere), geprüft gegen die Aufnahmen

Gültig sind Home, Team (alle Reiter), Ausrüstung, Marketing.

| # | Schwere | Ansicht | Fund | Bewertung |
|---|---|---|---|---|
| 1 | hoch | Transfermarkt, Gebäude (und Arena-Seiten) | Browser-Absturz beim Laden (`Target crashed`), mehrfach reproduziert | Speicherlast der Seiten prüfen; im Prod-Build gegenprüfen |
| 2 | hoch | alle Schienen-Ansichten außer Home, Team, Ausrüstung, Marketing | Schienenklick kommt im Wächter nicht an, die Seite bleibt Home (Wächterlauf) | offen, siehe Punkt 3 oben |
| 3 | mittel | Home | Kachel „Duell · 2 / 1 / 0 · Kulisse Oase · 1. Durchgang“ (Disziplin-Kopf, `.hm-dz .hm-kopf small`) wird mit Ellipsis gekappt, 187 von 191 px | echt, kleiner Einzeiler (Schrift oder Breite) |
| 4 | mittel | Marketing | Spaltenkopf „MARKETABILITY ▾“ gekappt, 62 von 101 px | echt, Spalte verbreitern oder Kürzel |
| 5 | mittel | Team › Depth Chart | Spielername „Blood Cook Brutta“ in der Zelle gekappt, 69 von 71 px | echt, knapp |
| 6 | niedrig | Ausrüstung › Ruhm je Spieltag | „+3“ in „Kommt Spieltag 2“ ungefärbt (Plus ohne Farbe) | echt |
| 7 | niedrig | Team › Transfers | „+0,1“ in der Transferzeile (`td.bc-t`) ungefärbt | echt, Plus-Baustein (Backlog #6) |

## Falschmeldungen, ausgesondert und im Skript entschärft

- Sterne-Füllbalken der Spielerbewertung (`.nl-ability-star-fill`) kappen absichtlich, Prüfung ignoriert Füll-/Balken-Elemente und reine Symboltexte.
- Knopf „WEITER TAKTIK SETZEN“ (Schräge per Clip-Path): Der Text ragt nicht hinaus; Prüfung misst jetzt die Textbox statt `scrollWidth`.
- `bc-hero` der Ausrüstung und Marketing (1830 von 1860 px, `overflow: hidden` für Dekoration): kein Text betroffen.
- „null Punkten“ in „+3 je Spieltag, auch bei null Punkten“ (Ausrüstung) wurde als rohe ID gemeldet; Muster `null` entfernt (deutsches Wort).
- Konsolen-/HTTP-Funde des Dev-Servers (Kompilierung, `Target closed` nach Abbruch) sind Werkzeugrauschen und nicht aufgeführt.

## Nächste Schritte

1. Prod-Build lokal oder Spiegel-Server: kompletter Lauf je Fenstergröße (`--vps` je Durchgang, `--anhaengen`), unter `flock -w 600 … timeout 600`.
2. Ursache des nicht ankommenden Schienenklicks klären (Wächter oder App).
3. Die Funde 3 bis 7 sind Einzeiler; Punkt 1 braucht eine Messung.
4. Danach in CI (Backlog #3).
