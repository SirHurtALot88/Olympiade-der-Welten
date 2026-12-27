# Klub-Beziehung und Manager-Gedächtnis (`klubGedaechtnis`)

Stand 27.12., Paket KM1 des Konzepts Transfermarkt und Klubbeziehungen. Nur neue Spiele.
Rückweg: `OLY_KLUB_GEDAECHTNIS=alt` (ab nächstem Wechsel) bzw. `alt-sofort`.

## Was gemerkt wird

Nur, was wirklich passiert ist: Handschlag (Wechsel ausgeführt, beide Seiten), freches Gebot (unter 60 % der Forderung),
geplatztes Gespräch, weggeschnappter Spieler, Kredit zwischen Klubs zurückgezahlt oder verpasst.
Menschen haben keine Akte: sie erinnern sich selbst.

- **Klub-Beziehung** (`seasonState.klubBeziehung["VON>ZU"]`, −5 bis +5): startet beim Rivalitätsblatt, weiche Bremse, je Saison ein Viertel zurück.
- **Manager-Akte** (`seasonState.managerAkte[gmId]`): hängt an der Person und zieht beim Klubwechsel mit. Taktiker vergessen langsam, Draufgänger schnell.
- Stufen: befreundet (ab 3), gut bekannt (ab 2), neutral, angespannt (ab −2), verfeindet (ab −4).

## Was es bewirkt

| Wirkung | Wo |
|---|---|
| Aufschlag bis 8 % auf den Preis, weniger bzw. mehr Geduld am Tisch | `klubTischWirkung` (`lib/klub/klub-beziehung.ts`) |
| Kredit zwischen Klubs: ab −4 keiner, sonst Nachlass nach Wert | `lib/finance/loan-service.ts` |

Verkauft ein Mensch, ändert die Regel keine Preise. Alle Zahlen (`KLUB_GEDAECHTNIS_ZAHLEN`) sind ungemessene Startwerte.

## Anzeige

Seite „Klub-Akte“ (`app/foundation/klub-akte/`, Gruppe Markt). Abmachungen, Gefallen, Anrufen und Bündnis fehlen, bis sie wirken.
Frühere Stationen kommen aus `seasonState.managerWechsel` (Manager-Karussell), sobald es das gibt.
