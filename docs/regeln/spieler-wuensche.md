# Wünsche am Verhandlungstisch (Stempel `spielerWuensche`, 29.12.)

**Nur neue Spiele** (29.12.): laufende Spiele bekommen keinen Stempel und bleiben unverändert.

Rückweg `OLY_SPIELER_WUENSCHE=alt`. Neues Spiel ab Saison 1, laufender Stand ab dem nächsten Saisonwechsel. Nur Verlängerung.

Chris, 29.12.: „wenn du auf sie eingehst. Oder vielleicht sagt sie, ja, ich will auf jeden Fall frontloaded, ich brauche jetzt die Kohle und
mindestens einen 3-Season-Vertrag und dafür wird dann der Vertrag dann auch um x% günstiger.“

- Je Spieler 2 bis 3 Wünsche nach Alter, Charakter und Lage, jeder mit Haken. Nur Wünsche, die man am Tisch erfüllen **und** ablehnen kann
  (keine Laufzeit, die ohnehin gesperrt ist; „Titelchance“ wird nicht gezogen).
- Alle zusammen 12 bis 22 %, etwa jeder Zehnte bis 30 %; Stars 10,5 bis 14 %; Unzufriedene (keine Stars) die Hälfte.
- „Will unbedingt bleiben“ (aus dem Gehaltsnachlass) kommt obendrauf; Stars mit mehr als 2 Saisons davon 55 %; Unzufriedene nichts Neues.
- Untergrenze: Bleibewille und Wünsche drücken nie unter 80 % des heutigen Gehalts, außer die Karriere geht abwärts („lässt nach“). Verlangt er
  ohne jeden Nachlass schon weniger, kommen höchstens 10 % dazu (gilt für alle, auch Ältere).
- Niemand wird teurer als ohne Nachlass. KI und delegierte Verträge, die den Nachlass schon hatten, zahlen dort mehr, wo er unter die Untergrenze ging. Was schon als Abschlag in der Forderung steckte, zählt nicht doppelt.
- Die KI nutzt dieselben Wünsche; „Geld vorne“ nur, wenn die eigene Kasse (ohne Kredit) es trägt.

Rechnung `lib/contracts/spieler-wuensche.ts`, Anschluss `-spielstand.ts`, Tisch-Texte `-ansicht.ts`, angewendet in
`contract-negotiation-preview.ts`. Tests `tests/spieler-wuensche*.test.ts`. Bilder `/mnt/project-files/abnahme/wuensche-29-12/`.
