# Sommergeld (Stempel `sommerGeld`, 27.12., Paket KM2)

**Chris, 27.12., wörtlich:** „Ja, dass das neue Budget erst in die Preseason kommt, finde ich schlecht. Und das ist auch nicht sonderlich realistisch, weil die Abschlusszahlungen für die Boni etc. werden ja am Ende der Saison verrechnet. Also sollte das eigentlich schon am Ende der Season in einem der Schritte passieren. Weil dann hat man ja auch wieder Geld, um zu handeln. Und wie viel man bekommt, steht ja eigentlich auch schon fest, weil das Geld, was reinkommt, wird ja mit dem Satz verrechnet, den der Vorstand freigegeben hat, sagen wir dann 100%. Da werden dann auch keine Cash-Puffer oder so berücksichtigt. Die werden dann wiederum erst berücksichtigt, wenn die neue Season beginnt und der Vorstand sagt, ja okay, ich gebe davon zum Beispiel noch was frei. Oder nee, wir müssen da doch noch mehr sparen.“

## Regel

- **Wann:** mit der Saisonabrechnung (Postseason Woche 1) bekommt jedes Menschen-Team einen Sommer-Topf. Es bewegt sich kein Geld, die Geldregel beider Ligen bleibt unberührt.
- **Wie viel:** Ergebnis der Abrechnung (Kasse nachher minus vorher, ohne Kredite) × Satz des Vorstands, **ohne Rücklage, ohne Puffer**, plus das unverbrauchte Transferbudget der Saison samt freigegebenem Anteil aus Verkäufen. Nie mehr als auf dem Konto liegt; ein Minus aus der Abrechnung geht zuerst vom Rest ab.
- **Gezeigt = gebucht:** der Topf liegt in `seasonState.sommerGeldToepfe[teamId]`; „ausgegeben“ rechnet der Budgetstand laufend aus dem Buchungsverlauf (nur was seit dem Anlegen dazukam). `kaufRahmen` liest ihn, damit gilt er für Anzeige, Angebote und Kaufsperre gleich.
- **Kaufen ab Woche 2** läuft über die vorhandenen Wege: Einigung mit Vertragslosen (`kauf-zusage.md`) und Angebote an Klubs (Geld fließt mit der Bestätigung, `transfer-geld-sofort.md`). Der Spieler kommt zum Saisonwechsel.
- **Neue Saison:** der Topf trägt die alte Saison-Kennung und verfällt. Der Vorstand rechnet wieder mit Rücklage und Satz auf das, was noch da ist. Ausgegebenes wird nie zurückgeholt.
- **KI-Klubs** kaufen wie bisher in der Preseason (Sommer-Runden kommen mit Paket K4). Wer Transfers delegiert, hat keinen Topf.

## Teil 2: die zwei Seiten und sein Urteil

- **Postseason Woche 2** zeigt mit Topf die Geld-Seite: links die Buchungen der Abrechnung (`posten` im Topf), in der Mitte „Zum Einkaufen“. Der große Abend liegt wie bisher darüber.
- **Preseason Woche 1 („Woche 4“):** beim Saisonwechsel fällt der Vorstand je Menschen-Team ein Urteil (`seasonState.sommerUrteile`, `lib/finance/sommer-urteil.ts`).
  - **Sparen:** Kasse unter der halben Notreserve oder Gehälter über 105 % der ersten Apron-Linie. „Zusagen“ (Gehälter bis Deadline Day senken) lässt das freie Budget ganz, „Verhandeln“ (Platz versprechen) zwei Drittel, „Ablehnen“ ein Drittel ohne Zusage bei Vertrauen −0,15. Ohne Antwort gilt genau „Ablehnen“ (am Deadline Day gebucht).
  - **Etwas drauf:** nach Budget liegt noch mindestens eine Notreserve extra auf dem Konto. Bis zu ein Viertel mehr, wahlweise ins Gehalt.
  - **So bleibt es:** sonst. Mit Platz-Versprechen bis zu ein Fünftel mehr.
- **Nie rückwirkend, nie unter null, keine Geldstrafe, nur bis zum Winter** (Spieltag 10). Unter dem Kader-Minimum kürzt er nicht.
- **Vertrauen:** Gehaltszusage ±0,30 (geprüft am Deadline Day), Platz-Versprechen +0,30 / −0,50 (Saisonende), Ablehnen −0,30.

## Technik

- Stempel `seasonState.sommerGeld` (`lib/resolve/sommer-geld.ts`), **nur neue Spiele**, Rückweg `OLY_SOMMER_GELD=alt`, Notbremse `alt-sofort`.
- Anlegen: `lib/finance/sommer-geld.ts` `legeSommerGeldAn`, gerufen in `cash-prize-apply-service.ts` (einzige Stelle, die am Saisonende bucht, also für alle Knöpfe gleich).
- Lesen: `lib/finance/sommer-geld-lesen.ts`; Rechnung in `vorstand-budgetfreigabe.ts`.
- Gehaltstopf, Kadergrenze und Vertragsregeln bleiben wie bisher.
- Tests: `tests/sommer-geld.test.ts`, `tests/sommer-geld-stempel.test.ts`, `tests/sommer-urteil.test.ts`.
