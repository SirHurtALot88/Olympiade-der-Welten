# „Zu haben“: Klubs bieten von sich aus Spieler an (27.12.)

Ziel: Schnäppchen schlagen und Spieler entdecken, die man sonst nicht angeschaut hätte.

Konzept „Transfermarkt und Klubbeziehungen“, Abschnitt 4.10. **Stempel `seasonState.zuHaben`, nur neue Spiele.** Rückweg `OLY_ZU_HABEN=alt`, Notbremse `=alt-sofort`.

## Was es tut

- Keine zweite Liste und keine zweite Preisrechnung: die Auswahl kommt aus der vorhandenen Transferliste, nur KI-Einträge mit Schnäppchen.
- Zu jeder Sommer-Marktrunde und jeder Winterpausen-Woche, links oben im Markt. Höchstens drei, lieber zwei gute als drei beliebige.
- Nur wer in einer der sechs schwächsten Disziplinen mindestens merklich hilft und bezahlbar ist. Höchstens einer darf teurer sein, wenn ein Angebot auf dem Tisch ihn bezahlen würde.
- Preis ist der, bei dem der Klub heute Ja sagt (`listenAnnahmeAb`). Wer nichts hergibt (Fenstermaß erreicht, kein Preis, Vertrag läuft aus, Laufbahnende angekündigt), wird nicht gezeigt.
- Grund und „Der Haken“ nur, soweit der Scout ihn kennt; sonst „unbekannt“, ohne Befund „Kein Haken bekannt“. Ein nicht angekündigtes Laufbahnende zählt nie.
- Zwei Menschen können denselben sehen; wer zuerst einig ist, bekommt ihn, der andere sieht „schon weg“.
- Warten lohnt: in der Winterpause zählt jede Marktwoche beim Nachlass wie ein Spieltag.

## Keine Geldmaschine

Wer ein Schnäppchen im selben oder im nächsten Fenster wieder verkauft, bekommt von KI-Klubs höchstens den Kaufpreis als Grundlage (`schnaeppchen-weiterverkauf.ts`, wirkt in `abloeseFuer`). Danach gilt wieder der Verkaufswert.

## Nicht Teil davon

Befreundete Klubs sehen eine Woche früher (Konzept 4.6), eigene Auswahl der KI (K4), „Seit der letzten Runde“.

## Prüfen

`OLY_APP_SQLITE_PATH=<Kopie> npx tsx scripts/zeige-zu-haben.ts [Kürzel]`: druckt je Team die Angebote und prüft, ob der Klub zum gezeigten Preis annimmt.

Probe 27.12. (Kopie des Live-Stands, 40 Teams): zur Saisonmitte 4 Angebote bei 4 Teams (fast alle haben 0 C frei). Nach der Saisonabrechnung 14 Teams mit Angeboten (11 mit drei, 3 mit einem), 33 von 33 Geboten zum gezeigten Preis angenommen.

Kein Tutorial-Satz betroffen.
