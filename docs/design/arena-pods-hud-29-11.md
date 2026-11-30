# Arena: Vierergruppen (Staffel, Takeshi, Battlefield, Mini-DM) im HUD, Teams genau einmal (29.11.)

Folgearbeit zu `docs/design/arena-hud-alle-disziplinen-29-11.md` (dort Abschnitt 6 „Offen“). Reine Anzeige: `node scripts/pruefe-wertung-fingerabdruck.mjs --node`
→ **GESAMT `14f05085891d`** (= main), alle Schutzsummen wie auf main. Keine neuen Felder an Läufer-/Spielerobjekten (die neuen Felder liegen nur in
frisch gebauten Objekten des HUD-Stands), keine PixelLab-Bestellung. Bilder: `docs/design/arena-pods-hud-29-11/`.

## 1. Befund

| Pod | vorher | Doppelungen |
|---|---|---|
| Staffel, Takeshi (Bahn-Pod) | Leinwand 86 % × 58 % bei 1920 (breitenbegrenzt durch die Kachelzeile des Motors) | **dreimal**: HUD-Zeile oben, Kacheln des Motors (`#bahnPodLeiste`, mit „N im Ziel“ und Streckenbalken), Tafel auf der Leinwand (`zeichneBahnPodTafel`) |
| Battlefield (Pod) | 99 % × 67 % | **zweimal**: HUD-Zeile (Name, Punkte) und Tafel auf der Leinwand (`zeichneBfPodTafel`: Name, Punkte, Lebende, Orte, Respawn) |
| Mini-DM | HUD-Zeile ohne Teams („der Stand steht auf der Bühne darunter“); Paarungsliste beim Aufräumen aus dem Bild gefallen | Punktekarte und Teamkarten auf der Bühne, im HUD keine |

Zusätzlich zwei Fehler im Stand, beim Hinsehen gefunden und behoben: (a) der **Rang links im Stand** („4.“) war der Rang von Seite 0, nicht der des eigenen Teams
(Staffel: Nunchuck Ninjas 1., Anzeige 4.); (b) die **Phasenzeile in der Mitte** (Takeshi: „läuft · Zeitlupe ×½ · 4-Team-Rennen · Burgpunkte · vorläufig“) lief über Rang und
„live“.

## 2. Was gebaut ist

- **EINE Teamzeile im HUD** (`podt` in `ArenaHudErlebnis.tsx`): Platz, Name, Stand, in der Teamfarbe gerandet, das eigene Team unterstrichen. Bahn-Pod: darunter „N im Ziel“,
  Ligapunkte nach dem Ziel und der Streckenbalken. Battlefield: Orte als Kästchen (Mitte doppelt, rot bei Angriff), Lebende als Punkte, „+N P/s“ bzw. Respawn („↻ Name 3 s +1“).
- **Der Motor zeichnet die Teamtafeln nicht mehr, wenn das HUD sie trägt** (`hudErlebnisTraegtPod()`, liest nur das Attribut `data-hud-pod` der Hülle;
  Standalone-Seite und Node-Motor bleiben unverändert, Test `tests/arena-pods-hud-29-11.test.ts`). `#bahnPodLeiste` ist im HUD-Modus per CSS aus.
- **Daten dafür** liefert `hudErlebnisStand()` im Motor (`ziel`, `pct`, `farbe`, `liga`; Battlefield `lebend`, `orte`, `info`, `raus`) – neue Objekte nur im HUD-Stand, gleiche Quellen wie
  die gestrichenen Tafeln (gezeigt = gebucht). Typ: `lib/foundation/battle-arena/arena-hud-erlebnis.ts`.
- **Leinwand** füllt jetzt in beiden Bahn-Pods wie die anderen 18: 1920 × 1080 **99 % × 67 %**, 2560 × 1440 100 % × 67 %, 1710 × 1112 100 % × 58 %.
- **Mini-DM**: Teams mit Platz/Punkten und die **Paarungsliste (Runde 1 bis 6)** liegen im Blatt Leistung (Taste 3, Tab gehalten) in zwei Spalten; der Motor liefert sie aus seinem DOM
  (`pod.teams`, `pod.paarungen`). Die HUD-Zeile verweist darauf („Punkte und Paarungen (Runde 1 bis 6): Tab halten“). Das Mini-DM-Layout aus dem Vorlauf (schlanke Teamzeile unter der Bühne) bleibt.
- **Stand**: Rang des eigenen Teams nach Name gesucht; Mittelfeld breiter in Pods (18 r) und mit Auslassung, Pods ohne „4-Team-Rennen ·“ (steht schon im Kopf), Volltext im Tooltip.

## 3. Mini-DM: bewusst nur zwei Anzeigen

Punkte-Karte (Bühne) und Teamkarten unter der Bühne tragen dort Live-Zustand (Kämpfer, HP, Status) und bleiben. Eine dritte Teamzeile im HUD wäre die Dreifach-Anzeige zurück; deshalb
steht das Gruppenergebnis dort im Blatt, nicht in der HUD-Zeile.

## 4. Drin / angepasst / fehlt

| Punkt | Stand |
|---|---|
| Teams einmal im HUD (Staffel, Takeshi, Battlefield) | drin |
| Kacheln „N im Ziel“ + Streckenbalken | angepasst: in die HUD-Zeile gezogen |
| Orte, Lebende, Respawn (Battlefield) | angepasst: Orte als Kästchen, Lebende als Punkte, Respawn nur der Erste (+N) |
| Uhr auf der Leinwand-Tafel | angepasst: steht im Stand in der Mitte (dort schon vorher) |
| Leinwand Bahn-Pods 99 % × 67 % | drin |
| Paarungsliste Mini-DM | drin (Blatt Leistung / Tab), Bild nur in `paar-06` |
| Mini-DM-HUD-Zeile mit Teams | fehlt bewusst (Abschnitt 3) |
| Tab-Tafel, Vollbild (F), Tastenhilfe (?), Leertaste, PP im Endstand in den Pods | geprüft (s. 5), unverändert funktionsfähig |
| Läufer-Beschriftungen am Ziel der Staffel (zwölf gestapelte „Platz n · Zeit“-Schilder und Namen) | drin: im HUD-Modus der Staffel zeichnet der Motor weder die Schilder noch die Namen der fertigen Läufer (Platz und Zeit stehen in der Pod-Zeile); `paar-04` rechts ist die Nachaufnahme |
| Mini-DM: Ablauf im Aufnahmeskript zeigt früh „Vorbei“ (Spieltag wird gebucht, während die Aufnahme läuft) | offen, nur Aufnahmeablauf; die Bilder zeigen Runde 5 von 6 bzw. den Start |

## 5. Messung (echte App, Dev-Server auf Spielstand-Kopie, `scripts/arena-alle-disziplinen-aufnahmen.mjs`)

Je Pod gemessen: laufend bei 1920 / 2560 / 1710, Karten aus, Vollbild (F), Tab gehalten und losgelassen, `?`, Endstand und Blatt Leistung, Endstand bei 2560 / 1710.
Ergebnis: **HUD außerhalb des Fensters: 0**, **doppelte Knöpfe: 0**, genau eine Bedienleiste, Fullscreen-Element enthält HUD und Leiste, Tab zeigt Teams mit Platz (Mini-DM zusätzlich
Paarungen), Endstand zeigt die gebuchte Zahl; kein Seitenscroll. Abgeschnittener Text nach den Korrekturen: Staffel nur ein Teamname im Endstand mit Zeit
(„Vicious & Delicio…“, Ellipse gewollt), Takeshi Phasenzeile ellipsiert (Volltext im Tooltip), Battlefield 0. Spielerkarten gibt es in Pods nicht.

Schleife: (1) erster Anlauf Battlefield: „0 von 5 · +0 P/s“ und Respawn-Namen wurden abgeschnitten → Text auf „+N P/s“ gekürzt, nur ein Respawn, Lebende-Punkte in die erste Zeile
gehoben. (2) Takeshi: Phasenzeile über Rang und „live“ → Mittelfeld breiter, Auslassung, Kürzung. (3) Rang „4.“ des falschen Teams → Suche nach Name. (4) Das Dev-Server-Neuladen
der Aufnahme (OOM durch parallele Agenten) wurde zweimal neu gestartet; betroffene Läufe wiederholt.

Vorher-Bilder: Staffel, Battlefield und Mini-DM aus dem Stand von main; die Takeshi-Vorher-Aufnahme entstand schon mit dem neuen Motor (keine Kacheln, 99 %), zeigt aber noch den
Textüberlauf und den falschen Rang; die Dreifach-Anzeige zeigt `paar-01` (Staffel, gleicher Code für beide Bahn-Pods).

## 6. Bilder

`paar-01-staffel-lauf-1920`, `paar-02-takeshi-lauf-1920`, `paar-03-battlefield-lauf-1920`, `paar-04-staffel-ende-1920`, `paar-05-staffel-tab-1920`, `paar-06-minidm-tab-1920` (links vorher,
rechts nachher); `groesse-01..04` (2560 | 1710, laufend und Endstand); `komfort-01-takeshi-tastenhilfe-1920`.

## 7. Tests

`tests/arena-pods-hud-29-11.test.ts` (neu, 5 Fälle: Tafeln im HUD-Modus aus, Kacheln aus, Daten im HUD-Stand, Paarungen im Blatt, Mittelfeld ellipsiert); `tests/arena-komfort-29-11.test.ts` und
`tests/arena-hud-erlebnis.test.ts` grün; `npx tsc --noEmit -p tsconfig.next.json` sauber.
