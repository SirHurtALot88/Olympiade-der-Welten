# TDM-Benchmark: Bau-Stand je Schritt (13.12.)

Konzept: `konzept-tdm-benchmark.md` (Abschnitte 2, 6, 7). Dieses Dokument führt den Stand je Bauschritt P1 bis P11 und wächst mit jedem Schritt. Neue Schritte stehen unten.

## P1: Ereignisstrom mit Wichtigkeit und Etiketten (Stand 13.12.)

**Was P1 tut.** Jedes TDM-Ereignis (`takte[].ereignisse` aus `tdmSchlagwechsel()`, `arena-engine/82-02`) bekommt eine **Wichtigkeit von 1 bis 10** und **Etiketten** (Wörter). Spätere Schritte (Regie P5, Kommentar, Tabelle P6) lesen denselben Strom. **Eine einzige Quelle:** `tdmEreignisInfo(e)` gibt `{wichtigkeit, etiketten}` zurück, oder `null`, wenn der Stempel aus ist oder der Typ unbekannt ist. Das Spiel selbst (Wertung, Würfe, Reihenfolge der Berechnung) bleibt unverändert.

**Wo die Angabe liegt.** Nicht am Ereignisobjekt, sondern in einer `WeakMap` (`TDM_EREIGNIS_INFO`). Grund: Der Fingerabdruck der Wertung hasht `takte[].ereignisse` mit (`JSON.stringify` über das ganze Gefecht). Ein neues Feld am Objekt würde ihn bewegen. Die WeakMap ist für `JSON.stringify` unsichtbar. Die Angaben werden NACH dem Takt aus Ereignis und Zwischenstand abgeleitet; es gibt keinen neuen Würfelaufruf (`mdffaZufall`) und keine neue Reihenfolge. Fehlt ein Eintrag (zum Beispiel bei einer Kopie des Ereignisses), gilt die Grundstufe des Typs; die Wende-Stufe 9 gibt es nur am Original.

**Stempel.** `seasonState.arenaKern` (`lib/resolve/arena-kern.ts`, `arenaKernAktivFuer(gameState, matchdayId)`), Rückweg `OLY_ARENA_KERN=alt` (auch `aus`, `0`, `false`), Notbremse `aus-sofort` / `alt-sofort` (wirkt wie `alt`; weil nichts gewertet wird, gibt es keinen Unterschied zur Wirkung ab dem nächsten Spieltag). Neues Spiel ab Saison 1; laufender Spielstand erst ab dem nächsten Saisonwechsel; gebuchte Spieltage behalten ihre Regel. Der Stempel ist der **Sammelstempel der Kern-Bausteine**: P2 bis P6 und P8 hängen sich an denselben Stempel. Er wird in jedem Spielmodus gestempelt (wie `gastRueckfall`), weil der Umschlag ihn in jedem Modus liest.

**Weg in den Motor.** Wie bei `gastRueckfall`: Umschlag `formatByDisciplineId.arenaKern`, **nur der Rückweg `"alt"` reist mit** (nur für TDM, Mini-DM, Battlefield und `"alle"`); ohne Feld rechnet der Motor „neu“. Damit bleibt der Umschlag unter der neuen Regel Zeichen für Zeichen der alte. Messhebel `window.__arena.arenaKern("alt"|"neu"|null)`. Der **Eingabe-Hash des Vorlaufs** (`lib/battle/arena-eingabe-hash.ts`) bekommt das Feld bewusst **nicht**: Der Stempel ändert kein Ergebnis, der Hash beschreibt aber nur die Eingaben, die das Ergebnis bestimmen. So bricht kein Vorlauf, der vor dem Ausrollen berechnet und danach gebucht wird. Das ist eine Abweichung von der Checkliste des Regel-Werkzeugs (dort steht „Eintrag im Eingabe-Hash“) und gehört zu dieser Regel, weil sie reine Anzeige ist. Schritte, die später Ergebnisse ändern (P8), tragen sich in den Hash ein.

### Tabelle der Wichtigkeit (Startwerte, alles fürs End-Balancing)

| Ereignis | Wichtigkeit | Etiketten |
|---|---|---|
| `anlauf` (läuft an, schlägt noch nicht) | 1 | `anlauf` |
| `daneben` (Schlag verfehlt) | 1 | `daneben` |
| `treffer` | 3 | `treffer` |
| `schwachstelle` (Treffer auf einen Angeschlagenen) | 4 | `schwachstelle` |
| `atem` (einmaliger letzter Atem, Determination) | 7 | `atem`, `letzter-atem` |
| `ko` | 8 | `ko` |
| `ko`, das die Führung dreht | 9 | `ko`, `comeback` |
| `ko`, mit dem der letzte Stehende einer Seite fällt | 9 | `ko`, `letzter-gegner` |
| `seite-raus` (eine Seite hat keinen Stehenden mehr) | 10 | `seite-raus` |

Regeln dazu:

- **„Dreht die Führung“ (`comeback`):** Die Seite des Schützen lag im K.o.-Stand des Gefechts mit einem K.o. hinten und gleicht mit genau diesem K.o. aus (1:2 zu 2:2). Ein K.o., das nur von 0:2 auf 1:2 verkürzt, ist noch kein `comeback`. Das erste K.o. eines Gefechts (0:0 zu 1:0) auch nicht: Dort wurde nichts gedreht.
- **„Letzter Gegner“:** Das K.o., mit dem eine Seite ausscheidet. Es wird erst nach dem Takt bestimmt (weil in einem Takt mehrere Kämpfer gleichzeitig fallen und der letzte Atem einen Fall noch verhindern kann). Gewählt wird das zuletzt gebuchte K.o. dieser Seite im Takt; im selben Takt steht `seite-raus`.
- Hat ein K.o. beides, bleibt es bei 9, mit beiden Etiketten.
- Wichtigkeit und Etiketten sind **Zusatzangaben**: sie ändern weder Schaden noch Wertung noch die Reihenfolge.

### Was P1 NICHT tut

- Kein Rollen- oder Waffenfeld (P2), kein HUD (P3), keine Bühne (P4), keine Regie (P5), kein Support (P6, P9), kein Format (P7), kein Körper (P8).
- Keine Mini-DM- oder Battlefield-Ereignisse (deren Ereignisse haben eigene Typen; der Stempel und der Umschlag sind aber schon für sie offen).
- Keine Messläufe für rho oder Pp (Wertung unberührt, Konzeptphase).

### Prüfung

- `tests/arena-kern-tdm-ereignisse.test.ts` (Motor in Node): jedes Ereignis trägt beides; Tabelle stimmt; K.o. nur 8 oder 9; jede ausscheidende Seite hat im selben Takt ein K.o. mit `letzter-gegner`; Stempel `alt` (Messhebel und Umschlag) gibt `null`; **gleiche Saat gibt bit-gleiche Gefechte mit und ohne Stempel**, und im Gefecht steht kein neues Feld.
- `tests/arena-kern-stempel.test.ts`: Schalter, neues Spiel, laufender Spielstand, Saisonwechsel, Umschlag nur als Rückweg und nur für Kampf-Disziplinen, Manager-Spielstand.
- Wächter: `tests/engine-module-konsistent.test.ts`, `tests/arena-sonden-schluessel.test.ts` (zwei neue Sonden `arenaKern`, `tdmEreignisInfo`; Fixture auf 303 Schlüssel), `scripts/pruefe-saisonwechsel-stempel.ts`.
- Fingerabdruck der Wertung (`--node --soll-pruefen`): siehe PR-Text; unverändert gegen `data/generated/wertung-fingerabdruck-soll.json`.
