# Zeitfahren: Streckentypen Flach, Bergig, Kopfstein, Dirt (14.12.)

Auftrag (Chris, 13.12.): Das Höllenschlund-Zeitfahren bekommt Streckentypen. Jeder Typ ist im Boden klar sichtbar und wirkt auf die Läufer. Jede Strecke hat sichtbaren Start und Ziel mit eigenen Bildern.

## Weg: Format-Ziehung statt eigenem Stempel

Die vier Typen sind **neue Formate von `time-trial`** in `FORMAT_VARIANTEN` (`lib/resolve/format-varianten.ts`). Das ist der vorgesehene Weg für „Format wird je Spiel gezogen“: gleicher Stempel `seasonState.formatVarianten`, Ziehung je Spiel zu Saisonbeginn, alle fünf Strecken (Klassik plus vier Typen) gleich wahrscheinlich, neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihre Strecke. Die Marke „Zeitfahren · Kopfstein“ kommt automatisch über `format-varianten-anzeige.ts`.

Das weicht vom Auftragsnamen `zeitfahrenRundfahrt` ab. Der Name bleibt frei für die spätere Drei-Etappen-Rundfahrt (H4a); ein eigener Stempel hätte zwölf Handstellen gekostet, ohne mehr zu leisten.

- **Rückweg:** `OLY_ZEITFAHREN_TYP=alt` (auch `aus`, `klassisch`): neue Saisons ziehen nur noch die Klassik-Strecke.
- **Notbremse:** `OLY_ZEITFAHREN_TYP=aus-sofort`: auch schon gezogene Spiele zeigen die Klassik-Strecke.
- Deploy: compose (Server und Browser), `Dockerfile`, `oly-image.yml`, `.env.example`. Neu bauen nach Änderung.
- Umschlag: `formatByDisciplineId.zeitfahrenTyp` nur in einem der vier Typen. Ein Klassik-Umschlag ist byte-gleich zu vorher, ebenso der Fingerabdruck GESAMT.

## Die vier Typen (Modul `arena-engine/61-11-zeitfahren-streckentyp.js`)

Alle Kosten sind **Abzüge am Tempo**, abgefedert durch ein Attribut (Matrix wird nur gelesen, nichts an `official-discipline-weights.ts`).

| Typ | Zonen / Belag | Wirkung | Boden |
|---|---|---|---|
| Flach | drei weite Bögen, sonst Ebene | Linie in den Bögen (`kurveKosten 0,28`), Tempo und Ausdauer zählen | glatter, dunkler Weg mit Fugen |
| Bergig | drei Anstiege, zwei Abfahrten, mittlere Kurve (Brücke) | Steigung kostet Tempo (`bergKosten 0,36`) und Puste (`bergZehr 1,35`); Endtempo zählt | Steintreppen-Weg |
| Kopfstein | zwei Abschnitte Knochenpflaster (17–40 %, 60–82 %) | Pflaster kostet Tempo (`0,24`), abgefedert durch ROBUST | Totenkopf-Pflaster |
| Dirt | zwei Abschnitte Aschepfad (8–32 %, 62–88 %) | Pfad kostet Tempo (`0,20`, abgefedert durch GESPUER) und zehrt an der Puste (`dirtZehr 1,9`) | loser Sand- und Ascheweg |

Die Brücke der Rechnung (`ZF_KO.bruecke`) liegt in der mittleren Kurven-Zone; der Typ Bergig lässt sie deshalb als Kurve stehen.

## Start und Ziel (alle Strecken der Höllenschlund-Welt)

Neue PixelLab-Bilder: Startbogen mit Banner und Pfeil, zwei Startblöcke, Zielbogen (Zielbogen steht quer zur Straße, gespiegelt wenn nötig). Ersetzen das alte Knochentor mit Kette. Herkunft in `public/sprites/welten/hoellenschlund-iso/quellen.json` unter `streckentypen-14-12`.

## Sichtbar gerechnet

- Boden je Typ (Streifen-Textur auf dem Weg, `zfBelagStreifenFuer`), Start- und Zielbogen.
- Höhenprofil unten: farbiges Belag-Band mit Beschriftung „KOPFSTEIN“ bzw. „DIRT“, Anstiege und Abfahrten wie bisher gefärbt; das Höhenprofil im Fokus-Panel bekommt dasselbe Belag-Band.
- Einsatzliste, Arena-Kopf und Endstand lesen die Strecke über `formatAnzeigeFuer` („Zeitfahren · Kopfstein“), dieselbe Quelle wie Umschlag und Hash.

## Messung (Node-Motor, ohne Chromium)

| | Klassik | Flach | Bergig | Kopfstein | Dirt |
|---|---|---|---|---|---|
| rho je Spiel, Median, 10 Spiele (Schranke 0,75, Ziel 0,80, angestrebt 0,85) | 0,917 | 0,914 | 0,928 | 0,920 | 0,948 |
| Pp-Abweichung, 24 Läufe, Saatstamm 0 / 10 000 000 (Pflicht ≤ 25, Optimum < 15) | 13,3 | 13,2 / 14,5 | 12,1 / 12,9 | siehe PR | siehe PR |
| Dauer, Sim-Ticks, voller Kader (Ziel 3 bis 5 min) | 3:38 | 3:38 | 3:40 | 3:44 | 3:46 |

Chris (12.12.): Beim Zeitfahren darf die Abweichung je Strecke höher sein, weil auf einer Bergetappe andere Leute gewinnen sollen; gemessen wird über alle Strecken. Der Unterschied zur Klassik ist bewusst klein (Rangkorrelation 0,95 bis 0,999 gegen die Klassik, kein anderer Sieger im Schnitt), damit die besten Läufer weiter vorne landen.

## Messhebel und Aufnahme

- `__arena.zeitfahrenTyp("flach"|"bergig"|"kopfstein"|"dirt"|null)`, auch `{typ, ueber:{feld:wert}}` zum Kalibrieren; `__arena.zeitfahrenTypStand()`.
- Skripte: `scripts/miss-zeitfahren-typen.mjs` (Verschiebung gegen Klassik), `--zeitfahren-typ=` an `miss-alle-disziplinen.mjs` und `messe-arena-einfluss.mjs`, `--typ=` an `aufnahme-zeitfahren-iso-app.mjs`.
- Fingerabdruck: neue Schutzsumme `ZEITFAHREN-TYP` (12 Zeilen) außerhalb von GESAMT. GESAMT bleibt unverändert.

## Nicht enthalten

- Die Höllenschlund-Welt gilt nur für die Kulisse `etappe-vulkan`; die anderen Karten nutzen den Typ in der Rechnung, zeigen den Boden aber noch nicht.
- Höhenrelief (14.12., Stand nach Zusammenführung mit #2227): Bergig liest seine Zonen (`BA().gelaende`) wie jeder Typ, das Relief (Modul 61-10) baut daraus Gelände: drei Anstiege werden zu Terrassen mit Felswänden, die Abfahrten zu Hängen, die Brücke liegt über der Schlucht. Es ist keine eigene Bildlogik nötig, nur Darstellung, Fingerabdruck unverändert. Bilder: `/mnt/project-files/zeitfahren-bergig/` (Vergleich ganze Welt Klassik gegen Bergig, Start, Anstieg/Abfahrt, Frostpass).
- Aufnahme eines Typs: Der Messhebel wirkt erst auf das NÄCHSTE gebaute Rennen, `--typ=` muss also VOR `setDisc` gesetzt werden (`scripts/aufnahme-zeitfahren-hoehen-13-12.mjs --typ=bergig`, Kontrolle `typStand.rennen` in der JSON). Setzt man ihn danach, zeigt die Aufnahme still die Klassik-Strecke; so sah Bergig bei der ersten Sichtung flach aus. `--cvgroesse=1920x1080 --viewport=1920x1080 --canvas=1` nimmt die Leinwand in Arena-Vollbildgröße auf.
- Mehrtägige Rundfahrt (H4a) bleibt offen.
