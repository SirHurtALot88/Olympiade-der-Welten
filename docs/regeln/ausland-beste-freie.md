# Regel `auslandBesteFreie`: die besten bezahlbaren Freien zuerst (22.12.)

**Chris 22.12. 20:56:** er erwartet, „dass jetzt wirklich nur noch so eine Art Resterampe ist“.

Befund davor (ein Startdraft): die 20 besten Freien hatten Marktwert 42 bei einem Median der Kaderspieler von 24,5. Beim Auffüllen wurden die billigsten zuerst genommen, übrig blieben so die teuersten vom Rest.

## Was die Regel tut (Stempel `seasonState.auslandBesteFreie`, Abfrage `auslandBesteFreieAktivFuer`)

- **Start:** nach dem Auffüllen tauscht jeder Auslandsklub reihum seinen schwächsten Spieler gegen den stärksten freien, den sein Gehaltsrahmen trägt (`tauscheAufBesteFreie`, wer am meisten Luft hat zuerst). Kadergröße und Zahl der Freien bleiben. Kein neues Geld, kein Puffer darüber.
- **Fenster** (Nachrücken): dasselbe, aber nur auf den eben besetzten Plätzen; das Handgeld des doch nicht Geholten kommt zurück. Wer unter Vertrag steht, bleibt.
- **Saisonende** (offene Plätze im Jahresabschluss): ab dem Mindestkader der stärkste bezahlbare statt eines unauffälligen (Marktwert um 20).
- Unsere 40 Klubs sind nicht betroffen.

Braucht `auslandLohn`. **Nur neue Spiele**; Rückweg `OLY_AUSLAND_BESTE_FREIE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

## Messen

`OLY_GELD_DB=<Kopie> npx tsx scripts/schatten/messe-geld-gebiet.ts --draft`, danach `--welt=neu --voll=neu --unsere=16 --beste=alt|neu` mit den Server-Schaltern in der Umgebung.
