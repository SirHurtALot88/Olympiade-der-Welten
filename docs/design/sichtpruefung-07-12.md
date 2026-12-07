# Sichtprüfung 07.12.: Seiten-Wächter am Prod-Build und Nachhol-Bilder

Lauf am Abbild `live-save` vom 07.12. 00:20 (Spiegel frisch, `PRAGMA quick_check` ok), Spielstand `new-game-1795114260527-nzr0z9`, Season 2 Spieltag 2, einziges Menschen-Team **Death Peaches (`D-P`)**. **Produktions-Build** (`npm run build`, `tsx server.ts` mit `NODE_ENV=production`, `OLY_AUSRUESTUNG=attribute`) auf einer Kopie; alle drei Fenstergrößen 1920×1080, 2560×1440, 1710×1112 mit je 98 Prüfungen (Ansicht × Reiter), keine Ansicht „nicht erreicht“. Bilder dieses Laufs: `sichtpruefung-07-12/bilder/` (je Fund eines, 1920, wenn nicht anders genannt; die Wächter-Bilder tragen die rote Fund-Umrandung). Rohläufe nicht eingecheckt.

## 1. Wächter: was repariert wurde

| Punkt | Befund | Änderung in `scripts/seiten-waechter.mjs` |
|---|---|---|
| Schienenklick „kommt nicht an“ | **Kein App-Fehler.** Ursache war der Wächter selbst: vor jeder Prüfung drückte er `Escape`; in der App ist Escape (und Backspace) „zurück“ (`lib/foundation/use-foundation-keyboard-navigation.ts`, `foundationNavigateBack`). Das warf ihn auf die vorige Ansicht, bei der ersten Ansicht nach `about:blank`. Im Prod-Build kommt jeder Schienenklick an (0 Fälle „Klick kam nicht an“). | Escape entfernt, offene Blätter werden per Knopf geschlossen; Klick-Versuche 25 s/15 s statt 90 s; kommt ein Klick doch nicht an, wird er als Fund `navigation` gemeldet und die Ansicht per URL geprüft. |
| Fehlalarm Plus/Minus bei Delta-Baustein | Trägt ein Kind mit Klasse `bc-delta` die Farbe, wurde das Elternelement gemeldet. | Kind mit `bc-delta` → nicht melden. Zusätzlich: gesättigte Farbe (Grün/Rot/Gold) gilt als gefärbt, auch wenn sie von einer Klasse weiter oben kommt; gemeldet wird nur noch Weiß/Grau. |
| Gekappter Text | `bc-hero` (Schräg-Dekoration), Depth-Zelle „B“ u. a. wurden mit der Box des ganzen Elements statt des Textes gemessen. | Messung über die Textknoten allein; die `bc-hero`-Fehlalarme (1830 von 1860 px) sind weg. |
| Reiter „nicht klickbar“ | Reiter wurden über ihren (langen) Text gesucht und nicht gefunden. | Reiter werden im Browser markiert und darüber geklickt, bei Neuaufbau neu markiert. |
| Mausposition | Nach dem Schienenklick lag die Maus in der Schiene, sie klappte auf und deckte im Bild den linken Rand ab. | Maus vor der Prüfung an den rechten Rand. |
| Fehlalarm zugeklapptes `<details>` | Saison-Vorschau meldete IDs aus dem zugeklappten „Details & Diagnose“. | Zugeklappter Inhalt wird übersprungen (nach dem Lauf eingebaut, im Lauf noch enthalten; die Saison-Vorschau-Meldungen unten sind **Fehlalarm**). |

## 2. Absturz-Befund (Transfermarkt, Gebäude, Arena)

**Im Prod-Build nicht reproduzierbar.** Drei volle Läufe plus Einzelmessung (`Performance.getMetrics`, `ps`) liefen ohne einen Browser- oder Server-Absturz. Gemessen bei 1920×1080, je Ansicht 7 s nach dem Laden:

| Ansicht | JS-Heap | DOM-Knoten | Browser gesamt | Server |
|---|---|---|---|---|
| Home | 89 MB | 2 365 | 0,9 GB | 1,0 GB |
| Transfermarkt | 184 MB | 7 302 | 1,2 GB | 1,1 GB |
| Gebäude | 157 MB | 4 943 | 1,2 GB | 1,1 GB |
| Team | 94 MB | 3 066 | 1,4 GB | 1,1 GB |
| Arena (Vorraum) | 73 MB | 1 265 | 1,5 GB | 1,2 GB |
| Battle Arena | 86 MB | 12 012 | 1,8 GB | 1,2 GB |

Server nach drei vollen Läufen unter 1,2 GB, Browser höchstens 1,9 GB. Der Dev-Server zog dagegen bis 6 GB (Kompilierung jeder Ansicht, Hot-Reload); das ist die Ursache der „Target crashed“ vom 06.12. (Speicherlimit der Umgebung, OOM-Killer), kein Fehler der Seiten. Auffällig, aber unkritisch: Battle Arena hat 12 000 DOM-Knoten. `instrumentation.ts` musste nicht beiseite (Prod-Start ohne Fehler, Datei unverändert).

## 3. Echte Funde (Fehler zuerst)

Größe: 19 = 1920×1080, 25 = 2560×1440, 17 = 1710×1112.

### Hoch

| # | Ansicht | Größe | Fund | Bild |
|---|---|---|---|---|
| 1 | Historie (Team-Historie, Transfers, Saison-Archiv) und Transfermarkt › Historie | 19, 25, 17 | Die Kopfzeile ist breiter als das Fenster: die Seite scrollt waagerecht (1920: +31 bis +77 px; 2560: +27 bis +90; 1710: +32 bis +73). Die Kennzahl-Kacheln sind abgeschnitten („48,0 …“, „Kasse + Ka…“, „abgeschloss…“), der Knopf „WEITER TAKTIK SETZEN“ rechts angeschnitten. | `bilder/allTimeTable-1920.jpg`, `bilder/historyV2-1920.jpg` |
| 2 | Taktik (Einsatzliste), Kaderliste links | 19, 25, 17 | **Spielernamen hart gekappt**: 46 von 138 px („Am…“, „Bloo…“, „Cali…“), bei 2560 „Blood C…“, „Bright…“. Die Zahlenspalten (EIG, RES, LAST, PLATZ, FORM, MORAL, KARTE, AUSR, BRINGT, ERSCH) lassen der Namensspalte zu wenig Platz. Dazu die Slot-Tipps „Beste: Amarie …“ (76 von 86 px). | `bilder/lineup-1920.jpg`, `bilder/lineup-2560.jpg` |
| 3 | Inbox | 19, 25, 17 | **Rohe Spieler-IDs im Text**: zehn Meldungen mit „player-2687-maru: 23.64 Fee, 7.22 Gehalt.“ (Zeile `span.ibx-mt > small`, `postfach-meldung`), Zahlen mit Punkt statt Komma, ohne Einheit C. Die Zeilen liegen unterhalb des ersten Bildschirms der Liste, daher kein Bild. | – |
| 4 | Spielplan › Disziplinen | 19, 25, 17 | Roter Kasten „Technik: Quelle „season_seed“, Season-spezifischer Schedule-Seed: new-game-1795114260527-nzr0z9:season-2:season-setup-v3-balanced-slot-buckets …“ unten in der Spalte „Überblick“ (Spielstand-ID im Klartext). | `bilder/diszis_spielplan-ansicht-disziplinen-1920.jpg` |
| 5 | Saisonstand (alle Reiter) | 19 (141 px), 17 (151 px); 25 nur Reiter Disziplin-Matrix (277) und „32 Alle“ (506) | **Seitenscroll**: das Tabellenfeld ist höher als das Fenster, die rechte Karte „Disziplinen · Punkte und Kaderstärke“ ist unten abgeschnitten. Reiter „32 Alle · Dein Rang“ bis 729 px, Disziplin-Matrix 612, Spieltage 293. | `bilder/seasonV2-1920.jpg` |
| 6 | Arena › Hockey-Shootout, Regel-Blatt | 19, 25 | **Taste R doppelt belegt**: Sie öffnet das Regel-Blatt (Motor), schaltet aber zugleich den App-Rahmen der Arena um (`FoundationShell.tsx`, `setArenaRahmen`): Schiene und Kopfzeile erscheinen und verdecken den linken Rand der Spalten. Das Blatt selbst liest sich gut. | `shootout-hud-06-12/app-regeln-1920.jpg`, `app-regeln-2560.jpg` |
| 7 | Sponsoren | 19, 25, 17 | Seite noch im alten Stil (kleine Schrift, Einheit „Mio“ statt C, Kopf und Kacheln nicht im Mockup-Stil) und **2 952 px Seitenscroll**. | `bilder/prize-1920.jpg` |
| 8 | Spieltag-Ergebnis | 19, 25, 17 | Kopf ohne Titel (leere Zeile), **3 142 px Seitenscroll** (Seite als lange Liste gebaut). | `bilder/matchdayResult-1920.jpg` |

### Mittel: Text gekappt (Ellipsis), echt

| Ansicht | Größe | Element | Bild |
|---|---|---|---|
| Ranks, Teamnamen („Mayhem Mavericks“, „Undercover Agents“, „Vicious & Delicious“) | 19, 25, 17 | `rk-team > b`, 81 von 87 px | `bilder/ranks-1920.jpg` |
| Historie › Saison-Archiv und Team-Historie, Teamnamen („Wrecking Legionnaires“), Köpfe `kopfpaar` | 19, 25, 17 (bei 17 alle 32 Zeilen) | `historie-zeile-*`, `.nm > span` | `bilder/historyV2-1920.jpg` |
| Scouting, Warteschlange: „POW ★★★ · SPE ★★★ · MEN ★★★ · SOC ★★★½“ und „Pot 3.5–4.5★ …“ | 19, 25, 17 | `scouting-queue-row > .z`, 106 von 329 px | `bilder/scoutingCenterV2-1920.jpg` |
| Kredite/Finanzen: „Grenze 20 % der Planeinnahmen“ | 19, 25, 17 | `kre-kennzahlen small`, 125 von 136 px | `bilder/credits-1920.jpg` |
| Leaders: „Gewichtheben“ (90 von 93), Namen im Reiter Punkte | 19, 17 | `ld-dg .kk b` | `bilder/leagueLeaders-1920.jpg` |
| Transfermarkt › Markt: Filterzeile „ACHSE MIND. POW SPE MEN SOC GESCHLECHT …“ | 19, 25 | `section#m-liste .fl`, 1028 von 1207 px: „Fit“ und die rechten Filter laufen aus der Zeile | `bilder/marketV2-1920.jpg` |
| Training › Plan: Knopf „Zur Taktik“ (40 von 61), Spielername „Blood Cook Brutta“ (104 von 141); 1710 zusätzlich „SPU NEBENWEG Determination“ | 19, 25, 17 | `training-plan-kaderzeile`, `foundation-screen-action-button` | `bilder/trainingCompact_Plan-1920.jpg` |
| Nach dem Spieltag: Disziplin-Reiter „D2 · GEGEN WICKED WIZARDS“, bei 1710 beide und „Time Trial“; dazu 9 px (1920) / 34 px (2560) Seitenscroll | 19, 25, 17 | `nds-dtab__tx em` | `bilder/nachDemSpieltag-1920.jpg` |
| Home, Kachelkopf „Duell · 2/1/0 · Kulisse Oase …“ und Bank „Brightpaw“ | **17** (bei 19/25 sauber) | `hm-dz .hm-kopf small` | – |
| Taktik › Gegner: Zeilen „OP · Opening Prep · nicht erkennbar“, „unbekannt“; Waage-Text bei 1710 | 19, 25, 17 | `gg-duell__nm small` | – (Reiter Gegner nicht eigens aufgenommen) |
| Team › Depth Chart: „Blood Cook Brutta“ | 17 (bei 19/25 sauber) | `depth-zelle .w` | – |
| Battle Arena (Testwerkzeug): Kaderkarten „Blood Cook Brutta“, „Brightpaw“ | 19, 25, 17 | `#kaderL .kkkopf b` | – |

### Niedrig: ungefärbtes Plus/Minus (nach der Schärfung nur noch Weiß/Grau)

In allen drei Größen. Die Zahl hat ein Vorzeichen, aber keine Farbe:
- Historie › Transfers: Spalte „Bilanz je Team“ (`button.bz > b`, z. B. „+38,9“, „−96,9“; die Balken daneben sind gefärbt, die Zahl nicht), ebenso Markt › Historie; `bilder/historyV2-1920.jpg`.
- Historie › Team-Historie: Kasse „−6,7“, „−4,8“ (`historie-team-*`); `bilder/allTimeTable-1920.jpg`.
- Taktik › Kaderliste: Spalte „Bringt“ (`bc-r`, „+6,0“, „−6,0“) und Belastung (`elm-kz__res small`, „−32“); `bilder/lineup-1920.jpg`.
- Saisonstand: Spalte „Abst.“ (`ssm-zeile .bc-r`, „−2“, „−4“); `bilder/seasonV2-1920.jpg`.
- Transfermarkt › Markt: „Fit“-Zelle („+13,0“ u. a., `fit-zelle`) und „Umschichten −13,0 C“; Markt › Verträge „+1/+2/+3“; `bilder/marketV2-1920.jpg`.
- Training: Heat-Zellen „+5,52“ (`training-heat-zelle > b.t`) und Hinweis „+0,29“.
- Kredite/Finanzen: „Wirkung −4,5 C“ (`kre-wirkung`), Historie › Rekorde „+142,5“.

### Konsole und HTTP

- Markt › Verkauf: `POST /api/transfermarkt/sell` mit **409** und `console.error` beim bloßen Öffnen des Reiters (Trockenlauf außerhalb des Verkaufsfensters, `phase_blocked`, laut `transfer-sell-view-labels.ts` ein regulärer Zustand). Die App zeigt die Info ruhig, der Browser meldet aber einen Fehler. Alle drei Größen, niedrig.
- Battle Arena, 2560: `GET /portraits/riley-le-rouge.jpg` **404** (Testwerkzeug).

### Seitenscroll bei Werkzeug- und Textseiten (vermutlich gewollt, zur Einordnung)

Generator 2 204 px, Changelog 14 327 px, Battle Arena (Testwerkzeug) 9 446 px, Rekorde & Legenden 352 px (1920) / 17 px (2560) / 311 px (1710). Bilder `bilder/generator-1920.jpg`, `bilder/recordsLegends-1920.jpg`. Rekorde & Legenden fehlen bei 2560 nur wenige Pixel.

### Fehlalarme (ausgesondert)

- Saison-Vorschau (Debug-Seite): „Spielstand-ID“ und „Spieltag-ID“ stehen nur im zugeklappten „Details & Diagnose“. Im Wächter behoben.
- `bc-hero` 1830 von 1860 px: Dekoration, kein Text (behoben).
- Werkzeug-Rauschen („Target closed“) gibt es im Prod-Build nicht mehr.

## 4. Nachhol-Bilder (aus der echten App, Prod-Build auf Kopie)

Liste drin / angepasst / fehlt, jedes Bild selbst angesehen.

| Bild | Ort | Drin | Fehlt / Beobachtung |
|---|---|---|---|
| Gewichtheben Hantel, Team-Score, mitten im Stoßen, 1920 | `heben-kg-ticker-06-12/app-heben-braucht-1920.jpg` | Zeile „ETPPC braucht im Stoßen 195 kg (213 Sinclair) für den Duellsieg“; Banner „Duell 1 von 5 · läuft · Sinclair · Team-Score“; Zweikampf „320 kg · 366 Sinclair“ je Heber; Stand 366 : 334 | Nichts fehlt. Beobachtung: die Bedarfszeile steht noch, während Stoßversuch 3/3 schon „ungültig“ läuft. |
| Hockey-Shootout Ansage, Lauf, Regel-Blatt, Ende, 1920 und 2560 | `shootout-hud-06-12/app-{ansage,lauf,regeln,ende}-{1920,2560}.jpg` | Ablauf-Leiste (acht Fenster, laufendes „…“, Zeit 0:49 / 3:11), Ansage-Tafel „Fenster 3 von 8 · Schütze 2 von 4 … Start in 1,4 s“, Regel-Blatt mit sechs Regeln, Ende „Wiederholung · heutiger Spielstand“ mit 6 : 6 und Ablauf `1 0 2 4 1 2 2 0` | Taste R schaltet zugleich den App-Rahmen (Fund 6). |
| Ausrüstung: Einsatzliste-Rechnung 2560 und 1920 nach dem CSS-Fix | `ausruestung-phase2-seiten-06-12/app-einsatz-rechnung-{2560x1440,1920x1080}-07-12.jpg` | Rechnung je Affix, blasser Affix mit Grund „nur in SOC-Disziplinen“ vollständig, Zeile „Ausrüstung in Gewichtheben +0,1“ | – |
| Arena-Aufschlüsselung mit Schritt „Ausrüstung“ | `ausruestung-phase2-seiten-06-12/app-arena-aufschluesselung-{1920x1080,2560x1440}.jpg` | Basis 52,7, Form −0,4, Moral −0,1, Formkarte −2,0, Captain, Verletzung, Mutator, **Ausrüstung +0,1**, Arena-Wert 50,3 (Summe stimmt, gleiche Zahl wie die Einsatzliste) | – |

Vorbereitung der Kopien (nur Kopien, nie der Store): Spieltag 2 mit Hockey auf Disziplin 2 und `seasonState.hockeyModus` Shootout, `wertungsModi.gewichtheben` Team, KI-Aufstellung für alle, gebucht über `scripts/format-varianten-sicht-vorbereiten.ts` (Node-Quick-Sim), danach Steuerung von `D-P` zurück auf manuell. Für die Ausrüstung neun Teile aus fremden Lagern ins Lager von `D-P` gelegt und über „Automatisch ausrüsten“ angelegt, danach der Spieltag gebucht. Neue oder angepasste Skripte: `scripts/heben-kg-ticker-aufnahmen.mjs`, `scripts/ausruestung-arena-aufschluesselung-aufnahme.mjs`, `scripts/hockey-shootout-hud-aufnahmen.mjs` (Vorraum der Arena statt der alten Einstiegsseite), `scripts/seiten-waechter.mjs`.

## 5. Nächste Aufträge (Vorschlag, nach Schwere)

1. Historie-Kopf: Breite begrenzen (Fund 1).
2. Einsatzliste: Namensspalte vor die Zahlenspalten (Fund 2), 1920 und 1710.
3. Inbox-Text: Spielername statt ID, Zahlen mit Komma und C (Fund 3); Spielplan-Technikkasten entfernen oder in die Admin-Ansicht (Fund 4).
4. Saisonstand: Höhe fassen, kein Seitenscroll (Fund 5).
5. Shootout: Taste R im Motor von der Shell-Taste trennen (Fund 6).
6. Sponsoren im neuen Stil bauen (Fund 7); Spieltag-Ergebnis als Seite ohne Scroll (Fund 8).
7. Plus/Minus-Farbbaustein (`bc-delta`) in Bilanz, Bringt, Abst., Fit-Zellen.
