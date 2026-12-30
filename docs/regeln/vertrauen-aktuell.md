# Ein Vorstandsvertrauen (Stempel `vertrauenAktuell`, 22.12.)

Fund aus Testlauf C: Die Budget-Freigabe las das gespeicherte Vertrauen, die Vorstandsziele zeigten einen frisch berechneten Wert. Am Start von Saison 2 wichen 38 von 40 Teams ab (A-A 7,6 gespeichert, 4,4 berechnet).

Ursache zum Saisonstart: Der Sportchef bekommt jede Saison ein neues `assignedSeasonId`, auch wenn er bleibt. Die Rechnung hielt deshalb jedes Team für eines mit neuem Sportchef und warf das Vertrauen der Vorsaison weg (am Teststand hatten nur 2 von 40 wirklich gewechselt).

Mit Stempel (nur neue Spiele, Rückweg `OLY_VERTRAUEN_AKTUELL=alt`):

1. "Neuer Sportchef" zählt nur bei echtem Wechsel (`changedSeasonId` am Eintrag).
2. Der gespeicherte Wert folgt beim Speichern dem berechneten (`lib/board/vertrauen-abgleich.ts`). Direkt gebuchte Abzüge bleiben stehen, bis sich die Rechnung ändert.

Abfrage nur `vertrauenAktuellAktivFuer(gameState)`.

## Vertrauen merken (28.12., nur Tempo, `lib/board/vertrauen-merker.ts`)

Der Abgleich rechnet die Ziele aller Klubs nur noch, wenn sich etwas geändert hat, das die Rechnung lesen kann. Kennung: SHA-1 über den Spielstand ohne die Felder in `NICHT_GELESEN`; ein neues Feld zählt von selbst mit. Je Klub lässt sich nicht trennen, weil die Ziele Ränge über alle Klubs messen.

- Wer die Rechnung ein ausgenommenes Feld lesen lässt, macht den Mitleser in `tests/vertrauen-merker.test.ts` rot und streicht es dort aus der Liste.
- Einträge großer Listen (Spieler, Leistungen, Ergebnisse, Archiv) werden je Objekt einmal gehasht: sie werden neu gebaut, nie im Objekt geändert.
- Schalter `OLY_VERTRAUEN_MERKEN=aus` (wie vorher), `=pruefen` (rechnet trotzdem und meldet Abweichungen).

## Vorstandstisch: Vorschau und Buchung (30.12.)

- Die Kosten von „Notrücklage anzapfen“ wirken erst bei der nächsten Festlegung (`ERST_BEI_ABRECHNUNG`), nicht in der laufenden Saison.
- Ein Zieltausch oder höheres Ziel zählt weiter sofort. Die Vorschau am Tisch rechnet das mit (`lib/board/vertrauen-vorschau.ts`): gezeigt = gebucht.
