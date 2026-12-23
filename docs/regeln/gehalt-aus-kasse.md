# Gehalt aus der Kasse (Stempel `gehaltAusKasse`)

Chris, 23.12.:

> „Wenn man schon einen Sponsor gepickt hat und weiß, was die Saison rauskommt, dass bis zu 50% von dem Cash-Puffer, nicht die Cash-Reserve, sondern das, was man dann noch zusätzlich irgendwie an Cash hat, dass man das noch zusätzlich als Gehaltsbudget irgendwie nutzen darf.“

Sein Beispiel: 66 C Kasse, 20 C Rücklage, 46 C übrig, bis zu 23 C mehr Gehalt.

## Regel

- Gilt, sobald der Sponsor der Saison gewählt ist, bis zur Saisonabrechnung. Jede Abfrage rechnet neu, nichts wird gespeichert.
- Zuschlag aufs Gehaltsbudget = höchstens die **Hälfte** der übrigen Kasse (`GEHALT_AUS_KASSE_ANTEIL`).
- **Übrig** = Kasse minus Rücklage und Gehaltspuffer minus schon Verplantes: Gehaltsbudget über den festen Einnahmen, Gebäude-Unterhalt, Kreditraten, offene Ablöse-Raten, Apron-Abgabe. Das ist strenger als das Beispiel oben, damit kein Klub ins Minus rutscht.
- Löst das Mehrgehalt Apron-Abgabe aus, kommt sie aus derselben Hälfte.
- **Kein Klub verliert durch die Regel** (Koordinator-Vorgabe zu Chris' „mehr Spielraum“): Ablöse- und Gehaltsanzeige dürfen denselben Coin als **wahlweise** zeigen, ausgegeben werden kann er nur einmal. Das freie Ablösegeld sinkt erst, wenn **neue** Verträge oder Verlängerungen den Spielraum wirklich nutzen, und nur so weit, wie die Kasse nicht beides trägt. Gehälter, die vorher schon über dem Budget lagen, senken es nie. Unter dem Pflichtkader wird nie gekürzt.
- **Neu** sind Verträge seit der Sponsorwahl dieser Saison, in einem nachträglich eingeschalteten Spiel erst seit dem Einschalten (`seit` im Stempel). Draft-Picks zählen nicht.
- Eine Ablöse senkt umgekehrt den Zuschlag. Wer den Zuschlag genutzt und danach gekauft hat, wird nicht rückwirkend „über Budget“ (ab Saison 2; Draft-Käufe zählen nicht mit).
- Gehälter, die schon vorher über dem Budget lagen, werden nur bis zur Hälfte gedeckt.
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

An zwei Ständen eines Laufs vom 22.12. (Saisonstart S2, Mitte S1): beim Einschalten verliert kein Klub freies Ablösegeld; nutzt ein Klub den neuen Gehaltsraum ganz, bleibt Gehaltskosten plus Ablöse innerhalb der freien Kasse bzw. des vorherigen Ablöse-Topfs. Am Saisonstart S2 bekommen 10 Klubs mit Menschen-Vorstand mehr Gehaltsbudget, kein KI-Klub ändert sich. Ob die KI das Geld auch ausgibt, ist nicht gemessen.
