// ===================================================================================
// WAS TREIBT DIE LEUTE AN? — die Abnahmemessung fuer den Arena-Entwurf.
//
// Chris' Grundsatz: "immer ueber die diszi gewichtungen gehen um zu schauen was die
// leute antreibt". Die Gewichtsmatrix einer Disziplin ist die Ansage; die Mechanik hat
// sie einzuloesen. Dieses Skript prueft, ob sie das tut — es hebt bei je einem
// Teilnehmer je ein Attribut an und misst, wie viel besser er dadurch abschneidet.
//
// Ausgegeben wird der Einflussvektor und die Abweichung zur Matrix in Prozentpunkten
// (Pp). Konkret: die Matrix sagt "Speed zaehlt im TDM 0 % zur Wertung". Gemessen trug
// Speed aber 43 % des Kampfergebnisses — eine Luecke von 43 Punkten bei nur diesem einen
// Attribut. Ueber alle zwoelf Attribute aufsummiert (Betraege, nicht Vorzeichen) ergibt
// das die Abweichung. NULL Pp hiesse: die Mechanik belohnt exakt das, was die Wertung
// bepreist. Je hoeher die Zahl, desto mehr belohnt die Mechanik etwas anderes.
//
//   node scripts/messe-arena-einfluss.mjs                → Serie + Spurt-Einfluss
//   node scripts/messe-arena-einfluss.mjs spurt 12       → nur Spurt, 12 Laeufe
//   node scripts/messe-arena-einfluss.mjs tdm 2          → TDM (dauert Minuten, s.u.)
//
// KOSTEN. Ein Rennen rechnet in Millisekunden, ein Teamfight in Sekunden. Die Messung
// braucht (Attribute x Teilnehmer x Laeufe) Durchgaenge — im Spurt sind das bei n=12
// rund 1150 Rennen in zwei Sekunden, im TDM bei n=2 rund 150 Kaempfe in gut zwei
// Minuten. Fuer TDM also klein anfangen.
// ===================================================================================
import { chromium } from "playwright";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { writeFileSync, existsSync } from "node:fs";
import {
  buehneSchalterAusArgs, setzeBuehneSchalter, buehneSchalterText,
  staffelPaarSchalterAusArgs, setzeStaffelPaarSonde, staffelPaarSchalterText,
  kontaktSchalterAusArgs, setzeKontaktSchalter, kontaktSchalterText,
  strategieSchalterAusArgs, setzeStrategieSchalter, strategieSchalterText,
  generischeChassisWarnung, setzeGastSortiert, stelleGastZurueck, IST_GAST_SCHALTER, gastModusAusArgs, gastModusText,
} from "./lib/rangtreue-messung.mjs";
import { messSchluessel, messeMitCache, cacheSchalterAusArgs, IST_CACHE_SCHALTER } from "./lib/messcache.mjs";

// MESSCACHE (Backlog #24, scripts/lib/messcache.mjs): die Messung je Disziplin (und Kulissen-Variante) wird unter
// einem Hash abgelegt (Parameter inkl. Saatversatz); --ohne-cache = weder lesen noch schreiben, --cache-neu = neu
// messen. Bei jeder Aenderung an der Messlogik dieses Skripts die Versionsnummer hochzaehlen.
const MESSSKRIPT_VERSION = "messe-arena-einfluss/1";

// Additive Schalter (29.09., MUTATOR ORGANISCH), in beliebiger Position, ohne sie unveraendertes
// Verhalten der Positionsargumente:
//   --mutatoren=je-lauf|aus|fest  wie die Mutator-Traits waehrend der Messung stehen (einflussVon,
//                                 battle-mode.engine.js; Standard der Engine: "je-lauf", gepaart)
//   --saat-versatz=N              zweiter, unabhaengiger Saatstrom (z.B. 10000000), wie im Handbuch
//                                 fuer die Pp-Abnahme gefordert
const schalter = process.argv.slice(2).filter((a) => a.startsWith("--") && !IST_CACHE_SCHALTER(a));
const CACHE_SCHALTER = cacheSchalterAusArgs(process.argv.slice(2));
const positionen = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const schalterWert = (name) => schalter.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const MUTATOR_MODUS = schalterWert("mutatoren") ?? null;
// --breaking-format=gauntlet|<json> (22.11., additiv): Breaking-Format fuer die Messung (Messhebel `breakingFormat`); ohne den
// Schalter gilt der Motor-Standard (Tag-Team). Der Wert darf ein "=" im JSON enthalten, daher nicht ueber schalterWert().
const BR_FORMAT = (schalter.find((a) => a.startsWith("--breaking-format=")) ?? "").slice("--breaking-format=".length) || null;
const SAAT_VERSATZ = Number(schalterWert("saat-versatz") ?? 0);
// --je-seite=N (27.10., additiv): Kadergroesse einer ARENA-Disziplin fuer diese Messung (z.B.
// Battlefield 2/4/6 je Seite). Ohne den Schalter misst das Skript bei ARENA_ART[d].jeSeite wie bisher.
const JE_SEITE = Number(schalterWert("je-seite") ?? 0) || null;
// --kulisse=<id>|alle und --ziel=matrix|variante (Oberflaechen-Effekte 08.11., Konzept Abschnitt
// 7): pinnt die Kulissen-Variante fuer die ganze Messung; "alle" misst jede Variante der
// Disziplin einzeln. --ziel=variante misst gegen W_variante = Matrix + K[d][v] statt gegen die
// Matrix (ohne --kulisse wirkungslos). Ohne beide Schalter exakt wie vorher.
const KULISSE = schalterWert("kulisse") ?? null;
const ZIEL = schalterWert("ziel") ?? null;
// --rohdaten=<datei.json> (10.11., additiv): schreibt zusaetzlich die ROHEN Attributgewinne
// (`reihen[].gewinn` aus einflussVon, mittlerer Spielwert-Gewinn je +15 auf dem Attribut) samt
// Matrix, n, Saatversatz und gemessener Datei als JSON. Grund: bei Hockey ist ein einzelner
// n=48-Strom zu verrauscht fuer die Abnahme (Rauschboden 35-40 Pp, docs/design/hockey-pp-
// messbasis-10-11.md Abschnitt 3); abnahmefaehig ist erst der GEPOOLTE Wert ueber drei Stroeme,
// und Poolen geht nur ueber die Gewinne, nicht ueber die gerundeten Anteile. Poolen:
// `node scripts/poole-arena-einfluss.mjs a.json b.json c.json`. Ohne den Schalter unveraendert.
const ROHDATEN = schalterWert("rohdaten") ?? null;
// --flags=... / --haltung-heim=... / --haltung-gast=... (NACHT-PAKET-SCHALTER, 04./05.10., additiv),
// s. scripts/lib/rangtreue-messung.mjs. Ohne sie misst das Skript den Motor mit allen Flags aus.
const BUEHNE_SCHALTER = buehneSchalterAusArgs(schalter);
// --staffel-paare=zufall|alle|stufe:N (STAFFEL O7, 11.10., additiv), s. scripts/lib/rangtreue-messung.mjs.
const STAFFEL_PAAR_SCHALTER = staffelPaarSchalterAusArgs(schalter);
const KONTAKT_SCHALTER = kontaktSchalterAusArgs(schalter);   // --kontakt=..., s. rangtreue-messung.mjs
const STRATEGIE_SCHALTER = strategieSchalterAusArgs(schalter);   // --strategie=..., s. rangtreue-messung.mjs
process.argv = [process.argv[0], process.argv[1], ...positionen];
const disziplin = process.argv[2] || "spurt";
// WIE VIELE LAEUFE ES BRAUCHT — nachgemessen, nicht gewaehlt.
//
// Zwoelf Laeufe sind zu wenig, und zwar nicht harmlos zu wenig: sie sind SYSTEMATISCH zu
// guenstig. Bei kleiner Stichprobe greifen ein paar Attribute den ganzen positiven Gewinn
// ab und der Rest liest null; weil die Anteile nur ueber die positiven Gewinne normiert
// werden, sieht das Ergebnis geordneter aus, als es ist. Gemessen: Spurt 40,9 Pp bei
// n = 12 gegen 54,7 Pp bei n = 48, Climbing 28,9 gegen 37,2.
//
// Noch groesser ist der Bedarf, wenn sich mehrere Teilnehmer EIN Ergebnis teilen. In der
// Staffel haengen sechs Laeufer an einer Teamzeit: dort las bei n = 12 jedes Attribut
// entweder 0 % oder einen Ausreisser (Charisma 40 % bei Matrixgewicht 10), und erst ab
// etwa 120 Laeufen wird die Reihenfolge stabil.
const VORGABE = { staffel: 144 };
const laeufe = Number(process.argv[3] || VORGABE[disziplin] || 48);
// Dritter Aufrufwert: ein anderer Entwurf. Nuetzlich, um eine lange TDM-Messung gegen
// eine eingefrorene Kopie laufen zu lassen, waehrend am Original weitergearbeitet wird.
//
// OHNE diesen Aufrufwert wird das Mockup RELATIV ZU DIESEM SKRIPT aufgeloest, nicht mehr
// ueber ein absolutes Literal auf den Haupt-Checkout. Das Literal war ein stiller Fehler,
// den ein Opus-Review am Hockey-Plan gefunden hat (01.09.): in einem Worktree — und jede
// Agenten-Runde arbeitet in einem — mass das Skript ohne vierten Aufrufwert klaglos die
// Datei des HAUPT-Checkouts statt der eigenen. Es schlug dabei nicht fehl, es mass nur das
// Falsche, und zwar genau dann, wenn man eine Aenderung abnehmen wollte. Die Abnahme der
// naechsten Hockey-Schritte haengt an diesem Werkzeug, deshalb steht die Reparatur vor
// ihnen (Plan Teil H.4, "PR -1"). pathToFileURL statt "file://"+pfad, damit Leerzeichen
// und Sonderzeichen im Pfad korrekt kodiert werden.
const pfad = process.argv[4]
  ? resolve(process.argv[4])
  : resolve(dirname(fileURLToPath(import.meta.url)), "..", "public", "mockups", "battle-mode.html");
const datei = pathToFileURL(pfad).href;

const festerPfad = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
// --node (Basketball-Bau 28.11., additiv): derselbe Messcode ueber den Node-Motor (scripts/lib/node-arena-seite.mjs, bitgleich zu
// Chromium laut Fingerabdruck) statt Chromium -- ohne Browser und ohne Aufnahme-Sperre. Ohne den Schalter unveraendert Chromium.
const NODE = schalter.includes("--node");
// --basketball-regel=puste|<json> (28.11., additiv): Messhebel `basketballRegel` des Motors; ohne den Schalter der Motor-Standard.
// --hockey-rollen=alt|<json> (28.11., additiv): Messhebel `hockeyRollen` des Motors; ohne den Schalter der Motor-Standard.
const HK_ROLLEN = (schalter.find((a) => a.startsWith("--hockey-rollen=")) ?? "").slice("--hockey-rollen=".length) || null;
// --hockey-modus=shootout|feld|<json> (Hockey-Shootout, 29.11., additiv): Messhebel `hockeyModus` des Motors; ohne den Schalter das Feldspiel.
const HK_MODUS = (schalter.find((a) => a.startsWith("--hockey-modus=")) ?? "").slice("--hockey-modus=".length) || null;
// --basketball-format=dreier|standard|<json> (Basketball Dreier-Shootout, 29.11., additiv): Messhebel `basketballFormat` des Motors.
const BB_FORMAT = (schalter.find((a) => a.startsWith("--basketball-format=")) ?? "").slice("--basketball-format=".length) || null;
// --gewichtheben-format=schicht|standard|<json> (Gewichtheben "Die Schicht", 29.11., additiv): Messhebel `gewichthebenFormat` des Motors.
const GH_FORMAT = (schalter.find((a) => a.startsWith("--gewichtheben-format=")) ?? "").slice("--gewichtheben-format=".length) || null;
// --football-format=goalline|standard|<json> (Football Goal-Line-Stand, 30.11., additiv): Messhebel `footballFormat` des Motors; ohne den Schalter das Football-Spiel.
const FB_FORMAT = (schalter.find((a) => a.startsWith("--football-format=")) ?? "").slice("--football-format=".length) || null;
const BB_REGEL = (schalter.find((a) => a.startsWith("--basketball-regel=")) ?? "").slice("--basketball-regel=".length) || null;
// --zeitfahren-strecke=alt|lang|<json> (28.11., additiv): Messhebel `zeitfahrenStrecke` des Motors (docs/design/zeitfahren-laenger-28-11.md);
// ohne den Schalter die Motor-Vorgabe "lang".
const BAHN_KONTAKT = (schalter.find((a) => a.startsWith("--bahn-kontakt=")) ?? "").slice("--bahn-kontakt=".length) || null;   // 13.12. H4b: neu|alt
const ZF_TYP = (schalter.find((a) => a.startsWith("--zeitfahren-typ=")) ?? "").slice("--zeitfahren-typ=".length) || null;   // 14.12. Streckentypen: flach|bergig|kopfstein|dirt|klassisch
const ZF_STRECKE = (schalter.find((a) => a.startsWith("--zeitfahren-strecke=")) ?? "").slice("--zeitfahren-strecke=".length) || null;
// --takeshi-kurs=alt|lang|<json> (29.11., additiv): Messhebel `takeshiKurs` des Motors (docs/design/spieldauer-runde2-29-11.md);
// ohne den Schalter die Motor-Vorgabe "lang".
const TK_KURS = (schalter.find((a) => a.startsWith("--takeshi-kurs=")) ?? "").slice("--takeshi-kurs=".length) || null;
// --buehne-inhalt=alt|neu|<json> (29.11., additiv): Messhebel `buehneInhalt` des Motors (docs/design/buehne-mehr-inhalt-29-11.md);
// ohne den Schalter die Motor-Vorgabe "neu" (drei Runden/Gaenge/Partien).
// --spielzeit=alt|kurz|<json> (30.11., additiv): Messhebel `spielzeit` des Motors (docs/design/lange-disziplinen-kuerzen-30-11.md).
const SPIELZEIT = (schalter.find((a) => a.startsWith("--spielzeit=")) ?? "").slice("--spielzeit=".length) || null;
const DAUER = (schalter.find((a) => a.startsWith("--dauer=")) ?? "").slice("--dauer=".length) || null;
const B_INHALT = (schalter.find((a) => a.startsWith("--buehne-inhalt=")) ?? "").slice("--buehne-inhalt=".length) || null;
let nodeSeite = null;
const browser = NODE ? {
  async close() { if (nodeSeite) nodeSeite.schliessen(); },
} : await chromium.launch(
  existsSync(festerPfad) ? { executablePath: festerPfad } : {},
);
if (NODE) {
  const { oeffneNodeSeite } = await import("./lib/node-arena-seite.mjs");
  nodeSeite = await oeffneNodeSeite(dirname(pfad));
}
const seite = NODE ? {
  evaluate: (fn, arg) => nodeSeite.evaluate(fn, arg),
  addInitScript: async () => {}, on: () => {}, goto: async () => {}, waitForFunction: async () => {},
} : await browser.newPage();
// KEIN AUDIOCONTEXT IM MESSLAUF (Speicherleck-Fix, 01.10.). einflussVon() laeuft als EIN
// synchroner evaluate()-Aufruf ueber (1 + 12 x Teilnehmer) x n Spiele. Die Ton-Schicht
// (sfx()/ton*, battle-mode.engine.js) baut dabei je Ereignis frische WebAudio-Knoten
// (Oszillator/Filter/Gain an ctx.destination) -- Breaking allein rund 600 sfx()-Aufrufe je
// Spiel (Herzschlag/Hieb/Freeze aus stepCypher()). Headless-Chromium startet den Kontext
// ohne Nutzergeste als "running"; abgelaufene Knoten gibt Chromium aber erst in einer
// Main-Thread-Aufgabe NACH dem laufenden Skript frei, und das kommt hier erst nach Minuten
// bis Stunden. Gemessen: ~2 GB Renderer-RSS je Lauf, bei n=12 der cgroup-OOM-Kill.
// Die Engine sieht den fehlenden Kontext bereits als Messfall vor ("ohne AudioContext
// (Messlaeufe) ist sfx() ohnehin ein No-Op", tonKontext() faengt den Fehler ab), und die
// Ton-Schicht ruft vertraglich nie rr() und schreibt nie auf Teilnehmer -- die Messwerte
// bleiben bit-identisch (nachgemessen, s. PR).
await seite.addInitScript(() => {
  window.AudioContext = undefined;
  window.webkitAudioContext = undefined;
});
const fehler = [];
seite.on("pageerror", (e) => fehler.push(String(e)));
await seite.goto(datei, { waitUntil: "networkidle" });
await seite.waitForFunction(() => window.__arena, null, { timeout: 30000 });
// P4 (docs/design/formkarten-motor-p4-11-11.md): OLY_FORM_MODUS=echt misst mit einem
// Einsatzlisten-Szenario je Seite statt der Ersatzkarte. Ohne die Variable unveraendert.
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
if (BR_FORMAT) await seite.evaluate((w) => window.__arena.breakingFormat(w), BR_FORMAT.startsWith("{") ? JSON.parse(BR_FORMAT) : BR_FORMAT);
if (BB_REGEL) await seite.evaluate((w) => window.__arena.basketballRegel(w), BB_REGEL.startsWith("{") ? JSON.parse(BB_REGEL) : BB_REGEL);
if (HK_ROLLEN) await seite.evaluate((w) => window.__arena.hockeyRollen(w), HK_ROLLEN.startsWith("{") ? JSON.parse(HK_ROLLEN) : HK_ROLLEN);
if (HK_ROLLEN) console.log(`Hockey-Rollen: ${HK_ROLLEN}`);
if (HK_MODUS) await seite.evaluate((w) => window.__arena.hockeyModus(w), HK_MODUS.startsWith("{") ? JSON.parse(HK_MODUS) : HK_MODUS);
if (HK_MODUS) console.log(`Hockey-Modus: ${HK_MODUS}`);
if (BB_FORMAT) await seite.evaluate((w) => window.__arena.basketballFormat(w), BB_FORMAT.startsWith("{") ? JSON.parse(BB_FORMAT) : BB_FORMAT);
if (BB_FORMAT) console.log(`Basketball-Format: ${BB_FORMAT}`);
if (GH_FORMAT) await seite.evaluate((w) => window.__arena.gewichthebenFormat(w), GH_FORMAT.startsWith("{") ? JSON.parse(GH_FORMAT) : GH_FORMAT);
// OLY_MESS_MATRIX_STAND=alt|speed-tdm (30.12.): Messhebel `matrixStand` (Speed ins TDM, Power ans Gewichtheben).
if (process.env.OLY_MESS_MATRIX_STAND) await seite.evaluate((w) => window.__arena.matrixStand(w), process.env.OLY_MESS_MATRIX_STAND);
if (GH_FORMAT) console.log(`Gewichtheben-Format: ${GH_FORMAT}`);
if (FB_FORMAT) await seite.evaluate((w) => window.__arena.footballFormat(w), FB_FORMAT.startsWith("{") ? JSON.parse(FB_FORMAT) : FB_FORMAT);
if (FB_FORMAT) console.log(`Football-Format: ${FB_FORMAT}`);
if (ZF_STRECKE) await seite.evaluate((w) => window.__arena.zeitfahrenStrecke(w), ZF_STRECKE.startsWith("{") ? JSON.parse(ZF_STRECKE) : ZF_STRECKE);
if (ZF_STRECKE) console.log(`Zeitfahren-Strecke: ${ZF_STRECKE}`);
if (BAHN_KONTAKT) await seite.evaluate((w) => window.__arena.bahnKontakt(w), BAHN_KONTAKT);
if (BAHN_KONTAKT) console.log(`Bahn-Kontakt: ${BAHN_KONTAKT}`);
if (ZF_TYP) await seite.evaluate((w) => window.__arena.zeitfahrenTyp(w), ZF_TYP.startsWith("{") ? JSON.parse(ZF_TYP) : ZF_TYP);
if (ZF_TYP) console.log(`Zeitfahren-Typ: ${ZF_TYP}`);
if (TK_KURS) await seite.evaluate((w) => window.__arena.takeshiKurs(w), TK_KURS.startsWith("{") ? JSON.parse(TK_KURS) : TK_KURS);
if (TK_KURS) console.log(`Takeshi-Kurs: ${TK_KURS}`);
if (DAUER) await seite.evaluate((w) => window.__arena.dauerBloecke(w), DAUER);
if (B_INHALT) await seite.evaluate((w) => window.__arena.buehneInhalt(w), B_INHALT.startsWith("{") ? JSON.parse(B_INHALT) : B_INHALT);
if (B_INHALT) console.log(`Buehne-Inhalt: ${B_INHALT}`);
if (SPIELZEIT) await seite.evaluate((w) => window.__arena.spielzeit(w), SPIELZEIT.startsWith("{") ? JSON.parse(SPIELZEIT) : SPIELZEIT);
if (SPIELZEIT) console.log(`Spielzeit: ${SPIELZEIT}`);
if (NODE || BB_REGEL) console.log([NODE ? "Motor: Node (--node)" : null, BB_REGEL ? `Basketball-Regel: ${BB_REGEL}` : null].filter(Boolean).join(", "));
const schalterGesetzt = await setzeBuehneSchalter(seite, BUEHNE_SCHALTER);
const staffelPaarGesetzt = await setzeStaffelPaarSonde(seite, STAFFEL_PAAR_SCHALTER);
const kontaktGesetzt = await setzeKontaktSchalter(seite, KONTAKT_SCHALTER);
const strategieGesetzt = await setzeStrategieSchalter(seite, STRATEGIE_SCHALTER);

const motoren = await seite.evaluate(() => window.__arena.motoren());
if (!motoren.includes(disziplin)) {
  console.error(`Fuer "${disziplin}" ist kein Motor angemeldet. Vorhanden: ${motoren.join(", ")}`);
  await browser.close();
  process.exit(1);
}

// WARNUNG VOR DEM LANGEN MESSLAUF, NICHT NUR DANACH (Task #193, N4): wer das Skript
// abbricht oder nur den Anfang sieht, soll die Einschraenkung trotzdem sehen -- s.
// generischeChassisWarnung() in lib/rangtreue-messung.mjs.
// GAST-MODUS (07.12., docs/design/sonden-gast-symmetrie-07-12.md): STANDARD "sym" -- den geladenen Gastkader fuer diese Messung
// nach Disziplinwert ordnen, damit der Aufstellungs-Rueckfall der Engine auf beiden Seiten die besten n stellt. Rueckweg:
// --gast-unsortiert (oder --alt-sonde). Beim eingebauten Testkader ist das in 18 von 20 Disziplinen eingabegleich (dort ist OPP
// schon nach Disziplinwert geordnet), nur TDM und Spurt aendern die Reihenfolge (Abschnitt 4 des Dokuments).
const GAST_MODUS = gastModusAusArgs(schalter);
const GAST_SORTIERT = GAST_MODUS === "sym";
const gastVorher = GAST_SORTIERT ? await setzeGastSortiert(seite, disziplin) : null;
console.log(gastModusText(GAST_MODUS));

const chassisWarnung = generischeChassisWarnung(disziplin);
if (chassisWarnung) console.log(chassisWarnung + "\n");

const profile = KULISSE ? await seite.evaluate(() => (window.__arena.kulisseProfile ? window.__arena.kulisseProfile() : {})) : {};
const kulissen = !KULISSE ? [null]
  : KULISSE === "alle" ? (profile[disziplin] ? profile[disziplin].varianten : [null])
  : [KULISSE];
for (const kulisse of kulissen) {
const opt = kulisse ? { kulisse, ...(ZIEL ? { ziel: ZIEL } : {}) } : undefined;
const start = Date.now();
const schluessel = messSchluessel({
  disziplin, motor: NODE ? "node" : "chromium", skriptVersion: MESSSKRIPT_VERSION, mockupVerzeichnis: dirname(pfad),
  parameter: { laeufe, saatVersatz: SAAT_VERSATZ, mutatoren: MUTATOR_MODUS, jeSeite: JE_SEITE, opt: opt ?? null, gastModus: GAST_MODUS,
    schalter: schalter.filter((a) => !IST_GAST_SCHALTER(a)).sort() },
});
const { ergebnis: e, ausCache } = await messeMitCache({ disziplin: kulisse ? `${disziplin}@${kulisse}` : disziplin, schluessel, schalter: CACHE_SCHALTER },
  () => seite.evaluate(
  ([d, n, versatz, modus, js, opt]) => {
    const st = window.setTimeout;
    window.setTimeout = () => 0;
    try {
      return window.__arena.einflussVon(d, n, undefined, versatz, modus ?? undefined, js ?? undefined, opt ?? undefined);
    } finally {
      window.setTimeout = st;
    }
  },
  [disziplin, laeufe, SAAT_VERSATZ, MUTATOR_MODUS, JE_SEITE, opt ?? null],
));
const dauer = ausCache ? "aus Cache" : ((Date.now() - start) / 1000).toFixed(0);

console.log(`Gemessene Datei: ${pfad}`);
console.log(`${e.disziplin} — ${e.laeufe} Laeufe, Anhebung +${e.anhebung}, ${ausCache ? dauer : dauer + "s"}`
  + (e.mutatorModus ? `, Mutatoren ${e.mutatorModus}` : "") + (SAAT_VERSATZ ? `, Saatversatz ${SAAT_VERSATZ}` : ""));
if (kulisse) console.log(`Kulisse: ${kulisse} (Ziel: ${e.ziel === "variante" ? "W_variante = Matrix + Kulissen-Profil" : "Matrix"})`);
if (JE_SEITE) console.log(`Kadergroesse: ${JE_SEITE} je Seite (--je-seite)`);
if (schalterGesetzt) console.log(buehneSchalterText(schalterGesetzt));
if (staffelPaarGesetzt) console.log(staffelPaarSchalterText(staffelPaarGesetzt));
if (kontaktGesetzt) console.log(kontaktSchalterText(kontaktGesetzt));
if (strategieGesetzt) console.log(strategieSchalterText(strategieGesetzt));
console.log(`Abweichung zur ${e.ziel === "variante" ? "Variantengewichtung" : "Matrix"}: ${e.abweichungPp} Pp\n`);
console.log(`Attribut          Anteil   ${e.ziel === "variante" ? "  Ziel" : "Matrix"}   Differenz`);
const matrix = e.zielGewichte || await seite.evaluate((d) => window.__arena.matrix(d), disziplin);
for (const r of e.reihen) {
  const soll = matrix[r.attribut] || 0;
  const diff = r.anteil - soll;
  console.log(
    `${r.attribut.padEnd(15)} ${String(r.anteil).padStart(6)} % ${String(soll).padStart(6)}   ` +
      `${(diff > 0 ? "+" : "") + diff.toFixed(1)}`,
  );
}
if (ROHDATEN) {
  // Mit --kulisse=alle bekommt jede Variante eine eigene Datei (<name>.<variante>.json).
  const rohPfad = resolve(kulissen.length > 1 && kulisse ? ROHDATEN.replace(/(\.json)?$/, `.${kulisse}.json`) : ROHDATEN);
  writeFileSync(rohPfad, JSON.stringify({
    disziplin: e.disziplin, laeufe: e.laeufe, anhebung: e.anhebung, mutatorModus: e.mutatorModus ?? null,
    saatVersatz: SAAT_VERSATZ, gastModus: GAST_MODUS, kulisse: kulisse ?? null, ziel: e.ziel ?? "matrix", jeSeite: JE_SEITE, datei: pfad, dauerSekunden: ausCache ? null : Number(dauer),
    abweichungPp: e.abweichungPp, seitenfehler: fehler.length, matrix,
    reihen: e.reihen.map((r) => ({ attribut: r.attribut, gewinn: r.gewinn, anteil: r.anteil })),
  }, null, 2) + "\n");
  console.log(`\nRohdaten geschrieben: ${rohPfad}`);
}
if (kulissen.length > 1) console.log("");
}
await stelleGastZurueck(seite, gastVorher);
console.log("\nSeitenfehler:", fehler.length ? fehler.slice(0, 5) : "keine");
if (chassisWarnung) console.log("\n" + chassisWarnung);
await browser.close();
