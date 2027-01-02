# Ein HUD für alle 20 Disziplinen (02.01.)

**Auftrag (Chris, 02.01.):** „die Disziplinen sehen teilweise immer noch anders aus. Nicht jeder hat das neue, korrekte HUD.“ Dazu: derselbe Knopf
an derselben Stelle, kein zweiter „Weiter“-Knopf mit demselben Ziel.

**Referenz:** das HUD „Spielerlebnis“ (`public/mockups/arena-hud-spielerlebnis-28-11.html`, `docs/design/arena-hud-spielerlebnis-28-11.md`,
`ArenaHudErlebnis.tsx`), nach `docs/regeln/ui-stil.md` („Arena: eine Regel für alle 20“).

**Aufnahme:** echte App, Spielstand vom 02.01., Team Late Bloomers, 1920×1080 und 2560×1440, HUD-Größe 80 %
(`scripts/arena-alle-disziplinen-aufnahmen.mjs`).

## Behoben
| Disziplin | Abweichung | Jetzt |
|---|---|---|
| Mini-DM | kein Endbildschirm, nur Schrift im Bild | Endbildschirm wie bei den anderen Vierergruppen |
| Mini-DM | Endbildschirm-Tabelle ohne Spieler, „0:00 gespielt“ | 20 Kämpfer mit PP, Rolle, Rundenplatz; keine Zeitangabe |
| Mini-DM | Kopf zeigte „Tab halten“ statt der Teams | Vierer-Teamzeile wie in den anderen Gruppen |
| TDM | Erklärsatz im Wertungsmaß-Band fehlte | Satz wie überall |
| Zeitfahren | Kopfleiste schmaler, Wertungsmaß ohne Marke | gleiche Breite, gleiche Marke |
| alle (Battle Arena) | nach dem Spielende unten ein zweiter „Weiter“-Knopf | nur der Knopf oben rechts |

## Offen (bewusst nicht geändert)
- Battlefield, Mini-DM, Takeshi, Staffel: keine Spielerkarten links und rechts (seit 29.11. „schlicht“; der Motor liefert dafür keine Daten je Spieler).
- Zeitfahren hat eine eigene, abgenommene Anzeige: Rangliste statt Teamkarten, keine Impact-Leiste unten.
- Vom Motor ins Bild gezeichnete Tafeln, die neben dem HUD stehen: Hockey (Shootout unten), Football (Serie unten), Breaking, Tauziehen,
  Fechten und Schach (Tafeln im Bild), Staffel (Rangturm), Battlefield (Ereignisse oben links).

## Knöpfe an derselben Stelle
Die Regieleiste hat am Spieltag eine feste Breite, die Bedienleiste beginnt in jeder Disziplin an derselben Stelle (Pause und Tempo vorn, Symbole
rechts). Unter 2300 px Leistenbreite stehen die nicht laufenden Regie-Schritte nur als Nummer da. Über dem Endbildschirm ist die Leiste aus.

## Wächter
- `tests/arena-hud-einheit.test.ts` (läuft in der CI, prüft Regeln im Quelltext, misst keine Bildschirme).
- `node scripts/pruefe-arena-hud-positionen.mjs <ordner>/messung.jsonl`: misst an den Aufnahmen aus der laufenden App und wird bei Verschiebung rot.

## Vorgemerkt für den Arena-Umbau (nicht Teil dieses Stands)
Nach Chris' Kommentaren vom 02.01. zur Arena-Skizze: Menüleiste in der laufenden Disziplin ausblenden, Spielstand nach oben in die Kopfzeile,
HUD-Größe weiter einstellbar, rechts bei den eigenen Spielern Platz für freiwillige Live-Einstellungen. Gebaut wird erst nach seinem Ja.
