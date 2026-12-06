# Gewichtheben: weitere kg-Anzeigen gegen Sinclair geprüft (06.12., Backlog 29)

**Grundlage.** Das Duell wird auf der Sinclair-normierten Summe entschieden und gebucht (`u.zweikampf`, ganze Zahlen; `u.runden[].kg` ist schon diese Einheit). Auf der Bühne steht eine Last als kg der Größe des Hebers (`sinclairAnzeige(kg, groesse)`, Koeffizient 1,0 bis 1,552). Zwei Heber verschiedener Größe sind in kg der Größe nicht vergleichbar.

| Anzeige | Art | Befund | Änderung |
|---|---|---|---|
| Versuchstafel (Übung, Versuch, kg), Meldung „Name, 127 kg“, Schweber „145 kg“, Versuchs-Ticker „Reißen, 2. Versuch, 152 kg — gültig“, Kopfzeile über dem Heber | (a) Information: gehobene bzw. angesagte Last an der Stange | sagt nichts über Stand oder Bedarf; „kg“ steht überall dabei | keine |
| Zweikampf-Zeile unter dem Heber | beide Zahlen | schon seit #1955 | keine |
| **Bedarfszeile „braucht X kg“** | (b) Bedarf im Duell | X war richtig gerechnet (Stoßen, das Reißen + Stoßen streng über die Summe des anderen hebt, in Sinclair, dann in kg der Größe zurück), aber (1) ohne Sinclair-Zahl und ohne „im Stoßen“ nicht als Wertungsgröße erkennbar, bei der Rückrechnung gibt es Kollisionen (Sinclair 169 und 170 zeigen beide 148 kg bei Größe 5, nur 170 reicht), (2) Nullwertung: ein Heber ohne gültiges Stoßen zählte mit seinem Reißen als „führt“ bzw. als zu schlagende Summe, gebucht ist 0 | eine Funktion `hebenBedarf` (Modul 46-05): Zeile nennt „im Stoßen 148 kg (170 Sinclair)“; Zweikampf ohne gültiges Stoßen zählt 0; ist eine Seite im Stoßen schon ganz ohne gültigen Versuch, entfällt die Zeile |
| „Nach dem Reißen“-Bauchbinde: „Calista 150 kg · Harlan 140 kg (+10)“ | (b) Stand | Abstand in kg der Größe, bei verschiedener Größe konnte das Vorzeichen den falschen Heber vorn zeigen | Abstand in Sinclair: „(+8 Sinclair)“ |
| Wertungstabelle (Reiß, Stoß, Zwei, Last) | (b) Stand, Zeilen nebeneinander | „Zwei“ in kg der Größe, daneben nichts, das Duell geht aber nach Sinclair; Fußzeile nannte „Last“ fälschlich Sinclair-normiert | neue Spalte „Sinclair“ (Zweikampf nach Sinclair), Kopf/Fußzeile benennen die Einheiten |
| Kaderleiste „kg Zweikampf bisher“ (`71-08`), Team-Score-Einheit „kg“ (`wmBuehneStand`, Banner „287 : 271 kg · Team-Score“, Kopfzeile) | (b) Stand | die Zahlen sind die Sinclair-Summen, das Wort war „kg“ | „Sinclair Zweikampf bisher“, Einheit „Sinclair“ |
| Schicht (Sandsack, Silo-kg) | (a) | echte kg, ohne Größe | keine |

**Reine Anzeige.** Fingerabdruck gleich Soll (GESAMT `7149de1b9551`). Kein `rr()`, nichts am Spielerobjekt geschrieben. Die Sonde `hudDuellProbe` trägt das zusätzliche Feld `bedarf` (keine neue Sonde, Schlüsselliste unverändert).

**Wächter** `tests/heben-bedarf-06-12.test.ts` (sechs Saaten, Endstand): für jede gezeigte Zeile gilt Reißen + Bedarf > Summe des anderen und Reißen + Bedarf - 1 <= Summe des anderen (reicht nach Sinclair genau zum Überholen); der Text trägt kg der Größe und die Sinclair-Zahl.

**Bild:** offen. Die Aufnahme in der echten App (1920x1080, Kopie des Live-Spielstands, Spieltag 2 Saison 2, Hantel-Format erzwungen) scheiterte am Aufnahme-Lock `/tmp/oly-aufnahme.lock`, den ein anderer Lauf über eine Stunde hielt. Nachholen: Dev-Server auf der Kopie, Skript hakt `CanvasRenderingContext2D.fillText` auf den Text „braucht“, pausiert und nimmt auf.
