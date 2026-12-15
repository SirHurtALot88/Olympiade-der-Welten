# Steckbrief: Dreck, Schiedsrichter, Strafen, Doping

## Ziel
Das Dreck-System: Schiedsrichter als Charaktere, Fouls mit Folgen, Verletzungen im Verhältnis zur Sportart, Revanche, Liga-Strafen, Doping und Bestechung. Fair ist eine echte Strategie. Heute **gibt es davon noch nichts** (Stand Bibel 12.12.); es wird als Konzept ausgearbeitet.

## Bibel-Leitplanken
- „Dreck-System“ komplett; „Jede Disziplin muss bestehen“ Punkt 2 und 5.
- „Manager, Eingriffe, KI“: Die KI nutzt alle Features wie der Mensch (auch Doping und Bestechung), mit Risiko.
- „Spieler und Stars“: Wohl der Spieler (Verletzungsangst).

## Chris-Entscheidungen
- 09.12.: Schiedsrichter überall, auch beim Wettessen. Strafen: Verwarnung, Zeitstrafe, höchstens Platzverweis. **Kein Punktabzug in der Disziplin**, bisherige Leistung zählt weiter.
- 09.12.: Schiedsrichter sind Charaktere (streng, blind, bestechlich), vorbereitete Auswahl wie bei den GMs, in der Einsatzliste vorher sichtbar. Eine Schiedsrichter-Figur braucht Chris' Freigabe.
- 09.12.: **Liga-Strafen sind etwas anderes als Vorstands-Strafen.** Die Liga darf Geldstrafen (Team, Spieler) und Sperren verhängen; Punktabzug in der Tabelle höchstens bei Wiederholungstätern. Der Vorstand straft nie mit Geld. Der Unterschied muss in `docs/regeln/wirtschaft.md` stehen.
- 09.12.: Doping im Training (schneller entwickeln, mehr Verletzungen, Langzeitrisiko) und am Spieltag (Schub); Kontrollen zufällig, Top-Teams etwas häufiger, kein Freifahrtschein für Schwache; aufgeflogene Fälle sind offizielle News mit Strafen.
- 09.12.: Bestechung von Schiedsrichtern denkbar, nicht jeder ist bestechlich, immer mit Risiko.
- 09.12.: Verletzungen brauchen Angreifer und Verteidiger (auch der Angreifer kann sich verletzen), auch ohne Gegnereinwirkung; über alle Disziplinen im Verhältnis. Ziel ein Team etwa alle 3 bis 5 Spieltage, Ausdauer-Verletzungen eingerechnet. **+0,5 PP** für das Verletzen eines Gegners (ersetzt die Mutatorpunkte).
- 09.12.: Revanche „mega gut“: Reaktion nach Charakter von Opfer und Täter (kontern, verzeihen, nachlegen), im Log und im Kommentar.
- Bestehende Regel: Verletzt heißt nicht einsetzbar (`wertung-spieler.md`).

## Stand
Schiedsrichter-Charaktere, Liga-Strafen, Doping, Bestechung: **nicht gebaut**. Verletzungen entscheiden noch nach Eignungsdifferenz, nicht per Simulation. Gesamt-Verletzungsrate vor den Kontakt-Verletzungen messen: **offen**. Teamwerte für Manieren (Fairness): fehlende Werte Chris vorschlagen.

**15.12.:** Schiri-Kern gebaut (`lib/resolve/schiri-kern.ts`, Stempel `schiriRegel`, Standard aus, wertungsneutral), Doku `docs/design/schiri-kern-15-12.md`; noch nicht in Zeitfahren/TDM angedockt.

## Offene Aufgaben
1. Konzept (Fable, Mockup und Erklärung): Schiedsrichter-Auswahl, Strafenkatalog, Liga-Strafen, Doping, Bestechung, Revanche. Danach Chris' „bau das“.
2. Liga-Strafen in `docs/regeln/wirtschaft.md` von Vorstands-Strafen abgrenzen.
3. Schiedsrichter in die Einsatzliste (wer pfeift, wie er drauf ist).
4. Kontakt- und Verletzungsmechanik hängt am Kern (`kern-kampf-kontakt.md`).

## Wichtige Dateien und Regeln
- `docs/design/spiel-bibel.md`, `docs/design/spiel-bibel-interview.md` (Block 4)
- `docs/regeln/wirtschaft.md`, `docs/regeln/wertung-spieler.md`
- `lib/rivalries/team-rivalries.ts` (Rivalitätenmatrix −5 bis +5)

## Was ein Agent hier NIE tun darf
- Liga-Strafen mit Vorstands-Strafen verwechseln; den Vorstand Geld strafen lassen.
- Punktabzug in der Disziplin oder Permatod einführen.
- Eine Schiedsrichter-Figur ohne Chris' Freigabe bestellen.
- Doping oder Bestechung ohne Kontrollrisiko und Folgen bauen.
- Den Live-Spielstand ohne Regel-Stempel berühren.
