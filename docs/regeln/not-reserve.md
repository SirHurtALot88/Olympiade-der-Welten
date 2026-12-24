# Kleine Notreserve statt Cash-Horten (Chris, 20.12.)

**Wortlaut (15:19):** „Cash-Reserve an sich muss niedriger sein und vielleicht müssen die Schwellen dann auch niedriger sein, wo es runtergeht auf 90, 80 oder 70 % … damit das nicht so schnell triggert und dass das vielleicht dann auch nur für so Sachen gilt wie, ich verkaufe einen Spieler, okay, dann bekommst du 85 % davon wieder rein oder 90 … Es muss eine kleine Reserve geben, die dann wirklich Notreserve ist, die man dann anzapfen könnte, wenn es sein muss, wofür man dann ja ein Gespräch mit dem Vorstand führen kann. Aber 60 bis 130 auf der hohen Kante zu halten, das ist wild.“ **Freigabe (17:17):** „Ja, weniger Cash-Reserve ist abgesegnet.“

Befund: Teams hielten im Mittel fast eine Saison Gehälter als Kasse (Kasse ÷ Einnahmen 0,79). Wer sein Geld ausgibt, hat 50 bis 60 C Marktwert-Vorsprung.

Stempel `seasonState.notReserve` (`lib/resolve/not-reserve.ts`), Rückweg `OLY_NOT_RESERVE=alt`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gilt in allen Modi. Abfrage nur über `notReserveFuer(gameState)` bzw. die Helfer (`notReserveAktivFuer`, `notReserveRuecklageFaktorFuer`, `notReserveErloesFreiFuer`), nie `process.env`.

## Was die Regel tut

| Baustein | alt | neu | Stelle |
|---|---|---|---|
| Rücklage des Vorstands | Rücklage nach Finanzwert (5 bis 25 %) und Gehaltspuffer 0,35 × Gehaltsbudget | 0,75 × Rücklage nach Finanzwert, **kein** Gehaltspuffer | `berechneKiRuecklage` (Faktor), `berechneVorstandBudgetStand` |
| Quote nach Vertrauen | 100/90/80/70/50 % (ab 7,5 / 5 / 3 / 1,5) | 100/90/80/70 % ab 5 / 3 / 1,5 / darunter, die 50 % entfallen | `VORSTAND_STUFEN_NEU`, `vorstandStufenFuer(gameState)` |
| Verkaufserlöse im Fenster | 100 % frei | wie die Freigabe des Vorstands (bis 23.12. fest 90 %, siehe unten) | `verkaufserloeseFreiAnteil(quote, gameState)`, Stand-Feld `erloesFrei` |
| KI-Puffer | Liquiditätspuffer und Runway-Reserve voll | Puffer × 0,3, Runway-Hortfaktor × 0,35 | `planner-cash-buffer-policy.ts`, `ai-team-cash-reserve-service.ts` |
| KI investiert Überhang | Nach-Opt-Zukauf erst ab Kasse ÷ Gehalt ≥ 1,1 | Schwellen × 0,55 | `planner-post-opt-upgrade-policy.ts` |
| Gehaltsforderung | unabhängig vom Weltfaktor | KI-Kauf: × Mittel des Weltfaktors (diese und nächste Saison), Elastizität 1 | `konjunkturForderungFuer`, `kaufForderungsFaktorFuer` |

Die menschliche Gehaltsverhandlung bleibt unverändert. Anzeigen (Office, Finanzen, Verkaufsfenster, Postfach) lesen dieselben Funktionen („Gezeigt = gebucht“).

## Modellzahlen (Benchmark `scripts/wirtschafts-benchmark/horten.ts`, 3 Saaten × 40 Saisons, Konjunkturfolge)

| Fall | Kasse Ø | Kasse ÷ Einnahmen | Notkredite je Saison (von 200 Klubs) | Top 6 OLY-1 |
|---|---|---|---|---|
| A heute | 90,5 | 0,79 | 3,9 | 223 |
| L neu (diese Regel) | 66,6 | 0,56 | 14,0 | 266 |

Keine Pleiten. Die Reserve allein zu senken bringt nichts (nur mehr Notkredite); erst der Überhang als Kaufbudget und Gehälter, die der Konjunktur folgen, bewegen die Spielstärke. Bericht: `/mnt/project-files/wirtschafts-benchmark/horten-20-12/vorschlag.md`.

## Offen

Ein Messlauf am echten Spiel (nicht nur Modell) steht aus; er kostet Zeit und braucht Chris' Ja.

## Verkaufserlös hängt an der Freigabe (Chris, 24.12.)

**Wortlaut:** „die quoten pasen nicht, bei 100% vom vorstand müssten auch 100% vom verkauf ins budget laufen nciht 90%“.

Ersetzt die Zeile „Verkaufserlöse im Fenster“ oben: vom Erlös wird so viel frei, wie der Vorstand gerade freigibt (100 / 90 / 80 / 70 %, nie über 100 %; mit „Alles auf eine Karte“ 100 %). Der Rest bleibt wie bisher gesperrt auf dem Konto. Bei 80 und 70 % ist das weniger als die früheren 90 %. Gilt für Mensch und KI.

Stempel `seasonState.erloesNachFreigabe` (`lib/resolve/erloes-nach-freigabe.ts`), nur zusammen mit `notReserve` (ohne `notReserve` bleiben Erlöse zu 100 % frei). Rückweg `OLY_ERLOES_NACH_FREIGABE=alt`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten noch nicht gewerteten Spieltag. Keine Kasse wird bewegt, gerechnet wird nur der freie Teil. Abfrage nur über `verkaufserloeseFreiAnteil(quote, gameState)`.
