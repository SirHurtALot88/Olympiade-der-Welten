# Spielplan-Seite im neuen Stil: Bau (29.11.)

Vorlage: `public/mockups/spielplan-modern-24-11.html`, Erklärung `docs/design/spieler-teams-modern-24-11.md` (Spielplan, 6a, 7). Freigegeben von Chris, Bau ab 28.11.
Gebaut ist die View `diszis` („Spielplan“) als eigene Komponente mit eigenem CSS. `FoundationDiszisNewLook`, `FoundationDiszisPanel` und `FoundationDiszisHost` sind gelöscht.

## 1. Was gebaut ist

| Teil | Datei |
|---|---|
| Seite, Kopf (eine schmale Zeile `.spl-kopf`: Dachzeile, Reiter Saison / Kalender / Disziplinen, vier Kennzahlen), Filterleiste, URL-Start | `app/foundation/spielplan-modern/SpielplanModern.tsx` |
| Ansicht Saison (Leiste, Spieltag, Blick-Tafel) | `SpielplanSaison.tsx` |
| Ansicht Kalender | `SpielplanKalender.tsx` |
| Ansicht Disziplinen | `SpielplanDisziplinen.tsx` |
| gemeinsame Bausteine | `spielplan-teile.tsx` |
| Stil (eine Einheit `--spu`, Tokens des Broadcast-Fundaments, Schrift nur `--schrift-haus` / `--schrift-zahl`) | `spielplan-modern.css` |
| Rechenstelle | `lib/foundation/spielplan-modell.ts` |
| Verdrahtung | `FoundationShellRouterBody.tsx` (`SpielplanModern`), `use-foundation-shell-router-body-scope.tsx` (`spielplanModernProps`) |
| Tests | `tests/spielplan-modell.test.ts`, `tests/spielplan-struktur.test.ts`; angepasst: `ranks-spielplan-velo-look`, `foundation-sellvalue-mutator-top3-ui-contract`, `foundation-performance-architecture` |
| Aufnahmen | `scripts/screenshot-spielplan-bau.ts` (`--paare` setzt Mockup | App zusammen) |

## 2. Datenquellen (gezeigt = gebucht)

- Slots, Plätze, Durchgang, Mutatoren: `getSeasonDisciplineSchedule`, `buildSpielplanMutatorSummaries` (Treffer und getroffene Spieler im Hover).
- Paarungen, Heim/Auswärts, Ergebnis (E1 0 bis 10 je Seite), Vierergruppen mit Platz, Wert, Punkten: `buildSpieltagsUebersicht` für alle 20 Spieltage. Die Gruppen künftiger Spieltage kommen von derselben Ableitung (gleicher Seed wie die Wertung), sind also echt und vorab sichtbar (Chris Nr. 10).
- Wertungsmodus: `wertungsModusFuer` / `WERTUNGS_MODUS_MARKE` („Team-Score“, „Solo-Duelle“), Erklärung aus `wertungsModusAnzeige`. Sichtbar in der Leiste (T / S / 4er mit Hover), im Banner jeder Disziplin und in der Tabelle der Disziplinen.
- Kaderstärke-Rang je Disziplin: `baueRanksModell` + `teamRangTabelle` (Rang 1 ist der beste, in der eigenen Liga).
- Medaillen-Kurs: `medaillenTabelle` (Leaders-Modell), dieselbe Reihenfolge wie die Buchung am Saisonende; bei ausgeschalteter Regel steht ein Hinweis.
- Tickets: `rechneHeimspiel`; eigenes Team Erwartung bzw. gebuchte Kasse, fremde Teams nur Auslastung; Arena-Regel aus: „Arena-Regel aus“.
- Top-Spieler: gewertet die PP-Buchungen des Spieltags (öffentlich), vorab die Eignung über `sichtWert` (Scouting-Nebel, auch bei fremden Teams nur die Stufe).
- Beziehung zum Gegner: `getTeamRelationship`.

## 3. Entscheidungen 6a

Nr. 9 (fremde Teams komplett öffentlich: Blick-Auswahl zeigt Weg, Ergebnisse, Top-Spieler), Nr. 10 (kompletter Spielplan, auch Gruppen), Nr. 11 (nur „8 : 5“ groß, Rohwert nur im Hover), Nr. 12 (Kalender eigene Ansicht und Leiste), Nr. 13 (Ticket), Nr. 14 (Medaillen-Kurs). Mehrspieler: `ownTeamId` = `activeManagerTeamId`. Alle Tabellen sortierbar (Disziplinen: jede der 15 Spalten, Kalender: Platz / Team / Punkte), Rang 1 ist der beste.

## 4. Abgleich Mockup | App (drin / angepasst / fehlt)

Bildpaare `docs/design/spielplan-seite-bau-29-11/paar-*.jpg` (links Mockup, rechts App), Einzelbilder `app-*-1920.png` / `-2560.png`, MacBook-Probe `app-{saison,kalender,disziplinen}-1710.png`. Gemessen je Bild: kein Seitenscroll, kein innerer Überlauf, kein abgeschnittener Text, 0 JS-Fehler.

**Drin:** Filterleiste Liga 1/2, Blick auf 16 Wappen, 20 Disziplin-Kürzel (blenden Spieltage ab, springen zum nächsten Termin); Leiste mit 20 Spieltagen (zwei Disziplinen in Achsenfarbe, Vierergruppen heller, Gegner mit H/A, S/R/N je Disziplin, Punkte, Ergebnisse, goldene Kante für den nächsten); Spieltag-Kopf mit Status, Liga, Hinweis, Blättern; zwei Banner mit Kulisse, Achse, Plätzen, Durchgang, D1/D2; je Disziplin 8 Duelle (Heim links mit Haus, eigenes orange, Sieger hell) oder 4 Vierergruppen (Platz, Wert, Punkte); vor dem Spiel Kaderstärke-Rang beider Teams; Blick-Tafel (Gegner, Heim/Auswärts, Beziehung, Rang gegen Rang, beste Spieler, Ticket, Heimspiele, Hinspiel, Tabelle, „Was danach kommt“ mit fünf Spieltagen, Einsatzliste setzen / Spieltag ansehen, Gegner ansehen); Kalender 16 × 20 mit Heim-Strich, Punktefarbe, eigener Zeile, Gegnern des Blick-Teams, Disziplin-Filter, Klick auf Spieltag und Team; Disziplinen-Tabelle mit allen Spalten, Kennzahlen, Säulen „Plätze je Disziplin“, Technik; URL-Schalter beim Öffnen.

**Angepasst:**
- Es gibt keinen zweiten Seitenkopf (kein zweiter Titel, kein zweites Wappen): unter der Shell-Kopfzeile steht eine einzige Zeile mit kleiner Dachzeile, den Reitern Saison / Kalender / Disziplinen und den vier Kennzahlen (Als Nächstes, Dein Gegner, Gewertet, Punkte), gleich wie die Spieler-Seite (`.spm-kopf` dort). Die gewonnene Höhe kommt dem Spieltag zugute. Der Klassenpräfix der Spielplan-Seite ist `spl-`, weil die Spieler-Seite `spm-` nutzt und beide CSS-Dateien global gelten.
- Marke „Duell“ im Banner ersetzt durch die Wertungs-Marke „Team-Score“ / „Solo-Duelle“ (Chris 28.11.); Vierergruppen heißen „Vierergruppe“.
- Ergebnis: groß nur E1 (Nr. 11); unter der Zahl stehen die Teampunkte („2 : 0 Punkte“), der Rohwert nur im Hover (mit Quelle).
- „Beispiel-Auslosung“ der Gruppen entfällt: die Gruppen sind echt und vorab da.
- Beste Spieler: gewertet die PP-Besten des Spieltags, vorab die Eignung (fremd in Nebel-Stufen); das Mockup zeigte nur eigene Eignung.
- Tabellenplatz: für gewertete Spieltage „Punkte nach dem Spieltag“, der Platz nur für den letzten gewerteten (die Tabelle kennt keinen Platz je alter Spieltag).
- „Spieltag ansehen“ führt in den Saisonstand (Ergebnisse je Spieltag), nicht in ein Arena-Mockup.
- Achsen-Filter der Disziplinen in einer Filterleiste wie im Mockup; Mutatoren sind echt (je Durchgang, mit Treffern und Spielern im Hover) statt „keiner“.
- URL: `blick=<Teamcode>` statt `team=` (`team` belegt die App selbst).
- Ticket: 2 Nachkommastellen, weil die Beträge klein sind (Einheit C).

**Fehlt:**
- Knopf „Duell“ (Duell-Reiter des Mockups 18.11. ist in der App nicht gebaut).
- Mockup-Schalter `?nebel=aus`, `?ich=`, `?still=1`: die App hat die echte Nebel-Einstellung und den Manager-Wechsel.
- Aufnahmen mit eingeschalteter Arena-/Medaillen-Regel und mehreren gewerteten Spieltagen aus dem echten Stand: im Live-Abbild (29.11.) ist Saison 2 nach einem gewerteten Spieltag, Arena und Medaillen sind dort „aus“. Siehe 5.

## 5. Aufnahme-Daten (ehrlich)

Echt sind Spieltag 1 (gewertet, E1, Top-Spieler mit PP), alle Paarungen, Plätze, Gruppen, Ränge, Mutatoren. **Erfunden, nur auf einer Wegwerf-Kopie des Live-Abbilds** (nie zurückgeschrieben, Skript gelöscht): Ergebnisse für Spieltag 2 (Solo-Duelle) und 3 (zwei Vierergruppen-Disziplinen), Spieltag-Zeiger auf 4, Arena- und Medaillen-Regel „an“. Damit zeigen die Bilder gewertete Duelle, Gruppen, Ticket und Medaillen-Kurs; die Zahlen darin sind Zufall. Nicht gesehen: gewertete Gruppen und Ticket-Einnahme an einem echten Stand. Nebel-Stufen fremder Teams sind im Bild („Beste 6 (Stufen)“, Auslastung statt Einnahme).

## 6. Prüfungen

`origin/main` eingemergt (#1785, #1786), `tsc` sauber; neue und angepasste Tests grün (101, darunter ein Durchlauf über einen echten Battle-Save: 20 Spieltage, 8 + 8 Paarungen, 320 Heimspiele, Gruppen vorab, Marken); Quelltext-Wächter: lokal nur Chromium-Umgebung und Zeitüberschreitungen unter Last, einzeln nachgefahren grün; Wertungs-Fingerabdruck GESAMT unverändert (`aaad43ff834a`, Stand main; die Seite berührt keine Engine).
