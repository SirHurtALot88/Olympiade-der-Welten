# KI-Klubs lassen ihre Talente spielen (Stempel `kiTalentEinsatz`, 22.12.)

Anlass: KI-Klubs holen junge Talente (`ki-nachwuchs.md`), stellen aber rein nach Stärke auf. Wer selten spielt, verliert bis zu 40 % der Entfaltung (`entfaltungEinsatz`).

Nur neue Spiele (`ursprung: "neu"`). Rückweg `OLY_KI_TALENT_EINSATZ=alt`, Notbremse `alt-sofort`. Abfrage nur `kiTalentEinsatzAktivFuer(gameState)`. Menschen-Teams fasst die Regel nicht an, auch nicht delegierte Bereiche. Talente gibt es nur mit `kiNachwuchs`.

## Regel (`lib/ai/ki-talent-einsatz.ts`, Zahlen in `KI_TALENT_EINSATZ`)

Läuft nach der normalen Aufstellung (auch nach dem Tausch müder Starter) und tauscht höchstens einen Platz je Disziplin und Spieltag.

- **Talente:** dieselben wie bei `ki-nachwuchs` (`nachwuchsSchutzIds`).
- **Plan:** je Talent und Saison 3 bis 6 Einsätze bei 20 Spieltagen, nach der Entwicklungsneigung des Klubs; ehrgeizige (Ambition ab 8) und abstiegsbedrohte Klubs einen weniger. Fällig ist ein Talent, solange es hinter dem Plan liegt. Gezählt wird aus dem Trainingsverlauf, also aus gebuchten Spieltagen.
- **Was es kosten darf** (Eignungsverlust gegenüber dem Ersetzten): 12 % ohne Anlass, 30 % bei müdem oder angeschlagenem Stammspieler, 35 % bei klarem Duell oder entschiedener Saison, dazu 15 Punkte je fehlendem Einsatz hinter dem Plan. Ehrgeizige und abstiegsbedrohte Klubs nehmen nur 60 % davon hin. Es gewinnt der billigste Platz (Verlust mal Gewicht der Disziplin).
- **Talent muss fit sein:** nicht verletzt, Erschöpfung höchstens 40, Verletzungsrisiko unter 12 %.
- **Klares Duell:** der eigene Schnitt liegt außerhalb der Spanne, die ein Mensch mit dem Scouting dieses Klubs für den Gegner sähe. In den Vierergruppen-Disziplinen gibt es das nicht.
- **Entschiedene Saison:** letztes Viertel, weder vorn noch nah an einer Auf- oder Abstiegszone.
