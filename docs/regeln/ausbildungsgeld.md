# Ausbildungsgeld (PAUSIERT, 29.12.)

Stand: nur das Stempel-Gerüst (`lib/resolve/ausbildungsgeld.ts`, `seasonState.ausbildungsgeld`), nirgends eingehängt, ohne Wirkung.
Angehalten vom Koordinator nach der Nachrechnung; Chris entscheidet, ob es ganz wegbleibt.

## Auftrag (Chris 29.12.: „Ja, Ausbildungsgeld ist auch okay“)
Spieler bis 23 wechselt nach Vertragsende ablösefrei: neuer Klub zahlt dem alten 15 % vom Marktwert, nur nach fairem Verlängerungsangebot.
Mensch und KI, Ausland in beide Richtungen, nur neue Spiele, Rückweg `OLY_AUSBILDUNGSGELD=alt`.

## Nachrechnung an „abnahme-mit-wochen“ (5 Saisons, Obergrenze, faires Angebot nur angenähert)
67 Verträge bis 23 ausgelaufen, 32 wieder beim alten Klub, 21 zu einem anderen unserer Klubs. Höchstens 4,2 Fälle und 18 C je Saison
(Median 3,7 C, Maximum 10,6 C). 13 Klubs gewinnen (bis +15 C in 5 Jahren), 12 verlieren (bis −18 C). Unteres Viertel netto −9 C.
Wechsel zum oder vom Ausland: keiner zählbar.

## Entwurf für eine Wiederaufnahme
- Faires Angebot: mindestens 90 % der Forderung. Erfassen am Spielertisch (`spielerTischBieten`), bei KI im Saisonende-Tick
  (Klub wollte verlängern und hatte die Kasse) und bei abgelehnten KI-Verlängerungen (in der Saison, vor Vorvertrag).
- Anspruch beim Vertragsende (Tick, Vorvertrag, Freigabe eines ausgelaufenen Vertrags), Betrag auf den Marktwert dieses Tages festgeschrieben.
- Frist: entfällt zur Saisonmitte nach dem Vertragsende, damit kein junger Vertragsloser hängen bleibt.
- Kein Hin und Her: je Spieler und Klubpaar höchstens einmal; Rückkehr zum alten Klub löscht den Anspruch.
- Bezahlen: Sperre in der Kaufvorschau neben dem Handgeld (`transfermarkt-local-service`, dort laufen Mensch und KI durch), eine
  gemeinsame Abrechnung für alle Wege, Buchung als `klubZahlungen` (neue Art `ausbildungsgeld`, Kontoauszug und Vorstands-Topf).
- Ausland: `schattenJahresabschluss` liefert mit `absagen` die Spieler, die ein Auslandsklub halten wollte.
