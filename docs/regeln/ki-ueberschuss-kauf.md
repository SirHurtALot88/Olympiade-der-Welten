# Reiche KI-Klubs kaufen bessere Spieler (Stempel `kiUeberschussKauf`, 01.01.)

**Chris, 01.01.:** „problem ist dass die dann eher BESSERE spieler kaufen müssten irgendwann, also die avg stärke müsste schon hoch gehen“ — „das muss dringend geändert werden“ — „dass ein club auch früher bereit ist etwas mehr auszugeben und nicht nur auf ertragslose zu setzen? die reichen clubs in echt sind da ja auch eher bereit als ein 2. liga club der gut wirtschaften MUSS“ — „ich will ja clubs eigentlich nicht fürs sparen bestrafen ich will nur dass sie was mit ihrem geld machen“.

Rückweg `OLY_KI_UEBERSCHUSS=alt` (ab dem nächsten gewerteten Spieltag). Gilt in neuen Spielen ab Saison 1, in laufenden ab dem nächsten Spieltag. Abfrage `kiUeberschussKaufAktivFuer`. Code `lib/market/ueberschuss-kauf.ts`.

**Überschuss** = Kasse minus ein Jahresgehalt; in der 2. Liga zählt nur die Hälfte; Geldverleiher nie.

| Was | Regel |
|---|---|
| Preis | Höchstpreis zwischen KI-Klubs wächst stufenlos von 1,3 (Stars 1,5) in Richtung 2 × Marktwert, je mehr Überschuss im Verhältnis zum Preis |
| Kaufwille | für klare Verstärkungen (über 115 % des Achtbesten) sinkt die Lohnt-sich-Schwelle mit dem Überschuss |
| Ziele | wer ohnehin Nein sagt („Zwei Ja“), belegt keinen Gebotsplatz mehr; das nächste Ziel rückt nach (alle KI-Klubs) |
| Ersetzter | nimmt ihn bei uns keiner, kauft ihn ein Auslandsklub, der ihn wirklich will (echter Klub, keine Garantie, keine Geister-Transfers) |

Unverändert: Gehalt, Vorstandsrahmen, Rücklage, Mindestkader, Marktwert.

## Offen
- Kurzer Überhang bis 20 im Fenster (erst kaufen, dann verkaufen), auch für Menschen (Chris 01.01. „bau das so ein“): eigener Schritt. Bis dahin kann ein Klub über 16 nur kaufen, wenn dabei einer geht, über 17 praktisch nicht.
- Teams, die ein Mensch voll an die KI delegiert, bekommen weiter keine Käufer-Gebote (nur `controlMode` ai).

## Kurzer Ueberhang im Fenster (Stempel `fensterUeberhang`, Rueckweg `OLY_FENSTER_UEBERHANG=alt`)
- Im Fenster zur Saisonmitte und zum Saisonwechsel darf jeder bis zwei ueber den Hoechstkader (bis 20), auch Menschen.
- Chris, 02.01.: „man darf mit übervollem kader gar nicht aus dem transferfenster raus“. Die Grenze gilt fuer Mensch und KI gleich.
- Zeitpunkt zur Mitte: mit Kalender am Ende von Winterwoche 3, ohne Kalender vor den Aufstellungen des naechsten Spieltags, nie mitten in der Buchung eines Spieltags. Danach gibt es keinen Ueberhang mehr, auch wenn Spieltag 11 noch nicht gespielt ist.
- KI und Menschen mit delegierten Verkaeufen verkaufen automatisch an einen echten Klub, den Billigsten der Bank zuerst. Nimmt ihn keiner, wird sein Vertrag aufgeloest (bis 02.01. blieb er im Kader).
- Wer selbst verkauft und zu viele hat, kommt nicht weiter: „Fertig“ und Aufstellung nennen den Grund, der Knopf fuehrt zum Verkauf. Ohne Kaeufer hilft Vertrag aufloesen. Ein automatisches Aufloesen gibt es fuer ihn nie.
- Wer fuer den Spieltag aufgestellt ist, wird nie automatisch verkauft oder aufgeloest. So bleibt D2 buchbar, wenn D1 schon gebucht ist.
- Reiche KI-Klubs nennen nur Ziele, deren Abloese der Vorstand freigibt, sonst platzt das Angebot und sie gehen leer aus.
