# Transfers zur Saisonmitte und Verkauf vormerken (Chris, 18.12.)

Stempel `seasonState.transferMitte` (`lib/resolve/transfer-mitte.ts`, `transferMitteFuer(gameState)`), Rückweg `OLY_TRANSFER_MITTE=alt` (nur Server, compose + `deploy/hetzner/.env`). Gilt in jedem Spielmodus; laufender Spielstand: ab dem nächsten Spieltag (Stempel ab `matchday-N`), gebuchte Spieltage behalten ihre Regel.

**Chris, wörtlich (18.12.):** „wollten wir verkäufe und käufe nicht auch zur mitte der saison erlauben? UND ich fände es gut wenn man spieler zu jeder zeit verkaufen kann -> dann müsste aber ne warnung kommen dass sie erst zum nächsten fenster in der mitte der saison oder am ende gehen und zu dem wert den sie dann haben! … ich will aber so meta gaming verhindern dass 1 diszi super läuft und man den spieler den man loswerden will dann raus kickt.“ Zahlen (15 %) sind Startwerte des Koordinators, Chris bestätigt noch.

## Regel
- **Fenster zur Saisonmitte** (`lib/market/transfer-mitte-fenster.ts`, `istMittelFensterOffen`): Kaufen UND Verkaufen offen, wenn Spieltag `Anzahl/2` gewertet ist und der nächste noch ohne Ergebnis ansteht (bei 20 Spieltagen: nach 10, vor 11). Endet von selbst mit der Wertung von Spieltag 11. Fenster am Saisonende und vor Spieltag 1 bleiben unverändert.
- **Ausdrücklich nicht** `isSeasonStartSetup`: `getTransferWindowStatus(...).isMitteFenster` ist ein eigenes Feld, damit Draft und Folgesaison-KI-Lauf das Fenster nicht für den Saisonstart halten. Preis-Zeitfaktor im Fenster 1 (wie Saisonstart).
- **Verkauf jederzeit, drei Wege:** (1) im Fenster direkt; (2) **vormerken** (`lib/market/verkauf-vormerkung.ts`, `seasonState.verkaufVormerkungen`, je Team, zurücknehmbar): der Spieler bleibt im Kader, spielt weiter, wird weiter bezahlt und geht, sobald ein Verkaufsfenster offen ist, zum Wert DIESES Zeitpunkts (Ausführung nach dem Spieltagsabschluss in `matchday-progress-service`, normaler Verkaufsweg mit Quelle `verkauf_vormerkung`, eine Zeile im Verlauf); (3) **sofort** mit 15 % Abschlag auf den Verkaufswert (`SOFORT_VERKAUF_ABSCHLAG`, `sofort` im Verkaufsdienst, Warnung `sofort_verkauf_abschlag_15`). Restgehalt und Vertragsablöse wie bei jedem Verkauf (Verkäufer zahlt).
- **KI** (`starteKiMittelFensterLaufImHintergrund` in `ai-preseason-background-service.ts`): dieselbe Verkaufs-, Kauf- und Nachrunde wie am Saisonstart, eigener Lauf-Datensatz `aiPreseasonAutomationRuns["<saison>@mitte"]`, ohne Setup-Draft und ohne Snapshot-Nachziehen, einmal je Saison, detached nach dem Spieltagsabschluss.
- **Mehrspieler:** Vormerken läuft über `authorizeServerRoomWrite` (nur das eigene Team), Liste je Team.

## Oberfläche
`app/foundation/transfermarkt-modern/KaderAnsichten.tsx` (Verkauf-Ansicht): ist kein Fenster offen, zeigt das Panel „Zum nächsten Fenster vormerken / Vormerkung zurücknehmen / Sofort verkaufen (−15 %)“ mit Warntext. Route `app/api/transfermarkt/sell-vormerken` (Aktionen `lesen`, `vormerken`, `zuruecknehmen`), Sofort über `/api/transfermarkt/sell` mit `sofort: true`.

## Noch nicht gebaut (Folgen)
- **Kauf vormerken / Sofort-Kauf mit 15 % Aufschlag** (`SOFORT_KAUF_AUFSCHLAG` ist angelegt, ungenutzt): Das Kauffenster zur Mitte selbst gibt es; Vormerken eines Kaufs braucht eine Reservierung gegen Konkurrenz.
- Angebote an andere Teams, KI-Teams werben Spieler ab, Gerüchte über das Jahr verteilt (Chris-Wünsche aus derselben Nachricht): eigene Themen.
- Vormerkungen in Kader-Liste und Depth-Chart markieren; Liste im Postfach.
- Keine Messung der KI-Mittelfenster-Wirkung auf Kaderstärke und Kasse (Messläufe nur nach Chris' Ja).
