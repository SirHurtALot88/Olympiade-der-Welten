# Wünsche am Verhandlungstisch (Stempel `spielerWuensche`, 29.12.)

**Zwischenstand, angehalten am 29.12.** bis zum Gesamtkonzept Geld, Verträge, Potenzial. Rückweg `OLY_SPIELER_WUENSCHE=alt`.

Chris, 29.12.: „wenn du auf sie eingehst. Oder vielleicht sagt sie, ja, ich will auf jeden Fall frontloaded, ich brauche jetzt die Kohle und
mindestens einen 3-Season-Vertrag und dafür wird dann der Vertrag dann auch um x% günstiger.“

Nur Verlängerung. Rechnung `lib/contracts/spieler-wuensche.ts`, Anschluss `spieler-wuensche-spielstand.ts`, angewendet in
`contract-negotiation-preview.ts`. Die Wünsche ersetzen die pauschalen Wunsch-Zu- und Abschläge zu Laufzeit und Form; „Will unbedingt
bleiben“ senkt die Forderung selbst (auch bei Stars, nicht bei Unzufriedenen).

Offen: Oberfläche am Tisch, eigene Tests der Rechnung, Doku der Zahlen, `pruefe-saisonwechsel-stempel.ts` nicht gelaufen.
Bekannter Fehler: „Höchstens 2 Saisons“ kann seiner Mindestlaufzeit widersprechen, dann wird es mit allen Wünschen teurer statt billiger.
