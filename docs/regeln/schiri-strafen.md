# Geldstrafen für Karten (Stempel `kartenStrafen`, 30.12.)

Chris 29.12. (Entscheidungskarte): **„Nach Gehalt, wie vorgeschlagen.“** Nur neue Spiele. Rückweg `OLY_KARTEN_STRAFEN=alt`, Notbremse `aus-sofort`.

## Rechnung

- Spieltagslohn = Jahresgehalt / 20 (Jahresgehalt mindestens 1 C).
- Gelb ¼, Zeitstrafe ½, Rot 2 Spieltagslöhne; je früherer Karte der Saison +50 % auf die nächste.
- Jede gebuchte Karte kostet, auch aus dem harten Einsatz. Eine Ermahnung ist keine Karte und kostet nichts.

## Wer zahlt, wohin das Geld geht

- Hausregel je Team: `klub` (Standard) oder `spieler` (`seasonState.kartenStrafenStand.hausregel`). Einen Schalter in der App gibt es noch nicht.
- Zahlt der Spieler, wird der Betrag vom Gehalt einbehalten (Spieler haben keine Kasse); die Klubkasse bleibt unberührt.
- Alle Strafen gehen in den Topf ihrer Liga und in derselben Buchung zu gleichen Teilen an deren Klubs zurück.
- Welt: beim Klub als Zahler ist die Summe je Liga null. Beim Spieler als Zahler wächst die Kassensumme um den Betrag, der sonst als Gehalt das Spiel verlassen hätte; die Geldregel zieht ihn in der Folgesaison vom Soll ab (`geld-plan-nebenkosten.ts`, nur unter `geldPlanKosten`).

## Code

`lib/resolve/karten-strafe-buchung.ts` (Rechnung, Buchung aus `bucheKartenNachSpieltag`, idempotent mit den Karten), Stempel `lib/resolve/karten-strafen.ts`, Kontoauszug-Arten `strafe_karte`, `strafe_einbehalt`, `strafen_topf`. Der alte Brief S01 (fest 2 C) kommt unter der Regel nicht. Offen: Gespräch (Schritt 2) und Anzeige (Schritt 3), Bauplan `strafen-persoenlichkeit-29-12` im Projektordner.
