# Vorstand: Kassensturz und Bauen in der Saison (Bau PR 1, 13.12.)

Konzept: `vorstand-baufreigabe-konzept-13-12.md` (PR #2209). Dieser Bau ist PR 1 (Kassensturz, Baufreigabe, Bauen in der Saison, KI-Bau). PR 2 (die Bitten „Baubudget“ und „Transferbudget vormerken“ im Vorstandsgespräch) folgt in einem eigenen Thread.

## Chris' Antworten (13.12. 21:56)
1. Bauen zwischen den Spieltagen: ja, für jeden. 2. Höhe erstmal ok (Vorstands-Quote vom Erwirtschafteten). 3. Jedes Team im Plus bekommt etwas, anteilig. 4. Im laufenden Spiel schon ab dem nächsten Termin. 5. KI-Bitten dürfen, müssen nicht (nicht in PR 1).

## Was gebaut ist
| Stück | Ort |
|---|---|
| Stempel `seasonState.vorstandBaufreigabe`, Notbremse `aus-sofort` | `lib/resolve/vorstand-baufreigabe.ts` (aus `scripts/neue-regel.mjs`) |
| Die eine Rechnung (`rechneKassensturz`), Buchung (`bucheKassensturzNachSpieltag`), Vorschau, Postfach-Text | `lib/finance/vorstand-baufreigabe-kassensturz.ts` |
| Baufreigabe im Vorstands-Stand (`stand.bau`), Zahlweg, harte Prüfung | `lib/finance/vorstand-budgetfreigabe.ts` |
| Buchung nach `bucheSpieltagFinanzen` im Spieltagsabschluss | `lib/season/matchday-progress-service.ts` |
| Bauen in der Saison: neue Aktion `facility_build` | `lib/foundation/game-phase-action-policy.ts`, `app/api/facilities/upgrade/route.ts` |
| KI baut aus der Baufreigabe | `lib/ai/ai-baufreigabe-bau-service.ts` |
| Postfach (Quelle `baufreigabe`, Info) | `lib/foundation/inbox-neue-meldungen.ts` |
| Anzeige: Zeile „Baufreigabe“ in der Freigabe-Karte, Kachel in der Kopfzeile, Hinweistexte je Reiter | `app/foundation/facilities-v2/` |
| Messung am Abbild | `scripts/messe-baufreigabe-abbild.ts` |

## Regeln im Detail
- **Termine:** nach dem Spieltag Nummer ⌊n·k/4⌋ für k = 1, 2, 3 (bei 20 Spieltagen 5, 10, 15). Saisons unter 8 Spielttagen haben keinen.
- **Rechnung:** E = Summe `cashDelta` der Spieltag-Buchungen. S = Prognose-Endkasse − Sicherheitsboden der nächsten Saison (`schaetzeFreigabeNaechsteSaison`). Quote = wirksame Transfer-Quote, höchstens 100 %. Anspruch = Quote × min(E, S), Freigabe = Anspruch − schon Freigegebenes, nie über Kasse − Sicherheitsboden, Beträge unter 0,1 C zählen als nichts. Kein Plus, keine gesunde Kasse, Kredit dieser Saison oder Sparauflage: 0 mit Grund im Klartext.
- **Zustand:** `seasonState.vorstandBudget[team].baufreigabe = { summe, gebaeudeBisher, termine[] }`. Jeder Termin steht mit Grund drin (auch bei 0), das macht die Buchung idempotent und speist Postfach und Anzeige. Die Freigabe verfällt mit der Saison (neuer Zustand je Saison), das Geld bleibt in der Kasse.
- **Zahlweg:** `ausgegebenTransfer = Käufe + Gebäude − verbaut-aus-Baufreigabe`. Nur Bauten NACH der ersten Freigabe (`gebaeudeBisher`) zahlen aus ihr, damit sie nie rückwirkend Topf zurückgibt. `nutzbar = min(offen, Kasse − Topf frei − Sicherheitsboden)`. `pruefeGebaeudeGegenStand` erlaubt Kosten bis Topf frei + nutzbar; Käufe sehen weiter nur den Topf.
- **Bauen in der Saison:** `facility_build` ist im Management-Fenster wie bisher offen, mit der Regel zusätzlich in `season_active`; nicht in der Saisonabrechnung. Wartung und Rückbau bleiben `facility_apply`. Der Fehlercode des Servers blieb `phase_blocked:facility_apply:`, damit die Oberfläche unverändert mappt.
- **KI:** direkt nach dem Kassensturz, je Team höchstens eine Stufe, Wahl nach dem Score des vorhandenen KI-Gebäudeplans; nur was in der Saison fertig wird, sonst wird aufgespart; mit Merklisten-Zielen höchstens die Hälfte der Saison-Freigabe. Menschen-Teams mit delegiertem Bereich „Gebäude“ gleich. Zahlung über dieselbe Vorschau/Anwenden-Strecke wie beim Menschen.
- **Stempel-Abweichung:** laufende Spielstände bekommen die Regel ab dem nächsten gewerteten Spieltag (Standard des Kerns, `neuErstAbSaisonwechsel` aus). Der CF1-Spielstand (6 Spieltage gebucht) hat „alt“ bis Spieltag 6 und „neu“ ab Spieltag 7, der erste Kassensturz ist also nach Spieltag 10. Das ist der einzige Stempel dieser Art seit den Saison-Stempeln und steht deshalb in `docs/regeln/wirtschaft.md` und im Kopf des Resolvers.
- **Rückwege:** `OLY_VORSTAND_BAUFREIGABE=alt` (nächster gewerteter Spieltag: kein neuer Kassensturz, Bauen nur im Fenster, schon freigegebenes Geld bleibt nutzbar), `aus-sofort` (sofort, auch bereits gebuchte Freigaben ausgeblendet). Nur Server.
- **Messknopf nur für Läufe:** `setzeKassensturzAnteilFaktorFuerMessung` (Lauf C, halber Anteil), gesetzt von `scripts/miss-teamfinanzen-saison.ts --baufreigabe-faktor 0.5`; im Spiel immer 1.

## Messung (Konzept Abschnitt 9)
Aufbau: `scripts/miss-teamfinanzen-saison.ts --von-anlage <Anlage> --seasons 3 --arena-modus quick-sim`, 32 KI-Teams, zwei unabhängige Anlagen (Basis 1 und 2), je A = `OLY_VORSTAND_BAUFREIGABE=alt`, B = neu, C = neu mit halbem Anteil (`--baufreigabe-faktor 0.5`). Auswertung `scripts/auswerte-baufreigabe-messung.ts`. Der Lauf A2 wurde in Saison 3 vom Speicherwächter beendet; für Basis 2 gelten Saison 1 und 2.

| Basis / Saison | Baufreigabe B (Teams) | Δ Liga-Wert B / C | Δ Stärke unteres Viertel B / C | Kader < 10 | mit Schulden |
|---|---|---|---|---|---|
| 1 / S1 | 0 C (0) | +0,02 % / −0,07 % | −0,07 % / −0,07 % | 0 | 0 |
| 1 / S2 | 9,1 C (3) | +1,12 % / +1,44 % | +0,89 % / +0,70 % | 0 | 0 |
| 1 / S3 | 3,8 C (3) | +0,68 % / +2,17 % | +1,98 % / +1,10 % | 0 | 0 |
| 2 / S1 | 0,2 C (1) | +0,17 % / +0,07 % | +0,03 % / +0,17 % | 0 | 0 |
| 2 / S2 | 13,9 C (5) | −0,46 % / −0,56 % | +1,12 % / +0,13 % | 0 | 0 |

**Abbruchkriterien des Konzepts nicht ausgelöst:** Liga-Wert bleibt innerhalb ±3 %, das untere Viertel liegt nie mehr als 1 % unter A (es liegt fast immer darüber), kein Team unter dem Pflichtkader, kein neuer Notkredit.

**Ehrlicher Befund zur Messwelt:** In frisch angelegten Spielen ist das Ergebnis je Spieltag etwa 0 bis leicht negativ (Basis 1: viele Teams ab Saison 2 mit Kasse unter 0, schon in Lauf A). Dort greift der Kassensturz kaum (Saison 1 praktisch 0 C, Saison 2 und 3 bei 0 bis 5 Teams). Auf dem echten Abbild (Chris' Spielstand, Ergebnis im Schnitt +1,31 C je Team und Spieltag) bekommen dagegen alle 32 Teams etwas: nach Spieltag 10 im Schnitt 11,6 C, Liga-Summe 363 C, nach Spieltag 15 kumuliert 17,2 C je Team (`/tmp`-Ausgabe von `scripts/messe-baufreigabe-abbild.ts`). Die Wirkung hängt also an der Wirtschaft des Spielstands, nicht an einem festen Betrag; das ist so gewollt (Vorstand belohnt nur, was erwirtschaftet wurde).
