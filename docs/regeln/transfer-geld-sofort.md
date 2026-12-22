# Transfergeld sofort nach Einigung (Stempel `transferGeldSofort`, 22.12.)

**Chris, 22.12., wörtlich:** „Auch wichtig, die Spieler wechseln ja erst zum Transferfenster das Team. Aber sobald der Deal durch ist, fließt auf jeden Fall schon das erste Geld. Das heißt, wenn man einen Spielervermittler nutzt, ist das eine Möglichkeit, auch kurzfristig Geld zu generieren, was man dann ja auch zum Beispiel in Gebäude investieren kann. Man ist ja nicht gezwungen, auf jeden Fall einen neuen Spieler zu holen. Oder man kann auch einen teuren Spieler verkaufen, weil es gerade gut läuft, macht den schnell zu Cash, kauft vielleicht sogar ein Gebäude und einen schwächeren Spieler, damit man das Gebäude schon mal auf der Habenseite hat, sage ich mal. Oder dass man sich den Fanshop oder Artikelshop da verbessert, um ein stetiges Einkommen zu haben. Was weiß ich denn? Es gibt so viele Möglichkeiten.“

## Regel

- **Mit der letzten Bestätigung fließt das Geld**, der Spieler wechselt weiter erst im Fenster. Gilt für alle Wege (direkt, Transferliste, Vermittler, Ausland) und alle Klubs, Mensch und KI. „Letzte Bestätigung“ heißt: Angebot angenommen, Spielergespräch fertig, Abschluss bestätigt (`abschluss-bestaetigung.md`).
- **Ohne Raten** der ganze Preis, **mit Raten** der Sofortbetrag (ist er 0, die erste Rate). Der Rest läuft nach Plan (`abloese-raten`).
- Der Käufer zahlt im selben Moment, es entsteht kein Geld doppelt. Beim Auslandsverkauf geht der Vermittler-Anteil (Restgehalt, wo es ihn noch gibt) gleich ab.
- **Im Fenster wird nicht noch einmal gebucht:** dort wird nur noch der Rest abgerechnet, das Gezahlte wird abgezogen. Verkaufserlöse zählen nirgends doppelt.
- Gehalt und Einsatz bleiben bis zum Wechsel beim alten Klub, der Mindestkader von 12 gilt wie bisher am Tag des Wechsels.
- **Wer bezahlt ist, ist vergeben:** andere Gebote und Auslandsangebote für den Spieler enden. Die Einigung lässt sich nicht mehr zurücknehmen.
- Bezahlt wird nur, wenn der Wechsel nach heutigem Stand stattfinden kann (Spieler da, Käufer hat das Geld und einen Kaderplatz, KI-Verkäufer hat genug Spieler). Sonst fließt nichts, und es wird beim nächsten Schritt erneut geprüft.

## Platzt ein fester Wechsel doch

Die Ausführung im Fenster prüft alles neu (überboten, Kader voll, Kader am Minimum, Vorstand-Budget oder -Gehalt, Kasse, Gehalt zu niedrig, kein Tausch, Fenster vorbei, Spieler nicht mehr da, Saisonwechsel). Scheitert er, **geht das Geld mit einer Gegenbuchung zurück** (Postfach und Kontoauszug „Ablöse zurück (Wechsel geplatzt)“). Hat der Verkäufer es schon ausgegeben, kann seine Kasse ins Minus gehen. Die Vorstands-Genehmigung des Käufers für das Gehalt prüft die Zahlung nicht vorab, deshalb ist das der wahrscheinlichste Fall.

## Nicht betroffen

- **Vertragslose:** es gibt keinen Verkäufer; das Geld des Käufers ist wie bisher reserviert.
- **Vorverträge:** keine Ablöse.
- **Vorgemerkte Marktverkäufe ohne Käufer** (Preis entsteht erst im Fenster) und Direktverkäufe im offenen Fenster (sofort).
- Auslandsangebote, die erst nach der Saisonmitte angenommen werden, verfallen wie bisher mit dem nächsten Spieltag und werden nicht vorab bezahlt.

## Technik

- Stempel `seasonState.transferGeldSofort` (`lib/resolve/transfer-geld-sofort.ts`, `transferGeldSofortAktivFuer`), **nur neue Spiele**, Rückweg `OLY_TRANSFER_GELD_SOFORT=alt`, Notbremse `alt-sofort`. Schon Gezahltes wird auch nach einem Rückweg verrechnet.
- Vorab-Zahlung = Ratenplan mit Marke `vorab` in `seasonState.abloeseRatenPlaene`, Rückgabe als Gegenplan (`lib/finance/transfer-geld-vorab.ts`).
- Ein Abgleich für alle Wege: `gleicheTransferGeldAb` (`lib/market/transfer-geld-sofort.ts`), beliebig oft wiederholbar, nach Angebots-, Auslands- und Abschluss-Route, vor dem KI-Fensterlauf und beim Saisonwechsel.
- Verrechnung im Fenster: `verrechneVorab` in `angebot-vorgang.ts` und `auslands-angebote.ts`; Verlauf trägt `vorabBezahlt`.
- Tests: `tests/transfer-geld-sofort.test.ts`, `tests/transfer-geld-sofort-stempel.test.ts`.
