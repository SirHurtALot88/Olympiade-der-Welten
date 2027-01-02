# Zeitfahren: Rollen, Helfer und Etappenpunkte (Stempel `rennRollen`)

Nur Team-Rennen des Time Trial (Rundfahrt). Nur neue Spiele. **Aus, bis gemessen und von Chris freigegeben:** Vorgabe `OLY_RENN_ROLLEN=alt`, Einschalten `=neu`, Rückweg `=alt`, Notbremse `=alt-sofort`. Code: `lib/resolve/renn-rollen.ts`, Motor `arena-engine/61-12c-zeitfahren-rollen.js`. Konzept: `/mnt/project-files/plan/rollen-zeitfahren-02-01/konzept.md`.

## Chris (02.01.)

- „wenn man das alles zusammen addiert, dann gibt es kein helfen, weil alle nur auf sich selbst schauen“ (sinngemäß nach seiner Nachricht 17:57: Punkte wie in der Formel 1 oder nur ein Teil der Fahrer zählt).
- „ein Helfer hilft einem bestimmten Fahrer (Kapitän, Bergfahrer oder Sprinter)“ (18:25, sinngemäß).
- Live-Einstellungen ohne harte Grenze, Bremse ist nur die Puste (18:22: „darf das nicht hart limitiert sein! das sind dann live einstellungen“).

## Regeln

- **Team-Ergebnis = Etappenpunkte**, nicht die Gesamtzeit. Straßen-Etappen nach Reihenfolge im Ziel (4 gegen 4: 25, 18, 13, 9, 6, 4, 2, 1), Zeitfahren gleichmäßiger nach Etappenzeit. Die Zeiten bleiben als Info stehen.
- **Helfer** fahren für einen gewählten Mitspieler im Wind: Der Schützling spart Puste und ist schneller, der Helfer verbraucht mehr (Faktor 1,30) und bekommt schwere Beine, die ihn in dieser Etappe bremsen.
- Ohne eigene Wahl steht ein Vorschlag: die nächststarken Fahrer helfen dem Kapitän, ein oder zwei Helfer je nach Teamgröße; ein klar schwächerer Kapitän bekommt keinen.
- **Helferlohn nur in Spielerpunkten:** Wer mindestens 30 % der Zeit gearbeitet hat, bekommt mindestens 90 % der nach Eignung erwarteten Punkte; gewinnt der Schützling, bis zu 20 % seiner Punkte dazu. Das Team-Ergebnis ändert sich dadurch nicht.
- **Abriss:** Was der Helfer durch den Schub beim Helfen gewinnt, zahlt er danach zurück: 12 % langsamer, bis das 0,7-Fache des Gewinns verloren ist (`abriss`, `rueck`). Solange steht rot „REISST AB“ an der Figur. Reicht die Reststrecke knapp dafür, verlässt er die Helferreihe.
- Dauerhaft gesetzte Zustände je Fahrer (schneller, schonen, Helfer für wen) sind vorbereitet; die Taktikseite (Schritt 2) setzt sie.
- Solo-Wertung regelt der Stempel `zeitfahrenSoloRang`, nicht dieser.

## Stand der Prüfung

Nur kleine Proben am Testkader (Kapitän im Median knapp 10 s schneller, Helfer knapp 12 s langsamer; von 30 erzwungenen Fällen lohnte Opfern 7-mal, war 17-mal egal, 6-mal schlecht). Rangtreue und Einfluss der Werte sind **nicht gemessen**.

## Nachgestellt nach der Messung (02.01.)

420 Rennen mit Kadern aus dem Spielstand (Bericht `/mnt/project-files/messung/rollen-zeitfahren-02-01/bericht.md`): Helfen lohnte 28 %, war 62 % egal, schadete 10 %; Helfer zahlten kaum. Deshalb: schwere Beine 0,25 % je Sekunde im Wind (höchstens 20 %), Lohn kleiner, automatischer Helfer nur, wenn der Kapitän höchstens 7 Eignungspunkte unter dem besten Mitfahrer liegt. **Diese neuen Zahlen sind noch nicht gemessen.**

**Abriss (02.01.):** Ursache war der Regler, der den Helfer beim Helfen bis 22 % schneller als allein macht. Kontrolle an 5 Rennen mit denselben 10 Helfern: vorher 5 von 10 schneller als ohne Helfen, jetzt 0 von 10 (im Schnitt 16 s langsamer); Kapitän im Schnitt 7,9 s schneller (vorher nicht je Rennen erhoben). Team-Ergebnis in den 5 Rennen: lohnt 0, egal 5, schadet 0 (Etappenpunkte ±2). Große Messung steht aus.
