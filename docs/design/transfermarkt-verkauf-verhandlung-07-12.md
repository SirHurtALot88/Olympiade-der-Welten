# Transfermarkt: Verkaufs-Einschätzung neu, Verhandlungstisch-Lücken (07.12.)

Quelle: Liste 29.11. (Backlog-Zeilen „Verkaufs-Einschätzung noch im alten Stil“, „Verhandlungstisch: Lücken gegenüber dem Mockup“). Mockups: `docs/design/mockups-28-11/team-05-fenster-verkaufen-1920.jpg` (Verkaufen), `docs/design/verhandlungsfenster-28-11/mockup-verl-1920.png` (Verlängerung). Aufnahmen der echten App (Prod-Build auf Kopie des Live-Abbilds, Phase der Kopie auf `transfer_sell_phase`, nichts gebucht, kein Escape): `docs/design/transfermarkt-verkauf-verhandlung-07-12/app-*-{1920,2560,1710}.png`, Skript `scripts/screenshot-transfermarkt-verkauf-verhandlung-07-12.ts`. Messung je Aufnahme: kein Seitenscroll, Fenster nie höher als der Bildschirm, kein Spaltenüberlauf, kein gekappter Text.

## Gebaut
- **Verkaufs-Einschätzung** (`transfermarkt-modern/VerkaufsEinschaetzung.tsx`): Fenster im Stil des Verkaufstischs, vier Spalten (Spieler und Vertrag heute, Leistung und Zustand, Verkauf jetzt mit Kaderrängen, Board-Bilanz Dafür/Dagegen). Die alte blaue Randleiste `FoundationRosterSellPeekDrawer`, `TransferSellBoardBalance` und ihr CSS sind entfernt. Geteilte Lese-Seite mit dem Verkaufsfenster in `verkaufs-kontext.tsx` (linke Spalte, Kaderränge); keine Rechenlogik neu.
- Server-Begründungen in C statt „8.2M“, „season-2“ als „Saison 2“ (nur Text, `ai-transfermarkt-sell-preview-service.ts`).
- **Verhandlungstisch Verlängerung:** Apron-Balken (`lib/market/apron-anzeige.ts`, über `GeldFreigabe.daten.apron`, gleiche Linien wie die Abrechnung), erwartete PP je Einsatz (`lib/market/verhandlung-eignung.ts`, bestehende Näherung `erwartetePp`), beide Einstiege (Host und Reiter Verträge). **Verkaufsfenster/Einschätzung:** Liga-Rang OVR (`verhandlungs-info.ts`, nur eigener Kader). Bestätigung der Board-Warnung im Verkaufsfenster gestaltet (`.vk-ack`).

## Abgleich Verkaufen / Einschätzung
| Mockup | Stand |
|---|---|
| Fenster über der Seite, Kopf, × | drin (Schritte ersetzt durch „Nur ansehen“) |
| Bild + Figur, Vertrag heute | drin |
| Leistung je Saison, beste Disziplinen, Zustand, OVR-Rang, Liga-Rang OVR | drin |
| Verkauf jetzt, Ablöse groß, ± zum Saison-MW | drin |
| Drei Teamangebote, Nachverhandeln | fehlt bewusst (Engine kennt keine) |
| Einsatzplätze, Depth-Chart-Link | fehlt (keine Datenquelle im Fenster) |
| Potenzial | fehlt (Nebel-/Skalenfrage, kein sauberer Leser) |
| Board-Bilanz | Einschätzung: Spalte Dafür/Dagegen; Verkaufsfenster: kompakte Zeile mit Kategorie-Tags (07.12.) |

## Abgleich Verlängerung
| Mockup | Stand |
|---|---|
| Apron-Balken | drin |
| Erwartete PP je Einsatz | drin, ohne „Nebenweg“-Etikett (braucht Marktsicht) |
| Kassensturz am Fensterschluss, „kein Kredit“ | fehlt (keine Quelle) |
| Gehalt je Spieltag Budget mit → Nachher | fehlt in der Verlängerung (Vorschau liefert kein `salaryAfter`) |

## Offen
- Apron-Basis (verhandeltes Gehalt, 72,5) und „Gehalt des Teams“ (Summe Kadergehälter, 72,4) können um Rundung abweichen.
- Board-Bilanz „Verkaufen X · Halten Y“ im Verkaufsfenster: erledigt, Chris ok 07.12. (`BoardBilanzZeile` in `verkaufs-kontext.tsx`, Zahlen aus `boardBilanzZahlen`, gleiche Quelle wie die Einschätzung; Aufnahmen `docs/design/verkauf-board-bilanz-07-12/`). Die Transfer-Bilanz des Vorstands (`lib/board/transfer-bilanz.ts`, #2002) fließt NICHT in dieses Coaching ein (sie friert nur die Kauf-Erwartung ein) und wurde hier bewusst nicht eingebaut.
- `.vk-ack`-CSS wurde nach dem letzten Build ergänzt und nicht mehr im Bild geprüft.
