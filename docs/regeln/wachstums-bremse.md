# Wachstumsbremse (Stempel `wachstumsBremse`, 22.12.)

**Chris, 22.12.:** „Spielerwachstum stärker bremsen, ja.“

**Chris, 22.12., zur Kurve:** „ok dann max target 5 stärke pro season für ausnahmetalente 4 sind stark 3 sind gut aber hinten raus müsste es auch mal wieder runter gehen“ und „wenn es mir rein um die attribute geht will ich nu rsihcergehen dass der schnitt der reinen attribute nicht 80 irgendwann übersteigt und wir jemanden mit 12x99 haben weißt du?“, dazu „kein deckel also! Weli es muss möglich sein von nem 25er spieler sich auhc hoch zu arbeiten“.

**Chris, 22.12., zur Wiedergeburt:** „ok dann visiere mal an der start AVG von wiedergeburten liegt bei ca 65% toleranz 62-68 würde ihc sagen“

Maß ist überall der **Schnitt der zwölf Attribute** (im gestreckten Spiel ist das zugleich die angezeigte Stärke im Profil).

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `wachstumsBremse` = "neu":

1. **Zielhöhe je Spieler** (`zielSchnitt`, `lib/training/wachstums-kurve.ts`): Grundschnitt aus der Datenbank (`playerBaselines`) × 1,12 × Talentart, plus 0,4 × (60 − Grundschnitt) für schwache Grundwerte. Über 78 wird sie weich und erreicht 80 nie.
2. **Ziel-Zuwachs je Saison** (`zielZuwachs`): 0,24 × Lücke zur Zielhöhe, weich begrenzt durch das Tempo 5 (bis 23 Jahre), 4 (bis 26), 3 (bis 29), ab 30 nichts. Talentart: Wunder 1,2-faches Tempo, stockend 0,7.
3. **Weiche Saisonbremse um das Ziel** (`kurvenFaktor`, `kurvenWeich`): frei bis 30 % des Ziels, dann ausgleitend auf 110 % des Ziels; darüber bleiben 3 % vom ungebremsten Zuwachs. **Kein Deckel**, viel Training bringt weiter mehr.
4. **Wiedergeborene** (`attributeAusGrundwerten`, `KARRIERE_ZAHLEN.wachstumsBremse`): Schnitt 62 bis 68 % (im Mittel 65 %) des Grundschnitts aus der Datenbank, nicht der angepassten Werte. Profil der Grundwerte, je Attribut ±5 %. Gleich für alle. Fehlen Grundwerte, gilt der neu8-Weg.

Gilt für Kader (`saisonRestFuer`, Buchung und Prognose) und Spieler ohne Kader (`entwickleOhneKaderNeu`). Altersabbau, Grundabbau und negative Leistung bleiben unverändert. Karriereende, Potenzial und Talentart werden wie bisher gezogen; die **Höhe** hängt am Grundschnitt, nicht mehr am neu gezogenen Potenzial.

## Zahlen (Rechenmodell mit den echten Funktionen, kein Saisonlauf)

Abbild „Start Saison 6“ aus Lauf 7.

**Verlauf eines Wiedergeborenen** (Schnitt, Mittel aus 40 Würfen, Talentart normal). „gut“ = 1,5-fache übliche Trainingsmenge, „Schnitt“ = übliche, „Bank“ = ein Fünftel.

| Alter | 18 | 20 | 22 | 24 | 26 | 28 | 30 | 32 | 34 | 36 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tyrael (Grundschnitt 72), gut | 47 | 57 | 66 | 72 | 76 | 78 | 79 | 77 | 73 | 62 |
| Tyrael, Schnitt | 47 | 57 | 65 | 71 | 75 | 77 | 78 | 76 | 72 | 61 |
| Tyrael, Bank | 47 | 52 | 56 | 61 | 64 | 67 | 70 | 68 | 64 | 53 |
| Mittlerer (Grundschnitt 50), gut | 33 | 40 | 46 | 50 | 53 | 55 | 56 | 54 | 49 | 37 |
| Mittlerer, Bank | 33 | 35 | 36 | 38 | 39 | 40 | 41 | 39 | 35 | 24 |
| Schwacher (Grundschnitt 35), gut | 23 | 27 | 31 | 35 | 37 | 39 | 40 | 38 | 34 | 25 |
| Schwacher, Bank | 23 | 24 | 25 | 26 | 27 | 27 | 28 | 26 | 23 | 15 |

Ein Ausnahmetalent wie Tyrael wächst auch mit üblichem Training fast bis ans Ziel; deutlich darunter bleibt es erst, wenn es kaum trainiert.

**Welt, 40 Saisonwechsel** (`scripts/modell-wachstum-bremse-22-12.ts`, Weg der Spieler ohne Kader für alle):

| Wechsel | 0 | 1 | 5 | 10 | 20 | 30 | 40 |
|---|---|---|---|---|---|---|---|
| Weltschnitt | 51,1 | 50,3 | 47,7 | 46,4 | 46,1 | 45,9 | 46,3 |
| höchster Schnitt | 99 | 99 | 95 | 92 | 82 | 75 | 76 |
| Spieler ab 70 | 291 | 248 | 130 | 82 | 26 | 22 | 15 |
| Spieler ab 75 | 148 | 138 | 62 | 15 | 8 | 1 | 2 |
| Spieler über 80 | 79 | 71 | 28 | 4 | 1 | 0 | 0 |

Ohne die Regel im selben Modell: Weltschnitt 51 bis 54, 86 bis 178 Spieler über 80. Mit der Regel sinkt der Schnitt um etwa 9 %, und die Spitze wird klein: nur noch eine Handvoll Spieler ab 75.

**Spieler über 80 zu Spielbeginn:** Sie stammen aus der Streckung der Startwerte (`attributSkala`), in den Datenbankwerten liegt niemand über 75. Die Startwerte bleiben unverändert; sie wachsen nicht weiter und verschwinden mit Abbau und Wiedergeburt.

## Stempel und Rückweg

Nur neue Spiele (`stempleWachstumsBremseNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `wachstumsBremseAktivFuer(gameState)`.

**Wiedergeburts-Start einzeln umstellbar:** `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel (wieder 62 bis 80 % vom Potenzial, die Kurve bleibt). Nie von `alt` zurück. Abfrage nur `wiedergeburtsStartNeuAktivFuer(gameState)`.

## Offen

Messung über echte Saisons nur mit Chris' Ja. Das Kadertraining ist im Modell nicht Tag für Tag nachgerechnet (Trainingsmenge als Faktor). Der Wirtschafts-Benchmark kennt den Stempel nicht.
