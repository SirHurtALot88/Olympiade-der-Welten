// WERTUNGS-FINGERABDRUCK (Kulissen-Integration 07.11.): beweist, dass eine reine Darstellungs-
// Aenderung (Kulisse/Boden) die Simulation nicht beruehrt. Derselbe Abgleich wie am 03.11.
// (docs/design/arena-kulissen-im-motor-03-11.md, "Wertung unveraendert"), jetzt als Skript:
//   - window.__arena.spiele(d, s) fuer alle 20 Disziplinen x 3 Saaten,
//   - disziplinProbe fuer TDM, Mini-DM, Battlefield,
//   - spieleArenaDomination (Battlefield),
//   - spieleBahnPod fuer Staffel und Takeshi, spieleBattlefieldPod (Vier-Team-Pod),
//   - Spurt in den beiden Zusatzformaten "Die Hatz" und "HYROX" (spiele spurt/hatz|hyrox <saat>, 3 Saaten
//     je Format), mit window.__arena.bahnFlags({spurtFormat}) AUSDRUECKLICH gesetzt und danach wieder
//     auf "klassisch" zurueck. Grund (16.11., Opus-Review #1502): im echten Spiel waehlt die Saat das
//     Format (spurtFormatWaehlen()), die kader-losen Messwerkzeuge -- auch dieses -- laufen aber immer
//     "klassisch"; ohne diese Eintraege waeren Hatz und HYROX gegen Motoraenderungen UNGESCHUETZT.
//     Die Zusatz-Eintraege stehen ans ENDE der Liste: die 69 aelteren Zeilen behalten Reihenfolge und
//     Einzel-Hashes, nur GESAMT aendert sich (69 -> 75 Eintraege).
//   - Climbing: seit 18.11. (Canyon live, docs/design/climbing-canyon-live-18-11.md) laeuft `spiele climbing`
//     im Format "Canyon" (Motor-Vorgabe). Das alte Format bleibt als Rueckweg (Abschalt-Schalter
//     OLY_CLIMBING_FORMAT=standard) geschuetzt: drei Zeilen `spiele climbing/standard 1|7|42` mit eigener Summe
//     `CLIMBING-STANDARD ...` AUSSERHALB von GESAMT, mit window.__arena.bahnFlags({climbingFormat:"standard"})
//     ausdruecklich gesetzt und danach auf die Vorgabe zurueck. `--node` rechnet alles ueber den Node-Motor.
// CLIMBING-ROUTE (30.11., docs/design/climbing-lange-route-30-11.md): GESAMT `14f05085891d` -> `4a6c6fb7e51f` (93); es bewegen sich NUR
// `spiele climbing 1|7|42` (310b216c1cc8/727f3c3d16ef/8f7923e36b5e -> 3757bbd18c15/5ae866dc728b/56d379c981d5). Die eine Canyon-Wand als
// `CLIMBING-ROUTE-KURZ ebaad59f0229` (3 Zeilen, je Zeile der alte Wert) AUSSERHALB von GESAMT; WERTUNGSMODUS-ANDERS -> `99b5faabf29d`,
// WERTUNGSMODUS-HEUTE -> `cc954f9829a0` (nur die `climbing/modus-...`-Zeilen).
// TAKESHI-KURS WEIT (30.11., docs/design/takeshi-langer-kurs-30-11.md): GESAMT `0e8a28ea52c3` (93); gegenueber main (mit Climbing-Route) `4a6c6fb7e51f` bewegen sich NUR
// `spiele takeshis-castle 1|7|42` und `spieleBahnPod takeshis-castle` (9a67274f6068 / 00be5da4e73d / 4dabb33cf019 / 65fdcf5d2e43). Der Kurs vom
// 29.11. als `TAKESHI-KURS-LANG 14609897220f` (4 Zeilen, je Zeile der bisherige GESAMT-Wert), der alte als `TAKESHI-KURS-ALT 1a566bff70bd`, beide
// AUSSERHALB von GESAMT.
// TAKESHI-KURS (29.11., docs/design/spieldauer-runde2-29-11.md): GESAMT `cb73ac02bd42` (93); gegenueber main `eef83f8b7a61` bewegen sich
// NUR `spiele takeshis-castle 1|7|42` und `spieleBahnPod takeshis-castle`. Der alte Kurs als `TAKESHI-KURS-ALT 1a566bff70bd` (4 Zeilen, je
// Zeile der alte Wert) AUSSERHALB von GESAMT.
// BUEHNE MEHR INHALT (29.11., docs/design/buehne-mehr-inhalt-29-11.md): GESAMT `04d6b45ae3ee` (93); gegenueber `cb73ac02bd42` bewegen
// sich NUR `spiele showcase|wettessen|speed-schach 1|7|42` und `spieleBuehneDuell speed-schach 1|7|42`. Der Einzelblock als
// `BUEHNE-INHALT-ALT 35fd8a95e19f` (18 Zeilen, je Zeile der alte Wert) AUSSERHALB von GESAMT; WERTUNGSMODUS-ANDERS -> `e61a20af68eb`,
// WERTUNGSMODUS-HEUTE -> `c60fd628636c` (nur Showcase-/Wettessen-Zeilen); EIN-MASS-ALT rechnet mit einem Block und bleibt `452d4b4e64e0`.
// ZEITFAHREN-STRECKE (28.11., docs/design/zeitfahren-laenger-28-11.md): GESAMT `e27ce647f22b` (93, auf main mit Form-Regel v2 #1786);
// gegenueber `aaad43ff834a` bewegen sich NUR `spiele time-trial 1|7|42` und `spieleBahn time-trial 1|7|42` (lange Strecke x1,4,
// Startabstand 2,6). Die alte Strecke als `ZEITFAHREN-STRECKE-ALT 0fd5c9948bfe` (6 Zeilen, je Zeile der alte Wert) AUSSERHALB von GESAMT.
// EIN-MASS-ALT rechnet seine Zeitfahren-Zeilen auf der alten Strecke und bleibt `452d4b4e64e0`; WERTUNGSMODUS-ANDERS -> `0682b9ff9172`
// (nur die drei `time-trial/modus-anders`-Zeilen).
// KAMPF-ZIELWAHL TDM / MINI-DM (28.11., docs/design/kampf-tdm-minidm-28-11.md): GESAMT `aaad43ff834a` (93, auf main mit Basketball „defense“; Bau-Stand 11201a8564bf); gegenueber main `d815059dd80e`
// bewegen sich NUR `spiele tdm 1|7|42` und `disziplinProbe tdm`. `TDM-GEFECHT ef62259074e6` (vorher `4f5a6af94a46`); die alte Regel als
// `TDM-GEFECHT-ALT b24619940356` (7 Zeilen, je Zeile die alten Werte), das Mini-DM-FFA als `MINI-DM-FFA a05faa31770d` / `MINI-DM-FFA-ALT
// 52822fb92c43` (bit-gleich zum Motor davor) -- alles AUSSERHALB von GESAMT.
// WERTUNGSMODUS TEAM / SOLO (28.11., docs/design/wertungsmodus-team-solo-28-11.md): GESAMT bleibt `bcabd8088b9d` (93), weil der
// Motor ohne Umschlag die heutige Zuordnung rechnet. Der jeweils andere Modus der zehn Disziplinen mit beiden Modi steht als
// `WERTUNGSMODUS-ANDERS` (30 Zeilen `<d>/modus-anders <saat>`), der heute ungeschuetzte gebuchte Seitenstand der Auftritt-Buehnen,
// von Spurt und Climbing als `WERTUNGSMODUS-HEUTE` (18 Zeilen) -- beide AUSSERHALB von GESAMT.
// FOOTBALL-GOAL-LINE-STAND (30.11., docs/design/football-goalline-bau-30-11.md): zweites Football-Format (Umschlag `footballFormat`). Der Motor
// rechnet ohne Umschlag das Football-Spiel -- GESAMT bewegt sich nicht. Das Format steht als eigene Summe `FOOTBALL-GOALLINE` AUSSERHALB
// von GESAMT: je Saat `spieleFeldspiel football/goalline` (Team-Score) und `spieleFeldspiel football/goalline-solo` (Solo-Duelle).
// HOCKEY-SHOOTOUT (29.11., docs/design/hockey-shootout-bau-29-11.md): zweites Hockey-Format, je Saison aus dem Spielplan
// (Stempel seasonState.hockeyModus). Der Motor rechnet ohne Umschlag das Feldspiel -- GESAMT bewegt sich nicht. Der Shootout
// steht als eigene Summe `HOCKEY-SHOOTOUT` AUSSERHALB von GESAMT: je Saat `spieleFeldspiel hockey/shootout` (Team-Score) und
// `spieleFeldspiel hockey/shootout-solo` (Solo-Duelle) -- Seitenstand, Boxscore (Spielerwerte, Torwart) und Tore.
// BASKETBALL-DREIER-SHOOTOUT (29.11., docs/design/basketball-dreier-bau-29-11.md): zweites Basketball-Format. Der Motor rechnet ohne Umschlag
// das Feldspiel -- GESAMT bewegt sich nicht. Der Dreier-Shootout steht als eigene Summe `BASKETBALL-DREIER` AUSSERHALB von GESAMT: je Saat
// `spieleFeldspiel basketball/dreier` (Team-Score) und `spieleFeldspiel basketball/dreier-solo` (Solo-Duelle) -- Seitenstand, Boxscore
// (Spielerwerte) und Treffer-Punkte.
//
// GEWICHTHEBEN „DIE SCHICHT“ (29.11., docs/design/gewichtheben-schicht-bau-29-11.md): zweites Gewichtheben-Format (Sandsack-Schicht, Flag 10).
// Der Motor rechnet ohne Umschlag-Feld `gewichthebenFormat` die sechs Hantel-Duelle -- GESAMT bewegt sich nicht. Die Schicht steht als eigene
// Summe `GEWICHTHEBEN-SCHICHT` AUSSERHALB von GESAMT: je Saat `spieleBuehneHeben gewichtheben/schicht` (Team-Score = Silo-kg) und
// `.../schicht-solo` (Solo-Duelle, Slot gegen Slot) -- Seitenstand, Boxscore (Tragenoten), Silo-kg je Seite.
// GAST-RUECKFALL SYMMETRISCH (07.12., lib/resolve/gast-rueckfall.ts, docs/design/sonden-gast-symmetrie-07-12.md): GESAMT `f9631712c6ab` ->
// `651201f3ecfb` (93); es bewegen sich NUR TDM- und Spurt-Zeilen (46 Zeilen samt Schutzsummen TDM-*, SPIELZEIT-ALT, WERTUNGSMODUS-*).
// Die alte Regel als `GAST-RUECKFALL-ALT` (16 Zeilen `.../gast-alt`, je Zeile der alte Wert) AUSSERHALB von GESAMT.
// GESAMT-STAND (07.12., Basketball-Regel "rang", docs/design/basketball-rho-sym-07-12.md): `GESAMT 4d715e0e0437 (93)`; gegenueber
// `7149de1b9551` aendern sich NUR `spiele basketball 1|7|42` (-> ea7611d60e8f/2f88474265c5/6586a572f3c5). Die Regel "defense" steht als
// `BASKETBALL-RANG-ALT 636baebe474f` (drei Zeilen `spiele basketball/rang-alt <saat>`, die alten Werte) AUSSERHALB von GESAMT;
// SPIELZEIT-ALT bleibt `adac32a8d9b9` (Basketball-Zeilen dort unter basketballRang("aus")).
// GESAMT-STAND (29.11., Hockey-Rollen mit Pp-Runde, docs/design/hockey-rollen-bau-28-11.md): `GESAMT 14f05085891d (93)` auf main mit der
// Buehnen-Runde `04d6b45ae3ee`; es aendern sich NUR `spiele hockey 1|7|42` (-> 61abc6949cc7/0a5906b97aeb/90f40ebd443e), HOCKEY-ROLLEN-ALT bleibt.
// Davor (28.11., Hockey-Rollen ohne Rezept der Regel): `GESAMT e69419d0a7aa (93 Eintraege)` auf main mit der
// Kampf-Zielwahl (Bau-Stand ohne sie `9a65f32ea34d`); gegenueber `aaad43ff834a` bzw. `d815059dd80e` aendern sich NUR `spiele hockey 1|7|42` (-> cc44cfc67049/94edf9181845/4acd26d07cc8). Die Torwart-Regel vom 22.11. ohne
// Rollen steht als `HOCKEY-ROLLEN-ALT 9d5f54e16910` (drei Zeilen `spiele hockey/rollen-alt <saat>`, die alten Werte) AUSSERHALB von GESAMT.
// GESAMT-STAND (28.11., Basketball-Regel "defense", docs/design/basketball-bau-28-11.md): `GESAMT d815059dd80e (93 Eintraege)` (auf main mit Battlefield; Bau-Stand ac21cc36ea4f); gegenueber
// `bcabd8088b9d` aendern sich NUR `spiele basketball 1|7|42` (-> a62d94a20e86/27d3c5a79b5f/051918eb90a5). Die Regel "puste" (22.11.) steht als
// `BASKETBALL-DEFENSE-ALT b10903296381` (drei Zeilen `spiele basketball/defense-alt <saat>`, die alten Werte) AUSSERHALB von GESAMT.
// GESAMT-STAND (28.11., Wertung "Ein Mass", docs/design/wertung-ein-mass-28-11.md): `GESAMT bcabd8088b9d (93 Eintraege)`; die
// ersten 75 Zeilen sind byte-gleich zu `fe1dc086d68d`, dazu 18 Zeilen am Ende von GESAMT, die den GEBUCHTEN Seitenstand schuetzen
// (spieleBuehneDuell/Heben/Gauntlet, spieleBahn time-trial). Auf dem alten Motor ergaben dieselben 93 Zeilen `ac7d0eb8e26c`; die alte
// Regel steht als `EIN-MASS-ALT 452d4b4e64e0` (18 Zeilen `.../alt <saat>`, bit-gleich zum alten Motor) AUSSERHALB von GESAMT.
// GESAMT-STAND (22.11., Basketball-Puste, docs/design/basketball-puste-22-11.md): `GESAMT ea36f666cc71 (75 Eintraege)`;
// gegenueber `0310ec4a4e3d` aendern sich NUR die drei Zeilen `spiele basketball 1|7|42` (91a13edbaa37/9cae043e306d/8a75782eceaa ->
// 1dcbd995722b/4aa24b3936d0/0478707f7e77). Die alte Regel steht als `BASKETBALL-PUSTE-ALT 77aa7158ff0d` (drei Zeilen
// `spiele basketball/puste-alt <saat>`, die alten Werte) AUSSERHALB von GESAMT.
// GESAMT-STAND (22.11., Hockey-Torwart-Regel, docs/design/hockey-torwart-22-11.md): `GESAMT 0310ec4a4e3d (75 Eintraege)`;
// gegenueber `5b9acba4fe42` aendern sich NUR die drei Zeilen `spiele hockey 1|7|42` (c3d67a7dbb14/0af1d2c8ec69/d06c32d9bf5e ->
// 1e83d67c8161/86de5c3617bf/d7bf5303d471). Die alte Regel steht als `HOCKEY-TORWART-ALT cdc62aeea8e4` (drei Zeilen
// `spiele hockey/torwart-alt <saat>`, die alten Werte) AUSSERHALB von GESAMT.
// GESAMT-STAND (22.11., Battlefield Fuenf Punkte live, docs/design/battlefield-5punkte-22-11.md):
// `GESAMT 5b9acba4fe42 (75 Eintraege)`; gegenueber `eaafed96150e` aendert sich NUR die Zeile `spieleBattlefieldPod`
// (4424ef90cb0c -> 2271b1fad9a4): der Pod laeuft in der Motor-Vorgabe "domination5". Das alte Gefecht je Ort steht als
// `BATTLEFIELD-ORTE3 6413fbdc4641` (drei Zeilen `spieleBattlefieldPod/orte3 <saat>`, die erste ist der alte Wert) AUSSERHALB von GESAMT.
// GESAMT-STAND (18.11., Canyon live): `GESAMT eaafed96150e (75 Eintraege)`; gegenueber `d3a39030a3ef` aendern sich
// NUR die drei Zeilen `spiele climbing 1|7|42` (58b9222c223b/b2b7c6e4bfbc/d26ad5352068 -> 310b216c1cc8/727f3c3d16ef/
// 8f7923e36b5e, die frueheren `spiele climbing/canyon`-Zeilen aus #1633). `CLIMBING-STANDARD` traegt die alten drei.
// VORSTAND (18.11., Climbing "Ende erst, wenn alle oben sind", docs/design/arena-start-ende-figuren-18-11.md):
// `GESAMT d3a39030a3ef (75 Eintraege)`; gegenueber `ce8fcef66028` aendern sich NUR die drei Zeilen `spiele climbing 1|7|42`.
// VORSTAND (18.11., Basketball Runde 2 + Review-Fix-Stand #1562, docs/design/benchmark-basketball-17-11.md
// Abschnitt 7.9): `GESAMT ce8fcef66028 (75 Eintraege)`; gegenueber main mit #1562 (`38b176d7185b`) aendern sich NUR die
// drei Zeilen `spiele basketball 1|7|42`. Zwischenstaende: Runde 2 auf altem main `004f26374565`. Davor:
// VORSTAND (17.11., Basketball-Benchmark #1562 auf main): `GESAMT 38b176d7185b (75 Eintraege)`; gegenueber `97cccd6017fb`
// aendern sich NUR die drei Zeilen `spiele basketball 1|7|42`.
// VORSTAND (17.11., Staffel "ganze Runde, Puste wirkt" plus Review-Nachtrag, bewusste Wertungsaenderung,
// docs/design/vier-teams-staffel-battlefield-17-11.md Abschnitt 2 und 2.7): `GESAMT 97cccd6017fb (75 Eintraege)`;
// gegenueber dem Vorstand (`d09e10bb872c`, I-Spy V2) aendern sich genau die vier Staffel-Zeilen (spiele staffel
// 1/7/42, spieleBahnPod staffel), alle anderen 71 sind byte-gleich. Zwischenstand vor dem Review: `8bbc6ea215f6`
// (gegen ihn bewegt der Review-Nachtrag nur `spieleBahnPod staffel`, Pod-Rezept). Achtung: der Pod laeuft hier
// mit k = 6; k = 4/2 haelt tests/bahn-pod-vier-teams.test.ts. Davor:
// VORSTAND (17.11., I-Spy-Knack-Motor V2, docs/design/ispy-knacken-ortswahl-schubsen-17-11.md):
// `GESAMT d09e10bb872c (75 Eintraege)`; gegenueber dem Vorstand (`7c9257b4435c`, Kontakt im klassischen Spurt
// scharf) bewegen sich NUR die drei Zeilen `spiele i-spy 1|7|42`. Mit window.__arena.ispyMotor("alt") kommt
// wieder der Vorstand heraus.
// VORSTAND (17.11., vor I-Spy V2): `GESAMT 7c9257b4435c (75 Eintraege)` -- Kontakt im klassischen Spurt SCHARF
// (BAHN_ART.spurt.kontakt={stufe:3}, docs/design/kontakt-persoenlichkeit-16-11.md 6.5). Gegen den Stand davor
// bewegen sich NUR `spiele spurt 1` (d22c9e6244c2 -> 870e28b88ab3) und `spiele spurt 7` (3ee976267e5a ->
// 3732ee6cd899); `spiele spurt 42`, Hatz, HYROX, Takeshi und alle anderen 71 Zeilen sind gleich. Rueckweg:
// --kontakt-aus (alle Kontakt-Flags null) ergibt wieder `e80babacb68c`.
// VORHERIGER STAND (16.11., zweimal gelaufen, identisch): `GESAMT e80babacb68c (75 Eintraege)`. Davor,
// ohne die sechs Spurt-Zusatzformat-Eintraege: `GESAMT 0057e683fc3f (69 Eintraege)` -- die ersten 69
// Zeilen sind unveraendert, der alte Wert bleibt also als Praefix-Beleg pruefbar (die ersten 69
// Zeilen der Ausgabe diffen). Eine Motor-/Rezept-Aenderung, die diesen Wert absichtlich bewegt, nennt
// den neuen Wert im PR; eine reine Darstellungs-Aenderung darf ihn nicht bewegen. (Kein Test und keine
// CI-Stufe pinnt den Wert -- er wird per Hand vorher/nachher verglichen, s. unten.)
// Ausgabe: je Eintrag ein Kurz-Hash und ein Gesamt-Hash. Vorher/nachher vergleichen:
//   node scripts/pruefe-wertung-fingerabdruck.mjs > vorher.txt   (auf main)
//   node scripts/pruefe-wertung-fingerabdruck.mjs > nachher.txt  (auf dem Branch)
//   diff vorher.txt nachher.txt
// Laeuft mit leerer Kulissenliste UND mit der echten: beide Laeufe muessen gleich sein.
// --kulissen-effekt=aus (Oberflaechen-Effekte 08.11.): schaltet den Kulissen-Effekt fuer die ganze
// Messung ab (window.__arena.kulissePin("aus")). Damit muss der Gesamt-Hash wieder dem Stand vor
// dem Effekt entsprechen (Lauf auf main ohne Schalter == Lauf auf dem Branch mit
// --kulissen-effekt=aus) -- Beleg, dass Staerke 0 bit-identisch ist. Ohne den Schalter aendern
// sich gewollt genau die Tennis-Eintraege.
// --kontakt-flag (Kontakt-Schritt 0, 16.11., docs/design/kontakt-persoenlichkeit-16-11.md 6.5): setzt
// fuer ALLE Disziplinen `kontakt:{stufe:0}` (window.__arena.kontaktFlags) und gibt danach die Kontakt-
// Zaehler eines Spurt- und eines Takeshi-Rennens aus. In Schritt 0 hat das Flag keine Wirkung: GESAMT
// muss dem Lauf ohne Schalter gleichen. --kontakt-zwang=<typ> zwingt die Kontakt-Schicht auf einen
// Persoenlichkeitstyp (Kontrafaktik); das bewegt gewollt die Bahnen mit Rempler (Spurt, Takeshi).
// Seit 17.11. ist Spurt klassisch SCHARF (Engine-Standard spurt:{stufe:3}); --kontakt-flag setzt {stufe:0}
// deshalb nur fuer Disziplinen OHNE gesetztes Flag und laesst Spurt scharf.
// --kontakt-aus (17.11.): schaltet alle Kontakt-Flags ab (window.__arena.kontaktFlags({<d>:null})) -- der
// Rueckweg-Beleg: damit muss GESAMT wieder dem Stand vor dem Scharfschalten gleichen (e80babacb68c).
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// --soll-pruefen / --soll-schreiben (05.12., Effizienz-Umbau der CLAUDE.md): die Sollwerte stehen in
// data/generated/wertung-fingerabdruck-soll.json (GESAMT, alle Schutzsummen ausserhalb von GESAMT, alle Einzelzeilen).
// --soll-pruefen vergleicht den Lauf gegen die Datei (Exit 1 mit Liste der geaenderten Zeilen), --soll-schreiben schreibt sie neu.
// Nur ohne Sonderflags (--dauer-alt, --dauer-neu, --kontakt-*, --kulissen-effekt) sinnvoll; mit ihnen bricht das Skript ab.
const SOLL_DATEI = path.join(WURZEL, "data", "generated", "wertung-fingerabdruck-soll.json");
const SOLL_PRUEFEN = process.argv.slice(2).includes("--soll-pruefen");
const SOLL_SCHREIBEN = process.argv.slice(2).includes("--soll-schreiben");
const AUSGABE_ZEILEN = [];
if (SOLL_PRUEFEN || SOLL_SCHREIBEN) {
  const _log = console.log.bind(console);
  console.log = (...a) => { _log(...a); AUSGABE_ZEILEN.push(a.join(" ")); };
  if (process.argv.slice(2).some((a) => /^--(dauer-alt|dauer-neu|kontakt-|kulissen-effekt)/.test(a))) {
    console.error("FEHLER: --soll-pruefen/--soll-schreiben gelten nur ohne Sonderflags.");
    process.exit(2);
  }
}
function sollAusAusgabe(zeilen) {
  const soll = { gesamt: null, schutzsummen: {}, zeilen: {} };
  for (const z of zeilen) {
    let m;
    if ((m = /^GESAMT ([0-9a-f]{12}) \((\d+) Eintraege\)/.exec(z))) soll.gesamt = { hash: m[1], eintraege: Number(m[2]) };
    else if ((m = /^([A-Z][A-Z0-9-]+) ([0-9a-f]{12}) \((\d+) Eintraege, nicht in GESAMT\)/.exec(z))) soll.schutzsummen[m[1]] = { hash: m[2], eintraege: Number(m[3]) };
    else if ((m = /^([0-9a-f]{12})  (.+)$/.exec(z))) {
      let name = m[2], n = 2;
      while (name in soll.zeilen) name = `${m[2]} #${n++}`;
      soll.zeilen[name] = m[1];
    }
  }
  return soll;
}
function sollBehandeln() {
  const ist = sollAusAusgabe(AUSGABE_ZEILEN);
  if (!ist.gesamt) { console.error("FEHLER: keine GESAMT-Zeile in der Ausgabe."); process.exit(2); }
  if (SOLL_SCHREIBEN) {
    const datei = { _hinweis: "Sollwerte des Wertungs-Fingerabdrucks (node scripts/pruefe-wertung-fingerabdruck.mjs --node). Absichtlich neu schreiben mit --soll-schreiben und im PR die geaenderten Zeilen nennen.", ...ist };
    writeFileSync(SOLL_DATEI, JSON.stringify(datei, null, 2) + "\n");
    console.error(`Soll geschrieben: ${SOLL_DATEI} (GESAMT ${ist.gesamt.hash}, ${Object.keys(ist.zeilen).length} Zeilen, ${Object.keys(ist.schutzsummen).length} Schutzsummen)`);
    return 0;
  }
  if (!existsSync(SOLL_DATEI)) { console.error(`FEHLER: Soll-Datei fehlt: ${SOLL_DATEI}`); return 1; }
  const soll = JSON.parse(readFileSync(SOLL_DATEI, "utf8"));
  const abw = [];
  if (soll.gesamt?.hash !== ist.gesamt.hash || soll.gesamt?.eintraege !== ist.gesamt.eintraege) abw.push(`GESAMT: soll ${soll.gesamt?.hash} (${soll.gesamt?.eintraege}), ist ${ist.gesamt.hash} (${ist.gesamt.eintraege})`);
  for (const k of new Set([...Object.keys(soll.schutzsummen || {}), ...Object.keys(ist.schutzsummen)])) {
    const a = soll.schutzsummen?.[k], b = ist.schutzsummen[k];
    if (a?.hash !== b?.hash || a?.eintraege !== b?.eintraege) abw.push(`${k}: soll ${a?.hash ?? "-"} (${a?.eintraege ?? "-"}), ist ${b?.hash ?? "-"} (${b?.eintraege ?? "-"})`);
  }
  for (const k of new Set([...Object.keys(soll.zeilen || {}), ...Object.keys(ist.zeilen)])) {
    if (soll.zeilen?.[k] !== ist.zeilen[k]) abw.push(`Zeile ${k}: soll ${soll.zeilen?.[k] ?? "-"}, ist ${ist.zeilen[k] ?? "-"}`);
  }
  if (abw.length) {
    console.error(`FINGERABDRUCK WEICHT VOM SOLL AB (${abw.length}):\n  ` + abw.join("\n  "));
    console.error("Absichtliche Aenderung: --soll-schreiben und im PR die geaenderten Zeilen nennen.");
    return 1;
  }
  console.error(`Fingerabdruck gleich Soll (GESAMT ${ist.gesamt.hash}).`);
  return 0;
}
const SEITE = pathToFileURL(path.join(WURZEL, "public", "mockups", "battle-mode.html")).href;
const fest = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
const DISZIPLINEN = ["tdm", "mini-dm", "battlefield", "basketball", "football", "hockey", "gewichtheben", "showcase",
  "eiskunstlauf", "breaking", "wettessen", "speed-schach", "i-spy", "tennis", "fechten", "spurt", "time-trial",
  "climbing", "staffel", "takeshis-castle"];
const SAATEN = [1, 7, 42];
const KULISSEN_EFFEKT = process.argv.slice(2).find((a) => a.startsWith("--kulissen-effekt="))?.split("=")[1] ?? null;
const KONTAKT_FLAG = process.argv.slice(2).includes("--kontakt-flag");
// --node (Climbing-Canyon-Bau 18.11.): derselbe Abgleich ueber den Node-Motor (lib/battle/arena-node-motor.mjs,
// scripts/lib/node-arena-seite.mjs) statt Chromium -- ohne Browser und ohne Aufnahme-Sperre; der Node-Motor
// trifft die Chromium-Pruefsumme (s. docs/design/arena-start-ende-figuren-18-11.md).
const NODE = process.argv.slice(2).includes("--node");
// --dauer-alt (30.11., additiv): rechnet GESAMT mit dem Stand vor "Dauer nach Kadergroesse" (Messhebel `dauerBloecke("alt")`); Gegenprobe zu DAUER-ALT.
const DAUER_ALT = process.argv.slice(2).includes("--dauer-alt");
// --dauer-neu (01.12., additiv): rechnet GESAMT mit der Stufe "neu" (Stand vom 30.11., TDM ohne Serie); Gegenprobe: GESAMT = der Wert vor der TDM-Serie.
const DAUER_FEST = DAUER_ALT ? "alt" : process.argv.slice(2).includes("--dauer-neu") ? "neu" : null;
const KONTAKT_AUS = process.argv.slice(2).includes("--kontakt-aus");
const KONTAKT_ZWANG = process.argv.slice(2).find((a) => a.startsWith("--kontakt-zwang="))?.split("=")[1] ?? null;
if (KONTAKT_ZWANG !== null && !["draufgaenger", "opportunist", "duellant", "schleicher", "beschuetzer", "bollwerk"].includes(KONTAKT_ZWANG)) {
  // Tippfehler (z. B. "Bollwerk") wuerden sonst lautlos als "Zwang ohne Wirkung" durchlaufen.
  console.error(`FEHLER: unbekannter --kontakt-zwang=${KONTAKT_ZWANG}`);
  process.exit(2);
}

const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const vierKader = [v[0].heim, v[0].gast, v[1].heim, v[1].gast];
const vierTeams = [
  { name: v[0].heimName, kader: v[0].heim }, { name: v[0].gastName, kader: v[0].gast },
  { name: v[1].heimName, kader: v[1].heim }, { name: v[1].gastName, kader: v[1].gast },
];

// Einige Ergebnisse tragen Rueckverweise (z.B. `deckt`): Zyklen werden deterministisch markiert.
const sicher = (x) => { const auf = new WeakSet(); return JSON.stringify(x, (k, w) => {
  if (w && typeof w === "object") { if (auf.has(w)) return "[verweis]"; auf.add(w); }
  return w; }); };
const h = (x) => createHash("sha256").update(sicher(x)).digest("hex").slice(0, 12);
const browser = NODE ? null : await chromium.launch(existsSync(fest) ? { executablePath: fest } : {});
let nodeSeite = null;
try {
  let seite;
  if (NODE) {
    const { oeffneNodeSeite } = await import("./lib/node-arena-seite.mjs");
    seite = nodeSeite = await oeffneNodeSeite(process.env.OLY_MOCKUP_DIR ? path.resolve(process.env.OLY_MOCKUP_DIR) : path.join(WURZEL, "public", "mockups"));
  } else {
    seite = await browser.newPage();
    await seite.addInitScript(() => { window.AudioContext = undefined; });
    await seite.goto(SEITE);
    await seite.waitForFunction(() => window.__arena && window.__arena.spiele, null, { timeout: 60000 });
  }
  const ergebnis = await seite.evaluate(({ DISZIPLINEN, SAATEN, vierKader, vierTeams, KULISSEN_EFFEKT, KONTAKT_FLAG, KONTAKT_AUS, KONTAKT_ZWANG, DAUER_FEST }) => {
    const A = window.__arena;
    if (DAUER_FEST && A.dauerBloecke) A.dauerBloecke(DAUER_FEST);
    if (KULISSEN_EFFEKT) A.kulissePin(KULISSEN_EFFEKT);
    if (KONTAKT_AUS) A.kontaktFlags(Object.fromEntries(DISZIPLINEN.map((d) => [d, null])));
    if (KONTAKT_FLAG) {
      const schonGesetzt = A.kontaktFlags();
      A.kontaktFlags(Object.fromEntries(DISZIPLINEN.filter((d) => !schonGesetzt[d]).map((d) => [d, { stufe: 0 }])));
    }
    if (KONTAKT_ZWANG) A.kontaktPersZwang(KONTAKT_ZWANG);
    const aus = [];
    const probe = (name, f) => { try { aus.push([name, f()]); } catch (e) { aus.push([name, "FEHLER " + String(e)]); } };
    // SPIELZEIT-REGEL (30.11.): GESAMT rechnet Hockey, Basketball, Gewichtheben und Hatz in der gekuerzten Spielzeit (Motor-Vorgabe "kurz").
    // Jede geschuetzte Gruppe einer AELTEREN Regel (Torwart-alt, Puste-alt, Defense-alt, Rollen-alt, Ein-Mass-alt, Wertungsmodus-anders)
    // stammt aus der Zeit vor dem 30.11. und rechnet deshalb mit der alten Spielzeit -- so treffen ihre Zeilen weiter die frueheren Werte.
    const sz = (f) => { try { if (A.spielzeit) A.spielzeit("alt"); return f(); } finally { if (A.spielzeit) A.spielzeit(null); } };
    // SHOWCASE DOPPELBUEHNE (S2, 18.12., lib/resolve/showcase-regel.ts): GESAMT rechnet Showcase in der Doppelbuehne (Motor-Vorgabe). Jede geschuetzte Gruppe einer AELTEREN Regel (BUEHNE-INHALT-ALT, DAUER-ALT,
    // WERTUNGSMODUS-ANDERS/-HEUTE) stammt aus der Zeit vor dem 18.12. und rechnet ihre Showcase-Zeilen deshalb mit der alten Talentshow (Messhebel showcaseRegel("alt")): diese Gruppen bleiben bit-gleich.
    const scAlt = (f) => { try { if (A.showcaseRegel) A.showcaseRegel("alt"); return f(); } finally { if (A.showcaseRegel) A.showcaseRegel(null); } };
    for (const d of DISZIPLINEN) for (const s of SAATEN) probe(`spiele ${d} ${s}`, () => A.spiele(d, s));
    for (const d of ["tdm", "mini-dm", "battlefield"]) probe(`disziplinProbe ${d}`, () => A.disziplinProbe(d, { n: 6 }));
    for (const s of SAATEN) probe(`spieleArenaDomination ${s}`, () => A.spieleArenaDomination("battlefield", s, { jeSeite: 4 }));
    for (const bd of ["staffel", "takeshis-castle"]) probe(`spieleBahnPod ${bd}`, () => A.spieleBahnPod(bd, vierKader, "save:s1:md7:" + bd, null, { formSaat: "save:s1:md7:" + bd }));
    probe("spieleBattlefieldPod", () => A.spieleBattlefieldPod(vierTeams, "save:s1:md7:bf"));
    // Spurt-Zusatzformate (s. Kopfkommentar): Format ausdruecklich setzen, messen, im finally zuruecksetzen.
    for (const fmt of ["hatz", "hyrox"]) for (const s of SAATEN) probe(`spiele spurt/${fmt} ${s}`, () => {
      A.bahnFlags({ spurtFormat: fmt });
      try { return A.spiele("spurt", s); } finally { A.bahnFlags({ spurtFormat: "klassisch" }); }
    });
    // WERTUNGS-SEITEN (0b/0h, 28.11., docs/design/wertung-ein-mass-28-11.md): `spiele <d>` hasht nur das Protokoll und die
    // Spielerwerte, NICHT den Mannschaftsstand `seiten`, den die Buchung liest. Genau dort sassen die beiden Fehler (Fechten
    // buchte Treffer statt der gezeigten Bahnen, Zeitfahren die Zeitsumme statt der Punkte). Diese Zeilen schuetzen deshalb
    // die gebuchten Seitenstaende der betroffenen Einstiege; sie stehen ans ENDE von GESAMT (die ersten 75 Zeilen bleiben gleich).
    const seitenEintraege = [
      ...["fechten", "tennis", "speed-schach"].map((d) => [`spieleBuehneDuell ${d}`, (s) => A.spieleBuehneDuell(d, s)]),
      ["spieleBuehneHeben gewichtheben", (s) => A.spieleBuehneHeben("gewichtheben", s)],
      ["spieleBuehneGauntlet breaking", (s) => A.spieleBuehneGauntlet("breaking", s)],
      ["spieleBahn time-trial", (s) => A.spieleBahn("time-trial", s)],
    ];
    for (const [name, f] of seitenEintraege) for (const s of SAATEN) probe(`${name} ${s}`, () => f(s));
    // EIN MASS ALT (Rueckweg OLY_WERTUNG_EIN_MASS=alt): dieselben Zeilen mit der alten Regel (Fechten-Treffer + Prioritaet,
    // Tennis nach Vorsprung, Zeitfahren nach Zeitsumme, kg-Tiebreak, Breaking-HP-Zusatz) -- AUSSERHALB von GESAMT. Sie muessen
    // die Werte treffen, die dieselben Zeilen VOR der Aenderung hatten.
    // ZEITFAHREN-STRECKE (28.11.): ein nach der alten Ein-Mass-Regel gebuchter Spieltag liegt in einer Saison vor dem 28.11., also auf
    // der alten Strecke -- die Zeitfahren-Zeilen hier rechnen deshalb mit zeitfahrenStrecke("alt"); EIN-MASS-ALT bleibt 452d4b4e64e0.
    const einMassAlt = [];
    if (A.wertungEinMass) for (const [name, f] of seitenEintraege) for (const s of SAATEN) {
      try { A.wertungEinMass("alt"); if (A.zeitfahrenStrecke) A.zeitfahrenStrecke("alt"); if (A.buehneInhalt) A.buehneInhalt("alt"); A.dauerBloecke("alt"); if (A.spielzeit) A.spielzeit("alt"); einMassAlt.push([`${name}/alt ${s}`, f(s)]); }
      catch (e) { einMassAlt.push([`${name}/alt ${s}`, "FEHLER " + String(e)]); }
      finally { A.wertungEinMass(null); if (A.zeitfahrenStrecke) A.zeitfahrenStrecke(null); if (A.buehneInhalt) A.buehneInhalt(null); A.dauerBloecke(DAUER_FEST); if (A.spielzeit) A.spielzeit(null); }
    }
    const kontakt = (KONTAKT_FLAG || KONTAKT_ZWANG) ? {
      flags: Object.keys(A.kontaktFlags()).length,
      zwang: A.kontaktPersZwang(),
      zaehler: ["spurt", "takeshis-castle"].map((d) => { A.spiele(d, 7); return [d, A.kontaktZaehler()]; }),
    } : null;
    // CLIMBING IM ALTEN FORMAT "STANDARD" (Rueckweg seit Canyon live, 18.11., docs/design/climbing-canyon-live-18-11.md):
    // eigene Eintraege NACH allen anderen und AUSSERHALB von GESAMT; GESAMT rechnet Climbing im Live-Format Canyon.
    const standard = [];
    if (A.canyonParameter) for (const s of SAATEN) {
      try {
        A.bahnFlags({ climbingFormat: "standard" });
        standard.push([`spiele climbing/standard ${s}`, A.spiele("climbing", s)]);
      } catch (e) { standard.push([`spiele climbing/standard ${s}`, "FEHLER " + String(e)]); }
      finally { A.bahnFlags({ climbingFormat: null }); }
    }
    // BATTLEFIELD-POD IM ALTEN FORMAT "ORTE3" (Rueckweg seit Fuenf Punkte live, 22.11., docs/design/battlefield-5punkte-22-11.md):
    // eigene Eintraege AUSSERHALB von GESAMT; GESAMT rechnet den Pod in der Motor-Vorgabe "domination5". Die erste Zeile
    // hat dieselbe Saat wie die fruehere `spieleBattlefieldPod`-Zeile und muss deren alten Wert 4424ef90cb0c treffen.
    const orte3 = [];
    for (const saat of ["save:s1:md7:bf", "save:s1:md8:bf", "save:s2:md3:bf"]) {
      try { orte3.push([`spieleBattlefieldPod/orte3 ${saat}`, A.spieleBattlefieldPod(vierTeams, saat, null, { format: "orte3" })]); }
      catch (e) { orte3.push([`spieleBattlefieldPod/orte3 ${saat}`, "FEHLER " + String(e)]); }
    }
    // BATTLEFIELD-POD IM FORMAT "DOMINATION5" (Rueckweg seit Fuenf Punkte frei, 28.11., docs/design/battlefield-bau-28-11.md):
    // eigene Eintraege AUSSERHALB von GESAMT; GESAMT rechnet den Pod in der Motor-Vorgabe "domination5frei". Die erste Zeile
    // hat dieselbe Saat wie die `spieleBattlefieldPod`-Zeile und muss deren Wert vom 22.11. (2271b1fad9a4) treffen.
    const d5 = [];
    for (const saat of ["save:s1:md7:bf", "save:s1:md8:bf", "save:s2:md3:bf"]) {
      try { d5.push([`spieleBattlefieldPod/domination5 ${saat}`, A.spieleBattlefieldPod(vierTeams, saat, null, { format: "domination5" })]); }
      catch (e) { d5.push([`spieleBattlefieldPod/domination5 ${saat}`, "FEHLER " + String(e)]); }
    }
    // TDM-GEFECHT (21.11.): die Buchung rechnet TDM ueber spieleTdmGefecht() (tdmGefecht), NICHT ueber `spiele tdm`
    // (altes Echtzeit-Duell) -- ohne diese Zeilen war das produktive TDM vom Fingerabdruck ungeschuetzt. Eigene Summe
    // AUSSERHALB von GESAMT, damit GESAMT (75 Eintraege) vergleichbar bleibt.
    const tdmGefecht = [];
    if (A.spieleTdmGefecht) for (const s of SAATEN) {
      try { tdmGefecht.push([`spieleTdmGefecht ${s}`, A.spieleTdmGefecht("tdm", s)]); }
      catch (e) { tdmGefecht.push([`spieleTdmGefecht ${s}`, "FEHLER " + String(e)]); }
    }
    // HOCKEY MIT DER ALTEN TORWART-REGEL (Rueckweg seit Torwart-Balance, 22.11., docs/design/hockey-torwart-22-11.md):
    // eigene Eintraege AUSSERHALB von GESAMT; GESAMT rechnet Hockey mit der neuen Regel (Motor-Vorgabe). Die alte Regel
    // (PARADE pur, keine Puste unter Dauerfeuer, Gegentore voll) muss die frueheren `spiele hockey`-Zeilen treffen.
    const torwartAlt = [];
    if (A.hockeyTorwart) for (const s of SAATEN) {
      try { A.hockeyTorwart("alt"); torwartAlt.push([`spiele hockey/torwart-alt ${s}`, sz(() => A.spiele("hockey", s))]); }
      catch (e) { torwartAlt.push([`spiele hockey/torwart-alt ${s}`, "FEHLER " + String(e)]); }
      finally { A.hockeyTorwart(null); }
    }
    // BASKETBALL MIT DER ALTEN PUSTE-REGEL (Rueckweg seit Basketball-Puste, 22.11., docs/design/basketball-puste-22-11.md):
    // eigene Eintraege AUSSERHALB von GESAMT; GESAMT rechnet Basketball mit der neuen Regel (Motor-Vorgabe). Die alte Regel
    // (keine Puste, kein Beteiligungsboden) muss die frueheren `spiele basketball`-Zeilen treffen.
    const pusteAlt = [];
    if (A.basketballPuste) for (const s of SAATEN) {
      try { A.basketballPuste("alt"); pusteAlt.push([`spiele basketball/puste-alt ${s}`, sz(() => A.spiele("basketball", s))]); }
      catch (e) { pusteAlt.push([`spiele basketball/puste-alt ${s}`, "FEHLER " + String(e)]); }
      finally { A.basketballPuste(null); }
    }
    // BASKETBALL OHNE DEFENSE-REGEL (Rueckweg seit Basketball-Defense, 28.11., docs/design/basketball-bau-28-11.md): eigene
    // Eintraege AUSSERHALB von GESAMT; GESAMT rechnet Basketball mit der Regel "defense" (Motor-Vorgabe). Die Regel "puste"
    // (Stand 22.11.: Puste und Beteiligungsboden, ohne xStop/Rollen/Ballverlust-Arten) muss die frueheren `spiele basketball`-Zeilen treffen.
    const defenseAlt = [];
    if (A.basketballRegel) for (const s of SAATEN) {
      try { A.basketballRegel("puste"); defenseAlt.push([`spiele basketball/defense-alt ${s}`, sz(() => A.spiele("basketball", s))]); }
      catch (e) { defenseAlt.push([`spiele basketball/defense-alt ${s}`, "FEHLER " + String(e)]); }
      finally { A.basketballRegel(null); }
    }
    // BASKETBALL OHNE RANG-PAKET (Rueckweg seit Basketball-Regel "rang", 07.12., docs/design/basketball-rho-sym-07-12.md): eigene
    // Eintraege AUSSERHALB von GESAMT; GESAMT rechnet Basketball mit der Regel "rang" (Motor-Vorgabe). Die Regel "defense" (Stand 28.11.
    // mit der gekuerzten Spielzeit) muss die frueheren `spiele basketball`-Zeilen treffen (958c1504c74c/74bc5c503454/2129ca6a3ebe).
    const rangAlt = [];
    if (A.basketballRang) for (const s of SAATEN) {
      try { A.basketballRang("aus"); rangAlt.push([`spiele basketball/rang-alt ${s}`, A.spiele("basketball", s)]); }
      catch (e) { rangAlt.push([`spiele basketball/rang-alt ${s}`, "FEHLER " + String(e)]); }
      finally { A.basketballRang(null); }
    }
    // HOCKEY OHNE ROLLEN-REGEL (Rueckweg seit Hockey-Rollen, 28.11., docs/design/hockey-rollen-bau-28-11.md): eigene Eintraege
    // AUSSERHALB von GESAMT; GESAMT rechnet Hockey mit der Regel "rollen" (Motor-Vorgabe). Die Torwart-Regel vom 22.11. ohne
    // Rollen (kein xGV, keine erwarteten Vorlagen, kein Rollen-Verhalten) muss die frueheren `spiele hockey`-Zeilen treffen.
    const rollenAlt = [];
    if (A.hockeyRollen) for (const s of SAATEN) {
      try { A.hockeyRollen("alt"); rollenAlt.push([`spiele hockey/rollen-alt ${s}`, sz(() => A.spiele("hockey", s))]); }
      catch (e) { rollenAlt.push([`spiele hockey/rollen-alt ${s}`, "FEHLER " + String(e)]); }
      finally { A.hockeyRollen(null); }
    }
    // HOCKEY-SHOOTOUT (29.11.): eigene Eintraege AUSSERHALB von GESAMT (s. Kopf). Messhebel `hockeyModus`, danach zurueck (null).
    const shootout = [];
    if (A.hockeyModus) for (const s of SAATEN) for (const [name, m] of [["shootout", "shootout"], ["shootout-solo", { wertung: "solo" }]]) {
      try { A.hockeyModus(m); shootout.push([`spieleFeldspiel hockey/${name} ${s}`, A.spieleFeldspiel("hockey", s)]); }
      catch (e) { shootout.push([`spieleFeldspiel hockey/${name} ${s}`, "FEHLER " + String(e)]); }
      finally { A.hockeyModus(null); }
    }
    // BASKETBALL-DREIER-SHOOTOUT (29.11.): eigene Eintraege AUSSERHALB von GESAMT (s. Kopf). Messhebel `basketballFormat`, danach zurueck (null).
    const dreier = [];
    if (A.basketballFormat) for (const s of SAATEN) for (const [name, m] of [["dreier", "dreier"], ["dreier-solo", { wertung: "solo" }]]) {
      try { A.basketballFormat(m); dreier.push([`spieleFeldspiel basketball/${name} ${s}`, A.spieleFeldspiel("basketball", s)]); }
      catch (e) { dreier.push([`spieleFeldspiel basketball/${name} ${s}`, "FEHLER " + String(e)]); }
      finally { A.basketballFormat(null); }
    }
    // GEWICHTHEBEN „DIE SCHICHT“ (29.11.): eigene Eintraege AUSSERHALB von GESAMT (s. Kopf). Messhebel `gewichthebenFormat`, danach zurueck (null).
    const schicht = [];
    if (A.gewichthebenFormat) for (const s of SAATEN) for (const [name, m] of [["schicht", { wertung: "team" }], ["schicht-solo", { wertung: "solo" }]]) {
      try { A.gewichthebenFormat(m); schicht.push([`spieleBuehneHeben gewichtheben/${name} ${s}`, A.spieleBuehneHeben("gewichtheben", s)]); }
      catch (e) { schicht.push([`spieleBuehneHeben gewichtheben/${name} ${s}`, "FEHLER " + String(e)]); }
      finally { A.gewichthebenFormat(null); }
    }
    // FOOTBALL-GOAL-LINE-STAND (30.11.): eigene Eintraege AUSSERHALB von GESAMT (s. Kopf). Messhebel `footballFormat`, danach zurueck (null).
    const goalline = [];
    if (A.footballFormat) for (const s of SAATEN) for (const [name, m] of [["goalline", "goalline"], ["goalline-solo", { wertung: "solo" }]]) {
      try { A.footballFormat(m); goalline.push([`spieleFeldspiel football/${name} ${s}`, A.spieleFeldspiel("football", s)]); }
      catch (e) { goalline.push([`spieleFeldspiel football/${name} ${s}`, "FEHLER " + String(e)]); }
      finally { A.footballFormat(null); }
    }
    // BREAKING IM ALTEN FORMAT "GAUNTLET" (Rueckweg seit Tag-Team, 22.11., docs/design/breaking-tagteam-22-11.md): eigene Eintraege
    // AUSSERHALB von GESAMT; GESAMT rechnet Breaking im Tag-Team (Motor-Vorgabe). Der Gauntlet (Slot 1 gegen Slot 1, Sieger bleibt
    // stehen) muss die frueheren `spiele breaking`-Zeilen bitgleich treffen.
    const gauntletAlt = [];
    if (A.breakingFormat) for (const s of SAATEN) {
      // DAUER BREAKING/I-SPY (01.12.): der alte Gauntlet (eine Kette, HP 400) rechnet mit dauerBloecke("neu") -- Stand vor "neu2"; die Summe bleibt 031655024229.
      try { A.breakingFormat("gauntlet"); A.dauerBloecke("neu"); gauntletAlt.push([`spiele breaking/gauntlet ${s}`, A.spiele("breaking", s)]); }
      catch (e) { gauntletAlt.push([`spiele breaking/gauntlet ${s}`, "FEHLER " + String(e)]); }
      finally { A.breakingFormat(null); A.dauerBloecke(DAUER_FEST); }
    }
    // DAUER BREAKING/I-SPY (01.12., docs/design/dauer-breaking-ispy-01-12.md): der Gauntlet unter "neu2" (zwei Ketten, HP 450) als eigene Summe
    // AUSSERHALB von GESAMT; GESAMT rechnet Breaking im Tag-Team.
    const gauntletNeu2 = [];
    if (A.breakingFormat) for (const s of SAATEN) {
      try { A.breakingFormat("gauntlet"); A.dauerBloecke("neu2"); gauntletNeu2.push([`spiele breaking/gauntlet-neu2 ${s}`, A.spiele("breaking", s)]); }
      catch (e) { gauntletNeu2.push([`spiele breaking/gauntlet-neu2 ${s}`, "FEHLER " + String(e)]); }
      finally { A.breakingFormat(null); A.dauerBloecke(DAUER_FEST); }
    }
    // WERTUNGSMODUS TEAM / SOLO (28.11., docs/design/wertungsmodus-team-solo-28-11.md): GESAMT rechnet die HEUTIGE Zuordnung
    // (Motor-Vorgabe ohne Umschlag). Fuer jede Disziplin mit beiden Modi der GEBUCHTE Seitenstand im jeweils ANDEREN Modus
    // (Hebel `wertungsModus("anders")`) als eigene Summe `WERTUNGSMODUS-ANDERS` AUSSERHALB von GESAMT; dazu `WERTUNGSMODUS-HEUTE`
    // fuer die Einstiege, deren gebuchter Seitenstand GESAMT bisher nicht schuetzt (Auftritt-Buehnen, Spurt, Climbing), ebenfalls
    // ausserhalb. Ueber den produktiven Einstieg je Chassis, genau wie die Buchung.
    const wmEinstieg = (d) => (["spurt", "climbing", "time-trial"].includes(d) ? A.spieleBahn
      : d === "gewichtheben" ? A.spieleBuehneHeben : ["tennis", "fechten"].includes(d) ? A.spieleBuehneDuell : A.spieleBuehneAuftritt);
    const WM_BEIDE = ["gewichtheben", "tennis", "fechten", "showcase", "eiskunstlauf", "wettessen", "i-spy", "spurt", "climbing", "time-trial"];
    const wmAnders = [], wmHeute = [];
    if (A.wertungsModus) {
      for (const d of WM_BEIDE) for (const s of SAATEN) {
        try { A.wertungsModus("anders"); A.dauerBloecke("alt"); wmAnders.push([`${d}/modus-anders ${s}`, sz(() => (d === "showcase" ? scAlt : (g) => g())(() => wmEinstieg(d)(d, s)))]); }
        catch (e) { wmAnders.push([`${d}/modus-anders ${s}`, "FEHLER " + String(e)]); }
        finally { A.wertungsModus(null); A.dauerBloecke(DAUER_FEST); }
      }
      for (const d of ["showcase", "eiskunstlauf", "wettessen", "i-spy", "spurt", "climbing"]) for (const s of SAATEN) {
        try { A.dauerBloecke("alt"); wmHeute.push([`${d}/modus-heute ${s}`, (d === "showcase" ? scAlt : (g) => g())(() => wmEinstieg(d)(d, s))]); }
        catch (e) { wmHeute.push([`${d}/modus-heute ${s}`, "FEHLER " + String(e)]); }
        finally { A.dauerBloecke(DAUER_FEST); }
      }
    }
    // KAMPF-ZIELWAHL (28.11., docs/design/kampf-tdm-minidm-28-11.md): TDM-GEFECHT rechnet die neue Regel (Motor-Vorgabe). Die alte
    // Regel (Ziel gleichverteilt, keine Orte) als `TDM-GEFECHT-ALT` -- muss die frueheren `spieleTdmGefecht`-Zeilen treffen. Dazu
    // erstmals das gebuchte Mini-DM-FFA (`miniDmFfaEvent`, vier Teams, k=4 und k=6): `MINI-DM-FFA` (neue Regel) und `MINI-DM-FFA-ALT`
    // (alte Regel) -- alles AUSSERHALB von GESAMT und als LETZTES gerechnet (`spiele mini-dm`/`disziplinProbe mini-dm` rechnen das alte 4-gegen-4).
    const tdmGefechtAlt = [], miniDmFfa = [], miniDmFfaAlt = [], miniDmFfaEinzel = [];
    if (A.kampfRegel) {
      for (const s of SAATEN) {
        try { A.kampfRegel("alt"); tdmGefechtAlt.push([`spieleTdmGefecht/alt ${s}`, A.spieleTdmGefecht("tdm", s)]); }
        catch (e) { tdmGefechtAlt.push([`spieleTdmGefecht/alt ${s}`, "FEHLER " + String(e)]); }
        finally { A.kampfRegel(null); }
      }
      // Die TDM-Zeilen in GESAMT (`spiele tdm`, `disziplinProbe tdm`) laufen ueber build(), dessen TDM-Zweig dasselbe Gefecht
      // abspielt -- sie bewegen sich mit der neuen Regel; mit der alten muessen sie die frueheren GESAMT-Zeilen treffen.
      for (const s of SAATEN) {
        try { A.kampfRegel("alt"); tdmGefechtAlt.push([`spiele tdm/alt ${s}`, A.spiele("tdm", s)]); }
        catch (e) { tdmGefechtAlt.push([`spiele tdm/alt ${s}`, "FEHLER " + String(e)]); }
        finally { A.kampfRegel(null); }
      }
      try { A.kampfRegel("alt"); tdmGefechtAlt.push(["disziplinProbe tdm/alt", A.disziplinProbe("tdm", { n: 6 })]); }
      catch (e) { tdmGefechtAlt.push(["disziplinProbe tdm/alt", "FEHLER " + String(e)]); }
      finally { A.kampfRegel(null); }
      const mdffa = (s, k) => A.miniDmFfaEvent(vierKader, s, null, { k });
      for (const k of [4, 6]) for (const s of SAATEN) {
        try { miniDmFfa.push([`miniDmFfaEvent k${k} ${s}`, mdffa(s, k)]); }
        catch (e) { miniDmFfa.push([`miniDmFfaEvent k${k} ${s}`, "FEHLER " + String(e)]); }
        try { A.kampfRegel("alt"); miniDmFfaAlt.push([`miniDmFfaEvent/alt k${k} ${s}`, mdffa(s, k)]); }
        catch (e) { miniDmFfaAlt.push([`miniDmFfaEvent/alt k${k} ${s}`, "FEHLER " + String(e)]); }
        finally { A.kampfRegel(null); }
        // DAUER-REGEL "neu2" (01.12., docs/design/dauer-minidm-01-12.md): `MINI-DM-FFA` rechnet seitdem die langen Rollenrunden mit Finale (Motor-Vorgabe).
        // Der Stand davor (Stufe "neu"/"alt", kurze Runden, kein Finale, Rueckweg OLY_DAUER_REGEL=neu) als `MINI-DM-FFA-EINZEL`: jede Zeile muss ihren frueheren Wert treffen.
        if (A.dauerBloecke) {
          try { A.dauerBloecke("neu"); miniDmFfaEinzel.push([`miniDmFfaEvent/einzel k${k} ${s}`, mdffa(s, k)]); }
          catch (e) { miniDmFfaEinzel.push([`miniDmFfaEvent/einzel k${k} ${s}`, "FEHLER " + String(e)]); }
          finally { A.dauerBloecke(DAUER_FEST); }
        }
      }
    }
    // ZEITFAHREN-STRECKE (28.11., docs/design/zeitfahren-laenger-28-11.md): GESAMT rechnet die lange Strecke (Motor-Vorgabe "lang").
    // Die alte Strecke (Rueckweg OLY_ZEITFAHREN_STRECKE=alt) als `ZEITFAHREN-STRECKE-ALT` AUSSERHALB von GESAMT -- die sechs Zeilen
    // muessen die frueheren GESAMT-Zeilen `spiele time-trial 1|7|42` und `spieleBahn time-trial 1|7|42` treffen.
    const streckeAlt = [];
    if (A.zeitfahrenStrecke) {
      for (const [name, f] of [["spiele time-trial", (s) => A.spiele("time-trial", s)], ["spieleBahn time-trial", (s) => A.spieleBahn("time-trial", s)]]) {
        for (const s of SAATEN) {
          try { A.zeitfahrenStrecke("alt"); streckeAlt.push([`${name}/strecke-alt ${s}`, f(s)]); }
          catch (e) { streckeAlt.push([`${name}/strecke-alt ${s}`, "FEHLER " + String(e)]); }
          finally { A.zeitfahrenStrecke(null); }
        }
      }
    }
    // BAHN-KONTAKT (13.12., H4b, lib/resolve/bahn-kontakt.ts): die Motor-Vorgabe ohne Umschlag bleibt "alt" (GESAMT unveraendert, bit-gleich);
    // die neue Regel (Begegnung, Rausschub, Sturz, Support im Zeitfahren) als `BAHN-KONTAKT-NEU` AUSSERHALB von GESAMT -- sechs Zeilen.
    const kontaktNeu = [];
    if (A.bahnKontakt) {
      for (const [name, f] of [["spiele time-trial", (s) => A.spiele("time-trial", s)], ["spieleBahn time-trial", (s) => A.spieleBahn("time-trial", s)]]) {
        for (const s of SAATEN) {
          try { A.bahnKontakt("neu"); kontaktNeu.push([`${name}/kontakt-neu ${s}`, f(s)]); }
          catch (e) { kontaktNeu.push([`${name}/kontakt-neu ${s}`, "FEHLER " + String(e)]); }
          finally { A.bahnKontakt(null); }
        }
      }
    }
    // ZEITFAHREN-DICHT (14.12., docs/design/zeitfahren-startabstand-14-12.md): Startabstand 2,75 s statt 3,0 s. GESAMT rechnet weiter die Motor-Vorgabe "lang"
    // (bit-gleich); die dichte Startfolge, zusammen mit der Kontakt-Regel "neu" (so fahren neue Saisons), als `ZEITFAHREN-DICHT` AUSSERHALB von GESAMT -- sechs Zeilen.
    const streckeDicht = [];
    if (A.zeitfahrenStrecke) {
      for (const [name, f] of [["spiele time-trial", (s) => A.spiele("time-trial", s)], ["spieleBahn time-trial", (s) => A.spieleBahn("time-trial", s)]]) {
        for (const s of SAATEN) {
          try { A.zeitfahrenStrecke("dicht"); if (A.bahnKontakt) A.bahnKontakt("neu"); streckeDicht.push([`${name}/strecke-dicht ${s}`, f(s)]); }
          catch (e) { streckeDicht.push([`${name}/strecke-dicht ${s}`, "FEHLER " + String(e)]); }
          finally { A.zeitfahrenStrecke(null); if (A.bahnKontakt) A.bahnKontakt(null); }
        }
      }
    }
    // ZEITFAHREN-STRECKENTYP (14.12., arena-engine/61-11, docs/design/zeitfahren-streckentypen-14-12.md): GESAMT rechnet die Klassik-Strecke
    // (Motor-Vorgabe ohne Umschlag). Flach, Bergig, Kopfstein, Dirt als `ZEITFAHREN-TYP` AUSSERHALB von GESAMT -- zwoelf Zeilen.
    const zeitfahrenTyp = [];
    if (A.zeitfahrenTyp) {
      for (const typ of ["flach", "bergig", "kopfstein", "dirt"]) {
        for (const s of SAATEN) {
          try { A.zeitfahrenTyp(typ); zeitfahrenTyp.push([`spieleBahn time-trial/typ-${typ} ${s}`, A.spieleBahn("time-trial", s)]); }
          catch (e) { zeitfahrenTyp.push([`spieleBahn time-trial/typ-${typ} ${s}`, "FEHLER " + String(e)]); }
          finally { A.zeitfahrenTyp(null); }
        }
      }
    }
    // ZEITFAHREN-RUNDFAHRT (14.12., R1, arena-engine/61-12, docs/design/zeitfahren-rundfahrt-14-12.md): GESAMT rechnet das einzelne Zeitfahren (kein Umschlag).
    // Eine Rundfahrt (Kopfstein-Feld, Zeitfahren flach, Bergig-Feld) als `ZEITFAHREN-RUNDFAHRT` AUSSERHALB von GESAMT -- drei Zeilen.
    const rundfahrt = [];
    if (A.zeitfahrenRundfahrt) {
      const satz = [{ art: "feld", typ: "kopfstein", gebiet: "moorwald" }, { art: "zeitfahren", typ: "flach", gebiet: "frostpass" }, { art: "feld", typ: "bergig", gebiet: "wuestenpfad" }];
      for (const s of SAATEN) {
        try { A.zeitfahrenRundfahrt(satz); rundfahrt.push([`spieleBahn time-trial/rundfahrt ${s}`, A.spieleBahn("time-trial", s)]); }
        catch (e) { rundfahrt.push([`spieleBahn time-trial/rundfahrt ${s}`, "FEHLER " + String(e)]); }
        finally { A.zeitfahrenRundfahrt(null); }
      }
    }
    // TAKESHI-KURS (29.11., docs/design/spieldauer-runde2-29-11.md): GESAMT rechnet den langen Kurs (Motor-Vorgabe "lang"). Der
    // Grundkurs (Rueckweg OLY_TAKESHI_KURS=alt) als `TAKESHI-KURS-ALT` AUSSERHALB von GESAMT -- die vier Zeilen muessen die frueheren
    // GESAMT-Zeilen `spiele takeshis-castle 1|7|42` und `spieleBahnPod takeshis-castle` treffen.
    const kursAlt = [];
    if (A.takeshiKurs) {
      for (const s of SAATEN) {
        try { A.takeshiKurs("alt"); kursAlt.push([`spiele takeshis-castle/kurs-alt ${s}`, A.spiele("takeshis-castle", s)]); }
        catch (e) { kursAlt.push([`spiele takeshis-castle/kurs-alt ${s}`, "FEHLER " + String(e)]); }
        finally { A.takeshiKurs(null); }
      }
      try { A.takeshiKurs("alt"); kursAlt.push(["spieleBahnPod takeshis-castle/kurs-alt", A.spieleBahnPod("takeshis-castle", vierKader, "save:s1:md7:takeshis-castle", null, { formSaat: "save:s1:md7:takeshis-castle" })]); }
      catch (e) { kursAlt.push(["spieleBahnPod takeshis-castle/kurs-alt", "FEHLER " + String(e)]); }
      finally { A.takeshiKurs(null); }
    }
    // TAKESHI-KURS WEIT (30.11., docs/design/takeshi-langer-kurs-30-11.md): GESAMT rechnet seitdem den Kurs weit (Motor-Vorgabe). Der Kurs
    // vom 29.11. (1,7, 24 Fallen; Rueckweg OLY_TAKESHI_KURS=lang) als `TAKESHI-KURS-LANG` AUSSERHALB von GESAMT -- die vier Zeilen muessen
    // die GESAMT-Zeilen `spiele takeshis-castle 1|7|42` und `spieleBahnPod takeshis-castle` von main (29.11.) treffen.
    const kursLang = [];
    if (A.takeshiKurs) {
      for (const s of SAATEN) {
        try { A.takeshiKurs("lang"); kursLang.push([`spiele takeshis-castle/kurs-lang ${s}`, A.spiele("takeshis-castle", s)]); }
        catch (e) { kursLang.push([`spiele takeshis-castle/kurs-lang ${s}`, "FEHLER " + String(e)]); }
        finally { A.takeshiKurs(null); }
      }
      try { A.takeshiKurs("lang"); kursLang.push(["spieleBahnPod takeshis-castle/kurs-lang", A.spieleBahnPod("takeshis-castle", vierKader, "save:s1:md7:takeshis-castle", null, { formSaat: "save:s1:md7:takeshis-castle" })]); }
      catch (e) { kursLang.push(["spieleBahnPod takeshis-castle/kurs-lang", "FEHLER " + String(e)]); }
      finally { A.takeshiKurs(null); }
    }
    // CLIMBING-ROUTE (30.11., docs/design/climbing-lange-route-30-11.md): GESAMT rechnet Climbing auf der langen Route (Motor-Vorgabe
    // "lang"). Die eine Canyon-Wand (Rueckweg OLY_CLIMBING_ROUTE=kurz) als `CLIMBING-ROUTE-KURZ` AUSSERHALB von GESAMT -- die drei Zeilen
    // muessen die frueheren GESAMT-Zeilen `spiele climbing 1|7|42` (310b216c1cc8/727f3c3d16ef/8f7923e36b5e) treffen.
    const routeKurz = [];
    if (A.climbingRoute) {
      for (const s of SAATEN) {
        try { A.climbingRoute("kurz"); routeKurz.push([`spiele climbing/route-kurz ${s}`, A.spiele("climbing", s)]); }
        catch (e) { routeKurz.push([`spiele climbing/route-kurz ${s}`, "FEHLER " + String(e)]); }
        finally { A.climbingRoute(null); }
      }
    }
    // BUEHNE MEHR INHALT (29.11., docs/design/buehne-mehr-inhalt-29-11.md): GESAMT rechnet Showcase, Wettessen und Speed-Schach mit
    // drei Runden / Gaengen / Partien (Motor-Vorgabe "neu"). Der Einzelblock (Rueckweg OLY_<DISZI>_FORMAT=alt) als `BUEHNE-INHALT-ALT`
    // AUSSERHALB von GESAMT -- die 18 Zeilen muessen die frueheren Werte treffen (`spiele <d>`, `spieleBuehneDuell speed-schach`,
    // `<d>/modus-heute`).
    const inhaltAlt = [];
    if (A.buehneInhalt) {
      const zeilen = [
        ...["showcase", "wettessen", "speed-schach"].map((d) => [`spiele ${d}`, (s) => A.spiele(d, s)]),
        ["spieleBuehneDuell speed-schach", (s) => A.spieleBuehneDuell("speed-schach", s)],
        ...["showcase", "wettessen"].map((d) => [`${d}/modus-heute`, (s) => A.spieleBuehneAuftritt(d, s)]),
      ];
      for (const [name, f] of zeilen) for (const s of SAATEN) {
        try { A.buehneInhalt("alt"); inhaltAlt.push([`${name}/inhalt-alt ${s}`, name.includes("showcase") ? scAlt(() => f(s)) : f(s)]); }
        catch (e) { inhaltAlt.push([`${name}/inhalt-alt ${s}`, "FEHLER " + String(e)]); }
        finally { A.buehneInhalt(null); }
      }
    }
    // SPIELZEIT-REGEL (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md): GESAMT rechnet die gekuerzte Spielzeit (Motor-Vorgabe "kurz").
    // Die alte Spielzeit (Rueckweg OLY_SPIELZEIT=alt) als `SPIELZEIT-ALT` AUSSERHALB von GESAMT -- die Zeilen muessen die frueheren
    // GESAMT-Zeilen (`spiele hockey|basketball|gewichtheben 1|7|42`, `spiele spurt/hatz`, `spieleBuehneHeben gewichtheben`) treffen.
    // BASKETBALL (07.12., Regel "rang"): die Basketball-Zeilen rechnen mit basketballRang("aus"), also die echte Altkombination
    // "defense" plus alte Spielzeit (a62d94a20e86/27d3c5a79b5f/051918eb90a5); "rang" mit alter Spielzeit entsteht nur ueber eine Notbremse.
    const spielzeitAlt = [];
    if (A.spielzeit) {
      const ohneRang = (f) => { if (!A.basketballRang) return f(); A.basketballRang("aus"); try { return f(); } finally { A.basketballRang(null); } };
      const zeilen = [
        ...["hockey", "basketball", "gewichtheben"].map((d) => [`spiele ${d}`, (s) => (d === "basketball" ? ohneRang(() => A.spiele(d, s)) : A.spiele(d, s))]),
        ["spiele spurt/hatz", (s) => { A.bahnFlags({ spurtFormat: "hatz" }); try { return A.spiele("spurt", s); } finally { A.bahnFlags({ spurtFormat: "klassisch" }); } }],
        ["spieleBuehneHeben gewichtheben", (s) => A.spieleBuehneHeben("gewichtheben", s)],
      ];
      for (const [name, f] of zeilen) for (const s of SAATEN) {
        try { spielzeitAlt.push([`${name}/spielzeit-alt ${s}`, sz(() => f(s))]); }
        catch (e) { spielzeitAlt.push([`${name}/spielzeit-alt ${s}`, "FEHLER " + String(e)]); }
      }
    }
    // DAUER NACH KADERGROESSE (30.11., docs/design/dauer-nach-kadergroesse-30-11.md): GESAMT rechnet Showcase, Speed-Schach, Eiskunstlauf,
    // Fechten und Tennis mit den Bloecken nach k (bei k=6 der Standard-Einstiege). Der Stand davor (Rueckweg OLY_DAUER_REGEL=alt) als
    // `DAUER-ALT` AUSSERHALB von GESAMT: dieselben Einstiege mit dauerBloecke("alt").
    const dauerAlt = [];
    if (A.dauerBloecke) {
      const zeilen = [
        ...["showcase", "speed-schach", "eiskunstlauf", "fechten", "tennis"].map((d) => [`spiele ${d}`, (s) => A.spiele(d, s)]),
        ...["fechten", "tennis", "speed-schach"].map((d) => [`spieleBuehneDuell ${d}`, (s) => A.spieleBuehneDuell(d, s)]),
        ...["showcase", "eiskunstlauf"].map((d) => [`spieleBuehneAuftritt ${d}`, (s) => A.spieleBuehneAuftritt(d, s)]),
      ];
      for (const [name, f] of zeilen) for (const s of SAATEN) {
        try { A.dauerBloecke("alt"); dauerAlt.push([`${name}/dauer-alt ${s}`, name.includes("showcase") ? scAlt(() => f(s)) : f(s)]); }
        catch (e) { dauerAlt.push([`${name}/dauer-alt ${s}`, "FEHLER " + String(e)]); }
        finally { A.dauerBloecke(DAUER_FEST); }
      }
    }
    // DAUER BREAKING/I-SPY (01.12.): Breaking (Tag-Team) und I-Spy mit dem Stand vor "neu2" (Regel "neu"): ein Kampf mit HP-Basis 200, eine Halle mit
    // 32 Zuegen. `DAUER-NEU` AUSSERHALB von GESAMT; GESAMT rechnet beide mit "neu2".
    const dauerNeu = [];
    if (A.dauerBloecke) {
      const zeilen = [["spiele breaking", (s) => A.spiele("breaking", s)], ["spieleBuehneGauntlet breaking", (s) => A.spieleBuehneGauntlet("breaking", s)], ["spiele i-spy", (s) => A.spiele("i-spy", s)]];
      for (const [name, f] of zeilen) for (const s of SAATEN) {
        try { A.dauerBloecke("neu"); dauerNeu.push([`${name}/dauer-neu ${s}`, f(s)]); }
        catch (e) { dauerNeu.push([`${name}/dauer-neu ${s}`, "FEHLER " + String(e)]); }
        finally { A.dauerBloecke(DAUER_FEST); }
      }
    }
    // BEST OF 3 (01.12., docs/design/dauer-tdm-minidm-01-12.md): GESAMT rechnet TDM als Serie aus drei Gefechten (Stufe "neu2", Motor-Vorgabe); `TDM-GEFECHT` ist
    // seitdem ebenfalls die Serie. Der Stand davor (Stufe "neu"/"alt", EIN Gefecht, Rueckweg OLY_DAUER_REGEL=neu) als `TDM-EINZEL` AUSSERHALB von GESAMT:
    // `spieleTdmGefecht`, `spiele tdm` und `disziplinProbe tdm` mit dauerBloecke("neu"); jede Zeile muss ihren frueheren Wert treffen.
    const tdmEinzel = [];
    if (A.dauerBloecke && A.spieleTdmGefecht) {
      for (const s of SAATEN) {
        try { A.dauerBloecke("neu"); A.tdmFormat?.("serie"); tdmEinzel.push([`spieleTdmGefecht/einzel ${s}`, A.spieleTdmGefecht("tdm", s)]); }
        catch (e) { tdmEinzel.push([`spieleTdmGefecht/einzel ${s}`, "FEHLER " + String(e)]); }
        finally { A.dauerBloecke(DAUER_FEST); A.tdmFormat?.(null); }
      }
      for (const s of SAATEN) {
        try { A.dauerBloecke("neu"); A.tdmFormat?.("serie"); tdmEinzel.push([`spiele tdm/einzel ${s}`, A.spiele("tdm", s)]); }
        catch (e) { tdmEinzel.push([`spiele tdm/einzel ${s}`, "FEHLER " + String(e)]); }
        finally { A.dauerBloecke(DAUER_FEST); A.tdmFormat?.(null); }
      }
      try { A.dauerBloecke("neu"); A.tdmFormat?.("serie"); tdmEinzel.push(["disziplinProbe tdm/einzel", A.disziplinProbe("tdm", { n: 6 })]); }
      catch (e) { tdmEinzel.push(["disziplinProbe tdm/einzel", "FEHLER " + String(e)]); }
      finally { A.dauerBloecke(DAUER_FEST); A.tdmFormat?.(null); }
    }
    // KANTERSIEG-DAUER (06.12.): TDM-Serie darf bis zu 7 Gefechte spielen, solange die Mindestdauer (60 Takte) nicht erreicht ist. Der Stand davor (hoechstens 5 Gefechte)
    // als `TDM-SERIE-MAX5` AUSSERHALB von GESAMT: `spieleTdmGefecht`, `spiele tdm`, `disziplinProbe tdm` mit tdmSerieMax(5); jede Zeile muss ihren frueheren Wert treffen.
    const tdmSerieMax5 = [];
    if (A.tdmSerieMax && A.spieleTdmGefecht) {
      for (const s of SAATEN) {
        try { A.tdmSerieMax(5); A.tdmFormat?.("serie"); tdmSerieMax5.push([`spieleTdmGefecht/max5 ${s}`, A.spieleTdmGefecht("tdm", s)]); }
        catch (e) { tdmSerieMax5.push([`spieleTdmGefecht/max5 ${s}`, "FEHLER " + String(e)]); }
        finally { A.tdmSerieMax(null); A.tdmFormat?.(null); }
      }
      for (const s of SAATEN) {
        try { A.tdmSerieMax(5); A.tdmFormat?.("serie"); tdmSerieMax5.push([`spiele tdm/max5 ${s}`, A.spiele("tdm", s)]); }
        catch (e) { tdmSerieMax5.push([`spiele tdm/max5 ${s}`, "FEHLER " + String(e)]); }
        finally { A.tdmSerieMax(null); A.tdmFormat?.(null); }
      }
      try { A.tdmSerieMax(5); A.tdmFormat?.("serie"); tdmSerieMax5.push(["disziplinProbe tdm/max5", A.disziplinProbe("tdm", { n: 6 })]); }
      catch (e) { tdmSerieMax5.push(["disziplinProbe tdm/max5", "FEHLER " + String(e)]); }
      finally { A.tdmSerieMax(null); A.tdmFormat?.(null); }
    }
    // TDM-FORMAT RESPAWN (P7, 13.12., lib/resolve/tdm-format.ts): GESAMT und `TDM-GEFECHT` rechnen TDM im neuen Hauptformat "respawn" (Motor-Vorgabe). Der Stand davor (Best of 3,
    // Rueckweg OLY_TDM_FORMAT=alt, Messhebel tdmFormat("serie")) als `TDM-SERIE-ALT` AUSSERHALB von GESAMT: `spieleTdmGefecht`, `spiele tdm`, `disziplinProbe tdm`; jede Zeile muss
    // den Wert treffen, den die Zeile ohne Suffix vor P7 hatte (bit-gleich zum Motor von vorher). TDM-EINZEL und TDM-SERIE-MAX5 laufen ebenfalls im Format "serie".
    const tdmSerieAlt = [];
    if (A.tdmFormat && A.spieleTdmGefecht) {
      for (const s of SAATEN) {
        try { A.tdmFormat("serie"); tdmSerieAlt.push([`spieleTdmGefecht/serie-alt ${s}`, A.spieleTdmGefecht("tdm", s)]); }
        catch (e) { tdmSerieAlt.push([`spieleTdmGefecht/serie-alt ${s}`, "FEHLER " + String(e)]); }
        finally { A.tdmFormat(null); }
      }
      for (const s of SAATEN) {
        try { A.tdmFormat("serie"); tdmSerieAlt.push([`spiele tdm/serie-alt ${s}`, A.spiele("tdm", s)]); }
        catch (e) { tdmSerieAlt.push([`spiele tdm/serie-alt ${s}`, "FEHLER " + String(e)]); }
        finally { A.tdmFormat(null); }
      }
      try { A.tdmFormat("serie"); tdmSerieAlt.push(["disziplinProbe tdm/serie-alt", A.disziplinProbe("tdm", { n: 6 })]); }
      catch (e) { tdmSerieAlt.push(["disziplinProbe tdm/serie-alt", "FEHLER " + String(e)]); }
      finally { A.tdmFormat(null); }
    }
    // SHOWCASE DOPPELBUEHNE (S2, 18.12.): die neue Regel (Motor-Vorgabe, `spiele showcase` steht in GESAMT) mit dem gebuchten Seitenstand der Publikum-Gunst und im Wertungsmodus "Solo-Duelle" (gewonnene Runden)
    // als `SHOWCASE-DOPPEL`; die alte Talentshow (Rueckweg OLY_SHOWCASE=alt, Messhebel showcaseRegel("alt")) als `SHOWCASE-ALT`, beide AUSSERHALB von GESAMT. Jede `spiele showcase/alt`-Zeile muss den Wert
    // treffen, den `spiele showcase` in GESAMT vor S2 hatte (bit-gleich zum Motor von vorher).
    const showcaseDoppel = [], showcaseAlt = [];
    if (A.showcaseRegel) {
      for (const s of SAATEN) {
        try { showcaseDoppel.push([`spieleBuehneAuftritt showcase/doppel ${s}`, A.spieleBuehneAuftritt("showcase", s)]); }
        catch (e) { showcaseDoppel.push([`spieleBuehneAuftritt showcase/doppel ${s}`, "FEHLER " + String(e)]); }
        try { A.wertungsModus("anders"); showcaseDoppel.push([`showcase/doppel/modus-anders ${s}`, A.spieleBuehneAuftritt("showcase", s)]); }
        catch (e) { showcaseDoppel.push([`showcase/doppel/modus-anders ${s}`, "FEHLER " + String(e)]); }
        finally { A.wertungsModus(null); }
      }
      for (const s of SAATEN) {
        try { showcaseAlt.push([`spiele showcase/alt ${s}`, scAlt(() => A.spiele("showcase", s))]); }
        catch (e) { showcaseAlt.push([`spiele showcase/alt ${s}`, "FEHLER " + String(e)]); }
        try { showcaseAlt.push([`spieleBuehneAuftritt showcase/alt ${s}`, scAlt(() => A.spieleBuehneAuftritt("showcase", s))]); }
        catch (e) { showcaseAlt.push([`spieleBuehneAuftritt showcase/alt ${s}`, "FEHLER " + String(e)]); }
      }
    }
    // SHOWCASE JURY-SCHLUSSWERTUNG (S4, 20.12., lib/resolve/jury-wertung.ts + arena-engine/46-09): die Doppelbuehne MIT Jury (Messhebel showcaseJury(true); Standard aus, GESAMT und SHOWCASE-DOPPEL rechnen ohne Jury und
    // bleiben bit-gleich) als `SHOWCASE-JURY`, AUSSERHALB von GESAMT: Publikum-Gunst plus Jury-Zuschlag, im Wertungsmodus "Solo-Duelle" mit der Jury als weitere Runde.
    const showcaseJury = [];
    if (A.showcaseJury) {
      try {
        A.showcaseJury(true);
        for (const s of SAATEN) {
          try { showcaseJury.push([`spieleBuehneAuftritt showcase/jury ${s}`, A.spieleBuehneAuftritt("showcase", s)]); }
          catch (e) { showcaseJury.push([`spieleBuehneAuftritt showcase/jury ${s}`, "FEHLER " + String(e)]); }
          try { A.wertungsModus("anders"); showcaseJury.push([`showcase/jury/modus-anders ${s}`, A.spieleBuehneAuftritt("showcase", s)]); }
          catch (e) { showcaseJury.push([`showcase/jury/modus-anders ${s}`, "FEHLER " + String(e)]); }
          finally { A.wertungsModus(null); }
        }
      } finally { A.showcaseJury(null); }
    }
    // GAST-RUECKFALL SYMMETRISCH (07.12., lib/resolve/gast-rueckfall.ts, Rueckweg OLY_GAST_RUECKFALL=alt): ohne Aufstellung nimmt die
    // Gastseite jetzt ihre besten n wie die Heimseite. GESAMT rechnet mit der neuen Regel (Motor-Vorgabe); die alte Regel (Gast = erste n
    // im Array) steht hier als `GAST-RUECKFALL-ALT` AUSSERHALB von GESAMT. Jede Zeile muss den Wert treffen, den dieselbe Zeile ohne
    // Suffix VOR dem 07.12. hatte (bit-gleich zum alten Motor). Die anderen 18 Disziplinen bewegen sich nicht, weil der Standalone-
    // Gastkader dort keine Disziplinwerte traegt (d[X] = 0, die stabile Sortierung ist die Identitaet). Die Wirkung in diesen
    // Disziplinen prueft tests/gast-rueckfall-motor.test.ts mit eigenem Gastkader (Kampf, Buehne, Feldspiel, Bahn; "neu" und "alt").
    const gastAlt = [];
    if (A.gastRueckfall) {
      // P7 (13.12.): die TDM-Zeilen laufen im Format "serie" (Best of 3), damit diese Schutzsumme weiter nur die Gast-Regel prueft und ihren Wert von vor P7 behaelt.
      const ga = (name, f, serie = false) => { try { A.gastRueckfall("alt"); if (serie) A.tdmFormat?.("serie"); gastAlt.push([`${name}/gast-alt`, f()]); } catch (e) { gastAlt.push([`${name}/gast-alt`, "FEHLER " + String(e)]); } finally { A.gastRueckfall(null); if (serie) A.tdmFormat?.(null); } };
      for (const d of ["tdm", "spurt"]) for (const s of SAATEN) ga(`spiele ${d} ${s}`, () => A.spiele(d, s), d === "tdm");
      ga("disziplinProbe tdm", () => A.disziplinProbe("tdm", { n: 6 }), true);
      for (const fmt of ["hatz", "hyrox"]) for (const s of SAATEN) ga(`spiele spurt/${fmt} ${s}`, () => {
        A.bahnFlags({ spurtFormat: fmt });
        try { return A.spiele("spurt", s); } finally { A.bahnFlags({ spurtFormat: "klassisch" }); }
      });
      if (A.spieleTdmGefecht) for (const s of SAATEN) ga(`spieleTdmGefecht ${s}`, () => A.spieleTdmGefecht("tdm", s), true);
    }
    return { showcaseDoppel, showcaseJury, showcaseAlt, gastAlt, dauerNeu, gauntletNeu2, tdmEinzel, tdmSerieMax5, tdmSerieAlt, spielzeitAlt, dauerAlt, aus, kontakt, standard, orte3, d5, tdmGefecht, tdmGefechtAlt, miniDmFfa, miniDmFfaAlt, miniDmFfaEinzel, torwartAlt, pusteAlt, defenseAlt, rangAlt, rollenAlt, shootout, dreier, schicht, goalline, gauntletAlt, einMassAlt, wmAnders, wmHeute, streckeAlt, streckeDicht, kontaktNeu, zeitfahrenTyp, rundfahrt, kursAlt, kursLang, inhaltAlt, routeKurz };
  }, { DISZIPLINEN, SAATEN, vierKader, vierTeams, KULISSEN_EFFEKT, KONTAKT_FLAG, KONTAKT_AUS, KONTAKT_ZWANG, DAUER_FEST });

  for (const [name, wert] of ergebnis.aus) console.log(`${h(wert)}  ${name}`);
  console.log(`GESAMT ${h(ergebnis.aus)} (${ergebnis.aus.length} Eintraege)`);
  for (const [name, wert] of ergebnis.standard || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.standard?.length) console.log(`CLIMBING-STANDARD ${h(ergebnis.standard)} (${ergebnis.standard.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.orte3 || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.orte3?.length) console.log(`BATTLEFIELD-ORTE3 ${h(ergebnis.orte3)} (${ergebnis.orte3.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.d5 || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.d5?.length) console.log(`BATTLEFIELD-D5 ${h(ergebnis.d5)} (${ergebnis.d5.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.torwartAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.torwartAlt?.length) console.log(`HOCKEY-TORWART-ALT ${h(ergebnis.torwartAlt)} (${ergebnis.torwartAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.pusteAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.pusteAlt?.length) console.log(`BASKETBALL-PUSTE-ALT ${h(ergebnis.pusteAlt)} (${ergebnis.pusteAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.defenseAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.defenseAlt?.length) console.log(`BASKETBALL-DEFENSE-ALT ${h(ergebnis.defenseAlt)} (${ergebnis.defenseAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.gastAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.gastAlt?.length) console.log(`GAST-RUECKFALL-ALT ${h(ergebnis.gastAlt)} (${ergebnis.gastAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.rangAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.rangAlt?.length) console.log(`BASKETBALL-RANG-ALT ${h(ergebnis.rangAlt)} (${ergebnis.rangAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.rollenAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.rollenAlt?.length) console.log(`HOCKEY-ROLLEN-ALT ${h(ergebnis.rollenAlt)} (${ergebnis.rollenAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.shootout || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.shootout?.length) console.log(`HOCKEY-SHOOTOUT ${h(ergebnis.shootout)} (${ergebnis.shootout.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.dreier || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.dreier?.length) console.log(`BASKETBALL-DREIER ${h(ergebnis.dreier)} (${ergebnis.dreier.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.schicht || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.schicht?.length) console.log(`GEWICHTHEBEN-SCHICHT ${h(ergebnis.schicht)} (${ergebnis.schicht.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.goalline || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.goalline?.length) console.log(`FOOTBALL-GOALLINE ${h(ergebnis.goalline)} (${ergebnis.goalline.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.gauntletAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.gauntletAlt?.length) console.log(`BREAKING-GAUNTLET ${h(ergebnis.gauntletAlt)} (${ergebnis.gauntletAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.einMassAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.einMassAlt?.length) console.log(`EIN-MASS-ALT ${h(ergebnis.einMassAlt)} (${ergebnis.einMassAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.wmAnders || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.wmAnders?.length) console.log(`WERTUNGSMODUS-ANDERS ${h(ergebnis.wmAnders)} (${ergebnis.wmAnders.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.wmHeute || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.wmHeute?.length) console.log(`WERTUNGSMODUS-HEUTE ${h(ergebnis.wmHeute)} (${ergebnis.wmHeute.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.tdmGefecht || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.tdmGefecht?.length) console.log(`TDM-GEFECHT ${h(ergebnis.tdmGefecht)} (${ergebnis.tdmGefecht.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.tdmEinzel || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.tdmEinzel?.length) console.log(`TDM-EINZEL ${h(ergebnis.tdmEinzel)} (${ergebnis.tdmEinzel.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.tdmSerieMax5 || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.tdmSerieMax5?.length) console.log(`TDM-SERIE-MAX5 ${h(ergebnis.tdmSerieMax5)} (${ergebnis.tdmSerieMax5.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.showcaseDoppel || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.showcaseDoppel?.length) console.log(`SHOWCASE-DOPPEL ${h(ergebnis.showcaseDoppel)} (${ergebnis.showcaseDoppel.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.showcaseJury || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.showcaseJury?.length) console.log(`SHOWCASE-JURY ${h(ergebnis.showcaseJury)} (${ergebnis.showcaseJury.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.showcaseAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.showcaseAlt?.length) console.log(`SHOWCASE-ALT ${h(ergebnis.showcaseAlt)} (${ergebnis.showcaseAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.tdmSerieAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.tdmSerieAlt?.length) console.log(`TDM-SERIE-ALT ${h(ergebnis.tdmSerieAlt)} (${ergebnis.tdmSerieAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.tdmGefechtAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.tdmGefechtAlt?.length) console.log(`TDM-GEFECHT-ALT ${h(ergebnis.tdmGefechtAlt)} (${ergebnis.tdmGefechtAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.miniDmFfa || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.miniDmFfa?.length) console.log(`MINI-DM-FFA ${h(ergebnis.miniDmFfa)} (${ergebnis.miniDmFfa.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.miniDmFfaAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.miniDmFfaAlt?.length) console.log(`MINI-DM-FFA-ALT ${h(ergebnis.miniDmFfaAlt)} (${ergebnis.miniDmFfaAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.miniDmFfaEinzel || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.miniDmFfaEinzel?.length) console.log(`MINI-DM-FFA-EINZEL ${h(ergebnis.miniDmFfaEinzel)} (${ergebnis.miniDmFfaEinzel.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.streckeAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.streckeAlt?.length) console.log(`ZEITFAHREN-STRECKE-ALT ${h(ergebnis.streckeAlt)} (${ergebnis.streckeAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.streckeDicht || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.streckeDicht?.length) console.log(`ZEITFAHREN-DICHT ${h(ergebnis.streckeDicht)} (${ergebnis.streckeDicht.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.kontaktNeu || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.kontaktNeu?.length) console.log(`BAHN-KONTAKT-NEU ${h(ergebnis.kontaktNeu)} (${ergebnis.kontaktNeu.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.zeitfahrenTyp || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.zeitfahrenTyp?.length) console.log(`ZEITFAHREN-TYP ${h(ergebnis.zeitfahrenTyp)} (${ergebnis.zeitfahrenTyp.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.rundfahrt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.rundfahrt?.length) console.log(`ZEITFAHREN-RUNDFAHRT ${h(ergebnis.rundfahrt)} (${ergebnis.rundfahrt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.kursAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.kursAlt?.length) console.log(`TAKESHI-KURS-ALT ${h(ergebnis.kursAlt)} (${ergebnis.kursAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.kursLang || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.kursLang?.length) console.log(`TAKESHI-KURS-LANG ${h(ergebnis.kursLang)} (${ergebnis.kursLang.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.routeKurz || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.routeKurz?.length) console.log(`CLIMBING-ROUTE-KURZ ${h(ergebnis.routeKurz)} (${ergebnis.routeKurz.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.dauerNeu || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.dauerNeu?.length) console.log(`DAUER-NEU ${h(ergebnis.dauerNeu)} (${ergebnis.dauerNeu.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.gauntletNeu2 || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.gauntletNeu2?.length) console.log(`BREAKING-GAUNTLET-NEU2 ${h(ergebnis.gauntletNeu2)} (${ergebnis.gauntletNeu2.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.dauerAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.dauerAlt?.length) console.log(`DAUER-ALT ${h(ergebnis.dauerAlt)} (${ergebnis.dauerAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.inhaltAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.inhaltAlt?.length) console.log(`BUEHNE-INHALT-ALT ${h(ergebnis.inhaltAlt)} (${ergebnis.inhaltAlt.length} Eintraege, nicht in GESAMT)`);
  for (const [name, wert] of ergebnis.spielzeitAlt || []) console.log(`${h(wert)}  ${name}`);
  if (ergebnis.spielzeitAlt?.length) console.log(`SPIELZEIT-ALT ${h(ergebnis.spielzeitAlt)} (${ergebnis.spielzeitAlt.length} Eintraege, nicht in GESAMT)`);
  // Nach GESAMT, damit ein diff der ersten 76 Zeilen gegen einen Lauf ohne Schalter direkt geht.
  if (ergebnis.kontakt) console.log("KONTAKT " + JSON.stringify(ergebnis.kontakt));
} finally {
  if (browser) await browser.close();
  if (nodeSeite) nodeSeite.schliessen();
}
const SOLL_CODE = (SOLL_PRUEFEN || SOLL_SCHREIBEN) ? sollBehandeln() : 0;
if (NODE || SOLL_CODE) process.exit(SOLL_CODE);
