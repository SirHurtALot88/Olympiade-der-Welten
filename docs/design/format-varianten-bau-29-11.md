# Format-Varianten je Spiel: Fundament (Bau 29.11.)

Code: `lib/resolve/format-varianten.ts` (Registry, Ziehung, Stempel, Abfrage), `lib/resolve/format-varianten-anzeige.ts` (eine Marke) ·
Tests: `tests/format-varianten-29-11.test.ts` · Motor: `spurtFormatWaehlen()` in `public/mockups/battle-mode.engine.js` ·
Konzept-Vorarbeit: `docs/design/format-varianten-katalog-29-11.md` (Branch `claude/format-varianten-katalog-29-11`; dort steht noch
„je Saison“ — **durch Chris' Entscheidung vom 29.11. ersetzt**, der Rest gilt) · Bilder: `docs/design/format-varianten-bau-29-11/`.

## 1. Entscheidungen (Chris, 29.11., endgültig)

| Frage | Entscheidung |
|---|---|
| Wann wird gezogen? | **Je Spiel**, nicht je Saison für die ganze Liga. Die Ziehung passiert **zu Saisonbeginn**, deterministisch aus Saison-Id + Spieltag + Disziplin, damit der Spielplan sie vom ersten Tag an zeigt. Jede Disziplin kommt je Saison 2× dran, jedes Spiel wird einzeln gezogen (beide Kombinationen kommen vor). |
| Wahrscheinlichkeit | **Alle Formate einer Disziplin gleich wahrscheinlich**: Standard + eine Variante = 50/50, Spurt Hürdenlauf / Hatz / HYROX je ⅓. |
| Ab wann | Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel (Stempelmuster). |
| Rückweg | `OLY_FORMAT_VARIANTEN=aus`: neue Saisons nur Standard; eine gezogene Saison bleibt, wie sie ist. |
| Notbremse | `OLY_FORMAT_VARIANTEN=aus-sofort`: ab dem nächsten gewerteten Spieltag überall Standard; gebuchte Spieltage behalten ihr Format. |
| Wertungsmodus | Bleibt je Saison (`seasonState.wertungsModi`, 8 Solo / 8 Team). Erlaubt das gezogene Format den Saison-Modus nicht, gilt **Team-Score** für dieses Spiel (eine Stelle: `formatErlaubtModus`). Der Hockey-Shootout kennt Team und Solo: sein Saison-Modus wird einmal je Saison gezogen (⅓ Solo, wie bisher „jede dritte Shootout-Saison“) und steht im Stempel (`wertung.hockey`). |

Eigene kleine Entscheidungen beim Bau:

- **Keine Mindestsaison.** Das Konzept wollte Saison 1 im Standard lassen; Chris' „neues Spiel ab Saison 1“ gilt, also zieht auch Saison 1.
- **Ziehung = FNV-1a + Murmur3-Finalizer, obere Bits.** FNV-1a allein ist in den unteren Bits schlecht gemischt (das unterste Bit ist
  nur die Parität der Zeichen) — `% 2` hätte bei Hockey/Breaking ein Muster ergeben (s. die Formkarten-Stichprobe von vier in CLAUDE.md).
- **Disziplin-Rückwege bleiben stärker:** `OLY_HOCKEY_MODUS=feld` nimmt den Shootout schon aus der Ziehung; `OLY_BREAKING_FORMAT=alt`
  macht jedes Breaking-Spiel zum Gauntlet (wie seit 22.11.).

## 2. Der Stempel

```ts
seasonState.formatVarianten = {
  seasonId: "season-3",
  quelle: "spiel" | "standard",      // "standard" = Stempel regiert nicht (laufende Saison beim Einführen, Schalter aus)
  disziplinen: ["spurt", "hockey", "breaking"],   // freigegeben zu Saisonbeginn; später freigegebene warten auf die nächste Saison
  ziehung: { "season-3-matchday-4": { spurt: "hatz" }, ... },   // je Spiel des Spielplans
  wertung: { hockey: "team" | "solo" },                          // Saison-Modus der Formate mit mehr Modi als der Standard
  standardAb: null | "<matchdayId>",                             // Notbremse
}
```

- **Abfrage nur über `formatVarianteFuer(gameState, disziplinId, matchdayId)`** (ohne Spieltag: der aktuelle). Regiert der Stempel das
  Spiel nicht, kommt der Standard der Disziplin zurück. `formatVariantenRegieren(...)` sagt, ob gezogen wurde.
- Gesetzt in **beiden Stempel-Ketten** (`lib/persistence/save-repository.ts` `gameStateWithoutBaseline`,
  `lib/resolve/legacy-matchday-result-apply-service.ts` `gameStateMitLinien`) als `stempleHockeyModus(stempleFormatVarianten(stempleHockeyRollen(…`.
  Der Saisonwechsel braucht keinen eigenen Aufruf: die neue Saison hat keine Buchung, die nächste Lade- bzw. Buchungskette zieht
  (Muster aller Saison-Stempel). Vor dem ersten Laden rechnet jede Abfrage denselben Stempel (`formatVariantenStempelNachLaden`) —
  der Spielplan zeigt also schon vor dem Speichern dieselben Formate.
- Ein laufender Spielstand ohne Stempel (Buchungen in der Saison) bekommt `quelle: "standard"`: Hockey läuft nach seinem Saisonplan
  (`seasonState.hockeyModus`), Breaking nach `seasonState.breakingFormat`, Spurt per Hash im Motor — Umschlag und Eingabe-Hash **byte-gleich**.
- Nur Battle-Spielstände (der Manager-Modus kennt die Arena nicht). Ligaweit, kein Zustand je Manager (Mehrspieler: jede Einsatzliste
  zeigt dasselbe Format des Spieltags; die delegierte KI stellt mit denselben Funktionen auf).

## 3. Registry (`FORMAT_VARIANTEN`)

| Disziplin | Standard | Variante(n) | Modi je Format | Freigegeben | Weg in den Motor |
|---|---|---|---|---|---|
| Spurt | Hürdenlauf (`klassisch`) | Hatz (`hatz`), HYROX (`hyrox`) | alle T+S | ja | `formatByDisciplineId.spurtFormat` (neu) |
| Hockey | Feldspiel (`feld`) | Shootout (`shootout`) | Feld T, Shootout T+S | ja | `formatByDisciplineId.hockeyModus = "shootout"` (seit 29.11.) |
| Breaking | Tag-Team (`tagteam`) | Gauntlet (`gauntlet`) | T | ja | `formatByDisciplineId.breaking` (seit 22.11.) |
| Basketball | Mannschaftsspiel (`spiel`) | Dreier-Shootout (`dreier`, Kurzform „Dreier“) | Spiel T, Dreier T+S | ja (29.11. abends, nach Merge von `claude/basketball-dreier-shootout-29-11`) | `formatByDisciplineId.basketballFormat = "dreier"`, Solo über `wertungsModus.basketball` |
| Gewichtheben | Hantel-Duell (`hantel`, Kurzform „Hantel“) | Die Schicht (`schicht`, Kurzform „Schicht“) | T+S | ja (30.11., nach Merge von `claude/gewichtheben-schicht-29-11`) | `formatByDisciplineId.gewichthebenFormat = "schicht"`, Team ausdrücklich über `wertungsModus.gewichtheben` |

### Wie die Disziplinen die Ziehung lesen

- **Hockey:** `hockeyModusFuer` liest in einer Saison mit Ziehung `formatVarianteFuer(gs, "hockey", md)`; `hockeyWertungFuer` den
  Saison-Modus aus dem Stempel. `stempleHockeyModus` stempelt in solchen Saisons keinen Saisonplan mehr. Alle Abnehmer (PP-Referenz,
  C2-/E1-Anker über `hockeyRegelFuer` / `podVariante`, HUD, Umschlag `hockeyModus`, Eingabe-Hash) hängen weiter an diesen zwei
  Funktionen — eine Quelle.
- **Breaking:** `breakingFormatFuer` gibt für ein als Gauntlet gezogenes Spiel `"gauntlet"` zurück; damit greifen die vorhandenen
  Gauntlet-Anker (`gauntletAlt`, `duellGauntletAlt`), die PP-Referenz `breaking-pps-referenz-gauntlet.json`, der Umschlag
  `breaking: "gauntlet"`, Eingabe-Hash und Einsatzliste (keine Waffenwahl im Gauntlet).
- **Spurt:** in einer Saison mit Ziehung reist **immer** `formatByDisciplineId.spurtFormat` (auch der Hürdenlauf und nach der Notbremse,
  sonst zöge der Motor per Saat). `spurtFormatWaehlen()` nimmt es nach dem Messhebel (`bahnFlags`) und vor dem Hash. Ohne das Feld
  rechnet der Motor wie seit 16.11. Der Spurt hat keine formatabhängigen Anker.
- **Basketball:** `basketballFormatVarianteFuer(gs, md)` (`"dreier"` oder `null`) ist die eine Abfrage für Umschlag
  (`basketballFormat: "dreier"`), Eingabe-Hash (nur im Dreier), PP-Regel `"dreier"` (`battle-mode-arena-team-points.ts`, Referenz
  `feldgroessenDreier`, Anker `basketballDreier`), E1-Variante `dreier` / `dreierSolo` (`legacy-matchday-resolve-engine.ts`, Anker
  `duellDreier` / `duellDreierSolo`) und HUD-Regel (`ArenaHudErlebnis.tsx`). Der Saison-Modus des Dreiers (⅓ Solo) steht im Stempel
  (`wertung.basketball`); `wertungsModusFuer` nimmt ihn, sobald das gezogene Format mehr Modi kennt als die Disziplin im Standard.
- **Wertungsmodus:** `wertungsModusFuer(gs, d, md)` hängt `formatErlaubtModus` an. Alle Aufrufer, die einen Spieltag kennen, geben ihn
  jetzt mit (Eingabe-Hash, Buchung, Spielplan, Fixture-Übersicht, Einsatzliste), weil der Hockey-Modus je Spiel wechseln kann.

## 4. Anzeige: eine Marke überall

`formatAnzeigeFuer(gameState, disziplinId, matchdayId, name)` → `{ marke: "Hockey · Shootout", formatName, variante, gezogen, tipp }`.
Das Format kommt aus denselben Abfragen, die den Umschlag füllen (gezeigt = gebucht). In einer Saison mit Ziehung trägt **jedes** Spiel
einer freigegebenen Disziplin die Marke, auch der Standard („Spurt · Hürdenlauf“), damit man sieht, dass gezogen wurde. Ohne Ziehung nur,
wenn ein Rückweg vom Standard abweicht (Hockey-Shootout nach altem Saisonplan, Breaking-Gauntlet per Schalter).

| Ort | Was | Datei |
|---|---|---|
| Spielplan, Saison-Leiste | Zeile unter den Disziplin-Kürzeln mit dem Formatnamen (Variante gold), Kürzel mit Gold-Kante; Titel mit Marke | `app/foundation/spielplan-modern/SpielplanSaison.tsx` |
| Spielplan, Spieltag-Kopf | Marke als Name, Chip „Variante“ / „Standard“ mit Erklärung | dieselbe Datei (`SlotKopf`) |
| Spielplan, Disziplinen | Spalte „Format“: je Termin `1. Shootout`, `2. Feldspiel` | `SpielplanDisziplinen.tsx` |
| Einsatzliste | Reiter: Format-Kurzform als Chip in der Kopfzeile („SHOOTOUT“, „DREIER“; Variante gold), Tooltip mit der vollen Marke | `app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx` |
| Arena-Kopf und Endstand | Disziplinname im Kopf und im Spieltags-Blatt am Ende = Marke | `app/foundation/battle-arena/ArenaHudErlebnis.tsx` |

Der Text steht nur in der Registry (`formate[].name`); das Trennzeichen nur in `formatMarke`. Wächter: `tests/format-varianten-29-11.test.ts`
(Registry, Marke, Motor-Spiegel „Hockey · Shootout · “ im Motor-HUD, Umschlag-Feld des Spurts im Motor).

## 5. KI und Mehrspieler

Der Stempel ist ligaweit. KI-Aufstellung und delegierte Bereiche brauchen nichts Eigenes: die Aufstellung bleibt nach Eignung (die
Matrix-Zahl ist in jedem Format dieselbe), der Shootout wählt seinen Torwart im Motor (`bestimmeTorwaerter`: Torwart-Slot, sonst bester
PARADE-Wert), der Gauntlet nutzt die Slot-Reihenfolge. Die Einsatzliste jedes Menschen zeigt das Format des Spieltags.

## 6. Anschluss-Anleitung (Muster: Basketball „Dreier-Shootout“ und Gewichtheben „Die Schicht“, beide angeschlossen 29./30.11.)

Der Basketball-Dreier und die Gewichtheben-Schicht sind genau nach dieser Liste angeschlossen worden; sie gilt für jedes weitere Format.

**Gewichtheben „Die Schicht“ (30.11., Merge von `claude/gewichtheben-schicht-29-11`):** Registry `hantel` / `schicht` freigegeben (je 50 %),
Kurzformen „Hantel“ / „Schicht“. `gewichthebenFormatVarianteFuer(gs, md)` (`"schicht"` oder `null`) ist die eine Abfrage für Umschlag
(`gewichthebenFormat: "schicht"`, neben `einMass`), Eingabe-Hash (nur in der Schicht), PP-Regel `"schicht"` (Referenz `feldgroessenSchicht`,
Anker `gewichthebenSchicht`), E1-Variante `schicht` / `schichtSolo` (vor `modusAnders`) und HUD-Regel (statt der Motor-Lesesonde). Beide
Formate kennen Team und Solo, der Modus kommt aus dem Saison-Stempel `wertungsModi`; weil der Motor ohne Eintrag Solo nimmt, reist Team-Score
ausdrücklich als `wertungsModus.gewichtheben` (Test und Prüflauf prüfen das). `hudWertungsMass` hat dafür einen gemeinsamen Parameter
`formatVariante` ("dreier" | "schicht").

1. **Motor:** das Format über einen eigenen Umschlag-Schlüssel lesen — vorgesehen `formatByDisciplineId.basketballFormat =
   "dreier-shootout"` bzw. `formatByDisciplineId.gewichthebenFormat = "schicht"`. Ohne Schlüssel bleibt der Standard Zeichen für Zeichen
   (Fingerabdruck GESAMT). Eigene Fingerabdruck-Zeilen **außerhalb** von GESAMT (Muster `HOCKEY-SHOOTOUT`).
2. **Registry:** in `FORMAT_VARIANTEN.basketball` / `.gewichtheben` die Format-Ids prüfen (stehen schon), `modi` und `kurz` anpassen,
   **`freigegeben: true`** erst nach Abnahme (rho je Spiel ≥ 0,75, Pp ≤ 25 auf zwei Saatstämmen) und Sichtprüfung. Basketball hat
   `soloAnteil: 1/3` (Spiel nur Team, Shootout T+S, Saison-Modus wie beim Hockey-Shootout); Gewichtheben kennt im Standard schon beide
   Modi, dort entscheidet der Saison-Modus aus `wertungsModi` direkt.
3. **Umschlag:** in `lib/resolve/climbing-format.ts` (`arenaFormatOhneModus`, Zweige `basketball` und `alle`) den Schlüssel nur setzen,
   wenn `formatVariantenRegieren(gs, d, md)` und das gezogene Format nicht der Standard ist (Hockey-Muster: Standard-Umschlag byte-gleich).
   Typ in `ArenaFormatByDisciplineId` und in den Runner-Typen (`lib/battle/arena-node-runner.ts`, `arena-headless-runner.ts`) ergänzen.
4. **Eingabe-Hash:** `lib/battle/arena-eingabe-hash.ts` — dasselbe Feld nur bei der Variante.
5. **Anker und PP-Referenz:** eigene Variante in `legacy-matchday-resolve-engine.ts` (`podVariante`, Muster `shootout`/`shootoutSolo`),
   `lib/resolve/ergebnis-skala.ts`, `lib/resolve/pp-skala.ts`, `lib/resolve/arena-pp-referenz.ts`; Teampunkte in
   `battle-mode-arena-team-points.ts`; HUD-Regel in `ArenaHudErlebnis.tsx` (`regel`). Alles über **eine** Abfrage
   (`formatVarianteFuer(gs, "basketball", md)` bzw. eine kleine `basketballFormatVarianteFuer`), nie über eine Prozess-Variable.
6. **Anzeige:** `wirksamesFormat()` in `lib/resolve/format-varianten-anzeige.ts` um die Disziplin ergänzen (heute gibt sie für nicht
   freigegebene Formate `null`, damit nie ein Format gezeigt wird, das nicht gebucht wird).
7. **Wertungsmodus-Tabelle:** Basketball bleibt in `WERTUNGS_MODUS_TABELLE` „nur Team“; Solo kommt wie beim Hockey über den Saison-Modus
   des Format-Stempels (`wertungsModusFuer` → für Basketball denselben Zweig wie `hockeyWertungFuer` ergänzen).

Laufende Saisons nehmen eine neu freigegebene Disziplin **nicht** auf (`disziplinen` des Stempels); sie zieht ab dem nächsten Saisonwechsel.

## 7. Schalter

| Schalter | Wert | Wirkung |
|---|---|---|
| `OLY_FORMAT_VARIANTEN` (Server, compose) / `NEXT_PUBLIC_OLY_FORMAT_VARIANTEN` (Build-Arg, `Dockerfile`, `.github/workflows/oly-image.yml` aus `vars.OLY_FORMAT_VARIANTEN`) | leer / `an` | Ziehung je Spiel |
| | `aus` | neue Saisons nur Standard |
| | `aus-sofort` | Notbremse ab dem nächsten gewerteten Spieltag |

## 8. Messung und Abnahme

**Wertungs-Fingerabdruck** (`node scripts/pruefe-wertung-fingerabdruck.mjs --node`, nach dem Merge des Basketball-Dreiers):
**GESAMT 14f05085891d (93)** unverändert; alle Schutzsummen außerhalb von GESAMT wie auf main bzw. dem Dreier-Branch
(HOCKEY-SHOOTOUT 11d1c2281f61, BASKETBALL-DREIER bb0e7dace388, BREAKING-GAUNTLET 031655024229, WERTUNGSMODUS-ANDERS e61a20af68eb,
WERTUNGSMODUS-HEUTE c60fd628636c, BUEHNE-INHALT-ALT 35fd8a95e19f …). Der Motor ohne Umschlag-Feld rechnet wie vorher; die einzige
Motor-Änderung ist das Lesen von `formatByDisciplineId.spurtFormat`.

**Spurt-Umschlag im Motor** (`node scripts/pruefe-spurt-formatwahl.mjs`, 300 Saaten, echter Kader): ohne Feld wie bisher per Hash
(klassisch 106 / Hatz 90 / HYROX 104), mit `spurtFormat` = klassisch / hatz / hyrox jeweils 300 von 300 im verlangten Format, ein
ausdrücklich gesetzter Messhebel schlägt den Umschlag, ohne Kader durchgehend klassisch.

**Tests:** `tests/format-varianten-29-11.test.ts` 19 grün (Registry, Ziehung deterministisch, Gleichverteilung über 400 Saisons × 20
Spieltage je Disziplin innerhalb ±2 Prozentpunkte, Solo-Anteil ⅓ ± 3 Punkte, beide Spiele einzeln gezogen, Stempel neues Spiel /
laufender Spielstand / Saisonwechsel / Rückweg / Notbremse, Umschlag byte-gleich ohne Ziehung, Hockey/Breaking/Spurt/Basketball lesen die
Ziehung, Wertungsmodus-Regel, Marke, Motor-Spiegel, beide Stempel-Ketten, compose/Dockerfile/Workflow). Breite Auswahl (Hockey, Breaking,
Spurt, Basketball, Wertung, Spielplan, Eingabe-Hash, Umschlag, Format, Stempel, Einsatzliste, Arena-HUD, Saisonwechsel, Skalen, Anker):
73 Dateien, 674 Tests grün, 24 übersprungen. `npx tsc --noEmit -p tsconfig.next.json` sauber. Die Regel-Tests von Hockey-Shootout,
Breaking, Hockey-Rollen und Basketball-Regel prüfen weiter den Weg einer Saison **ohne** Ziehung (`OLY_FORMAT_VARIANTEN=aus` in der
Datei) — der gilt unverändert.

**Durchlauf auf einer Kopie des Live-Abbilds** (`live-save` vom 29.11. 23:10, Spielstand `new-game-1795114260527-nzr0z9`, alle Teams
auf KI, `scripts/pruefe-saisonwechsel-stempel.ts`, Node-Quick-Sim, nichts zurückgeschrieben):

| Schritt | Ergebnis |
|---|---|
| Saison 2 (laufend, Buchungen vorhanden) | Stempel `quelle=standard`, keine Formatmarke, Umschlag ohne neues Feld; Spieltage 2–20 gebucht, 0 Fehler |
| Saisonwechsel 2 → 3 | Stempel `quelle=spiel`, 6 Spiele gezogen, 4 Varianten: ST1 Hockey · Shootout, ST3 Breaking · Tag-Team, ST10 Spurt · HYROX, ST11 Spurt · Hürdenlauf, ST13 Hockey · Shootout, ST17 Breaking · Gauntlet; Saison-Modus Hockey Team |
| Saison 3, alle 20 Spieltage | 0 Fehler. ST1 und ST13: Umschlag `hockeyModus=shootout`, gebucht im Modus Team (Abfrage Team); ST10: Umschlag `spurtFormat=hyrox`; ST17: Umschlag `breaking=gauntlet`; Umschlag vor/nach Buchung gleich |
| Saisonwechsel 3 → 4, Spieltage 1–20 | ST14 Spurt · Hatz: Umschlag `spurtFormat=hatz`, gebucht; 0 Fehler |
| Basketball-Dreier gemergt, Saisonwechsel 4 → 5 | 8 Spiele gezogen (jetzt mit Basketball), Saison-Modus Basketball **Solo**: ST7 und ST16 Basketball · Dreier-Shootout |
| Saison 5, Spieltage 1–7 | ST7: Umschlag `basketballFormat=dreier` und `wertungsModus.basketball=solo`, gebucht im Modus Solo (Abfrage Solo); 0 Fehler |

Damit ist je mindestens ein Spieltag mit Hockey-Shootout, Spurt-Hatz (und HYROX), Breaking-Gauntlet und Basketball-Dreier gebucht, und
die Buchung (Umschlag, Wertungsmodus der Disziplinzeilen) passt zur Marke, die Spielplan, Einsatzliste und Arena zeigen.

Beobachtung am Rand: der Saisonwechsel setzt im Wegwerf-Spielstand das frühere Mensch-Team (D-P) wieder auf „manual“
(`teamControlSettings`), obwohl `alle-ki` es vorher auf KI gestellt hatte; für die Läufe wurde es auf der Kopie jeweils wieder auf KI
gesetzt. Das betrifft nur das Messwerkzeug, nicht die Formate.

## 9. Bilder

Aufnahmen aus der **echten App** (Dev-Server auf einer Kopie des Durchlaufs, Saison 5, Spieltag 7 = Basketball · Dreier-Shootout ·
Solo-Duelle + Eiskunst, gebucht über den Produktionspfad; `scripts/format-varianten-sicht-vorbereiten.ts`,
`scripts/format-varianten-aufnahmen.mjs`, unter `flock /tmp/oly-aufnahme.lock`) bei 1920×1080, 2560×1440 und 1710×1112, selbst angesehen:

| Bild | Was zu sehen ist |
|---|---|
| `00-spielplan-saison3-hockey-shootout-1920.jpg` | Saison 3 (erste gezogene Saison): Leiste mit „Shootout“ (ST1, ST13, gold), „Tag-Team“, „HYROX“, „Hürdenlauf“, „Gauntlet“; Kopf „Hockey · Shootout“ mit Chip „Variante“ |
| `01-spielplan-saison-*.jpg` | Saison 5: Leiste mit Formatzeile je Spieltag (Dreier gold, Standard leise), Kopf „Basketball · Dreier-Shootout“ · Variante · Solo-Duelle |
| `02-spielplan-disziplinen-*.jpg` | Spalte „Format“: je Termin `1.`/`2.` mit Formatname (Hockey 2× Feldspiel, Basketball 2× Dreier, Spurt 2× Hürdenlauf, Breaking Tag-Team + Gauntlet) |
| `03-einsatzliste-*.jpg` | Reiter D1: Kopfzeile „D1 · Rang · Saison“ mit Chip „DREIER“ (gold), Titel „Basketball“; D2 Eiskunst ohne Chip |
| `04-arena-kopf-*.jpg`, `04b-arena-tab-*`, `04c-arena-vollbild-*`, `04d-arena-hilfe-*` | Arena-Kopf „Basketball · Dreier-Shootout“ über „Duell 1 von 4“, Band „1v1 Solo-Duelle“; Tab-Tafel, Vollbild, Tastenhilfe |
| `05-arena-endstand-*.jpg` | Endstand: Kopf „Basketball · Dreier-Shootout · Ende“, Banner „Sieger — 4 : 0 Duelle · Solo-Duelle“, Ergebnis 8 : 4 |

**Korrekturschleife:** (1) Einsatzliste: die volle Marke im Reiter-Titel wurde abgeschnitten („Hockey · S…“, „Basketbal…“) → Titel
bleibt der Disziplinname, die Format-Kurzform steht als Chip in der Kopfzeile, die volle Marke im Tooltip. (2) Spielplan-Leiste:
„Dreier-Sh…“ abgeschnitten → Kurzform `kurzName` („Dreier“). (3) Disziplinen-Tabelle: zwei Format-Chips nebeneinander liefen aus der
Spalte → untereinander, kleiner, Kurzform. Danach kein abgeschnittener Formattext, kein Seitenscroll auf Spielplan und Einsatzliste.

**Nachtrag 30.11., Gewichtheben „Die Schicht“ in der echten App:** Bilder `08-gh-*` bei 1920, 2560 und 1710 (Saison 4, Spieltag 11 =
Gewichtheben · Die Schicht · Team-Score + Climbing, 6 gegen 6, gebucht über den Produktionspfad), selbst angesehen: Spielplan-Leiste mit
„Schicht“ in Gold an ST 10 und 11, Spieltag-Kopf „Gewichtheben · Die Schicht“ mit „Variante“ und „Team-Score“; Disziplinen-Tabelle mit beiden
Terminen; Einsatzliste mit Chip „SCHICHT“; Arena-Kopf „Gewichtheben · Die Schicht“, Band „Σ Team-Score“ mit dem Silo-kg-Satz, Szene
„Sandsack-Schicht · 6 gegen 6“; Tab-Tafel (Leistung), Vollbild, Tastenhilfe; Endstand 4265 : 8290 kg, Banner „Team-Score“, E1 0 : 10.
**Korrektur dabei:** der Einsatzliste-Reiter schnitt „Gewichtheben“ ab („Gewichth…“, auch auf main so, der Titel ist dort derselbe);
Disziplinnamen über zehn Zeichen bekommen dort jetzt eine kleinere Titelschrift (`.elm-ti-lang`, nur in der Einsatzliste, der gemeinsame
Reiter `bc-reiter` bleibt unberührt). Prüflauf: Saisonwechsel 3 → 4 mit Gewichtheben in der Ziehung, ST 10 und 11 Schicht, Umschlag
`gewichthebenFormat=schicht`, Team-Score ausdrücklich `wertungsModus.gewichtheben=team`, gebucht im Modus Team, 0 Fehler. Solo war in
Saison 4 nicht gezogen (Saison-Modus Team); der Solo-Weg ist im Test (Umschlag ohne Eintrag = Motor-Standard Solo) und in den Motor-Tests des
Schicht-Branches abgedeckt.

**Nachtrag 30.11., die zwei Arena-Befunde:**

1. *Dreier bei ungleichen Kadern (z. B. 5 gegen 4).* Motor und Buchung folgen schon dem Prinzip der anderen Disziplinen: im Team-Score
   wirft der Überzählige und seine Treffer-Punkte zählen (`BD.punkte`, wie „fehlender Fahrer = 0“ beim Zeitfahren und wie der
   Hockey-Shootout), in Solo-Duellen hat er kein Duell und zählt weder als Sieg noch als Niederlage (`bdDuelle` über `min` der Kader, wie
   Bühnen-Duelle und Hockey-Shootout, „ein Maß“ Abschnitt 7); die Buchung liest `bdSeiten()`. Falsch war nur die Anzeige: die
   Canvas-Uhr und `#clock` zählten Wurf-Fenster (`BD.fenster.length`, 5 bzw. bei zwei Durchgängen 8 oder 10), der Host-Kopf Duelle
   (`stand.duelle.length`, 4). Jetzt gibt es eine Zählweise (`bdFensterText`): „Duell i von n“ = Slot i gegen Slot i wie in der
   Duell-Leiste, das Fenster ohne Gegenüber heißt „Ohne Gegner · Name“, ab zwei Durchgängen steht „2. Durchgang“ darunter. Der Host-Kopf
   liest `duellText`/`duellDurchgang` aus dem Motor; für andere Duell-Disziplinen nimmt er das laufende Duell vor einem bloß begonnenen.
   Wertung unberührt: GESAMT `14f05085891d`, BASKETBALL-DREIER `bb0e7dace388`. Bilder: `06-dreier-unterzahl-*` (D-P 2 gegen 3 in Saison 3, Spieltag 16, Solo-Duelle: „Ohne Gegner · Madora“ im 1. und 2. Durchgang, Endstand ½ : 1½ aus zwei Duellen, Madora zählt nicht;
   gebucht über den Produktionspfad mit `FV_LUECKE=D-P:basketball`).
2. *scrollHeight 1947 bei 1080 in der Arena.* Nicht Dreier-spezifisch und auch auf main so (gemessen bei Gewichtheben auf einem
   `origin/main`-Abzug, identische Werte). Die Arena liegt `position: fixed` über dem ganzen Fenster (`is-arena-voll`), darunter steht der
   normale Seitenfluss von `#foundation-matchday-arena` (bis 1899 px). `html` hat `overflow: hidden`: keine Scrollleiste
   (Breite 0), das Mausrad scrollt nicht (`scrollY` bleibt 0); selbst ein erzwungenes `scrollTo` ändert am Bild nichts, weil die Arena
   fixiert ist. Ein unsichtbarer Überlauf ohne Seitenscroll, daher nicht geändert. Bild einer anderen Disziplin nach dem main-Merge: `07-arena-gewichtheben-nach-merge-1920.jpg`.

Das „N“ links unten ist die Next-Dev-Marke, nicht Teil der App.
