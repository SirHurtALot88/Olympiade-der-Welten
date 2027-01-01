# Arme Klubs aus der Gehaltsfalle (Stempel `gehaltsFalle`, 01.01.)

Chris, 01.01., zu den Vorschlägen: überbezahlte Spieler loswerden „ja!“; Gehalt an Einnahmen binden „jaein -> kommt auf die taktik an, alte veteranen können kurzfristig helfen ziele zu erreichen“; Leihen mit Gehaltszuschuss „das wäre smart vor allem aus dem ausland“; erste Gebäudestufen billiger „das hatte ich bei kleineren teams schon so erwartet“.

Rückweg `OLY_GEHALTSFALLE=alt` (ab dem nächsten gewerteten Spieltag). Abfrage `gehaltsFalleFuer`. Code und Zahlen `lib/ai/gehalts-falle.ts`. Alle Zahlen Vorschläge, kein Saisonlauf.

Die 1,2-C-Stufe ist von der Reserve „Kader vor Gebäuden“ (`klub-haltung.md`) ausgenommen.

**Klamm** ist ein KI-Klub, dessen Gehälter über den festen Einnahmen liegen. **Überteuert** ist ein Gehalt ab dem 1,35-Fachen des Üblichen je Marktwert und mindestens 0,8 C darüber. Offensive Manager dürfen ihren besten drei bis zum 1,8-Fachen zahlen. Das Alter spielt keine Rolle.

Ein klammer Klub:

- verlängert keinen überteuerten Vertrag, auch nicht zu gesenktem Gehalt (vorher ging jede Senkung durch). Am Mindestkader (12) bleibt er.
- plant keine überteuerten Zugänge (nicht im Startdraft, erst ab 12 Spielern).
- leiht aus dem Ausland zuerst, von unten (günstigstes Gehalt, das ihn verstärkt), ohne Leihgebühr, mit 50 % Gehaltsanteil; eigenes Kontingent von 4 je Fenster. Im Inland ebenfalls 50 %.

Für alle Klubs (auch Menschen): Stufe 1 von Fanshop und Marketing-Zentrale kostet 1,2 C und hat keinen Unterhalt.

Auf die Transferliste kommt ein zu teures Gehalt schon heute (`ki-markt-liste`, ab dem 1,4-Fachen); daran ändert diese Regel nichts.
