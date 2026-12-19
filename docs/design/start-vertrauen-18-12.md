# Start-Vertrauen 5 für alle (18.12.)

Chris, 18.12.: „ok revidieren dann hatte ich das falsch verstanden - alle starten mit 5“.
Vorher (Entscheidung 22.11., `budget-gespraech-s1-22-11.md`): Start mit dem Vertrauen aus der Team-Tabelle (1,7 bis 9,0). Mayhem Mavericks: 3,0, Vorstand gab 80 % frei, 134 C blieben im Live-Stand gesperrt (Startkasse 447 C: 31,7 Rücklage, 83,1 Quote, 10 Umschichtung, dazu 9 C Gewinn).
Jetzt: Stempel `seasonState.startVertrauen` (`lib/resolve/start-vertrauen.ts`, `startVertrauenNeutralFuer`), Rückweg `OLY_START_VERTRAUEN=alt`. Neues Spiel ab Saison 1; ein laufender Spielstand behält sein Startvertrauen (gilt nur in Saison 1).
Wirkt an zwei Stellen: `startVertrauenAusIdentitaet` (Quote vor dem ersten gespeicherten Wert) und der Start der Vorstandswerte in `team-season-objectives-service.ts` (neutral 5 statt Identität). Das Tabellen-Vertrauen bleibt als Charakterzug der KI unberührt.
Probe: neues Spiel mit `scripts/pruefe-saisonwechsel-stempel.ts neu` (Cloud-Kopie): alle 32 Teams v5, 31 Teams 90 % und H-R 100 %, M-M gab 383 C aus (im alten Stand 311) und hat 64 C Kasse. Keine Messläufe über Saisons.
