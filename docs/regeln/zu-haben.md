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
- Warten lohnt: in der Winterpause und in der Sommer-Marktwoche zählt jede Woche bzw. Runde beim Nachlass wie ein Spieltag.
- **Geldnot (Konzept 4.10), nur zusätzlich mit Stempel `kiFensterPlan`:** Start beim ausgeschriebenen Preis (90 % Verkaufswert), dann weich fallend bis rund 65 % am Deadline Day
  (vorsichtige Manager nicht ganz so weit); die Untergrenzen aus Kaufpreis und Vermittler gelten mit jeder Runde weniger. In der Saison
  zählen vier Spieltage auf der Liste wie eine Runde, höchstens eine. Dieselbe Funktion für Anzeige, Antwort, Buchung und KI-Käufer
  (`listenAnnahmeAb`, `marktRundenZeit`). Die Karte nennt „Preis gefallen, vorher X C“. Wer wartet, spart oder verliert den Spieler.
- Probe 27.12. (16 Geldnot-Einträge): Runde 1 90 %, Runde 2 79 bis 89 %, Deadline Day 67 bis 70 % vom Verkaufswert.
- Nicht gebaut: „Streit mit Klub oder Mitspielern“ aus der Tabelle (kein eigener Listengrund).

## Keine Geldmaschine

Wer ein Schnäppchen (von einem KI-Klub unter Marktwert) im selben oder nächsten Fenster weiterverkauft, bekommt von KI-Klubs höchstens den Kaufpreis (`schnaeppchen-weiterverkauf.ts`). Das gilt für die Verkaufs-Grundlage (`abloeseFuer`), den Preisrahmen der Transferliste, Gebote und Nachbesserungen von KI-Klubs, Gegenforderungen an sie und Auslandsangebote. Der freie Markt bringt in neuen Spielen ohnehin nichts (`abgabeAufloesung`). Danach gilt wieder der Verkaufswert. Die Grenze fällt auch sofort weg, sobald der Marktwert seit dem Kauf um mindestens 10 % gestiegen ist (`ENTWICKELT_AB`): wer einen Spieler entwickelt, verdient daran normal.

Weit unter Marktwert (unter 70 %) wird nur gezeigt, wenn ein echter Haken dabeisteht (nicht „unbekannt“, nicht „Kein Haken bekannt“). Die Preise selbst kommen unverändert aus der Transferliste.

Messung 27.12., Preis durch Marktwert über alle angebotsfähigen Gelisteten: frisch angelegtes Spiel 0,70 bis 0,94 (Mitte 0,75, 278 von 351 unter 80 %), Kopie des Live-Stands 0,34 bis 1,00 (Mitte 0,75, 226 von 370 unter 80 %, 5 unter 60 %). Meist letztes Vertragsjahr. Sofortiger Weiterverkauf eines Schnäppchens mit Gewinn: 0 Fälle.

## Nicht Teil davon

Befreundete Klubs sehen eine Woche früher (Konzept 4.6), eigene Auswahl der KI (K4), „Seit der letzten Runde“.

## Prüfen

`OLY_APP_SQLITE_PATH=<Kopie> npx tsx scripts/zeige-zu-haben.ts [Kürzel]`: druckt je Team die Angebote und prüft, ob der Klub zum gezeigten Preis annimmt.

Probe 27.12. (Kopie des Live-Stands, 40 Teams): zur Saisonmitte 4 Angebote bei 4 Teams (fast alle haben 0 C frei). Nach der Saisonabrechnung 14 Teams mit Angeboten (11 mit drei, 3 mit einem), 33 von 33 Geboten zum gezeigten Preis angenommen.

Kein Tutorial-Satz betroffen.
