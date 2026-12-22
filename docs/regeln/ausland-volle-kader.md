# Regel `auslandVolleKader`: volle Kader in den Auslands-Ligen 1 (22.12.)

**Chris 22.12. 21:11:** „Und Brumewall soll auf jeden Fall auf 16 oder so hochgehen, zumindest Liga 1. Dann sinkt auch der Marktwert und die sind nicht mehr so stark in Relation zu uns. Und Vesperia sollte 14,5 oder so haben.“
**Chris 22.12. 21:56:** „Dann machen wir bei Aurelien 1 und Solmara 1 den Schnitt wieder auf 16 runter und verschiebt das nach Brumeval und Vesperia [...] Und verschieb auch was von dem Faktor rüber. [...] also Aurelien 0,1 und Solmara 0,5. Und dann 0,5 bei Brumeval oder was das war. Und 0,1 bei Vesperia on top.“
**Chris 22.12. 21:58** hat die Lesart −0,1 / −0,05 / +0,05 / +0,1 bestätigt („das passt so“).

Der Faktor ist als TV-Vielfaches gelesen (die wirksame Geldquelle im Ausland). Rangfolge und freier Markt von 70 sind Festlegungen des Koordinators, keine Zahlen von Chris. Vesperia ist als Liga 1 gelesen.

## Was die Regel tut (Stempel `seasonState.auslandVolleKader`, Abfrage `auslandVolleKaderAktivFuer`)

- **Kader Liga 1:** die Zahlen stehen nur in `VOLLE_KADER_ZIEL` (`lib/schatten/schatten-parameter.ts`); liegt ein Ziel unter dem bisherigen Gebietswert (Aurelien, Solmara), gilt das Ziel. Liga 2 bleibt bei `KADER_ZIEL_GEBIET`. Kein Deckel, keine Zusage.
- **TV-Geld:** `AUSLAND_TV_LANDLOHN` plus `VOLLE_KADER_TV_VERSCHIEBUNG` (Aurelien 4,5 → 4,4, Solmara 2,8 → 2,75, Brumeval 0,75 → 0,8, Vesperia 0,5 → 0,6), in beiden Ligen.
- **Neue Spieler:** kommen welche dazu, füllen Klubs unter ihrem Ziel von selbst weiter auf (beim Start und in den Fenstern).
- **Rangfolge** (`VOLLE_KADER_RANG`): erst Aurelien und Solmara, dann Brumeval, dann Vesperia. Innerhalb eines Rangs reihum, je der billigste bezahlbare Spieler.
- **Freier Markt:** die zusätzlichen Plätze werden nur gefüllt, solange mehr als `VOLLE_KADER_FREI_REST` (70) Spieler frei bleiben. Niemand fällt unter 12 (`kaderSicherung`).
- **Erstverteilung:** die zusätzlichen Plätze (Brumeval, Vesperia) werden vorab mit den billigsten Spielern belegt; ihr Gehalt fehlt beim Rest des Kaders.
- **Gehaltssumme** beim Auffüllen bis `VOLLE_KADER_BREITE` über dem Rahmen (Aurelien und Solmara 30 %, Brumeval 15 %, Vesperia 0).
- **Fenster** (Saisonende, Saisonmitte): wer unter dem Ziel liegt, rückt nach derselben Rangfolge nach; Verträge laufen darunter nicht als Randspieler aus; Klubs bauen erst danach.

Braucht `auslandKader` und `auslandLohn`. **Nur neue Spiele**; Rückweg `OLY_AUSLAND_VOLLE_KADER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

## Messen

`OLY_GELD_DB=<Kopie> npx tsx scripts/schatten/messe-geld-gebiet.ts --draft`, danach `--welt=neu --voll=alt|neu [--unsere=16]` mit den Server-Schaltern in der Umgebung.
