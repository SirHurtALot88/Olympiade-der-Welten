# Ausrüstung Phase 2, Schritt 2 „Seiten“: Abgleich Mockup gegen App (06.12.)

Mockup: `public/mockups/ausruestung-phase2-modern-06-12.html` (Bilder: `docs/design/ausruestung-phase2-mockup-06-12/`). App: Aufnahmen in diesem Ordner bei 1920×1080 und 2560×1440, auf einer Kopie des Live-Abbilds (`live-save`, Save `new-game-1795114260527-nzr0z9`, aktives Team Death Peaches `D-P`), dem Team wurden neun Teile ins Lager der Kopie gelegt, `OLY_AUSRUESTUNG=attribute`. Werkzeug: `scripts/ausruestung-seiten-aufnahmen.mjs`.

| Bild | Inhalt |
|---|---|
| `app-ausruesten-*` | Reiter „Ausrüsten“, Spieler gewählt, Lager voll |
| `app-ausruesten-vorschau-*` | Teil im Lager angeklickt: Vorschau-Leiste, Vorher/Nachher |
| `app-ausruesten-nach-auto-*` | nach „Automatisch ausrüsten“ (Hinweis „8 Teile ausgerüstet“, Kader mit Symbolen) |
| `app-einsatz-*` | Einsatzliste mit den Spalten „Ausr.“ und „bringt“ |
| `app-einsatz-rechnung-*` | Kontext-Reiter „Ausrüstung“ mit Rechnung je Affix |

## Reiter „Ausrüsten“ (Mockup Ansicht `ausruesten`)

| Mockup | Stand | Anmerkung |
|---|---|---|
| Kader links: Plätze (eckig, rund), Wirkung je Disziplin, sortierbar, „blass = nicht aufgestellt“ | drin | Kopf-Knöpfe sortieren (Spieler, Plätze, beide Disziplinen); Aufgestellte stehen bei Gleichstand oben |
| Spieler Mitte: zwei Plätze, Bild, gesperrter Verbrauchsplatz | drin | Platz 3 sichtbar und gesperrt |
| Vorschau-Leiste Anlegen/Tauschen/Umhängen/Ablegen/Zerlegen mit Sperrgrund | drin | Grund als deutscher Satz (`AUSRUESTEN_GRUND_SATZ`), Knopf aus bei Grund |
| Attribute: zwölf, mit Aufschlag und Gewicht der gewählten Disziplin | drin | Zeile in „Eignung je Disziplin“ anklicken wechselt die Disziplin |
| Eignung je Disziplin: zwei des Spieltags, dazu die fünf mit dem meisten Nutzen, vorher/nachher | drin | „Deckel“ erscheint, wenn er greift |
| Lager rechts: nach Nutzen sortiert, Lager / Alle Teile, Auto, Rückgängig, Teile-Zähler | drin | Rückgängig über die Belegung vor der Aktion (Zerlegtes kommt nicht zurück) |
| Kopf-Kacheln (Summe je Disziplin, Lager, Teile) | angepasst | etwas schmaler, damit „Ruhm & Truhen“ im Reiter lesbar bleibt |
| Reiter im Kopf: Ausrüsten / Einsatzliste / Wirkung, Regeln | angepasst | Entscheidung 8: es bleiben **Ruhm & Truhen, Ausrüsten, Familien**; Einsatzliste ist die echte Seite „Taktik“, die Erklärseite „Wirkung, Regeln“ ist ein Mockup-Text und nicht als Seite gebaut |
| Mockup-Leiste, Beispielbesitz | fehlt bewusst | gehört nicht zum UI |
| Tooltips (`data-tip`) | angepasst | als `title` |

Zusätzlich gegenüber dem Mockup: Hinweiszeilen für „Einsatzliste abgegeben“ (Sperre), „Wirkung noch nicht aktiv“, „KI rüstet aus“ (Delegation Voll KI), Meldungszeile nach jeder Aktion, Auswahl „Team ansehen“ (fremde Teams: nur Getragenes, Lager verdeckt, keine Knöpfe).

## Einsatzliste (Mockup Ansicht `einsatz`)

| Mockup | Stand | Anmerkung |
|---|---|---|
| Spalte „Ausrüstung“ (kleine Symbole) | drin | Kopf „Ausr.“ (Platz in der Kaderliste), Tooltip nennt das Teil |
| Spalte „bringt“ (Aufschlag in dieser Disziplin) | drin | liest `ausruestungWirkung`, dieselbe Zahl wie die Buchung |
| Rechnung je Affix („+5 Power × 28 % = +1,40“), blasse Affixe mit Grund, Summe | drin | Kontext-Reiter „Ausrüstung“ rechts |
| Was aus dem Lager noch helfen würde (bis vier Teile) | drin | |
| Team-Summe getrennt, Kaderstärke und Ränge bleiben ohne Ausrüstung | angepasst | Satz im Reiter statt eigener Summenzeile in der Tabelle (die echte Liste hat keine Summenzeile) |
| „Dieselbe Zahl an drei Stellen“ (Erklärkasten) | fehlt bewusst | Erklärtext des Mockups; die Gleichheit prüft `tests/ausruestung-seiten.test.tsx` |
| Bankzeilen mit Trenner | fehlt | die echte Liste zeigt alle Spieler in einer Liste, „Frei“ und „Im Einsatz“ filtern |

Platzbedarf: Die Kaderliste der Einsatzliste hatte keinen Platz für zwei Spalten mehr; die linke Spalte wächst jetzt mit dem Fenster (`clamp(430px, 28vw, 640px)` statt `22.5vw`), die Namen bleiben lesbar. Die Reiterleiste des Kontexts hat sechs Reiter und bricht bei Bedarf in zwei Zeilen um.

## Arena

Die Aufschlüsselung zeigt „Ausrüstung“ als eigenen Schritt (Kern, `arena-wert-rechnung.ts`, Test `ausruestung-phase2-wirkung.test.ts`); die Einsatzliste speist denselben Schritt (`rechneArenaWert(…, ausruestung)`). Nachgeholt am 07.12. (Prod-Build, Kopie des Live-Abbilds, neun Teile im Lager, Automatisch ausgerüstet): `app-arena-aufschluesselung-1920x1080.jpg` und `-2560x1440.jpg` zeigen die Aufschlüsselung von Blood Cook Brutta mit der Zeile „Ausrüstung +0,1“ zwischen „Mutator“ und „Arena-Wert“ (Summe 50,3, passt zur Einsatzliste). `app-einsatz-rechnung-2560x1440-07-12.jpg` (und 1920): Rechnung je Affix, der Grund „nur in SOC-Disziplinen“ des blassen Affixes steht vollständig, nichts abgeschnitten. Drin.
