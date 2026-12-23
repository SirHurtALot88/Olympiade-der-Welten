# Karriereseite im Spielerprofil: Neuentwurf (23.12.)

**Stand:** nur Mockup, nichts gebaut. Wartet auf Chris. Mockup `public/mockups/karriereseite-23-12.html`
(`?fall=viele|erste`, `?grafik=pp|rang|staerke|mw`). Bilder: `/mnt/project-files/abnahme/karriere-neu-23-12/`.
Vorgänger: `docs/design/karriereseite-22-12.md` (gebaut mit PR #3063); dessen Werteliste und „–“-Regeln gelten weiter.

## 1. Auslöser (Chris, 23.12., am Spiel in Saison 1)

> „Was mir auf der Karriereseite nicht gefällt, ist die Mitte … du hast die Spieltage mit den Punkten, aber das haben wir jetzt an so vielen Stellen bei Leistung … Dann oben hast du Medaillen und unter den Besten. Das kann man jetzt viel kompakter zusammenfassen … Das haben wir ja schon alles. Also die Seite ist nicht gut und redundant. Und der Fokus liegt hier plötzlich auf den einzelnen Spieltagen. Dabei ist das ja eine Karriereseite. Da geht es ja um die Langzeitkarriere eines Spielers. Und oben hast du einfach nur Nummer oder Anzahl an Awards. Da würde ich ja eher erwarten, dass hier wirklich die Logos oder diese Icons gezeigt werden, die wir gebaut haben … Also zum Beispiel muss es ja auch einen Award geben für Spieler des Spiels oder so. Und die sollen unten in diese Award-Ecke. Dann hast du oben Verletzungen stehen und unten auch.“

Das Mockup vom 22.12. mit vielen Saisons hatte er gelobt. Die Tabelle „Saison für Saison“ bleibt der Kern.

## 2. Was sich ändert

| Kritik | Lösung |
|---|---|
| Große Mitte „Spieltag für Spieltag“ | entfällt ersatzlos (steht bei Leistung) |
| Kopf wiederholt Medaillen, „Unter den Besten“, Awards, Verletzungen, Spieler des Spiels | Der Kopf zeigt keine Zähler mehr. Er zeigt, wer der Spieler ist, und seinen **Weg**: je Station Wappen, Zeitraum, Ablöse, Verlängerung, Vertragsende. Rechts „Support“ (gibt es nur für die ganze Laufbahn). Ablöse und Vertragsende stehen nur hier |
| Awards nur als Anzahl | In der Tabelle je Saison die **Symbole** der gewonnenen Awards (Farbe nach Gold, Silber, Bronze). Unten die Tafel **Awards**: je gewonnener Art das Symbol, wie oft, in welchen Saisons; dazu „Spieler des Spiels“. Was noch offen ist, steht grau dabei |
| Verletzungen oben und unten | Kopf-Kachel und Kreuz in der Grafik sind weg. Die Tabelle führt je Saison nur noch **eine** Spalte „Ausfall“ (verpasste Spieltage). Die einzelne Verletzung mit Diagnose, Schwere, Disziplin steht einmal in der Tafel „Verletzungen“ (scrollt bei Bedarf). Ohne Verletzung gibt es die Tafel nicht |
| Tafel „Stationen und Awards“ | aufgelöst: Stationen in den Kopf, Awards in die eigene Tafel |
| Drei Bestmarken über der Grafik | entfallen (die Bestwerte sind in der Tabelle unterstrichen) |
| Tafeln „Karten der Laufbahn“ | entfällt (Karten stehen je Saison und als Summe in der Tabelle) |

## 3. Aufbau

1. **Kopf:** Bild, Name, Klasse, Team, Alter; Stationen als Weg; Support.
2. **Saison für Saison:** wie gebaut, mit drei Änderungen: Spalte „Awards“ zeigt Symbole, „Verl.“ und „verpasst“ sind eine Spalte „Ausfall“, die Summenzeile „Laufbahn“ zählt keine Awards (die stehen in der Tafel).
3. **Verlauf:** Zeitstrahl vom ersten Jahr bis Alter 36. Je gespielter Saison eine Säule (PP, umschaltbar PP-Rang, Stärke, Marktwert), darunter das Wappen. Darunter das Band der Regelphasen (Wachstum bis 23, Hochphase 24 bis 29, Abbau ab 30) und ein Strich bis zum Vertragsende. Die laufende Saison zeigt gestrichelt die Hochrechnung auf 20 Spieltage. Die Säulen tragen keine Zahl (steht in der Tabelle, im Bau als Hover).
4. **Disziplinen der Laufbahn:** immer alle zwanzig. Bestrittene oben (sortierbar), darunter „Noch kein Start“ in Grau.
5. **Awards** und, falls vorhanden, **Verletzungen.**

**Zwei Anordnungen aus denselben Tafeln.** Bis drei Saisons ist die Tabelle kurz: die Disziplinen stehen links über die ganze Höhe, rechts oben der Verlauf, darunter die Awards als großes Regal mit allen Symbolen. Ab vier Saisons stehen Verlauf, Disziplinen (zehn Zeilen sichtbar, die Liste scrollt), Awards und Verletzungen nebeneinander. Die Seite scrollt nie.

## 4. Daten

**Vorhanden:** alles aus der Werteliste vom 22.12.; dazu Award-Stufe je Saison (`gewonneneZellen` im Awards-Modell), Symbol je Award (`awards/emblem-zuordnung.ts`), Ablöse und Verlängerung (`transferHistory`, `contractEvents`), Vertragslänge, Regelphase (`altersPhase`), Alter je Saison (`lebenslaufAlter`).

**Wird gerechnet:** Hochrechnung der laufenden Saison (PP durch gespielte Spieltage mal 20).

**Fehlt oder ist zu klären:**

- „Spieler des Spiels“ hat kein eigenes Symbol. Im Mockup steht ein gezeichneter Stern als Platzhalter.
- Vier Awards tragen ein geliehenes Symbol (Spieler der Saison, MVS-Krone, Disziplin-Monster, Bester Transfer); offen bei Chris.
- Support gibt es nur für die ganze Laufbahn, nicht je Saison. Deshalb steht er im Kopf und nicht in der Tabelle.
- Die Regelphasen gelten nach Alter für alle gleich; der einzelne Spieler kann abweichen. Für fremde Spieler gelten die Scouting-Regeln zum Alter.
- Bleibende Folge einer Verletzung ist nicht gespeichert und steht deshalb nicht in der Liste.
- Das graue Award-Regal ähnelt der „Vitrine“ im Reiter Awards. Dort stehen zusätzlich Rang und Abstand; hier nur, was gewonnen ist und was offen bleibt.

## 5. Offene Fragen an Chris

1. Verletzungen: Reicht die eine Spalte „Ausfall“ in der Tabelle plus die Liste unten, oder soll auch die Spalte weg?
2. Erste Saison: Ist das große graue Award-Regal gewünscht, oder lieber nur die gewonnenen Awards und dafür der Verlauf größer?
3. Hochrechnung der laufenden Saison im Verlauf: ja oder nein?
