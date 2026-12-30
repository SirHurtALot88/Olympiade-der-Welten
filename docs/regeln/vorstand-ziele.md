# Vorstandsziele aus einem Pool von 20 (Stempel `vorstandZielPool`, `OLY_VORSTAND_ZIEL_POOL`)

## Chris, 24.12. (wörtlich)

> „das ist n schwieriges ziel weil man ja kaum einfluss hat, die formkartenwerte sind ja random und jeder versucht doppelte boni etc raus zu holen das ist kaum änderbar. überlege noch mehr ziele die man durch rotieren könnte. 6 ziele finde ich gut, aber es sollte auch nen pool geben von 15-20 stück in summe wie beim verhandeln“

## Regel

- Nur **neue Spiele**. Rückweg `OLY_VORSTAND_ZIEL_POOL=alt` (wirkt in Pool-Spielen ab dem nächsten gewerteten Spieltag). KI-Klubs ziehen mit.
- Je Saison **Saisonziel plus 5** aus dem Pool. Aus „Sport“ höchstens 1 daneben, sonst höchstens 2 je Gruppe, „Nie zusammen“ (`ZIEL_POOL_NIE_ZUSAMMEN`), nichts aus der Vorsaison (außer dem laufenden Staffel-Ziel). Reicht es nicht, wird erst die Vorsaison, dann das Gruppenlimit auf 3 gelockert.
- Der Vorstand wählt (Vorstandstyp, Vereinsprofil und Lage gewichten), der Mensch darf im Gespräch ein Ziel tauschen. Die Wahl hängt fest am Spielstand, Neuladen ändert nichts.
- „Gut ausspielen“ (Formkarten) ist nicht im Pool.
- Gezählt wird am eigenen Verein. Einsatz-Ziele (alle kommen zum Zug, Wort halten, Jugend) zählen nicht gegen den Menschen, wenn die Aufstellung delegiert ist.
- **Anzeige am Saisonfortschritt** (`zielPoolTempo`, nur Anzeige, Status und Abrechnung unverändert): „Auf Kurs“ (grün), „Offen“ oder „Eng“ (gelb), „In Gefahr“ (rot). Nur grün zählt oben als „auf Kurs“. „Alle erfüllt“ rechnet in Pool-Spielen je Ziel mindestens mit dem heutigen Stand.
- „Sponsoren zufriedenstellen“ folgt dem Sponsorziel, wie es Startseite und Sponsorseite zeigen.
- Keine Geldstrafen. Sponsor-Spiegel-Ziele zählen in Pool-Spielen nicht fürs Vorstandsvertrauen.
- **Saison 1:** Ziele stehen vor dem Draft fest; Ziele, die vom Kader abhängen (Wort halten, Jugend, Leistungsträger, Staffeln, Verstärkung, Talent), kommen erst ab Saison 2. Das Bereichsziel ist in S1 immer dabei.

## Schwellen

Konstanten in `lib/board/ziel-pool.ts`, grob am Live-Abbild vom 27.12. geeicht (S1 nach 12 Spieltagen, 40 Teams, hochgerechnet; keine Saisonmessung). Zielbild: etwa die Hälfte der KI-Teams schafft ein Ziel ohne Zutun. „Scouting nutzen“: 30 fremde Spieler neu mindestens halb kennen (Scout-Kraft). Probelauf am Abbild: ein Klub mit Büro-Stufe 0 schafft im Mittel 30 je Saison, ohne eigene Suchprofile; ohne Scout-Kraft gelten 12 gescoutete Spieler.

## Code

Auswahl und Zählung `lib/board/ziel-pool.ts`, Einbau `lib/board/team-season-objectives-service.ts`, Stempel `lib/resolve/vorstand-ziel-pool.ts`, Vorstandstyp `lib/finance/vorstand-charakter.ts`, Karte `app/foundation/office/OfficeVorstandTab.tsx`. Tests `tests/vorstand-ziel-pool*.test.ts`.

## Sponsorziel ohne Vertragsziel (30.12., Stempel `sponsorZielTausch`, nur neue Spiele)
Stellt der unterschriebene Vertrag kein Sponsorziel, wird „Sponsoren zufriedenstellen“ nicht vergeben. War es vor der Unterschrift schon vergeben (Vorstandsziele entstehen vorher), tritt das nächste passende Pool-Ziel an seine Stelle. Rückweg `OLY_SPONSOR_ZIEL_TAUSCH=alt`.
