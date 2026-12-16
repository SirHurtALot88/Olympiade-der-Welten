# Formkarten: volle Stärke und Minuskarten verteilt (16.12.)

Anlass (Chris, 16.12.): „moment ne +4 karte soll +4 geben und +8 bei passender farbe das ist auch immernoch so! bitte anpassen“ und
„im schnitt oder median sollten ja eher 50% der Karten positiv und 50% negativ sein“.

## Befund

- Seit der Farbregel vom 18.11. zählte eine Karte nur halb: +4 gab +2 Eignung für alle, +4 bei passender Disziplinfarbe (`FARBREGEL_PM`: `alleFremd` 0,5, `allePassend` 1,0, Träger +0,5).
- Die **Ziehung** der Karten ist sauber symmetrisch (Live-Stand CF1: 439 positive, 439 negative, Mittel +4,96 / −5,07).
- Die **gespielten** Karten sind es nicht (CF1 nach 7 von 20 Spieltagen: 122 positiv, 323 negativ = 73 % negativ; B-B spielte 14 Minus und 0 Plus). Ursache ist die KI-Saisonplanung
  (`lib/ai/ai-form-card-season-plan.ts`): Minuskarten werden zuerst auf die billigsten Primärplätze gelegt, Gleichstand gewinnt der frühere Spieltag, und `improveByRelocation`
  zieht sie wieder dorthin. Alle Minuskarten (Pflicht) liegen dadurch in den ersten Tagen, die Pluskarten warten auf die guten Plätze weiter hinten. Über die ganze Saison gleicht sich das aus, nach wenigen Spieltagen sieht es schief aus.

## Regel (Stempel `seasonState.formkartenStaerke`, je Spieltag, nur Battle)

| | alt | neu |
|---|---|---|
| Karte +4, fremde Disziplinfarbe | +2 | **+4** |
| Karte +4, passende Disziplinfarbe | +4 | **+8** |
| Farbträger zusätzlich | +0,5 × Wert | +0,5 × Wert (unverändert) |
| Gegenfarbe (Plus/Minus) | 0,25 × Wert | 0,25 × Wert (unverändert) |
| KI legt Minuskarten | auf die billigsten frühen Plätze | gleichmäßig über die Resttage (`minusVerteilen`) |

Die Kartenwerte selbst (2/4/6/8, Plus- und Minuskarte je Spieler) und die Minuskarten-Pflicht bleiben. Ein Spielstand rechnet gebuchte Spieltage alt zu Ende und ab dem nächsten neu.
Rückweg `OLY_FORMKARTEN_STAERKE=alt` (compose, nur Server).

## Wo es sitzt

- `lib/lineups/formkarten-farbregel.ts`: `FARBREGEL_STAERKE`, `FARBREGEL_STAERKE_PLUSMINUS`.
- `lib/morale/form-moral-regeln.ts`: `resolveFormMoralRegeln(env, gameState, matchdayId)` setzt `staerke`; `farbregelAusRegeln` wählt die Konstanten. Adapter (Arena), Einsatzliste, Vorstellungstafel, Wertung und KI lesen alle diese eine Funktion.
- `berechneKartenWirkung` liest ohne mitgegebene Regeln jetzt den Stempel aus dem Spielstand (vorher fiel die Vorstellungstafel auf die Umgebungs-Voreinstellung zurück, auch bei Plus/Minus).
- KI-Plan: `buildAiFormCardSeasonPlan({ minusVerteilen })`.

## Kapitän (offen, wartet auf Messung)

Der Kapitän bekommt überall dieselbe +30 % Eignung (Zuschlag = Faktor × Eignung, `mitAufschlag` hebt alle gewichteten Attribute um genau diesen Anteil). Der Motor setzt Eignung aber je Disziplin
verschieden in Leistung um (Sättigung, Zeitmessung, Rangvergleich); deshalb kommt im Ergebnis im TDM etwa +40 %, im Zeitfahren etwa +13 % an. Die Angleichung braucht eine frische Messung je Disziplin
(`scripts/miss-kapitaen-arena.mjs`); die Faktoren von 28.11. zielten auf ×1,5 und sind veraltet.
