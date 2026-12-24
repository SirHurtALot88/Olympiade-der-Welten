# Lieblingsspieler des Vorstands: verlängern statt halten (24.12.)

**Chris, 24.12.:** „sollen spieler immer nur bis zum saisonende bleiben? gehts dabei nicht eher darum den vertrag zu verlängern? weil bis zum saisonende bleibt er regulär ja sowieso“

## Regel (Stempel `lieblingZiel`, ersetzt „halten“)

1. Das Ziel heißt „Vertrag mit X verlängern“. Offen, bis in dieser Saison unterschrieben ist.
2. Verlängert +0,3 · noch offen ±0 · verkauft −1,0 (Werte unverändert; Gesprächs-Zusage und Vorstands-Freigabe wie bisher).
3. Läuft der Vertrag mit dieser Saison aus und ist er nach dem letzten Spieltag nicht verlängert, zählt das wie ein Verkauf (−1,0). Der Vorstand rechnet vor dem Vertragsfenster ab, eine Unterschrift danach zählt nicht mehr.
4. Kein Minus für Auslaufen, wenn während der Saison nicht verlängert werden konnte (Saison-1-Draft-Vertrag ohne `verlaengerungPlan`, In-Saison-Verlängern abgeschaltet), bei delegierten Verträgen oder freigegebenem Spieler. Ebenso wenn er nicht will: seine gespeicherte Moral vom letzten Spieltag sagt „verlängert nicht“ (`refuses_extension`, die Sperre des Verhandlungstischs). Eine einzelne Absage am Tisch oder ein knappes Vorstandsbudget entschuldigen nicht.
5. Läuft der Vertrag länger, kostet Nicht-Verlängern nichts. Der Zieltext sagt, ob und ab wann verlängert werden kann.
6. Nur Mensch-Teams (KI-Teams haben das Ziel wie bisher nicht).

## Code

`lib/board/liebling-ziel.ts` (Vertragslage und Satz), `baueLieblingsspielerZiel` in `lib/board/vorstand-ziele-erweitert.ts`, Office-Karte `OfficeVorstandTab.tsx` (Knopf „Vertrag verlängern“ öffnet den Verhandlungstisch).

## Stempel und Rückweg

`seasonState.lieblingZiel`, Abfrage `lieblingZielNeuFuer(gameState)`. Gilt für neue und laufende Spiele (ab dem nächsten gewerteten Spieltag bzw. sofort, solange keiner gebucht ist). Eine durchgespielte oder abgerechnete Saison bleibt unverändert, keine Nachbuchung. `OLY_LIEBLING_ZIEL=alt` ist der Rückweg.
