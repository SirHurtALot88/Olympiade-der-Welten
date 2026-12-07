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

**Bild (nachgeholt 07.12.):** `heben-kg-ticker-06-12/app-heben-braucht-1920.jpg`, echte App (Prod-Build auf Kopie des Live-Abbilds, Spieltag 2 Saison 2, Hantel, Wertung Team-Score): mitten im Stoßen, Zeile „ETPPC braucht im Stoßen 195 kg (213 Sinclair) für den Duellsieg“, Banner „Duell 1 von 5 · läuft · Sinclair · Team-Score“, Zweikampf „320 kg · 366 Sinclair“ je Heber. Drin. Auffällig: die Bedarfszeile steht noch, während der 3. Stoßversuch („ungültig“) schon läuft. Aufnahme `scripts/heben-kg-ticker-aufnahmen.mjs`; Auswertung `docs/design/sichtpruefung-07-12.md`.

## Einheit der Team-Summe je Phase und Format (06.12., Klärung nach roter CI)

**Befund.** Im Hantel-Format ist jede Zahl der Wertung Sinclair: `r.kg` je Versuch (`hebeUebung`), `u.zweikampf = besteReissen + besteStossen` und `u.summe = u.zweikampf` (`41-04`); die Umrechnung in kg der Größe passiert nur in der Anzeige (`sinclairAnzeige`). `hebenSichtbareSumme` (`44-04`) summiert `r.kg`, ist also schon mitten im Lauf Sinclair und nach `done` identisch mit `u.summe`. Das Banner „… Sinclair · Team-Score“ stimmt damit in jeder Phase. Die Sandsack-Schicht (`41-02`/`41-04`, Silo-kg, `note*10` nur interne Spielernote) läuft nicht über `wmBuehneStand`, sondern über `ghSchichtStand` und sagt „kg“ (Banner `basis="kg"`, Kaderleiste „kg …“).

| Format | Phase | Zahl | Einheit |
|---|---|---|---|
| Hantel | laufend und Endstand, Team-Banner/Kopf/Buchung | `wmBuehneStand` (Sinclair) | Sinclair |
| Hantel | Kaderleiste im Solo-Modus (Mittelzeile) | `hebenSichtbareSumme` (Sinclair) | war „KG“, jetzt „Sinclair“ (Fund dieser Runde) |
| Schicht | alle | `ghSchichtStand` (Silo-kg) | kg |

**Änderung.** Engine: Kaderleisten-Präfix „KG“ zu „Sinclair“ (`71-08`), Kommentare (`40-19`, `44-04`). TS: `WERTUNGS_MODUS_TABELLE.gewichtheben.teamEinheit` = „Sinclair“ mit Texten für Hantel und Schicht; die gebuchte Zeile trägt `gewichthebenFormat: "schicht"` (nur Schicht, gleiche Abfrage `gewichthebenFormatVarianteFuer` wie der Motor-Umschlag), `duellErgebnisAnzeige` wählt daraus „kg“ bzw. „Sinclair“ (Nach dem Spieltag, Spieltagswertung, Arena-Ansicht). Ältere Zeilen ohne Feld zeigen Sinclair (Hantel ist das Standardformat).

**Tests.** `wertungsmodus-team-solo` prüft Banner „… Sinclair · Team-Score“ und die TS-Anzeige je Format (Hantel Sinclair, Schicht kg). Fingerabdruck gleich Soll (GESAMT `7149de1b9551`).
