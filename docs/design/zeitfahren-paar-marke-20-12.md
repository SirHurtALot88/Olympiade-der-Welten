# Zeitfahren: Paar-Marke bei Support- und Regiekarten (20.12.)

Reine Anzeige, Fingerabdruck e66607abe917 gleich, kein Stempel. Regel (Chris): jede gerechnete Aktion ist sichtbar, Akteur und Ziel stehen zusammen im Bild. Steht eine Paar-Karte („DAR > GRI schiebt an“, Ablösung, Windschatten), soll man im Bild sofort sehen, welche zwei Figuren gemeint sind.

## Was gezeichnet wird
- Ein **Ring** (Ellipse am Boden) um die Füße beider Figuren, ein **Band** (gestrichelte Linie) dazwischen, und ein **Schild** „AKT > ZIEL · Wort“ (Kürzel wie an den Namensschildern). Das Schild sucht sich per Platzsuche einen freien Platz (unter den Füßen, tiefer, seitlich, zuletzt über den Köpfen) ohne Überlappung mit Namensschildern; weit entfernt hängt es an einer dünnen Haltelinie.
- Farbe nach Kartentyp: Support/Hilfe grün, Ablösung und Windschatten (Hinterrad) blau, Nachjagen orange, Beziehungs-Karten in der Farbe der Beziehung (Freund blau, Rivale rot).
- Die Marke steht genau so lange wie die Karte: Support-Karte von ihrem Takt (64-06, `zfSupK`), Regie-Einblender bis `Z.einb.bis`. Weiche Ein- und Ausblendung 0,25 Anzeige-s.

## Regeln
- Nur wenn beide Figuren ganz im Bild stehen und höchstens 2,0 Figurenhöhen auseinander (sonst kein Band über das halbe Bild; im Log als `nie` gezählt; so bleibt das weite Nachjagen ohne Marke, es ist keine Berührung).
- Zeigt die Engine gerade eine Meldung (`[data-zf-meldung]`), blendet die HUD den Regie-Einblender aus (#2774): dann zeichnet auch die Marke nichts. Die Support-Karte (Takt) ist davon nicht betroffen.
- Im Kontakt-Halt mit Stempel `zeitfahrenKontaktNaehe` zeichnet `zfKoMarkeZeichnen` dasselbe Paar schon (Tackle, Anschieben im Halt): keine zweite Marke.
- Nur Lesen: liest Karte und Läuferorte, schreibt nichts in Läufer oder Rechnung.
- **Rückweg-Hebel:** Messhebel `__arena.zfPaarMarke(false)` schaltet die Marke ab (Karten und Kamera bleiben); `zfPaarMarke(null)` wieder an. Sonde `zfPaarMarke()` liefert die stehenden Paare und das Log (`zfPaarLog`, je Karte: wie oft gezeichnet, größte Abstände in Figurenhöhen im Bild, Boden-Metern und Rechnungs-Metern).

## Karten mit Paar
| Karte | Quelle | Paar |
|---|---|---|
| Anschieben, Hilfe (Support-Karte, Banner) | 64-06 `zfSupK` | Akteur, Geholfener |
| Anschieben, Hilfe (Regie-Einblender mit Beziehung) | 61-12 `zfBzHilfeEinblender`, `zfBzMelde` | `paar` der Meldung |
| Ablösung („geht aus dem Wind“) | 61-12 R7 | Führender, Übernehmer |
| Mitgegangen („bleibt am Hinterrad“ = Windschatten) | 61-12 R6 | Mitgeher, Angreifer |
| Nachjagen | 61-12 R6 | Jäger, Gejagter |

`zfRfR6Ereignis(…, marke)` trägt `markePaar` und `markeWort` am Ereignis; die Kamera liest sie nicht.

## Dateien
`arena-engine/61-12` (`zfPaarKarten`, `zfPaarMarkeZeichnen`, Aufruf in `zfRfSchattenAlle`), `65-02` (Zeichenbedingung), `64-06` (Sonde, Log-Reset). Wächter: `SichtSpur.marken`, Prüfung in `tests/arena-sicht-waechter.test.ts`. Aufnahme: `scripts/aufnahme-zeitfahren-paare.mjs`.
