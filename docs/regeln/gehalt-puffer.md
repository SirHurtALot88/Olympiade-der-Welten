# Gehalt aus dem Puffer (Stempel `gehaltPuffer`, 22.12.)

**Chris, 22.12. (wörtlich):** „Sind die kassen zu doll im plus? Inflation? Die sollen ja auch geld ausgeben können also es darf ja sein dass wie du meintest mal 130% drin ist aber im Schnitt wäre es ja zu hoch. Aber immer drunter heißt ja auch horten weißt du? Wir brauchen da den sweet spot“
**Chris, 22.12.:** „Ich will das dann nicht künstlich limitieren, weil wir haben ja schon sowas wie die Notreserve.“ und „Es geht doch nur ums aktuelle Jahr. Das Budget gilt immer fürs aktuelle Jahr.“
**Chris, 22.12.:** „Neue Spieler kaufen, ja, aber Vertragslose holen oder eigene verlängern darf davon niemals geblockt sein.“

## Regel (KI-Klubs und Ausland, ab Saison 2)
1. **Keine Prozentgrenze.** Die festen Polster-Anteile (15/33/50 %) und die Verdopplungs-Grenze der Gehaltsquote fallen weg. Ein Kauf muss Ablöse plus das Gehalt **dieses Jahres** über den festen Einnahmen aus dem Geld über der Rücklage bezahlen. Jede Saison rechnet neu. **Von diesem Kaufgeld gehen Kreditraten und Gebäudeunterhalt dieser Saison ab** (gebucht plus offen), sonst kauft ein Klub mit Notkredit, als hätte er keine Raten (Papierprüfung 22.12.). Nur bei Käufen mit Ablöse von einem Klub, nie bei Vertragslosen oder Verlängerungen (`abloeseGrenze`). Im Ausland gilt dasselbe, sobald es dort Kredite gibt (eigener PR).
2. **Die Mehrjahres-Prüfung `kaufHaltbar` entfällt** in neuen Spielen für alle Klubs (auch für den Menschen; das erste Jahr deckt sein Vorstandsrahmen). Spätere Jahre übernimmt ein künftiger Saisonplaner.
3. **Vertragslose und Verlängerungen** dürfen an Rücklage oder Puffer nie scheitern (Verlängerungen und Vorstand: Stempel `kaderSicherung`, eigener PR). Das KI-Auffüllen (`draft-adapter.ts`) prüft für KI-Klubs mit dieser Regel nichts Zusätzliches.
4. **Volle KI-Klubs tauschen.** Ein voller Klub darf für einen mindestens 15 % wertvolleren Spieler eines anderen Klubs bieten und gibt dabei einen eigenen ab (nicht die besten sechs), nur direkt von Klub zu Klub, nie über den freien Markt.
5. **Ausland gleich:** Kauf mit Ablöse (Angebote, Handel, Weitervermittlung) nach derselben Rechnung mit der Auslands-Rücklage (25 %). Bei Vereinslosen kommt das Geld über der Rücklage nur als Spielraum dazu (nie enger), beim Aufrüsten die ganze freie Kasse statt der halben.
6. **Verlängern im Ausland ohne Sperre** (die feste Grenze von etwa 108 % fällt weg). Der Klub wählt nur noch aus, die Wertvollsten zuerst: Kern (beste acht), alles bis zum Mindestkader 12 und jeder Vertrag bis zum Kaderschnitt geht immer; nur ein teurer Bankspieler läuft aus, wenn das Gehalt dieses Jahres nicht mehr aus Rahmen und freiem Geld bezahlbar wäre. Die bisherige Zufalls-Auswahl (gute fast immer, zu teure und schwache meist nicht) bleibt davor.

**Bewusste Abweichung** von „für Mensch und KI gleich“: der Puffer-Teil (Punkt 1 und 4) gilt nur für die KI, der Vorstandsrahmen des Menschen bleibt (PM 22.12.).

## Stempel
`seasonState.gehaltPuffer`, **nur neue Spiele** (Marke `ursprung: "neu"`), Rückweg `OLY_GEHALT_PUFFER=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `gehaltPufferAktivFuer(gameState)` bzw. `gehaltPufferTeam(gameState, teamId)` (`lib/resolve/gehalt-puffer.ts`). Tests: `tests/gehalt-puffer.test.ts`.

## Nicht gemessen
Kein Saisonlauf und kein Wirtschafts-Benchmark: der PM gibt einen gemeinsamen Test frei, sobald alle Änderungen der Nacht zusammen sind. Zu messen: Gehalt zu festen Einnahmen, Kasse, Direktwechsel, Notkredite, Kasse unter 0, Kader unter 11, Kasse in Aurelien.
