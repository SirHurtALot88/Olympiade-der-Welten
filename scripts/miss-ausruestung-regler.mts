// ===================================================================================
// AUSRUESTUNG PHASE 2: REGLER-MESSUNG AUF DEM GEBAUTEN WEG (07.12., docs/design/ausruestung-regler-messung-07-12.md)
//
// Frage (Chris' Entscheidung 3 vom 06.12.): Katalogwerte bleiben, gedreht wird am Regler. Welcher Regler trifft die
// Siegquoten-Korridore je Stufe (Standard 50,5-52 %, Selten 52-54 %, Episch 54-57 %, Legendaer 57-62 %)?
//
// UNTERSCHIED ZUR STICHPROBE VOM 06.12. (scripts/miss-ausruestung-spiegel.mjs): die legte Attributpunkte direkt auf
// `a`/`d` der Messkader. Hier geht der Aufschlag den GEBAUTEN Weg der Buchung:
//   1. Die Zahl je Spieler kommt aus `ausruestungWirkung()` (lib/ausruestung/ausruestung-wirkung.ts) auf einem kleinen,
//      echten Spielstand (Battle-Modus, Stempel aus dem Schalter, Regler ueber `OLY_AUSRUESTUNG_REGLER`): Formel, Rundung,
//      Deckel, Regler, eingeschraenkte und zweischneidige Affixe genau wie in der Buchung. Verteilt wird mit dem echten
//      `automatischAusruesten()` (dieselbe Gier wie Knopf, KI und Halbautomatik).
//   2. Die Zahl geht in den FORMKANAL des Motors, genau wie `buildArenaAufstellung()` sie in `place[name].form` addiert
//      (`form = formkanal + ausruestung`): ein Mess-Patch auf einer TEMPORAEREN KOPIE der Engine umhuellt `formEchtVon()`
//      so, dass zum Formwert des Spielers (Messkarte bzw. Ersatzkarte, wie ohne Ausruestung) der Aufschlag addiert wird.
//      `breitPunkteVon()` liest daraus `form + Intensitaet`, also wirkt der Aufschlag ueber Eignung UND Attribut-
//      Aufschlag (`mitAufschlag`) wie jede gespielte Formkarte. Ohne Eintrag liefert die Huelle exakt das Original
//      (Selbsttest `--selbsttest`: bitgleich zur ungepatchten Engine). Die eingecheckte Engine bleibt unberuehrt.
//
// SPIEGELKADER: gleiches Team gegen sich (zweite Seite umbenannte Kopien), fuenf Paarungen der Kaderfamilie aus dem
// Live-Spielstand (data/generated/kaderfamilie-live-save.json), gepaarte Saaten, Seitentausch (die Ausruestung steckt
// einmal heim, einmal gast). Siegquote = W + 1/2 U der ausgeruesteten Seite ueber die Summe der Spielerwerte je Seite
// (Naeherung der Teampunkte, dieselbe wie in der Stichprobe). Mini-DM: echtes FFA-Format (`miniDmFfaSonde`), vier Kopien
// desselben Teams, eine traegt; Siegquote = paarweiser Vergleich des Event-Platzes gegen jedes der drei anderen Teams.
//
// SZENARIEN (je Stufe): `typisch` = Lager mit 2 Teilen je aufgestelltem Spieler, mit dem echten Wuerfel gewuerfelt,
// verteilt mit `automatischAusruesten`; `beste` = Obergrenze: zwei Teile je Spieler, alle Affixe auf Hoechstwert, auf die
// Disziplin eingeschraenkt (x1,5) und auf die Attribute mit dem groessten Matrixgewicht (der Deckel +8 greift);
// `ki` = was die KI heute traegt: 2 Teile je Team (Stufe nach den Holztruhen-Chancen), verteilt mit `automatischAusruesten`;
// `kader1` = "typischer Kader" des Bauplans (ein Teil je aufgestelltem Spieler); `einzeln` = ein Teil im ganzen Team.
//
// AUSWERTUNG: Hauptmass ist die BEREINIGTE Siegquote Phi(gepaarte Randverschiebung / Kontroll-Streuung innerhalb der Paarung),
// weil im Spiegel in vielen Disziplinen der Sitz entscheidet (die rohe Quote klebt dann bei 50 %); `--roh` zeigt die rohe.
// Ergebnis und Empfehlung: docs/design/ausruestung-regler-messung-07-12.md.
//
//   npx tsx scripts/miss-ausruestung-regler.mts [--spiele=8] [--regler=0.5,0.6,0.7,0.8,1] [--szenarien=typisch,ki,beste]
//        [--beste-regler=1,0.7] [--disziplinen=a,b] [--json=pfad] [--ohne-cache|--cache-neu] [--selbsttest]
//   npx tsx scripts/miss-ausruestung-regler.mts --auswerten a.json b.json ...
// ===================================================================================
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { messSchluessel, messeMitCache, cacheSchalterAusArgs } from "./lib/messcache.mjs";
import { ausruestungWirkung } from "@/lib/ausruestung/ausruestung-wirkung";
import { automatischAusruesten } from "@/lib/ausruestung/ausruestung-ausruesten";
import { erzeugeRng, wuerfleTeil } from "@/lib/ausruestung/ausruestung-wuerfel";
import { STUFEN, TRUHEN, FAMILIEN, SELTENHEITEN } from "@/lib/ausruestung/ausruestung-katalog";
import { officialDisciplineWeightMatrix, officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { Affix, Seltenheit, Teil } from "@/lib/ausruestung/ausruestung-typen";

const SKRIPT_VERSION = 1;
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const wert = (name: string, vorgabe: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? vorgabe;

// ---- Korridore (Chris, Ausruestungs-Bauplan) -------------------------------------------------------------------------
const KORRIDOR: Record<Seltenheit, [number, number]> = { standard: [0.505, 0.52], selten: [0.52, 0.54], episch: [0.54, 0.57], legendaer: [0.57, 0.62] };

type Spieler = { n: string; id: string; d: Record<string, number>; [k: string]: unknown };
type Variante = { heim: Spieler[]; gast?: Spieler[] };

// ---- Motor-Patch (nur Messung, temporaere Kopie) ---------------------------------------------------------------------
const PATCH_ALT = "  function formEchtVon(n,d){\n";
const PATCH_NEU =
  "  function formEchtVon(n,d){\n" +
  "    const __e=formEchtVonOhneAusruestung(n,d);\n" +
  "    const __z=window.__olyAusrZusatz;\n" +
  "    const __a=__z&&typeof __z[n]===\"number\"?__z[n]:0;\n" +
  "    if(__a===0)return __e;\n" +
  "    const __b=__e||{form:formVon(n),int:STUFE};\n" +
  "    return {form:__b.form+__a,int:__b.int};\n" +
  "  }\n" +
  "  function formEchtVonOhneAusruestung(n,d){\n";

function gepatchteEngine(): string {
  const roh = readFileSync(path.join(WURZEL, "public/mockups/battle-mode.engine.js"), "utf8");
  const teile = roh.split(PATCH_ALT);
  if (teile.length !== 2) throw new Error(`Mess-Patch: Anker "${PATCH_ALT.trim()}" ${teile.length - 1}-mal gefunden (erwartet 1)`);
  const dir = mkdtempSync(path.join(os.tmpdir(), "oly-ausr-regler-"));
  const ziel = path.join(dir, "battle-mode.engine.js");
  writeFileSync(ziel, teile.join(PATCH_NEU));
  return ziel;
}

// ---- Spielstand fuer die echte Wirkungsfunktion -----------------------------------------------------------------------
const TEAM = "mess-team";
const SAISON = "mess-saison";
const TAG = "mess-tag-1";

function envFuer(regler: number): Record<string, string> {
  return { OLY_AUSRUESTUNG: "attribute", OLY_AUSRUESTUNG_REGLER: String(regler) };
}

function spielstand(kader: Spieler[], disziplin: string, aufgestellt: Spieler[], lager: Teil[], belegung: Record<string, [string | null, string | null]> = {}, getragen: Teil[] = []): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: SAISON, matchdayIds: [TAG] },
    seasonState: {
      seasonId: SAISON,
      matchdayResults: [],
      lineupDrafts: [{
        teamId: TEAM, matchdayId: TAG, seasonId: SAISON, status: "draft",
        entries: aufgestellt.map((p, i) => ({ disciplineId: disziplin, disciplineSide: "d1", playerId: p.id, slotIndex: i })),
      }],
    },
    teams: [{ teamId: TEAM }],
    rosters: kader.map((p) => ({ id: `zeile-${p.id}`, teamId: TEAM, playerId: p.id })),
    players: kader.map((p) => ({ id: p.id, name: p.n, disciplineRatings: { [disziplin]: p.d?.[disziplin] ?? 0 } })),
    ausruestung: {
      version: 1, saat: "regler-messung", spieltage: 0,
      teams: { [TEAM]: { ruhm: 0, teile: 0, lager: lager.map((teil) => ({ art: "teil", teil })), gutscheine: { holz: 0, eisen: 0, gold: 0 }, offeneKiste: null, kisten: 0, letztesRuhmGold: null, verlauf: [], belegung, getragen } },
    },
  } as unknown as GameState;
}

/** Eignungs-Aufschlag je Spielername aus der EINEN Wirkungsfunktion (gezeigt = gebucht). */
function zusatzAus(gs: GameState, kader: Spieler[], aufgestellt: Spieler[], disziplin: string, regler: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of aufgestellt) {
    const w = ausruestungWirkung(gs, TEAM, p.id, disziplin, TAG, { env: envFuer(regler) });
    if (w.eignungDelta !== 0) out[p.n] = w.eignungDelta;
  }
  void kader;
  return out;
}

function lagerWuerfeln(saat: string, stufen: Seltenheit[]): Teil[] {
  const rng = erzeugeRng(saat);
  return stufen.map((s, i) => wuerfleTeil(rng, `${saat}:${i}`, s, { quelle: "start" }));
}

/** Stufe eines Teils aus einer Holztruhe, nur unter Ausruestungs-Funden (Material ausgenommen). */
function holzStufe(rng: () => number): Seltenheit {
  const c = TRUHEN.holz.chancen;
  const reihe: Seltenheit[] = ["standard", "selten", "episch", "legendaer"];
  const summe = reihe.reduce((a, k) => a + c[k], 0);
  let w = rng() * summe;
  for (const k of reihe) { w -= c[k]; if (w < 0) return k; }
  return "standard";
}

/** Obergrenze: zwei Teile, alle Affixe auf Hoechstwert, auf die Disziplin eingeschraenkt (x1,5), Top-Attribute der Matrix. */
function besteTeile(disziplin: string, stufe: Seltenheit, spielerId: string): Teil[] {
  const gew = Object.entries(officialDisciplineWeightMatrix[disziplin as keyof typeof officialDisciplineWeightMatrix] ?? {})
    .sort((a, b) => (b[1] as number) - (a[1] as number)).map(([a]) => a);
  const regel = STUFEN[stufe];
  const teil = (k: number): Teil => {
    const affixe: Affix[] = [];
    for (let i = 0; i < regel.affixe; i += 1) {
      const attribut = gew[i % Math.max(1, gew.length)] as Affix extends { attribut: infer A } ? A : never;
      affixe.push({ art: "attribut", attribut, wert: Math.round(regel.wertMax * 1.5), nur: { disziplin } } as Affix);
    }
    return { id: `beste:${spielerId}:${k}`, familie: FAMILIEN[k]!.id, seltenheit: stufe, name: `Beste ${stufe} ${k}`, affixe, herkunft: { quelle: "start" } };
  };
  return [teil(0), teil(1)];
}

type Bedingung = { name: string; stufe: Seltenheit | "ki"; art: "typisch" | "kader1" | "einzeln" | "beste" | "ki"; regler: number };

/** Zusatz-Map (Spielername -> Aufschlag) fuer eine Bedingung, eine Seite, eine Paarung. Deterministisch. */
function zusatzFuer(b: Bedingung, kader: Spieler[], aufgestellt: Spieler[], disziplin: string, vi: number): { zusatz: Record<string, number>; teile: number } {
  if (b.art === "beste") {
    const belegung: Record<string, [string | null, string | null]> = {};
    const getragen: Teil[] = [];
    for (const p of aufgestellt) {
      const [a, c] = besteTeile(disziplin, b.stufe as Seltenheit, p.id);
      belegung[p.id] = [a.id, c.id];
      getragen.push(a, c);
    }
    const gs = spielstand(kader, disziplin, aufgestellt, [], belegung, getragen);
    return { zusatz: zusatzAus(gs, kader, aufgestellt, disziplin, b.regler), teile: getragen.length };
  }
  let lager: Teil[];
  if (b.art === "ki") {
    const rng = erzeugeRng(`regler-ki|${disziplin}|${vi}`);
    const stufen = [holzStufe(rng), holzStufe(rng)];
    lager = lagerWuerfeln(`regler-ki-teile|${disziplin}|${vi}`, stufen);
  } else if (b.art === "kader1") {
    // "Typischer Kader" des Bauplans (14 Teile auf 14 Spieler): ein Teil der Stufe je aufgestelltem Spieler im Lager.
    lager = lagerWuerfeln(`regler-kader1|${disziplin}|${vi}|${b.stufe}`, aufgestellt.map(() => b.stufe as Seltenheit));
  } else if (b.art === "einzeln") {
    // "Je Teil" (Bauplan: Episch/Legendaer): EIN Teil der Stufe im ganzen Team, die Gier legt es an den Spieler, dem es am meisten bringt.
    lager = lagerWuerfeln(`regler-einzeln|${disziplin}|${vi}|${b.stufe}`, [b.stufe as Seltenheit]);
  } else {
    lager = lagerWuerfeln(`regler-typisch|${disziplin}|${vi}|${b.stufe}`, aufgestellt.flatMap(() => [b.stufe as Seltenheit, b.stufe as Seltenheit]));
  }
  const gs0 = spielstand(kader, disziplin, aufgestellt, lager);
  const r = automatischAusruesten(gs0, TEAM, { env: envFuer(b.regler), ohnePruefung: true, matchdayId: TAG });
  const gs = r.ok ? r.gameState : gs0;
  const getragen = gs.ausruestung?.teams?.[TEAM]?.getragen?.length ?? 0;
  return { zusatz: zusatzAus(gs, kader, aufgestellt, disziplin, b.regler), teile: getragen };
}

// ---- Auswertung einzelner Spiele ------------------------------------------------------------------------------------
type Spiel = { teilnehmer: Array<{ n: string; seite: number; wert: number }> };
function punktFuer(sp: Spiel, seite: number): { punkt: number; rand: number } {
  const s = [0, 0];
  for (const t of sp.teilnehmer) s[t.seite === 1 ? 1 : 0] += Number.isFinite(t.wert) ? t.wert : 0;
  const rand = s[seite] - s[1 - seite];
  return { punkt: Math.abs(rand) < 1e-9 ? 0.5 : rand > 0 ? 1 : 0, rand };
}

function umbenannt(kader: Spieler[], zusatz: string): Spieler[] {
  return kader.map((p) => ({ ...p, n: `${p.n}${zusatz}`, id: `${p.id}${zusatz.replace(/\s+/g, "-")}` }));
}

// GASTKOPIE NACH DISZIPLINWERT SORTIERT (Nachmessung 07.12., docs/design/basketball-formkanal-07-12.md): ohne Aufstellung
// (`place` leer) stellt der Motor fuer Heim die besten n nach Disziplinwert auf, fuer Gast aber `OPP.slice(0,n)`, die ersten n
// in Array-Reihenfolge (arena-engine/30-08:433-445, 40-21:129-136, 63-02, 82-02). Die unsortierte Kopie war deshalb in 18 von 19
// Duell-Disziplinen kein Spiegel (Heim gewann die Kontrolle in Basketball, Tennis, Speed-Schach, Eiskunstlauf, Staffel 40/40), und
// der Gast-Zuschlag landete zum Teil auf Bankspielern. Sortiert stellt Gast dieselben Spieler in derselben Reihenfolge wie Heim.
// `--gast-roh` = altes Verhalten (unsortierte Kopie), nur zum Vergleich.
const GAST_ROH = args.includes("--gast-roh");
function gastKopie(heim: Spieler[], disziplin: string): Spieler[] {
  const k = GAST_ROH ? heim : [...heim].sort((a, b) => (b.d?.[disziplin] ?? 0) - (a.d?.[disziplin] ?? 0));
  return umbenannt(k, " II");
}

// ---- Hauptlauf -----------------------------------------------------------------------------------------------------------
async function messen() {
  const SPIELE = Number(wert("spiele", "8"));
  const REGLER = wert("regler", "0.5,0.6,0.7,0.8,1").split(",").map(Number);
  const BESTE_REGLER = wert("beste-regler", "1,0.7").split(",").map(Number);
  const SZEN = wert("szenarien", "typisch,ki,beste").split(",");
  const DISZ = wert("disziplinen", "").split(",").filter(Boolean);
  const JSON_PFAD = wert("json", "");
  const K_VAR = Number(wert("varianten", "5"));
  const schalter = cacheSchalterAusArgs(args);
  const alleDisz = DISZ.length ? DISZ : [...officialDisciplineWeightOrder];
  const familie: Variante[] = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten.slice(0, K_VAR);

  const bedingungen: Bedingung[] = [];
  for (const s of SELTENHEITEN) {
    if (SZEN.includes("typisch")) for (const r of REGLER) bedingungen.push({ name: `typisch|${s}|${r}`, stufe: s, art: "typisch", regler: r });
    if (SZEN.includes("beste")) for (const r of BESTE_REGLER) bedingungen.push({ name: `beste|${s}|${r}`, stufe: s, art: "beste", regler: r });
  }
  if (SZEN.includes("ki")) for (const r of REGLER) bedingungen.push({ name: `ki|ki|${r}`, stufe: "ki", art: "ki", regler: r });
  // `--bedingungen=art|stufe|r1/r2;...` ersetzt die Liste (z. B. "kader1|alle|0.4/0.6;einzeln|legendaer|1").
  const explizit = wert("bedingungen", "");
  if (explizit) {
    bedingungen.length = 0;
    for (const teil of explizit.split(";").filter(Boolean)) {
      const [art, stufeText, rText] = teil.split("|") as [Bedingung["art"], string, string];
      const stufen = stufeText === "alle" ? [...SELTENHEITEN] : stufeText.split(",");
      for (const st of stufen) for (const r of rText.split("/").map(Number)) {
        bedingungen.push({ name: `${art}|${art === "ki" ? "ki" : st}|${r}`, stufe: (art === "ki" ? "ki" : st) as Bedingung["stufe"], art, regler: r });
      }
    }
  }

  const enginePfad = gepatchteEngine();
  const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"), { enginePfad });
  const setzeZusatz = (z: Record<string, number>) => seite.evaluate((m: Record<string, number>) => { (window as unknown as { __olyAusrZusatz: unknown }).__olyAusrZusatz = Object.keys(m).length ? m : null; return true; }, z);

  if (args.includes("--selbsttest")) {
    // Bitgleich ohne Zusatz: gepatchte Engine gegen die eingecheckte, je Disziplin zwei Spiele einer Paarung.
    const roh = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
    let gleich = 0;
    for (const d of alleDisz) {
      const v = [{ heim: familie[0]!.heim, gast: gastKopie(familie[0]!.heim, d) }];
      const probe = (s: typeof seite) => s.evaluate(([dd, vv]: [string, Variante[]]) => (window as any).__arena.disziplinProbe(dd, { n: 2, kaderFamilie: vv }), [d, v]);
      await setzeZusatz({});
      const a = JSON.stringify(await probe(seite));
      const b = JSON.stringify(await probe(roh));
      // Formkanal-Gleichheit: derselbe Zuschlag ueber den Captain-Hebel der Sonde (FORM_MESS, wie `kapitaenZuschlag()` im
      // Adapter) und ueber die Ausruestungs-Huelle muss dieselben Spiele liefern. Nur Duell-Disziplinen (die FFA-Sonde kennt den Hebel nicht).
      let kanal = "-";
      if (d !== "mini-dm") {
        const faktor = 0.1;
        const cp = [...familie[0]!.heim].sort((x, y) => (y.d?.[d] ?? 0) - (x.d?.[d] ?? 0))[0]!;
        const kap = (s: typeof seite) => s.evaluate(([dd, vv, f]: [string, Variante[], number]) => (window as any).__arena.disziplinProbe(dd, { n: 2, kaderFamilie: vv, kapitaenFaktor: f }), [d, v, faktor]);
        const ueberKapitaen = (await kap(roh)) as { varianten: Array<{ spiele: Array<Record<string, unknown>> }> };
        await setzeZusatz({ [cp.n]: faktor * (cp.d[d] ?? 0) });
        const ueberAusruestung = await probe(seite);
        await setzeZusatz({});
        const ohneKap = JSON.stringify(ueberKapitaen.varianten.map((x) => x.spiele.map(({ kapitaen, ...rest }) => (void kapitaen, rest))));
        kanal = ohneKap === JSON.stringify(ueberAusruestung.varianten.map((x: { spiele: unknown[] }) => x.spiele)) ? "Formkanal gleich Captain-Hebel" : "FORMKANAL WEICHT AB";
        if (kanal !== "Formkanal gleich Captain-Hebel") gleich -= 1;
      }
      const ok = a === b;
      gleich += ok ? 1 : 0;
      console.log(`${d.padEnd(16)} ${ok ? "bitgleich" : "ABWEICHUNG"}   ${kanal}`);
    }
    roh.schliessen();
    seite.schliessen();
    console.log(`\nSelbsttest: ${gleich}/${alleDisz.length} Disziplinen bitgleich ohne Ausruestung.`);
    process.exit(gleich === alleDisz.length ? 0 : 1);
  }

  const ergebnis: Record<string, unknown> = { spiele: SPIELE, varianten: familie.length, regler: REGLER, besteRegler: BESTE_REGLER, disziplinen: {} };
  const t0 = Date.now();
  for (const d of alleDisz) {
    const istFfa = d === "mini-dm";
    const parameter = { d, SPIELE, K_VAR, bedingungen: bedingungen.map((b) => b.name), patch: PATCH_NEU, ffa: istFfa, gast: GAST_ROH ? "roh" : "sortiert" };
    const schluessel = messSchluessel({ disziplin: d, motor: "node", skriptVersion: SKRIPT_VERSION as unknown as string /* Zahl bleibt im Schluessel (Cache-Treffer der Laeufe vom 07.12.) */, parameter: { ...parameter, ausruestungCode: ausruestungHash() } });
    const { ergebnis: r } = await messeMitCache({ disziplin: `ausruestung-regler/${d}`, schluessel, schalter }, async () => (istFfa ? messeFfa(d) : messeDuell(d)));
    (ergebnis.disziplinen as Record<string, unknown>)[d] = r;
    console.log(`${d}: fertig nach ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  seite.schliessen();
  if (JSON_PFAD) writeFileSync(path.resolve(WURZEL, JSON_PFAD), JSON.stringify(ergebnis, null, 1));
  return ergebnis;

  async function messeDuell(d: string) {
    const probe = async (v: Variante[]): Promise<Spiel[]> => {
      const x = await seite.evaluate(([dd, vv, n]: [string, Variante[], number]) => (window as any).__arena.disziplinProbe(dd, { n, kaderFamilie: vv }), [d, v, SPIELE]);
      if (x.fehler) throw new Error(`${d}: ${x.fehler}`);
      return x.varianten[0].spiele;
    };
    const out: Record<string, { punkte: number[]; raender: number[]; delta: number[]; teile: number[] }> = {};
    const kontrolle: number[] = [];
    for (let vi = 0; vi < familie.length; vi += 1) {
      const heim = familie[vi]!.heim;
      const gast = gastKopie(heim, d);
      await setzeZusatz({});
      const basis = await probe([{ heim, gast }]);
      const randBasis = basis.map((sp) => punktFuer(sp, 0).rand);
      kontrolle.push(...randBasis);
      // Aufgestellt = wer in der Kontrolle tatsaechlich antritt (die Auswahl haengt nicht an der Form), JE SEITE aus deren eigenen
      // Teilnehmern (bis 07.12. nahm die Gastseite die Namen der Heim-Starter, s. gastKopie()).
      const namenVon = (s: number) => new Set(basis.flatMap((sp) => sp.teilnehmer.filter((t) => t.seite === s).map((t) => t.n)));
      const namen0 = namenVon(0), namen1 = namenVon(1);
      const aufHeim = heim.filter((p) => namen0.has(p.n));
      const aufGast = gast.filter((p) => namen1.has(p.n));
      if (!GAST_ROH && [...namen0].sort().join("|") !== [...namen1].map((n) => n.replace(/ II$/, "")).sort().join("|")) {
        console.warn(`${d}: Paarung ${vi}: Heim und Gast stellen trotz sortierter Gastkopie verschiedene Spieler.`);
      }
      for (const b of bedingungen) {
        const e = (out[b.name] ??= { punkte: [], raender: [], delta: [], teile: [] });
        for (const [seiteIdx, kader, auf] of [[0, heim, aufHeim], [1, gast, aufGast]] as const) {
          const { zusatz, teile } = zusatzFuer(b, kader, auf, d, vi);
          e.teile.push(teile);
          for (const p of auf) e.delta.push(zusatz[p.n] ?? 0);
          await setzeZusatz(zusatz);
          const spiele = await probe([{ heim, gast }]);
          spiele.forEach((sp, i) => {
            const { punkt, rand } = punktFuer(sp, seiteIdx);
            e.punkte.push(punkt);
            // Rand gegen dieselbe Saat ohne Ausruestung (gepaart), aus Sicht der ausgeruesteten Seite.
            e.raender.push(rand - (seiteIdx === 0 ? randBasis[i]! : -randBasis[i]!));
          });
        }
      }
      await setzeZusatz({});
    }
    return { art: "duell", kontrolleRaender: kontrolle, bedingungen: out };
  }

  async function messeFfa(d: string) {
    const out: Record<string, { punkte: number[]; delta: number[]; teile: number[] }> = {};
    const ffa = async (kader: Spieler[][], versatz: number) => {
      const x = await seite.evaluate(([k, n, v]: [Spieler[][], number, number]) => (window as any).__arena.miniDmFfaSonde(k, { gruppen: [[0, 1, 2, 3]], n, versatz: v }), [kader, SPIELE, versatz]);
      return x.events as Array<{ runden: Array<{ teilnehmer: Array<{ n: string; side: number }> }>; teams: Array<{ side: number; eventPlatz: number }> }>;
    };
    for (let vi = 0; vi < familie.length; vi += 1) {
      const basis = familie[vi]!.heim;
      const kader = [basis, umbenannt(basis, " II"), umbenannt(basis, " III"), umbenannt(basis, " IV")];
      await setzeZusatz({});
      const kontrolle = await ffa(kader, vi * 1009);
      const namen = new Set(kontrolle.flatMap((ev) => ev.runden.flatMap((r) => r.teilnehmer.filter((t) => t.side === 0).map((t) => t.n))));
      for (const b of bedingungen) {
        const e = (out[b.name] ??= { punkte: [], delta: [], teile: [] });
        // Die ausgeruestete Seite wandert ueber alle vier Plaetze (Sitz-Verzerrung des FFA).
        for (let traeger = 0; traeger < 4; traeger += 1) {
          const k = kader[traeger]!;
          const auf = k.filter((p) => namen.has(p.n.replace(/ (II|III|IV)$/, "")));
          const { zusatz, teile } = zusatzFuer(b, k, auf, d, vi);
          e.teile.push(teile);
          for (const p of auf) e.delta.push(zusatz[p.n] ?? 0);
          await setzeZusatz(zusatz);
          const evs = await ffa(kader, vi * 1009 + traeger * 101);
          for (const ev of evs) {
            const platz = (s: number) => ev.teams.find((t) => t.side === s)!.eventPlatz;
            const meins = platz(traeger);
            for (let j = 0; j < 4; j += 1) if (j !== traeger) e.punkte.push(meins < platz(j) ? 1 : meins === platz(j) ? 0.5 : 0);
          }
        }
      }
      await setzeZusatz({});
    }
    return { art: "ffa", bedingungen: out };
  }
}

function ausruestungHash(): string {
  const h = createHash("sha256");
  for (const f of ["ausruestung-wirkung.ts", "ausruestung-ausruesten.ts", "ausruestung-wuerfel.ts", "ausruestung-katalog.ts", "ausruestung-regel.ts"]) {
    h.update(readFileSync(path.join(WURZEL, "lib/ausruestung", f)));
  }
  h.update(readFileSync(fileURLToPath(import.meta.url)));
  return h.digest("hex");
}

// ---- Bericht --------------------------------------------------------------------------------------------------------------
type Roh = { art: string; kontrolleRaender?: number[]; bedingungen: Record<string, { punkte: number[]; raender?: number[]; delta: number[]; teile: number[] }> };

function auswerten(dateien: string[]) {
  // Mehrere Laeufe (auch mit verschiedenen Bedingungslisten) je Disziplin zusammenfuehren.
  const alle: Record<string, Roh> = {};
  for (const f of dateien) {
    const j = JSON.parse(readFileSync(f, "utf8"));
    for (const [d, r] of Object.entries(j.disziplinen as Record<string, Roh>)) {
      const ziel = (alle[d] ??= { art: r.art, kontrolleRaender: r.kontrolleRaender, bedingungen: {} });
      Object.assign(ziel.bedingungen, r.bedingungen);
    }
  }
  const disz = officialDisciplineWeightOrder.filter((d) => alle[d]);
  const mittel = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
  const se = (v: number[]) => { const m = mittel(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - 1) / Math.max(1, v.length)); };
  const pct = (x: number) => `${(x * 100).toFixed(1)}`;
  // Nur Bedingungen, die in ALLEN Disziplinen gemessen sind (sonst waere das Mittel ueber verschiedene Mengen).
  const namen = Object.keys(alle[disz[0]!]!.bedingungen).filter((n) => disz.every((d) => alle[d]!.bedingungen[n]));
  // BEREINIGTE SIEGQUOTE (Standard; `--roh` = W + 1/2 U mit Seitentausch). Im Spiegel entscheidet in vielen Disziplinen der SITZ
  // (Basketball, Speed-Schach, Eiskunstlauf, Tennis, Staffel: Heim gewinnt die Kontrolle 40 von 40), die rohe Quote klebt dann bei
  // 50 % und misst die Ausruestung nicht. Bereinigt (wie `bereinigt()` in miss-ausruestung-spiegel.mjs): Phi(mittlere gepaarte
  // Randverschiebung / Streuung des Kontrollrands INNERHALB einer Paarung) = Siegwahrscheinlichkeit gegen ein gleich starkes Team
  // ohne Sitzvorteil (Normalnaeherung). SE nach der Delta-Methode. Mini-DM (FFA, Ausruestung wandert ueber alle vier Sitze): roh.
  const ROH = args.includes("--roh");
  const JE_PAARUNG = Number(args.find((a) => a.startsWith("--spiele="))?.slice(9) ?? "8");
  const sigmaInnen = (k: number[]) => {
    let qs = 0, fg = 0;
    for (let i = 0; i < k.length; i += JE_PAARUNG) {
      const t = k.slice(i, i + JE_PAARUNG); const m = mittel(t);
      qs += t.reduce((a, b) => a + (b - m) ** 2, 0); fg += t.length - 1;
    }
    return Math.sqrt(qs / Math.max(1, fg)) || 1;
  };
  const phi = (x: number) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  const PHI = (x: number) => { const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2); return 0.5 * (1 + (x >= 0 ? y : -y)); };
  const quoteVon = (d: string, name: string): [number, number] => {
    const r = alle[d]!; const e = r.bedingungen[name]!;
    if (ROH || !r.kontrolleRaender || !e.raender) return [mittel(e.punkte), se(e.punkte)];
    const sig = sigmaInnen(r.kontrolleRaender);
    const z0 = mittel(e.raender) / sig;
    return [PHI(z0), phi(z0) * se(e.raender) / sig];
  };
  const zeile = (name: string) => {
    // Gepoolt: jede Disziplin gleich gewichtet (Mittel der Disziplin-Quoten), SE aus den Disziplin-SE.
    const q = disz.map((d) => quoteVon(d, name)[0]);
    const s = disz.map((d) => quoteVon(d, name)[1]);
    const pool = mittel(q);
    const poolSe = Math.sqrt(s.reduce((a, b) => a + b * b, 0)) / disz.length;
    const delta = mittel(disz.flatMap((d) => alle[d]!.bedingungen[name]!.delta));
    const traeger = mittel(disz.flatMap((d) => alle[d]!.bedingungen[name]!.delta.map((x) => (x !== 0 ? 1 : 0))));
    const teile = mittel(disz.flatMap((d) => alle[d]!.bedingungen[name]!.teile));
    return { name, q, s, pool, poolSe, delta, traeger, teile };
  };
  const z = Object.fromEntries(namen.map((n) => [n, zeile(n)]));
  const arten = [...new Set(namen.map((n) => n.split("|")[0]!))];
  const reglerVon = (art: string) => [...new Set(namen.filter((n) => n.startsWith(`${art}|`)).map((n) => Number(n.split("|")[2])))].sort((a, b) => a - b);
  console.log(`# Gepoolte Siegquote der ausgeruesteten Seite (Mittel ueber ${disz.length} Disziplinen, je Disziplin gleich gewichtet), +-SE\n`);
  console.log("Zelle: Quote % +-SE, darunter mittlerer Aufschlag je aufgestelltem Spieler (Δ), Anteil der Aufgestellten mit Aufschlag, getragene Teile je Seite.\n");
  for (const art of arten) {
    const rs = reglerVon(art);
    console.log(`## ${art}\n`);
    const stufen = art === "ki" ? ["ki"] : SELTENHEITEN.filter((s) => rs.some((r) => z[`${art}|${s}|${r}`]));
    console.log(`| Stufe | Korridor | ${rs.map((r) => `Regler ${r}`).join(" | ")} |`);
    console.log(`|---|---|${rs.map(() => "---").join("|")}|`);
    for (const s of stufen) {
      const k = KORRIDOR[s as Seltenheit];
      console.log(`| ${s} | ${k ? `${pct(k[0])}-${pct(k[1])}` : "-"} | ${rs.map((r) => {
        const e = z[`${art}|${s}|${r}`];
        if (!e) return "-";
        const drin = k && e.pool >= k[0] && e.pool <= k[1];
        return `${drin ? "**" : ""}${pct(e.pool)} +-${pct(e.poolSe)}${drin ? "**" : ""}<br>Δ ${e.delta.toFixed(2)}, ${(e.traeger * 100).toFixed(0)} %, ${e.teile.toFixed(1)} T`;
      }).join(" | ")} |`);
    }
    console.log("");
  }
  for (const art of arten.filter((a) => a !== "ki" && a !== "beste")) {
    const rs = reglerVon(art);
    console.log(`## Regler-Bewertung ${art}: Abstand zur Korridormitte in Prozentpunkten\n`);
    console.log("| Regler | Standard | Selten | Episch | Legendaer | Treffer | RMS |");
    console.log("|---|---|---|---|---|---|---|");
    for (const r of rs) {
      const ab = SELTENHEITEN.map((s) => { const e = z[`${art}|${s}|${r}`]; const k = KORRIDOR[s]; return e ? (e.pool - (k[0] + k[1]) / 2) * 100 : NaN; });
      const treffer = SELTENHEITEN.filter((s) => { const e = z[`${art}|${s}|${r}`]; return e && e.pool >= KORRIDOR[s][0] && e.pool <= KORRIDOR[s][1]; }).length;
      const da = ab.filter(Number.isFinite);
      console.log(`| ${r} | ${ab.map((x) => (Number.isFinite(x) ? (x >= 0 ? "+" : "") + x.toFixed(1) : "-")).join(" | ")} | ${treffer}/${da.length} | ${Math.sqrt(mittel(da.map((x) => x * x))).toFixed(1)} |`);
    }
    console.log("");
  }
  // Je Disziplin: Quote je Stufe fuer gewaehlte (art, regler)-Paare; Ausreisser ▲/▼ = mehr als 2 SE ausserhalb des Korridors.
  const jeDisz = (args.find((a) => a.startsWith("--je-disziplin="))?.slice(15) ?? "").split(";").filter(Boolean);
  for (const paar of jeDisz) {
    const [art, rText] = paar.split("|");
    const r = Number(rText);
    console.log(`## Je Disziplin, ${art}, Regler ${r} (Quote %, SE; ▲/▼ = mehr als 2 SE ueber/unter dem Korridor)\n`);
    console.log("| Disziplin | Standard | Selten | Episch | Legendaer | Δ Legendaer |");
    console.log("|---|---|---|---|---|---|");
    disz.forEach((d, i) => {
      console.log(`| ${d} | ${SELTENHEITEN.map((s) => {
        const e = z[`${art}|${s}|${r}`];
        if (!e) return "-";
        const k = KORRIDOR[s]; const q = e.q[i]!;
        const marke = q > k[1] + 2 * e.s[i]! ? " ▲" : q < k[0] - 2 * e.s[i]! ? " ▼" : "";
        return `${pct(q)} (${pct(e.s[i]!)})${marke}`;
      }).join(" | ")} | ${z[`${art}|legendaer|${r}`] ? mittel(alle[d]!.bedingungen[`${art}|legendaer|${r}`]!.delta).toFixed(2) : "-"} |`);
    });
    console.log("");
  }
  if (arten.includes("ki")) {
    const rs = reglerVon("ki");
    console.log("## Je Disziplin, ki (Quote %)\n");
    console.log(`| Disziplin | ${rs.map((r) => `R ${r}`).join(" | ")} |`);
    console.log(`|---|${rs.map(() => "---").join("|")}|`);
    disz.forEach((d, i) => console.log(`| ${d} | ${rs.map((r) => pct(z[`ki|ki|${r}`]!.q[i]!)).join(" | ")} |`));
    console.log("");
  }
  // Effektgroesse: gepaarter Rand / Streuung der Kontrolle je +1 mittlerem Aufschlag (nur Duell-Disziplinen).
  const ref = args.find((a) => a.startsWith("--wirkung="))?.slice(10) ?? "typisch|legendaer|1";
  console.log(`## Wirkung je Eignungspunkt (${ref}): gepaarter Rand / Kontroll-Streuung, je +1 mittlerem Δ\n`);
  console.log("| Disziplin | Δ | Rand/σ | je +1 Δ |");
  console.log("|---|---|---|---|");
  for (const d of disz) {
    const r = alle[d]!;
    const e = r.bedingungen[ref];
    if (!e || !r.kontrolleRaender || !e.raender) { console.log(`| ${d} | - | FFA | - |`); continue; }
    const m = mittel(r.kontrolleRaender);
    const sd = Math.sqrt(mittel(r.kontrolleRaender.map((x) => (x - m) ** 2))) || 1;
    const dm = mittel(e.delta);
    console.log(`| ${d} | ${dm.toFixed(2)} | ${(mittel(e.raender) / sd).toFixed(2)} | ${(mittel(e.raender) / sd / (dm || 1)).toFixed(3)} |`);
  }
}

if (args[0] === "--auswerten") {
  auswerten(args.slice(1).filter((a) => !a.startsWith("--")));
} else {
  await messen();
}
