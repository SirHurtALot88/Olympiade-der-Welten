# Einsätze zählen für die Entwicklung (20.12.2026)

Auftrag von Chris (20.12., 11:55): Starke Teams holen gern sehr starke Nachwuchsspieler, weil die verhältnismäßig günstig sind und trotzdem krasses Potenzial haben. Spielen die kaum, trainieren sie sogar mehr und werden noch besser. Es soll eine Balance bleiben: Spieler werden nicht nur durch Training besser, sondern auch durch Spiele. Entscheid des Koordinators: Die Entfaltung ist **zu 60 % fest und zu 40 % abhängig von der Einsatzquote**. Keine harten Deckel.

## Befund

Die Entfaltung (`lib/training/entwicklung-alter.ts`, ab neu6/neu7) hängt nur am Alter, am Entwicklungstyp, an der Lücke zum Potenzial und am Trainingsmodus. Ein Talent auf der Bank des Topteams wuchs gleich schnell wie eines, das jede Woche spielt. Spiele gaben nur Leistung (PP gegen den Liga-Median, Gewicht 40 %), die aber nichts an der Entfaltung ändert.

## Was sich ändert (Stempel `entfaltungEinsatz`, Rückweg `OLY_ENTFALTUNG_EINSATZ=alt`)

- **Einsatzquote** = Spieltage mit Einsatz (`y` im Trainingsverlauf des Spielers) geteilt durch die trainierten Spieltage der laufenden Saison, ohne den Tag, der gerade gebucht wird, und ohne halb gebuchte Tage. Am Saisonbeginn zählt das Liga-Mittel (0,57) mit dem Gewicht von vier Spieltagen als Vorwissen, damit die ersten Spieltage nicht zufällig entscheiden (`einsatzQuote`).
- **Faktor auf die Entfaltung des Tages** = (0,6 + 0,4 × Quote) / (0,6 + 0,4 × 0,57). Beim Liga-Mittel genau 1, also **ändert sich der Liga-Schnitt nicht**. Wer nie spielt, wächst mit etwa 0,72, wer fast immer spielt, mit etwa 1,2. Kein Deckel: ein Spieler ohne Einsatz wächst weiter, nur langsamer.
- Gilt nur mit dem Entwicklungs-Stempel neu6/neu7 und vorhandenem Lebenslauf (sonst gibt es die Entfaltung gar nicht). Abbau, weiche Bremse, Training und Leistung bleiben unberührt.
- Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`); nur Battle-Spielstände. Gezeigt = gebucht: Buchung, Vorschau und Prognose lesen denselben Verlauf (`einsatzQuoteFuer` in `lib/training/entwicklung-alter-tag.ts`, Faktor in `entfaltungTag`).

| Quote | 0,1 | 0,3 | 0,57 (Liga-Mittel) | 0,75 | 0,9 |
|---|---:|---:|---:|---:|---:|
| Faktor auf die Entfaltung | 0,76 | 0,87 | 1,00 | 1,10 | 1,16 |

## Eichung (Abbild 20.12., 32 Teams, Spieltag 9)

`scripts/entwicklung/misst-einsatzquote.ts`: Mittel der Quote 0,572. Nach Rang im Kader (nach Gesamtwert): Rang 1 0,78, Rang 2 bis 4 etwa 0,71, Rang 5 bis 9 etwa 0,59, Rang 10 bis 12 etwa 0,47, Rang 13 und tiefer 0,1 bis 0,35. Die Quoten sind flach, weil ein Team jeden Spieltag mehrere Disziplinen bestreitet und viele einen Einsatz bekommen; die Spreizung kommt vom Rang.

## Rechenmodell (Wirtschafts-Benchmark, 40 Saisons, 5 Saaten, Start aus dem echten Abbild)

Im Benchmark (`scripts/wirtschafts-benchmark/modell.ts`) bekommt jeder Spieler im Team die Quote seines Kaderrangs (`EINSATZ_QUOTE_NACH_RANG`, Streuung ±0,12) und den echten Faktor `einsatzFaktor`. `--ohne-einsatz` rechnet den Rückweg. Vergleich mit und ohne (Mittel der 5 Saaten; `vergleich.md` und die Berichte liegen unter `/mnt/project-files/wirtschafts-benchmark/einsatz-20-12/`):

| Kennzahl | Saison 10 | Saison 20 | Saison 30 | Saison 40 | Mittel Saison 11 bis 40 |
|---|---:|---:|---:|---:|---:|
| Top-100-Marktwert mit Einsatz | 70,9 | 76,2 | 73,9 | 78,2 | 75,1 |
| Top-100-Marktwert ohne (neu7) | 69,1 | 75,6 | 72,8 | 77,3 | 74,2 |
| Top-10-Rating mit | 83,2 | 84,6 | 81,7 | 83,4 | 82,7 |
| Top-10-Rating ohne | 81,9 | 83,6 | 81,3 | 82,9 | 82,4 |
| Netto der Teams mit / ohne | 0,0 / 0,0 | 0,1 / 0,1 | 0,1 / 0,1 | 0,2 / 0,2 | 0,1 / 0,1 |

**Die Spitze hält über 40 Saisons** (Top-100-Marktwert 71 bis 78, Top-10-Rating 82 bis 85), der Liga-Schnitt bleibt im Korridor (Team-Netto höchstens +0,2, Thermostat wie vorher am Anschlag um 1,5 bis 1,6). Die Regel verschiebt die Verteilung, nicht die Höhe: Stammspieler wachsen etwas schneller (Spitze minimal höher), Bank-Talente langsamer. Ein Talent mit Quote 0,3 (Bank eines Topteams) wächst mit 0,87, eines mit Quote 0,75 (Stammspieler) mit 1,10: etwa **ein Viertel mehr Entfaltung fürs Spielen**.

**Ehrlich dazu:** Das ist ein Rechenmodell, kein Messlauf am echten Spiel. Die Kaderrang-Quote ist ein Mittelwert vom neunten Spieltag der ersten Saison; wie sich Quoten über viele Saisons verteilen (Rotation, Verletzte, Spezialisten), weiß erst ein Lauf am echten Spiel (braucht Chris' Ja). Zu beobachten: Netto der Liga in den ersten zwei Saisons mit der Regel (Erwartung nahe 0) und ob junge Talente auf der Bank wirklich merklich zurückfallen.

## Moral und Gehaltsforderung: nicht gebaut (Vorschlag)

Zweiter Wunsch: Ein Spieler mit hohem Potenzial, der schnell wächst, soll früher mehr wollen. Heute vergleicht die Moral („Gehalt liegt unter Erwartung“, `lib/morale/player-morale-service.ts`) das Gehalt nur mit der vom Marktwert abgeleiteten Erneuerungsforderung (`renewalSalary`, Schwelle 1,25 ×), ohne Potenzial und ohne Wachstumstempo. Die Verhandlung kennt den Potenzial-Aufschlag (V4, `lib/contracts/forderung-aufschlag.ts`, bis +15 %), die Moral nicht. Das ist **zu groß für diese PR**: Es berührt die Moral (Form wirkt auf die Wertung, Fingerabdruck) und überlappt mit der noch offenen dynamischen Gehaltsforderung (Wirtschaftssystem der Welt, Gehalt nicht an den Marktwert gekoppelt). Vorschlag für eine eigene Scheibe: Die Erwartung der Moral bekommt dieselbe weiche Erwartung wie die Verhandlung, `renewalSalary × (1 + potenzialAufschlag × Wachstumsfaktor)`, wobei der Wachstumsfaktor aus dem Entwicklungstyp (Wunder/Blitz/Schnell) und der Lücke kommt, ohne Sprung, mit einem eigenen Stempel `potenzialErwartung` und Rückweg; zusammen mit der dynamischen Gehaltsforderung bauen.
