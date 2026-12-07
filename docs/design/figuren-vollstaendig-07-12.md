# Figuren-Vollständigkeit: Prüfung und Nord-Reparatur (07.12.)

**Auftrag (Chris, 07.12., wörtlich):** „bitte als nächstes die animationen prüfen und gucken dass am ende alle chars die da
sind welche haben“. Geprüft wurden nur die vorhandenen Figuren. Neue Figuren für Spieler ohne Figur sind nicht bestellt; sie
warten auf den neuen Draft.

**Ergebnis in einem Satz:** Vollständig ist der Bestand. Jede Figur hat alle Grundposen und alle vier Kanon-Arten in Süd, Ost
und Nord, keine Datei fehlt. Kaputt sind die Nord-Streifen: Bei den Kaderfiguren drehten sich 175 von 488 zur Kamera. 173
davon sind neu bestellt. Kosten: **247 Generationen** (Deckel 300).

## 1. Bestandsaufnahme

Werkzeug: `scripts/pruefe-figuren-vollstaendig.mjs`, neu und dauerhaft im Repo.

- **Struktur:** ohne Schalter, unter einer Sekunde. Exit 1 bei Fehlern.
- **Bildprüfung:** mit `--pixel`, etwa 15 s. Dekodiert alle 4.533 Streifen.
- **Weitere Schalter:** `--kader <kader.json>` markiert die Kaderfiguren, `--json` schreibt einen Bericht, `--bogen` einen
  Kontaktbogen.
- **Wächter:** `tests/figuren-vollstaendig-waechter.test.ts` läuft über die Strukturstufe. Der Name enthält „waechter“, damit
  die PR-Testauswahl ihn immer mitnimmt.

Grundlage für die Kader: live-save-Abbild vom 07.12., 14:40, Spielstand `new-game-1795114260527-nzr0z9`.
`pruefe-spiegel-frische.ts` meldete es als frisch. 32 Kader, 336 Spieler, 122 davon haben eine Figur. Menschenkader ist nur D-P
(Chris) mit 11 Figuren.

### 1.1 Struktur: alles vollständig

| Prüfung | Ergebnis |
|---|---|
| Index-Einträge | 376 (375 Spielerfiguren plus `__schiri`), 377 Ordner |
| Grundposen `south`/`east`/`west`/`north` | alle vorhanden, alle quadratisch in Index-Größe |
| Kanon-Arten im Motor | `walk`, `angriff`, `treffer`, `tod` je Süd/Ost/Nord: alle 375 Spielerfiguren vollständig (4.509 Motor-Streifen von 4.533). Schiri: `walk` und `pfiff` |
| Bildzahl gegen Streifenbreite | alle teilbar |
| Leere oder transparente Bilder, Figur verschwindet | keine. Beim `tod` zählt nur die erste Hälfte, Zerfall ist dort erlaubt |
| Index ↔ Dateien | keine Einträge ohne Datei, keine verwaisten Dateien |
| `figuren-sprites-animationsarten.json` | jede Gruppe eingetragen. 9 Gruppen an 6 Figuren tragen im Index noch die Quelle „geschätzt“ (darkblade, kaijo-murane, kiti, seraphel-luxori, timantha, wurzelbert); Art von Auge geprüft, alle richtig |
| Fußabdruck, `battle-mode.figuren.js` | aktuell, jede referenzierte Datei vorhanden. Neu erzeugt ohne Änderung |
| Hinweise | `corsair-legacy/` ohne Index-Eintrag: bewusste Sicherung, als Ausnahme im Skript eingetragen. 4 Streifen mit nicht quadratischem PixelLab-Canvas (black-death, goddess-of-rng, madcat, the-unseen); der Motor rechnet mit Breite durch Bildzahl, kein Fehler |

`figurenStand()` (Motor-Sonde) prüft dasselbe wie die Strukturstufe, nur für die Figuren eines laufenden Spiels. Im Bestand gibt
es nichts, was sie melden könnte. Aufnahmen wurden deshalb nicht gemacht.

### 1.2 Bildprüfung: Heuristiken und Sichtung

Die Heuristiken liefern nur Kandidaten:

- **Nord zur Kamera:** Farbhistogramm des Kopfdrittels gegen die Süd- und Nord-Grundpose, dazu der Anteil der Farben, die nur
  vorn vorkommen.
- **Falsche Richtung:** Lage der Farben gegen die gespiegelte Ost-Grundpose.
- **Rand:** Inhalt an der linken, rechten oder oberen Bildkante.
- **Startbild:** Das erste Bild muss die Grundpose seiner Richtung sein.

Die Heuristiken sortieren gut, trennen aber nicht sauber. Von den Kader-Streifen mit Maß ≥ 0,7 waren 62 % wirklich gedreht, unter
0,3 noch 3 %. Gezählt wird deshalb nur, was von Auge gesichtet ist.

| Kategorie | Kandidaten (Heuristik) | Sichtung | Befund |
|---|---:|---|---|
| Nord dreht zur Kamera, Kader | 488 Streifen gesichtet | **alle 488 von Auge**, unsichere zweimal vergrößert | **175 gedreht** (Gesicht, Brust oder Vorderseite sichtbar, oder Tod mit Gesicht nach oben) |
| Nord dreht zur Kamera, ohne Kader | 337 Kandidaten an 1.014 Streifen | Stichprobe (Top 30 im Bogen) | **Schätzung 244 bis 405 gedreht**, hochgerechnet aus der Trefferquote je Maß-Band im Kader |
| Falsche Richtung (Ost blickt nach West, Süd zeigt Rücken) | 85 an 65 Figuren | Kader vollständig, Rest Stichprobe | **keiner bestätigt**. Treffer der Heuristik sind Stürze und Drehungen beim Tod. Zwei Brüche ohne Kader: elum-kaa `walk`/`angriff` Ost (Umhang und Stab erscheinen mitten im Streifen), kento `walk` Ost (wechselt in eine Schleichhaltung, Sprung am Schleifenende) |
| Inhalt am Rand | 120 an 91 Figuren | Kader vollständig | Effekte (Strahl, Bogen, Flügelspitze) berühren die Kante, der Körper ist ganz. Kein Reparaturfall, als Hinweis offen |
| Startbild fremd, Bild leer, Figur verschwindet | 0 | | |
| Sonst gesehen | | | kiti `tod` Nord ist kein Tod (dreht sich, hebt die Klingen). darkblade `angriff2` Nord und seraphel-luxori `angriff` Nord drehen zur Kamera. Alle drei ohne Kader, offen |

Die Sichtungsurteile je Streifen stehen in `figuren-vollstaendig-07-12/sichtung-nord-kader.txt` (J gedreht, N in Ordnung).
Alle Kandidaten nach der Reparatur stehen in `figuren-vollstaendig-07-12/kandidaten.json`.

## 2. Reparatur

**Freigabe:** Reparaturen an bestehenden Animationen brauchen keine Rückfrage (Chris, 21.11., `docs/regeln/pixellab.md`).
Reihenfolge: zuerst D-P, dann alle Kaderfiguren. Nicht-Kaderfiguren hat die Projektleitung angehalten; sie gehen an Chris.

### 2.1 Weg

`scripts/figuren-repariere-richtung.py`: Nord-Richtung der Gruppe löschen, dann mit gleicher Bildzahl an dieselbe Gruppe neu
bestellen (pixminimax). Erweitert am 07.12.:

- **Gruppenwahl:** die Gruppe, die der Motor zeigt. Vorher war es die erste Gruppe der Art, und die war bei `walk2`/`angriff2`
  falsch.
- **Lock und Protokoll:** `--lock` hält `flock /tmp/pixellab-bestell.lock` nur um DELETE und POST je Bild, damit die parallele
  Blut-QS dazwischenkommt. `/balance` wird vor jedem POST gelesen, das Protokoll nach jedem POST fortgeschrieben.
- **Fehler:** Ein abgelehnter POST wird protokolliert, nicht wiederholt, und der Lauf geht weiter.
- **v3-Gruppen:** `mode`/`keep_first_frame` für Gruppen, die PixelLab mit v3 gebaut hat. v3 nimmt weder Subjekt noch
  Startpose.
- **Zusammengeführt** mit `--ohne-warten`/`--nur-warten` der Blut-QS.

Jeder POST ging genau einmal raus. `usage.generations` steht je Job in `figuren-vollstaendig-07-12/bestellungen.json`, dort auch
Text, Subjekt, Pose und Guthaben vor dem POST.

Texte nach dem Leitfaden (`animationen-konzept-07-12.md`, 5.5a), erzeugt aus `figuren-vollstaendig-07-12/figuren-ruecken.json`
mit `baue-auftraege.py`:

- **Subjekt:** Rücken-Subjekt je Figur, nur was man von hinten sieht. Am Nord-Grundbild jeder Figur abgelesen.
- **Startpose:** Rücken-Startpose je Körperbau (Zweibeiner, Vierbeiner, beinlos).
- **Aktionstext:** Vorsatz „seen from behind, back to the camera the whole time, never turns around, face never visible:“,
  dazu die Eigenheit der Figur (Teekanne, Mopp, Kekse, Spielkarten, Seetang …).
- **Tod:** fällt „away from the camera, face down“, Blut in Kreaturfarbe oder ein kreativer Tod.

**Export:** `scripts/figuren-export-nur-reparatur.py` (neu). Er exportiert die Figur und setzt danach alles außer den bestellten
Streifen auf HEAD zurück. Der normale Export zog sonst laufende Blut-QS-Streifen mit und ordnete Index-Gruppen um. Bei lyselith
tauschte er sogar `walk`/`walk2`.

### 2.2 Lehren: rote Hieb-Effekte (für den Leitfaden)

1. **Verneinte Effekte holen sie herein.** Mit „No blood effects, no blood splatter, no red slash effect“ und einem Ziel („at an
   unseen target beyond …“) bekam der Nord-Angriff rote Treffersterne. Das zeigten drei Proben an Akali.
2. **Was hilft:** die Bewegung mit einem positiven Effekt in Figurenfarbe beschreiben („a wide silver crescent arc … pale grey
   blade trail“), ohne Ziel. Dazu „Clean motion in her own colors only“.
3. **Treffer:** Auch „flinches … as if shoved hard from behind … no red color, no blood“ ergab in etwa 13 von 60 Streifen einen
   roten Strich im zweiten Bild. Ohne jedes Effektwort waren alle Nachbestellungen sauber:
   > hunches forward and sways, knees buckling for a moment, …, then straightens back into the starting pose. Only the figure
   > moves, the air around it stays empty.

   Deckt sich mit der Lehre der Blut-QS.
4. **Ein Merkmal kann überzeichnet werden.** Lillys roter Haarstreifen wurde in Nord zu einem breiten roten Band, auch mit
   „one thin red strand“. Das ist kein Blut; als offen notiert.
5. **v3-Gruppen** (king-garawall) lehnen pixminimax ab (409) und nehmen kein Subjekt (422). Die Nord-Richtung war vorher schon
   gelöscht. v3 kostet 4 je Richtung statt 1.

### 2.3 Was repariert ist

173 Nord-Streifen an 75 Kaderfiguren. Davon 8 an D-P: Akali und Brightpaw, je `walk`/`angriff`/`treffer`/`tod`. Die übrigen D-P-
Figuren waren sauber; Calista, Camille, Brutta, Zyra, Conan, Zynara, Amarie und Emilia hatten schon das Rücken-Rezept.

Nicht bestellt, weil die Blut-QS sie schon ersetzt hatte:

- rootheart `angriff` Nord
- venom `angriff` Nord

Bei sieben Streifen hatten beide Runden neu bestellt. Beim Merge entschied die bessere Fassung:

| Fassung | Streifen | Grund |
|---|---|---|
| Blut-QS | abysskraken `treffer`, brightpaw `angriff` | eigener ohne Blut, aber mit rotem Strich bzw. halb durchsichtiger Figur |
| Blut-QS | akali `tod`, brightpaw `tod` | beide Fassungen zeigen den Rücken; die der Blut-QS hat keine Blutlache bzw. keine fliegende Keule |
| eigene | akali `angriff`, akali `treffer`, brightpaw `treffer` | Rücken in jedem Bild, kein Effekt |

Je Figur: Arten, Anzahl Bestellungen (inklusive Nacharbeit und abgelehnter POSTs) und Generationen.

| Figur | Kader | Nord neu | Bestellungen | Gen. |
|---|---|---|---:|---:|
| akali | D-P | angriff, tod, treffer, walk | 8 | 8 |
| brightpaw | D-P | angriff, tod, treffer, walk | 7 | 11 |
| cassandra | A-A | angriff, tod | 2 | 2 |
| teravolt | B-B | tod | 1 | 2 |
| snow-eagle | B-P | walk | 1 | 2 |
| alarm | C-C | angriff | 1 | 2 |
| grimflora | C-C | treffer | 2 | 2 |
| ralazar-the-balanced | C-S | angriff, tod, walk | 3 | 3 |
| breeze | D-L | angriff, tod, treffer | 3 | 3 |
| hargorin-todbringer | D-L | angriff2 | 1 | 1 |
| untaught-scribe | D-L | angriff, tod, treffer | 3 | 3 |
| lyselith | G-G | angriff, tod | 2 | 2 |
| skull-knight | G-G | angriff, tod, walk | 3 | 3 |
| sunny | G-G | angriff, tod | 2 | 4 |
| burster | H-R | angriff | 1 | 1 |
| gralakar | L-K | angriff, tod, treffer, walk | 4 | 4 |
| horst-schlurff | L-K | angriff, treffer | 2 | 2 |
| knisterl | L-K | angriff, tod, treffer | 4 | 6 |
| blorgh | L-R | angriff, tod | 2 | 4 |
| krosis | L-R | tod, treffer, walk | 3 | 3 |
| lady-mournvale | L-R | angriff, tod | 2 | 4 |
| lord-amaranth | L-R | angriff, tod, treffer, walk | 4 | 4 |
| nekira | L-R | angriff, tod | 2 | 2 |
| cadrael | M-M | angriff, tod | 2 | 4 |
| king-garawall | M-M | angriff, tod (v3) | 4 | 8 |
| orichalcos | M-S | angriff, tod, treffer, walk | 5 | 5 |
| hyperion | N-N | tod | 1 | 1 |
| lilly | N-N | angriff, tod, walk | 5 | 5 |
| whispra | N-N | angriff, tod, treffer, walk | 4 | 4 |
| falcon | N-W | angriff, tod, treffer, walk | 5 | 5 |
| greenkraut | N-W | angriff | 1 | 1 |
| grumpp | N-W | angriff, treffer | 3 | 3 |
| iska | N-W | angriff, tod | 2 | 4 |
| kyori | N-W | angriff, treffer | 3 | 4 |
| orakelpfropf | N-W | angriff, tod, walk | 3 | 6 |
| serena | P-C | angriff, tod | 2 | 2 |
| therella | P-C | angriff, tod, walk | 3 | 6 |
| d-artagnon | P-S | angriff | 1 | 1 |
| nefar-safety | P-S | angriff, tod, treffer, walk | 5 | 5 |
| enforcer | R-C | angriff, tod | 2 | 2 |
| genta | R-C | angriff, walk2 | 2 | 2 |
| haldor | R-C | angriff, tod, treffer | 3 | 3 |
| harold | R-C | angriff, tod | 2 | 2 |
| wingless | R-C | angriff, tod | 2 | 2 |
| cogfina-skyforge | R-L | angriff | 1 | 1 |
| nytharos | R-L | angriff, tod, treffer | 3 | 5 |
| raven | R-L | angriff, tod | 2 | 2 |
| tollim-ks | R-L | angriff, tod | 2 | 2 |
| umbrafond | R-L | tod, walk | 2 | 4 |
| skittermind | R-R | angriff, tod, treffer, walk | 5 | 8 |
| wu-tang | R-R | angriff, tod | 2 | 4 |
| bronzebrow | S-C | angriff, tod | 2 | 2 |
| gary-the-keeper | S-C | angriff, tod | 2 | 2 |
| stormfang | S-S | angriff, tod, treffer, walk | 5 | 5 |
| glockenfresser | T-C | angriff | 1 | 1 |
| lumen-serene | T-C | tod | 1 | 1 |
| marzipella | T-C | tod | 1 | 1 |
| myrkos | T-C | angriff, tod, treffer, walk | 5 | 5 |
| myrth | T-C | angriff, tod, treffer | 3 | 5 |
| brontar | T-G | tod | 1 | 2 |
| byrd | T-G | angriff, tod, treffer | 3 | 5 |
| leviathan | T-G | treffer, walk | 2 | 3 |
| jihanna | T-T | angriff | 1 | 1 |
| nezhet | T-T | angriff, tod, treffer, walk | 5 | 5 |
| bana | U-A | angriff, tod, treffer | 3 | 3 |
| cyra | U-A | tod | 1 | 1 |
| phantomblade | U-A | angriff, tod | 2 | 2 |
| grossmutter-igid | V-V | angriff, tod | 2 | 2 |
| wahiru | V-V | angriff | 1 | 1 |
| fyrn | V-W | angriff | 1 | 2 |
| pinkypie | V-W | tod | 1 | 1 |
| abysskraken | W-L | angriff, tod, treffer, walk | 4 | 7 |
| lord-gildnor | W-L | angriff | 1 | 1 |
| crumbsage | W-W | angriff, tod, treffer, walk | 4 | 7 |
| vaelynn | Z-H | angriff, tod, treffer | 3 | 3 |

### 2.4 Kosten

| Posten | Bestellungen | Generationen |
|---|---:|---:|
| Erste Reparatur der 173 Streifen | 173 | 226 |
| Nacharbeit: Proben Akali, roter Strich in `treffer`, Lilly | 20 | 21 |
| Abgelehnt (king-garawall, v3), nicht berechnet | 2 | 0 |
| **Summe** | **195** | **247** |

- **Kosten je Streifen:** 143 kosteten 1, 48 kosteten 2 (Canvas ab 96 bei 17 Bildern), 2 kosteten 4 (v3).
- **Guthaben:** vorher 3.716,05, nachher 3.464,05. In der Differenz stecken auch Bestellungen der Blut-QS.

### 2.5 Prüfung

- **Bilder:** jeder neue Streifen im Vorher/Nachher-Bogen gesehen, Nord in jedem zweiten Bild. Alle zeigen den Rücken.
- **Restmängel, belassen:**
  - lumen-serene `tod`: rote Blutlache statt Gold.
  - lady-mournvale und orichalcos `tod`: rot statt schwarz-rot.
  - brightpaw `angriff`: wird kurz durchscheinend. Ersetzt durch die Fassung der Blut-QS.
  - lilly `walk`/`angriff`: breites rotes Haarband.
- **Gegen main:** Index, Arten-Datei, Fußabdruck und `battle-mode.figuren.js` unverändert. Geändert sind nur 173 Nord-PNGs; der
  Exporthelfer setzt alles andere zurück.
- **Fingerabdruck:** `pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` meldet „Fingerabdruck gleich Soll (GESAMT
  f9631712c6ab)“.
- **Tests:** `arena-pixel-figuren`, `saisonende-feier-seite`, `verhandlung-bild-sprite`, `figuren-vollstaendig-waechter`:
  39 von 39 grün, nach dem Merge von main erneut.

## 3. Offen

| Was | Umfang | Kosten (geschätzt) | Zuständig |
|---|---|---:|---|
| Nord dreht zur Kamera, Figuren ohne Kader | 253 Figuren, 1.014 Nord-Streifen; hochgerechnet 244 bis 405 gedreht (Top 30 im Bogen) | 300 bis 500 | Freigabe Chris |
| Kader-Streifen, die von Auge „N“ waren | etwa 20 Grenzfälle (kurzes Halbprofil beim Schwung, Sturz zur Seite); nach Leitfaden 5.5a kein Fehler | 0 | |
| Blutfarbe im `tod` (lumen-serene, lady-mournvale, orichalcos, nezhet) | 4 Streifen | 4 bis 6 | Blut-QS |
| kiti `tod` Nord ist kein Tod; elum-kaa und kento Ost mit Bruch | 3 Figuren ohne Kader | 3 bis 6 | mit dem Rest oben |
| Effekte am Rand | 120 Streifen | 0 | Hinweis, keine Reparatur |
| PixelLab-Stand ≠ Repo | Bei sieben Merge-Streifen liegt bei PixelLab die zuletzt bestellte Fassung, im Repo die gewählte. Ein späterer Voll-Export kann diese Streifen zurückdrehen | 0 | beim nächsten Export `figuren-export-nur-reparatur.py` nehmen oder die sieben Streifen prüfen |

## 4. Dateien

- **Prüfskript:** `scripts/pruefe-figuren-vollstaendig.mjs`; Wächter `tests/figuren-vollstaendig-waechter.test.ts`.
- **Reparatur:** `scripts/figuren-repariere-richtung.py` (erweitert); Export ohne Fremdänderungen
  `scripts/figuren-export-nur-reparatur.py`.
- **Kontaktbögen** (in `docs/design/figuren-vollstaendig-07-12/`):
  - `kontaktbogen-nord-vorher-nachher-1.png` bis `-5.png`: alle 173 Streifen, alt gegen neu.
  - `kontaktbogen-kandidaten-nord-ohne-kader-top30.png`: Vorlage für Chris.
  - `kontaktbogen-kandidaten-richtung-kader.png`
  - `kontaktbogen-kandidaten-rand-kader-1.png`, `-2.png`
- **Alte Streifen:** `docs/design/figuren-vollstaendig-07-12/alt/<slug>/<art>-north.png`.
- **Bestellungen:** `auftraege-*.json` (Texte), `bestellungen.json` (Protokoll mit `usage.generations`), `figuren-ruecken.json`
  und `baue-auftraege.py` (Textbausteine).
- **Sichtung:** `sichtung-nord-kader.txt`; Kandidaten der Heuristik `kandidaten.json`.
