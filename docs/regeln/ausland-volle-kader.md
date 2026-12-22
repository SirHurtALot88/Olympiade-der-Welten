# Regel `auslandVolleKader`: volle Kader in den Auslands-Ligen 1 (22.12.)

**Chris 22.12. 21:11:** „ich will quasi, dass Aurelien 1 und Solmara 1 im Schnitt 18 haben. Die sollen ihr Team wirklich komplett vollballern, weil warum nicht? Die haben doch die Kohle. Und Brumewall soll auf jeden Fall auf 16 oder so hochgehen, zumindest Liga 1. Dann sinkt auch der Marktwert und die sind nicht mehr so stark in Relation zu uns. Und Vesperia sollte 14,5 oder so haben. [...] sonst kaufen wir am Ende den kompletten Transfermarkt noch leer, aber dann hat wenigstens fast jeder ein Team. Na, zur Not muss ich halt neue Spieler bauen“

Rangfolge, freier Markt von 70 und die Gehaltszahlen sind Festlegungen des Koordinators und des Baus, keine Zahlen von Chris. Vesperia ist als Liga 1 gelesen.

## Was die Regel tut (Stempel `seasonState.auslandVolleKader`, Abfrage `auslandVolleKaderAktivFuer`)

- **Wunschkader Liga 1:** die Zahlen stehen nur in `VOLLE_KADER_ZIEL` (`lib/schatten/schatten-parameter.ts`). Liga 2 bleibt bei `KADER_ZIEL_GEBIET`. Kein Deckel, keine Zusage.
- **Neue Spieler:** kommen welche dazu, füllen Brumeval und Vesperia von selbst weiter auf (beim Start und in den Fenstern). Probe mit 170 Kopien von Bankspielern (MW 15 bis 30): Brumeval 15,8, Vesperia 14,3 statt 15,7 und 12,9.
- **Rangfolge** (`VOLLE_KADER_RANG`): erst Aurelien und Solmara, dann Brumeval, dann Vesperia. Innerhalb eines Rangs reihum, je der billigste bezahlbare Spieler.
- **Freier Markt:** die zusätzlichen Plätze werden nur gefüllt, solange mehr als `VOLLE_KADER_FREI_REST` (70) Spieler frei bleiben. Niemand fällt unter 12 (`kaderSicherung`).
- **Erstverteilung:** die zusätzlichen Plätze werden vorab mit den billigsten Spielern belegt. Aurelien und Solmara zahlen sie obendrauf aus der Kasse, Brumeval und Vesperia sparen sie beim Rest des Kaders (`VOLLE_KADER_VORAB_ABZUG`).
- **Gehaltssumme** beim Auffüllen auf den Wunschkader bis `VOLLE_KADER_BREITE` über dem Rahmen (Aurelien und Solmara 30 %, Brumeval 15 %, Vesperia 0).
- **Fenster** (Saisonende, Saisonmitte): wer unter dem Wunschkader liegt, rückt nach derselben Rangfolge nach; Verträge laufen unter dem Wunschkader nicht als Randspieler aus; Klubs bauen erst danach.

Braucht `auslandKader` und `auslandLohn`. **Nur neue Spiele**; Rückweg `OLY_AUSLAND_VOLLE_KADER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

## Messen

`OLY_GELD_DB=<Kopie> npx tsx scripts/schatten/messe-geld-gebiet.ts --draft`, danach `--welt=neu --voll=alt|neu` mit den Server-Schaltern in der Umgebung.
