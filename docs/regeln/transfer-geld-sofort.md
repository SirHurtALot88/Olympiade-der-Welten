# Transfergeld sofort nach Einigung (Stempel `transferGeldSofort`, 22.12.)

**Chris, 22.12., wörtlich:** „Auch wichtig, die Spieler wechseln ja erst zum Transferfenster das Team. Aber sobald der Deal durch ist, fließt auf jeden Fall schon das erste Geld. Das heißt, wenn man einen Spielervermittler nutzt, ist das eine Möglichkeit, auch kurzfristig Geld zu generieren, was man dann ja auch zum Beispiel in Gebäude investieren kann. Man ist ja nicht gezwungen, auf jeden Fall einen neuen Spieler zu holen. Oder man kann auch einen teuren Spieler verkaufen, weil es gerade gut läuft, macht den schnell zu Cash, kauft vielleicht sogar ein Gebäude und einen schwächeren Spieler, damit man das Gebäude schon mal auf der Habenseite hat, sage ich mal. Oder dass man sich den Fanshop oder Artikelshop da verbessert, um ein stetiges Einkommen zu haben. Was weiß ich denn? Es gibt so viele Möglichkeiten.“

## Regel

- **Mit der letzten Bestätigung fließt das Geld**, der Spieler wechselt weiter erst im Fenster. Gilt für alle Wege (direkt, Transferliste, Vermittler, Ausland) und alle Klubs, Mensch und KI. „Letzte Bestätigung“ heißt: Angebot angenommen, Spielergespräch fertig, Abschluss bestätigt (`abschluss-bestaetigung.md`).
- **Ohne Raten** der ganze Preis, **mit Raten** der Sofortbetrag (ist er 0, die erste Rate). Der Rest läuft nach Plan (`abloese-raten`).
- **Vermittlergebühr** (Stempel `verkaufsWege`, 8 %): der Käufer zahlt den ganzen Betrag, beim Verkäufer kommt sofort Betrag minus Gebühr an; beim Wechsel wird sie nicht noch einmal abgezogen. Geplatzt geht genau das zurück, was geflossen ist.
- Der Käufer zahlt im selben Moment, es entsteht kein Geld doppelt. Beim Auslandsverkauf geht der Vermittler-Anteil (Restgehalt, wo es ihn noch gibt) gleich ab.
- **Im Fenster wird nicht noch einmal gebucht:** dort wird nur noch der Rest abgerechnet, das Gezahlte wird abgezogen. Verkaufserlöse zählen nirgends doppelt.
- Gehalt und Einsatz bleiben bis zum Wechsel beim alten Klub, der Mindestkader von 12 gilt wie bisher am Tag des Wechsels.
- **Wer bezahlt ist, ist vergeben:** andere Gebote und Auslandsangebote für den Spieler enden. Die Einigung lässt sich nicht mehr zurücknehmen.

## Fester Deal: geprüft und reserviert bei der Einigung

- **Vor der Zahlung** wird alles geprüft, was den Wechsel im Fenster stoppen könnte, gleich für Menschen und KI: Spieler da und verkäuflich, kein Vorvertrag, Kasse für Ablöse und Handgeld, Vorstand samt Gehaltsbudget, Kaderplatz beim Käufer, genug Spieler beim KI-Verkäufer, beim Auslandsklub dessen Kaufprüfung. Fällt eines durch, fließt nichts und es wird beim nächsten Schritt erneut geprüft.
- **Bis zum Wechsel festgehalten** (beim Käufer): Restablöse dieser Saison, Handgeld, Gehalt und Kaderplatz (`zusagenReserviert`, Marke `vorab.gebunden`).
- **Im Fenster wird nicht neu geprüft.** Vorstand, Kasse, Gehalt, Kaderplatz, Mindestkader, „unverkäuflich“ und der Tauschverkauf des Käufers stoppen einen bezahlten Wechsel nicht mehr. Fällt der Verkäufer dadurch unter 12, füllt er nach (`kader-minimum.md`); scheitert der Tauschverkauf, hat der Käufer vorübergehend einen Spieler mehr.
- **Gesperrt für alle anderen Wege** ist der bezahlte Spieler: kein zweiter Verkauf, keine Vertragsauflösung, kein Vorvertrag.
- **Kein Vorab-Geld**, wenn er vor dem Wechsel von selbst wegfallen kann: Wechsel erst zum Saisonwechsel und Vertrag läuft vorher aus oder es ist seine letzte Saison. Dann bleibt der Deal wie früher offen bis zum Fenster.

## Was noch platzen kann

Nur noch technische Fälle: fehlende Daten (Spieler oder Verein nicht mehr auffindbar, kein Marktwert, keine Gehaltsforderung), ein Programmfehler beim Buchen oder ein Fenster, in dem die Ausführung nie lief. Dann **geht das Geld mit einer Gegenbuchung zurück** (Postfach und Kontoauszug „Ablöse zurück (Wechsel geplatzt)“). Hat der Verkäufer es schon ausgegeben, kann seine Kasse ins Minus gehen.

## Nicht betroffen

- **Vertragslose:** es gibt keinen Verkäufer; das Geld des Käufers ist wie bisher reserviert.
- **Vorverträge:** keine Ablöse.
- **Vorgemerkte Marktverkäufe ohne Käufer** (Preis entsteht erst im Fenster) und Direktverkäufe im offenen Fenster (sofort).
- Auslandsangebote, die erst nach der Saisonmitte angenommen werden, verfallen wie bisher mit dem nächsten Spieltag und werden nicht vorab bezahlt.

## Technik

- Stempel `seasonState.transferGeldSofort` (`lib/resolve/transfer-geld-sofort.ts`, `transferGeldSofortAktivFuer`), **nur neue Spiele**, Rückweg `OLY_TRANSFER_GELD_SOFORT=alt`, Notbremse `alt-sofort`. Schon Gezahltes wird auch nach einem Rückweg verrechnet.
- Ausführung eines bezahlten Wechsels: `vereinbart` (Kauf) und `vorabVollzug` (Verkauf) an den Buchungsdiensten; beide setzt nur der Server, nie der Client.
- Vorab-Zahlung = Ratenplan mit Marke `vorab` in `seasonState.abloeseRatenPlaene`, Rückgabe als Gegenplan (`lib/finance/transfer-geld-vorab.ts`).
- Ein Abgleich für alle Wege: `gleicheTransferGeldAb` (`lib/market/transfer-geld-sofort.ts`), beliebig oft wiederholbar, nach Angebots-, Auslands- und Abschluss-Route, vor dem KI-Fensterlauf und beim Saisonwechsel.
- Verrechnung im Fenster: `verrechneVorab` in `angebot-vorgang.ts` und `auslands-angebote.ts`; Verlauf trägt `vorabBezahlt`.
- Tests: `tests/transfer-geld-sofort.test.ts`, `tests/transfer-geld-sofort-stempel.test.ts`.
