# KI: Duelle klug spielen (`kiDuell`)

Stand 27.12., Paket K1 des Plans „Klügere KI“. Die KI stellt je Spieltag passend zum Gegner auf.

## Chris' Vorgaben (27.12., wörtlich)

- „Na, Achtung, es soll aber auch nicht so super vorhersehbar sein, wenn im Endeffekt, sobald das ein knappes Spiel ist, die KI immer volle Kanne reingeht, können sich ja Spieler auch verletzen. Und dann wäre es sehr vorhersehbar, weil dann weiß ich ja, okay, es ist ein knappes Spiel, die geben Vollgas, die schmeißen eine hohe Karte rein. Ein bisschen Variation muss ja irgendwie auch noch bleiben.“
- „Im Moment ist es ja okay, wenn du einen Draufgänger hast, der dann öfter mal Vollgas gibt. Wichtig ist aber, dass der nicht dumm ist und das weiß. […] Und nicht einfach immer nur push, bis alle verletzt sind. Das will ja auch keiner. […] das an den GM zu binden ist sehr, sehr sinnvoll. […] ob man das an mehreren Stellen noch einbauen kann, auch für andere Sachen.“

## Was die KI je Spieltag liest (`lib/ai/spieltags-lage.ts`)

Gegner, Abstand im **Liga**-Rang der Disziplin (nicht Rang über 40 Teams), 2 oder 3 Punkte, Schlüsselspiel (heute, nächster Spieltag), Tabellenlage, Frische und Kaderbelastung. Nur Wissen, das der Klub hat; jeder Manager verschätzt sich nach `kiManagerGuete` und übersieht manchmal ein Duell.

| Lage (Ränge Abstand) | Aufstellung | Intensität (Neigung) |
|---|---|---|
| offen (bis 4) | Beste, höheres Seitengewicht | Vollgas oft, nicht sicher |
| Favorit (5 bis 9, klar ab 10) | müde Stars geschont | meist normal oder Schonen |
| Außenseiter | Ersatz und Nachwuchs | meist normal oder Schonen |

- **Bluffs:** offenes Duell liegen lassen bzw. als Außenseiter alles riskieren, je nach Manager-Typ. Hohe Formkarte und Vollgas hängen nicht fest zusammen (Kartenplanung streut die Einschätzung, `KI_DUELL_KARTEN_STREUUNG`).
- **Draufgänger** pusht öfter, bremst aber bei müdem oder verletztem Kader.
- Nie leere Aufstellung. Versprochene Einsätze sind von der Schonung ausgenommen, Formkarten-Pflicht und Form/Moral (`ki-stimmung.ts`) gelten weiter.
- Zufall nur geseedet (Saison, Klub, Spieltag): Neuladen ändert nichts.

Alle Zahlen: `KI_DUELL_WERTE` (`@stellschraube`). Keine Deckel.

## Manager-Charakter

`lib/ai/manager-charakter.ts` ist die **eine** Stelle (`managerCharakterFuer`: `ruhig` = vorsichtig, `draufgaenger`, `taktiker` = Fuchs, `hitzkopf`). Spätere Pakete (Klub-Plan, Training, Bauen) fragen dort, statt selbst aus dem GM abzuleiten.

## Stempel und Rückweg

`seasonState.kiDuell`, Abfrage `kiDuellAktivFuer`. **Nur neue Spiele**; laufende Spielstände bleiben beim alten Verhalten. `OLY_KI_DUELL=alt` (ab dem nächsten Spieltag), Notbremse `alt-sofort`.

## Messen (kein Saisonlauf)

`OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-ki-duell.ts --regel alt|neu [--spieltage 20] [--ab 13]` spielt nur Aufstellungen und Ermüdung auf einer Kopie nach. Die Außenseiter-Siegquote ist eine Schätzung (ohne Arena).
