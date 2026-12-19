# Spielervermittler (Chris, 19.12.)

Stempel `seasonState.spielervermittler` (`lib/resolve/spielervermittler.ts`, `spielervermittlerFuer(gameState)`), Rückweg `OLY_SPIELERVERMITTLER=alt` (nur Server, compose + `deploy/hetzner/.env`). Wirkt nur zusammen mit dem Stempel `transferMitte` „neu“ (baut auf der Verkaufs-Vormerkung auf), gilt in jedem Spielmodus. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Spieltag. Eine schon gebuchte Zusage wird auch nach dem Rückweg eingehalten (garantiert ist garantiert).

**Chris, 19.12. (sinngemäß, Vorbild Football Manager):** ein Verkaufsknopf „Spielervermittler“. Man sieht eine Preisspanne am unteren Ende des Marktwerts, der Verkauf ist garantiert und wird im nächsten Transferfenster ausgeführt. Kein Sofortverkauf (Regel 18.12.). Die KI darf den Knopf auch nutzen, wenn ihr Kader zu voll ist.

## Regel
- **Zusage statt Wunsch:** `seasonState.verkaufVormerkungen[].vermittler` (Feld am normalen Vormerk-Eintrag, `lib/market/spielervermittler.ts`). Der Preis steht beim Buchen fest: `mwFix` (Marktwert heute, derselbe Wert wie im Verkaufspfad) mal `faktor`. Fällt der Wert bis zum Fenster (Entwicklung am Saisonende, Verletzung), zahlt der Vermittler trotzdem; steigt er, ist es der Preis der Sicherheit.
- **Preisspanne:** Faktor `0,55 + 0,04 × (Restsaisons − 1)` (Restlaufzeit auf 1 bis 5 aufgerundet) bis +0,04, also von 55 % bis höchstens 75 % des Marktwerts. Wo der Faktor in der Spanne landet, wird deterministisch aus Saison und Kaderplatz gezogen (kein Würfel, kein Wiederholen). `altersZuschlag` ist der Haken für das Alter und heute 0, weil das Spiel noch kein Alter führt (Thread „Alter einführen“).
- **Ausführung:** wie jede Vormerkung nach dem Spieltagsabschluss, sobald ein Verkaufsfenster offen ist (Saisonmitte, Saisonende). Der Verkaufsweg ist derselbe (Vertragsrest, Vorstand, Aufstellung, Verlaufszeile „Vermittler-Verkauf ausgeführt“); nur der Preis kommt aus der Zusage (`vermittlerPreis` in `TransfermarktSellParams`).
- **Verbindlich:** die Zusage lässt sich nicht zurücknehmen (sonst wäre sie eine kostenlose Verkaufsoption). Der Knopf fragt deshalb einmal nach.
- **Verletzte nimmt der Vermittler nicht** (sonst Verletzte zum Gesundenpreis, Meta-Gaming). Höchstens 3 Zusagen je Team gleichzeitig. Im offenen Fenster gibt es keinen Vermittler, dort verkauft man direkt zum normalen Preis.
- **KI** (`kiVermittlerAbschluss`, Hook `fuehreKiVermittlerAus` im Spieltagsabschluss): ein KI-Team über dem Wunschkader (`playerOpt`) schickt seine Überzähligen (dieselbe Auswahl wie die Transferliste, Grund „überzählig“) zum Vermittler. Menschen-Teams fasst die KI nicht an.
- **Mehrspieler:** Route `app/api/transfermarkt/sell-vermittler` (Aktionen `lesen`, `buchen`) schreibt nur über `authorizeServerRoomWrite`, je Team getrennt.

## Oberfläche
`app/foundation/transfermarkt-modern/VermittlerKasten.tsx`, eingehängt in `KaderAnsichten.tsx` (Verkauf-Ansicht) unter dem Vormerk-Kasten, nur bei geschlossenem Fenster. Zeigt Spanne in C und Prozent, Restlaufzeit, Knopf „Spielervermittler“ mit einmaliger Rückfrage; nach der Zusage „Beim Vermittler: Verkauf zugesagt“ mit dem garantierten Preis. Den Knopf „Vormerkung zurücknehmen“ gibt es für eine Zusage nicht mehr.

## Ehrlich zur Wirkung
Heute (alter Verkaufspfad, Verkauf im Fenster immer möglich zum Wert × Verkaufsfaktor) ist der Vermittler für Menschen eine Versicherung: sinnvoll vor dem Saisonende, wenn die Entwicklung den Wert drücken kann. Beim Neubau der Verhandlung (`OLY_VERHANDLUNG=neu`, Verkauf an Gebote gebunden) wird er zum garantierten Ausweg ohne Käufer. Keine Messung der KI-Wirkung (Messläufe nur nach Chris' Ja).
