/**
 * RECHENMODELL ENTWICKLUNG NEU6 (Alter, Talentsprung, Altersabbau), ohne Saisonlauf.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/modell-entwicklung-neu6.ts [--seeds 12] [--out ordner] [--json]
 *
 * Grundlage ist ein Abbild (immer eine KOPIE): 2.984 echte Spieler mit zwölf Attributen, Potenzial (Obergrenzen je Attribut) und Lebenslauf (Alter,
 * Entwicklungstyp, Verlauf, Abbaustart). Der Marktwert wird mit der echten Kette des Spiels gerechnet (Attribute -> Rohwert je Disziplin -> Rang -> Marktwert,
 * wie `scripts/wirtschafts-modell/benchmark-spieler.ts`), der Rest der Liga bleibt dabei stehen.
 *
 * Was gerechnet wird (Netto = Summe der zwölf Attribute einer Saison):
 *   Grundentwicklung ("neu5")  Training + Leistung - Abbau wie heute. Ohne Saisonlauf nur als Form angenommen: Verteilung mit Mittel `--basis-mittel`,
 *                              Spitze (Top-10) +12,5 und p90 +6,5 (Modell "heute" aus W0b). Nur Spieler in Teams.
 *   Entfaltung (neu6)          Wachstum junger Spieler mit Luft zum Potenzial: K (`ENTFALTUNG_K`) x Typ-Rate x Alters-Fenster x Luecke (Gesamtwert) x 7,1 Netto je Punkt.
 *   Altersabbau (neu6)         ab Abbaustart: Tempo (Anteil des Gesamtwerts je Saison, steigt je Abbaujahr) x Gesamtwert x 7,1, Koerper zuerst.
 *   Ligafaktor (Thermostat)    stellt den Abbau so, dass das Liga-Mittel auf Ziel 0 faellt (0,6 bis 2,0), wie `ligaAbbauFaktor` in der Engine.
 *
 * Alle Zahlen sind Modellzahlen, KEINE Messung am Spiel. Die Grundentwicklung ist eine angenommene Verteilung (kein Training, keine Arena).
 */
import fs from "node:fs";
import path from "node:path";

import { buildLeagueDisciplineRatingsForOverride, buildLeagueDisciplineRatingsWithAttributeOverrides, buildLeagueRankContext } from "@/lib/player-formulas/discipline-rating-engine";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { lebenslaufAlter } from "@/lib/alter/lebenslauf";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import mwTabelle from "@/references/formulas/rank-to-discipline-market-value.json";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
type A = (typeof ATTR)[number];
type Werte = Record<A, number>;

function arg(name: string, standard: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? standard) : standard;
}
const K = ENTFALTUNG_K;
const SEEDS = Number(arg("--seeds", "12"));
const BASIS_MITTEL = Number(arg("--basis-mittel", "1.0"));
const ZIEL = Number(arg("--ziel", "0"));
const AUSGABE = path.resolve(arg("--out", "outputs/entwicklung-neu6"));
const NETTO_JE_OVR = 7.1;
/** Grundabbau (Abbau + Marktwertdruck) eines Spielers im Team je Saison, aus dem Abbild (CF1: 0,3 bis 0,5 je Spieltag x 20). */
const GRUND_ABBAU = Number(arg("--grund-abbau", "6"));
const THERMOSTAT_MAX = Number(arg("--thermostat-max", "2"));  // neu6 im Spiel 1,6, neu7 2,0 (ENTWICKLUNGS_PARAMETER_NEU6/NEU7)
/** Stufe der Alters-Entwicklung, die als "neu6"-Lauf gerechnet wird: "neu6" oder "neu7" (Generationen halten die Spitze, 20.12.). */
const STUFE = arg("--stufe", "neu6") as "neu6" | "neu7";

// ── Regel neu6 (dieselben Zahlen wie `lib/training/entwicklung-alter.ts`) ──
import { ABBAU_GEWICHT_JE_ATTRIBUT, ALTERS_FENSTER, DECKEL_NACH_ALTER, ENTFALTUNG_RATE, altersAbbauSaisonNetto, altersAbbauStreuung, entfaltungSaisonNetto, ENTFALTUNG_K } from "@/lib/training/entwicklung-alter";

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s ^= s + Math.imul(s ^ (s >>> 7), 61 | s);
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r());
const mittel = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const quant = (l: number[], p: number) => {
  const s = [...l].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]! : 0;
};
const rd = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n;

// ── Abbild laden ──
async function lade() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const p = createPersistenceService();
  const s = p.listSaves().at(-1)!;
  const gs: any = p.getSaveById(s.saveId)!.gameState;
  return { gs, saveId: s.saveId as string };
}

type Sp = {
  id: string;
  name: string;
  klasse: string;
  alter: number;
  typ: string;
  verlauf: string;
  abbauStart: number;
  karriereEnde: number;
  tempo: number;
  imTeam: boolean;
  w: Werte;
  decke: Werte;
  pot: number;
  mw: number;
};

function kern(w: Werte) {
  return {
    pow: (w.power + w.health + w.stamina) / 3,
    spe: (w.speed + w.dexterity + w.awareness) / 3,
    men: (w.intelligence + w.awareness + w.determination + w.will) / 4,
    soc: (w.charisma + w.spirit + w.torment) / 3,
  };
}
const ovr = (w: Werte) => computeCurrentAbilityScore(kern(w)) ?? 0;
const klemme = (x: number) => Math.max(1, Math.min(99, x));

async function main() {
  const { gs, saveId } = await lade();
  const saisonNr = Number(String(gs.season?.id ?? "season-1").replace(/\D/g, "")) || 1;
  const imKader = new Set<string>((gs.rosters ?? []).map((r: any) => r.playerId));
  const lebenslauf = new Map<string, any>((gs.playerLifecycle ?? []).map((e: any) => [e.playerId, e]));
  const potential = new Map<string, any>((gs.playerPotential ?? []).map((e: any) => [e.playerId, e]));
  const spieler: Sp[] = [];
  const roh: any[] = [];
  for (const p of gs.players) {
    const lb = lebenslauf.get(p.id);
    const po = potential.get(p.id);
    const st = p.attributeSheetStats;
    if (!lb || !po?.hiddenAttributeCeiling || !st) continue;
    const w = Object.fromEntries(ATTR.map((a) => [a, Number(st[a] ?? 0)])) as Werte;
    const decke = Object.fromEntries(ATTR.map((a) => [a, Number(po.hiddenAttributeCeiling[a] ?? w[a])])) as Werte;
    spieler.push({
      id: p.id,
      name: p.name,
      klasse: p.className,
      alter: lebenslaufAlter(lb, saisonNr),
      typ: lb.entwicklung,
      verlauf: lb.verlauf,
      abbauStart: lb.abbauStart,
      karriereEnde: lb.karriereEnde,
      tempo: lb.abbauTempo,
      imTeam: imKader.has(p.id),
      w,
      decke,
      pot: Number(po.hiddenPotentialScore ?? ovr(w) + 20),
      mw: Number(p.marketValue ?? 0),
    });
    roh.push({ id: p.id, rating: p.rating, disciplineRatings: p.disciplineRatings, attributeSheetStats: st, coreStats: p.coreStats, marketValue: p.marketValue });
  }
  console.log(`Abbild ${saveId}: ${spieler.length} Spieler, ${spieler.filter((s) => s.imTeam).length} in Teams, Saison ${saisonNr}, K ${K}, ${SEEDS} Läufe`);

  // ── echte Marktwert-Kette ──
  const mwJeRang = (mwTabelle as Array<{ rank: number; disciplineMarketValue: number }>).map((x) => x.disciplineMarketValue);
  const grund = buildLeagueDisciplineRatingsWithAttributeOverrides(roh as never, "alt", {});
  const stat = new Map(roh.map((p) => [p.id, grund.get(p.id) ?? p.disciplineRatings] as const));
  const ctx = buildLeagueRankContext(roh as never, "alt")!;
  const sortiert: Record<string, number[]> = {};
  for (const d of officialDisciplineWeightOrder) sortiert[d] = roh.map((p) => stat.get(p.id)![d] ?? -1).sort((a, b) => b - a);
  const groesser = (liste: number[], x: number) => {
    let lo = 0;
    let hi = liste.length;
    while (lo < hi) {
      const m = (lo + hi) >>> 1;
      if (liste[m]! > x) lo = m + 1;
      else hi = m;
    }
    return lo;
  };
  const mwFuer = (id: string, w: Werte): number => {
    const neu = buildLeagueDisciplineRatingsForOverride(ctx, id, w as never)!;
    const alt = stat.get(id)!;
    let summe = 0;
    for (const d of officialDisciplineWeightOrder) {
      const x = neu[d];
      if (x == null) continue;
      let rang = groesser(sortiert[d]!, x) + 1;
      if ((alt[d] ?? -1) > x) rang -= 1;
      summe += mwJeRang[Math.min(rang, mwJeRang.length) - 1] ?? 0;
    }
    return Math.round(summe * 100) / 100;
  };
  const mw0 = new Map(spieler.map((s) => [s.id, mwFuer(s.id, s.w)] as const));

  // ── Grundentwicklung: angenommene Verteilung (Form) mit Eichung auf p90 +6,5 und Top-10 +12,5 ──
  const formZ = (z: number) => z * (1 + 0.55 * Math.max(0, Math.abs(z) - 1)); // dickere Raender als normal
  const basisSpread = (() => {
    // sigma so, dass der Schnitt der obersten 10 von 439 Teamspielern etwa +12,5 trifft (Stichprobe, fester Strom)
    const r = rng(7);
    const n = spieler.filter((s) => s.imTeam).length;
    const z = Array.from({ length: n }, () => formZ(normal(r)));
    const top10 = [...z].sort((a, b) => b - a).slice(0, 10);
    return (12.5 - BASIS_MITTEL) / mittel(top10);
  })();

  /** Ein Lauf (eine Saison) fuer alle Spieler. `regel` "neu5" = nur Grundentwicklung, "neu6" = mit Entfaltung und Altersabbau. */
  function lauf(seed: number, regel: "neu5" | "neu6", thermostat: number | null) {
    const r = rng(seed);
    const ergebnis = spieler.map((s) => {
      const base = s.imTeam ? BASIS_MITTEL + basisSpread * formZ(normal(r)) : 0;
      let wachstum = 0;
      let abbau = 0;
      const luecke = Math.max(0, s.pot - ovr(s.w));
      const fenster = ALTERS_FENSTER(s.alter, s.verlauf as never, STUFE);
      if (regel === "neu6") {
        wachstum = fenster > 0 ? entfaltungSaisonNetto({ alter: s.alter, entwicklung: s.typ as never, verlauf: s.verlauf as never, luecke, potenzial: s.pot, stufe: STUFE }) : 0;
        abbau = altersAbbauSaisonNetto({ alter: s.alter, abbauStart: s.abbauStart, karriereEnde: s.karriereEnde, tempo: s.tempo, gesamtwert: ovr(s.w), streuung: altersAbbauStreuung(r()) });
      }
      return { s, base, wachstum, abbau, rnd: r() };
    });
    // Ligafaktor: stellt den ABBAU (Grundabbau-Anteil der Basis + Altersabbau) so, dass das Liga-Mittel das Ziel trifft
    let f = 1;
    if (thermostat != null) {
      const imTeam = ergebnis.filter((e) => e.s.imTeam);
      const ohne = mittel(imTeam.map((e) => e.base + e.wachstum - e.abbau));
      f = Math.max(0.6, Math.min(thermostat, 1 + (ohne - ZIEL) / GRUND_ABBAU));
    }
    return ergebnis.map((e) => {
      const grundAbbau = e.s.imTeam ? GRUND_ABBAU * (f - 1) : 0; // Grundabbau je Spieler im Team, Thermostat skaliert nur ihn
      const abbau = e.abbau;
      let netto = e.base + e.wachstum - abbau - grundAbbau;
      // Obergrenze/Boden je Alter: Altersabbau-Deckel -35, sonst weiche Grenzen wie neu5 (+20 / -16)
      const oben = regel === "neu6" ? DECKEL_NACH_ALTER(e.s.alter, STUFE) : 20;
      const unten = regel === "neu6" && e.abbau > 0 ? -35 : -16;
      netto = Math.max(unten, Math.min(oben, netto));
      return { s: e.s, netto, wachstum: e.wachstum, abbau, f };
    });
  }

  type Zeile = ReturnType<typeof lauf>[number];
  const verteile = (z: Zeile): Werte => {
    const neu = { ...z.s.w } as Werte;
    const n = z.netto;
    if (n >= 0) {
      const platz = ATTR.map((a) => Math.max(0, z.s.decke[a] - z.s.w[a]));
      const sum = platz.reduce((a, b) => a + b, 0) || 1;
      ATTR.forEach((a, i) => (neu[a] = klemme(z.s.w[a] + Math.min(platz[i]!, (n * platz[i]!) / sum + (n * (1 - 0)) / 12 * 0))));
    } else {
      const g = ATTR.map((a) => (ABBAU_GEWICHT_JE_ATTRIBUT as any)[a] * z.s.w[a]);
      const sum = g.reduce((a, b) => a + b, 0) || 1;
      ATTR.forEach((a, i) => (neu[a] = klemme(z.s.w[a] + (n * g[i]!) / sum)));
    }
    return neu;
  };

  // ── Kennzahlen je Regel ──
  const alle5: number[][] = [];
  const alle6: number[][] = [];
  const mwProzent: Record<string, number[]> = {};
  const mwNeu: Record<string, number[]> = {};
  let fMittel = 0;
  for (let k = 0; k < SEEDS; k += 1) {
    const l5 = lauf(1000 + k, "neu5", null);
    const l6 = lauf(1000 + k, "neu6", THERMOSTAT_MAX);
    alle5.push(l5.map((x) => x.netto));
    alle6.push(l6.map((x) => x.netto));
    fMittel += l6[0]!.f / SEEDS;
  }
  const teamIdx = spieler.map((s, i) => (s.imTeam ? i : -1)).filter((i) => i >= 0);
  const stat2 = (alle: number[][], idx: number[]) => {
    const l = alle.map((run) => idx.map((i) => run[i]!));
    const z = l.flat();
    const top10 = mittel(l.map((run) => mittel([...run].sort((a, b) => b - a).slice(0, 10))));
    return { n: idx.length, mittel: rd(mittel(z), 2), p10: rd(quant(z, 0.1)), median: rd(quant(z, 0.5)), p90: rd(quant(z, 0.9)), top10: rd(top10), ueber15: rd(mittel(l.map((run) => run.filter((x) => x > 15).length)), 1), ueber20: rd(mittel(l.map((run) => run.filter((x) => x > 20).length)), 1), unterM15: rd(mittel(l.map((run) => run.filter((x) => x < -15).length)), 1), unterM25: rd(mittel(l.map((run) => run.filter((x) => x < -25).length)), 1), min: rd(Math.min(...z)), max: rd(Math.max(...z)) };
  };
  const alleIdx = spieler.map((_, i) => i);
  const gruppe = (f: (s: Sp) => boolean) => spieler.map((s, i) => (f(s) ? i : -1)).filter((i) => i >= 0);

  const gruppen: Array<[string, number[]]> = [
    ["alle Spieler", alleIdx],
    ["in Teams", teamIdx],
    ["ohne Team (Pool)", gruppe((s) => !s.imTeam)],
    ["jung 18-21", gruppe((s) => s.alter <= 21)],
    ["jung 18-21 mit Luft >= 15 Gesamtwert", gruppe((s) => s.alter <= 21 && s.pot - ovr(s.w) >= 15)],
    ["22-23", gruppe((s) => s.alter >= 22 && s.alter <= 23)],
    ["24-29", gruppe((s) => s.alter >= 24 && s.alter <= 29)],
    ["ab 30 (alle)", gruppe((s) => s.alter >= 30)],
    ["ab 30 in Teams", gruppe((s) => s.alter >= 30 && s.imTeam)],
    ["30-33", gruppe((s) => s.alter >= 30 && s.alter <= 33)],
    ["34+", gruppe((s) => s.alter >= 34)],
    ["im Abbau (Alter >= Abbaustart)", gruppe((s) => s.alter >= s.abbauStart)],
    ["im Abbau und noch vor Karriereende", gruppe((s) => s.alter >= s.abbauStart && s.alter <= s.karriereEnde)],
  ];
  const tabelle = gruppen.map(([name, idx]) => ({ name, neu5: stat2(alle5, idx), neu6: stat2(alle6, idx) }));

  // Marktwert-Wirkung (ein Lauf, Seed 1000): Talente und Alte
  const l6 = lauf(1000, "neu6", THERMOSTAT_MAX);
  const l5 = lauf(1000, "neu5", null);
  const mwWirkung = (zeilen: Zeile[], filter: (s: Sp) => boolean) => {
    const ziel = zeilen.filter((z) => filter(z.s));
    const stichprobe = ziel.filter((_, i) => i % Math.max(1, Math.floor(ziel.length / 150)) === 0).slice(0, 150);
    const w = stichprobe.map((z) => {
      const m0 = mw0.get(z.s.id)!;
      const m1 = mwFuer(z.s.id, verteile(z));
      return { m0, m1, proz: ((m1 - m0) / Math.max(0.05, m0)) * 100 };
    });
    return {
      n: ziel.length,
      probe: w.length,
      mwVorher: rd(mittel(w.map((x) => x.m0))),
      mwNachher: rd(mittel(w.map((x) => x.m1))),
      medianProzent: rd(quant(w.map((x) => x.proz), 0.5)),
      p90Prozent: rd(quant(w.map((x) => x.proz), 0.9)),
      anteilPlus50: rd((w.filter((x) => x.proz >= 50).length / Math.max(1, w.length)) * 100, 0),
      anteilMinus25: rd((w.filter((x) => x.proz <= -25).length / Math.max(1, w.length)) * 100, 0),
    };
  };
  const mwTab = [
    ["Talente: Alter <= 21, MW 8-25, Luft >= 15", (s: Sp) => s.alter <= 21 && (mw0.get(s.id) ?? 0) >= 8 && (mw0.get(s.id) ?? 0) <= 25 && s.pot - ovr(s.w) >= 15],
    ["Wunder/Blitz (10 %), Alter <= 21, MW 5-25", (s: Sp) => s.alter <= 21 && (s.typ === "wunder" || s.typ === "blitz") && (mw0.get(s.id) ?? 0) >= 5 && (mw0.get(s.id) ?? 0) <= 25],
    ["Schnell, Alter <= 21, MW 5-25", (s: Sp) => s.alter <= 21 && s.typ === "schnell" && (mw0.get(s.id) ?? 0) >= 5 && (mw0.get(s.id) ?? 0) <= 25],
    ["Alter <= 21, alle", (s: Sp) => s.alter <= 21],
    ["24-29", (s: Sp) => s.alter >= 24 && s.alter <= 29],
    ["im Abbau, MW >= 20", (s: Sp) => s.alter >= s.abbauStart && (mw0.get(s.id) ?? 0) >= 20],
    ["im Abbau, alle", (s: Sp) => s.alter >= s.abbauStart],
  ] as const;
  const mwErgebnis = mwTab.map(([name, f]) => ({ name, neu5: mwWirkung(l5, f), neu6: mwWirkung(l6, f) }));

  // Benchmark-Spieler: Kaito (falls vorhanden) und ein typischer Rohdiamant, 5 Saisons ohne Zufall (Mitte des Zufallsbereichs), neu6
  const verlauf5 = (s: Sp, saisons = 5) => {
    let w = { ...s.w } as Werte;
    const zeilen: Array<{ saison: number; alter: number; netto: number; ovr: number; mw: number }> = [];
    let alter = s.alter;
    for (let i = 1; i <= saisons; i += 1) {
      const luecke = Math.max(0, s.pot - ovr(w));
      const fenster = ALTERS_FENSTER(alter, s.verlauf as never, STUFE);
      const wach = fenster > 0 ? entfaltungSaisonNetto({ alter, entwicklung: s.typ as never, verlauf: s.verlauf as never, luecke, potenzial: s.pot, stufe: STUFE }) : 0;
      const ab = altersAbbauSaisonNetto({ alter, abbauStart: s.abbauStart, karriereEnde: s.karriereEnde, tempo: s.tempo, gesamtwert: ovr(w), streuung: 0.9 });
      const n = Math.max(ab > 0 ? -35 : -16, wach + (s.imTeam ? BASIS_MITTEL : 0) - ab);
      const z = { s: { ...s, w, alter }, netto: n } as unknown as Zeile;
      w = verteile(z);
      alter += 1;
      zeilen.push({ saison: i, alter, netto: rd(n), ovr: rd(ovr(w)), mw: rd(mwFuer(s.id, w)) });
    }
    return zeilen;
  };
  const waehle = (rolle: string, f: (s: Sp) => boolean, rang: (s: Sp) => number) => {
    const l = spieler.filter(f).sort((a, b) => rang(b) - rang(a));
    return l[0] ? { rolle, s: l[0] } : null;
  };
  const kaito = spieler.find((s) => /kaito/i.test(s.name));
  const benchmark = [
    kaito ? { rolle: "Kaito (Benchmark)", s: kaito } : null,
    waehle("Rohdiamant: Alter <= 20, MW 10-20, groesste Luft, Typ schnell oder besser", (s) => s.alter <= 20 && (mw0.get(s.id) ?? 0) >= 10 && (mw0.get(s.id) ?? 0) <= 20 && ["wunder", "blitz", "schnell"].includes(s.typ), (s) => s.pot - ovr(s.w)),
    waehle("Rohdiamant: Alter <= 20, MW 10-20, Typ normal", (s) => s.alter <= 20 && (mw0.get(s.id) ?? 0) >= 10 && (mw0.get(s.id) ?? 0) <= 20 && s.typ === "normal", (s) => s.pot - ovr(s.w)),
    waehle("Wunderkind (Typ wunder), Alter <= 21", (s) => s.alter <= 21 && s.typ === "wunder", (s) => s.pot - ovr(s.w)),
    waehle("Star im Abbau (MW >= 40, Abbau begonnen)", (s) => s.alter >= s.abbauStart && (mw0.get(s.id) ?? 0) >= 40, (s) => mw0.get(s.id) ?? 0),
    waehle("Spieler 30-33 mit MW um 30", (s) => s.alter >= 30 && s.alter <= 33 && (mw0.get(s.id) ?? 0) >= 25 && (mw0.get(s.id) ?? 0) <= 35, (s) => s.alter),
  ].filter(Boolean) as Array<{ rolle: string; s: Sp }>;
  const benchErgebnis = benchmark.map(({ rolle, s }) => ({
    rolle,
    name: s.name,
    klasse: s.klasse,
    alter: s.alter,
    typ: s.typ,
    verlauf: s.verlauf,
    abbauStart: s.abbauStart,
    ovr: rd(ovr(s.w)),
    potenzial: rd(s.pot),
    mw: rd(mw0.get(s.id)!),
    saisons: verlauf5(s),
  }));

  // Wie viel Netto braucht ein Marktwert-Sprung? Spieler mit MW 10 bis 20 (nur Zuwachs, Verteilung nach Luft zum Potenzial)
  const kurvenProbe = spieler.filter((s) => (mw0.get(s.id) ?? 0) >= 10 && (mw0.get(s.id) ?? 0) <= 20 && s.pot - ovr(s.w) >= 12).filter((_, i) => i % 3 === 0).slice(0, 80);
  const kurve = [10, 20, 30, 40, 60, 80].map((n) => {
    const l = kurvenProbe.map((s) => {
      const z = { s, netto: n } as unknown as Zeile;
      const m1 = mwFuer(s.id, verteile(z));
      return ((m1 - (mw0.get(s.id) ?? 0)) / Math.max(0.05, mw0.get(s.id) ?? 1)) * 100;
    });
    return { netto: n, medianProzent: rd(quant(l, 0.5)), p10: rd(quant(l, 0.1)), p90: rd(quant(l, 0.9)), n: l.length };
  });

  // Altersverteilung
  const alterVerteilung = ["18-21", "22-23", "24-29", "30-33", "34+"].map((name) => {
    const f = name === "18-21" ? (s: Sp) => s.alter <= 21 : name === "22-23" ? (s: Sp) => s.alter >= 22 && s.alter <= 23 : name === "24-29" ? (s: Sp) => s.alter >= 24 && s.alter <= 29 : name === "30-33" ? (s: Sp) => s.alter >= 30 && s.alter <= 33 : (s: Sp) => s.alter >= 34;
    return { name, anzahl: spieler.filter(f).length, imTeam: spieler.filter((s) => f(s) && s.imTeam).length };
  });

  const ergebnis = { kurve, saveId, saison: saisonNr, k: K, seeds: SEEDS, basisMittel: BASIS_MITTEL, ligaFaktorMittel: rd(fMittel, 2), alterVerteilung, tabelle, mwErgebnis, benchErgebnis };
  fs.mkdirSync(AUSGABE, { recursive: true });
  fs.writeFileSync(path.join(AUSGABE, `neu6-k${K}.json`), JSON.stringify(ergebnis, null, 2));

  // ── Ausgabe ──
  const z = (x: ReturnType<typeof stat2>) => `${x.mittel} | ${x.p10} | ${x.median} | ${x.p90} | ${x.top10} | ${x.ueber15} | ${x.ueber20} | ${x.unterM15} | ${x.unterM25} | ${x.min} / ${x.max}`;
  const md: string[] = [];
  md.push(`# Entwicklung neu6, Rechenmodell (K ${K}, ${SEEDS} Läufe, Abbild ${saveId}, Saison ${saisonNr})\n`);
  md.push(`Ligafaktor (Thermostat) im Mittel: ${rd(fMittel, 2)} (Grenze 2,0). Netto = Summe der zwölf Attribute je Saison. Modellzahlen, keine Messung.\n`);
  md.push(`## Marktwert-Sprung je Netto (MW 10 bis 20, Luft >= 12, nur Zuwachs)\n\n| Netto | MW-Änderung Median | p10 | p90 |\n|---:|---:|---:|---:|`);
  for (const c of kurve) md.push(`| +${c.netto} | ${c.medianProzent} % | ${c.p10} % | ${c.p90} % |`);
  md.push(`\n## Alter im Abbild\n\n| Gruppe | Spieler | davon in Teams |\n|---|---:|---:|`);
  for (const a of alterVerteilung) md.push(`| ${a.name} | ${a.anzahl} | ${a.imTeam} |`);
  md.push(`\n## Netto je Saison nach Gruppe\n\nSpalten: Mittel | p10 | Median | p90 | Top-10 | über +15 | über +20 | unter −15 | unter −25 | Min / Max (Anzahlen je Saison)\n`);
  for (const t of tabelle) md.push(`**${t.name}** (n ${t.neu5.n})\n- neu5: ${z(t.neu5)}\n- neu6: ${z(t.neu6)}\n`);
  md.push(`## Marktwert (echte Kette, Rest der Liga unverändert, ein Lauf)\n`);
  for (const m of mwErgebnis) md.push(`**${m.name}** (n ${m.neu6.n})\n- neu5: MW ${m.neu5.mwVorher} → ${m.neu5.mwNachher}, Median ${m.neu5.medianProzent} %, p90 ${m.neu5.p90Prozent} %, ab +50 %: ${m.neu5.anteilPlus50} %, ab −25 %: ${m.neu5.anteilMinus25} %\n- neu6: MW ${m.neu6.mwVorher} → ${m.neu6.mwNachher}, Median ${m.neu6.medianProzent} %, p90 ${m.neu6.p90Prozent} %, ab +50 %: ${m.neu6.anteilPlus50} %, ab −25 %: ${m.neu6.anteilMinus25} %\n`);
  md.push(`## Benchmark-Spieler (5 Saisons, Mitte des Zufalls, neu6)\n`);
  for (const b of benchErgebnis) md.push(`**${b.rolle}**: ${b.name} (${b.klasse}), Alter ${b.alter}, Typ ${b.typ}/${b.verlauf}, Abbau ab ${b.abbauStart}, Gesamtwert ${b.ovr}, Potenzial ${b.potenzial}, MW ${b.mw}\n- ${b.saisons.map((x) => `S${x.saison}: Netto ${x.netto}, Gesamtwert ${x.ovr}, MW ${x.mw}`).join("\n- ")}\n`);
  fs.writeFileSync(path.join(AUSGABE, `neu6-k${K}.md`), md.join("\n"));
  console.log(md.join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
