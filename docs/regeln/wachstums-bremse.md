# Wachstumsbremse (Stempel `wachstumsBremse`, 22.12.)

**Chris, 22.12.:** „Spielerwachstum stärker bremsen, ja.“

## Befund (Messlauf 7, 5 Saisons, `nacht-21-12`)

- Der Welt-Schnitt der zwölf Attribute je Spieler blieb **flach** (613, 619, 617, 611, 611, 614). Die Welt bläht sich nicht auf.
- Der in der Messung steigende Zuwachs der Weiterspielenden (+5,7 bis +11,4) kommt aus der **Zusammensetzung**: Wiedergeborene kehren mit 18 und großer Lücke zum Potenzial zurück und wachsen dann mit +36. Spieler, die nie wiedergeboren wurden, lagen stabil bei +5,3 bis +6,6. Der Zuwachs je Alter blieb über die Saisons nahezu gleich.
- Die einzelnen Sprünge sind aber groß: rund 22 bis 25 % aller Spieler legen je Saison mehr als +30 zu, 9 % mehr als +50.
- Weiterspielende müssen den Verlust der Wiedergeburten ausgleichen. Wer nur bremst, lässt die Welt schrumpfen.

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `wachstumsBremse` = "neu" gelten zwei Dinge:

1. **Die weiche Saisonbremse beginnt früher** (`WACHSTUMS_BREMSE` in `lib/training/entwicklung-alter.ts`): bis 21 Jahre ab 7, bis 23 ab 6, älter ab 5 Netto-Punkten je Saison auf der alten Skala (in einem gestreckten Spiel etwa 12 / 10 / 9) statt 36 / 27 / 18. Danach schrumpft der Zuwachs mit derselben Kurve wie bisher. Kein Deckel, nie 0, wer mehr hätte, bekommt weiter mehr. Gilt für Kader (`saisonRestFuer`, Buchung und Prognose) und Spieler ohne Kader (`entwickleOhneKaderNeu`).
2. **Wiedergeborene starten näher an ihrem neuen Potenzial** (`KARRIERE_ZAHLEN.wachstumsBremse`): 70 bis 86 % statt 62 bis 80 %. Ohne das würde die Welt trotz gleichem Ziel schrumpfen.

Altersabbau, Grundabbau und negative Leistung bleiben unverändert.

## Zahlen (Rechenmodell, kein Saisonlauf)

Spielstand „Start Saison 6“ aus Lauf 7, 12 Saisonwechsel, Attributpunkte je Spieler und Saison (`scripts/modell-wachstum-bremse-22-12.ts`, Weg der Spieler ohne Kader für alle; er trifft die Messung je Alter gut):

| Alter | ohne Bremse | mit Bremse |
|---|---|---|
| bis 20 | +40 bis +44 | +22 bis +26 |
| 21–23 | +25 bis +30 | +17 bis +21 |
| 24–27 | +13 bis +18 | +10 bis +15 |
| 28–30 | +5 bis +8 | +3 bis +8 |
| 31–32 | −4 bis +2 | −3 bis 0 |
| ab 33 | −18 bis −27 | −19 bis −27 |
| Weiterspielende | +11 bis +14 | +5 bis +7 |
| Anteil über +30 | 24–26 % | 8–11 % |
| Welt-Schnitt am Ende | 634 | 635 |

Kader-Weg (`scripts/modell-wachstum-kader-22-12.ts`, Saison-Prognose aller 585 Kader-Spieler, dieselbe Rechnung wie die Buchung):

| Alter | n | ohne Bremse | mit Bremse | über +30 ohne | mit |
|---|---|---|---|---|---|
| bis 20 | 143 | +27,5 | +20,6 | 36 % | 13 % |
| 21–23 | 106 | +23,8 | +18,3 | 28 % | 5 % |
| 24–27 | 144 | +13,9 | +10,9 | 6 % | 0 % |
| 28–30 | 66 | +6,3 | +5,3 | 3 % | 0 % |
| 31–32 | 30 | −1,2 | −1,3 | 0 % | 0 % |
| ab 33 | 96 | −20,5 | −20,5 | 0 % | 0 % |
| alle | 585 | +11,7 | +8,2 | 16 % | 4 % |

## Stempel und Rückweg

Nur neue Spiele (`stempleWachstumsBremseNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `wachstumsBremseAktivFuer(gameState)`.

**Wiedergeburts-Start einzeln umstellbar:** `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel (wieder 62 bis 80 %, die stärkere Bremse bleibt). Nie von `alt` zurück. Abfrage nur `wiedergeburtNaeherAktivFuer(gameState)`.

## Offen

Messung über echte Saisons nur mit Chris' Ja. Der Wirtschafts-Benchmark kennt den Stempel nicht.

## Zehn Saisonwechsel mit altem und neuem Wiedergeburts-Start (nur Modell, 22.12.)

Abbild Lauf 7, Start Saison 6, Welt-Schnitt der zwölf Attribute am Anfang 614.

| Variante | Welt-Schnitt nach 10 Wechseln | Median-Spieler | Weiterspielende je Saison | Zuwachs über 30 |
|---|---|---|---|---|
| ohne Bremse, 62 bis 80 % | 626 | 619 | +11 bis +13 | 24 bis 26 % |
| Bremse, 62 bis 80 % | 588 | 580 | +5,5 bis +9 (steigt wieder) | 11 bis 15 % |
| Bremse, 70 bis 86 % | 626 | 624 | +5 bis +7 | 9 bis 11 % |

