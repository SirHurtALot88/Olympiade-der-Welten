# Verhandlungstisch: das Vorstandsgespräch zum Zusammenstellen (Chris, 24.12.)

Stempel `seasonState.verhandlungstisch` (Modul `lib/resolve/verhandlungstisch.ts`, Abfrage nur `verhandlungstischAktivFuer`), **nur neue Spiele**, Rückweg `OLY_VERHANDLUNGSTISCH=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Am Tisch wird nur verhandelt, wenn auch die Budget-Hebel und die neue Verhandlung gelten (`verhandlungstischGilt`).

## Chris' Wortlaut (24.12.)

- „Wollten wir hier nicht dynamischer werden dass es 10 optionen oder so gibt aus denen man picken kann?“
- „nee nicht mit so einzelnen punkten sondern so ein verhandlungsmenü wie bei civilization wo man einzelne punkte hinzufügen kann oder bie warhammer total war … modular bauen - wie viele GUTE punkte findest du denn zum verhandeln?“
- Zum Mockup: „ja genau so!“

## Was die Regel tut

- Schritt 2 des Budget-Gesprächs ist der Tisch: links „Du kannst geben“, Mitte Tisch mit Stufen und Waage, rechts „Er kann geben“.
- **Eine Zahl:** Vertrauen × 1,25 + Gewicht deiner Angebote − Preis seiner Zugeständnisse. Ab 0 Zusage, bis 12 darunter „noch nicht“, darunter Ablehnung. Kein Würfel.
- **Zielleiste:** ein getauschtes Bereichsziel ersetzt die Zeile. Das leichtere Saisonziel ist ein **Zusatzziel** (+0,3 / −0,4); das Rang-Ziel des Vorstands gilt und zählt weiter, deshalb zeigt die Leiste beides.
- **Gezeigt = gebucht:** Seite und Server rufen `beurteileTisch`; der Bildschirm schickt nur Punkt und Stufe (Aktion `tisch_unterschreiben`). Das alte `budget_unterschreiben` lehnt der Server in Tisch-Spielen ab.
- **Grau** heißt: wirkt nicht (Grund im Hover) und zählt auch über den Server nichts.
- **Abnutzung** (Rivale, Star, Blamagen, Kasse, Gebäude bauen, Stimmung): die zwei stärksten zählen voll, der dritte und vierte halb, ab dem fünften ein Viertel.
- **Nicht zusammen:** Rücklage aufstocken und anzapfen; Liebling verlängern und verkaufen; „Gute Stimmung halten“ und der Tausch des Bereichsziels gegen ein Stimmungsziel.
- **Zwei Fragen:** „Was brauchst du dafür?“ legt den kleinsten Schritt von dir dazu, der reicht, sonst bis zu vier, nie Vertrauen. „Was gibst du mir dafür?“ legt das Größte dazu, das noch passt (Rücklage, dann Freigabe).
- KI-Teams, „Voll KI“ und abwesende Menschen verhandeln wie bisher.
- Zahlen: `TISCH_GEWICHT` in `lib/finance/verhandlungstisch-punkte.ts` (Startwerte, nicht gemessen; Kaufmann-Werte ohne Vorgabe sind die Mitte).

## Stand

- **Scheibe 1:** die vorhandenen Punkte. Rücklage anzapfen nur in Vierteln (Viertel oder Hälfte), weil die Buchung je angefangenes Viertel Vertrauen kostet.
- **Noch offen** (Bauanleitung `/mnt/project-files/plan/verhandlungstisch-bau-24-12.md`): Scheibe 2 höheres Ziel, Rücklage im Draft, Nachschlag, Scouts; Scheibe 3 zweiter Bereich, Transferplus, Talente, Gebäude-Zuschuss, Geduld, drittes Gespräch, „Das will er heute“.
- KI am Tisch und das Gespräch in der laufenden Saison am Tisch erst nach Messung und Chris' Ja.
