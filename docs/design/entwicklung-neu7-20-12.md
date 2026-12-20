# Entwicklung neu7: Spitze über Generationen halten (20.12.2026)

Auftrag von Chris (20.12., 12:12): Wiedergeborene starten schwächer, das bleibt. Talente mit hohem Potenzial müssen sich schnell genug entwickeln, damit sie die Plätze der alten Stars übernehmen („der neue Tyrael“). Potenzial wird nicht früh erreicht (kein 99er-Potenzial mit 23), die Karriere dauert etwa 18 bis 20 Saisons, Training muss gegen die Potenzialdecke wirken, Spitze und Liga-Schnitt bleiben über 30 bis 40 Saisons etwa stabil.

## Befund (Wirtschafts-Benchmark, 40 Saisons, 5 Saaten)

Bei neu6 fällt der Top-100-Marktwert von 75 auf etwa 55 und bleibt dort, das Rating-Mittel von 42,5 auf 34. Die Ursache ist **nicht** das Potenzial der Neulinge (das Potenzial-Mittel bleibt bei 46,4, die Spitze des Potenzials steigt sogar) und **nicht** der Deckel nach Alter (er greift im Benchmark kaum). Die Ursache ist das **Entfaltungstempo**: ein normaler Typ schloss nur 3 % der Lücke zum Potenzial je Saison (Typ-Rate 0,10 × K 0,30), im Fenster 18 bis 29 also nur etwa ein Fünftel. Gemessen als „Reife“ (Gesamtwert geteilt durch Potenzial): bei 27 bis 29 Jahren 0,72 statt der 0,91 des Startbestands. Die Spitze der Liga wurde zwar pausenlos von Neulingen bevölkert, aber keiner wuchs hoch genug nach.

**Der Benchmark selbst war zu gutmütig am Start:** Er nahm das „Potenzial“ aus der Spielerliste, dort liegt die Lücke für alle Altersgruppen bei etwa 4. Im echten Spiel (`playerPotential.hiddenPotentialScore`) beträgt sie 13 bei den 18- bis 20-Jährigen und 1 bei den Älteren (Abbild 20.12.). Seit diesem PR startet der Benchmark mit Alter, Lebenslauf und echter Lücke je Spieler (`data/generated/generationen-start.json`, geschrieben von `scripts/wirtschafts-benchmark/export-start.ts`); `--start liste` gibt die alte Fassung.

## Was sich ändert (nur Entfaltung, `lib/training/entwicklung-alter.ts`)

| | neu6 | neu7 |
|---|---|---|
| Anteil der Lücke je Saison (Typ wunder / blitz / schnell / normal / langsam / stockend) | 0,27 / 0,12 / 0,06 / 0,03 / 0,0135 / 0,0036 | 0,55 / 0,22 / 0,165 / 0,11 / 0,066 / 0,03 |
| Fenster bis 20 / 23 / 26 / 29 Jahre | 1 / 0,8 / 0,45 / 0,18 | 1 / 1 / 0,9 / 0,6 |
| Faktor nach Potenzial (Gesamtwert-Skala) | keiner | 0,3 bei 61 und darunter, linear bis 1,3 bei 91 und darüber |
| Ligafaktor (Thermostat auf den Abbau) | 0,6 bis 1,6 | 0,6 bis 2,0 (`ligaFaktorMax`) |
| Deckel nach Alter, Abbau, Lebenslauf, Wiedergeburt | | unverändert (40/30/20, Boden −35) |

Die Typen bleiben geordnet (Chris' Verteilung 3/7/20/40/20/10 %), nur die Abstände sind kleiner (vorher 75-fach von Wunder bis stockend, jetzt 12-fach). Der Faktor nach Potenzial sorgt dafür, dass **nur wer viel Potenzial hat, schnell nachwächst** (Chris: „Talente mit hohem Potenzial übernehmen die Slots“); die Masse mit wenig Potenzial wächst langsam weiter, sonst reißt der Liga-Schnitt aus dem Korridor. Training wirkt weiter gegen die Potenzialdecke: die Entfaltung ist der Teil des Trainings, der mit der Lücke wächst und je Attribut an der Obergrenze endet.

## Ergebnis (Benchmark, Mittel 5 Saaten)

| Saison | Top-100-MW alt (neu6) | Top-100-MW neu | Rating Ø alt | Rating Ø neu | Alter Ø Kader alt | Alter Ø Kader neu |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 74,4 | 75,0 | 42,5 | 42,5 | 27,9 | 27,9 |
| 5 | 72,1 | 73,3 | 39,8 | 40,0 | 27,4 | 27,4 |
| 10 | 59,4 | 69,1 | 37,1 | 37,7 | 27,3 | 27,3 |
| 15 | 55,3 | 73,4 | 35,2 | 36,3 | 27,2 | 27,2 |
| 20 | 55,2 | 74,9 | 34,5 | 35,8 | 27,3 | 27,2 |
| 25 | 54,2 | 72,0 | 34,3 | 35,6 | 27,3 | 27,3 |
| 30 | 53,6 | 72,2 | 34,2 | 35,5 | 27,0 | 26,9 |
| 35 | 55,2 | 75,9 | 34,2 | 35,6 | 27,4 | 27,3 |
| 40 | 55,9 | 76,8 | 34,4 | 35,7 | 27,3 | 27,3 |

Saison 11 bis 40: Top-100-MW 69 bis 77 (alt 53 bis 57), Rating Ø 35,5 bis 37,4 (alt 34,2 bis 36,6), Netto der Teams im Mittel höchstens +0,3 (Korridor −1 bis +1). Die zehn besten Spieler bleiben bei Rating 81 bis 84 (alt 70 bis 78). Karriere im Schnitt 18,3 Saisons (163 Rentner je Saison bei 2.984 Spielern). Anteil der 18- bis 23-Jährigen mit mindestens 95 % ihres Potenzials: 1 % (kein Wunder mit 23). Reife bei 27 bis 29: 0,75 statt 0,72. Bericht und Rohzahlen: `/mnt/project-files/wirtschafts-benchmark/generationen-20-12/`.

**Ehrlich dazu:** Die Anfangswelt ist „fertig“ (Reife 0,91 überall); der Rückgang des Rating-Mittels und des Top-100 in den ersten zehn Saisons ist die Anlaufdelle (alte Stars gehen, die Neulingswelle ist noch nicht oben). Danach bleibt das Bild flach. Das Rating-Mittel erreicht die 42 nicht wieder (stabil bei etwa 36, Kader 38), weil Spieler mit wenig Potenzial absichtlich langsam wachsen; will Chris einen höheren Schnitt, ist der Faktor nach Potenzial (0,3) der Regler (0,5 hebt das Mittel um etwa 1,5, kostet aber Netto über +1 im Korridor).

## Prüfung am echten Abbild (Rechenmodell, kein Messlauf)

`OLY_APP_SQLITE_PATH=… npx tsx scripts/modell-entwicklung-neu6.ts --stufe neu7 --thermostat-max 2` (8 Läufe, Abbild vom 20.12., echte Lücken in Gesamtwert-Punkten): Netto der Teamspieler in der ersten Saison **+0,1** (neu6: 0,0), alle Spieler −0,6 (neu6 −1,7). Junge (18 bis 21) mit Lücke ab 15 legen im Median +9,5 Netto je Saison zu (neu6: +3,9), p90 +23 (neu6 +14). Beispiele nach fünf Saisons: Pebbles (normal, Gesamtwert 46, Potenzial 77) 52,9 statt 48,2, Marktwert 20,3 statt 13,8; Moleman (schnell, 44,8) 52,6 statt 48,6, MW 19,9 statt 13,9; Kogoro Mori (Wunder) wie bei neu6 etwa 55 und MW 25 (Deckel 40 bremst ihn dort ohnehin). Der Gewinn liegt bei den normalen und schnellen Typen, nicht bei den Wundern. Ein Messlauf am echten Spiel steht aus (braucht Chris' Ja).

## Weiche Bremse statt hartem Deckel (Chris, 20.12. 11:53)

Chris: „Ich will nicht immer so einen Deckel haben.“ Ab neu7 gibt es **keinen harten Saison-Deckel mehr** (40/30/20 gilt nur bis neu6). Bis 60 % des alten Deckels (24 bis 21 Jahre, 18 bis 23, 12 ab 24) wirkt nichts. Danach schrumpft der Tageszuwachs mit Faktor 1 / (1 + (Netto − Start) / Start), er fällt nie auf 0 (`bremseFaktorNeu7`, Engine in `saison-zuwachs-deckel.ts`, Benchmark mit der geschlossenen Kurve `bremseWeichNeu7`). Beispiel: ein Wunderkind mit 150 Netto ungebremst kommt auf etwa 80 (alter Deckel 40); mit 60 Netto ungebremst auf 48. Der Wunder-Typ hat jetzt Rate 0,55 (vorher 0,35), damit der Schub auffällt. Die Anzeige im Training nennt keine feste Grenze mehr.

Benchmark (5 Saaten, 40 Saisons), Anteil der bis 21-Jährigen mit mehr als 40 / mehr als 55 Netto in einer Saison: etwa 1 % / 0,1 bis 0,4 % (Ziel 1 bis 2 % Schub-Talente); Top-100-Marktwert Saison 11 bis 40 weiter 69 bis 78, Top-10-Rating 82 bis 86, Team-Netto 0,0 bis +0,2; früh am Potenzial (≥ 95 % mit 18 bis 23) 1 bis 1,6 % (vorher 0,4 bis 2 %). Rohdaten `/mnt/project-files/wirtschafts-benchmark/generationen-20-12/neu7c/`.

## Nicht gebaut / offen

- **A4 Wiedergeburt** fehlt im Spiel; der Benchmark rechnet sie als Schalter (Potenzial ±15, Zug 10 %, Start 55 bis 72 %). neu7 ändert daran nichts. Ohne A4 altert die Liga im echten Spiel ohne Nachschub, das Ergebnis oben gilt erst mit A4 (und A6 Pool-Entwicklung).
- **Messlauf am echten Spiel** nur nach Chris' Ja. Zu beobachten: Netto der Liga in den ersten zwei Saisons nach dem Umstellen (Erwartung nahe 0 bis +1) und ob der Ligafaktor am Anschlag 2,0 steht.
- Karrierelänge bleibt unverändert (18,3 Saisons im Benchmark, Wunsch 18 bis 20).
- Der Benchmark rechnet die Spielerliste-Stärke („rating“) und den Gesamtwert des Spiels als gleich steil (Abstand 16,4 im Median); an der Spitze ist die Zuordnung steiler. Die Schranken für das Potenzial (95) sind im Benchmark deshalb nicht umgerechnet.
