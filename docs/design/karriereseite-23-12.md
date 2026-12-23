# Karriereseite im Spielerprofil: Neuentwurf (23.12.)

**Stand:** nur Mockup, nichts gebaut. Wartet auf Chris. Mockup `public/mockups/karriereseite-23-12.html`
(`?fall=viele|erste`, `?grafik=pp|rang|staerke|mw`, `?hover=mvp` zeigt die Hover-Karte eines Awards). Bilder: `/mnt/project-files/abnahme/karriere-neu-23-12/`.
Vorgänger: `docs/design/karriereseite-22-12.md` (gebaut mit PR #3063); dessen Werteliste und „–“-Regeln gelten weiter.

## 1. Auslöser (Chris, 23.12., am Spiel in Saison 1)

> „Was mir auf der Karriereseite nicht gefällt, ist die Mitte … du hast die Spieltage mit den Punkten, aber das haben wir jetzt an so vielen Stellen bei Leistung … Dann oben hast du Medaillen und unter den Besten. Das kann man jetzt viel kompakter zusammenfassen … Das haben wir ja schon alles. Also die Seite ist nicht gut und redundant. Und der Fokus liegt hier plötzlich auf den einzelnen Spieltagen. Dabei ist das ja eine Karriereseite. Da geht es ja um die Langzeitkarriere eines Spielers. Und oben hast du einfach nur Nummer oder Anzahl an Awards. Da würde ich ja eher erwarten, dass hier wirklich die Logos oder diese Icons gezeigt werden, die wir gebaut haben … Also zum Beispiel muss es ja auch einen Award geben für Spieler des Spiels oder so. Und die sollen unten in diese Award-Ecke. Dann hast du oben Verletzungen stehen und unten auch.“

Das Mockup vom 22.12. mit vielen Saisons hatte er gelobt. Die Tabelle „Saison für Saison“ bleibt der Kern.

## 2. Was sich ändert

| Kritik | Lösung |
|---|---|
| Große Mitte „Spieltag für Spieltag“ | entfällt ersatzlos (steht bei Leistung) |
| Kopf wiederholt Medaillen, „Unter den Besten“, Awards, Verletzungen, Spieler des Spiels | Der Kopf zeigt keine Zähler mehr. Er zeigt, wer der Spieler ist, und seinen **Weg**: je Station Wappen, Zeitraum, Ablöse, Verlängerung, Vertragsende. Rechts „Support“ (gibt es nur für die ganze Laufbahn). Ablöse und Vertragsende stehen nur hier |
| Awards nur als Anzahl | In der Tabelle je Saison die **Symbole** der gewonnenen Awards (Farbe nach Gold, Silber, Bronze). Unten die Tafel **Awards**: jeder Award als Karte mit Symbol, gewonnene farbig mit Anzahl, offene grau; dazu „Spieler des Spiels“. Seit Abschnitt 2a ersetzt die Tafel den Reiter Awards |
| Verletzungen oben und unten | Kopf-Kachel und Kreuz in der Grafik sind weg. Die Tabelle führt je Saison nur noch **eine** Spalte „Ausfall“ (verpasste Spieltage). Die einzelne Verletzung mit Diagnose, Schwere, Disziplin steht einmal in der Tafel „Verletzungen“ (scrollt bei Bedarf). Ohne Verletzung gibt es die Tafel nicht |
| Tafel „Stationen und Awards“ | aufgelöst: Stationen in den Kopf, Awards in die eigene Tafel |
| Drei Bestmarken über der Grafik | entfallen (die Bestwerte sind in der Tabelle unterstrichen) |
| Tafeln „Karten der Laufbahn“ | entfällt (Karten stehen je Saison und als Summe in der Tabelle) |

## 2a. Nachträge von Chris (23.12., nach dem ersten Entwurf)

> „Ich glaube, wenn wir das hier gut genug darstellen mit den Awards in der Karriereseite, dann können wir uns die Award-Seite sparen.“ (08:50)

> „statt MVS würde ich glaub ich eher MW und Gehaltsentwicklung sehen“ (08:51, Anmerkung an den Spalten MVS und Rang der Tabelle)

**Reiter Awards entfällt.** Die Tafel Awards auf der Karriereseite übernimmt seine Aufgabe; in der Reiterleiste des Mockups steht er nicht mehr.

| Reiter Awards heute | Wo es jetzt steht |
|---|---|
| Kopfkacheln (gewonnen, im Rennen) | entfallen; die Karten zeigen es selbst (farbig = gewonnen, Kästchen = Platz im Rennen) |
| „Vitrine“ | die Karten der Tafel: Symbol in der Farbe der besten Stufe, Anzahl oben rechts |
| „Im Rennen“ | Kästchen unter jedem Award: Platz im Rennen der laufenden Saison, gefärbt nach dem Farbkonzept; offene Awards sind nach dem besten Platz sortiert; „–“ heißt nicht im Rennen |
| Tabelle „Award für Award“ (Platz, Wert, Abstand zu Platz 3, Führender, gewonnen wann) | Hover auf der Karte (Bild `lange-laufbahn-hover-1920.png`) |
| „Rekorde und Zähler“ | Marke „Rekorde“ rechts im Tafelkopf mit Anzahl, die Liste im Hover |
| „Wirkung der Awards“ (Moral, Werbewert) | Marken „Moral“ und „Werbewert“ rechts im Tafelkopf, Erklärung im Hover |
| In welcher Saison gewonnen | Mini-Symbole in der Tabelle „Saison für Saison“, Spalte Awards |

Nicht übernommen wird nichts Inhaltliches; der Preis ist, dass die Zahlen der Tabelle „Award für Award“ nicht mehr für alle Awards gleichzeitig zu sehen sind, sondern je Award im Hover. Die ligaweite Rangliste eines Awards gehört in die Bestenliste, nicht ins Profil.

**MVS raus, Marktwert und Gehalt rein.** Die Spalten „MVS“ und „Rang“ sind gestrichen. An ihrer Stelle, direkt hinter „Einsatz und Punkte“, steht der Block „Wert und Gehalt“: Stärke, Marktwert und Gehalt, jeweils mit der Veränderung zur Vorsaison (Pfeil und Betrag; beim Gehalt nur in Saisons, in denen es sich geändert hat). So gelesen: Chris will die Entwicklung von Marktwert und Gehalt dort sehen, wo vorher der MVS stand. Der MVS bleibt im Spiel und steht in den Reitern Überblick und Leistung.

## 3. Aufbau

1. **Kopf:** Bild, Name, Klasse, Team, Alter; Stationen als Weg; Support.
2. **Saison für Saison:** wie gebaut, mit drei Änderungen: Spalte „Awards“ zeigt Symbole, „Verl.“ und „verpasst“ sind eine Spalte „Ausfall“, die Summenzeile „Laufbahn“ zählt keine Awards (die stehen in der Tafel).
3. **Verlauf:** Zeitstrahl vom ersten Jahr bis Alter 36. Je gespielter Saison eine Säule (PP, umschaltbar PP-Rang, Stärke, Marktwert), darunter das Wappen. Darunter das Band der Regelphasen (Wachstum bis 23, Hochphase 24 bis 29, Abbau ab 30) und ein Strich bis zum Vertragsende. Die laufende Saison zeigt gestrichelt die Hochrechnung auf 20 Spieltage. Die Säulen tragen keine Zahl (steht in der Tabelle, im Bau als Hover).
4. **Disziplinen der Laufbahn:** immer alle zwanzig. Bestrittene oben (sortierbar), darunter „Noch kein Start“ in Grau.
5. **Awards** und, falls vorhanden, **Verletzungen.**

**Zwei Anordnungen aus denselben Tafeln.** Bis drei Saisons ist die Tabelle kurz: die Disziplinen stehen links über die ganze Höhe, rechts oben der Verlauf, darunter die Awards als großes Regal in zwei Reihen. Ab vier Saisons stehen Verlauf, Disziplinen (zehn Zeilen sichtbar, die Liste scrollt), Awards (sieben Karten je Reihe) und Verletzungen nebeneinander. Die Seite scrollt nie.

## 4. Daten

**Vorhanden:** alles aus der Werteliste vom 22.12.; dazu Award-Stufe je Saison (`gewonneneZellen` im Awards-Modell), Symbol je Award (`awards/emblem-zuordnung.ts`), Ablöse und Verlängerung (`transferHistory`, `contractEvents`), Vertragslänge, Regelphase (`altersPhase`), Alter je Saison (`lebenslaufAlter`).

**Wird gerechnet:** Hochrechnung der laufenden Saison (PP durch gespielte Spieltage mal 20); Veränderung von Marktwert und Gehalt zur Vorsaison. Platz im Award-Rennen, Wert, Abstand, Führender, Rekorde und Wirkung liefert das Awards-Modell schon (`lib/foundation/spielerprofil-awards-modell.ts`).

**Fehlt oder ist zu klären:**

- „Spieler des Spiels“ hat kein eigenes Symbol. Im Mockup steht ein gezeichneter Stern als Platzhalter.
- Vier Awards tragen ein geliehenes Symbol (Spieler der Saison, MVS-Krone, Disziplin-Monster, Bester Transfer); offen bei Chris.
- Support gibt es nur für die ganze Laufbahn, nicht je Saison. Deshalb steht er im Kopf und nicht in der Tabelle.
- Die Regelphasen gelten nach Alter für alle gleich; der einzelne Spieler kann abweichen. Für fremde Spieler gelten die Scouting-Regeln zum Alter.
- Bleibende Folge einer Verletzung ist nicht gespeichert und steht deshalb nicht in der Liste.
- Bei fremden Spielern sind Marktwert und Gehalt verdeckt (Scouting-Regel): die beiden Spalten zeigen dann die Spanne bzw. „–“, wie heute.

## 5. Offene Fragen an Chris

1. Verletzungen: Reicht die eine Spalte „Ausfall“ in der Tabelle plus die Liste unten, oder soll auch die Spalte weg?
2. Awards: Reicht die Tafel so, dass der Reiter Awards wirklich wegfallen kann (Einzelheiten je Award nur im Hover)?
3. Hochrechnung der laufenden Saison im Verlauf: ja oder nein?
