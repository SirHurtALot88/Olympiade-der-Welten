# Football „Goal-Line-Stand“: zweites Football-Format, Bau und Messung (30.11.)

Konzept: `format-varianten-katalog-29-11.md` Abschnitte 1 und 3.2 Punkt 17 (Branch `claude/format-varianten-katalog-29-11`). Die „Hai-Gasse“ rechnete mit dem
zurückgenommenen Override (Power 22); die Matrix führt Spirit 25, Torment 16, Health 14, Awareness 11, Will 10, Determination 8, Power 6, Stamina 6, Charisma 4.
Baumuster: Hockey-Shootout (main) und Basketball-Dreier-Shootout. Branch `claude/football-goalline-30-11`. **Nicht gebaut:** App-Stempel/Registry.

## 1. Mechanik

Motor-Block „FOOTBALL-GOAL-LINE-STAND“ in `public/mockups/battle-mode.engine.js` (vor `hkWertTeile`), eigener Baupfad: `bauFeldspiel` baut die Spieler wie immer, `gfBauen()`
rechnet die ganze Partie vorab (Zeitstempel, Wege), `stepFeldspiel` spielt ab. Ohne Umschlag-Feld ist Football Zeichen für Zeichen das alte Spiel.

* **Ablauf:** zehn Serien (fünf je Seite, abwechselnd), je Serie **vier Versuche** von der 1- bis 5-Yard-Linie (je Serie aus `rr()`), Touchdown beendet die Serie. Ein Feldbild,
  Angriff immer nach rechts, Torlinie im Fokus. Der Läufer rotiert durch den ganzen Kader.
* **Jeder Spieler in jedem Versuch:** Phase 1 **Block** (Angreifer i gegen Verteidiger i, Slot modulo bei ungleichen Kadern), Phase 2 **Schub** (alle schieben, Läufer und
  Tackler doppelt; Läufer wählt die Lücke — Primärweg: Lesen + Wucht, Nebenweg: eine saubere Linie trägt ihn auch ohne Wucht), Phase 3 **letzter Yard** (unter 1 Yard: Durchbeißen
  gegen die Wand). **Ermüdung** je Versuch der Serie, gebremst durch STAND (Health) und BEISSEN (Will).
* **Kanäle** (Budget-Methode, Matrix nur gelesen, jede Attribut-Zeile verteilt genau ihr Gewicht): LINIE {spirit 14, power 4, charisma 2}, TACKLE {torment 16, determination 2, power 2},
  STAND {health 14, stamina 6, determination 2}, LESEN {awareness 11, spirit 5, charisma 2}, BEISSEN {will 10, spirit 6, determination 4}. Spirit = Linie/Zusammenspiel, Torment = Tackle-Härte,
  Health = Einstecken, Awareness = Lesen, Will = letzter Yard.
* **Wertung, ein Maß:** Team-Score = Touchdowns, Gleichstand = Remis. Solo-Duelle = Slot i gegen Slot i nach dem Impact (eine Nachkommastelle, steht in Tabelle und HUD), über das ganze Spiel,
  entschieden am Ende. Remis Team-Score je Feldgröße 9 bis 12 % (k=2: 12 %).
* **Spielerwert:** ¼ gebuchte Leistung + ¾ **Güte**. Güte = je Versuch die Referenz-Siegchance der drei Phasen gegen einen **mittleren** Gegner (eigene Qualität, nicht die des zugelosten
  Gegners — Referenz-Inversion); gebucht: Blockausgang, realisierter Raumgewinn, letzter Yard, Touchdown-Bonus (Läufer), Stand am letzten Versuch (Tackler).
* Zufall nur `rr()`, keine neuen Felder an Spielerobjekten (WeakMap `GF_SKILL`, Zustand `GF`). Umschlag `formatByDisciplineId.footballFormat = "goalline"`, Solo über
  `formatByDisciplineId.wertungsModus.football = "solo"`. Messhebel `window.__arena.footballFormat("goalline"|"standard"|{wertung,jeSeite,…}|null)`, Lesesonden
  `footballGoallineStand()`, `footballGoallineBewegung()`, `disziplinProbe(…, {goallineDiag:true})`.

## 2. Abnahme (Node-Motor, 48 Spiele × 5 Kader, Saatstrom 1337)

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| rho je Spiel, mit Form (`OLY_FORM_MODUS=echt`) | 0,841 | 0,838 | 0,865 | 0,857 | 0,858 |
| rho je Spiel, reine Eignung (Ersatzkarte; Feldgrößen 2/4/6 gemessen) | 0,912 | – | 0,892 | – | 0,873 |
| rho Saison (mit Form) | 1,00 | 0,94 | 0,91 | 0,90 | 0,92 |

Alle Größen über Mindestschranke 0,75 und Ziel 0,80, k=4..6 über 0,85. Pp-Abweichung (`messe-arena-einfluss.mjs football 48 … --football-format=goalline`, zwei Saatströme):
**7,9 / 13,5** (Pflicht ≤ 25, Ziel < 15 erreicht; torment −1,0/−3,0, will +1,9/+2,4, awareness −1,8/−1,6). Weg dahin: erste Fassung 17,8/14,0 (torment −4,7), dann TACKLE-Anteil im Schub
0,45 → 0,52. Der Einbruch bei rho (0,53–0,75) in der allerersten Fassung kam aus der Gegner-Auslosung in der Güte; die Referenz-Inversion hob es auf 0,81–0,87.
Touchdowns je Spiel 5,2–5,4 von 10 Serien (muBasis 0,55). **Spieldauer bei 1×** (kein `ZEIT_DEHNUNG`): 157 bis 262 s, im Mittel rund 3:30, Ziel-Band 3 bis 6 Minuten
(Mindestdauer 188 s seit 4a).

## 3. Fingerabdruck

`node scripts/pruefe-wertung-fingerabdruck.mjs --node`: **GESAMT `14f05085891d` (93) unverändert**, alle Schutzsummen unverändert. Neu, außerhalb von GESAMT:
**`FOOTBALL-GOALLINE 3d63231f0fdf`** (6 Zeilen `spieleFeldspiel football/goalline` und `…/goalline-solo` für 1/7/42).

## 4. Sichtprüfung (Motor-Seite)

Bilder in `docs/design/football-goalline-bau-30-11/` (`team-6v6-1920-aufstellen|kontakt|lauf|touchdown|stand|wechsel|ende`, `-cv` nur Leinwand, `team-6v6-2560-lauf`,
`team-6v6-1710-lauf`, `team-2v2-1920-lauf`, `solo-4v4-1920-ende`, Bewegungsfolge `folge-01..10`, `bewegungs-sonde.json`). Aufnahme: `flock /tmp/oly-aufnahme.lock node scripts/screenshot-football-goalline.mjs <ordner>`.
Ehrlich: Motor-Seite (feste Leinwand, Host-HUD nicht im Bild); das Arena-HUD des Hosts ist nur über die Lesesonde `hudErlebnis` und Typen belegt, nicht im Bild geprüft.

**Korrekturschleife:** (1) erste Fassung 18 bis 51 Sprünge je Spiel (der Tackler bekam zwei Wege-Segmente hintereinander, das zweite in 0,05 s) → eigenes Segment bis Ende des Laufs, **0 Sprünge**,
größter Schritt 5,7 px je Tick. (2) Yard-Maßstab W·0,0405 → W·0,07: die Linien überlagerten sich. (3) Ruf „TOUCHDOWN!“ lag unter dem Team-Schild → Mitte des leeren Rasens. (4) Bei 2 je Seite
saßen die Figuren an den Rändern → Gassen um die Mitte, Abstand höchstens 17 % der Höhe. Namen: Angreifer links, Verteidiger rechts der Figur (kein Überlappen der Schilder).

### 4a. Bewegung nachgebessert (30.11., Auftrag CLAUDE.md 28.11.: kein Zittern, kein Stapeln, Rolle sichtbar)

Sonde `node scripts/sonde-football-goalline-bewegung.mjs` (Node-Motor, 2..6 je Seite × Saat 1/7/42, 15 Spiele; Stapel-Schwelle jetzt 6 px, vorher 10 px):

| | vorher | nachher |
|---|---:|---:|
| Zittern je Spiel (Richtungsumkehr > 150°) | 99 bis 323 (Summe 2918) | **1 bis 33** (Summe 267) |
| Ticks mit zwei Figuren < 10 px | 5,3 % | 1,5 % |
| Ticks mit zwei Figuren < 6 px | (nicht gemessen) | **0,49 %** (je Spiel 0,15 bis 1,35 %; über 1 % nur 6 je Seite Saat 42) |
| Sprünge | 0 | 0 |
| kürzeste Spieldauer bei 1× | 157 s | **188 s** |

Ursachen und Korrekturen (alles reine Anzeige, **FOOTBALL-GOALLINE `3d63231f0fdf` und GESAMT unverändert**): (1) Zittern kam aus Umkehr der Gehrichtung (nach dem Lauf zurück in die Aufstellung, Block-Schieben):
`gfGehe` geht bei einer Umkehr (> 120°) erst 16 px seitlich (0,22 s) und dann weiter. (2) Stapeln kam vom Läufer, der durch die Lane von Blocker und Tackler lief: er läuft jetzt
zwischen zwei Verteidiger-Lanes (halber Lane-Abstand zur Seite seiner Startlane). **Bewusster Kontaktversatz:** Block-Paare stehen im Kontakt 0,45 Yard (≈ 31 px) auseinander, Läufer und Tackler
ebenso — sie berühren sich, stehen nie auf demselben Pixel. (3) **Mindestdauer 188 s** (`minDauer`): ist die Partie kürzer, wird die Pause beim Wechsel jeder Serie verlängert (reine Anzeigezeit,
`rr()` und Wertung bleiben unberührt). Die Rolle ist sichtbar: Läufer mit gelbem Ring, Name mit „►“; Angreifer-Namen links, Verteidiger-Namen rechts der Figur.
**Fläche (Chris-Rückmeldung 30.11.):** Torlinie bei 78 % der Breite, 1 Yard = 10 % der Breite (vorher 7 %; sichtbar sind rund 7,4 Yard vor der Linie plus Endzone), Figuren 1,15-fach, Läufer-Backfield 2,2 Yard, Gassen von 28 % bis 76 % der Höhe (oberer Rand frei vom Stand-Banner, unterer vom Steuerband). Danach Zittern 169 (1 bis 30 je Spiel), Stapel < 6 px 0,44 %. Bilder neu aufgenommen (1920 komplett, 2560, 1710, 2v2).
Zahlen nachher: `bewegungs-sonde-nachher.json`, vorher: `bewegungs-sonde.json`.

Mockup gibt es nicht (Konzept nur als Text); fehlt: PixelLab-Requisiten (Guthaben abgelaufen, Torstange und Linien sind Canvas), Regel-Blatt, Einsatzlisten-Hinweis.

## 5. Anschluss (für den App-Anschluss / Formatwahl)

| Punkt | Wert |
|---|---|
| Umschlag-Feld | `formatByDisciplineId.footballFormat = "goalline"` (nur gesetzt, wenn der Spieltag Goal-Line-Stand ist; sonst fehlt es → Umschlag und Eingabe-Hash byte-gleich). Typen in `arena-headless-runner.ts`, `arena-node-runner.ts`, `arena-node-motor.mjs`, `climbing-format.ts` (Umschlag-Typ) ergänzt |
| Solo | `formatByDisciplineId.wertungsModus.football = "solo"`; Football lässt heute nur Team-Score zu (`lib/resolve/wertungs-modus.ts`) → im Format zusätzlich Solo zulassen |
| Eingabe-Hash | `arena-eingabe-hash.ts`: `footballFormat: "goalline"` aufnehmen, wenn gesetzt (wie `hockeyModus`) |
| PP-Regel | `ppFuerArenaBoxscoreEintrag({ regel: "goalline" })`, `resolveArenaPpsReferenz(…, "goalline")`, `arenaPpsQuantile(…, "goalline")`; `ArenaHudErlebnis.tsx` kennt `regel === "goalline"` und liest `stand.footballFormat`, `regel` aus dem Stempel fehlt noch |
| C2-Anker | `data/generated/pp-skala-kalibrierung.json` → `footballGoalline` (`ppSkalaAnker("football", n, "goalline")`) |
| E1-Anker | `ergebnis-skala-kalibrierung.json` → `duellGoalline` (Touchdown-Marge) und `duellGoallineSolo`; Varianten `"goalline"` / `"goallineSolo"` an `berechneDuellErgebnisE1` (`legacy-matchday-resolve-engine.ts`, wie `shootout`/`shootoutSolo`); das HUD (tsx) nutzt sie schon |
| PPS-Referenz | `football-pps-referenz.json` → `feldgroessenGoalline` (+ `goallineHinweis`) |
| Default-Modus | Team-Score; Solo nur, wenn der Wertungsmodus-Stempel es für Football im Format vergibt |
| HUD | `hudWertungsMass(…, footballFormat: "goalline")`; Lesesonde `hudErlebnis` liefert `footballFormat`, `goalline` (Serie, Versuch, Yards, Läufer, Touchdowns) und je Spieler `gf` |
| Boxscore/Buchung | `spieleFeldspiel` liefert `seiten` (Mass der Buchung), `touchdowns`, `footballFormat`, `wertungsModus` |
| Rückweg | Messhebel `footballFormat("standard")`; Anker/Referenz des alten Football-Spiels unverändert |

Anker gezogen mit `scripts/miss-football-goalline-anker.mjs 48 --json=…` und `scripts/football-goalline-anker-eintragen.py` (Kader-Familie live-save, Saatstrom 500000). Leistungs-Anker lP5/lP50/lP95 der E1 aus dem Football-Spiel übernommen.

## 6. Offen

1. ~~App-Anschluss und Sichtprüfung im Host-HUD~~ erledigt, siehe Abschnitt 7 (1710 nicht aufgenommen).
2. Chromium-Parität (`tests/arena-node-runner-paritaet.test.ts`) nicht geprüft; Messungen und Fingerabdruck liefen über den Node-Motor.
3. Remis im Team-Score 9 bis 12 % (inhärent bei fünf Versuchen je Seite); mehr Serien würden es senken, kosten Spieldauer.
4. KI-Aufstellung und Läufer-Wahl nach Eignung nicht gebaut (Läufer rotiert); Requisiten per PixelLab sobald Guthaben da ist.
5. Restzittern 1 bis 33 je Spiel und Stapeln < 6 px bis 1,35 % (6 je Seite) — Abschnitt 4a.

## 7. App-Anschluss und Sichtprüfung in der echten App (30.11.)

**Angeschlossen** (Branch `claude/football-goalline-varianten-30-11`, Motor-Branch gemergt): Football steht in `FORMAT_VARIANTEN` (Mannschaftsspiel / Goal-Line-Stand, 50/50, `soloAnteil` 1/3 wie Basketball),
`footballFormatVarianteFuer` / `footballFormatUmschlag` (Umschlag `footballFormat:"goalline"` nur im Format, auch im Eingabe-Hash), Solo über den Saison-Modus des Stempels (`wertungsModusFuer`),
E1-Variante `goalline`/`goallineSolo` (`legacy-matchday-resolve-engine.ts`), PP-Regel `"goalline"` (`battle-mode-arena-team-points.ts`, `ArenaHudErlebnis.tsx`), HUD-Wertungsmaß, Marke
„Football · Goal-Line-Stand“ (`formatAnzeigeFuer`). Ein laufender Spielstand zieht Football erst ab dem nächsten Saisonwechsel. Test: `tests/format-varianten-29-11.test.ts` (Registry, Umschlag, Solo, Standard ohne Feld).

**Fingerabdruck:** GESAMT `14f05085891d` (93) unverändert, `FOOTBALL-GOALLINE 3d63231f0fdf` außerhalb. `tsc` ohne neue Fehler in app/lib, eslint sauber; Chromium-Paritätstests laufen hier nicht (Chromium 1223 fehlt).

**Durchlauf:** neues Spiel (32 KI-Teams), Football zieht ST4 Mannschaftsspiel und ST18 Goal-Line-Stand (Team-Score). Spieltage 1–18 über den Produktionspfad (Node-Quick-Sim) gebucht, 0 Fehler im
Format-Pfad; ST18: Umschlag `footballFormat=goalline`, Buchung A-A gegen V-V 1 : 5 Touchdowns, E1 0 : 7, `ppSkala c2`, `ergebnisSkala e1`, `wertungsModus team`.

**Bilder** (`app-*-1920.png`, `app-*-2560.png`, selbst angesehen): Spielplan-Leiste (ST18 „Goal-Line“, ST4 „Spiel“), Spieltag-Kopf „Football · Goal-Line-Stand“ mit „Variante“ und „Team-Score“,
Disziplinen-Tabelle („1. Spiel / 2. Goal-Line“), Einsatzliste mit Chip „GOAL-LINE“, Arena (Vorstellung, Lauf, Pause, Tab-Tafel, Vollbild, Hilfe, Endstand). Befund: die Leinwand füllt den Schirm
(1920: 1899 × 720, 2560: 2560 × 970), nichts außerhalb des Fensters, Leertaste hält den Fortschritt an (0,2712 → 0,2712), Endstand 5 : 1 Touchdowns passt zur Buchung (E1 7 : 0).
Namen in den Seitenleisten sind abgeschnitten (`abg`) wie bei den anderen Disziplinen (Ellipsen), kein Überlappen von HUD und Spielfeld.

**Offen:** (a) die Kopfzeile der Football-Aufstellung („Quarterback und Kicker/Punter liest der Motor fest“) gilt im Goal-Line-Stand nicht (Slot i blockt gegen Slot i); die Formations-Registry kennt keine
Formate. (b) Solo-Duelle im Goal-Line-Stand in der App nicht gezogen (Saison-Modus Team), Weg über Test und Motor abgedeckt. (c) 1710×1112 nicht aufgenommen. (d) Die Arena-Seite scrollt unter dem Spielfeld (1947 px),
wie bei TDM und den anderen Disziplinen. (e) „Auto-Save fehlgeschlagen“ im Dev-Server der Kopie ist ein Artefakt der Wegwerf-Kopie.
