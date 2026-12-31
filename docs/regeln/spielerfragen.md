# Spielerfragen: die feste Prüfliste (31.12.)

Chris, 31.12.: „Wenn ich 20 Seasons spiele, dann will ich genau sehen, wann welcher Spieler wohin gewechselt ist, was er gemacht hat […] in welcher Disziplin […]. Wer sind pro Disziplin die besten Spieler auf All-Time. Das muss alles funktionieren.“ Und: „Wurde 20 Mal gecheckt, nicht gefunden.“

Bisher wurde geprüft, ob Seiten laden und Zahlen zusammenpassen. Diese Liste fragt, ob dort steht, was ein Spieler wissen will, und ob eine Mechanik Sinn ergibt.

## Regeln

1. **Vor jedem Paket** läuft die Prüfung an einem Stand mit mehreren Saisons: `npx tsx scripts/pruefe-spielerfragen.ts <stand.sqlite oder .sqlite.gz>`. Ein leeres Feld oder eine 0,0 an einer Stelle, an der etwas stehen muss, ist ein Fehler.
2. **Daten des Spielstands löschen oder kürzen nur mit Chris' Ja.** Gilt auch für „sieht keiner“ und „spart Platz“.
3. **Mechaniken an Beispielen prüfen** (guter gegen schlechten Tag), nicht nur, ob die Rechnung zum Code passt.
4. Bekannte Fehler stehen im Skript unter `BEKANNT` mit Grund. Wer einen behebt, streicht den Eintrag.
5. F01 und F17 lesen die Saison-Chronik. Stände, deren alte Saisons vor dem Archiv verdichtet wurden, bleiben dort rot: diese Zeilen sind weg.
6. Neue Chris-Frage: hier eintragen und im Skript prüfen (Art „Ansehen“, wenn sie nur am Bild geht). `tests/spielerfragen-liste.test.ts` hält beides gleich.

Art: **D** = „Steht es da?“, **S** = „Ergibt es Sinn?“. Prüfung: **auto** = am Spielstand gerechnet, **ansehen** = mit eigenem Blick in der App.

## Spielerprofil

| Nr | Art | Frage | Erwartete Antwort | Prüfung |
|---|---|---|---|---|
| F01 | D | Sehe ich jeden Einsatz jeder Saison (Spieltag, Disziplin, Wertung, PP)? | Ja, auch nach 20 Saisons | auto |
| F02 | D | Was hat er in jeder Saison geleistet (Team, Einsätze, PP, MVS, Marktwert, Gehalt)? | Jede Zahl da | auto |
| F03 | D | Was hat er je Disziplin geschafft (Starts, Siege, Podien, bester Platz)? | Je Disziplin und Saison | auto |
| F04 | D | Wann ist er wohin gewechselt und für wie viel? | Jeder Wechsel mit Saison, Spieltag, von, nach, Geld | auto |
| F05 | D | Wie haben sich seine zwölf Werte über die Saisons entwickelt? | Stand am Ende jeder Saison | auto |
| F06 | D | Wann war er verletzt und wie lange? | Jede Verletzung jeder Saison | auto |
| F07 | D | Welche Medaillen und Auszeichnungen hat er? | Alle, mit Saison und Disziplin | auto |
| F08 | D | Was hat er im Ausland gemacht (Klub, Platz, PP, Einsätze)? | Je Saison im Ausland eine Zeile | auto |

## Team

| Nr | Art | Frage | Erwartete Antwort | Prüfung |
|---|---|---|---|---|
| F09 | D | Wie lief jede Saison (Platz, Punkte, Kasse, Kaderwert, Gehalt)? | Jede Saison, keine Lücke | auto |
| F10 | D | Wer stand in welcher Saison im Kader? | Alle, auch ohne Einsatz | auto |
| F11 | D | Wie lief jede Disziplin je Saison (S-U-N, Punkte)? | Je Saison und Disziplin | auto |
| F12 | S | Passen die Transfer-Summen zu den einzelnen Transfers? | Summe der Käufe und Verkäufe gleich | auto |

## Liga, Historie, Bestenliste

| Nr | Art | Frage | Erwartete Antwort | Prüfung |
|---|---|---|---|---|
| F13 | D | Wer sind je Disziplin die Besten aller Zeiten? | Alle 20 Disziplinen, alle Saisons | auto |
| F14 | D | Wer wurde in jeder Saison Meister, wer stieg auf und ab? | Jede Saison, beide Ligen | auto |
| F15 | D | Wer holte je Saison und Disziplin die Medaillen? | 20 Disziplinen, beide Ligen | auto |
| F16 | D | Wer bekam welche Auszeichnung je Saison? | Jede Saison | auto |
| F17 | D | Wie ging ein altes Spiel aus (Gegner, Ergebnis, Spieltag)? | Jedes Spiel jeder Saison | auto |
| F18 | D | Welche Transfers gab es je in der Liga (auch der teuerste aller Zeiten)? | Alle, mit Geld | auto |

## Ergibt es Sinn?

| Nr | Art | Frage | Erwartete Antwort | Prüfung |
|---|---|---|---|---|
| F19 | S | Bringt eine schlechte Saison weniger Zuwachs als eine gute? | Bei gleichem Alter: ja, deutlich | auto |
| F20 | S | Bringen mehr Einsätze bei Jungen mehr Zuwachs? | Ja | auto |
| F21 | S | Zieht der Abbau Alte nach unten? | Ab 34 im Schnitt Minus | auto |
| F22 | S | Wachsen Junge stärker als Alte? | Ja | auto |
| F23 | S | Spielt ein Verletzter wirklich nicht? | Kein Einsatz während des Ausfalls | auto |
| F24 | S | Bringt mehr oder härteres Training mehr? | Leicht < Mittel < Hart | ansehen |
| F25 | S | Holen stärkere Spieler mehr PP? | Ja | auto |
| F26 | S | Steht ein teurer Kader im Schnitt weiter oben? | Ja | auto |
| F27 | S | Bringt ein besserer Platz mehr Geld? | Obere Hälfte mehr Sponsorgeld | auto |
| F28 | S | Ist jeder Spieler nur bei einem Klub und hat jeder Klub mindestens 12? | Ja | auto |
| F29 | S | Gibt es Marktwert oder Gehalt von 0? | Nein | auto |
| F30 | S | Gehen Spieler zu Preisen, die zum Marktwert passen? | Selten unter der Hälfte oder über dem Dreifachen | auto |
| F31 | S | Zeigt der Verlauf in jeder Spalte dieselbe Zahl (Marktwert heißt überall Marktwert)? | Ja | ansehen |
| F32 | S | Sehe ich von fremden Spielern nur Spannen? | Keine exakten fremden Werte | ansehen |
| F33 | S | Ist auf jeder Seite alles lesbar (nichts leer, abgeschnitten, übereinander)? | Ja | ansehen |

## Wo Regel und gesunder Menschenverstand auseinandergehen (Chris kann jede Festlegung ändern)

1. **Speicherplatz gegen „alles ansehen“.** `rueckblick-kompakt.md` (19.12.) wirft bei vergangenen Saisons Einzel-Einsätze und Einzel-Ergebnisse weg und nennt das „nichts Sichtbares verloren“. Das widerspricht F01 und F17. Entschieden (Koordinator, 31.12.): nie löschen, gepackt ins Archiv. Was schon gelöscht ist, kommt im alten Spielstand nicht wieder.
2. **Keine Hardcaps.** Nach Regel darf ein Junger in einer Saison +75 bis +100 zulegen. Am 13.12. hieß es noch, keiner verbessert sich um mehr als 30. Vorschlag: ohne Deckel lassen, nach dem Leistungs-Fix neu messen.
3. **Trainingsziel.** Entschieden (Koordinator, 31.12.): Das Ziel gilt für alle Spieler zusammen, eigene Kader dürfen darüber liegen (`wertung-spieler.md`).
4. **Fremde Werte.** Entschieden (Koordinator, 31.12.): Klubsummen dürfen exakt stehen, Einzelspieler nur als Spanne (`wirtschaft.md`, „Scouting-Nebel“).
