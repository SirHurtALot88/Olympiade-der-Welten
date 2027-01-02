# Kreditgeld ist frei für Transfers und Gebäude (01.01.)

> Chris (01.01.): „moment also hab ich nen kredit genommen und den puffer aufgefüllt? das solll nicht so sein -> kredit soll nutzhbar sein für transfers etc. der puffer wird mit
> einkommen aus der GuV gefüllt“ und „kredite müssen auch wirklihc in die budgets einfließen und trasnferbudget kann ja auch für gebäude ggenutzt werden!“

## Regel

- Ein **neuer Kredit** ist ein eigener Posten: zu 100 % frei für Ablösen, Handgeld und Gebäude, ohne Vorstandsquote, Rücklage oder früheren Überzug. Gilt auch im laufenden Spiel, für Mensch und KI.
- **Zuerst verbraucht:** jede Ablöse und jeder Bau ab Aufnahme zehrt den Posten auf, bevor der normale Topf belastet wird. Nichts zählt doppelt; Unverbrauchtes bleibt über den Saisonwechsel frei.
- Ein früherer Überzug bleibt stehen und baut sich nur aus Überschüssen ab. Raten und Zinsen zahlt das laufende Einkommen.
- Das **Gehaltsbudget steigt nicht**, auch das Gehalts-Polster wird nie aus dem Kredit bezahlt. Die Kredithöhe bleibt an die Einnahmen gebunden.
- Mehr als in der Kasse liegt, ist nie frei: ist die Kasse im Minus, deckt der Kredit zuerst das Minus (Käufe brauchen echtes Geld).
- Vorzeitig zurückgezahlt ist der noch freie Teil weg.
- **Keinen Posten** haben Saison-, Not- und Auffüll-Kredite (`saison-kredit.md`) sowie alle Kredite von vor der Regel.

## Rückweg und Code

`OLY_KREDIT_GELD=alt` (neue Kredite wie früher), `alt-sofort` (auch vorhandene Posten aus). Marke am Kredit `LoanRecord.kreditGeld`, Rechnung `lib/finance/kredit-geld.ts`,
Einbau in `lib/finance/vorstand-budgetfreigabe.ts` (`investition.kredit`).
