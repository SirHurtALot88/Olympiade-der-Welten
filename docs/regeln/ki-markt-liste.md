# Die Transferliste als Markt aller 200 Klubs (Stempel `kiMarktListe`)

## Chris, 22.12., wörtlich

> „Also alle KI-Teams, um es kurz zu machen, sollen diese Liste nutzen, um zu signalisieren, ich möchte einen Spieler loswerden. Hat jemand Interesse?“

> „Man kann ja auch erstmal versuchen, okay, ich packe ihn auf die Transferliste für ein paar Spieltage. Wenn das nicht funktioniert … dann kannst du immer noch einen Spielervermittler beauftragen an Spieltag 9 oder 10.“

> „Er kann ja auch erstmal die 3 auf die Transferliste setzen … Oder er kann im Endeffekt sagen, ich wollte 3 verkaufen, aber das Risiko ist mir zu hoch. Ich probiere es mit einem, hier Spielervermittler, nimm den …“

> „Das ist immer Kosten, Nutzen, Risiko.“

## Regel

Heimische KI-Klubs und Auslandsklubs schreiben an jedem Spieltagsabschluss ihre Liste neu (`kiMarktListeAbschluss`, `lib/market/ki-markt-liste.ts`; gerechnet, nie gewürfelt). Menschen-Einträge bleiben unberührt. **Eintragen kostet nichts und bindet nicht**, die Abwägung fällt erst beim konkreten Angebot.

| Grund | Wann | Preisvorstellung (Anteil am Verkaufswert heute) |
|---|---|---|
| Überzählig | mehr Spieler als der Zielkader (heimisch Wunschkader, Ausland Zielkader mit den Stempeln des Spielstands), die schwächsten außerhalb der besten 6 | 1,00 |
| Leistung | Gehaltsrang liegt 0,35 oder mehr über dem Leistungsrang (Player Points je Einsatz) | 1,00 |
| Gehalt | Gehalt je Marktwert ab dem 1,4-fachen des Üblichen | 0,90 |
| Geldbedarf | Kasse knapp oder in Not (bei Lücke im Restprogramm dringender) | 0,90 |
| Hoch im Kurs | oberstes Zehntel der Leistung, nur bei handelsfreudigem Manager oder auslaufendem Vertrag | 1,10 |
| Letztes Vertragsjahr | höchstens eine Saison Rest, nicht unter den besten 6 | offen |
| Ersatz | Wunschspieler in Verhandlung, Kader voll | offen |
| Fehlkauf | als Fehlkauf abgegeben (`ki-fehlkauf.md`), bleibt bis zum Wechsel stehen, zählt nicht gegen die Obergrenze | offen |

- Keine Grenze und keine Quote, nur eine weiche Bremse: jeder weitere freiwillig angebotene Spieler braucht mehr Dringlichkeit (Überzählige ausgenommen).
- Der Manager-Charakter bestimmt die Verkaufslust (`GM_VERKAUFSLUST`, `ki-markt-annahme.ts`). Auslandsklubs sind neutral, bis sie eigene Manager haben.
- Die Preise sind die der Verkaufswege (`verkaufs-chance.ts`), es gibt keine zweite Preisrechnung.
- **Kein Abschlag für Überzahl** auf Spieler, die ein KI-Klub selbst anbietet (`kiListeOhneDruck`, `abloese-modell.ts`), sonst stünden sie bei halbem Marktwert. Die Liste liegt bei etwa 90 bis 100 % des Verkaufswerts. Billiger wird es nur durch die Vertragslage (letztes Vertragsjahr) oder in echter Geldnot. Koordinator 22.12.: „Deutlich billiger nur bei klarem Grund.“

## Annahme

Ein gelisteter KI-Klub gibt nach (`listenAnnahmeAb`): je dringender und je länger ohne Käufer, desto weiter unter den ausgeschriebenen Preis (höchstens 12 %, in echter Geldnot höchstens 35 %). Gegenrechnung: Verlust gegen den Kaufpreis und rund 15 % Aufpreis beim Ersatz. Liegt die Chance über den Vermittler bei 60 % oder mehr, geht er nicht unter dessen Angebot. Nie über dem ausgeschriebenen Preis.

## Obergrenze für Verkäufe

Aus der Liste gibt ein KI-Klub nur ab, solange ihm danach mindestens Zielkader minus 2 bleiben, nie weniger als 12 (`listenKaderFrei`). Je Fenster sind das höchstens die Überzahl plus 2. Gezählt werden alle zugesagten Abgänge (Liga, Ausland, Vermittler). Wer an der Grenze ist, bietet niemanden mehr an. Es ist keine feste Stückzahl, sie hängt am Kader und am Ziel.

## Vermittler

- Sehr dringend (ab 0,75, etwa Geldnot): sofort.
- Sonst (ab 0,45): ab Spieltag 9 und nach vier Spieltagen ohne Käufer.
- Je Klub höchstens einer je Abschluss. Die übrigen bleiben auf der Liste.
- Im offenen Fenster wird direkt gehandelt, nicht über den Vermittler.

## Käufer

Alle Klubs, auch im Ausland, sehen die Liste und bieten über die vorhandenen Wege. Sie sehen nur, was ein Mensch sehen darf. Gewechselt wird nur im Fenster.

## Stempel

Nur neue Spiele (`seasonState.kiMarktListe`, Abfrage `kiMarktListeAktivFuer`). Rückweg `OLY_KI_MARKT_LISTE=alt`, Notbremse `alt-sofort`. Wirkt nur, wenn Verhandlung und Transferliste aktiv sind.

## Zählen ohne Saisonlauf

`OLY_APP_SQLITE_PATH=<Kopie> OLY_VERHANDLUNG=neu npx tsx scripts/probe-ki-markt-liste.ts <alt|neu>` rechnet einen Spieltagsabschluss auf einer Kopie und druckt Einträge je Liga und Grund, Angebote, Wechsel und Preis zu Marktwert. Die Kopie wird dabei verändert.
