# Angebote über die Saison verteilt (Stempel `angebotsStreuung`)

PM-Auftrag nach Chris, 22.12. Bisher gab es Klub-Angebote nur in den zwei Fenstern. Jetzt schaut sich an jedem Spieltag außerhalb eines Fensters ein wechselnder Teil der KI-Klubs um. Geeinigt wird sofort, gewechselt im nächsten Fenster. Nur neue Spiele; Rückweg `OLY_ANGEBOTS_STREUUNG=alt`, Notbremse `alt-sofort`.

- Code: `lib/ai/angebots-streuung.ts`, Menge in `STREUUNG`: 5 Klubs je Spieltag, 10 in den letzten drei Spieltagen vor Saisonmitte und Saisonende, je Klub höchstens ein Gebot. Wer noch ein Geschäft offen oder zugesagt hat, setzt aus.
- Jeder Versuch steht mit Spieltag und Ausgang in `seasonState.angebotVersuche` (wird nicht gekappt).
- Probe `scripts/probe-angebots-streuung.ts` (Lauf A, Winter S1, mit Verkäufer-Wichtigkeit): 19 Versuche an Spieltag 2 bis 10, davon 15 zugesagt und 4 abgelehnt; im Fenster 81 statt 72 Direktwechsel. Je Spieltag rund 4 Sekunden Rechenzeit in der Cloud. Zweite Saisonhälfte und Saisonlauf nicht gemessen.
