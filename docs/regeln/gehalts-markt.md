# Gehaltsmarkt (Scheibe 1, 20.12.)

Anlass (Chris 20.12.): Das Gehalt soll vom Marktwert entkoppelt sein, ohne aus dem Ruder zu laufen, „möglichst wie im Football Manager“. Es gibt ein Marktverständnis: Klubs zahlen unterschiedlich viel, wer bei schwacher Leistung viel fordert, wird nicht geholt, und Freie, die niemand holt, werden mit der Zeit vernünftiger, ohne sich unter Wert anzubieten. Gute Vertragslose sind kein Schnäppchen: Ablösefrei heißt höheres Handgeld und etwas mehr Gehalt (mäßig, nie Handgeld in Höhe der Ablöse), und Klubs verkaufen einen wertvollen Spieler im letzten Vertragsjahr lieber, als ihn ablösefrei zu verlieren. Keine harten Kappen.

## Stand: Scheibe 1, Stempel `gehaltsMarkt`

- Stempel `seasonState.gehaltsMarkt` (`alt` | `neu`), Abfrage nur `gehaltsMarktFuer(gameState)` bzw. `gehaltsMarktAktivFuer` (`lib/resolve/gehalts-markt.ts`); Standard im Code `alt`, **Server-Standard in compose `neu`**. Rückweg `OLY_GEHALTS_MARKT=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Wirkt nur unter `OLY_VERHANDLUNG=neu`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Spieltag.
- Rechenkern (rein, alle Zahlen in `GEHALTS_MARKT`): `lib/contracts/gehalts-markt.ts`. Anbindung: `lib/contracts/gehalts-markt-spielstand.ts`.
- **Wirkt im Spiel auf:** (1) KI-Käufe: `kaufForderungsFaktorFuer` legt Wesen × Klub-Reiz × Standzeit auf die Gehaltsforderung und ersetzt dabei die V4-Aufschläge (sonst doppelt gezählt); die Gehaltskurve (L1) bleibt. (2) Das Lern-Buch `seasonState.marktForderung`: am Ende der Fenster (Saisonmitte, letzter Spieltag, Hook `lerneAmMarktBeimAbschluss` in `matchday-progress-service.ts`) senkt jeder Vertragslose seinen Faktor.
- **Wirkt nicht auf:** Käufe und Verlängerungen der Menschen (Verhandlung bleibt wie heute), Moral und Anzeige. Die Zahlungsbereitschaft (Regel 2) filtert im Spiel noch nicht die KI-Kaufentscheidung (deren Planer prüfen weiter ihre eigenen Budget- und Apron-Grenzen); im Spiel dient sie dem Lernen am Markt (beste wirkliche Zahlungsbereitschaft aller KI-Klubs). Im Benchmark filtert sie Kauf und Verlängerung.

## Die vier Regeln

1. **Forderung** = Grundgehalt (Leistung, Ruf, Lohnindex) × (1 + Wesen) × (1 + Reiz des Klubs) × (1 + Schwung) × Standzeit-Faktor. Wesen: Geldsinn 0 bis 1 aus Loyalität (45 %, umgekehrt), Rampenlicht (30 %), Ehrgeiz (25 %); neutral bei 0,5, −10 % bis +15 %. Reiz: Anspruch des Spielers (Rang in der Welt) gegen Prestige des Klubs (Ruf × Ligastärke, zweite Liga zu 60 %); Aufschlag 0,5 je Lücke, Rabatt nur 0,33; wer nur aufs Geld sieht, gibt weniger auf Prestige (Gewicht 1,2 bis 0,6). Ein reicher Klub mit wenig Prestige zahlt einem Star dadurch rund 10 bis 20 % mehr (Test). Kein Aufschlag „weil die Kasse voll ist“ (Chris 20.12. 09:46: reiche Klubs zahlen nicht grundsätzlich mehr).
2. **Zahlungsbereitschaft** je Klub = Leistungswert × (1 + 0,25 × Bedarf + 0,15 × Kasse), nie über dem freien Gehaltsraum. Wer mehr fordert (schwache Leistung, hohe Forderung), wird nicht geholt.
3. **Lernen am Markt:** ein Vertragsloser, den niemand holt, senkt seinen Faktor je Fenster um 75 % des Abstands zur besten wirklichen Zahlungsbereitschaft, nie darunter, nie unter 90 % des Grundgehalts (er verramscht sich nicht), und er steigt dabei nie. Start eines frisch Vertragslosen: 8 % Sockel + 8 % Geldsinn-Teil + bis 8 % ablösefrei (nach Marktwert 20 bis 60) = 8 bis 24 %. Handgeld bleibt die Staffel aus Konzept 15.9 (5/15/30/50 % eines Jahresgehalts, je weiterem Bieter +25 Punkte).
4. **Schwung:** wer in zwei Saisons mehr als 3 Rating-Punkte zulegt, erwartet 1,5 % je Punkt mehr (höchstens +15 %), mal Wachstumsfaktor aus Entwicklungstyp (Wunder 1,4, Blitz 1,3, Schnell 1,15, Normal 1, Spät 0,9, Langsam 0,8) und Potenzial-Lücke (0,7 bis 1,3), Vorschlag aus `docs/design/entfaltung-einsatz-20-12.md` (PR #2708). Liegt der Vertrag unter 80 % (Geldsinnige 88 %) der heutigen Forderung, ist der Spieler unzufrieden und will mit 40 % je Fenster weg (im Benchmark). **Im Spielstand noch nicht angeschlossen:** der Schwung braucht den Rating-Verlauf, den das Spiel noch nicht merkt (G1b), und die Moral-Seite (Fingerabdruck) ist ein eigener Auftrag.

## Platzhalter im Spiel (ehrlich)

Ruf eines Klubs = Kaderstärke-Perzentil (wie `gehalts-lage-spielstand.ts`, bis die Ruf-Skala R1b steht). Gehaltsraum = Apron-Decke der KI minus hochgerechnete Apron-Basis. Bedarf 1 bei Kader unter 12, sonst 0,5. Kasse über Rücklage grob als Kasse ÷ Gehaltssumme. Teure Läufe am echten Spiel stehen aus (nur nach Chris' Ja).

## Messung im Benchmark (30 Saisons, 4 Saaten, `npx tsx scripts/wirtschafts-benchmark/lauf.ts --seeds 4 --gehalts-markt markt|alt`)

Vollständige Tabellen: `/mnt/project-files/wirtschafts-benchmark/gehaltsmarkt-20-12/`. Arm/reich = untere/obere Drittel der Einnahmen der ganzen Welt. „Gut“ = Marktwert ab 40 (`--gut-mw`).

| | alt | markt |
|---|---|---|
| Pleiten (Investor-Rettungen), Klubs im Minus | 0, ≤ 0,5 | 0, ≤ 0,3 |
| Gehalt-Inflation gesamt, Saison 10 / 20 / 30 | −0,6 / +1,2 / +0,7 % | −2,0 / +1,6 / +1,9 % |
| Gehaltsquote Liga 1 unsere / Aurelien, Saison 10–30 | 0,70–0,82 / 0,50–0,72 | 0,72–0,84 / 0,61–0,82 |
| Weltkasse Saison 30 | 22.500 | 19.900 (mehr Geld bei Spielern) |
| Gute Freie am Saisonende, Saison 2 / 5 / 10 / 20 | 5 / 6 / 0 / 0 | 65 / 63 / 20 / 1 |
| …davon länger als 1,5 Saisons frei | 0 | 6 / 2 / 0 / 0 |
| Gute Freie geholt je Saison arm / mitte / reich, Saison 10 / 30 | 2,8 / 9,3 / 23,3 · 0 / 1,0 / 7,5 | 1,8 / 9,0 / 32,8 · 0,8 / 2,0 / 17,8 |
| Kosten (Handgeld + Gehalt × Laufzeit) ÷ MW, arm / reich, Saison 30 | – / 0,99 | 1,17 / 1,22 |
| Vertragsende MW ≥ 30 (Saison 20–30): ablösefrei-Anteil | 4 % | 11–12 % |
| Im letzten Vertragsjahr verkauft statt frei verloren (Saison 20–30, je Saison) | 53–68 | 44–49, davon 15–16 ablösefrei |

Lesart: Die Regel erzeugt keine Inflation, keine Pleiten und hält die Gehaltsquote im Band 72 bis 84 % (unsere Liga 1; Aurelien 1 liegt im Auslandsschnitt bei 61–82 %). Arme Klubs holen kaum gute Freie (Anteil 0–10 %), und wenn, dann nicht billiger als reiche. Im eingeschwungenen Zustand (ab Saison 15) bleibt kein guter Spieler länger als 1,5 Saisons frei. **Schwäche:** In den ersten zehn Saisons liegen 60 bis 130 gute Spieler am Saisonende frei (alt: unter 10), weil das Benchmark mit einem künstlich großen Start-Pool und gleichzeitig auslaufenden Anfangsverträgen beginnt und die KI-Kaufnachfrage begrenzt ist (Kader voll); sie bleiben aber nicht lange frei (länger als 1,5 Saisons: 6, 2, 0). Der Frei-Anteil am Vertragsende ist mit 11–12 % gegenüber 4 % höher: Wer beim eigenen Klub über seiner Zahlungsbereitschaft fordert, geht, das ist Absicht (Stars wandern von kleinen Klubs), kostet aber Ablösen. **Offene Entscheidung für Chris:** ob die Verlängerung früh (letztes Jahr) erleichtert werden soll.

## Anschluss und Nacharbeit

- Benchmark-Regel: `docs/regeln/wirtschafts-benchmark.md` (neuer Schalter `--gehalts-markt`, Zeile `ECHT_ODER_SCHALTER`). Wer die Zahlen in `GEHALTS_MARKT` ändert, misst neu (Override nur zum Probieren: Umgebungsvariable `GM_UEBER='{"lernAnteil":0.6}'` beim Lauf).
- Offen: KI-Kaufentscheidung selbst gegen die Zahlungsbereitschaft prüfen (Planer-Umbau), Schwung und Unzufriedenheit im Spiel (G1b, G5), Verlängerung früh, Menschen-Verhandlung auf denselben Faktor (G3), Anzeige „will Geld / will zu einem großen Klub“ im Scouting, Messung am echten Spiel.
