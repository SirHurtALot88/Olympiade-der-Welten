// ===================================================================================
// DER STAND ALLER ZWANZIG DISZIPLINEN — eine Tabelle, eine Zahl je Disziplin.
//
// Chris' Frage: "welche sind quasi spielreif?" Bis hierher war das eine Meinung. Fuer das
// Feldspiel gab es eine Sonde, fuer Buehne, Bahn und Arena keine — 16 von 20 Disziplinen
// hatten ueberhaupt keine Rangtreue-Zahl.
//
// Gemessen wird die Abnahmezahl des Projekts (s. CLAUDE.md): rho zwischen der Eignung
// eines Teilnehmers und dem, was er im Spiel bewirkt. EINMAL ueber die Saison gemittelt
// (die Validitaet: belohnt die Mechanik ueberhaupt das Richtige?) und einmal je EINZELNEM
// Spiel (die Zahl, die zaehlt — pro Saison kommt jede Disziplin nur ein paar Mal dran).
//
// KADERFEST SEIT 03.09.2026 (docs/design/messgrundlage-kaderfest.md, Ausloeser
// docs/design/projekt-ueberwachung-opus.md Abschnitt 1.3): dieses Skript mass bis dahin
// IMMER denselben 17-Spieler-Testkader in derselben Paarung (den hartkodierten SQUAD/OPP in
// battle-mode.engine.js). Das wirkte wie eine einzelne Zahl, war aber eine EINZIGE Ziehung
// aus einer Verteilung — Opus hat nachgewiesen, dass allein der Kaderwechsel bei gleicher
// Mechanik rho um bis zu 0,73 (TDM) bewegt. Seit hier misst dieses Skript ueber eine
// KADER-FAMILIE (mehrere feste, unterschiedliche Team-Paarungen desselben Spielstands) und
// gibt MEDIAN und SPANNWEITE statt einer einzelnen Zahl aus — das ist die Zahl, an der sich
// erkennen laesst, ob eine kuenftige Rezeptaenderung real etwas bewegt hat oder innerhalb des
// Kaderrauschens verschwindet.
//
// Kader-Quelle, in Prioritaet:
//   1. data/generated/kaderfamilie-live-save.json — fuenf ECHTE Team-Paarungen aus dem
//      aktuellen live-save-Abbild (s. scripts/ziehe-kader-familie.ts). Bevorzugt: echte
//      Attributverteilungen einer echten Liga statt einer erfundenen Mischung.
//   2. Fehlt die Datei (z.B. frischer Checkout ohne live-save-Zugriff), faellt das Skript auf
//      SYNTHETISCHE Kader zurueck: dieselben 17 Spieler aus dem hartkodierten SQUAD/OPP,
//      deterministisch in vier weitere 8-gegen-8-Aufteilungen gemischt (genau die Methode aus
//      dem Opus-Anhang). Das ist ausdruecklich ein KOMPROMISS fuer den Fall ohne
//      Save-Zugriff, keine Verbesserung gegenueber Quelle 1 — die Tabelle sagt, welche Quelle
//      gerade lief.
//
//   node scripts/miss-alle-disziplinen.mjs [spiele] [disziplin ...]
//   node scripts/miss-alle-disziplinen.mjs [spiele] [disziplin ...] --einzelkader
//   node scripts/miss-alle-disziplinen.mjs [spiele] [disziplin ...] --gast-unsortiert   (alte Sonde, s. GAST-MODUS)
//
// Seit 07.12. misst das Skript standardmaessig SYMMETRISCH (Gastkader je Disziplin wie die Heimseite
// nach Disziplinwert geordnet, docs/design/sonden-gast-symmetrie-07-12.md).
//
// Ohne Disziplinliste laufen alle zwanzig. Das dauert; mit einer Liste misst man gezielt.
// `--einzelkader` schaltet auf das alte Verhalten zurueck (ein einziger Kader, eine Zahl je
// Disziplin) — fuer einen schnellen Einzelcheck, NICHT fuer eine Abnahme- oder CI-Zahl.
//
// `--bootstrap-unsicherheit` (M0, 20.09.2026, ADDITIV — ohne den Schalter unveraendertes
// Verhalten, byte-identisch zu vorher): haengt an jede Disziplinzeile mit Kader-Familie eine
// dritte Statistik, die "Median-Unsicherheit" (Breite des 90%-Bootstrap-Konfidenzintervalls
// ueber den Median der Paarungswerte, s. bootstrapMedianUnsicherheit in lib/rangtreue-
// messung.mjs). Median und Spannweite sagen, WAS der Median ist und wie weit die Paarungen
// auseinanderliegen; diese dritte Zahl sagt, wie PRAEZISE der Median selbst ist — klein heisst,
// mehr Paarungen wuerden ihn kaum noch bewegen.
// ===================================================================================
import { chromium } from "playwright";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
import path from "node:path";
import {
  disziplinMessen, ladeKaderFamilieAusDatei, baueSynthetischeKaderFamilie, bootstrapMedianUnsicherheit,
  IST_BUEHNE_SCHALTER, buehneSchalterAusArgs, setzeBuehneSchalter, buehneSchalterText,
  IST_STAFFEL_PAAR_SCHALTER, staffelPaarSchalterAusArgs, setzeStaffelPaarSonde, staffelPaarSchalterText,
  IST_KONTAKT_SCHALTER, kontaktSchalterAusArgs, setzeKontaktSchalter, kontaktSchalterText,
  IST_STRATEGIE_SCHALTER, strategieSchalterAusArgs, setzeStrategieSchalter, strategieSchalterText,
  generischeChassisWarnung, rhoAbnahmeLabel,
  IST_GAST_SCHALTER, gastModusAusArgs, familieFuerGastModus, gastModusText, setzeGastSortiert, stelleGastZurueck,
} from "./lib/rangtreue-messung.mjs";
import { messSchluessel, messeMitCache, cacheSchalterAusArgs, IST_CACHE_SCHALTER } from "./lib/messcache.mjs";
import { createHash } from "node:crypto";

// MESSCACHE (Backlog #24, scripts/lib/messcache.mjs): je Disziplin (und Kulissen-Variante) unter einem Hash
// abgelegt; --ohne-cache = weder lesen noch schreiben, --cache-neu = neu messen und ueberschreiben.
// Bei jeder Aenderung an der Messlogik dieses Skripts die Versionsnummer hochzaehlen.
const MESSSKRIPT_VERSION = "miss-alle-disziplinen/1";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// OLY_SEITE (15.11., additiv): misst einen anderen Motorstand (z. B. eine Mockup-Kopie mit einem
// Rezeptkandidaten), wie das vierte Positionsargument von messe-arena-einfluss.mjs -- der
// Arbeitsbaum bleibt dabei unangetastet. Ohne die Variable unveraendert der Arbeitsbaum.
const SEITE = pathToFileURL(process.env.OLY_SEITE
  ? path.resolve(process.env.OLY_SEITE)
  : path.join(WURZEL, "public/mockups/battle-mode.html")).href;
const KADERFAMILIE_PFAD = process.env.OLY_KADER_FAMILIE
  || path.join(WURZEL, "data/generated/kaderfamilie-live-save.json");
const fest = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";

const roheArgs = process.argv.slice(2);
const EINZELKADER = roheArgs.includes("--einzelkader");
// --node (Canyon live, 18.11.): derselbe Messcode ueber den Node-Motor (scripts/lib/node-arena-seite.mjs,
// lib/battle/arena-node-motor.mjs) statt Chromium -- ohne Browser und ohne Aufnahme-Sperre. Der Node-Motor ist
// gegen Chromium bitgleich (Fingerabdruck). Additiv, ohne den Schalter unveraendert Chromium.
const NODE = roheArgs.includes("--node");
const BOOTSTRAP_UNSICHERHEIT = roheArgs.includes("--bootstrap-unsicherheit");
// --je-seite=N: faehrt die kaderfeste Messung mit einer anderen Kadergroesse je Seite
// (2/4/6 ...), zusaetzlich zur Kader-FAMILIE (fuenf Team-Paarungen). Additiv, ohne diesen
// Schalter unveraendertes Verhalten — noetig fuer die Gewichtheben-Abnahme "rho >= 0,80 bei
// 6, 4 UND 2 je Seite" (Plan 8.1), jetzt mit Median+Spannweite statt Einzelkader.
const jeSeiteArg = roheArgs.find((a) => a.startsWith("--je-seite="));
const JE_SEITE = jeSeiteArg ? Number(jeSeiteArg.split("=")[1]) : null;
// --mutatoren=je-spiel|aus|fest (MUTATOR ORGANISCH, 29.09., additiv): wie die Mutator-Traits
// waehrend der Probe stehen, s. disziplinProbe in battle-mode.engine.js. Ohne den Schalter gilt
// der Standard der Engine ("je-spiel": jedes Spiel zieht seinen eigenen Wurf wie im Spiel).
const mutatorenArg = roheArgs.find((a) => a.startsWith("--mutatoren="));
const MUTATOREN = mutatorenArg ? mutatorenArg.split("=")[1] : null;
// --kulisse=<id>|alle (Oberflaechen-Effekte 08.11., Konzept Abschnitt 7): pinnt die Kulissen-
// Variante. "alle" misst jede Variante der Disziplin einzeln (eine Zeile je Variante, Label
// "<disziplin>@<variante>"); Disziplinen ohne Kulissen-Profil laufen dann einmal unveraendert.
const kulisseArg = roheArgs.find((a) => a.startsWith("--kulisse="));
const KULISSE = kulisseArg ? kulisseArg.split("=")[1] : null;
// --flags=... / --haltung-heim=... / --haltung-gast=... (NACHT-PAKET-SCHALTER, 04./05.10., additiv):
// schalten die Buehnen-Mechaniken hinter BUEHNE_FLAGS ein, s. scripts/lib/rangtreue-messung.mjs.
// Ohne sie misst das Skript den Motor wie er im Spiel laeuft (alle Flags aus).
const BUEHNE_SCHALTER = buehneSchalterAusArgs(roheArgs);
// --staffel-paare=zufall|alle|stufe:N (STAFFEL O7, 11.10., additiv): Mess-Sonde fuer den Paar-Bonus,
// s. scripts/lib/rangtreue-messung.mjs. Ohne den Schalter unveraendertes Verhalten.
const STAFFEL_PAAR_SCHALTER = staffelPaarSchalterAusArgs(roheArgs);
const KONTAKT_SCHALTER = kontaktSchalterAusArgs(roheArgs);   // --kontakt=..., s. rangtreue-messung.mjs
const STRATEGIE_SCHALTER = strategieSchalterAusArgs(roheArgs);   // --strategie=..., s. rangtreue-messung.mjs
// --basketball-puste=alt|<json> (22.11., additiv): stellt die Basketball-Puste fuer die Messung um (Messhebel
// `basketballPuste` des Motors; "alt" = Rueckweg, JSON = Rezept-Ueberschreibung). Ohne den Schalter gilt der Motor-Standard.
const bbPusteArg = roheArgs.find((a) => a.startsWith("--basketball-puste="));
const BB_PUSTE_SCHALTER = bbPusteArg ? bbPusteArg.slice("--basketball-puste=".length) : null;
// --basketball-regel=puste|<json> (Basketball-Defense, 28.11., additiv): Messhebel `basketballRegel` des Motors ("puste" = Rueckweg
// ohne Defense-Regel, JSON = Rezept-Ueberschreibung). Ohne den Schalter gilt der Motor-Standard ("defense").
const bbRegelArg = roheArgs.find((a) => a.startsWith("--basketball-regel="));
const BB_REGEL_SCHALTER = bbRegelArg ? bbRegelArg.slice("--basketball-regel=".length) : null;
// --breaking-format=gauntlet|<json> (22.11., additiv): stellt das Breaking-Format fuer die Messung um (Messhebel
// `breakingFormat` des Motors; "gauntlet" = altes Format, JSON = Regel-Ueberschreibung der TT-Konstanten). Ohne den Schalter gilt der Motor-Standard.
// --hockey-rollen=alt|<json> (Hockey-Rollen, 28.11., additiv): Messhebel `hockeyRollen` des Motors ("alt" = Rueckweg ohne Rollen,
// JSON = Rezept-Ueberschreibung). Ohne den Schalter gilt der Motor-Standard ("rollen").
const hkRollenArg = roheArgs.find((a) => a.startsWith("--hockey-rollen="));
const HK_ROLLEN_SCHALTER = hkRollenArg ? hkRollenArg.slice("--hockey-rollen=".length) : null;
// --hockey-modus=shootout|feld|<json> (Hockey-Shootout, 29.11., additiv): Messhebel `hockeyModus` des Motors ("shootout" = zweites
// Hockey-Format, JSON = Shootout mit Konstanten-Ueberschreibung, `{"wertung":"solo"}` = Solo-Duelle). Ohne den Schalter der
// Kader-Umschlag (in der Messung: Feldspiel).
const hkModusArg = roheArgs.find((a) => a.startsWith("--hockey-modus="));
const HK_MODUS_SCHALTER = hkModusArg ? hkModusArg.slice("--hockey-modus=".length) : null;
// --basketball-format=dreier|standard|<json> (Basketball Dreier-Shootout, 29.11., additiv): Messhebel `basketballFormat` des Motors (JSON z. B.
// {"wertung":"solo"} fuer Solo-Duelle). Ohne den Schalter der Kader-Umschlag (in der Messung: Feldspiel).
const bbFormatArg = roheArgs.find((a) => a.startsWith("--basketball-format="));
const BB_FORMAT_SCHALTER = bbFormatArg ? bbFormatArg.slice("--basketball-format=".length) : null;
// --gewichtheben-format=schicht|standard|<json> (Gewichtheben "Die Schicht", 29.11., additiv): Messhebel `gewichthebenFormat` des Motors (JSON z. B.
// {"wertung":"solo"} fuer Solo-Duelle). Ohne den Schalter der Kader-Umschlag (in der Messung: sechs Hantel-Duelle).
const ghFormatArg = roheArgs.find((a) => a.startsWith("--gewichtheben-format="));
const GH_FORMAT_SCHALTER = ghFormatArg ? ghFormatArg.slice("--gewichtheben-format=".length) : null;
// --football-format=goalline|standard|<json> (Football Goal-Line-Stand, 30.11., additiv): Messhebel `footballFormat` des Motors ("goalline" = zweites
// Football-Format, JSON = Konstanten-Ueberschreibung, `{"wertung":"solo"}` = Solo-Duelle). Ohne den Schalter der Kader-Umschlag (Messung: Football-Spiel).
const fbFormatArg = roheArgs.find((a) => a.startsWith("--football-format="));
const FB_FORMAT_SCHALTER = fbFormatArg ? fbFormatArg.slice("--football-format=".length) : null;
const brFormatArg = roheArgs.find((a) => a.startsWith("--breaking-format="));
const BR_FORMAT_SCHALTER = brFormatArg ? brFormatArg.slice("--breaking-format=".length) : null;
// --zeitfahren-strecke=alt|lang|<json> (28.11., additiv): Messhebel `zeitfahrenStrecke` des Motors ("alt" = Strecke und Startabstand
// bis zum 28.11., JSON = {faktor, startAbstand} der langen Strecke, docs/design/zeitfahren-laenger-28-11.md). Ohne den Schalter gilt die
// Motor-Vorgabe "lang".
const zfStreckeArg = roheArgs.find((a) => a.startsWith("--zeitfahren-strecke="));
const ZF_STRECKE_SCHALTER = zfStreckeArg ? zfStreckeArg.slice("--zeitfahren-strecke=".length) : null;
// --bahn-kontakt=neu|alt (13.12., H4b): Messhebel `bahnKontakt` des Motors (Begegnung, Rausschub, Sturz, Support im Zeitfahren). Ohne den Schalter
// gilt "alt" (kein Kontakt, bit-gleich zu vorher), weil der Umschlag in der Messung fehlt.
const bahnKontaktArg = roheArgs.find((a) => a.startsWith("--bahn-kontakt="));
const BAHN_KONTAKT_SCHALTER = bahnKontaktArg ? bahnKontaktArg.slice("--bahn-kontakt=".length) : null;
// --spurt-draengeln=neu|alt (30.12.): Messhebel `spurtDraengeln` des Motors (Draengeln mit Wirkung im Huerdenlauf). Ohne den Schalter gilt
// "alt", weil der Umschlag in der Messung fehlt. Nur mit --ohne-cache messen.
const drgArg = roheArgs.find((a) => a.startsWith("--spurt-draengeln="));
const DRG_SCHALTER = drgArg ? drgArg.slice("--spurt-draengeln=".length) : null;
// --zeitfahren-typ=flach|bergig|kopfstein|dirt|klassisch (14.12., Streckentypen): Messhebel `zeitfahrenTyp` des Motors (arena-engine/61-11). Ohne den
// Schalter gilt die Klassik-Strecke (bit-gleich zu vorher), weil der Umschlag in der Messung fehlt.
const zfTypArg = roheArgs.find((a) => a.startsWith("--zeitfahren-typ="));
const ZF_TYP_SCHALTER = zfTypArg ? zfTypArg.slice("--zeitfahren-typ=".length) : null;
// --takeshi-kurs=alt|lang|<json> (29.11., additiv): Messhebel `takeshiKurs` des Motors ("alt" = 14 Fallen auf der alten Route,
// JSON = {faktor, fallen, ...} des langen Kurses, docs/design/spieldauer-runde2-29-11.md). Ohne den Schalter gilt die Motor-Vorgabe "lang".
const tkKursArg = roheArgs.find((a) => a.startsWith("--takeshi-kurs="));
const TK_KURS_SCHALTER = tkKursArg ? tkKursArg.slice("--takeshi-kurs=".length) : null;
// --buehne-inhalt=alt|neu|<json> (29.11., additiv): Messhebel `buehneInhalt` des Motors (Showcase/Wettessen/Speed-Schach mit drei
// Runden/Gaengen/Partien = "neu", Einzelblock = "alt", JSON je Disziplin, docs/design/buehne-mehr-inhalt-29-11.md). Ohne den Schalter
// gilt die Motor-Vorgabe "neu".
const bInhaltArg = roheArgs.find((a) => a.startsWith("--buehne-inhalt="));
// --dauer=alt|neu (30.11., additiv): Messhebel `dauerBloecke` des Motors (Bloecke nach Kadergroesse, docs/design/dauer-nach-kadergroesse-30-11.md).
const dauerArg = roheArgs.find((a) => a.startsWith("--dauer="));
const DAUER_SCHALTER = dauerArg ? dauerArg.slice("--dauer=".length) : null;
const B_INHALT_SCHALTER = bInhaltArg ? bInhaltArg.slice("--buehne-inhalt=".length) : null;
// --spielzeit=alt|kurz|<json> (30.11., additiv): Messhebel `spielzeit` des Motors (Hockey-Drittel, Basketball-Viertel, Gewichtheben-Versuche,
// Hatz-Wellen, docs/design/lange-disziplinen-kuerzen-30-11.md). Ohne den Schalter gilt die Motor-Vorgabe "kurz".
const spielzeitArg = roheArgs.find((a) => a.startsWith("--spielzeit="));
const SPIELZEIT_SCHALTER = spielzeitArg ? spielzeitArg.slice("--spielzeit=".length) : null;
// GAST-MODUS (07.12., docs/design/sonden-gast-symmetrie-07-12.md): STANDARD "sym" -- Gastkader vor der Messung nach Disziplinwert
// ordnen, damit der Aufstellungs-Rueckfall der Engine auf BEIDEN Seiten die besten n stellt (Heim sortiert, Gast nahm bisher die
// ersten n im Array). Rueckweg auf die alte Sonde: --gast-unsortiert (oder --alt-sonde); --gast-sortiert nennt den Standard
// ausdruecklich. Der Modus steht als eigenes Feld `gastModus` im Messcache-Schluessel (alte Eintraege treffen nie).
const GAST_MODUS = gastModusAusArgs(roheArgs);
const GAST_SORTIERT = GAST_MODUS === "sym";
const CACHE_SCHALTER = cacheSchalterAusArgs(roheArgs);
const rest = roheArgs.filter((a) => !IST_CACHE_SCHALTER(a) && !IST_GAST_SCHALTER(a) && !a.startsWith("--dauer=") && !a.startsWith("--spielzeit=") && !a.startsWith("--basketball-format=") && !a.startsWith("--gewichtheben-format=") && !a.startsWith("--football-format=") && !a.startsWith("--takeshi-kurs=") && !a.startsWith("--buehne-inhalt=") && !a.startsWith("--zeitfahren-strecke=") && !a.startsWith("--bahn-kontakt=") && !a.startsWith("--spurt-draengeln=") && !a.startsWith("--zeitfahren-typ=") && !a.startsWith("--basketball-puste=") && !a.startsWith("--basketball-regel=") && !a.startsWith("--hockey-rollen=") && !a.startsWith("--hockey-modus=") &&!a.startsWith("--breaking-format=") && a !== "--einzelkader" && a !== "--node" && a !== "--bootstrap-unsicherheit" && !a.startsWith("--je-seite=") && !a.startsWith("--mutatoren=") && !a.startsWith("--kulisse=") && !IST_BUEHNE_SCHALTER(a) && !IST_STAFFEL_PAAR_SCHALTER(a) && !IST_KONTAKT_SCHALTER(a) && !IST_STRATEGIE_SCHALTER(a));
const SPIELE = Number(rest[0] || 24);
const NUR = rest.slice(1);

let kaderQuelle, kaderFamilie;
if (!EINZELKADER) {
  const geladen = ladeKaderFamilieAusDatei(KADERFAMILIE_PFAD);
  if (geladen) { kaderFamilie = geladen.familie; kaderQuelle = geladen.quelle; }
}

// Mit OLY_MESS_MATRIX_STAND: gespeicherte Eignungen der getauschten Disziplinen weglassen, damit die "reine Eignung" beider
// Staende gleich (aus den Attributen mit der jeweiligen Matrix) gerechnet wird -- fuer alt und speed-tdm vergleichbar.
if (process.env.OLY_MESS_MATRIX_STAND && kaderFamilie) {
  const ohne = (o) => { if (Array.isArray(o)) o.forEach(ohne); else if (o && typeof o === "object") { if (o.d && o.a) { delete o.d.tdm; delete o.d.gewichtheben; } else Object.values(o).forEach(ohne); } };
  ohne(kaderFamilie);
}

// try/finally: ein abgestuerzter Browser (page.goto/evaluate wirft) darf keinen Chromium-
// Prozess hinterlassen — sonst sammeln sich Zombie-Prozesse an, die dem naechsten Lauf den
// Speicher/die Festplatte wegnehmen (selbst beobachtet: ein abgebrochener Lauf ohne diesen
// Block liess fuenf Chromium-Kindprozesse zurueck).
const browser = NODE ? null : await chromium.launch(existsSync(fest) ? { executablePath: fest } : {});
let nodeSeite = null;
let zeilen, fehler = [], schalterGesetzt = null, staffelPaarGesetzt = null, kontaktGesetzt = null, strategieGesetzt = null;
try {
  let seite;
  if (NODE) {
    const { oeffneNodeSeite } = await import("./lib/node-arena-seite.mjs");
    seite = nodeSeite = await oeffneNodeSeite(process.env.OLY_SEITE ? path.dirname(path.resolve(process.env.OLY_SEITE)) : path.join(WURZEL, "public/mockups"));
  } else {
    seite = await browser.newPage();
    seite.on("pageerror", (e) => fehler.push(String(e)));
    await seite.goto(SEITE, { waitUntil: "networkidle" });
    await seite.waitForFunction(() => window.__arena && window.__arena.disziplinProbe, null, { timeout: 30000 });
  }
  // P4 (docs/design/formkarten-motor-p4-11-11.md): OLY_FORM_MODUS=echt misst mit einem
  // Einsatzlisten-Szenario je Seite statt der Ersatzkarte. Ohne die Variable unveraendert.
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  if (BB_PUSTE_SCHALTER) await seite.evaluate((w) => window.__arena.basketballPuste(w), BB_PUSTE_SCHALTER.startsWith("{") ? JSON.parse(BB_PUSTE_SCHALTER) : BB_PUSTE_SCHALTER);
  if (BB_REGEL_SCHALTER) await seite.evaluate((w) => window.__arena.basketballRegel(w), BB_REGEL_SCHALTER.startsWith("{") ? JSON.parse(BB_REGEL_SCHALTER) : BB_REGEL_SCHALTER);
  if (HK_ROLLEN_SCHALTER) await seite.evaluate((w) => window.__arena.hockeyRollen(w), HK_ROLLEN_SCHALTER.startsWith("{") ? JSON.parse(HK_ROLLEN_SCHALTER) : HK_ROLLEN_SCHALTER);
  if (HK_MODUS_SCHALTER) await seite.evaluate((w) => window.__arena.hockeyModus(w), HK_MODUS_SCHALTER.startsWith("{") ? JSON.parse(HK_MODUS_SCHALTER) : HK_MODUS_SCHALTER);
  if (BB_FORMAT_SCHALTER) await seite.evaluate((w) => window.__arena.basketballFormat(w), BB_FORMAT_SCHALTER.startsWith("{") ? JSON.parse(BB_FORMAT_SCHALTER) : BB_FORMAT_SCHALTER);
  if (GH_FORMAT_SCHALTER) await seite.evaluate((w) => window.__arena.gewichthebenFormat(w), GH_FORMAT_SCHALTER.startsWith("{") ? JSON.parse(GH_FORMAT_SCHALTER) : GH_FORMAT_SCHALTER);
  // OLY_MESS_MATRIX_STAND=alt|speed-tdm (30.12.): Messhebel `matrixStand` (Speed ins TDM, Power ans Gewichtheben).
  if (process.env.OLY_MESS_MATRIX_STAND) await seite.evaluate((w) => window.__arena.matrixStand(w), process.env.OLY_MESS_MATRIX_STAND);
  if (FB_FORMAT_SCHALTER) await seite.evaluate((w) => window.__arena.footballFormat(w), FB_FORMAT_SCHALTER.startsWith("{") ? JSON.parse(FB_FORMAT_SCHALTER) : FB_FORMAT_SCHALTER);
  if (BR_FORMAT_SCHALTER) await seite.evaluate((w) => window.__arena.breakingFormat(w), BR_FORMAT_SCHALTER.startsWith("{") ? JSON.parse(BR_FORMAT_SCHALTER) : BR_FORMAT_SCHALTER);
  if (ZF_STRECKE_SCHALTER) await seite.evaluate((w) => window.__arena.zeitfahrenStrecke(w), ZF_STRECKE_SCHALTER.startsWith("{") ? JSON.parse(ZF_STRECKE_SCHALTER) : ZF_STRECKE_SCHALTER);
  if (DRG_SCHALTER) await seite.evaluate((w) => window.__arena.spurtDraengeln(w), DRG_SCHALTER);
  if (BAHN_KONTAKT_SCHALTER) await seite.evaluate((w) => window.__arena.bahnKontakt(w), BAHN_KONTAKT_SCHALTER);
  if (ZF_TYP_SCHALTER) await seite.evaluate((w) => window.__arena.zeitfahrenTyp(w), ZF_TYP_SCHALTER.startsWith("{") ? JSON.parse(ZF_TYP_SCHALTER) : ZF_TYP_SCHALTER);
  if (TK_KURS_SCHALTER) await seite.evaluate((w) => window.__arena.takeshiKurs(w), TK_KURS_SCHALTER.startsWith("{") ? JSON.parse(TK_KURS_SCHALTER) : TK_KURS_SCHALTER);
  if (DAUER_SCHALTER) await seite.evaluate((w) => window.__arena.dauerBloecke(w), DAUER_SCHALTER);
  if (B_INHALT_SCHALTER) await seite.evaluate((w) => window.__arena.buehneInhalt(w), B_INHALT_SCHALTER.startsWith("{") ? JSON.parse(B_INHALT_SCHALTER) : B_INHALT_SCHALTER);
  if (SPIELZEIT_SCHALTER) await seite.evaluate((w) => window.__arena.spielzeit(w), SPIELZEIT_SCHALTER.startsWith("{") ? JSON.parse(SPIELZEIT_SCHALTER) : SPIELZEIT_SCHALTER);
  schalterGesetzt = await setzeBuehneSchalter(seite, BUEHNE_SCHALTER);
  staffelPaarGesetzt = await setzeStaffelPaarSonde(seite, STAFFEL_PAAR_SCHALTER);
  kontaktGesetzt = await setzeKontaktSchalter(seite, KONTAKT_SCHALTER);
  strategieGesetzt = await setzeStrategieSchalter(seite, STRATEGIE_SCHALTER);

  if (!EINZELKADER && !kaderFamilie) {
    const gebaut = await baueSynthetischeKaderFamilie(seite);
    kaderFamilie = gebaut.familie;
    kaderQuelle = gebaut.quelle + " (Kopfkommentar dieses Skripts erklaert, wann das greift)";
  }

  const alleDisz = NUR.length ? NUR : await seite.evaluate(() => window.__arena.motoren());

  zeilen = [];
  const profile = KULISSE ? await seite.evaluate(() => (window.__arena.kulisseProfile ? window.__arena.kulisseProfile() : {})) : {};
  for (const d of alleDisz) {
    const varianten = !KULISSE ? [null]
      : KULISSE === "alle" ? (profile[d] ? profile[d].varianten : [null])
      : [KULISSE];
    for (const kulisse of varianten) {
      const familie = EINZELKADER ? null : familieFuerGastModus(kaderFamilie, d, GAST_MODUS);
      const schluessel = messSchluessel({
        disziplin: d, motor: NODE ? "node" : "chromium", skriptVersion: MESSSKRIPT_VERSION,
        mockupVerzeichnis: process.env.OLY_SEITE ? path.dirname(path.resolve(process.env.OLY_SEITE)) : path.join(WURZEL, "public/mockups"),
        parameter: {
          spiele: SPIELE, kulisse, einzelkader: EINZELKADER, bootstrap: BOOTSTRAP_UNSICHERHEIT, gastModus: GAST_MODUS,
          // alle Schalter (Reihenfolge egal), ohne die Cache- und Gast-Schalter (der Gast-Modus steht oben als eigenes Feld);
          // Kaderquelle als Inhaltshash
          schalter: roheArgs.filter((a) => a.startsWith("--") && !IST_CACHE_SCHALTER(a) && !IST_GAST_SCHALTER(a)).sort(),
          kader: familie ? createHash("sha256").update(JSON.stringify(familie)).digest("hex") : null,
        },
      });
      const { ergebnis: z } = await messeMitCache({ disziplin: kulisse ? `${d}@${kulisse}` : d, schluessel, schalter: CACHE_SCHALTER },
        async () => {
          // Einzelkader: der geladene Gastkader wird fuer diese Disziplin sortiert und danach zurueckgestellt.
          const gastVorher = GAST_SORTIERT && !familie ? await setzeGastSortiert(seite, d) : null;
          try {
            return await disziplinMessen(seite, d, {
              n: SPIELE, kaderFamilie: familie,
              ...(JE_SEITE ? { jeSeite: JE_SEITE } : {}),
              ...(MUTATOREN ? { mutatoren: MUTATOREN } : {}),
              ...(kulisse ? { kulisse } : {}),
            });
          } finally { await stelleGastZurueck(seite, gastVorher); }
        });
      if (kulisse) z.d = `${z.d}@${kulisse}`;
      zeilen.push(z);
    }
  }
} finally {
  if (browser) await browser.close();
  if (nodeSeite) nodeSeite.schliessen();
}

const titel = EINZELKADER
  ? `Rangtreue aller Disziplinen — ${SPIELE} Spiele je Disziplin, EIN Kader (--einzelkader, nicht abnahmefaehig)`
  : `Rangtreue aller Disziplinen — ${SPIELE} Spiele je Kader-Variante, ${kaderFamilie.length} Varianten je Disziplin\nKader-Quelle: ${kaderQuelle}`;
console.log(titel + "\n" + gastModusText(GAST_MODUS) + (MUTATOREN ? `\nMutatoren: ${MUTATOREN}` : "") + (KULISSE ? `\nKulisse: ${KULISSE}` : "")
  + (schalterGesetzt ? `\n${buehneSchalterText(schalterGesetzt)}` : "")
  + (staffelPaarGesetzt ? `\n${staffelPaarSchalterText(staffelPaarGesetzt)}` : "")
  + (kontaktGesetzt ? `\n${kontaktSchalterText(kontaktGesetzt)}` : "")
  + (strategieGesetzt ? `\n${strategieSchalterText(strategieGesetzt)}` : "") + "\n");
console.log("Disziplin           Chassis     Teiln.  rho je Spiel (Median)  Spannweite  rho Saison (Median)  Spannweite   Abnahme");
// GENERISCHE-CHASSIS-WARNUNGEN SAMMELN (Task #193, N4): jede Zeile, deren Disziplin in
// generischeChassisWarnung() steht, bekommt zusaetzlich eine Fussnote nach der Tabelle --
// additiv, aendert keine gemessene Zahl, s. Kommentar an generischeChassisWarnung() selbst.
const chassisWarnungen = [];
for (const z of zeilen.sort((a, b) => (b.spielMed ?? -9) - (a.spielMed ?? -9))) {
  if (z.fehler) { console.log(z.d.padEnd(20) + "— " + z.fehler); continue; }
  const warnung = generischeChassisWarnung(z.d);
  if (warnung) chassisWarnungen.push(`${z.d}: ${warnung}`);
  const ok = rhoAbnahmeLabel(z.spielMed);
  console.log(z.d.padEnd(20) + (z.chassis || "").padEnd(12)
    + String(z.teilnehmer).padStart(5)
    + z.spielMed.toFixed(3).padStart(23) + z.spielSpan.toFixed(3).padStart(12)
    + z.saisonMed.toFixed(3).padStart(21) + z.saisonSpan.toFixed(3).padStart(12)
    + "   " + ok + (warnung ? "   [s. Fussnote unten]" : ""));
  // MEDIAN-UNSICHERHEIT (M0, 20.09.2026, additiv hinter --bootstrap-unsicherheit, s.
  // Kopfkommentar). Nur sinnvoll mit einer Kader-Familie (z.varianten) und mindestens zwei
  // Paarungen — sonst ist "Bootstrap ueber eine Ziehung" nur wieder dieselbe eine Zahl.
  if (BOOTSTRAP_UNSICHERHEIT && z.varianten && z.varianten.length >= 2) {
    const u = bootstrapMedianUnsicherheit(z.varianten.map((v) => v.spiel));
    console.log(`  Median-Unsicherheit (90%-Bootstrap-CI, ${u.n} Paarungen, ${u.wiederholungen} Ziehungen): `
      + `Breite ${u.breite.toFixed(3)} [${u.unten.toFixed(3)}, ${u.oben.toFixed(3)}]`);
  }
  // FELDSPIELER-ONLY (Fable-Recherche 1.1/3.1): nur ausgefuellt, wenn die Disziplin eine
  // Rolle mit eigener, andersartiger Wertformel kennt (heute nur Hockeys Torwart) — die
  // Zwoelfer-Zahl oben bleibt die, gegen die pruefe-rangtreue-schranke.mjs misst (das reale
  // Spiel FELDET den Torwart mit), diese Zeile ist die ehrlichere Frage "belohnt die
  // Feldspieler-Mechanik das Richtige?", s. docs/design/stand-aller-disziplinen.md.
  if (z.spielMedFeld != null) {
    const okFeld = rhoAbnahmeLabel(z.spielMedFeld);
    console.log("  davon nur Feldspieler".padEnd(32)
      + String(z.teilnehmerFeld).padStart(5)
      + z.spielMedFeld.toFixed(3).padStart(23) + z.spielSpanFeld.toFixed(3).padStart(12)
      + z.saisonMedFeld.toFixed(3).padStart(21) + z.saisonSpanFeld.toFixed(3).padStart(12)
      + "   " + okFeld);
  }
}
console.log("\nSchranke: rho je Spiel (Median ueber die Kader-Familie) mindestens 0,75 (harte Mindestschranke, Chris 17.11.),");
console.log("Ziel ueber 0,80, angestrebt 0,85 (CLAUDE.md, gilt fuer alle Disziplinen).");
if (!EINZELKADER) {
  console.log("Spannweite = Kaderrauschen bei UNVERAENDERTER Mechanik — eine Rezeptaenderung, die kleiner");
  console.log("bewegt als die Spannweite einer Disziplin, ist von Null nicht unterscheidbar (s.");
  console.log("docs/design/messgrundlage-kaderfest.md).");
}
console.log("Seitenfehler: " + (fehler.length ? fehler.slice(0, 3).join(" | ") : "keine"));
if (chassisWarnungen.length) console.log("\n" + chassisWarnungen.join("\n\n"));
