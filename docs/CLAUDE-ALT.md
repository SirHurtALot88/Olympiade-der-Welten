# Archiv: überholte Stände und Herleitungen der CLAUDE.md

**Zum Nachschlagen, wird nie automatisch geladen.** Hier liegt, was in der Wurzel-`CLAUDE.md` (und in `docs/regeln/*.md`) nicht mehr gilt oder nur
Verlauf ist: der komplette Verlauf des Wertungs-Fingerabdrucks, die Herleitung der Stichprobe von vier und der Eignungslücke in den Chassis, die
Fundgeschichte der Server-Platzblocker. Geltende Regeln stehen nie nur hier; einziger Maßstab für den aktuellen Fingerabdruck ist
`data/generated/wertung-fingerabdruck-soll.json`.

## Stichprobe von vier und Eignungslücke in den Chassis (02.09.)

**Achtung, alle älteren Zahlen in diesem Repo sind auf einer Stichprobe von VIER entstanden.**
`zieheFormkarten` nahm `z % n` von einem linearen Kongruenzgenerator, also die untersten Bits;
deren Periode ist bei vier Formwerten genau vier. Nachgerechnet ergaben 24 verschiedene Saaten
**vier** verschiedene Kartensätze, 1000 Saaten ebenfalls vier. Seit dem Umstieg auf die oberen
Bits (02.09.) sind es 24 aus 24. Die alte Basketball-Schranke `0,836 / 0,804 / 87,3 / 101,8 /
82,3` gilt deshalb nicht mehr; die neue steht in der Tabelle oben.

**Dieselbe Eignungslücke saß in ALLEN VIER Chassis** und ist überall behoben: `p.d` hält nur
`tdm` und `spurt` vorberechnet, alle vier Baufunktionen lasen `p.d[disziplin] || 0`, und für die
übrigen achtzehn Disziplinen bestand `eig` damit nur aus Slot-, Trait- und Formzuschlag. In der
Arena wog es am schwersten, weil `eigWert` dort über `aufEignung()` direkt in die Kampfwerte
geht. Fundstellen: `bauFeldspiel` (25.08.), `bauBuehne`, `bauSpurt`, `baueEinheit` (alle 02.09.).

## Deploy: Blocker Root-Platte und Containerd-Umzug (01.09. bis 16.11.)

Zweiter, ganz anderer Blockierer: volle Root-Platte, weil der Docker-Build mitten im Bauen
abbricht (`no space left on device`). Am 01.09. steckten so 6,8 GB reiner Git-Historie in `.git`,
bei nur ~200 MB Arbeitsbaum — verursacht durch `push-live-save.sh`/`push-bug-reports.sh`, die bei
jedem Cron-Lauf bewusst einen elternlosen Commit bauen und per Force-Push schicken (haelt den
Branch auf GitHub klein), der aber lokal sofort zum "dangling object" wird und nie von selbst
verschwindet. `deploy/hetzner/git-repo-aufraeumen.sh` raeumt das per `git gc --prune=now` weg und
laeuft seitdem woechentlich (sonntags 04:10) als dritter Cron neben den beiden Push-Crons, s.
`install-live-save-cron.sh`.

**Dritter Blockierer, gefunden am 14.11.: `/var/lib/containerd`, nicht `/etc/docker/daemon.json`.**
Docker laeuft hier ueber den **separaten System-Containerd-Dienst** (`/run/containerd/containerd.sock`,
eigener systemd-Dienst `containerd.service`) — der hat eine **eigene** Datenwurzel, unabhaengig von
Dockers `data-root`. Alle Schreibvorgaenge beim Layer-Entpacken laufen tatsaechlich unter
`/var/lib/containerd/io.containerd.snapshotter.v1.overlayfs/...` — das stand schon in der allerersten
"no space left"-Fehlermeldung, wurde aber zunaechst uebersehen, weil `docker info` eine andere
("Docker Root Dir") zeigt und man die fuer die ganze Wahrheit haelt. Am 14.11. waren es 23 GB, davon
**13 GB per `docker system prune -af` reclaimbar** (Reste gescheiterter Build-Versuche; Docker spricht
dafuer mit Containerd, auch wenn dessen Root separat liegt). Pruefen mit:
```sh
du -sh /var/lib/containerd
docker system df
docker system prune -af
```
Es gibt daneben `deploy/hetzner/docker-datenwurzel-auf-volume-umziehen.sh` (14.11., PR #1435), das
NUR Dockers eigene Datenwurzel (`/etc/docker/daemon.json`, Images/Volumes/Build-Cache) auf das bislang
ungenutzte Hetzner-Volume (`/mnt/HC_Volume_106761772`, 20 GB; `/mnt/volume-hel1-1` ist trotz Namens
**kein** eigenes Mount, sondern ein gewoehnlicher Ordner auf `sda1`) umzieht — das allein reicht nicht,
weil Containerds Root davon unberuehrt bleibt.

**Der naechste Schritt ist gebaut:** `deploy/hetzner/containerd-datenwurzel-auf-volume-umziehen.sh`
(16.11.) zieht Containerds eigene `root`-Datenwurzel (die den eigentlichen Platz frisst, s. oben)
auf dasselbe Volume um, in einen eigenen `containerd`-Unterordner neben Dockers. Gleiches Muster wie
beim Docker-Umzug: ohne Argument nur Bericht, `--apply` zieht wirklich um (haelt dafuer kurz
Containerd UND Docker an, nicht nur den Compose-Stack), `--zurueck` dreht zurueck, `--loesche-altes`
gibt den alten Platz erst frei, wenn der Umzug bestaetigt lief. `state` (Laufzeit-Sockets/PIDs, klein,
ohnehin unter `/run`) bleibt bewusst unangetastet — nur `root` war je gemessen das Platzproblem.
**Gelaufen am 16.11.:** Chris hat `--apply` und danach `--loesche-altes` selbst ausgefuehrt — die alte
`/var/lib/containerd` (24 GB) ist weg, danach `sda1` 38 GB gross, 12 GB belegt, **25 GB frei**,
Healthcheck 200. Dockers und Containerds Datenwurzel liegen damit beide auf dem Volume; `docker system
df` und `du -sh /var/lib/containerd` zeigen den Platz seither nicht mehr als Problem. Wer trotzdem
wieder "no space left" sieht, prueft zuerst das Volume (`df -h /mnt/HC_Volume_106761772`), nicht `sda1`.

**Dritter Umzug, kleinerer Kaliber (16.11.), Chris: "lass uns das groesste auf jeden fall umziehen
weil das externe volume kann ich beliebig vergroessern":** `/root/oly-save-sicherungen/` sammelt bei
jedem Lauf von `docker-datenwurzel-auf-volume-umziehen.sh`, `kader-auffuellen.sh` und
`pull-repaired-save.sh` eine gezippte komplette Spielstand-Kopie an — UNBEGRENZT, kein Cron raeumt
dort auf. `deploy/hetzner/save-sicherungen-auf-volume-umziehen.sh` zieht diesen EINEN Ordner aufs
Volume um und ersetzt ihn an alter Stelle durch einen Symlink — kein Dienst muss dafuer angehalten
werden (reine Dateiverwaltung), alle drei Skripte oben schreiben unveraendert weiter dorthin. Gleiches
Berichts-/`--apply`-/`--zurueck`-/`--loesche-altes`-Muster, ebenfalls noch nicht auf dem echten Server
gelaufen.

## Wertungs-Fingerabdruck: kompletter Verlauf der Stände (17.11. bis 01.12.)

`node scripts/pruefe-wertung-fingerabdruck.mjs` laesst die Wertung (alle Disziplinen, Spurt-Formate
Hatz/HYROX mit Saaten 1/7/42) ueber den Node-Motor laufen und gibt eine Pruefsumme aus.
**Climbing lange Route (30.11., `docs/design/climbing-lange-route-30-11.md`):** GESAMT `14f05085891d` -> **`4a6c6fb7e51f`** (93 Eintraege); es bewegen sich
NUR `spiele climbing 1|7|42` (`310b216c1cc8`/`727f3c3d16ef`/`8f7923e36b5e` -> `3757bbd18c15`/`5ae866dc728b`/`56d379c981d5`), alle anderen Zeilen bleiben
byte-gleich. Die eine Canyon-Wand steht als `CLIMBING-ROUTE-KURZ ebaad59f0229` (3 Zeilen `spiele climbing/route-kurz 1|7|42`, bit-identisch zu den
frueheren Zeilen) AUSSERHALB von GESAMT. Stempel `seasonState.climbingRoute` (`lib/resolve/climbing-route.ts`), Rueckweg `OLY_CLIMBING_ROUTE=kurz`,
Notbremse `aus-sofort`, Messhebel `window.__arena.climbingRoute("kurz")`. `WERTUNGSMODUS-ANDERS e61a20af68eb` -> `99b5faabf29d` und `WERTUNGSMODUS-HEUTE c60fd628636c` -> `cc954f9829a0` bewegen sich nur in ihren `climbing/modus-...`-Zeilen.
**Basketball-Dreier-Shootout (29.11., `docs/design/basketball-dreier-bau-29-11.md`):** GESAMT bleibt `14f05085891d`; der Dreier steht als
`BASKETBALL-DREIER bb0e7dace388` (6 Zeilen `spieleFeldspiel basketball/dreier|dreier-solo 1|7|42`) AUSSERHALB von GESAMT, daneben
`HOCKEY-SHOOTOUT 11d1c2281f61`. Seit den Format-Varianten (29.11.) wird er je Spiel gezogen (Abschnitt „Format-Varianten je Spiel“).
**Football Goal-Line-Stand (30.11., `docs/design/football-goalline-bau-30-11.md`):** GESAMT bleibt `14f05085891d`; der Goal-Line-Stand steht als
`FOOTBALL-GOALLINE 3d63231f0fdf` (6 Zeilen `spieleFeldspiel football/goalline|goalline-solo 1|7|42`) AUSSERHALB von GESAMT; rho je Spiel 0,84–0,87, Pp 7,9/13,5.
Je Spiel gezogen (Abschnitt „Format-Varianten je Spiel“), Messhebel `window.__arena.footballFormat("goalline"|"standard"|obj|null)`.
**Gewichtheben „Die Schicht“ (29.11., `docs/design/gewichtheben-schicht-bau-29-11.md`):** GESAMT bleibt `14f05085891d`; die Sandsack-Schicht steht
als `GEWICHTHEBEN-SCHICHT ad3970ea335a` (6 Zeilen `spieleBuehneHeben gewichtheben/schicht|schicht-solo 1|7|42`) AUSSERHALB von GESAMT; rho gegen die
reine Eignung 0,805/0,908/0,852/0,873/0,886 (2–6 je Seite), Pp 8,9/9,5. Ebenfalls je Spiel gezogen.
**Stand 29.11. (Hockey-Rollen mit Pp-Runde, `docs/design/hockey-rollen-bau-28-11.md`): GESAMT 14f05085891d (93)**; gegenueber main
`04d6b45ae3ee` (Buehne mehr Inhalt) bewegen sich NUR `spiele hockey 1|7|42` (1e83d67c8161/86de5c3617bf/d7bf5303d471 -> 61abc6949cc7/0a5906b97aeb/
90f40ebd443e); die Torwart-Regel vom 22.11. ohne Rollen steht als `HOCKEY-ROLLEN-ALT 9d5f54e16910` (3 Zeilen `spiele hockey/rollen-alt`,
bit-identisch zu den frueheren Hockey-Zeilen) AUSSERHALB von GESAMT. Inhalt: Abwehr-Kanal im Spielerwert (xGV = verhinderte erwartete Tore,
Schusslinie, erwartete Vorlagen, Steals/Blocks/Checks als Erwartung), Rollen ueber `FELDSPIEL_ROLLEN.hockey` (Defensive mit Help Defense,
Scorer, Playmaker; Marke O/P/D/T an der Figur, Boxscore Rolle/xGV/O/D), Torwart ab 3 je Seite, 2 gegen 2 ein Offensiver und ein Defensiver,
Torwart-Basis je Feldgroesse (3 je Seite 30), Point der Defensiven je Feldspielerzahl (`dJe`: 125/150/200/240 px) und ein eigenes Rezept der
Regel (`HK_ROLLEN_KONSTANTE.rezept`: TECHNIK/PARADE/ABWEHR/AUFBAU mit weniger will/awareness/dexterity, mehr stamina/speed;
`battle-mode.rezepte.js` und Matrix unveraendert). Stempel `seasonState.hockeyRollen` (`lib/resolve/hockey-rollen.ts`, Abfrage
`hockeyRollenFuer`/`hockeyFormatFuer`), Rueckweg `OLY_HOCKEY_ROLLEN=alt`, Notbremse `=alt-sofort`, Messhebel
`window.__arena.hockeyRollen("alt")`; Umschlag `formatByDisciplineId.hockey` = "alt" | "neu" | "rollen" (Build-Arg auch im GHCR-Workflow).
Anker je Regel: `hockeyRollenAlt` (PP) und `duellRollenAlt` (E1) tragen die alten Werte. rho je Spiel 0,681 -> 0,815 (miss-alle 24,
Saison 0,853), je Feldgroesse 2/3/4/5/6 0,768/0,814/0,796/0,814/0,789 (n=96); Rollen-Paritaet jede Rolle +-10 %; Pp gepoolt 17,3 / 19,9
(28.11. ohne Rezept 34,2/44,9). Teilwert-Sonde `window.__arena.subskillEinflussVon`, `scripts/sondiere-hockey-subskill-einfluss.mjs`.
Alle anderen Schutzsummen unveraendert.
**Stand 29.11. (Buehne mehr Inhalt, `docs/design/buehne-mehr-inhalt-29-11.md`): GESAMT 04d6b45ae3ee (93)**; gegenueber main `cb73ac02bd42` (Takeshi langer Kurs)
bewegen sich NUR `spiele showcase|wettessen|speed-schach 1|7|42` und `spieleBuehneDuell speed-schach 1|7|42` (12 Zeilen). Der Einzelblock steht als
`BUEHNE-INHALT-ALT 35fd8a95e19f` (18 Zeilen, je Zeile der alte Wert) AUSSERHALB von GESAMT; WERTUNGSMODUS-ANDERS -> `e61a20af68eb`, WERTUNGSMODUS-HEUTE
-> `c60fd628636c` (je nur die Showcase-/Wettessen-Zeilen), EIN-MASS-ALT bleibt `452d4b4e64e0`, TAKESHI-KURS-ALT bleibt `1a566bff70bd` (Speed-Schach-Zeilen mit einem Block). Inhalt: Showcase drei
Auftrittsrunden (je 5 Durchgaenge, Runde 2/3 nach Zwischenstand), Wettessen drei Gaenge (Vorspeise/Hauptgang/Nachtisch, je 10 Minuten, Mauer je Gang),
Speed-Schach drei Partien je Brett (je 10 Zuege, Uhr je Partie; Brett nach Partiepunkten, Gleichstand = Remis); je Block dieselbe Mechanik wie vorher,
dazwischen 3 Sim-s Zwischenstand-Pause. Drei Stempel `seasonState.showcaseFormat|wettessenFormat|speedSchachFormat` (`lib/resolve/buehne-inhalt.ts`, Abfrage
nur `buehneInhaltFuer`), neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg `OLY_SHOWCASE_FORMAT=alt` /
`OLY_WETTESSEN_FORMAT=alt` / `OLY_SPEED_SCHACH_FORMAT=alt`, Notbremse `=aus-sofort` (compose + NEXT_PUBLIC-Build-Args); Umschlag
`formatByDisciplineId.showcase|wettessen|speedSchach`, Eingabe-Hash, Anker-Variante `inhaltAlt`. rho je Spiel (k=6) Showcase 0,812 -> 0,881, Wettessen
0,921 -> 0,950, Speed-Schach 0,918 -> 0,949 (in jeder Feldgroesse >= vorher, >= 0,75); Pp 9,9/10,1, 10,7/10,7, 12,5/11,8; Dauer bei 1x
60/62/62 s -> 186/188/222 s.
**Stand 29.11. (Spieldauer Runde 2, `docs/design/spieldauer-runde2-29-11.md`): GESAMT cb73ac02bd42 (93)**; gegenueber main `eef83f8b7a61` bewegen
sich NUR `spiele takeshis-castle 1|7|42` und `spieleBahnPod takeshis-castle` (langer Kurs: Strecke x1,7, 24 Fallen, eigene Route, Nerven 0,75 je
Sturz, Burgpunkte x14/24). Der alte Kurs steht als `TAKESHI-KURS-ALT 1a566bff70bd` (4 Zeilen, je Zeile der alte Wert) AUSSERHALB von GESAMT;
alle anderen Schutzsummen gleich. Stempel `seasonState.takeshiKurs` (`lib/resolve/takeshi-kurs.ts`, Abfrage nur `takeshiKursFuer`), neues Spiel
ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg `OLY_TAKESHI_KURS=alt`, Notbremse `=aus-sofort` (compose, Build-Arg
`NEXT_PUBLIC_OLY_TAKESHI_KURS`); Umschlag `formatByDisciplineId.takeshiKurs` (auch im Bahn-Pod-Runner der Liga), Eingabe-Hash, Anker-Variante
`kursAlt` (Pod-Referenz, C2, E1). Anzeige-Bremse Takeshi 3,3 -> 2 (Duell 212 s, Pod 192 s), rho je Spiel 0,844 -> 0,869, Pod 0,886 -> 0,902.
Reine Anzeige dazu (keine Zeile bewegt): `ZEIT_DEHNUNG.basketball` 1,5 -> 0,93 (574 -> 356 s), Battlefield-Pod eigene Dehnung `BF_POD_ZEIT_DEHNUNG`
2,4 statt 5 (452 -> 218 s).
**Stand 29.11. (Spieldauer angleichen, `docs/design/spieldauer-angleichen-29-11.md`): GESAMT eef83f8b7a61 (93)**; gegenueber main
`e27ce647f22b` bewegen sich NUR `spiele time-trial 1|7|42` (4dcf77e1fa29/8ddc19a08378/e5f12eb84286) und `spieleBahn time-trial 1|7|42`
(994f2adfd3a1/3ce15d3bd187/4d8f1fde9067): Startabstand der Regel „lang“ 2,6 -> 3,0 Sim-s (Chris 29.11.: „beim Zeitfahren kannst du auf
3 Sekunden Abstand gehen“; innerhalb von „lang“, weil noch kein Spielstand den Stempel trug). `ZEITFAHREN-STRECKE-ALT 0fd5c9948bfe` und
EIN-MASS-ALT bleiben, WERTUNGSMODUS-ANDERS -> `75a7e829778f` (nur `time-trial/modus-anders`). rho je Spiel 0,932, Pp 12,0/12,5, Anzeige
~205 s. Reine Anzeige derselben Runde (Fingerabdruck unberuehrt): Spurt-Raffer zurueck, Takeshi-Bremse 2 -> 3,3, ZEIT_DEHNUNG I-Spy 2,1 -> 3,0
und Tennis 3,0. **Spieldauer-Zielband (Chris 29.11.): mindestens 3 Minuten, etwa 3 bis 5, hoechstens 6** -- Messung
`node scripts/miss-spieldauer.mjs` (Sechzigstel x Bremse, Gegenprobe `--uhr`); Basketball dauert bei 1x rund 9:30 (Dehnung 1,5 seit 18.11.).
**Stand 29.11. (Hockey-Shootout, `docs/design/hockey-shootout-bau-29-11.md`): GESAMT 14f05085891d (93) bleibt** (auf main mit den Hockey-Rollen),
weil der Motor ohne Umschlag das Feldspiel rechnet. Neu AUSSERHALB von GESAMT: `HOCKEY-SHOOTOUT 11d1c2281f61` (6 Zeilen `spieleFeldspiel
hockey/shootout|shootout-solo 1|7|42`). Zweites Hockey-Format: je Team ein Torwart (Torwart-Slot, schiesst nicht), alle anderen 20 s je Schuetze,
Puck-Reihe 2,0 m + 1,6 m, Primaerweg platzierter Schuss / Nebenweg Direktschuss (bis 6 m), Spielerwert ¼ Tore + ¾ xG, Torwart-Anker je
Feldgroesse, 2-4 je Seite zwei Durchgaenge, ein Mass = Tore, Remis bleibt Remis; Team-Score Standard, Solo-Duelle (Schuetze i gegen Schuetze i,
Torwart gegen Torwart nach Gegentoren) in jeder dritten Shootout-Saison. Stempel `seasonState.hockeyModus` (`lib/resolve/hockey-modus.ts`,
Abfrage nur `hockeyModusFuer`/`hockeyWertungFuer`/`hockeyRegelFuer`): Saison 1 Feldspiel, Shootout in den Saisons 2, 4, 7, 9, 12, ... (N mod 5
in {2,4}); neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel; Rueckweg `OLY_HOCKEY_MODUS=feld`, Notbremse
`aus-sofort` (Server + `NEXT_PUBLIC_`, compose/Workflow/Dockerfile); Umschlag `formatByDisciplineId.hockeyModus = "shootout"` (+ `wertungsModus.hockey
= "solo"`), Eingabe-Hash nur im Shootout; Anker-Variante `shootout`/`shootoutSolo` (C2 `hockeyShootout`, E1 `duellShootout(Solo)`), PPS-Referenz
`feldgroessenShootout`; Messhebel `window.__arena.hockeyModus("shootout"|obj|null)`. rho je Spiel 2..6 je Seite 0,813/0,809/0,896/0,846/0,863,
Pp 12,0/12,3, Spieldauer 3:22-5:08 bei 1x. Requisiten (Huetchen, Torlicht, Kulisse) nicht bestellt -- Canvas-Platzhalter.
**Stand 28.11. (Zeitfahren laenger, `docs/design/zeitfahren-laenger-28-11.md`): GESAMT e27ce647f22b (93)**; gegenueber main `aaad43ff834a`
bewegen sich NUR `spiele time-trial 1|7|42` und `spieleBahn time-trial 1|7|42`. Die alte Strecke steht als `ZEITFAHREN-STRECKE-ALT
0fd5c9948bfe` (6 Zeilen, je Zeile der alte Wert) AUSSERHALB von GESAMT; EIN-MASS-ALT bleibt `452d4b4e64e0` (Zeitfahren-Zeilen auf der alten
Strecke), WERTUNGSMODUS-ANDERS -> `0682b9ff9172` (nur `time-trial/modus-anders`). Inhalt: Strecke x1,4 (Mechanik je Meter wie vorher: Antritt-
Strecke, Puste je Meter), Startabstand 0,8 -> 2,6 Sim-s (meist ein, hoechstens zwei Fahrer im Bild), kein Anzeige-Raffer mehr fuers Zeitfahren
(Faktor >= 1, Chris 27.11.). Stempel `seasonState.zeitfahrenStrecke` (`lib/resolve/zeitfahren-strecke.ts`, Abfrage nur `zeitfahrenStreckeFuer`),
neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg `OLY_ZEITFAHREN_STRECKE=alt`, Notbremse `=aus-sofort`;
Umschlag `formatByDisciplineId.zeitfahrenStrecke`, Eingabe-Hash, Anker-Variante `streckeAlt` (Kopien, Verteilung gemessen gleich). rho je
Spiel 0,930 -> 0,933, Pp 12,1/12,6, Anzeige ~186 s.
**Stand 28.11. (Kampf-Zielwahl TDM / Mini-DM, `docs/design/kampf-tdm-minidm-28-11.md`): GESAMT aaad43ff834a (93)**; gegenueber main
`d815059dd80e` (Basketball „defense“) bewegen sich NUR die vier TDM-Zeilen `spiele tdm 1|7|42` und `disziplinProbe tdm` (build() spielt dasselbe Gefecht ab).
`TDM-GEFECHT ef62259074e6` (vorher `4f5a6af94a46`). Die alte Regel steht als `TDM-GEFECHT-ALT b24619940356` (7 Zeilen, je Zeile bit-gleich
zu den frueheren `spieleTdmGefecht`/`spiele tdm`/`disziplinProbe tdm`), das gebuchte Mini-DM-FFA erstmals als `MINI-DM-FFA a05faa31770d`
und `MINI-DM-FFA-ALT 52822fb92c43` (bit-gleich zum Motor davor) -- alles AUSSERHALB von GESAMT. Inhalt: Ort im Protokoll, Laufwege mit
Flanke/Abstand, Schlag nur aus Reichweite, Zielwahl aus Naehe, Bindung, Klugheit (TDM Intelligence+Awareness, Mini-DM Dexterity+Will) und
Persoenlichkeit; Schwachstelle nur auf wirklich Angeschlagene. Stempel `seasonState.kampfRegel` (`lib/resolve/kampf-regel.ts`, Abfrage nur
`kampfRegelFuer`), neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg `OLY_KAMPF_REGEL=alt`, Notbremse
`=aus-sofort`; TDM ueber `formatByDisciplineId.kampf`, Mini-DM ueber die Event-Option `kampf`; Anker-Variante `kampfAlt`. rho je Gefecht
TDM 0,830-0,871 (k=2..6), Mini-DM je Runde 0,810-0,834; Pp TDM 12,9-16,2. Der Umschlag traegt `verletzt` fuer heute Verletzte (nur Anzeige).
**Stand 28.11. (Basketball-Regel „defense“, `docs/design/basketball-bau-28-11.md`): GESAMT d815059dd80e (93 Eintraege)**; gegenueber
`e829a3e4995b` (Battlefield „Fünf Punkte frei“) bewegen sich NUR `spiele basketball 1|7|42` (1dcbd995722b/4aa24b3936d0/0478707f7e77 -> a62d94a20e86/
27d3c5a79b5f/051918eb90a5); die Regel vom 22.11. („puste“, ohne Defense) steht als `BASKETBALL-DEFENSE-ALT b10903296381` (3 Zeilen
`spiele basketball/defense-alt`, bit-identisch zu den frueheren Basketball-Zeilen) AUSSERHALB von GESAMT. Stempel `seasonState.basketballRegel`
(`lib/resolve/basketball-regel.ts`: neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel), Rueckweg
`OLY_BASKETBALL_REGEL=puste`, Notbremse `=puste-sofort`, Messhebel `window.__arena.basketballRegel("puste")`; der Umschlag-Wert
`formatByDisciplineId.basketball` ist seitdem "alt" | "neu" | "defense". Anker je Regel: `basketballDefenseAlt` (PP) und `duellDefenseAlt` (E1)
tragen die alten Werte. Alle anderen Schutzsummen unveraendert.
**Stand 28.11. (Wertungsmodus Team-Score / Solo-Duelle, `docs/design/wertungsmodus-team-solo-28-11.md`): GESAMT bcabd8088b9d (93) bleibt**,
weil der Motor ohne Umschlag die heutige Zuordnung rechnet. Der jeweils andere Modus der zehn Disziplinen mit beiden Modi steht als
`WERTUNGSMODUS-ANDERS ad9614a0d5fd` (30 Zeilen `<d>/modus-anders <saat>`), der bisher ungeschuetzte gebuchte Seitenstand von
Auftritt-Buehnen, Spurt und Climbing als `WERTUNGSMODUS-HEUTE 0d7c32589c92` (18 Zeilen, bit-gleich zum Motor davor) -- beide AUSSERHALB
von GESAMT. Je Saison 8 Solo / 8 Team (Vierer-Pods ausgenommen), Stempel `seasonState.wertungsModi` (`lib/resolve/wertungs-modus.ts`,
Abfrage nur `wertungsModusFuer`), neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg
`OLY_WERTUNGSMODUS=aus`; Umschlag `formatByDisciplineId.wertungsModus` und Eingabe-Hash nur bei abweichendem Modus; E1-Anker
`duellModusAnders`. Marken ueberall gleich: „Team-Score" / „Solo-Duelle" (Motor `WM_TEXT` = TS-Quelle, Waechter-Test).
**Stand 28.11. (Battlefield „Fünf Punkte frei“, `docs/design/battlefield-bau-28-11.md`, Runde 2 Team-Rangtreue Abschnitt 9): GESAMT e829a3e4995b
(93 Eintraege)** (Runde 1: 552108f6a7d9); gegenueber main `bcabd8088b9d` (93 Eintraege seit den Wertungs-Seiten-Zeilen „ein Maß“) bewegt sich NUR
`spieleBattlefieldPod` (2271b1fad9a4 -> 56bdad42b41a).
Das Format vom 22.11. steht als `BATTLEFIELD-D5 67f50700444b` (3 Zeilen `spieleBattlefieldPod/domination5 <saat>`, die erste = der alte Wert
2271b1fad9a4) AUSSERHALB von GESAMT, neben `BATTLEFIELD-ORTE3`. Stempel `seasonState.battlefieldFormat` hat den dritten Wert `domination5frei`
(neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten gewerteten Spieltag), Rueckweg `OLY_BATTLEFIELD_FORMAT=domination5` (bzw. `alt` =
Gefecht je Ort), Messhebel `window.__arena.battlefieldD5frei({...})`. Inhalt: Besitz ohne Besatzung (keine Halter-Bindung), Rollen aus den Slots
(Stosstrupp/Mitte/Rueckraum, Eroeffnung zur Mitte, Alarm), Mitte zaehlt doppelt (Limit 190), Vorsprung fuer den Freikaempfer, Besitz-Rente an die
Eroberer; Runde 2: fremde Orte drehen 6x langsamer, Fruehwarnung fuer alle, Balken-Tempo nach Eignung, keine Fuehrungs-Bremse, Wucht 1,3. rho je
Kampf 0,882-0,936, Pp 6,0-11,8, Team-rho 0,67-0,85 (vorher 0,34-0,57); Verhaltens-Sonde `scripts/miss-battlefield-verhalten.mjs`.
C2-/E1-Anker je Format (`battlefieldD5`, `podD5` = Stand 22.11.; Standard aus dem Motor-Proxy `scripts/miss-battlefield-anker-proxy.ts`),
Referenz `feldgroessenD5`. Die anderen Schutzsummen sind unveraendert.
**Stand 28.11. (Wertung „Ein Mass“, 0b/0h, `docs/design/wertung-ein-mass-28-11.md`): GESAMT bcabd8088b9d (93 Eintraege)**; neu am Ende
von GESAMT 18 Zeilen, die den GEBUCHTEN Seitenstand schuetzen (`spieleBuehneDuell fechten|tennis|speed-schach`, `spieleBuehneHeben
gewichtheben`, `spieleBuehneGauntlet breaking`, `spieleBahn time-trial` je 1/7/42 -- `spiele <d>` hasht `seiten` nicht); die ersten 75
Zeilen sind byte-gleich zu `fe1dc086d68d`. Rueckweg `EIN-MASS-ALT 452d4b4e64e0` (18 Zeilen `.../alt`) AUSSERHALB von GESAMT. Regel:
je Disziplin genau EIN Wertungsmass (Chris: „unentschieden ist unentschieden … entweder nach punkten oder nach matchups“), Gleichstand
= Remis: Fechten nach Bahnen (Treffergleichstand ½ : ½, keine verdeckte Prioritaet), Tennis nach dem sichtbaren Punktestand je Platz,
Zeitfahren nach der Punktesumme (fehlender Fahrer = 0, Zeiten nur Info), kein kg-Tiebreak (Gewichtheben), kein Rest-HP-Zuschlag
(Breaking). Stempel `seasonState.wertungEinMass` (`lib/resolve/wertung-ein-mass.ts`, Umschlag `formatByDisciplineId.einMass`): neues
Spiel ab Saison 1, laufender Spielstand ab dem naechsten Spieltag (`OLY_WERTUNG_EIN_MASS_AB=saison` = erst naechste Saison), Rueckweg
`OLY_WERTUNG_EIN_MASS=alt`. rho/Pp unveraendert (wert() bit-identisch). Fechten-E1-Anker nach Bahnen, alte unter `duellEinMassAlt`.
**Stand 30.11. (Spielzeit-Regel, `docs/design/lange-disziplinen-kuerzen-30-11.md`): GESAMT 342399285fff (93 Eintraege)**; gegenueber main `fe3e1dcce80a` (Dauer beim vollen Kader) bewegen sich NUR
`spiele basketball|gewichtheben 1|7|42`, `spiele spurt/hatz 1|7|42` und `spieleBuehneHeben gewichtheben 1|7|42` (Hockey byte-gleich). Die alte Spielzeit steht als
`SPIELZEIT-ALT adac32a8d9b9` (15 Zeilen, je Zeile der fruehere Wert) AUSSERHALB von GESAMT; die geschuetzten Gruppen aelterer Regeln (HOCKEY-TORWART-ALT, BASKETBALL-PUSTE-ALT,
BASKETBALL-DEFENSE-ALT, HOCKEY-ROLLEN-ALT, EIN-MASS-ALT, WERTUNGSMODUS-ANDERS) rechnen mit der alten Spielzeit und behalten ihre Summen. Rueckweg `OLY_SPIELZEIT=alt` (Stempel
`seasonState.spielzeitRegel`, Messhebel `window.__arena.spielzeit("alt")`).
**Stand 30.11. (Takeshi Kurs weit, `docs/design/takeshi-langer-kurs-30-11.md`): GESAMT 0e8a28ea52c3 (93 Eintraege)**; gegenueber main (mit Climbing-Route) `4a6c6fb7e51f` bewegen sich NUR
`spiele takeshis-castle 1|7|42` und `spieleBahnPod takeshis-castle` (9a67274f6068/00be5da4e73d/4dabb33cf019/65fdcf5d2e43). Zwei Abschnitte in einer 2,2-fach breiten Welt
(Midoriyama, dann der Burghof), Strecke x3,8, 64 Fallen, Nerven 0,44, keine Anzeige-Bremse mehr (k=6: 228 s, Ziel 240; Band seit 30.11.: 3 bis 5 min fuer den vollen Kader, kleinere k duerfen kuerzer sein). Der Kurs vom 29.11. steht als
`TAKESHI-KURS-LANG 14609897220f`, der alte als `TAKESHI-KURS-ALT 1a566bff70bd`, beide AUSSERHALB von GESAMT. Stempel `seasonState.takeshiKurs` ("alt"|"lang"|"weit",
`lib/resolve/takeshi-kurs.ts`; neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel), Rueckweg `OLY_TAKESHI_KURS=lang|alt`, Notbremse `aus-sofort`.
rho je Spiel 0,875 (Pod je k 0,920 bis 0,952), Pp 22,9 / 22,0.
**Stand 30.11. (Dauer beim vollen Kader, `docs/design/dauer-nach-kadergroesse-30-11.md`): GESAMT fe3e1dcce80a (93 Eintraege)**; gegenueber `0e8a28ea52c3` (main mit Takeshi Kurs weit)
bewegen sich NUR `spiele showcase|eiskunstlauf|tennis|fechten` und `spieleBuehneDuell fechten|tennis` (Speed-Schach bleibt, drei Partien); der Stand davor
steht als `DAUER-ALT b387ed1c799b` (30 Zeilen) AUSSERHALB von GESAMT, `pruefe-wertung-fingerabdruck.mjs --node --dauer-alt` rechnet GESAMT wieder `0e8a28ea52c3`.
Inhalt: feste Bloecke fuer jedes k (Showcase 4, Speed-Schach 3, Eiskunstlauf 3, Fechten 2, Tennis 3x4). Stempel `seasonState.dauerRegel`
(`lib/resolve/dauer-nach-kadergroesse.ts`, Vorgabe "neu": neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel), Rueckweg
`OLY_DAUER_REGEL=alt`, Messhebel `window.__arena.dauerBloecke("alt")`. PP-/E1-Anker lesen gemessene Quantil-Abbildungen (`data/generated/dauer-wert-faktor.json`,
`scripts/miss-dauer-wert-faktor.mjs`, Pruefung `scripts/pruefe-dauer-anker.ts`). Offen: Breaking, I-Spy, TDM.
**Stand 01.12. (TDM als Serie aus drei bis fünf Gefechten, Dauer-Regel `neu2`, `docs/design/dauer-tdm-minidm-01-12.md`): GESAMT `342399285fff` -> `126b919516b6` (93 Eintraege)**; es bewegen sich NUR `spiele tdm 1|7|42` und
`disziplinProbe tdm`, dazu `TDM-GEFECHT ef62259074e6` -> `c717bd8d50f2` (3 Zeilen `spieleTdmGefecht`, die Serie). Der Stand davor (ein Gefecht) steht als `TDM-EINZEL 28fd8f6b616d` (7 Zeilen `spieleTdmGefecht/einzel`, `spiele tdm/einzel`,
`disziplinProbe tdm/einzel` mit `dauerBloecke("neu")`, jede Zeile trifft ihren frueheren Wert) AUSSERHALB von GESAMT; `pruefe-wertung-fingerabdruck.mjs --node --dauer-neu` rechnet GESAMT wieder `342399285fff`.
`TDM-GEFECHT-ALT b24619940356`, `MINI-DM-FFA a05faa31770d`, `MINI-DM-FFA-ALT 52822fb92c43`, `DAUER-ALT b387ed1c799b` und alle uebrigen Schutzsummen sind unveraendert. Messlauf-Deckel fuer TDM in `MOTOREN.tdm.lauf` 120 -> 400 s
(die Serie dauert bis ~220 Sim-s; ein einzelnes Gefecht erreicht 120 nie).
**Stand 22.11. (Breaking Tag-Team-1v1, `docs/design/breaking-tagteam-22-11.md`): GESAMT fe1dc086d68d (75 Eintraege)**; gegenueber `ea36f666cc71`
(Basketball-Puste) bewegen sich NUR `spiele breaking 1|7|42` (ed316124be88/0a689ade305e/c4bf3bd3603f -> 618a78380a90/9fcfb85a5f9a/ae3a91006f01); das alte Format (Gauntlet) steht
als `BREAKING-GAUNTLET 031655024229` (3 Zeilen `spiele breaking/gauntlet`, bit-identisch zu den frueheren Breaking-Zeilen) AUSSERHALB von GESAMT, Rueckweg
`OLY_BREAKING_FORMAT=alt` (Stempel `seasonState.breakingFormat`, `lib/resolve/breaking-format.ts`, Messhebel `window.__arena.breakingFormat("gauntlet")`).
Inhalt: 6 gegen 6, je Team einer im Ring, Gang = A peinigt / B haelt aus und umgekehrt, danach verdeckter Wechsel; jeder kommt dran, Standzeit 2,
Geraete-Eskalation je Umlauf; **Waffe frei waehlbar (Chris 22.11.): genau eine je Gang und Spieler, Plan des Managers in der Einsatzliste, sonst KI-Konterwahl;
der Plan reist als `waffen` im Aufstellungseintrag**. rho je Spiel 0,856 -> 0,915 (n=48), Pp 10,0/13,9 (gepoolt 10,4); Feldgroesse 2 unter 0,75 (0,68, Gauntlet 0,70), Notbremse 0,3 %. C2-/E1-Anker und PP-Referenz je Format
(`breakingGauntletAlt`, `duellGauntletAlt`, `breaking-pps-referenz-gauntlet.json`). Die anderen fuenf Schutzsummen sind unveraendert.
**Stand 22.11. (Basketball-Puste, `docs/design/basketball-puste-22-11.md`): GESAMT ea36f666cc71 (75 Eintraege)**; gegenueber `0310ec4a4e3d`
(Hockey-Torwart-Regel) bewegen sich NUR `spiele basketball 1|7|42` (91a13edbaa37/9cae043e306d/8a75782eceaa -> 1dcbd995722b/4aa24b3936d0/0478707f7e77);
die alte Regel steht als `BASKETBALL-PUSTE-ALT 77aa7158ff0d` (3 Zeilen `spiele basketball/puste-alt`, bit-identisch zu den frueheren
Basketball-Zeilen) AUSSERHALB von GESAMT, Rueckweg `OLY_BASKETBALL_PUSTE=alt` (Stempel `seasonState.basketballPuste`,
`lib/resolve/basketball-puste.ts`, Messhebel `window.__arena.basketballPuste("alt")`). Inhalt: Puste-Vorrat aus AUSDAUER, Verbrauch beim Laufen und
Ballfuehren, Wirkung auf Tempo/Rebound/Wurf/Anspielgewicht, dazu ein Beteiligungsboden in der Pass-Lotterie (Maru-Fall: Geister 3,9 -> 1,3 % bei vier je Seite).
rho je Spiel 0,864 -> 0,862. C2-/E1-Anker je Regel (`basketballPusteAlt`, `duellPusteAlt`), aus dem Motor abgeleitet. Die vier anderen
Schutzsummen (CLIMBING-STANDARD, BATTLEFIELD-ORTE3, HOCKEY-TORWART-ALT, TDM-GEFECHT) sind unveraendert.
**Stand 22.11. (Battlefield Fünf Punkte live): GESAMT 5b9acba4fe42 (75 Eintraege)** — absichtlich bewegt: Battlefield
bucht und zeigt im Vier-Team-Pod seit Arbeitsliste 21.11. (Welle 4) die Fünf-Punkte-Domination mit Respawn bei sinkenden HP
(100 → 75 → 50 %, Untergrenze 50 %; `bfd5Gefecht()`, Motor-Vorgabe `BF_POD_FORMAT="domination5"`,
`docs/design/battlefield-5punkte-22-11.md`). Gegenueber `eaafed96150e` bewegt sich NUR die eine Zeile `spieleBattlefieldPod`
(`4424ef90cb0c` → `2271b1fad9a4`); die Duell-Zeilen (`spiele battlefield`, `disziplinProbe battlefield`, `spieleArenaDomination`) bleiben
byte-gleich. Das alte Gefecht je Ort bleibt als Rueckweg geschuetzt: drei eigene Zeilen `spieleBattlefieldPod/orte3 <saat>` mit
Summe **`BATTLEFIELD-ORTE3 6413fbdc4641`** AUSSERHALB von GESAMT (erste Zeile = der alte Wert `4424ef90cb0c`). Das Format steht je Spieltag im
Spielstand (`seasonState.battlefieldFormat`, `lib/resolve/battlefield-format.ts`, gebuchte Spieltage behalten ihr Format;
Umstellung ab dem naechsten gewerteten Spieltag), Rueckweg-Schalter `OLY_BATTLEFIELD_FORMAT=alt` (deploy/hetzner/.env).
**Stand 22.11. (Hockey-Torwart-Regel, `docs/design/hockey-torwart-22-11.md`): GESAMT 0310ec4a4e3d (75 Eintraege)**; gegenueber `5b9acba4fe42`
(Battlefield Fuenf Punkte) bewegen sich NUR `spiele hockey 1|7|42`; die alte Regel steht als `HOCKEY-TORWART-ALT cdc62aeea8e4` (3 Zeilen
`spiele hockey/torwart-alt`) AUSSERHALB von GESAMT, Rueckweg `OLY_HOCKEY_TORWART=alt` (Stempel `seasonState.hockeyTorwart`,
`lib/resolve/hockey-torwart.ts`). Davor `5b9acba4fe42` (Battlefield, im Review). **Stand 21.11. (Arena-Livefehler): GESAMT eaafed96150e bleibt unveraendert** — Staffel-Uebergabe (Stab-Timer in Zuschauer-
statt Simulationssekunden, Naechster wartet an der Linie, HUD wird beim Wechsel durchsichtig) und Spieler-ohne-Figur-Marke sind
reine Anzeige. **TDM-Gefecht „Kampf bis zum Ende“ (Chris 21.11.: keine Respawns, EIN Kampf bis ein Team ausgeschaltet ist) bewegt
GESAMT NICHT**, weil `spiele tdm`/`disziplinProbe tdm` das alte Echtzeit-Duell rechnen und die Buchung ueber `spieleTdmGefecht()`
laeuft; der Fingerabdruck fuehrt dafuer seit 21.11. eigene Zeilen `spieleTdmGefecht 1|7|42` mit Summe **`TDM-GEFECHT`
AUSSERHALB von GESAMT**: **4f5a6af94a46** (vorher `45f3c5f3bc4a` mit takte 20, ko 15, takt 2). Aenderung: `TDM_GEFECHT_GRUND`
takte 20→80 (nur Notbremse) + Sudden-Death-Eskalation ab Takt 30, `wertung.takt` 2→0,5, Anzeige-Takt 4→1,7 s; 100 % der Gefechte
enden durch Ausscheiden einer Seite (vorher 60–68 %). Abnahme (`OLY_FORM_MODUS=echt`, `scripts/miss-tdm-gefecht-abnahme.mjs`):
rho je Gefecht Median 0,816–0,852 bei k=2..6 (Strom 0/1), Pp-Abweichung 13,1–16,5 (k=6: 13,4/13,6). Stand
18.11. (Canyon live): **GESAMT eaafed96150e (75 Eintraege)** — absichtlich bewegt, weil Climbing seit Chris' „Ja, Canyon
soll live gehen“ im Format Canyon laeuft (`docs/design/climbing-canyon-live-18-11.md`); gegenueber `d3a39030a3ef` bewegen
sich NUR die drei `spiele climbing`-Zeilen (1/7/42, jetzt die frueheren `spiele climbing/canyon`-Zeilen aus #1633). HUD-Profil
und Kamera-Modi derselben PR sind reine Anzeige. Davor: **GESAMT d3a39030a3ef** (Climbing „Ende erst, wenn alle oben sind“) — absichtlich bewegt, weil
Climbing kein Lead-Zeitlimit mehr hat (Chris 18.11.: „Ende bitte erst wenn ALLE im Ziel sind“; Sicherheitsdeckel 60 Sim-s
mit hochgerechneter Zeit, `docs/design/arena-start-ende-figuren-18-11.md`); gegenueber `ce8fcef66028` bewegen sich NUR die
drei `spiele climbing`-Zeilen (1/7/42). Die Anzeige-Commits derselben PR (kein Stand vor dem Start, Vorstellung im Pod,
Gesichtsmarke, Vorlauf-Fortschritt) lassen `ce8fcef66028` unveraendert. Davor: **GESAMT ce8fcef66028** — Basketball Runde 2 (Laufweg-Modul, Feld-Grenze; Kamera/Effekte/Teamfouls
sind reine Anzeige) auf main mit #1562 (`38b176d7185b`); gegenueber diesem main bewegen sich NUR die drei
`spiele basketball`-Zeilen (1/7/42), `docs/design/benchmark-basketball-17-11.md` Abschnitt 7.9. Von den zwei
Feldbegrenzungen blieb nur die Feld-Grenze (`feldGrenze`); die Ziel-Begrenzung in `spacingMitspielerZiel` aus #1562 ist
entfallen. Zwischenstaende: main mit #1562 `38b176d7185b` (Basketball-Benchmark R1 + Review-Fix auf dem Staffel-Stand
`97cccd6017fb`), Runde 2 auf altem main `004f26374565`, R1 `97c267e8b7c7`. Davor absichtlich bewegt von der Staffel „ganze Runde, Puste wirkt“
(`docs/design/vier-teams-staffel-battlefield-17-11.md` Abschnitt 2 und Review-Nachtrag 2.7); gegenueber dem Vorstand
`d09e10bb872c` (I-Spy-Knack-Motor V2) haben sich NUR die vier Staffel-Eintraege geaendert (`spiele staffel 1/7/42`,
`spieleBahnPod staffel`; Zwischenstand vor dem Review `8bbc6ea215f6`). Davor: `7c9257b4435c` (Kontakt im klassischen Spurt scharf,
`--kontakt-aus` -> `e80babacb68c`; I-Spy-Rueckweg `window.__arena.ispyMotor("alt")`). Das Battlefield-
Domination-Format mit 5 Punkten (`BATTLEFIELD_POD_FORMAT`) war damals im Standard AUS; seit 22.11. ist es der Standard (s. Stand 22.11. oben). Eine reine Anzeige-Aenderung an
`public/mockups/battle-mode.engine.js` (Zeichnen, HUD, Interpolation, Bilder auslagern) darf sie
NICHT veraendern; weicht sie ab, hat die Aenderung die Wertung beruehrt. Neue Felder an Laeufer-/
Spielerobjekten verschieben sie ebenfalls — Vorher-Werte stattdessen in einer WeakMap bzw. in
modulweiten Arrays halten (Muster: Render-Interpolation `viSchnappschussKF`). Absichtliche Wertungs-
aenderung: neue Zahl hier und in `data/generated/` festhalten.
