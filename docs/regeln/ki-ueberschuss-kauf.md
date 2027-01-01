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
- Fensterschluss (Spieltag nach der Mitte bzw. neue Saison): KI und Menschen mit delegierten Verkaeufen verkaufen automatisch an einen echten Klub.
- Wer selbst verkauft und zu viele hat, kommt nicht weiter, bis er wieder bei hoechstens 18 ist (Koordinator 01.01., leicht aenderbar).
- Nimmt keinen Ueberzaehligen jemand, bleibt er im Kader (keine Geister-Transfers).
- Reiche KI-Klubs nennen nur Ziele, deren Abloese der Vorstand freigibt, sonst platzt das Angebot und sie gehen leer aus.
