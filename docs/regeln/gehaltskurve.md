# Gehaltskurve (Scheibe L1, 19.12.)

Quelle der Idee: `transferwelt/gehalt-fm-vergleich.md` (Vorschlag L1), `gesamtkonzept.md` Abschnitt 18 Zeile 3a. Chris-Vorgabe: Stars überproportional teurer, untere 25 % etwas günstiger, Gesamtsumme der Liga-Gehälter gleich.

## Regel in einem Satz

Die Gehaltsforderung eines **neuen** Vertrags (Kauf, Draft, Verlängerung) bekommt einen Statusfaktor nach Marktwert-Perzentil, so dass Gehalt ÷ Marktwert mit der Stärke **steigt** (heute fällt es von 0,33 beim Ersatz auf 0,26 bei der Spitze).

## Stempel und Rückweg

- Stempel `seasonState.gehaltskurve`, Abfrage nur `gehaltskurveFuer(gameState)` bzw. `gehaltskurveAktivFuer(gameState)` (`lib/resolve/gehaltskurve.ts`).
- Server-Schalter `OLY_GEHALTSKURVE`: leer oder `alt` = heutiges Gehalt (**Standard alt**), `neu` = Kurve, `alt-sofort` = Notbremse (wirkt sofort für jeden Spielstand).
- Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem nächsten gewerteten Spieltag, aber nur für **neue** Verträge und Verlängerungen; bestehende Verträge behalten ihr Gehalt (das gebuchte `rosterEntry.salary` wird nie umgerechnet).
- Kein Wertungsbezug (Arena unberührt, Fingerabdruck unverändert, keine Messläufe nötig).

## Eine Rechenstelle

`lib/contracts/gehaltskurve.ts`, Funktion `gehaltskurveFaktorFuer(gameState, player)` (1, wenn der Stempel alt ist).

1. Perzentil nach Marktwert in der ganzen Spielerliste (stabil, auch im Draft ohne Verträge).
2. Statusfaktor stetig mit Stützstellen in der Mitte der Stufen: unterste 25 % 0,92, Mitte 1,00, 75–90 % 1,08, 90–98 % 1,18, oberste 2 % 1,30 (`GEHALTSKURVE_STUETZEN`).
3. Normierung n = Σ Gehalt ÷ Σ (Gehalt × f), damit die Summe gleich bleibt. Gerechnet über die **Spieler unter Vertrag**, sobald die Kader gefüllt sind (mindestens 10 je Team), sonst über die ganze Liste.
4. Faktor = f(p) × n. Er steht **außerhalb der Klammer 0,5–1,45** der Forderung, wie die Laufzeit-Forderung.

## Wo die Rechenstelle gefragt wird

- Vorschau und Verhandlung: `buildContractNegotiationPreview` (Eingabe `gehaltskurveFaktor`, skaliert `baseExpectedSalary`, eigene Zeile „Gehaltskurve“ im Forderungs-Hover). Aufrufer: Kauf (`transfermarkt-local-service`) und Verlängerung (`contract-renewal-service`).
- Grundgehalt für Draft-Festkonditionen und KI-Schnellkauf (`transfermarkt-local-service`, beide `baseSalary`).
- KI-Wahl der Laufzeit bei Verlängerung und beim Halten (`contract-renewal-service`, `vertragswert-spielstand`), damit W den echten Preis sieht.
- KI-Empfehlung im Kauf (`recommendContractOfferForPlayer`, Eingabe `gehaltskurveFaktor`) für die zwei Aufrufer in `transfermarkt-local-service`.

## Bekannte Lücke (nächste Scheibe)

Die vier KI-Planer (`ai-transfermarkt-preview-service`, `chunked-redraft-topup-service` ×2, `ai-market-plan-apply-service`) rufen `recommendContractOfferForPlayer` noch **ohne** Faktor. Das gebuchte Gehalt trägt die Kurve (der Kauf läuft über `transfermarkt-local-service`), nur die Vorab-Empfehlung der Planer sieht das Referenzgehalt ohne Kurve. Bei Standard alt ohne Wirkung.

## Tabelle am Abbild (19.12., nur Rechnung, kein Messlauf)

`npx tsx scripts/gehaltskurve-tabelle.ts --abbild /tmp/abbild.sqlite` (Kopie des Live-Abbilds; ohne `--abbild` aus `data/generated/oly-player-stats.json`). Normierung über die 439 Spieler unter Vertrag (Draft-Stand der Kopie), Faktor je Stufe im Mittel:

| Stufe nach Marktwert | MW von–bis | Faktor | Gehalt ÷ MW alt | Gehalt ÷ MW neu |
|---|---|---|---|---|
| unterste 25 % | 2,6–17,2 | 0,93 | 0,314 | 0,291 |
| 25–75 % | 17,2–35,6 | 1,01 | 0,289 | 0,291 |
| 75–90 % | 35,6–48,6 | 1,09 | 0,271 | 0,297 |
| 90–98 % | 48,6–70,0 | 1,20 | 0,261 | 0,313 |
| oberste 2 % | 70,0–114,3 | 1,29 | 0,250 | 0,323 |

Teuerster Spieler (MW 114): Gehalt 26,5 → 34,5. Summe der Gehälter der Spieler unter Vertrag: alt = neu (Abweichung 0,00 %). Würde man statt über die Kader über alle 2.984 Spieler normieren, läge die Kader-Summe um etwa +6 % (Kader sind oberlastig), deshalb die Normierung über die Verträge.

## Offen (Modell, nicht in dieser Scheibe)

Wirkung auf Apron-Linien (Linie 1 = 1,2 × Median) und Sponsor-Topf: Modell W0b zeigt Luxussteuer Σ ×1,8, Teams über Linie 1 3,1 → 4,6, Notkredit ungefähr gleich, also unkritisch. Vor dem Einschalten (`OLY_GEHALTSKURVE=neu` auf dem Server) braucht es Chris' Ja und eine Gegenprobe an einer Kopie.
