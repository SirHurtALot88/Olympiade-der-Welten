# KI: Duelle klug spielen (`kiDuell`)

Stand 27.12., Paket K1 des Plans „Klügere KI“. Die KI stellt je Spieltag passend zum Gegner auf.

## Chris' Vorgaben (27.12., wörtlich)

- „Na, Achtung, es soll aber auch nicht so super vorhersehbar sein, wenn im Endeffekt, sobald das ein knappes Spiel ist, die KI immer volle Kanne reingeht, können sich ja Spieler auch verletzen. Und dann wäre es sehr vorhersehbar, weil dann weiß ich ja, okay, es ist ein knappes Spiel, die geben Vollgas, die schmeißen eine hohe Karte rein. Ein bisschen Variation muss ja irgendwie auch noch bleiben.“
- „Im Moment ist es ja okay, wenn du einen Draufgänger hast, der dann öfter mal Vollgas gibt. Wichtig ist aber, dass der nicht dumm ist und das weiß. […] Und nicht einfach immer nur push, bis alle verletzt sind. Das will ja auch keiner. […] das an den GM zu binden ist sehr, sehr sinnvoll. […] ob man das an mehreren Stellen noch einbauen kann, auch für andere Sachen.“

## Was die KI je Spieltag liest (`lib/ai/spieltags-lage.ts`)

Gegner, Abstand im **Liga**-Rang der Disziplin (nicht Rang über 40 Teams), 2 oder 3 Punkte, Schlüsselspiel (heute, nächster Spieltag), Tabellenlage, Frische und Kaderbelastung. Nur Wissen, das der Klub hat; jeder Manager verschätzt sich nach `kiManagerGuete` und übersieht manchmal ein Duell.

| Lage (Ränge Abstand) | Aufstellung | Vollgas (gemessen, 6 Läufe) |
|---|---|---|
| offen (bis 4) | Beste, höheres Seitengewicht | rund 40 %; Draufgänger/Hitzkopf 53 %, Taktiker 37 %, Ruhige 28 % |
| Favorit (5 bis 9, klar ab 10) | müde Stars geschont | rund 21 % |
| Außenseiter | Ersatz und Nachwuchs | rund 23 % (Bluff) |

- **Die Lage verrät wenig:** Aus dem Rangabstand allein lässt sich Vollgas kaum besser raten als mit „nie“ (61 gegen 70 % Treffer). Der Manager-Typ zählt so viel wie der Abstand (Zusammenhang 0,18 gegen 0,19) und wirkt in jeder Lage.
- **Tagesform** (`tagesform`): ein fester Wurf je Klub und Spieltag verschiebt die Neigung für alle Duelle des Tages. Sie ist nirgends sichtbar.
- **Hohe Formkarte und Vollgas hängen nicht zusammen** (0,04; Kartenplanung streut die Einschätzung, `KI_DUELL_KARTEN_STREUUNG`).
- **Draufgänger und Hitzkopf** pushen öfter, rotieren dafür in entschiedenen Duellen stärker (`muedeTyp`) und bremsen bei müdem oder verletztem Kader. Kein Typ ist auf Dauer klar schlechter: gegen die alte KI −0,5 bis +0,3 Punkte je Klub, überall weniger Verletzte.
- Nie leere Aufstellung. Versprochene Einsätze sind von der Schonung ausgenommen, Formkarten-Pflicht und Form/Moral (`ki-stimmung.ts`) gelten weiter.
- Zufall nur geseedet (Saison, Klub, Spieltag): Neuladen ändert nichts.

Alle Zahlen: `KI_DUELL_WERTE` (`@stellschraube`). Keine Deckel.

## Manager-Charakter

`lib/ai/manager-charakter.ts` ist die **eine** Stelle (`managerCharakterFuer`: `ruhig` = vorsichtig, `draufgaenger`, `taktiker` = Fuchs, `hitzkopf`). Spätere Pakete (Klub-Plan, Training, Bauen) fragen dort, statt selbst aus dem GM abzuleiten.

## Stempel und Rückweg

`seasonState.kiDuell`, Abfrage `kiDuellAktivFuer`. **Nur neue Spiele**; laufende Spielstände bleiben beim alten Verhalten. `OLY_KI_DUELL=alt` (ab dem nächsten Spieltag), Notbremse `alt-sofort`.

## Messen (kein Saisonlauf)

`OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-ki-duell.ts --regel alt|neu [--spieltage 20] [--ab 13] [--saat N] [--gm-mischen]` spielt nur Aufstellungen und Ermüdung auf einer Kopie nach. `--gm-mischen` verteilt die Manager neu, sonst misst man je Typ nur die Stärke der Klubs. Mindestens drei Saaten; ein einzelner Lauf schwankt je Typ um 2 Punkte. Die Außenseiter-Siegquote ist eine Schätzung (ohne Arena).
