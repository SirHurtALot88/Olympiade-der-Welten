# Ruhm-Regel 2: Bau (05.12.)

Auftrag: Chris, 05.12., „bau das Ruhm-Mockup, Gold-Sperre streichen“. Konzept `docs/design/ruhm-truhen-rework-konzept-02-12.md` (Entscheidungen 02.12.), Mockup `public/mockups/ruhm-truhen-modern-05-12.html`, Erklärung `docs/design/ruhm-truhen-mockup-05-12.md`. Die Wertung ist nicht angefasst (Ruhm ist Besitz in `gameState.ausruestung`).

## Was gebaut ist

| Teil | Wo |
|---|---|
| Stempel `seasonState.ruhmRegel` (Generator `scripts/neue-regel.mjs ruhm-regel --env OLY_RUHM_REGEL`), neues Spiel, Laden, Saisonwechsel, `scripts/pruefe-saisonwechsel-stempel.ts` | `lib/resolve/ruhm-regel.ts` und die drei Stempel-Ketten |
| Ruhm-Quellen: Antritt +3, Duellpunkte, Favorit +1; eine Zerlegung für Buchung und Anzeige | `zerlegeRuhmSeite`, `bucheRuhmFuerSpieltag` in `lib/ausruestung/ausruestung-ruhm.ts` |
| Gutscheine je Liga: Platz 1 Gold, 2 und 3 Eisen, 3 Überflieger Eisen | `platzierungsGutscheine`, `buchePlatzierungsGold` |
| Award-Truhe (eine je Team und Saison), nach `bucheAwards` in der Sponsor-Abrechnung | `bucheAwardTruhen`, `lib/sponsor/sponsor-settlement-service.ts` |
| Sponsortermin: Antwort „Eisentruhe statt 1,5 C“ | `entscheideTermin` (`truhe`), Route `/api/sponsor/event`, Knopf in `SponsorenModern` |
| Preise ohne Gold-Sperre, Aufwerten (8 Teile Holz zu Eisen, 16 Eisen zu Gold), Episches | `lib/ausruestung/ausruestung-truhen.ts` (`ruhm2` in der Regel-Sicht), Aktion `kiste_oeffnen { aufwerten }` |
| KI spart und wägt ab | `kiWahlTruhe` in `lib/ausruestung/ausruestung-ki.ts` |
| Verlauf mit „Saison 2 · Spieltag 3“ | `ruhmVerlaufTextRegel2`, `verlaufAnzeige` |
| Seite | `AusruestungModern.tsx`, `RuhmTruhenAnsicht.tsx`, `AusblickAusruesten.tsx`, `ruhm-truhen.css`; Sicht `lib/ausruestung/ausruestung-ruhm-sicht.ts` |

**Rückweg:** `OLY_RUHM_REGEL=aus` (neue Saisons und ab dem nächsten gewerteten Spieltag alte Quellen; Besitz bleibt), Notbremse `aus-sofort` (sofort). Nur Server, compose und `.env.example` sind eingetragen. Laufender Spielstand: der nächste Spieltag gilt neu, gebuchte bleiben (Lade-Migration des Kerns, ohne Grenze der gebuchten Spieltage, Chris 02.12.).

## Entscheidungen beim Bau

- **Holz-Gutschein.** Das Konzept behält den Gutschein für den Liga-Tagesbesten, nennt ihn aber ehrlich. Gebucht wird weiter Rang 1 der Liga-Tageswertung einer Disziplin, höchstens einer je Team und Spieltag; der Fehler war die Beschriftung („erster Disziplinsieg“). Ein Gutschein je Duellsieg hätte die Summe des Konzepts (Abschnitt 3.3) mehr als verdoppelt. Wer es anders will, ändert eine Zeile in `bucheRuhmFuerSpieltag`.
- **Platzierung je Liga** nach Punktsumme der Saison, Gleichstand nach Team-ID (wie bisher). Überflieger: Plus = Erwartungsrang minus Rang, nur ein echtes Plus.
- **Erwartungsrang** ist `berechneErwartungsraenge` (eingefroren, wenn der Sponsor-Topf eingefroren ist). Steht der Anker nicht, rechnet es die aktuelle Stärke.
- **KI:** Gutscheine zuerst (aufgewertet, wenn die Teile reichen); ab 45 Ruhm Gold; ab 20 Eisen, es sei denn Risikobereitschaft 7 oder mehr und Gold ist vor Saisonende erreichbar (5 Ruhm je Spieltag angesetzt); Holz nur mit weniger als vier Ausrüstungsteilen im Lager, oder wenn 8 Teile zum Aufwerten bereitliegen. Sponsortermin: Geld, wenn die Kasse unter 20 C liegt, sonst die Truhe (außer der benannte Spieler gehört zu den besten vier, dann Absage).
- **Mehrspieler:** Team aus `activeManagerTeamId`, Schreibweg unverändert `authorizeServerRoomWrite` mit `resolveAuthoritativeWriteOwnerId`; Delegation über `ausruestungSpieltDieKi` (`isBereichDelegiert`), die KI fasst eine offene Kiste eines selbst führenden Menschen nicht an. Die Seite zeigt nur das eigene Team; fremde Überflieger stehen nicht auf der Seite (Scouting-Nebel).
- **Lint:** Env nur in `lib/resolve/ruhm-regel.ts`; keine Browser-Dialoge.

## Beispielrechnung mit dem echten Code

`scripts/rechne-ruhm-beispiel.ts <saveId> D-P B-P G-G` auf dem Abbild vom 05.12. (zehn Spieltage: Saison 1 ab Spieltag 12 aus dem Archiv, dazu Saison 2 Spieltag 1; Duellpunkte, Spieltage und Gegner echt). Der eingefrorene Erwartungsrang der Saison 1 steht im Abbild nicht mehr, deshalb rechnet der Favorit mit dem Erwartungsrang von heute (Näherung).

| Team | Ruhm heute | Antritt | Punkte | Favorit | Regel 2 | Mockup-Wert |
|---|---:|---:|---:|---:|---:|---:|
| Death Peaches | 18 | 30 | 18 | 6 | **54** | 48 |
| Black Panthers | 14 | 30 | 14 | 0 | **44** | 49 |
| Golden Gladiators | 25 | 30 | 25 | 0 | **55** | 55 |

Antritt (30) und Punkte (18, 14, 25) stimmen mit dem Mockup überein. Abweichend ist allein der Favoritenanteil, weil der Anker von heute ein anderer ist als der der Saison 1: Death Peaches wird heute auf Rang 14,4 erwartet und schlägt damit rechnerisch sechsmal einen Favoriten, die Black Panthers (heute auf Rang 2,6 erwartet) keinen. Die Rangfolge der Konzeptaussage bleibt: jedes Team kommt auf 44 bis 55 Ruhm, also zwei Eisentruhen oder eine Goldtruhe, und der Abstand stark zu schwach liegt bei 1,25 statt 1,8.

## Messung und Tests

`tests/ausruestung-ruhm-regel2.test.ts` (Antritt, Favorit Duell und Pod, keine Gold-Sperre, Aufwerten, Episches, Gutscheine je Liga, Überflieger, Award, KI, Stempel und Notbremse), dazu die bestehenden Ausrüstungs-, Sponsor- und Stempel-Tests unverändert grün (die alte Regel läuft dort über den Stempel `alt`). Der Wertungs-Fingerabdruck ist nicht berührt (keine Datei der Arena oder Engine geändert).

## Abgleich Mockup gegen App

Bildpaare unter `docs/design/ruhm-regel-2-bau-05-12/` (`mockup-<reiter>-<breite>.png`, `app-<reiter>-<breite>.png`, bei 1920×1080 und 2560×1440), aufgenommen auf einer Kopie des Abbilds als Death Peaches. `demo-*` zeigt dieselbe Seite mit gefüllter Tafel (Layout-Probe, Zeilen vervielfacht) und die offene Truhe.

| Mockup-Merkmal | Stand |
|---|---|
| Kopf mit vier Reitern, keine Kacheln Ruhm, Teile, Gutscheine | drin; Titel „Ruhm & Truhen“ statt „und“, damit er im Reiter nicht abgeschnitten wird (angepasst) |
| Ruhm-Konto mit Quellen und Balken | drin; Zahlen aus `ruhmHerkunft` (seit Regel 2), der Vergleich „nach der heutigen Regel wären es“ entfällt (angepasst: ohne Datenquelle für vergangene Spieltage) |
| Ruhm je Spieltag, sortierbar, Disziplin-Chips, Summe, Zeile „kommt“ | drin; Tage ab Regel 2 aus `ruhmTage`, davor leer mit Hinweis (angepasst: Demo-Spieltage waren erfunden) |
| Truhen mit Chancen, Preis, „noch X Ruhm, sicher in N Spieltagen“, Aufwerten-Häkchen, Gutschein einlösen | drin |
| Teile-Tafel mit zwei Balken | drin |
| Lager-Leiste (16 Plätze) mit Sprung zum Lager | drin; Plätze als Kurzname statt Glyphe (angepasst) |
| Gutscheine mit Kalender (Halbzeit je Liga, Überflieger, Award, Sponsortermin, Tagesbester) | drin; Überflieger zeigt nur den eigenen Stand, keine Liste fremder Teams (angepasst: Scouting-Nebel) |
| Verlauf mit lesbaren Spieltagen | drin (ohne Wert-Spalte, angepasst) |
| „Drei Teams, dieselben 10 Spieltage“ | fehlt: fremde Teams sieht der Browser nicht (`ausruestung-sicht.ts`); die Beispielrechnung steht oben in dieser Doku |
| Truhe öffnen als Blatt mit drei Funden | drin (ohne Rüttel-Animation der alten Seite) |
| Lager und Familien „wie heute“ | drin, unverändert im alten Aufbau der Seite |
| Ausblick „Ausrüsten“ | drin als Skizze, ohne Portraits, mit Namen des echten Kaders; Gegenstände sind Beispiele und so beschriftet |
| Mockup-Leiste „Regel 2 / Heute / +8 Teile“ | fehlt bewusst (gehört nicht zum UI) |

Urteil nach Sicht der Bilder: siehe Bericht; Befund und Korrekturen unten.

## Befund der Sichtprüfung

Alle Bilder selbst angesehen (Reiter Ruhm & Truhen, Lager, Familien, Ausrüsten bei 1920×1080 und 2560×1440, dazu `demo-*` mit gefüllter Tafel und die offene Truhe). Kein Seitenscroll (Seite 1920×1080 und 2560×1440 gleich Fenster), keine Überlappung, nichts abgeschnitten außer bewusst abgekürzten Verlaufszeilen (Tooltip mit Volltext), keine rohen IDs.

Korrekturschleife: (1) Die Linien-Icons im Kalender erschienen gefüllt, weil die App-Regel `svg` die Mockup-Klasse überstimmte; Strich und Füllung stehen jetzt am Element. (2) Der Reiter „Ruhm und Truhen“ wurde im Kopf abgeschnitten, er heißt „Ruhm & Truhen“. (3) Ein Lagerplatz zeigte den abgeschnittenen Anfang des Teilnamens („Verst…“), er zeigt jetzt die Stufe. (4) Die alte Bühne mit Rüttel-Animation, die Truhenwahl-Leiste, die Truhen-Tafel und der Regeltext der alten Seite sowie die zugehörigen CSS-Regeln sind entfernt, damit alter und neuer Stil nicht mischen.

Offen: Der Reiter „Ruhm je Spieltag“ ist für Death Peaches heute leer, weil unter Regel 2 noch kein Spieltag gebucht ist; er füllt sich mit dem nächsten Spieltag. Die Reiter Lager und Familien behalten den alten Aufbau („bleibt wie heute“ im Mockup). Stichprobe mehrerer Disziplinen entfällt: die Seite ist nicht je Disziplin gebaut (die Disziplin-Chips der Tafel zeigen die Namen aus den gebuchten Ergebnissen).
Aufnahmen: `scripts/ruhm-regel-2-aufnahmen.mjs`.
