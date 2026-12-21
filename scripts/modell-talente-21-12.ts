/**
 * RECHENMODELL TALENTE UND ALTE (21.12., Auftrag Chris: Talente sollen sich zu Stars entwickeln, Alte sollen spuerbar abbauen, Welt-Bilanz haelt).
 * Kein Saisonlauf: nimmt das Abbild (echte Attribute, Obergrenzen, Potenzial, Lebenslauf) und rechnet die Entwicklung mit den echten Funktionen
 * aus `lib/training/entwicklung-alter.ts` (neu7) auf Attribut-Ebene, mit Stellschrauben als Parameter. Alles Modellzahlen, KEINE Messung am Spiel.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/modell-talente-21-12.ts [--seeds 12] [--welt-saisons 40] [--welt-seeds 3] [--out ordner] [--nur kalib|talente|welt]
 *
 * Eichung der Grundentwicklung (Training + Leistung, Schnitt +1 Netto, Streuung 7) an der Messung vom 21.12. (marktwert-test, 3 Saisons Battle, Kader).
 * Marktwert: echte Funktionen aus `lib/marktwert/marktwert-kern.ts` (Zukunft x Leistung x Ruf), Leistungswert als Rang in der Welt (Quantil der Saison-1-Messung).
 */
import fs from "node:fs";
import path from "node:path";

import { lebenslaufAlter, strom, ziehVerdeckterVerlauf } from "@/lib/alter/lebenslauf";
import {
  ALTERS_FENSTER,
  ALTERSABBAU_BODEN,
  ABBAU_ANTEIL,
  abbauAltersFaktor,
  altersAbbauStreuung,
  bremseStartNeu7,
  ENTFALTUNG_RATE_NEU7,
  gesamtwertAusAttributen,
  NETTO_JE_GESAMTWERT,
  POTENZIAL_FAKTOR_NEU7,
  verteileAltersAbbau,
  verteileEntfaltung,
} from "@/lib/training/entwicklung-alter";
import { baueLwKurve, MW_ZAHLEN, marktLueckeFuer, marktTempoFuer, marktwertTeileFuer } from "@/lib/marktwert/marktwert-kern";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
type A = (typeof ATTR)[number];
type Werte = Record<A, number>;
type Typ = keyof typeof ENTFALTUNG_RATE_NEU7;

function arg(name: string, standard: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? standard) : standard;
}
const SEEDS = Number(arg("--seeds", "12"));
const WELT_SAISONS = Number(arg("--welt-saisons", "40"));
const WELT_SEEDS = Number(arg("--welt-seeds", "3"));
const AUSGABE = path.resolve(arg("--out", "outputs/talente-21-12"));
const NUR = arg("--nur", "alle");
const GRUND_ABBAU = 6; // Grundabbau je Spieler und Saison, den der Ligafaktor (Thermostat) skaliert (wie `scripts/modell-entwicklung-neu6.ts`)
const NETTO_PRO_PUNKT_ABBAU = NETTO_JE_GESAMTWERT;

// ── Stellschrauben ──
export type Parameter = {
  name: string;
  /** Faktor auf die Entfaltung insgesamt (Chris 21.12. 00:32 "Entfaltung x1,5" ist beschlossen, aber im Spiel noch nicht gebaut). */
  entMul: number;
  /** Faktor je Entwicklungstyp auf `ENTFALTUNG_RATE_NEU7`. */
  typMul: Partial<Record<Typ, number>>;
  /** Potenzial-Faktor (heute 0,3 bei <=61 bis 1,3 bei >=91, Gesamtwert-Skala). */
  potVon: number;
  potBis: number;
  /** Zusatz fuer grosse Luecke: Faktor 1 + luckeBoost x max(0, Luecke - luckeStart) / 10. */
  luckeBoost: number;
  luckeStart: number;
  /** Weiche Bremse (heute Start 60 % des alten Deckels: 24/18/12) mal diesem Faktor. */
  bremseMul: number;
  /** Altersabbau: Faktor auf `ABBAU_ANTEIL`, Faktor auf die Streuung, ab dem Abbaualter. */
  abbauMul: number;
  /** Zusatz-Steilheit ab 33 (heute 1,3/1,6/2,0). */
  abbauAlt: number;
  /** Boden des Abbaus je Saison (heute -35, hart). Beim Vorschlag weich: oberhalb faellt der Rest nur noch mit Faktor `bodenWeich`. */
  boden: number;
  /** Anteil, mit dem Abbau ueber dem Boden noch zaehlt (0 = hart wie heute). */
  bodenWeich: number;
  /** Grundentwicklung (Training + Leistung) je Spieler, Netto: Mittel und Streuung. */
  baseMittel: number;
  baseSd: number;
  /** Training waechst mit der Luft zur Obergrenze: Netto je Punkt Luecke (Gesamtwert). */
  baseLuft: number;
  /** Dicke Raender der Grundentwicklung (Schwung): z x (1 + tail x max(0, |z| - 1)). */
  baseTail: number;
  /** Gewicht je Attribut im Altersabbau fuer die mentalen Werte (heute Intelligenz 0,1, Wille 0, Entschlossenheit 0; Koerper 1,2 bis 1,6). */
  gewInt: number;
  gewWill: number;
  gewDet: number;
  /** Wiedergeburt: Form der neuen Attribute aus dem letzten Stand (heute im Code) oder aus der Original-Form (Obergrenzen). */
  rebirthForm: "letzte" | "original";
  /** Start des neuen Lebens als Anteil des Potenzials (von, bis); heute 0,55 bis 0,72. */
  startVon: number;
  startBis: number;
  /** Anteil der Grundentwicklung (Training + Leistung), den Spieler OHNE Kader bekommen (0 = PR #2848: nur Alterskurve; 1 = ein Weg fuer alle). */
  weltBasis: number;
  /** Faktor auf die Entfaltung fuer Spieler ohne Kader (PR #2848: Pool 2/3, Ausland 1; Mischung etwa 0,9). */
  weltEnt: number;
  /** Wiedergeburt: Zug des alten Potenzials zum Schnitt (heute 0,1) und Streuung +- (heute 15). */
  potZug: number;
  potStreu: number;
  /** Welt-Regler (Vorschlag): stellt die Entfaltung aller Spieler je Saisonwechsel nach, bis der Welt-Schnitt der Staerke das Ziel (Schnitt zu Spielbeginn) haelt. Schritt je Saison und Grenzen weich (kein harter Deckel im Sinne der Wertung: nur Faktor). 0 = aus, sonst die Staerke des Reglers. */
  weltRegler: number;
  /** Thermostat auf den Abbau: nur Kader (Spiel heute), alle, aus. */
  thermostat: "kader" | "alle" | "aus";
};

export const HEUTE: Parameter = { name: "heute (neu7, gebaut)", entMul: 1, typMul: {}, potVon: POTENZIAL_FAKTOR_NEU7.faktorVon, potBis: POTENZIAL_FAKTOR_NEU7.faktorBis, luckeBoost: 0, luckeStart: 10, bremseMul: 1, abbauMul: 1, abbauAlt: 1, boden: ALTERSABBAU_BODEN, bodenWeich: 0, baseMittel: 1, baseSd: 7, baseLuft: 0, baseTail: 0, gewInt: 0.1, gewWill: 0, gewDet: 0, rebirthForm: "letzte", startVon: 0.55, startBis: 0.72, weltBasis: 1, weltEnt: 1, thermostat: "kader", weltRegler: 0, potZug: 0.1, potStreu: 15 };

function rng(seed: number) {
  return strom(seed);
}
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r());
const mittel = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const quant = (l: number[], p: number) => {
  if (!l.length) return NaN;
  const s = [...l].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]!;
};
const rd = (x: number, n = 1) => (Number.isFinite(x) ? Math.round(x * 10 ** n) / 10 ** n : NaN);
const gw = (w: Werte) => gesamtwertAusAttributen(w);
const klemme = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);

type Sp = {
  id: string;
  alter: number;
  typ: Typ;
  verlauf: string;
  abbauStart: number;
  karriereEnde: number;
  tempo: number;
  w: Werte;
  decke: Werte;
  pot: number;
  imKader: boolean;
  zusatzJahre: number;
  /** Zuwachs der letzten Saison (Gesamtwert), fuer den Markt-Schwung. */
  letzterZuwachs: number | null;
  hype01: number;
};
const kopie = (s: Sp): Sp => ({ ...s, w: { ...s.w }, decke: { ...s.decke } });

// ── Entfaltung mit Stellschrauben ──
function potF(pot: number, P: Parameter): number {
  const z = POTENZIAL_FAKTOR_NEU7;
  const t = klemme((pot - z.von) / (z.bis - z.von), 0, 1);
  return P.potVon + (P.potBis - P.potVon) * t;
}
function entfaltungNetto(s: Sp, ovr: number, P: Parameter, bedingung: number): number {
  const fenster = ALTERS_FENSTER(s.alter, s.verlauf as never, "neu7");
  const luecke = Math.max(0, s.pot - ovr);
  if (fenster <= 0 || luecke <= 0) return 0;
  const rate = ENTFALTUNG_RATE_NEU7[s.typ] * (P.typMul[s.typ] ?? 1);
  const boost = 1 + (P.luckeBoost * Math.max(0, luecke - P.luckeStart)) / 10;
  return rate * potF(s.pot, P) * boost * fenster * luecke * NETTO_JE_GESAMTWERT * P.entMul * bedingung;
}
function bremse(brutto: number, alter: number, P: Parameter): number {
  const start = bremseStartNeu7(alter) * P.bremseMul;
  return brutto <= start ? brutto : start + start * (Math.sqrt(1 + (2 * (brutto - start)) / start) - 1);
}
function abbauNetto(s: Sp, ovr: number, streuungZ: number, P: Parameter): number {
  if (s.alter < s.abbauStart || s.alter > s.karriereEnde) return 0;
  const jahre = s.alter - s.abbauStart;
  const alt = s.alter >= 33 ? 1 + (abbauAltersFaktor(s.alter) - 1) * P.abbauAlt : abbauAltersFaktor(s.alter);
  const roh = ABBAU_ANTEIL * P.abbauMul * s.tempo * ovr * NETTO_JE_GESAMTWERT * (1 + 0.35 * jahre) * alt * altersAbbauStreuung(streuungZ);
  const boden = -P.boden;
  if (P.bodenWeich <= 0) return Math.min(boden, Math.max(0, roh));
  return roh <= boden ? roh : boden + (roh - boden) * P.bodenWeich;
}

const GEWICHT_KOERPER: Record<A, number> = { power: 1.6, speed: 1.6, stamina: 1.5, health: 1.2, dexterity: 1.2, torment: 0.8, spirit: 0.5, awareness: 0.5, charisma: 0.4, intelligence: 0.1, will: 0, determination: 0 };
function verteileAbbau(netto: number, w: Werte, P: Parameter): Partial<Record<A, number>> {
  const gew = { ...GEWICHT_KOERPER, intelligence: P.gewInt, will: P.gewWill, determination: P.gewDet };
  const g = ATTR.map((a) => [a, gew[a] * w[a]] as const);
  const summe = g.reduce((x, [, v]) => x + v, 0);
  const aus: Partial<Record<A, number>> = {};
  if (netto <= 0 || summe <= 0) return aus;
  for (const [a, v] of g) {
    const anteil = (netto * v) / summe;
    if (anteil > 0) aus[a] = Math.min(anteil, Math.max(0, w[a] - 1));
  }
  return aus;
}

type SaisonZug = { pos: number; abbau: number; ent: number; ovr0: number };
/** Erster Schritt: was ein Spieler diese Saison bekommt (Zufall gezogen), ohne Thermostat. */
function ziehe(s: Sp, P: Parameter, r: () => number, bedingung: number, baseExtra: number, reg = 1): SaisonZug {
  const ovr0 = gw(s.w);
  const ent = entfaltungNetto(s, ovr0, P, bedingung) * (s.imKader ? 1 : P.weltEnt) * reg;
  const zn = normal(r);
  const zf = zn * (1 + P.baseTail * Math.max(0, Math.abs(zn) - 1));
  const base = (s.imKader ? 1 : P.weltBasis) * (P.baseMittel + baseExtra + P.baseLuft * Math.max(0, s.pot - ovr0) + P.baseSd * zf);
  const brutto = ent + base;
  const pos = brutto > 0 ? bremse(brutto, s.alter, P) : brutto;
  const abbau = abbauNetto(s, ovr0, r(), P);
  return { pos, abbau, ent, ovr0 };
}
/** Zweiter Schritt: Netto buchen (Plus nach Luft zur Obergrenze, Minus nach Koerper-Gewicht), Thermostat als Zusatzabbau. */
function buche(s: Sp, z: SaisonZug, extraAbbau: number, P: Parameter): { netto: number; dGw: number } {
  const vorher = z.ovr0;
  let w = { ...s.w } as Werte;
  const plus = Math.max(0, z.pos);
  const minus = Math.max(0, -z.pos) + z.abbau + extraAbbau;
  if (plus > 0) {
    const zu = verteileEntfaltung(plus, w, s.decke);
    for (const a of ATTR) w[a] = klemme(w[a] + (zu[a] ?? 0), 1, 99);
  }
  if (minus > 0) {
    const ab = verteileAbbau(minus, w, P);
    for (const a of ATTR) w[a] = klemme(w[a] - (ab[a] ?? 0), 1, 99);
  } else if (minus < 0) {
    const zu = verteileEntfaltung(-minus, w, s.decke);
    for (const a of ATTR) w[a] = klemme(w[a] + (zu[a] ?? 0), 1, 99);
  }
  s.w = w;
  const nach = gw(w);
  s.letzterZuwachs = nach - vorher;
  return { netto: plus - minus, dGw: nach - vorher };
}

// ── Abbild laden ──
async function ladeAbbild(): Promise<Sp[]> {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const p = createPersistenceService();
  const save = p.listSaves().at(-1)!;
  const gs: any = p.getSaveById(save.saveId)!.gameState;
  const saisonNr = Number(String(gs.season?.id ?? "season-1").replace(/\D/g, "")) || 1;
  const imKader = new Set<string>((gs.rosters ?? []).map((r: any) => r.playerId));
  const lebenslauf = new Map<string, any>((gs.playerLifecycle ?? []).map((e: any) => [e.playerId, e]));
  const potential = new Map<string, any>((gs.playerPotential ?? []).map((e: any) => [e.playerId, e]));
  const aus: Sp[] = [];
  const r = rng(99);
  for (const pl of gs.players) {
    const lb = lebenslauf.get(pl.id);
    const po = potential.get(pl.id);
    const st = pl.attributeSheetStats;
    if (!lb || !po?.hiddenAttributeCeiling || !st) continue;
    const w = Object.fromEntries(ATTR.map((a) => [a, Number(st[a] ?? 0)])) as Werte;
    const decke = Object.fromEntries(ATTR.map((a) => [a, Number(po.hiddenAttributeCeiling[a] ?? w[a])])) as Werte;
    aus.push({ id: pl.id, alter: lebenslaufAlter(lb, saisonNr), typ: lb.entwicklung, verlauf: lb.verlauf, abbauStart: lb.abbauStart, karriereEnde: lb.karriereEnde, tempo: lb.abbauTempo, w, decke, pot: Number(po.hiddenPotentialScore ?? gw(w) + 15), imKader: imKader.has(pl.id), zusatzJahre: 0, letzterZuwachs: null, hype01: r() });
  }
  console.log(`Abbild ${save.saveId}: ${aus.length} Spieler, ${aus.filter((s) => s.imKader).length} im Kader, Saison ${saisonNr}`);
  return aus;
}

/** Leistungswert aus dem Rang in der Welt: Quantil der Saison-1-Messung (marktwert-test), wie `baueLwKurve` es im Spiel tut. */
function ladeLwWelt(): Array<{ staerke: number; lw: number }> {
  const roh = JSON.parse(fs.readFileSync("/mnt/project-files/marktwert-test/spieler-battle-2026-12-21-10-21.roh.json", "utf8"));
  return roh.staende[0].spieler.filter((p: any) => p.staerke > 0 && p.lw > 0).map((p: any) => ({ staerke: p.staerke, lw: p.lw }));
}

function mwVon(s: Sp, ovr: number, lwVon: (x: number) => number): number {
  const wahre = Math.max(0, s.pot - ovr);
  const marktLuecke = marktLueckeFuer({ alter: s.alter, wahreLuecke: wahre, hype01: s.hype01 });
  const tempo = marktTempoFuer({ zuwachs: s.letzterZuwachs, marktLuecke, alter: s.alter });
  const t = marktwertTeileFuer({ lw: lwVon(ovr), alter: s.alter, rating: ovr, marktLuecke, tempo, leistung: 0, ruf: MW_ZAHLEN.rufNull, lwVon });
  return t.ziel;
}

// ── Teil 1: Eichung (Kader gegen Messung) ──
function eichung(pop: Sp[], P: Parameter, seeds: number) {
  const gruppen: Array<[string, (s: Sp) => boolean]> = [
    ["Kader 18-21", (s) => s.alter <= 21],
    ["Kader 22-23", (s) => s.alter >= 22 && s.alter <= 23],
    ["Kader 24-29", (s) => s.alter >= 24 && s.alter <= 29],
    ["Kader 30-32", (s) => s.alter >= 30 && s.alter <= 32],
    ["Kader 33+", (s) => s.alter >= 33],
  ];
  const aus: Record<string, { n: number; mittel: number; p10: number; med: number; p90: number; p99: number; nettoMittel: number }> = {};
  for (const [name, f] of gruppen) {
    const d: number[] = [];
    const nn: number[] = [];
    for (let k = 0; k < seeds; k += 1) {
      const r = rng(5000 + k);
      for (const s0 of pop.filter((s) => s.imKader && f(s))) {
        const s = kopie(s0);
        const z = ziehe(s, P, r, 1, 0);
        const b = buche(s, z, 0, P);
        d.push(b.dGw);
        nn.push(b.netto);
      }
    }
    aus[name] = { n: d.length / seeds, mittel: rd(mittel(d), 2), p10: rd(quant(d, 0.1), 2), med: rd(quant(d, 0.5), 2), p90: rd(quant(d, 0.9), 2), p99: rd(quant(d, 0.99), 2), nettoMittel: rd(mittel(nn), 1) };
  }
  return aus;
}

// ── Teil 2: Talente je Potenzialklasse, 3 Saisons ──
type Klasse = { name: string; f: (s: Sp, ovr: number) => boolean };
const POT_KLASSEN: Klasse[] = [
  { name: "Potenzial >= 80", f: (s) => s.pot >= 80 },
  { name: "Potenzial 72-80", f: (s) => s.pot >= 72 && s.pot < 80 },
  { name: "Potenzial 65-72", f: (s) => s.pot >= 65 && s.pot < 72 },
  { name: "Potenzial 58-65", f: (s) => s.pot >= 58 && s.pot < 65 },
  { name: "Potenzial < 58", f: (s) => s.pot < 58 },
];

function talente(pop: Sp[], P: Parameter, lwVon: (x: number) => number, seeds: number, bedingung: number, baseExtra: number) {
  const jung = pop.filter((s) => s.alter >= 18 && s.alter <= 21);
  const ergebnis: any[] = [];
  const klassen: Klasse[] = [...POT_KLASSEN, { name: "alle 18-21", f: () => true }, { name: "Start-MW 12-18 (die 15er)", f: (s, o) => { const m = mwVon(s, o, lwVon); return m >= 12 && m <= 18; } }, { name: "Start-MW 12-18 und Potenzial >= 68", f: (s, o) => { const m = mwVon(s, o, lwVon); return m >= 12 && m <= 18 && s.pot >= 68; } }];
  for (const kl of klassen) {
    const dG: number[] = [];
    const mw0: number[] = [];
    const mw3: number[] = [];
    const quot: number[] = [];
    const naeh: number[] = [];
    let n = 0;
    for (const s0 of jung) {
      const o0 = gw(s0.w);
      if (!kl.f(s0, o0)) continue;
      n += 1;
      const m0 = mwVon(s0, o0, lwVon);
      for (let k = 0; k < seeds; k += 1) {
        const r = rng(7000 + k * 7919 + (s0.id.length * 31));
        const s = kopie(s0);
        s.letzterZuwachs = null;
        for (let t = 0; t < 3; t += 1) {
          const z = ziehe(s, P, r, bedingung, baseExtra);
          buche(s, z, 0, P);
          s.alter += 1;
        }
        const o3 = gw(s.w);
        const m3 = mwVon(s, o3, lwVon);
        dG.push(o3 - o0);
        mw0.push(m0);
        mw3.push(m3);
        quot.push(m3 / Math.max(0.1, m0));
        naeh.push(m3);
      }
    }
    ergebnis.push({
      klasse: kl.name,
      n,
      dStaerke: { med: rd(quant(dG, 0.5)), p90: rd(quant(dG, 0.9)), p99: rd(quant(dG, 0.99)) },
      mwVorher: rd(mittel(mw0)),
      mwNachher: { med: rd(quant(mw3, 0.5)), p90: rd(quant(mw3, 0.9)), p99: rd(quant(mw3, 0.99)) },
      faktor: { med: rd(quant(quot, 0.5), 2), p90: rd(quant(quot, 0.9), 2), p99: rd(quant(quot, 0.99), 2) },
      anteilMwBisAbEndWert30: rd((mw3.filter((m, i) => m >= 28).length / Math.max(1, mw3.length)) * 100, 1),
      anteilFaktor2: rd((quot.filter((x) => x >= 2).length / Math.max(1, quot.length)) * 100, 1),
    });
  }
  return ergebnis;
}

// ── Teil 3: Alte Stars ──
function alte(pop: Sp[], P: Parameter, lwVon: (x: number) => number, seeds: number) {
  const aus: any[] = [];
  const stars = pop.filter((s) => s.alter >= s.abbauStart - 1 && s.alter >= 30 && mwVon(s, gw(s.w), lwVon) >= 35);
  const alleAlte = pop.filter((s) => s.alter >= 30);
  for (const [name, liste] of [["Stars (MW >= 35) am Abbaustart", stars], ["alle ab 30", alleAlte]] as const) {
    const zeilen: Array<{ jahr: number; dSt: number[]; mwQ: number[] }> = [0, 1, 2, 3].map((jahr) => ({ jahr, dSt: [], mwQ: [] }));
    for (const s0 of liste) {
      const o0 = gw(s0.w);
      const m0 = mwVon(s0, o0, lwVon);
      for (let k = 0; k < seeds; k += 1) {
        const r = rng(9000 + k * 104729 + s0.id.length);
        const s = kopie(s0);
        s.letzterZuwachs = null;
        for (let t = 0; t < 4; t += 1) {
          const z = ziehe(s, P, r, 1, 0);
          buche(s, z, 0, P);
          s.alter += 1;
          if (s.alter > s.karriereEnde + 3) break;
          const o = gw(s.w);
          zeilen[t]!.dSt.push(o - o0);
          zeilen[t]!.mwQ.push(mwVon(s, o, lwVon) / Math.max(0.1, m0));
        }
      }
    }
    aus.push({
      gruppe: name,
      n: liste.length,
      jahre: zeilen.map((z) => ({ nachSaison: z.jahr + 1, dStaerke: { p10: rd(quant(z.dSt, 0.1)), med: rd(quant(z.dSt, 0.5)), p90: rd(quant(z.dSt, 0.9)) }, mwFaktor: { p10: rd(quant(z.mwQ, 0.1), 2), med: rd(quant(z.mwQ, 0.5), 2), p90: rd(quant(z.mwQ, 0.9), 2) } })),
    });
  }
  return aus;
}

// ── Teil 4: Welt ueber viele Saisons mit Karriereende und Wiedergeburt ──
function skaliere(decke: Werte, ziel: number): Werte {
  let lo = 0.05;
  let hi = 3;
  for (let i = 0; i < 40; i += 1) {
    const m = (lo + hi) / 2;
    const w = Object.fromEntries(ATTR.map((a) => [a, klemme(decke[a] * m, 1, 99)])) as Werte;
    if (gw(w) < ziel) lo = m;
    else hi = m;
  }
  const m = (lo + hi) / 2;
  return Object.fromEntries(ATTR.map((a) => [a, klemme(decke[a] * m, 1, 99)])) as Werte;
}

function welt(pop0: Sp[], P: Parameter, lwStart: Array<{ staerke: number; lw: number }>, saisons: number, seed: number) {
  const r = rng(seed);
  let pop = pop0.map(kopie);
  const sortLw = lwStart.map((p) => p.lw).sort((a, b) => b - a); // absteigend: Rang 1 = groesster Leistungswert
  const schnittPot = mittel(pop.map((s) => s.pot));
  const zeilen: any[] = [];
  const proSaison: any[] = [];
  const zielMean = mittel(pop.map((s) => gw(s.w)));
  let reg = 1;
  for (let t = 0; t <= saisons; t += 1) {
    const ovr = pop.map((s) => gw(s.w));
    const rangListe = ovr.map((o, i) => [o, i] as const).sort((a, b) => b[0] - a[0]);
    const lwJe = new Array<number>(pop.length);
    rangListe.forEach(([, i], rang) => (lwJe[i] = sortLw[Math.min(sortLw.length - 1, Math.floor((rang / pop.length) * sortLw.length))]!));
    const top = (n: number) => mittel(rangListe.slice(0, n).map(([o]) => o));
    const mws = pop.map((s, i) => {
      const lwVon = (x: number) => {
        // Rang eines Wertes x in der aktuellen Welt -> Leistungswert
        let lo = 0;
        let hi = rangListe.length;
        while (lo < hi) {
          const m = (lo + hi) >>> 1;
          if (rangListe[m]![0] > x) lo = m + 1;
          else hi = m;
        }
        return sortLw[Math.min(sortLw.length - 1, Math.floor((lo / pop.length) * sortLw.length))]!;
      };
      return mwVon(s, ovr[i]!, lwVon);
    });
    const mwSort = [...mws].sort((a, b) => b - a);
    zeilen.push({ saison: t, mean: mittel(ovr), sd: Math.sqrt(mittel(ovr.map((o) => (o - mittel(ovr)) ** 2))), sdPot: Math.sqrt(mittel(pop.map((x) => (x.pot - mittel(pop.map((y) => y.pot))) ** 2))), top10: top(10), top100: top(100), p90: quant(ovr, 0.9), p10: quant(ovr, 0.1), alter: mittel(pop.map((s) => s.alter)), mwSumme: mws.reduce((a, b) => a + b, 0), top100Mw: mittel(mwSort.slice(0, 100)), anzahl70: ovr.filter((o) => o >= 70).length, jung65: pop.filter((x, i) => x.alter <= 22 && ovr[i]! >= 65).length, jung70: pop.filter((x, i) => x.alter <= 22 && ovr[i]! >= 70).length, jungIn100: rangListe.slice(0, 100).filter(([, i]) => pop[i]!.alter <= 22).length, altIn100: rangListe.slice(0, 100).filter(([, i]) => pop[i]!.alter >= 33).length,  anzahlJungTopMw: pop.filter((s, i) => s.alter <= 22 && mws[i]! >= 28).length, anzahlAltTopMw: pop.filter((s, i) => s.alter >= 33 && mws[i]! >= 28).length, nettoMittel: proSaison.at(-1)?.nettoMittel ?? NaN, nettoKader: proSaison.at(-1)?.nettoKader ?? NaN, reg: proSaison.at(-1)?.reg ?? NaN, f: proSaison.at(-1)?.f ?? NaN, rentner: proSaison.at(-1)?.rentner ?? NaN });
    if (t === saisons) {
      const gr = (lo: number, hi: number) => { const l = pop.filter((x) => x.alter >= lo && x.alter <= hi); return l.length ? mittel(l.map((x) => gw(x.w) / Math.max(1, x.pot))) : NaN; };
      zeilen[zeilen.length - 1].reife = { a18_20: gr(18, 20), a21_23: gr(21, 23), a24_26: gr(24, 26), a27_29: gr(27, 29), a30_32: gr(30, 32), a33p: gr(33, 99) };
      zeilen[zeilen.length - 1].meanPot = mittel(pop.map((x) => x.pot));
    }
    if (t === saisons) break;
    // Entwickeln
    if (P.weltRegler > 0) {
      const ist = mittel(ovr);
      reg = klemme(reg + klemme((P.weltRegler * (zielMean - ist)) / zielMean, -0.1, 0.1), 0.5, 4);
    }
    const zuege = pop.map((s) => ziehe(s, P, r, 1, 0, reg));
    const grundMenge = pop.map((s, i) => [s, i] as const).filter(([s]) => P.thermostat === "alle" || (P.thermostat === "kader" && s.imKader));
    const ohne = mittel(grundMenge.map(([, i]) => zuege[i]!.pos - zuege[i]!.abbau));
    const f = P.thermostat === "aus" || grundMenge.length === 0 ? 1 : klemme(1 + (ohne - 0) / GRUND_ABBAU, 0.6, 2);
    let nettoSumme = 0;
    let nettoKader = 0;
    let nKader = 0;
    pop.forEach((s, i) => {
      const hat = P.thermostat === "alle" || (P.thermostat === "kader" && s.imKader);
      const b = buche(s, zuege[i]!, hat ? GRUND_ABBAU * (f - 1) : 0, P);
      nettoSumme += b.netto;
      if (s.imKader) {
        nettoKader += b.netto;
        nKader += 1;
      }
    });
    // Alter, Karriereende, Wiedergeburt
    let rentner = 0;
    const neu: Sp[] = [];
    for (const s of pop) {
      s.alter += 1;
      let geht = false;
      if (s.alter > s.karriereEnde) {
        const zusatz = s.alter - s.karriereEnde - 1;
        const chance = klemme(0.45 * 0.6 ** zusatz + (s.verlauf === "dauerlaeufer" ? 0.08 : s.verlauf === "fruehabbau" ? -0.08 : 0), 0.02, 0.85);
        geht = r() > chance;
      }
      if (!geht) {
        neu.push(s);
        continue;
      }
      rentner += 1;
      const pot = klemme(s.pot + P.potZug * (schnittPot - s.pot) + (r() * 2 - 1) * P.potStreu, 35, 95);
      const verschiebung = pot - s.pot;
      const start = pot * (P.startVon + r() * (P.startBis - P.startVon));
      let wNeu: Werte;
      let deckeNeu: Werte;
      if (P.rebirthForm === "original") {
        deckeNeu = Object.fromEntries(ATTR.map((a) => [a, klemme(s.decke[a] + verschiebung, 1, 99)])) as Werte;
        wNeu = skaliere(deckeNeu, start);
      } else {
        // wie im Code: Form des LETZTEN Standes (abgebaut), Obergrenzen rutschen um die Potenzialverschiebung
        wNeu = skaliere(s.w, start);
        deckeNeu = Object.fromEntries(ATTR.map((a) => [a, klemme(Math.max(wNeu[a], s.decke[a] + verschiebung), 1, 99)])) as Werte;
      }
      const v = ziehVerdeckterVerlauf(r);
      neu.push({ ...s, alter: 18, typ: v.entwicklung as Typ, verlauf: v.verlauf, abbauStart: v.abbauStart, karriereEnde: v.karriereRoh, tempo: v.tempo, w: wNeu, decke: deckeNeu, pot, zusatzJahre: 0, letzterZuwachs: null, hype01: r() });
    }
    pop = neu;
    proSaison.push({ nettoMittel: nettoSumme / pop.length, nettoKader: nKader ? nettoKader / nKader : 0, f, rentner, reg });
  }
  return zeilen;
}

function mittelWelt(laeufe: any[][]) {
  const n = laeufe[0]!.length;
  const felder = Array.from(new Set(laeufe[0]!.flatMap((x) => Object.keys(x)))).filter((k) => k !== "saison");
  return Array.from({ length: n }, (_, t) => {
    const z: any = { saison: t };
    for (const f of felder) {
      const werte = laeufe.map((l) => l[t]![f]);
      if (werte.some((x) => x && typeof x === "object")) {
        const o = werte.find((x) => x && typeof x === "object");
        z[f] = Object.fromEntries(Object.keys(o).map((k) => [k, mittel(werte.map((x) => x?.[k]).filter(Number.isFinite))]));
      } else z[f] = mittel(werte.filter(Number.isFinite));
    }
    return z;
  });
}

// ── Teil 5: Bahn eines einzelnen Talents (18 bis Karriereende), Rechenfrage Chris 21.12. 14:08 ──
function bahn(pop: Sp[], P: Parameter, lwVon: (x: number) => number, seeds: number) {
  const vorlagen = pop.filter((s) => s.alter <= 19 && gw(s.w) >= Number(arg("--ca-von", "46")) && gw(s.w) <= Number(arg("--ca-bis", "54")));
  const aus: any[] = [];
  const bedingungen: Array<[string, number, number]> = [["normal", 1, 0], ["sehr gut", 1.2, 6]];
  for (const pot of [68, 80, 99]) {
    for (const typ of ["normal", "blitz", "wunder"] as Typ[]) {
      for (const [bn, bed, extra] of bedingungen) {
        const proAlter: Record<number, { st: number[]; mw: number[]; minA: number[]; at: number[] }> = {};
        let spitze: number[] = [];
        let spitzeAlter: number[] = [];
        let spitzeMw: number[] = [];
        let alle70 = 0;
        let mw100 = 0;
        let n = 0;
        for (const v of vorlagen) {
          for (let k = 0; k < seeds; k += 1) {
            const r = rng(555 + k * 7919 + v.id.length * 13);
            const s = kopie(v);
            s.alter = 18;
            s.typ = typ;
            s.pot = pot;
            s.decke = skaliere(v.decke, pot);
            s.letzterZuwachs = null;
            const ende = Math.min(40, Math.max(34, s.karriereEnde));
            let bestSt = 0;
            let bestAl = 18;
            let bestMw = 0;
            let ok70 = false;
            let ok100 = false;
            n += 1;
            for (let a = 18; a <= ende; a += 1) {
              const o = gw(s.w);
              const m = mwVon(s, o, lwVon);
              const minA = Math.min(...ATTR.map((x) => s.w[x]));
              (proAlter[a] ??= { st: [], mw: [], minA: [], at: [] }).st.push(o);
              proAlter[a]!.at.push(mittel(ATTR.map((x) => s.w[x])));
              proAlter[a]!.mw.push(m);
              proAlter[a]!.minA.push(minA);
              if (o > bestSt) { bestSt = o; bestAl = a; }
              bestMw = Math.max(bestMw, m);
              if (minA >= 70) ok70 = true;
              if (m >= 100) ok100 = true;
              const z = ziehe(s, P, r, bed, extra);
              buche(s, z, 0, P);
              s.alter += 1;
              s.letzterZuwachs = gw(s.w) - o;
            }
            spitze.push(bestSt); spitzeAlter.push(bestAl); spitzeMw.push(bestMw);
            if (ok70) alle70 += 1;
            if (ok100) mw100 += 1;
          }
        }
        aus.push({
          pot, typ, bedingung: bn, n,
          spitzeStaerke: { med: rd(quant(spitze, 0.5)), p90: rd(quant(spitze, 0.9)), max: rd(Math.max(...spitze)) },
          spitzeAlter: { med: quant(spitzeAlter, 0.5), p10: quant(spitzeAlter, 0.1), p90: quant(spitzeAlter, 0.9) },
          spitzeMw: { med: rd(quant(spitzeMw, 0.5)), p90: rd(quant(spitzeMw, 0.9)), p99: rd(quant(spitzeMw, 0.99)), max: rd(Math.max(...spitzeMw)) },
          anteilAlleAttribute70: rd((alle70 / n) * 100, 1),
          anteilMw100: rd((mw100 / n) * 100, 1),
          jahre: Object.entries(proAlter).map(([a, d]) => ({ alter: Number(a), n: d.st.length, staerke: { p10: rd(quant(d.st, 0.1)), med: rd(quant(d.st, 0.5)), p90: rd(quant(d.st, 0.9)) }, mw: { p10: rd(quant(d.mw, 0.1)), med: rd(quant(d.mw, 0.5)), p90: rd(quant(d.mw, 0.9)) }, kleinsteAttributMed: rd(quant(d.minA, 0.5)), attrSchnitt: { p10: rd(quant(d.at, 0.1)), med: rd(quant(d.at, 0.5)), p90: rd(quant(d.at, 0.9)) } })),
        });
      }
    }
  }
  return { vorlagen: vorlagen.length, gwAlle70: rd(gw(Object.fromEntries(ATTR.map((a) => [a, 70])) as Werte)), gwAlle75: rd(gw(Object.fromEntries(ATTR.map((a) => [a, 75])) as Werte)), gwAlle80: rd(gw(Object.fromEntries(ATTR.map((a) => [a, 80])) as Werte)), lwBei: [50, 60, 70, 75, 80, 85, 90, 95].map((x) => [x, rd(lwVon(x))]), ergebnisse: aus };
}

/** Alter Star mit Marktwert um 60: Staerke und MW je Jahr nebeneinander (Rechenfrage Chris 21.12.). */
function stars60(pop: Sp[], P: Parameter, lwVon: (x: number) => number, seeds: number) {
  const vorlagen = pop.filter((s) => s.alter >= 24 && gw(s.w) >= 66 && gw(s.w) <= 80);
  const zeilen: Array<{ st: number[]; mw: number[] }> = Array.from({ length: 7 }, () => ({ st: [], mw: [] }));
  let n = 0;
  for (const v of vorlagen) {
    for (let k = 0; k < seeds; k += 1) {
      const r = rng(777 + k * 104729 + v.id.length * 17);
      const s = kopie(v);
      s.alter = 32;
      s.abbauStart = 31;
      s.karriereEnde = 37;
      s.tempo = 0.045;
      s.verlauf = "regel";
      s.pot = gw(s.w);
      s.zusatzJahre = 0;
      s.letzterZuwachs = 0;
      const m0 = mwVon(s, gw(s.w), lwVon);
      if (m0 < 55 || m0 > 65) continue;
      n += 1;
      for (let t = 0; t < 7; t += 1) {
        const o = gw(s.w);
        zeilen[t]!.st.push(o);
        zeilen[t]!.mw.push(mwVon(s, o, lwVon));
        const z = ziehe(s, P, r, 1, 0);
        buche(s, z, 0, P);
        s.alter += 1;
        s.letzterZuwachs = gw(s.w) - o;
      }
    }
  }
  return { n, jahre: zeilen.map((z, t) => ({ alter: 32 + t, staerke: { p10: rd(quant(z.st, 0.1)), med: rd(quant(z.st, 0.5)), p90: rd(quant(z.st, 0.9)) }, mw: { p10: rd(quant(z.mw, 0.1)), med: rd(quant(z.mw, 0.5)), p90: rd(quant(z.mw, 0.9)) } })) };
}

// ── Varianten ──
export const VARIANTEN: Parameter[] = [
  HEUTE,
  { ...HEUTE, name: "beschlossen: Entfaltung x1,5 (Chris 21.12.)", entMul: 1.5 },
];

async function main() {
  const pop = await ladeAbbild();
  const lwPunkte = ladeLwWelt();
  const lwKurve = baueLwKurve(lwPunkte);
  fs.mkdirSync(AUSGABE, { recursive: true });
  const variantenDatei = arg("--varianten", "");
  const varianten: Parameter[] = variantenDatei ? JSON.parse(fs.readFileSync(variantenDatei, "utf8")).map((v: Partial<Parameter>) => ({ ...HEUTE, ...v })) : VARIANTEN;
  const popEin = pop.map((s) => ({ ...s, imKader: true }));
  if (process.argv.includes("--startmw")) {
    // Marktwert eines jungen Spielers am Start nach Potenzial und Hype (Rechenfrage Chris 21.12. 14:14)
    const v = popEin.filter((x) => x.alter <= 19 && gw(x.w) >= 49 && gw(x.w) <= 53);
    for (const pot of [55, 68, 80, 99]) {
      const row = [0, 0.5, 1].map((h) => rd(mittel(v.map((x) => mwVon({ ...x, pot, hype01: h, letzterZuwachs: null }, gw(x.w), lwKurve)))));
      console.log(`Pot ${pot}: MW bei Hype 0/0,5/1 = ${row.join(" / ")}`);
    }
    for (const a of [18, 19, 20, 21]) {
      const row = [50, 55, 60, 65].map((o) => rd(mwVon({ ...v[0]!, alter: a, pot: o + 8, hype01: 0.5, letzterZuwachs: null } as Sp, o, lwKurve)));
      console.log(`Alter ${a}, Staerke 50/55/60/65 (Pot +8, Hype 0,5): MW ${row.join(" / ")}`);
    }
    return;
  }
  if (process.argv.includes("--bahn")) {
    const P = varianten[0]!;
    const e: any = process.argv.includes("--stars60") ? { stars60: varianten.map((V) => ({ name: V.name, ...stars60(popEin, V, lwKurve, Number(arg("--seeds", "12"))) })) } : bahn(popEin, P, lwKurve, Number(arg("--seeds", "12")));
    const datei = path.join(AUSGABE, `bahn-${arg("--tag", "lauf")}.json`);
    fs.writeFileSync(datei, JSON.stringify({ parameter: P, ...e }, null, 1));
    console.log(`geschrieben: ${datei}`);
    return;
  }
  const alle: any = { varianten: [] };
  for (const P of varianten) {
    const e: any = { name: P.name, parameter: P };
    if (NUR === "alle" || NUR === "kalib") e.eichung = eichung(pop, P, SEEDS);
    if (NUR === "alle" || NUR === "talente") {
      e.talenteDurchschnitt = talente(popEin, P, lwKurve, Math.max(4, Math.floor(SEEDS / 2)), 1, 0);
      e.talenteGut = talente(popEin, P, lwKurve, Math.max(4, Math.floor(SEEDS / 2)), 1.2, 6);
      e.alte = alte(popEin, P, lwKurve, Math.max(4, Math.floor(SEEDS / 2)));
    }
    if (NUR === "alle" || NUR === "welt") {
      const laeufe = Array.from({ length: WELT_SEEDS }, (_, k) => welt(pop, P, lwPunkte, WELT_SAISONS, 31 + k));
      e.welt = mittelWelt(laeufe);
    }
    alle.varianten.push(e);
    console.log(`fertig: ${P.name}`);
  }
  const datei = path.join(AUSGABE, `modell-${arg("--tag", "lauf")}.json`);
  fs.writeFileSync(datei, JSON.stringify(alle, null, 1));
  console.log(`geschrieben: ${datei}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
