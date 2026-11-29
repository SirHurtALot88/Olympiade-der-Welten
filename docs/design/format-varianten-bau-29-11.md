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
| Basketball | Basketball-Spiel (`spiel`) | Dreier-Shootout (`dreier-shootout`) | Spiel T, Shootout T+S | **nein** | vorgesehen `formatByDisciplineId.basketballFormat` |
| Gewichtheben | Hantel-Duell (`hantel`) | Die Schicht (`schicht`) | T+S | **nein** | vorgesehen `formatByDisciplineId.gewichthebenFormat` |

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
| Einsatzliste | Reiter-Titel „Hockey · Shootout“ (Variante gold), Tooltip mit Erklärung | `app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx` |
| Arena-Kopf und Endstand | Disziplinname im Kopf und im Spieltags-Blatt am Ende = Marke | `app/foundation/battle-arena/ArenaHudErlebnis.tsx` |

Der Text steht nur in der Registry (`formate[].name`); das Trennzeichen nur in `formatMarke`. Wächter: `tests/format-varianten-29-11.test.ts`
(Registry, Marke, Motor-Spiegel „Hockey · Shootout · “ im Motor-HUD, Umschlag-Feld des Spurts im Motor).

## 5. KI und Mehrspieler

Der Stempel ist ligaweit. KI-Aufstellung und delegierte Bereiche brauchen nichts Eigenes: die Aufstellung bleibt nach Eignung (die
Matrix-Zahl ist in jedem Format dieselbe), der Shootout wählt seinen Torwart im Motor (`bestimmeTorwaerter`: Torwart-Slot, sonst bester
PARADE-Wert), der Gauntlet nutzt die Slot-Reihenfolge. Die Einsatzliste jedes Menschen zeigt das Format des Spieltags.

## 6. Anschluss-Anleitung für Basketball „Dreier-Shootout“ und Gewichtheben „Die Schicht“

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

MESSUNG_PLATZHALTER

## 9. Bilder

BILDER_PLATZHALTER
