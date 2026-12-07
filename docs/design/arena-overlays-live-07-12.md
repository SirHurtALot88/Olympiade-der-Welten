# Arena-Overlays live: Spieltag und Tabelle (07.12.)

Chris, 07.12.: „spieltagsergebnisse parallel zeigen scheint nicht zu gehen. Live tabelle zeigt auch noch nichts an obwohl in der staffel ja jemand vorne liegen kann von den läufern!“

## Befund

Die Ergebnisse der anderen Spiele stehen fest, bevor das eigene Spiel läuft. Der Hintergrund-Vorlauf rechnet alle Paarungen und Vierergruppen des Spieltags, und die Spieltags-Vorschau (`matchdayResolveSnapshots`) enthält sie. Geprüft am Abbild vom 07.12.: Spieltag 2, Snapshot `ready`, Vorlauf fechten und staffel (`bahn_pod`) fertig.

Je Team liegen dort vor:
- `teamPoints`
- `ergebnisNormiert`
- `duellSeiten`
- bei Pods `miniDmPod` mit `podId`, `platz`, `teamIds`, `wert` und `teamWert`

Echte Zwischenstände liefert der Vorlauf nicht, nur Endstände.

Warum Chris nichts sah:
1. Andere Spiele erschienen erst ab 55 bis 95 % der eigenen Spielzeit.
2. Vierergruppen wurden als Zweier-Paarung des Spielplans gezeigt, und zwar ohne Ergebnis, weil ein Pod kein `ergebnisNormiert` hat.
3. Die Live-Tabelle hat den eigenen Pod nie mitgezählt.
4. Die Tabelle sortierte selbst (Punkte, dann Rang vorher) statt nach der Regel der Saisontabelle.

## Bau

- `lib/foundation/battle-arena/arena-overlay-live.ts` (rein, Test `tests/arena-overlay-live.test.ts`):
  - **Andere Spiele** laufen ab 0 % proportional zur eigenen Spieluhr mit. Der Zwischenstand ist der Endstand mal Anteil, abgerundet. Jede Begegnung endet bei ihrem `andereSpieleFertigBei`; danach und am Ende des eigenen Spiels steht der gebuchte Wert.
  - **Hauptzahl** ist der Seitenstand in der Einheit des Modus (`duellSeiten`), sonst E1.
  - **Vierergruppen** erscheinen als Gruppe. Die eigene Gruppe zeigt die Live-Plätze aus dem Motor (`stand.pod.teams`) und erst am Ende die Buchung, also kein Spoiler. Fremde Gruppen stehen in der gebuchten Reihenfolge mit dem Rennanteil und am Ende mit Zielzeit bzw. Punkten.
  - **Live-Tabelle**: Punkte vorher plus Punkte mit dem Stand jetzt (2/1/0 bzw. 2-1-0-0). Ein Spiel ohne Zwischenstand (vor dem Start, 0:0 vor der ersten Wertung) zählt nicht und steht als „offen“ da, nicht als Remis. Die Rangfolge kommt aus `resolveProjectedRankWithTiePolicy`, also derselben Funktion wie die Saisontabelle: Punkte, Punkteverhältnis vor der Disziplin, Rang vorher.
- `arena-hud-kontext.ts`: `gruppen` (Pods der eigenen Liga), `verhaeltnis` je Tabellenzeile, `seiten`/`verhaeltnis`/`wertungsModus` je Paarung und für die erste Disziplin.
- `app/foundation/battle-arena/ArenaOverlayBlaetter.tsx` und `arena-overlay-blaetter.css`: die Blätter Spieltag, Tabelle und Verlauf (Tabelle sortierbar). `ArenaHudErlebnis.tsx` trägt nur die Aufrufe.
- Die Tabellen-Differenz kommt über die Hülle `ergebnis-tabellen-differenz-huelle.ts`, die dieselbe Signatur hat wie `ergebnisMitTabellenDifferenz`. Sobald die Funktion auf main ist, wird die Hülle ausgetauscht.

Die Wertung bleibt unberührt: keine Engine-Änderung, reine Anzeige.

## Verschoben (PM 07.12.)

Diese Teile liegen auf dem WIP-Branch `claude/arena-overlays-leistung-wip-07-12`:
- Leistungsblatt je Disziplin
- rein lesende Engine-Sonde `hudErlebnisTabelle`, zwischen `<hash-aus>`-Marken
- Eingabe-Hash, der diese Marken auslässt

Für den Hash ist nachgewiesen: Der gestrippte Text ist Byte für Byte gleich main, der Hash ist derselbe, und ein schon gerechneter Vorlauf bleibt gültig.
