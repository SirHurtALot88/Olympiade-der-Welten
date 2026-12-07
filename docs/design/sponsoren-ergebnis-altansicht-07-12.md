# Diagnose 07.12.: Sponsoren (Fund 7) und Spieltag-Ergebnis (Fund 8) im alten Stil

Nur Diagnose, kein Code geändert. Grundlage: Abbild `live-save` vom 07.12. 04:00 (Spiegel frisch laut `pruefe-spiegel-frische`), Spielstand `new-game-1795114260527-nzr0z9`, nur die entpackte Kopie gelesen.

## 1. Sponsoren: alte Seite, weil dieser Spielstand keinen Sponsor-Stempel trägt

**Befund**
- `seasonState.sponsorRegel` ist im Spielstand nicht vorhanden (Schlüssel fehlt; `seasonId` = `season-2`, `scenarioMeta.gameMode` = `battle`). Auch `arenaRegel`, `entwicklungsRegel`, `trainingsVorlieben`, `formRegel`, `kaderRegel` fehlen; vorhanden sind nur `wertungsSkalen`, `formkartenRegel`, `marketingRegel`, `ausruestungsRegel`, `kreditRegel`, `belastungsRegel`, also die, die Lade-Migrationen oder frühere Saisonwechsel gesetzt haben.
- `sponsorRegelFuer` liefert ohne gültigen Stempel `"alt"` (`lib/resolve/sponsor-regel.ts`, Funktion `sponsorRegelFuer`), `sponsorTopfAktiv` ist damit `false`, und `baueSponsorUebersicht` gibt als erste Zeile `null` zurück (`lib/sponsors/sponsor-uebersicht.ts:171`).
- `FoundationSponsorsPanel` (`app/foundation/sponsors-v2/FoundationSponsorsPanel.tsx`, Zweig `!uebersicht`) rendert dann `FoundationSponsorsNewLook` mit dem Hinweis „Neues Sponsorensystem gilt ab der nächsten Saison“ (`data-testid="sponsoren-alt-hinweis"`). Das ist die gesehene Alt-Seite (Fund 7). Die neue Seite `SponsorenModern` wird nie erreicht.
- Der Stempel wird laut Modulkopf genau zweimal gesetzt: beim Anlegen (`lib/game/new-game-setup-service.ts:762`) und beim Saisonwechsel (`lib/season/preseason-workflow-service.ts:710`, `sponsorRegelFuerSpielmodus`). Die Lade-Migration `stempleSponsorRegelNachLaden` (`lib/persistence/save-repository.ts:1490`) schreibt für die laufende Saison ausdrücklich `"alt"` fest (Bit-Identität der Saison). Das Spiel wurde am 19.11. angelegt (vor #1740 vom 24.11.), die Saison 2 hat noch nie einen Saisonwechsel nach #1740 erlebt, der den Stempel hätte setzen können.
- Der Spielstand wurde zuletzt am 27.11. 13:56 gespeichert (Spiel steht auf Saison 2, Spieltag 2). Die fehlenden Schlüssel sind also ein gespeicherter Stand; geladen bekommt er im Speicher `"alt"` per Migration, geschrieben wird das erst beim nächsten Speichern.

**Ursache**
Weder Rückweg-Schalter noch Fehler im View-Modell: Es ist der dokumentierte Übergang „bestehender Spielstand: Topf-Regel ab dem nächsten Saisonwechsel“. `OLY_SPONSOR_REGEL` wirkt nur beim Setzen des Stempels (Saisonwechsel); ob der Server `aus` setzt, ist am Abbild nicht ablesbar, entscheidet aber erst beim Wechsel Saison 2 auf 3 (Standard und Compose: nicht gesetzt = `an`).

**Folge für Fund 7:** Die Layout-Mängel (Mio, 2 952 px Scroll) betreffen die Alt-Seite, die in diesem Spielstand bis zum Saisonende bleibt. Sichtprüfung des neuen Sponsorenbildes im Live-Spielstand ist erst ab Saison 3 möglich, bis dahin nur an einem frischen Battle-Spiel.

**Vorschläge (nicht gebaut, Entscheidung bei Chris)**
1. Nichts tun; ab Saison 3 gilt der Topf. Die Alt-Seite nur noch am Rand pflegen oder bewusst nicht weiter anfassen.
2. Stempel für den laufenden Spielstand nachziehen (Topf mitten in Saison 2): das widerspricht dem Regel-Stempel-Muster (laufende Saison rechnet zu Ende wie gebucht); Verträge, Raten und Frozen-Anker müssten überführt werden. Größerer Eingriff, nicht empfohlen.
3. Wenn die Alt-Seite für Spielstände mit Alt-Regel doch ins Mockup-Kleid soll: eigener kleiner Umbau von `FoundationSponsorsNewLook` (Einheit C, Seitenhöhe), unabhängig von der Regel.

## 2. Spieltag-Ergebnis: `matchdayResult` ist eine interne Ansicht, erreichbar nur über einen Knopf

**Befund**
- Beide Ansichten existieren nebeneinander: `nachDemSpieltag` (neue Seite `app/foundation/nach-dem-spieltag/NachDemSpieltag.tsx`, eingehängt in `FoundationShellRouterBody.tsx:2737`) und `matchdayResult` (Alt: `FoundationShellRouterMatchdayResult` in `FoundationShellRouterBody.tsx:2739-2742`, Rumpf `matchday-result-v2/FoundationMatchdayResultShellHost.tsx` mit 901 Zeilen `MatchdayResultNewLook.tsx`).
- `matchdayResult` steht nur in `foundationInternalViews` (`lib/foundation/tabs/foundation-page-module-helpers.tsx:188`), also nicht in der Hauptnavigation, und wird sonst nur gesetzt vom Knopf „Spieltagsergebnis“ im Kopf der neuen Seite (`NachDemSpieltag.tsx:187`). Die Einsatzliste und der Flow führen auf `nachDemSpieltag` (`FoundationShellRouterBody.tsx:2658`, `EinsatzlisteModern.tsx:1985`); die URL `?view=nach-dem-spieltag` kennt `foundation-view-routing.ts:80`.
- Es gibt keine Stelle, die nach der Buchung `matchdayResult` ansteuert. Die gesehene Seite entstand wahrscheinlich, weil die Sichtprüfung jede View der Liste (alle `FoundationView`-Werte, 98 Prüfungen) abgeht; „Landen statt in Nach dem Spieltag“ passiert im Normalfall nur über den Knopf oder einen alten Link `?view=matchdayResult`.
- Weitere Verweise auf `matchdayResult`: Flow-Coach (`use-foundation-cross-tab-flow-coach.ts:299`), Quellen-Badge, `use-foundation-cross-tab-matchday-lineup.ts:38`, Feature-Audit-Matrix (`feature-audit-matrix.ts:550`); mehrere Tests streifen den Namen (u. a. `tests/matchday-summary.test.ts`).

**Ist die Alt-Ansicht noch nötig?**
Der Fahrplan (`docs/design/seiten-umbau-fahrplan-18-11.md`, Zeile 7) sieht das Entfernen ausdrücklich vor („Rest nach #1581: Alt-Ansicht entfernen“). Dafür muss vorher geklärt sein, ob `NachDemSpieltag` alles abdeckt, was die Alt-Seite zeigt (Disziplin-Duelle, Formmeldungen, Verletzungen, Auswahl älterer Spieltage). Der Knopf „Spieltagsergebnis“ ist der einzige Rückgriff.

**Vorschlag (nicht gebaut)**
Mittlerer Umbau, ein eigener PR: (a) Inhalt der Alt-Seite gegen `NachDemSpieltag` abgleichen und Lücken schließen, (b) Knopf in `NachDemSpieltag.tsx:187` entfernen, (c) `matchdayResult` in `foundation-view-routing.ts` auf `nachDemSpieltag` umleiten (alte Links bleiben gültig) und aus `foundationInternalViews`, Flow-Coach, Audit-Matrix streichen, (d) `FoundationShellRouterMatchdayResult`, `FoundationMatchdayResultShellHost`, `MatchdayResultNewLook` samt CSS löschen (Typ `FoundationMatchdayResultShellHostProps` bleibt oder wandert nach `nach-dem-spieltag/`), (e) Tests und Sichtprüfung nachziehen. Fund 8 erledigt sich dann von selbst; die offenen Maße von `nachDemSpieltag` (9 bis 34 px Seitenscroll) stehen schon in der Sichtprüfung.
Eine Teilkorrektur (nur Umleitung) wurde nicht gebaut: Sie würde den Knopf „Spieltagsergebnis“ ins Leere laufen lassen und gehört zum Gesamtumbau.
