# Klub-Beziehung und Manager-Gedächtnis (`klubGedaechtnis`)

Stand 27.12., Paket KM1 des Konzepts Transfermarkt und Klubbeziehungen. Nur neue Spiele.
Rückweg: `OLY_KLUB_GEDAECHTNIS=alt` (ab nächstem Wechsel) bzw. `alt-sofort`.

## Was gemerkt wird

Nur, was wirklich passiert ist: Handschlag (Wechsel ausgeführt, beide Seiten), freches Gebot (unter 60 % der Forderung),
geplatztes Gespräch, weggeschnappter Spieler, Kredit zwischen Klubs zurückgezahlt oder verpasst.
Menschen haben keine Akte: sie erinnern sich selbst.

- **Klub-Beziehung** (`seasonState.klubBeziehung["VON>ZU"]`, −5 bis +5): startet beim Rivalitätsblatt, weiche Bremse, je Saison ein Fünftel zurück.
- **Manager-Akte** (`seasonState.managerAkte[gmId]`): hängt an der Person und zieht beim Klubwechsel mit. Taktiker vergessen langsam, Draufgänger schnell.
- Stufen: befreundet (ab 3), gut bekannt (ab 2), neutral, angespannt (ab −2), verfeindet (ab −4).

## Was bewegt wie viel

Skala −5 bis +5. Stufen: befreundet ab 3, gut bekannt ab 2, angespannt ab −2, verfeindet ab −4.

| Tat | Klub | Manager (zählt am Tisch halb) |
|---|---|---|
| gutes Geschäft (ab 10 C) | +0,8 | +0,6 |
| Kredit pünktlich zurückgezahlt (ab 10 C) | +1,6 | +1,2 |
| freches Gebot | 0 | −0,3 |
| geplatztes Gespräch | −0,6 | −0,5 |
| Kreditrate verpasst | −2 | −1,5 |
| weggeschnappt | −1 | −1 |

Etwa drei gute Geschäfte ergeben eine Stufe. Unter 10 C zählt ein gutes Geschäft quadratisch weniger (5 C nur ein Viertel). Nah am Rand bremst jede Tat. Je Saison geht es ein Fünftel zum Ausgangswert zurück.
Eine Leihe „wie versprochen“ soll wie der zurückgezahlte Kredit zählen, sobald es Leihen gibt (KM6).
Rechnung mit 150 bis 300 Geschäften je Saison zwischen zufälligen Klubs: Die Zahl der befreundeten Paare bleibt etwa gleich (vorher 61, nachher 59 bis 62 von 1560).

Die angezeigte Stufe folgt dem Klubwert. Starke Freundschaften und Feindschaften zu Spielbeginn kommen aus dem Beziehungsblatt.

## Was es bewirkt

| Wirkung | Wo |
|---|---|
| Aufschlag bis 8 % auf den Preis, weniger bzw. mehr Geduld am Tisch | `klubTischWirkung` (`lib/klub/klub-beziehung.ts`) |
| Kredit zwischen Klubs: ab −4 keiner, sonst Nachlass nach Wert | `lib/finance/loan-service.ts` |

Verkauft ein Mensch, ändert die Regel keine Preise. Alle Zahlen (`KLUB_GEDAECHTNIS_ZAHLEN`) sind ungemessene Startwerte.

## Anzeige

Seite „Klub-Akte“ (`app/foundation/klub-akte/`, Gruppe Markt). Abmachungen, Gefallen und Anrufen kommen mit dem Klubgespräch (`klub-gespraech.md`); Bündnis fehlt, bis es wirkt.
Frühere Stationen kommen aus `seasonState.managerWechsel` (Manager-Karussell), sobald es das gibt.
