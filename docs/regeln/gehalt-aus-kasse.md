# Gehalt aus der Kasse (Stempel `gehaltAusKasse`)

Chris, 23.12.:

> „Wenn man schon einen Sponsor gepickt hat und weiß, was die Saison rauskommt, dass bis zu 50% von dem Cash-Puffer, nicht die Cash-Reserve, sondern das, was man dann noch zusätzlich irgendwie an Cash hat, dass man das noch zusätzlich als Gehaltsbudget irgendwie nutzen darf.“

Sein Beispiel: 66 C Kasse, 20 C Rücklage, 46 C übrig, bis zu 23 C mehr Gehalt.

Koordinator-Vorgabe 23.12. (Weg A): „Die Reserve hält immer („20 muss ich behalten“), gerechnet nur mit sicherem Geld, Apron-Abgabe eingerechnet.“ Der Betrag kommt **zusätzlich zum heutigen Gehalt**, auch wenn das Budget schon überzogen ist.

## Regel

- Gilt, sobald der Sponsor der Saison gewählt ist, bis zur Saisonabrechnung. Jede Abfrage rechnet neu, nichts wird gespeichert.
- **Übrig** = Kasse minus Rücklage und Gehaltspuffer minus alles sonst Verplante: heutige Gehälter samt Apron-Abgabe, soweit sie über den **sicheren Einnahmen** liegen, Gebäude-Unterhalt, Kreditraten, offene Ablöse-Raten, Abfindungsraten, Rang-Abschlag des Sponsors. Sicher sind TV, Sponsor-Garantie, Tickets, Marketing und Gebäude; Prämien und Ziel-Boni zählen nicht. Einnahmen über den Gehältern vergrößern das Übrige nicht.
- **Betrag** = neues Gehalt, das samt zusätzlicher Apron-Abgabe die **Hälfte** des Übrigen kostet (`GEHALT_AUS_KASSE_ANTEIL`).
- **Freies Gehalt = das Größere** aus dem bisherigen freien Rest (samt Kaderplatz-Geld) und dem Betrag minus den neuen Verträgen. Kein Klub bekommt weniger als ohne die Regel.
- Das gezeigte Gehaltsbudget trägt dann auch Gehälter, die schon über dem Vorstandsbudget liegen: kein rotes Minus, kein „keine Käufe“, sondern „X C frei, aus der Kasse“.
- **Einmal je Transferfenster:** neue Gehälter seit der Sponsorwahl (im Mittelfenster: seit dessen Beginn) werden vom Betrag abgezogen. In einem nachträglich eingeschalteten Spiel zählt erst ab dem Einschalten (`seit` im Stempel). Draft-Picks zählen nicht.
- **Freies Ablösegeld** sinkt erst, wenn neue Verträge, die ohne den Betrag nicht gingen, ihn wirklich nutzen, und nur so weit, wie die Kasse nicht beides trägt („wahlweise“). Vertragslose und Verlängerungen, die mit `kaderSicherung` ohnehin gehen, zählen beim Betrag mit, senken die Ablöse aber nie. Unter dem Pflichtkader wird nie gekürzt.
- Wer den Betrag genutzt und danach eine Ablöse gezahlt hat, wird nicht rückwirkend „über Budget“ (ab Saison 2; Draft-Käufe zählen nicht mit).
- **Folgejahre:** ein Vertrag über mehrere Jahre, der nur dank des Betrags passt, geht nur, wenn die weiterlaufenden Gehälter plus das neue aus den festen Einnahmen tragbar sind. Mit `kaderSicherung` sperrt das Verlängerungen weiterhin nie.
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

`OLY_GEHALT_AUS_KASSE` (nur Server). **Auf dem Server steht in der compose-Datei `alle`** (23.12., damit niemand etwas eintragen muss): laufende Spiele bekommen die Regel nach dem Ausrollen beim nächsten Laden. Der Code-Standard ohne die Variable bleibt „nur neue Spiele“. Abweichen geht über `deploy/hetzner/.env`, dann `oly-app` neu starten:

- leer oder `alle`: auch laufende Spiele. Der Spielstand merkt sich das (`seit`); die Regel bleibt an, auch wenn `alle` später wegfällt. Sind alle Spieltage gewertet, greift sie erst mit der neuen Saison.
- `neu`: nur neue (und schon eingeschaltete) Spiele.
- `alt`: Rückweg ab dem nächsten gewerteten Spieltag. `alt-sofort` / `aus-sofort`: sofort.

Nachgestellt am 23.12.: ein ohne die Regel angelegter Stand vor Spieltag 1 hat sie nach dem Laden mit `alle` und behält sie nach Speichern und Neuladen ohne die Variable.

## Nachgerechnet (23.12., kein Saisonlauf)

An zwei Ständen eines Laufs vom 22.12.: Saisonstart S2 bekommen 7 Klubs (alle mit Menschen-Vorstand) mehr freies Gehalt, Ende S1 19 (15 davon KI). Weniger freies Gehalt oder weniger freie Ablöse beim Einschalten: keiner. Nach voller Nutzung bleibt die prognostizierte Kasse am Saisonende bei allen nutzenden Klubs über der Rücklage. Ob die KI das Geld auch ausgibt, ist nicht gemessen.
