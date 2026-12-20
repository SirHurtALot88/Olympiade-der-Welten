# Transfers zur Saisonmitte, Verkauf und Kauf vormerken (Chris, 18.12.)

Stempel `seasonState.transferMitte` (`lib/resolve/transfer-mitte.ts`, `transferMitteFuer(gameState)`), Rückweg `OLY_TRANSFER_MITTE=alt` (nur Server, compose + `deploy/hetzner/.env`). Gilt in jedem Spielmodus; laufender Spielstand: ab dem nächsten Spieltag (Stempel ab `matchday-N`), gebuchte Spieltage behalten ihre Regel.

**Chris, wörtlich (18.12.):** „wollten wir verkäufe und käufe nicht auch zur mitte der saison erlauben? UND ich fände es gut wenn man spieler zu jeder zeit verkaufen kann -> dann müsste aber ne warnung kommen dass sie erst zum nächsten fenster in der mitte der saison oder am ende gehen und zu dem wert den sie dann haben! … ich will aber so meta gaming verhindern dass 1 diszi super läuft und man den spieler den man loswerden will dann raus kickt.“

**Chris, wörtlich (18.12. 22:04):** „Kaufvormerken bitte auch noch einbauen und die 15% Abschlag wieder rausnehmen, weil wir machen das nicht mit sofort verkaufen, weil wenn du sofort kaufen und verkaufen kannst, dann könntest du ja verletzte Spieler kaufen, verkaufen, wie auch immer, wenn es dir gerade passt. Der Abschlag, den man zahlt, ist dann quasi weiterhin einfach die Restlaufzeit, wenn man zur Mitte der Saison verkaufen will.“ **Also: kein Sofort-Verkauf, kein Sofort-Kauf, kein Abschlag.**

## Regel
- **Fenster zur Saisonmitte** (`lib/market/transfer-mitte-fenster.ts`, `istMittelFensterOffen`): Kaufen UND Verkaufen offen, wenn Spieltag `Anzahl/2` gewertet ist und der nächste noch ohne Ergebnis ansteht (bei 20 Spieltagen: nach 10, vor 11). Endet von selbst mit der Wertung von Spieltag 11. Fenster am Saisonende und vor Spieltag 1 bleiben unverändert.
- **Ausdrücklich nicht** `isSeasonStartSetup`: `getTransferWindowStatus(...).isMitteFenster` ist ein eigenes Feld, damit Draft und Folgesaison-KI-Lauf das Fenster nicht für den Saisonstart halten. Preis-Zeitfaktor im Fenster 1 (wie Saisonstart).
- **Verkauf jederzeit, zwei Wege:** (1) im Fenster direkt; (2) **vormerken** (`lib/market/verkauf-vormerkung.ts`, `seasonState.verkaufVormerkungen`, je Team, zurücknehmbar): der Spieler bleibt im Kader, spielt weiter, wird weiter bezahlt und geht, sobald ein Verkaufsfenster offen ist, zum Wert DIESES Zeitpunkts (Ausführung nach dem Spieltagsabschluss in `matchday-progress-service`, normaler Verkaufsweg mit Quelle `verkauf_vormerkung`, eine Zeile im Verlauf). Der „Abschlag“ ist das Restgehalt, das der Verkäufer bis dahin weiterzahlt, sonst keiner.
- **Kauf vormerken** (`lib/market/kauf-vormerkung.ts`, `seasonState.kaufVormerkungen`, je Team, zurücknehmbar): nur freie Spieler, nur in der ersten Saisonhälfte (danach kommt in dieser Saison kein Kauffenster mehr). Nichts wird bei der Vormerkung bezahlt, der Spieler bleibt auf dem Markt (die KI kann ihn vorher holen). Im Fenster zur Saisonmitte läuft der normale Kaufweg zum Preis von dann mit Standard-Konditionen (Laufzeit, Gehalt, Klausel wie vorgeschlagen), Reihenfolge nach dem Spieltagsabschluss: Verkäufe, Käufe, dann KI-Lauf. Geht ein Kauf nicht (Kasse, Vorstandsfreigabe, Kader voll, Spieler weg), fällt die Vormerkung mit einer Zeile im Verlauf weg. Nur das Fenster zur Saisonmitte führt aus, nicht das Saisonstart-Fenster.
- **Preis (20.12.):** Verkaufserlös an den Markt höchstens Kaufpreis desselben Spielers, kein Gewinn aus Verkaufen und Nachkaufen: `docs/regeln/markt-preis-gleich.md` (Stempel `marktPreisGleich`, Rückweg `OLY_MARKT_PREIS_GLEICH=alt`).
- **Warum kein Sofort:** wer sofort kaufen und verkaufen könnte, könnte Verletzte kaufen oder abgeben, wann es ihm passt (Meta-Gaming).
- **KI** (`starteKiMittelFensterLaufImHintergrund` in `ai-preseason-background-service.ts`): dieselbe Verkaufs-, Kauf- und Nachrunde wie am Saisonstart, eigener Lauf-Datensatz `aiPreseasonAutomationRuns["<saison>@mitte"]`, ohne Setup-Draft und ohne Snapshot-Nachziehen, einmal je Saison, detached nach dem Spieltagsabschluss.
- **Mehrspieler:** Vormerken läuft über `authorizeServerRoomWrite` (nur das eigene Team), Liste je Team.

## Oberfläche
`app/foundation/transfermarkt-modern/KaderAnsichten.tsx` (Verkauf-Ansicht): ist kein Fenster offen, zeigt das Panel „Zum nächsten Fenster vormerken / Vormerkung zurücknehmen“ mit Warntext. Route `app/api/transfermarkt/sell-vormerken` (Aktionen `lesen`, `vormerken`, `zuruecknehmen`). Kauf: `TransfermarktModern.tsx`, Knopf „Zur Saisonmitte vormerken“ neben „Verhandeln“ (nur bei geschlossenem Fenster, Regel an, Mitte noch voraus), Route `app/api/transfermarkt/buy-vormerken`. Die Verkaufs-Einschätzung (Leistung, Einpassung über mehrere Saisons) baut ein eigener Thread.

## Spielervermittler (19.12.)
Vermittler sucht im nächsten Fenster ein echtes KI-Team (keine Garantie), Preis am unteren Ende des Marktwerts: `docs/regeln/spielervermittler.md` (Stempel `spielervermittler`, Rückweg `OLY_SPIELERVERMITTLER=alt`).

## Noch nicht gebaut (Folgen)
- Kauf vormerken für das Saisonstart-Fenster der Folgesaison (Vormerkungen aus der zweiten Saisonhälfte führt seit 19.12. das Fenster zum Saisonwechsel aus, siehe `docs/regeln/transfer-wechsel.md`; Vormerkungen aus Vorsaisonen fallen still weg). Kauf-Vormerkung mit eigenen Konditionen (Laufzeit, Gehalt) statt Standard.
- Angebote an andere Teams, KI-Teams werben Spieler ab, Gerüchte über das Jahr verteilt (Chris-Wünsche aus derselben Nachricht): eigene Themen.
- Vormerkungen in Kader-Liste und Depth-Chart markieren; Liste im Postfach.
- Keine Messung der KI-Mittelfenster-Wirkung auf Kaderstärke und Kasse (Messläufe nur nach Chris' Ja).
