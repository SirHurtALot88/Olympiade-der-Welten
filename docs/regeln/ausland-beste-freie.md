# Regel `auslandBesteFreie`: die besten bezahlbaren Freien zuerst (22.12.)

**Chris 22.12. 20:56:** er erwartet, „dass jetzt wirklich nur noch so eine Art Resterampe ist“.

Befund davor (ein Startdraft): die 20 besten Freien hatten Marktwert 42 bei einem Median der Kaderspieler von 24,5. Beim Auffüllen wurden die billigsten zuerst genommen, übrig blieben so die teuersten vom Rest.

## Was die Regel tut (Stempel `seasonState.auslandBesteFreie`, Abfrage `auslandBesteFreieAktivFuer`)

- **Start:** nach dem Auffüllen tauscht jeder Auslandsklub reihum seinen schwächsten Spieler gegen den stärksten freien, den er bezahlen kann (`tauscheAufBesteFreie`, wer am meisten Luft hat zuerst). Kadergröße und Zahl der Freien bleiben.
- **Grenze:** Gehaltssumme bis zum Saison-Plan (`rahmen / GEHALT_ANTEIL_FUELLEN`), also gut 11 % über den festen Einnahmen; das Mehr kommt aus der Kasse. Mit den bloßen festen Einnahmen blieben rund 30 gute Freie liegen (beste 20 im Schnitt Marktwert 40 statt 21).
- **Fenster** (Nachrücken): dasselbe, aber nur auf den eben besetzten Plätzen; das Handgeld des doch nicht Geholten kommt zurück. Wer unter Vertrag steht, bleibt.
- **Saisonende** (offene Plätze im Jahresabschluss): ab dem Mindestkader der stärkste bezahlbare statt eines unauffälligen (Marktwert um 20).
- Unsere 40 Klubs sind nicht betroffen.

Braucht `auslandLohn`. **Nur neue Spiele**; Rückweg `OLY_AUSLAND_BESTE_FREIE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

## Gemessen (22.12., ein Startdraft, keine Saison)

| | ohne | mit |
|---|---|---|
| Beste 20 Freie, Marktwert Ø | 42,4 | 21,1 |
| Freie Spieler | 73 | 73 |
| Stärke AUR1 / SOL1 | 1,74 / 1,34 | 1,74 / 1,34 |
| Stärke SOL2 / VES1 | 0,71 / 0,65 | 0,80 / 0,74 |
| Gehalt zu festen Einnahmen VES1 / SOL2 | ca. 84 % / 84 % | ca. 106 % / 103 % |

**Saisonende, nur gerechnet** (Schalter `--saisonende`, derselbe Jahresabschluss wie im Spiel, keine gespielte Saison): kein Auslandsklub im Minus, mit und ohne Regel. Kleinste Kasse eines Klubs 9,0 (mit) gegen 13,3 (ohne).

**Nachgemessen 23.12. auf dem Stand mit Paket 6** (ein echtes neues Spiel, Stempel darin gesetzt): beste 20 Freie im Schnitt 26,8 (ohne Regel 42,7), 82 Freie; nach gerechnetem Saisonende 0 von 160 Auslandsklubs im Minus, kleinste Kasse 11,2.

Die Spalte „Gehalt/fest“ im Messwerkzeug rechnet gegen den Saison-Plan (feste Einnahmen / 0,9); die echten Anteile liegen um den Faktor 1,11 höher.

## Messen

`OLY_GELD_DB=<Kopie> npx tsx scripts/schatten/messe-geld-gebiet.ts --draft`, danach `--welt=neu --voll=neu --unsere=16 --beste=alt|neu` mit den Server-Schaltern in der Umgebung.
