# Transferfenster zum Saisonwechsel (Chris, 18./19.12.)

Stempel `seasonState.transferWechsel` (`lib/resolve/transfer-wechsel.ts`, `transferWechselFuer(gameState)`), Rückweg `OLY_TRANSFER_WECHSEL=alt` (nur Server, compose + `deploy/hetzner/.env`). Gilt in jedem Spielmodus; laufender Spielstand: ab dem nächsten Spieltag (Stempel ab `matchday-N`), gebuchte Spieltage behalten ihre Regel. Ausgangspunkt ist die Scheibe FE1a des Gesamtkonzepts (`/mnt/project-files/transferwelt/gesamtkonzept.md`, Abschnitte 0, 4a, 18).

**Chris (19.12.):** Es gibt **zwei** Fenster, in denen alles sofort geht: das zur Saisonmitte (`docs/regeln/transfer-mitte.md`) und das **zum Saisonwechsel** (zwischen Saisonende und nächstem Saisonstart, ein einziges Fenster). Außerhalb der Fenster bleibt es bei **Vormerken, kein Sofortverkauf, kein Sofortkauf** (Chris 18.12. 22:04, Meta-Gaming mit Verletzten).

## Regel
- **Fenster** (`lib/market/transfer-wechsel-fenster.ts`, `istWechselFensterOffen`): offen in den Stationen `transfer_sell_phase`, `transfer_buy_phase`, `lineup_setup`, `next_season_ready` der Saisonende-Kette, also **nach** Apron-Abrechnung, Auszeichnungen, Entwicklung und Vertragsentscheidungen (`season_end_management`), **vor** dem Saisonstart. Kaufen UND Verkaufen. Verkaufen war am Saisonende schon offen (jede Station der Kette); neu ist das **Kaufen**. Vor Spieltag 1 der neuen Saison bleibt das Fenster offen wie bisher (`isEarlySeasonTransferSetup`, Draft und KI-Lauf der Folgesaison unverändert).
- **Ablösefreie** liegen im Fenster schon auf dem Markt: die Vertragsalterung läuft beim Betreten von `season_end_management` (`computeSeasonEndContractTick`, einmal je Saison) und altert Neuzugänge nicht ein zweites Mal.
- **Politik** (`lib/market/transfer-window-policy.ts`): `isTransferBuyPhaseOpen` fragt zusätzlich `isWechselFensterOffen`; `getTransferWindowStatus` liefert `isWechselFenster` und die Beschriftung „Transferfenster Saisonwechsel“. Eigenes Feld, damit Draft und KI-Lauf des Saisonstarts (`isSeasonStartSetup`) das Fenster nicht für sich halten. Zu bleibt Kaufen, solange die Saisonwechsel-Buchung selbst läuft (`seasonTransition.status === "applying"`).
- **Kauf vormerken auch in der zweiten Saisonhälfte** (`lib/market/kauf-vormerkung.ts`, `naechstesKaufFenster`): erste Hälfte → Saisonmitte, danach und am Saisonende bis einschließlich der Verträge → Saisonwechsel. Ausgeführt werden die Vormerkungen beim **Öffnen** des Fensters: der Schritt `season_end_management` des Saisonende-Assistenten (`advanceSeasonTransitionStep` in `lib/season/season-transition-service.ts`) ruft `fuehreKaufVormerkungenAus`, zum Preis von dann mit Standard-Konditionen. Geht ein Kauf nicht, fällt die Vormerkung mit einer Zeile im Verlauf weg. Verkaufs-Vormerkungen liefen schon beim Spieltagsabschluss (jede Station der Kette ist ein Verkaufsfenster) und sind unverändert.
- **KI:** unverändert. Die KI-Teams kaufen weiter im Saisonstart-Fenster der neuen Saison (`fuehreKiPreseasonLaufAus`) und im Mitte-Fenster; der Markt-Apply sperrt KI-Käufe in den Stationen der Kette weiter (`tests/kein-kauf-und-kein-draft-am-saisonende.test.ts`). Menschen kaufen im Fenster also vor der KI. Ein KI-Lauf zum Saisonwechsel ist eine spätere Scheibe (Käufer-Bewertung, Gesamtkonzept Abschnitt 8c).
- **Mehrspieler:** Vormerken läuft wie bisher über `authorizeServerRoomWrite` (nur das eigene Team, `activeManagerTeamId`), Liste je Team. Nichts rechnet beim Klick: die Ausführung hängt am Schritt des Saisonende-Assistenten.

## Oberfläche
Transfermarkt (`TransfermarktModern.tsx`): ist kein Kauffenster offen, steht am Knopf „Zur Saisonmitte vormerken“ bzw. „Zum Saisonwechsel vormerken“ (je nach `naechstesFenster` der Route `app/api/transfermarkt/buy-vormerken`). Ist das Fenster offen, steht oben „Transferfenster Saisonwechsel“ und „Verhandeln“ ist frei.

## Noch nicht gebaut (Folgen)
- Fenster-Beschriftung und Hinweis im Saisonende-Assistenten („Fenster offen, Kaufen jetzt möglich“) und im Kader; Zusage- und Bietfenster (Gesamtkonzept 4, 4a).
- KI-Kauflauf im Fenster zum Saisonwechsel, Ablösefreie als eigene Marktliste, Draft-Vorrecht (Scheiben E1a/E1b).
- Reihenfolge nach 4a: Apron und Playoff liegen vor dem Fenster (Apron-Abrechnung am Saisonabschluss); ein Playoff gibt es noch nicht (Scheibe AUF1).
- Keine Messung der Wirkung (Messläufe nur nach Chris' Ja).
