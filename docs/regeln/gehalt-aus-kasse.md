# Gehalt aus der Kasse (Stempel `gehaltAusKasse`)

Chris, 23.12.:

> „Wenn man schon einen Sponsor gepickt hat und weiß, was die Saison rauskommt, dass bis zu 50% von dem Cash-Puffer, nicht die Cash-Reserve, sondern das, was man dann noch zusätzlich irgendwie an Cash hat, dass man das noch zusätzlich als Gehaltsbudget irgendwie nutzen darf.“

Sein Beispiel: 66 C Kasse, 20 C Rücklage, 46 C übrig, bis zu 23 C mehr Gehalt.

## Regel

- Gilt, sobald der Sponsor der Saison gewählt ist, bis zur Saisonabrechnung. Jede Abfrage rechnet neu, nichts wird gespeichert.
- Zuschlag aufs Gehaltsbudget = höchstens die **Hälfte** der übrigen Kasse (`GEHALT_AUS_KASSE_ANTEIL`).
- **Übrig** = Kasse minus Rücklage und Gehaltspuffer minus schon Verplantes: Gehaltsbudget über den festen Einnahmen, Gebäude-Unterhalt, Kreditraten, offene Ablöse-Raten, Apron-Abgabe. Das ist strenger als das Beispiel oben, damit kein Klub ins Minus rutscht.
- Löst das Mehrgehalt Apron-Abgabe aus, kommt sie aus derselben Hälfte.
- **Jeder Coin nur einmal:** eine Ablöse senkt den Zuschlag, belegtes Gehalt senkt das freie Ablöse- und Baugeld. Wer den Zuschlag genutzt und danach gekauft hat, wird nicht rückwirkend „über Budget“ (ab Saison 2; Draft-Käufe zählen nicht mit).
- Gehälter, die schon vorher über dem Budget lagen, werden nur bis zur Hälfte gedeckt. Die Kasse, die sie kosten, steht trotzdem nicht für Ablösen bereit. Darum kann das freie Ablösegeld bei solchen Klubs **sinken**.
- **Folgejahre:** ein Vertrag über mehrere Jahre, der nur dank des Zuschlags passt, geht nur, wenn die weiterlaufenden Gehälter plus das neue aus den festen Einnahmen tragbar sind. Einjahresverträge brauchen das nicht. Mit `kaderSicherung` sperrt das Verlängerungen weiterhin nie.
- Nächste-Saison-Rechnungen (KI-Verlängern, Vorvertrag) lassen den Zuschlag weg.
- Mensch und KI rechnen in derselben Funktion. Klubs mit Gehaltspuffer (`gehalt-puffer`, KI ab Saison 2) dürfen schon heute die ganze freie Kasse ins Gehalt nehmen; für sie ändert sich nichts.
- Nicht im Startdraft, nicht bei freiwilligem Sparkurs.

## Stellen

| Was | Datei |
|---|---|
| Rechnung | `lib/finance/gehalt-aus-kasse.ts` |
| Zahlen aus dem Spielstand, Kaufsperre, Planer | `lib/finance/vorstand-budgetfreigabe.ts` |
| Stempel | `lib/resolve/gehalt-aus-kasse.ts` |
| Anzeige | Finanzen › Budgets, Office › Budget, Budget-Gespräch; Satz in `lib/finance/gehaltsgeld.ts` |
| Tests | `tests/gehalt-aus-kasse.test.ts`, `tests/gehalt-aus-kasse-stempel.test.ts` |

## Schalter

`OLY_GEHALT_AUS_KASSE` (nur Server, `deploy/hetzner/.env`):

- nicht gesetzt: nur neue Spiele.
- `alle`: auch laufende Spiele, ab dem nächsten gewerteten Spieltag. So wird die Regel später eingeschaltet.
- `alt`: Rückweg ab dem nächsten gewerteten Spieltag. `alt-sofort` / `aus-sofort`: sofort.

## Nachgerechnet (23.12., kein Saisonlauf)

Saisonstart Saison 2 eines Laufs vom 22.12.: 10 Menschen-Vorstand-Klubs bekommen 9 bis 18 C mehr Gehaltsbudget, kein KI-Klub ändert sich, kein Klub fiele bei voller Nutzung unter 0. Mitten in Saison 1 (alter Stand, Regel erzwungen) ändern sich 25 Klubs. Ob die KI das Geld auch ausgibt, ist nicht gemessen.
