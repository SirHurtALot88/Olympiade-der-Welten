# Wachstumsbremse (Stempel `wachstumsBremse`, 22.12.)

**Chris, 22.12.:** „Spielerwachstum stärker bremsen, ja.“

**Chris, 22.12., zur Wiedergeburt:** „Hatten wir nicht mal gesagt, Wiedergeborene haben noch weniger? Weil wenn die schon so hoch sind und das Potenzial mal eine 99 ist, starten die ja viel zu stark. Das muss ja auch in Korrelation stehen zu dem, wie stark wir trainieren. Und momentan haben wir ja wirklich ein starkes Training, selbst wenn wir es runterregeln. Gibt es ja doch die Möglichkeit, auch wieder hochzukommen. Und genau das möchte ich ja, dass sich das widerspiegelt. Also würde ich eher bei Wiedergeburten sehen, so 50-60%, dass die irgendwo da starten.“

## Befund (Messlauf 7, 5 Saisons, `nacht-21-12`)

- Der Welt-Schnitt der zwölf Attribute je Spieler blieb flach (613, 619, 617, 611, 611, 614). Die Welt blähte sich nicht auf.
- Der steigende Zuwachs der Weiterspielenden (+5,7 bis +11,4) kam aus der Zusammensetzung: Wiedergeborene kehren mit 18 und großer Lücke zum Potenzial zurück. Nie Wiedergeborene lagen stabil bei +5,3 bis +6,6.
- Die einzelnen Sprünge waren groß: rund 22 bis 25 % aller Spieler legten je Saison mehr als +30 zu.

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `wachstumsBremse` = "neu":

1. **Die weiche Saisonbremse beginnt früher** (`WACHSTUMS_BREMSE` in `lib/training/entwicklung-alter.ts`): bis 21 Jahre ab 7, bis 23 ab 6, älter ab 5 Netto-Punkten je Saison auf der alten Skala, statt 36 / 27 / 18.
2. **Wer weit unter seinem Potenzial steht, wird später gebremst**: Start + `jeLuecke` × (Lücke − 15), Lücke in Gesamtwert-Punkten zu Saisonbeginn, `jeLuecke` 1,0 (bis 21) / 0,8 (bis 23) / 0,5 (bis 26) / 0 (älter). Je näher am Potenzial und je älter, desto stärker die Bremse.
**Welt-Ausgleich** (Chris, 22.12.: „dass das durchschnittspotential entsprecend um x% steigt“): liegt der Welt-Schnitt unter seinem Startwert (`weltStart` im Stempel), steigt das Potenzial der Wiedergeborenen um 2 % je 1 % Rückstand, weich begrenzt bei 15 %, je Spieler gestreut; über Potenzial 95 nichts (`KARRIERE_ZAHLEN.ausgleich`). Der Aufschlag summiert sich nie und endet, sobald der Schnitt stimmt. Modell: Welt-Schnitt nach 10 Wechseln 569 statt 536, nach 20 etwa 600 statt 528; Potenzial ab 95 unverändert.

3. **Wiedergeborene starten bei 50 bis 60 % ihres neuen Potenzials** (`KARRIERE_ZAHLEN.wachstumsBremse`) statt 62 bis 80 %.

Kein Deckel: nach dem Start schrumpft der Zuwachs mit derselben Kurve wie bisher. Gilt für Kader (`saisonRestFuer`, Buchung und Prognose) und Spieler ohne Kader (`entwickleOhneKaderNeu`). Altersabbau, Grundabbau und negative Leistung bleiben unverändert.

## Zahlen (nur Rechenmodell, kein Saisonlauf)

Spielstand „Start Saison 6“ aus Lauf 7, Welt-Schnitt am Anfang 614 (`scripts/modell-wachstum-bremse-22-12.ts`, Weg der Spieler ohne Kader für alle).

**Der Welt-Schnitt bleibt mit 50 bis 60 % nicht stabil.** Er sinkt in 10 Wechseln auf 536 (−13 %) und pendelt sich ab etwa dem 11. Wechsel bei 527 bis 537 ein (geprüft bis 22 Wechsel). Median-Spieler 615 → 519, die obersten 10 % 833 → 804.

| Wechsel | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Welt-Schnitt | 601 | 589 | 578 | 570 | 560 | 554 | 550 | 543 | 538 | 536 |

**Weg eines Wiedergeborenen** (Schnitt aus 172, Stärke auf der Potenzial-Skala; in Klammern die angezeigte Stärke im gestreckten Spiel):

| Alter | Potenzial 99 | Potenzial 75 |
|---|---|---|
| 18 | 55 (52) | 41 (29) |
| 19 | 61 (62) | 45 (36) |
| 20 | 66 (70) | 49 (41) |
| 21 | 70 (78) | 51 (46) |
| 22 | 73 (84) | 54 (50) |
| 23 | 75 (88) | 56 (54) |
| 24 | 77 (92) | 58 (57) |
| 25 | 78 (95) | 59 (59) |
| 26 | 79 (97) | 60 (61) |
| 27 | 80 (97) | 62 (63) |

Die angezeigte Stärke endet bei 99. Das entspricht etwa 80 auf der Potenzial-Skala; ein Potenzial darüber ist im gestreckten Spiel nicht voll erreichbar.

**Was ein stabiler Schnitt kosten würde:** ein zusätzlicher Aufhol-Schub für junge Spieler mit großer Lücke wurde im Modell probiert (nicht gebaut). Mittlerer Schub: Welt 566, ein 99er steht schon mit 20 bei angezeigt 87. Starker Schub: Welt stabil bei 610 bis 625, dafür holen Wiedergeborene fast alles in ein bis zwei Saisons auf (bis 20 Jahre +117 je Saison). Langsames Aufholen und stabiler Schnitt gehen mit diesem Start nicht zusammen.

**Normale Spieler** (nie wiedergeboren, je Saison): 21–23 etwa +21, 24–27 +10 bis +12, 28–30 +3 bis +5, 31–32 −3 bis 0, ab 33 −21 bis −24. Kader-Prognose der 585 Kader-Spieler (`scripts/modell-wachstum-kader-22-12.ts`, dieselbe Rechnung wie die Buchung):

| Alter | n | ohne Bremse | mit Bremse | über +30 ohne | mit |
|---|---|---|---|---|---|
| bis 20 | 143 | +27,5 | +23,4 | 36 % | 24 % |
| 21–23 | 106 | +23,8 | +19,2 | 28 % | 9 % |
| 24–27 | 144 | +13,9 | +11,0 | 6 % | 0 % |
| 28–30 | 66 | +6,3 | +5,3 | 3 % | 0 % |
| 31–32 | 30 | −1,2 | −1,3 | 0 % | 0 % |
| ab 33 | 96 | −20,5 | −20,5 | 0 % | 0 % |
| alle | 585 | +11,7 | +9,1 | 16 % | 8 % |

## Stempel und Rückweg

Nur neue Spiele (`stempleWachstumsBremseNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `wachstumsBremseAktivFuer(gameState)`.

**Wiedergeburts-Start einzeln umstellbar:** `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel (wieder 62 bis 80 %, die Bremse bleibt). Nie von `alt` zurück. Abfrage nur `wiedergeburtsStartNeuAktivFuer(gameState)`.

## Offen

Messung über echte Saisons nur mit Chris' Ja. Der Wirtschafts-Benchmark kennt den Stempel nicht.
