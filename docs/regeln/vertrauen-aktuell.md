# Ein Vorstandsvertrauen (Stempel `vertrauenAktuell`, 22.12.)

Fund aus Testlauf C: Die Budget-Freigabe las das gespeicherte Vertrauen, die Vorstandsziele zeigten einen frisch berechneten Wert. Am Start von Saison 2 wichen 38 von 40 Teams ab (A-A 7,6 gespeichert, 4,4 berechnet).

Ursache zum Saisonstart: Der Sportchef bekommt jede Saison ein neues `assignedSeasonId`, auch wenn er bleibt. Die Rechnung hielt deshalb jedes Team für eines mit neuem Sportchef und warf das Vertrauen der Vorsaison weg (am Teststand hatten nur 2 von 40 wirklich gewechselt).

Mit Stempel (nur neue Spiele, Rückweg `OLY_VERTRAUEN_AKTUELL=alt`):

1. "Neuer Sportchef" zählt nur bei echtem Wechsel (`changedSeasonId` am Eintrag).
2. Der gespeicherte Wert folgt beim Speichern dem berechneten (`lib/board/vertrauen-abgleich.ts`). Direkt gebuchte Abzüge bleiben stehen, bis sich die Rechnung ändert.

Abfrage nur `vertrauenAktuellAktivFuer(gameState)`.
