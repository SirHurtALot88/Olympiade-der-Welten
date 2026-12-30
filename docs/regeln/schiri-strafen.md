# Geldstrafen für Karten (Stempel `kartenStrafen`, 30.12.)

Chris 29.12. (Entscheidungskarte): **„Nach Gehalt, wie vorgeschlagen.“** Nur neue Spiele. Rückweg `OLY_KARTEN_STRAFEN=alt`, Notbremse `aus-sofort`.

## Rechnung

- Spieltagslohn = Jahresgehalt / 20 (Jahresgehalt mindestens 1 C).
- Gelb ¼, Zeitstrafe ½, Rot 2 Spieltagslöhne; je früherer Karte der Saison +50 % auf die nächste.
- Jede gebuchte Karte kostet, auch aus dem harten Einsatz. Eine Ermahnung ist keine Karte und kostet nichts.

## Wer zahlt, wohin das Geld geht

- Hausregel je Team: `klub` (Standard) oder `spieler` (`seasonState.kartenStrafenStand.hausregel`). Schalter im Gespräch und im Kontoauszug (`HausregelSchalter.tsx`, `POST /api/ereignisse/hausregel`); er gilt ab der nächsten Karte und wechselt den Zahler aller Karten, deren Gespräch noch offen ist (`stelleHausregelUm`).
- Zahlt der Spieler, wird der Betrag vom Gehalt einbehalten (Spieler haben keine Kasse); die Klubkasse bleibt unberührt.
- Alle Strafen gehen in den Topf ihrer Liga und in derselben Buchung zu gleichen Teilen an deren Klubs zurück.
- Welt: beim Klub als Zahler ist die Summe je Liga null. Beim Spieler als Zahler wächst die Kassensumme um den Betrag, der sonst als Gehalt das Spiel verlassen hätte; die Geldregel zieht ihn in der Folgesaison vom Soll ab (`geld-plan-nebenkosten.ts`, nur unter `geldPlanKosten`).

## Code

`lib/resolve/karten-strafe-buchung.ts` (Rechnung, Buchung aus `bucheKartenNachSpieltag`, idempotent mit den Karten), Stempel `lib/resolve/karten-strafen.ts`, Kontoauszug-Arten `strafe_karte`, `strafe_einbehalt`, `strafen_topf`. Der alte Brief S01 (fest 2 C) kommt unter der Regel nicht. Anzeige (Schritt 3): `app/foundation/gespraech/KartenGespraechFenster.tsx`, Texte in `karten-modell.ts`. Bauplan `strafen-persoenlichkeit-29-12` im Projektordner.

## Gespräch (Schritt 2)

- Brief bei Rot oder ab der dritten Karte der Saison, vor dem nächsten Spieltag, auf eigenem Platz (`karte`, belegt keinen Brief-Takt). Je Spieler und Spieltag eines, für die teuerste Karte. Kein Gespräch für Karten des letzten Spieltags der Saison.
- Antworten (Moral einsichtig / normal / stur): Passt schon +1/+5/+6 (Klub zahlt), Rügen 0/−2/−6 (Klub), Zahlt selbst −4/−7/−10 (Spieler), Klubstrafe obendrauf −8/−13/−18 (Spieler doppelt, die zweite Strafe in den Liga-Topf). Einsichtig: fair, disciplined. Stur: diva, renegade, feisty.
- Die Antwort ersetzt die Hausregel für diese Karte (Buchung nur als Unterschied). Ohne Antwort (Frist) gilt, was die Hausregel gebucht hat, samt Moral von „Passt schon“ bzw. „Zahlt selbst“.
- Gleiches Maß: hat ein anderer mit derselben Kartenart mehr oder weniger selbst gezahlt, verlieren faire Mitspieler und Freunde des härter Bestraften 1 Moral.
- KI und delegierte Manager, aus Manieren/Harmonie: Manieren ≥ 9 „Zahlt selbst“, beim zweiten Mal Klubstrafe; ≥ 5,5 „Zahlt selbst“; ≤ 2,5 bei Harmonie < 8 „Passt schon“; sonst „Rügen“. Star mit Moral < 40: eine Stufe milder.
- Gemerkt für die Prägung: `kartenStrafenStand.gespraeche` (Spieler, Antwort, Haltung, Saison).

Code: `lib/ereignisse/karten-gespraech.ts`. Alle Moralzahlen und Schwellen sind ungemessene Vorschläge.
