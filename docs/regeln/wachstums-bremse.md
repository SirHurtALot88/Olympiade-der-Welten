# Wachstumsbremse (Stempel `wachstumsBremse`, 22.12.)

**Chris, 22.12.:** „Spielerwachstum stärker bremsen, ja.“

**Chris, 22.12., zur Kurve:** „ok dann max target 5 stärke pro season für ausnahmetalente 4 sind stark 3 sind gut aber hinten raus müsste es auch mal wieder runter gehen“ und „wenn es mir rein um die attribute geht will ich nu rsihcergehen dass der schnitt der reinen attribute nicht 80 irgendwann übersteigt und wir jemanden mit 12x99 haben weißt du?“, dazu „kein deckel also! Weli es muss möglich sein von nem 25er spieler sich auhc hoch zu arbeiten“.

**Chris, 22.12., zur Wiedergeburt:** „ok dann visiere mal an der start AVG von wiedergeburten liegt bei ca 65% toleranz 62-68 würde ihc sagen“

Maß ist überall der **Schnitt der zwölf Attribute** (`reinerSchnitt`; im gestreckten Spiel zugleich die angezeigte Stärke im Profil), nicht der Gesamtwert aus `gesamtwertAusAttributen`.

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `wachstumsBremse` = "neu" (Zahlen `WACHSTUMS_KURVE` in `lib/training/wachstums-kurve.ts`):

1. **Zielhöhe je Spieler** (`zielSchnitt`): Grundschnitt aus der Datenbank (`playerBaselines`) × 1,14 × Talentart, plus 0,8 × (60 − Grundschnitt) für schwache Grundwerte. Über 79 wird sie weich und erreicht 82 nie. **Ausnahmetalente** (Potenzial ab 90) zielen mindestens auf 79,5.
2. **Ankommender Anteil:** Vom Zuwachs aus Training und Einsatz kommt (Abstand zur Zielhöhe / 22) hoch 0,75 an, höchstens alles, mindestens 1 % (**kein Deckel**), ab 30 Jahren nur noch 1 %. So bringt viel Training immer mehr als wenig.
3. **Weiche Tempogrenze** je Saison: 4 Punkte Schnitt bis 23 Jahre, danach 3,2 und 2,4; Talentart 0,7 bis 1,2 (Ausnahme etwa 5); schwache Zielhöhen langsamer (bis 70 %), nahe an der Zielhöhe höchstens 0,35 × Abstand. Darüber bleiben 2 % vom Zuwachs.
4. **Wiedergeborene** (`attributeAusGrundwerten`, `KARRIERE_ZAHLEN.wachstumsBremse`): Schnitt 62 bis 68 % (im Mittel 65 %) des Grundschnitts aus der Datenbank, nicht der angepassten Werte. Profil der Grundwerte, je Attribut ±5 %. Gleich für alle. Fehlen Grundwerte, gilt der neu8-Weg.
5. **Wunderkinder** (Potenzial 90 bis 99) bei der Wiedergeburt 3 % statt 0,4 %: aus ihnen entsteht die Spitze.

Gilt für Kader (`saisonRestFuer`, Buchung und Prognose) und Spieler ohne Kader (`entwickleOhneKaderNeu`). Altersabbau, Grundabbau und negative Leistung bleiben unverändert.

## Zahlen (Rechenmodell mit den echten Funktionen, kein Saisonlauf)

Abbild „Start Saison 6“ aus Lauf 7.

**Verlauf eines Wiedergeborenen** (Schnitt, Talentart normal). „viel“ = 1,5-fache übliche Menge aus Training und Einsatz, „Bank“ = ein Drittel.

| Alter | 18 | 20 | 22 | 24 | 26 | 28 | 30 | 32 | 34 | 36 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tyrael (Grundschnitt 72), viel | 47 | 55 | 63 | 70 | 74 | 76 | 78 | 76 | 71 | 60 |
| Tyrael, normal | 47 | 55 | 62 | 68 | 72 | 74 | 75 | 73 | 69 | 58 |
| Tyrael, Bank | 47 | 51 | 55 | 59 | 61 | 63 | 65 | 63 | 59 | 49 |
| Mittlerer (50), viel | 33 | 39 | 45 | 50 | 53 | 55 | 57 | 54 | 49 | 37 |
| Mittlerer, Bank | 33 | 35 | 38 | 40 | 42 | 44 | 45 | 43 | 38 | 27 |
| Schwacher (35), viel | 23 | 28 | 33 | 38 | 41 | 44 | 46 | 43 | 39 | 29 |
| 25er (Grundschnitt 24), viel | 19 | 25 | 30 | 34 | 37 | 40 | 42 | 39 | 34 | 25 |
| 25er, Bank | 19 | 22 | 24 | 26 | 27 | 29 | 30 | 28 | 23 | 16 |

**Welt, 40 Saisonwechsel** (`scripts/modell-wachstum-bremse-22-12.ts`, Weg der Spieler ohne Kader für alle):

| Wechsel | 0 | 1 | 5 | 10 | 20 | 30 | 40 |
|---|---|---|---|---|---|---|---|
| Weltschnitt | 51,1 | 50,4 | 47,8 | 46,5 | 46,6 | 46,6 | 47,2 |
| höchster Schnitt | 99 | 99 | 95 | 92 | 80 | 79 | 79 |
| Spieler 75 bis 80 | 69 | 66 | 35 | 7 | 17 | 14 | 14 |
| Spieler über 80 | 79 | 71 | 27 | 4 | 2 | 0 | 0 |

Ohne die Regel im selben Modell: Weltschnitt 51 bis 54, 86 bis 178 Spieler über 80.

**Spieler über 80 zu Spielbeginn:** Sie stammen aus der Streckung der Startwerte (`attributSkala`), in den Datenbankwerten liegt niemand über 75. Die Startwerte bleiben unverändert; das wächst sich heraus.

## Stempel und Rückweg

Nur neue Spiele (`stempleWachstumsBremseNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `wachstumsBremseAktivFuer(gameState)`.

**Wiedergeburts-Start einzeln umstellbar:** `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel (wieder 62 bis 80 % vom Potenzial, die Kurve bleibt). Nie von `alt` zurück. Abfrage nur `wiedergeburtsStartNeuAktivFuer(gameState)`.

## Offen

Messung über echte Saisons nur mit Chris' Ja. Das Kadertraining ist im Modell nicht Tag für Tag nachgerechnet (Trainingsmenge als Faktor). Der Wirtschafts-Benchmark kennt den Stempel nicht.
