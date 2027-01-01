# Arena und Fans zum Start (24.12.)

**Chris, 24.12. 14:57, wörtlich:** „Ich würde das vielleicht ein bisschen anders skalieren, dass wir sagen, bei den Stadion-Dingern, bei selben Ticket-Sales, die am Ende rauskommen, also das Cash, was rauskommt, ist das gleiche. Nur die Plätze fände ich besser, wenn da, weil sie nicht die Top-Teams sowas wie 40.000 oder so haben. Und die kleineren in der zweiten Liga haben dann vielleicht so 5.000, 6.000. […] Und ich möchte auch mal teilweise so Diskrepanzen sehen, wie ich finde gar nicht, dass die Panthers, dass es dazu passt, dass die der größte Club sind, sondern eher sowas wie die Mavericks oder so […] Zero Heroes hatten ja neues Kapital und sind von unten hochgekommen, werden aber auch nicht so etabliert sein wie die Mavericks […] Hostile Takeover, die haben wahrscheinlich ein großes Stadion, weil die sehr viel Budget haben aber noch eine super geringe Fanbase“.

## Was gilt

- **Werte:** `data/source/team-arena-start.json`, je Team unter `weit` (`steh`, `sitz`, `loge`, `fanbasis`). Zum Nachstellen einzelner Klubs nur diese Datei ändern. Die Werte daneben sind der Stand vom 18.12. und der Rückweg.
- **Größe aus der Geschichte:** Mayhem Mavericks größter Klub (42.000 Plätze, 35.800 Fans), Vigorous Vikings kleinster (5.500). Black Panthers kleine Elite (17.000, viele Logen), Zero Heroes unter den Mavericks, Hostile Takeover großes Haus (32.000) mit 5.600 Fans, Royal Court 5 % Logen.
- **Mehr Fans als Plätze ist gewollt** (Pitch Invaders, Mortal Sin, Death Peaches u. a.): Das Haus ist voll, es gibt den Zuschlag, und Sitzplätze zahlen sich dort in wenigen Saisons aus. Das Fan-Wachstum hängt nicht am Stadion.
- **Ticketgeld je Liga** wie vor der Skalierung (±1 %). Je Liga keine zwei gleichen Fanbasen, höchstens zwei gleiche Stadiongrößen.
- **Dauerkarten:** je Bereich höchstens so viele, wie Fans kommen wollen (`dauerkartenBasis`), nur mit Maßstab 2,5. Die Tageskasse rechnet wie bisher. Überschlag mit der KI-Wahl (Stimmung 50, ohne Ereignisse): Liga 1 196,9 (alte Stadien) → 202,7 C, Liga 2 101,7 → 103,2 C.
- Wächter: `tests/arena-start-tabelle.test.ts`.

## Maßstab

Neue Spiele rechnen mit Maßstab 2,5 (`ARENA_MASSSTAB_WEIT`, `lib/arena/arena-modell.ts`): Grundarena und Obergrenzen mal 2,5, Kartenpreis durch 2,5, Start-Fans der Formel und Stern-Wirkung mal 2,5. **Ausbau in kleinen Schritten (Chris, 01.01.: „sollten das nicht 1k und 100er schritte sein statt 2,5k und 250?“):** ein Schritt ist in jedem Maßstab 1.000 Plätze (Logen 100); Bau und Unterhalt je Schritt sind dafür durch den Maßstab geteilt, deshalb bleibt das Geld je Platz dasselbe. Gilt auch für laufende Spiele im Maßstab 2,5. Die KI darf je Saison entsprechend mehr Schritte bauen (6 × Maßstab).

Der Maßstab steht am Arena-Stand (`ArenaTeamStand.massstab`, fehlt = 1). **Wer mit Plätzen rechnet, gibt ihn mit** (`preisJePlatz`, `schritteGebaut`, `rechneHeimspiel`, `ausbauVorschau` …). Stadien unter der Grundarena (10.000) zahlen erst darüber Unterhalt.

Fans in Anteilen (Teammarke, Fanshop-Faktor, Ereignis-Briefe, Fan-Wachstum) brauchen keinen Umbau. Das Werbegeld (Marketing) hängt am Kader, nicht an den Fans.

## Stempel und Rückweg

- Stempel `seasonState.arenaSpreizung` (`lib/resolve/arena-spreizung.ts`), **nur neue Spiele** (`ursprung: "neu"`). Laufende Spielstände bleiben auch nach dem Saisonwechsel beim alten Maßstab.
- `OLY_ARENA_SPREIZUNG=alt`: neue Spiele nehmen wieder die Tabelle vom 18.12. im alten Maßstab. `OLY_ARENA_START=alt` schaltet wie bisher auf die Formel (im Maßstab der Spreizung).

## Anzeige

Finanzen, „Arena & Fans“, Ausbau-Leiter: Spalte „Bei heutiger Nachfrage“ (mehr Tageskasse je Saison durch einen Schritt, gleiche Rechnung wie der Planer, für alle Spielstände).

## Nicht gemessen

Kein Saisonlauf. `scripts/wirtschafts-benchmark/lauf.ts` rechnet ohne Arena und bleibt unberührt.
