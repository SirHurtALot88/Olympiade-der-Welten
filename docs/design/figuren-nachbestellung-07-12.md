# Figuren-Nachbestellung: D-P-Kader, neue Tode, Blutfarben, Reparaturen (07.12.)

**Freigabe (Chris, 07.12., wörtlich):** „animationen kannst du parallel schon mal los senden“ und „generische animationen bitte
neu machen ja + blutfarben“. Dazu die Dauerfreigabe für den eigenen Kader (21.11.) und für Reparaturen (21.11.). Regeln:
`docs/regeln/pixellab.md`, Leitfaden `docs/design/animationen-konzept-07-12.md`, Vorarbeit `blut-qs-07-12.md`,
`figuren-vollstaendig-07-12.md`.

**Kurz:** **509 Generationen** von 800 (Deckel), Guthaben **3451,05 vor dem ersten POST, 2942,05 nach dem letzten**
(Differenz = Summe der `usage.generations` je Job; es hat in der Zeit kein anderer bestellt). Alles bestellte ist eingebaut.

| Kategorie | Umfang | Generationen |
|---|---|---:|
| 1 Eigener Kader (D-P), 12 fehlende Figuren | 12 Grundfiguren, 12 × 12 Animationsstreifen | 120 + 168 = **288** |
| 2 Generische Tode neu | 40 Figuren, 120 Streifen (Süd, Ost, Nord) | **142** |
| 3 Blutfarben im Tod | 4 Nord-Streifen (lumen-serene, lady-mournvale, orichalcos, nezhet), Lady Mournvale im zweiten Versuch (5 Bestellungen) | **7** |
| 4 Kleinere Reparaturen | 10 Streifen (Lilly ×2, Corsair, Lucien, Elum-Kaa ×2, Kento, Kiti, Darkblade, Seraphel), 3 davon als neue Gruppe | **13** |
| 5 Nord-Streifen der KI-Kader (nach dem Draft) | 49 Streifen an 28 Figuren | **59** |
| **Summe** | | **509** |

(3 + 4 zusammen 20; 5 davon für die drei Gruppen, die neu angelegt werden mussten, siehe 4.)

## 1. Eigener Kader (D-P): 14 von 14 Figuren vorhanden

Live-Abbild `live-save` vom 07.12., 17:40 (`pruefe-spiegel-frische.ts`: frisch), Save `new-game-1796654869247-gnyyyw`, D-P
hat 14 Spieler. **Zwei hatten schon eine Figur** (Camille, Lilithara), **zwölf fehlten**: Seraphene, Rahel, Ithuriel, Runo,
Alyssa, Amber, Devlish, Bubblegrim, Flimmera, Lithara, Tyriana, Vision.

**Weg** (wie `figuren-dp-rest-07-12.md`, Kanon-Weg): `POST /create-character-pro`, 80×80 Chibi, `create_from_concept` mit
`public/portraits/<slug>.jpg`, `template_id: custom`, `view: low top-down`, 8 Richtungen; Prompt nach dem Leitfaden 5.2
(Ausstrahlung vorn, Kleidung als Einzelteile mit Material, freie Haut ausdrücklich, Requisit „one single“, Markenzeichen
sichtbar, „Compact pose with a small margin inside the frame“). Hohe Haut-/Ausschnitt-Anteile (Alyssa, Amber, Seraphene,
Tyriana, Vision) sind übernommen, nicht entschärft (Regel vom 07.12.). Texte: `figuren-nachbestellung-07-12/subjekte.json`
und `animationen.json` (erzeugt von `baue-texte.py`).

**Zwei Stufen:** erst nur die Standfigur, Vergleich mit dem Originalbild (Silhouette, Farbe, Markenzeichen, Requisit gezählt,
Rücken in Nord), dann die Animationen. **Alle zwölf Standfiguren trafen das Porträt im ersten Anlauf**, keine Zweitbestellung.
Eigenheiten in Figur und Bewegung:

- Seraphene: blutrote Hände, rote Magiebänder; Tod: zerfällt zu grauer Asche, Schleier bleibt liegen.
- Rahel: Federhaube und blauer Lichtring; Tod: mausert in einen Federhaufen.
- Ithuriel: schwarze Flügel (halb gefaltet); Tod: wirft die Federn ab.
- Runo: Blitz in der Hand, glühendes Schwert; Tod: Blitz erlischt, Rüstung reißt.
- Alyssa: Schwert, Fledermausflügel; Tod: löst sich in Rauch und Glut auf, das Schwert bleibt stehen.
- Amber: Entermesser, Schmetterlingstattoo; Tod: lacht, kippt, rote Lache (Mensch, Blut erlaubt).
- Devlish: Totenkopfstab mit Flamme; Tod: verbrennt zu Asche.
- Bubblegrim: zwei Ketten mit Fläschchen; Angriff: violette Blasenwolke; Tod: zerfällt in Blasen, Latexanzug bleibt.
- Flimmera (Mottenwesen, sechs Beine, goldene Teekanne): Angriff: Schuppenstaub; Tod: flackert wie eine Kerze (Name!).
- Lithara: roter Apfel; Angriff: Apfel hochwerfen, Funkenring; Tod: Giftapfel-Tod.
- Tyriana: Stab mit Kristallklinge, Frostwirbel; Tod: gefriert und zerspringt in Eisscherben.
- Vision: glühende Fingerspitzen; Tod: verbrennt zu Glut, der leere Umhang bleibt.

**Animationen:** Kanon (walk 16, angriff 16, treffer 8, tod 16 Bilder, pixminimax), je Art Süd+Ost mit Vorderseiten-Subjekt,
Nord als zweiter POST an dieselbe Gruppe mit Rücken-Subjekt, Rücken-Startpose und Vorsatz (Leitfaden 5.5a). Angriff und
Treffer ohne das Wort Blut (Blut-QS-Lehre: auch verneint nicht), Treffer mit „Only the figure moves, the air around it stays
empty“. **Kosten:** Grundfigur 10 je Figur; Animationen 12 (Canvas 80–88), Runo 15, Amber 18, Tyriana 18, Flimmera 21 (Canvas
96–104). QS: Animationsbogen Bild für Bild (`figuren-nachbestellung-07-12/<slug>/animationen-bogen.png`), **in keinem der
36 Nord-Streifen dreht sich eine Figur zur Kamera**, kein Blut in Angriff und Treffer, keine Nachbestellung nötig.
Vergleichsblätter: `<slug>/` (Grundposen, Bestelllog `bestellung.json`, `animationen-bestellung.json`).

## 2. Generische Tode neu (40 Figuren, 120 Streifen)

Liste aus `blut-qs-07-12.md` d): 36 „nur Umkippen“ plus Don Micelio Valens, Chain, Kloeschen, Vexel ohne Todesbewegung.
Pro Figur ein kreativer Tod nach Muster Ursache, Objekt, Verwandlung, Endbild, Stoff passend zu
`lib/battle/kreatur-stoff.ts`/`data/figuren-stoff-overrides.json`; Nord immer als Rückenfassung („falls forward away from the
camera“). Texte: `figuren-nachbestellung-07-12/baue-tode.py` (alle 40 mit Subjekt, Rücken-Subjekt, Pose). Beispiele:

| Figur | Tod |
|---|---|
| Ashanti | Pfeil trifft, Bogen fällt, grüne Waldblätter decken sie zu (Blut: Elfe, rot) |
| Buttercup | Laterne am Brustpanzer erlischt, der gepanzerte Stier bricht ein, Panzerplatten klirren |
| Catherine | goldenes Licht der Rüstung erlischt, kniet wie im Gebet, sinkt auf den Schild |
| Dyrth | zerfällt zu schwarzem Staub und Schattenwolken, ein Haufen Federn mit den Pfeilen bleibt |
| Elea Cinnamora | Zimtstaubwolke, sie sinkt hinein |
| Elum-Kaa | Vögel fliegen auf, Moos, Sprossen und weiße Blüten wachsen aus der Robe |
| Faith | göttlich: zerfällt in goldene Lichtpunkte, leere weiße Robe und Stab bleiben |
| Frayja Accounting | mausert zu einem Federhaufen, Papiere flattern |
| Greybeard | blaue Tattoos leuchten und erlöschen, ein Geisterhauch steigt auf |
| Grimflora | welkt braun und orange, zerfällt in trockene Blätter, Pflanzensaft |
| Grossmutter Igid | Haare fallen aus, zerfällt zu Lumpen, Grabstaub und Knochen |
| Grok-Na | Risse im Steinfell, bricht in Felsbrocken und Geröll |
| Kento | löst sich in schwarzen Rauch auf, die Maske zwischen den gekreuzten Klingen |
| Lord Gildnor | Dämon: schwarzrote Flüssigkeit, die Rüstung fällt in sich zusammen, leerer Harnisch mit rotem Umhang |
| Marin Solis | Wesen aus dem Wasser: zerfließt zu einer Pfütze mit Blasen |
| Mindtamer | Hirn in der Kuppel flackert, Funken erlöschen, Glas springt |
| Myrth | Geist: verblasst in Rauch und Spielkarten, Schleife und Plüschhase bleiben |
| Nyrell Winterfang | Frostböe, Reif legt sich über Rüstung und Haar |
| Ronin | rammt das Katana, kniet, Kirschblüten fallen, kippt mit dem Schwert |
| Rubio Stone | rote Edelsteine erlöschen nacheinander, Steinrüstung zerbröselt |
| Sunny | Flügel hängen, Federwolke fällt über sie |
| Swiftfoot | letzter Sprint, rutscht in einer Staubwolke aus |
| Xerathis | Alien: Leuchtlinien erlöschen, hellgrüne Pfütze |
| Yurei | Gottesanbeterin: Fangarme hoch, Beine falten sich ein, blasser Geisterhauch |
| Don Micelio Valens | Zigarre fällt qualmend, greift sich an die Brust, kippt (vorher: stand still) |
| Chain | Funken, Ketten rasseln herunter, leerer grüner Umhang sackt zusammen |
| Kloeschen | Larve rollt sich ein, wird grau, entleert sich wie ein Ballon in hellgrüne Flüssigkeit |
| Vexel | Roboterwurm: Auge erlischt, Funken, die Segmente rollen auseinander |
| Mushu | letzter Flugversuch, cremeweiße Federn fallen wie Schnee |

Weitere (Deadface, Die Liebenden, Jara, Kora, Mictone, Ser Camelot, Shadowforge, Soulsinger, Swordmaster Yamira, Timantha,
Yukine) auf den Kontaktbögen. Ablauf: `scripts/figuren-repariere-richtung.py` mit `--lock` und `--ohne-warten`, danach
`--nur-warten`, Streifen geholt und eingebaut mit `figuren-nachbestellung-07-12/einbauen.py` (holen, ansehen, übernehmen;
alte Streifen unter `figuren-nachbestellung-07-12/alt/<slug>/`). **Alle 120 Streifen im ersten Anlauf übernommen**, jeder
auf dem Kontaktbogen gesehen (Nord: in keinem Bild Gesicht; 142 Generationen für 120 Streifen, 22 davon doppelt wegen Canvas
ab 96).

## 3. Blutfarben im Tod

Nur die Nord-Streifen hatten noch rotes Blut, Süd und Ost waren schon in Ordnung (Sichtung der Tod-Streifen vorher).
Neu: **Lumen Serene** goldenes Licht und goldene Staubpunkte (Göttliche); **Lady Mournvale** erster Versuch kam wieder rot
(„ichor“ zieht pixminimax zu Rot), zweiter Versuch mit Staubwolke und schwarzem Rauch ohne Flüssigkeit, bestanden;
**Orichalcos** grüne Arkanfunken und violetter Rauch, der leere Umhang bleibt; **Nezhet** (Untoter Druide) Wurzelhaufen mit
leuchtend grünen Pilzen und Sporen. Eintrag in `data/generated/figuren-eingebackenes-blut.json` (Status `repariert`);
**zusätzlich** sind dort 51 Streifen als `erlaubt` eingetragen (neue Tode mit roter Lache bei Menschen, grüne Flüssigkeit bei
Aliens, rote Zauber- und Flammeneffekte der neuen D-P-Figuren), damit das Effektsystem nicht doppelt blutet.

## 4. Kleinere Reparaturen

- **Lilly** walk/angriff Nord: kein rotes Band mehr (Subjekt „long plain dark brown hair“, kein Wort zu Rot; die Grundpose
  hat hinten keinen roten Strang).
- **Corsair** und **Lucien Valecroft** angriff Ost: keine fremde Figur mehr (positive Beschreibung, „no other character“).
- **Elum-Kaa** walk/angriff Ost, **Kento** walk Ost: Bruch im Streifen weg (Umhang/Stab erschien mittendrin, Schleichhaltung);
  Elum-Kaa hat jetzt in allen Richtungen leere Hände wie die Grundfigur.
- **Kiti** tod Nord (kein Tod), **Darkblade** angriff2 Nord und **Seraphel Luxori** angriff Nord (drehten zur Kamera): neu.
- **Lehre:** Diese drei sind **Einzelrichtungs-Gruppen** (nur Nord). Löscht man die einzige Richtung, verschwindet die Gruppe
  bei PixelLab, der neue POST an die alte Gruppen-ID kam mit 404 zurück (nichts angenommen, nichts berechnet). Dann dieselben
  Aufträge als **neue Gruppe** (`neue-gruppe.py`, ein POST je Eintrag); die neuen Gruppen-IDs stehen jetzt in
  `figuren-sprites.json` und der Arten-Datei. Künftig vor dem Löschen prüfen, ob die Gruppe mehr als eine Richtung hat.
- **Seraphel** hält die Flügel in Nord jetzt eng gefaltet wie in der Grundpose (vorher große Flügel nur im Angriffsstreifen).

## 5. Nord-Streifen der KI-Kader

Grundlage: alle 32 Kader im Live-Abbild nach dem Draft (439 Spieler). `pruefe-figuren-vollstaendig.mjs --pixel --kader`
liefert 231 Nord-Kandidaten an 136 Figuren; abzüglich der schon bestellten 171, davon 93 mit Maß ≥ 0,6 und 60 darunter.
**Sichtung** in Kontaktbögen (je drei Bilder, 1,5-fach): bestellt wurden nur Streifen, auf denen Gesicht, Brust oder Vorderseite
klar zu sehen sind (Effekte, liegende Tode und Rückenansichten mit Kantenberührung wurden aussortiert).

- Erste Welle 36 Streifen (Maß ≥ 0,6): Yuko, Dr. Ironmind, Lys Puppenkopf, Sanctrix, Yinen, Shadowsage, Bombblitzer, Clara,
  Hegrun, Puschelix, Don Micelio Valens, Steel Sinister, Xil-Vera, Hisihida, Rex, Umbra, Nefruet Pixelwick, Greybeard,
  Timantha, Frayja Accounting, Deadface, dazu die Tode von Rex, Sanctrix, Hegrun, Yuko. 35 übernommen, Byrnja angriff Nord
  abgelehnt (v3-Gruppe, HTTP 409, nichts berechnet).
- Zweite Welle 15 Streifen (Maß 0,50 bis 0,60): Alarm, Umbra, Bladewalker, Inefinna, Malagor, Xelara ×3, Bombblitzer,
  Puschelix, Yinen, Xylaris, Tremble, Sir Ruckus, Etherealmind. 14 übernommen, Etherealmind abgelehnt (v3, 409).
- **Alle 49 neuen Streifen zeigen in jedem Bild den Rücken** (Kontaktbögen `-1`, `-2`). Kurzes Halbprofil bei Umbra treffer Nord
  (Schnabelmaske im Profil) belassen.

## 6. Prüfung

- `node scripts/pruefe-figuren-vollstaendig.mjs`: grün (388 Index-Einträge, 4.653 Motor-Streifen); `--pixel` für die neuen
  Figuren ohne Fehler.
- `npx vitest run tests/figuren-vollstaendig-waechter.test.ts tests/arena-pixel-figuren.test.ts tests/blut-effekte.test.ts
  --pool=forks --maxWorkers=2`: 45 von 45 grün.
- Fingerabdruck `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: Ergebnis siehe
  „Fingerabdruck gleich Soll (GESAMT f9631712c6ab)“ (nur Bilder und Daten geändert, keine Wertung).
- Index `data/generated/figuren-sprites.json` (12 neue Figuren, drei neue Gruppen-IDs), `figuren-sprites-animationsarten.json`,
  `figuren-fussabdruck.json`, `public/mockups/battle-mode.figuren.js` neu gebaut; Herkunft jeder neuen Figur und jedes neu
  bestellten Streifens in `public/sprites/figuren/<slug>/quellen.json` (Schlüssel `nachbestellung_07_12`).

## 7. Offen

| Was | Umfang | Kosten (geschätzt) |
|---|---|---:|
| Nord-Streifen **ohne** Kader (nicht gesichtet, nur Maß) | geschätzt 230 Streifen mit Maß ≥ 0,6 an Figuren, die in keinem Kader stehen; Vorlage `figuren-vollstaendig-07-12/kontaktbogen-kandidaten-nord-ohne-kader-top30.png` | etwa 250 |
| v3-Gruppen: Byrnja angriff Nord, Etherealmind angriff Nord | 2 Streifen, PixelLab verlangt `mode=v3` (4 Gen. je Richtung, ohne Subjekt) | 8 |
| PixelLab-Stand ≠ Repo | Bei Byrnja und Etherealmind ist die Nord-Richtung bei PixelLab gelöscht (der Streifen im Repo ist unverändert und richtig geladen). Ein späterer Voll-Export holt sie nicht zurück | 0 |
| Unter Maß 0,5 bei Kaderfiguren | rund 30 Streifen, größtenteils Effekte, nicht gesichtet im Detail | 0 bis 30 |
| Camille angriff Nord (Halbprofil, D-P) | 1 | 1 |

Der Deckel wurde nicht ausgeschöpft: 291 Generationen blieben unter den 800.

## 8. Dateien

- Skripte (alle unter `figuren-nachbestellung-07-12/`): `baue-texte.py` (Kategorie 1), `bestelle-basis.py`,
  `bestelle-animationen.py` (mit Lock nur um den POST, 429-Warten ohne Annahme), `baue-tode.py`, `baue-klein.py`,
  `baue-nord.py`, `baue-nord2.py`, `neue-gruppe.py`, `einbauen.py`, `baue-bogen.py`, `baue-animationsbogen.py`,
  `baue-qs-blatt.py`, `quellen-schreiben.py`, `quellen-ergaenzen.py`, `arten-eintragen.py`.
- Bestellprotokolle mit Job-IDs und `usage.generations`: `<slug>/bestellung.json`, `<slug>/animationen-bestellung.json`,
  `tode-protokoll.json`, `klein-protokoll.json`, `klein-protokoll-neue-gruppe.json`, `zweit-protokoll.json`,
  `nord-protokoll.json`, `nord2-protokoll.json`; Aufträge `*-auftraege.json`; Guthaben vorher `balance-start.txt`.
- **Kontaktbögen** (`docs/design/figuren-nachbestellung-07-12/`):
  - Kategorie 1: `<slug>/animationen-bogen.png` und die Grundposen je Slug; Vergleichsblätter mit Porträt im Abschnitt 1.
  - Kategorie 2 (links alte Streifen, rechts neu): `kontaktbogen-tode-1.png` bis `-8.png`.
  - Kategorien 3 und 4: `kontaktbogen-blutfarben-klein.png`.
  - Kategorie 5: `kontaktbogen-nord-ohne-kader-1.png`, `-2.png`.
- Alte Streifen zum Zurückspielen: `figuren-nachbestellung-07-12/alt/<slug>/`.

## 9. Nachtrag: Lauf-Streifen (Folgeauftrag 07.12.)

**Anlass:** Der Bahn-Agent fand in `walk`-Streifen Angriff, Zauber oder eine zweite Figur; Chris sah es bei Lumen Serene in der
Staffel („greift an statt zu laufen“). Reparatur bestehender Animationen, keine Rückfrage nötig (Regel vom 21.11.).

**Umfang:** 25 Streifen an 11 Figuren: Lumen Serene (S/O/N), Kelektros (S/O/N, Ost zeigte keinen Gehzyklus), Katniss (S/O/N,
zweite Figur und Zauberkugeln), Waechterbot (S/O/N), Bearington (walk Süd/Nord), Reefstrike (S/O/N), Lyselith (walk2 Ost),
Treantos (S/O/N), Italo-Delta (walk Nord, zweite Figur), Sister Ilora (Süd/Ost, Feuerringe) und **Rahel walk Ost** (D-P,
leuchtender Lichtring in der ausgestreckten Hand wie ein Zauber, deshalb mitrepariert).

**Texte** (`baue-lauf.py`): reine Gehzyklen, nur positiv formuliert: „walks forward with a calm steady walking cycle, … the
weapon / wings / frying pan held still …, then returns to the starting pose. Only the figure moves, the air around it stays
empty.“ Nord als Rückenfassung mit Rücken-Subjekt und -Pose. Keine Verneinung, kein Wort zu Angriff, Zauber oder Effekt.

**Kosten:** **34 Generationen** (25 Bestellungen, 9 davon 2 wegen Canvas ab 96), Guthaben **2942,05 vor, 2908,05 nach** der
Reparatur (`balance-lauf-vor.txt`, `lauf-protokoll.json` mit Job-IDs und `usage.generations`). Rahmen war 150. Gesamt dieser
Nachbestellung damit **543 von 800**.

**Prüfung:** Kontaktbogen `docs/design/figuren-nachbestellung-07-12/kontaktbogen-lauf.png` (links zwei Bilder des alten
Streifens, rechts neu, jedes zweite Bild). **Alle 25 neuen Streifen sind saubere Gehzyklen**, in Nord überall der Rücken, keine
zweite Figur. Bei Waechterbot walk Süd flackert in zwei Bildern ein kleiner cyanfarbener Stern an der Brust (Lichtpuls des
Kerns, kein Angriff) – belassen. **Alle 25 übernommen**, Gruppen und Bildzahlen unverändert, deshalb ändern sich Index,
Arten-Datei, Fußabdruck und `battle-mode.figuren.js` nicht (neu gebaut, kein Diff). `quellen.json` ergänzt
(`nachbestellung_07_12.walk-<richtung>`). Tests (Wächter, arena-pixel-figuren, blut-effekte) 45 von 45 grün.
Alte Streifen unter `figuren-nachbestellung-07-12/alt/<slug>/`.
