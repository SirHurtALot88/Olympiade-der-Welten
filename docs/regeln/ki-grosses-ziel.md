# KI-Klubs: ein großes Ziel (29.12.)

Regel `seasonState.kiGrossesZiel` (`lib/resolve/ki-grosses-ziel.ts`): neue Spiele ab Start, laufende ab der nächsten Saison. Rückweg
`OLY_KI_GROSSES_ZIEL=alt`. Rechnung: `lib/ai/ki-grosses-ziel.ts`, Einbau in `lib/ai/kaeufer-gebot.ts`. Nur die Kaufseite.

## Anlass

Fünf-Saisons-Lauf (29.12.): nur 4 bis 6 % der Käufe waren Topspieler, das Budget ging in viele kleine Käufe.

## Regel

- **Groß** ist, wer beim Klub unter die besten drei käme, gemessen auf der Hauptachse seiner Linie (`klub-philosophie.md`), ohne Linie auf der Summe der vier Achsen.
- **Zuerst** bietet der Klub auf den stärksten großen Kandidaten, den er bezahlen kann. Er darf die Kaufschwelle überspringen und geht bis 15 % über die Forderung.
  Sein Geld ist damit reserviert; die übrigen Gebote nehmen nur, was bleibt.
- **Klappt es nicht** (überboten, Klub oder Spieler sagt Nein), kommt der nächste Kandidat, sonst kauft er wie bisher.
- **Höchstens einer je Fenster.** Offene und in diesem Fenster gebuchte Käufe zählen.
- **Mindestkader geht vor.** Unter dem Mindestkader gibt es kein großes Ziel.
- **Keine neuen Schulden:** Ablöse plus Gehaltsrest muss aus Kasse und sicheren Einnahmen gehen, die Reserve des Managers bleibt liegen; die Vorstandsgrenze gilt weiter.
  Wer das nicht kann, lässt das große Ziel aus.
- Vertragslose sind nicht Teil der Regel (Auffüll-Wege unverändert).

## Messung (29.12., Kopien der Stände aus dem Fünf-Saisons-Lauf, kein Saisonlauf)

Preseason Saison 2, vier Marktrunden: mit den echten Kassen ändert sich nichts (15 Käufe, die Klubs haben meist 0 bis 10 C frei).
Dieselbe Runde mit 50 C mehr je Klub (nur Gedankenspiel): Käufe unter die besten drei 4 → 13 (6 → 24 %), Geld auf diese 138 → 673 C,
Käufe 63 → 54, Schulden und kleinster Kader gleich, Rechenzeit 54 → 60 s.
