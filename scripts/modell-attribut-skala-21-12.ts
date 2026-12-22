/**
 * PROBE DER ATTRIBUT-STRECKUNG AM ABBILD (21.12., Stempel `attributSkala`, Doku `docs/regeln/attribut-skala.md`). Nur Lesen und Rechnen, kein Messlauf, nichts wird geschrieben.
 * Streckt die Spieler einer Spielstand-Kopie wie ein neues Spiel (`streckeNeuesSpiel`) und meldet Schnitt-Verteilung, Randwerte, Rangtreue und Eignung.
 *
 * Aufruf: npx tsx scripts/modell-attribut-skala-21-12.ts --abbild /tmp/abbild.sqlite [--save <id>]
 */
import { createRequire } from "node:module";
import { zlibGunzip } from "./marktwert-abbild-hilfe";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { foundationSeedDisciplines } from "@/lib/data/foundationSeedDisciplines";
import { mittelAttribute, type Attribute } from "@/lib/alter/attribut-streckung";
import { streckeNeuesSpiel } from "@/lib/alter/attribut-skala-neues-spiel";
import { attributSkalaFuer, stempleAttributSkalaNeuesSpiel } from "@/lib/resolve/attribut-skala";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { alterSaisonFuer } from "@/lib/training/entwicklung-alter-tag";
import { entwicklungsParameterFuer } from "@/lib/training/entwicklung-neu";

const args = process.argv.slice(2);
const wertNach = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const abbild = wertNach("--abbild");
if (!abbild) {
  console.error("Aufruf: npx tsx scripts/modell-attribut-skala-21-12.ts --abbild /tmp/abbild.sqlite [--save <id>]");
  process.exit(1);
}
const require = createRequire(import.meta.url);
type Db = { prepare: (sql: string) => { all: (...p: unknown[]) => unknown[]; get: (...p: unknown[]) => unknown } };
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (pfad: string, optionen: { readOnly: boolean }) => Db };
const db = new DatabaseSync(abbild, { readOnly: true });
const aktiv = (db.prepare("select save_id from active_saves limit 1").get() as { save_id?: string } | undefined)?.save_id;
const saveId = wertNach("--save") ?? aktiv ?? (db.prepare("select save_id from saves limit 1").get() as { save_id: string }).save_id;
const zeilen = <T>(tabelle: string): T[] => (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId) as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as T);
const einzel = <T>(tabelle: string): T | null => {
  const roh = (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId) as Array<{ payload_json: unknown }>)[0]?.payload_json;
  if (roh == null) return null;
  const obj = typeof roh === "string" ? (JSON.parse(roh) as unknown) : roh;
  if (obj && typeof obj === "object" && !Array.isArray(obj) && "0" in (obj as object)) return JSON.parse(zlibGunzip(Buffer.from(Object.values(obj as Record<string, number>)))) as T;
  return obj as T;
};

const players = zeilen<{ player?: Player }>("players").map((h) => h.player as Player).filter(Boolean);
const season = zeilen<{ id: string; name: string; matchdayIds: string[] }>("seasons")[0]!;
const meta = einzel<{ playerPotential?: GameState["playerPotential"]; playerLifecycle?: GameState["playerLifecycle"] }>("game_metadata") ?? {};
const roh = { scenarioMeta: { gameMode: "battle" }, season, seasonState: { seasonId: season.id, entwicklungsRegel: { seasonId: season.id, regel: "neu8" }, alterRegel: { seasonId: season.id, wechsel: [{ ab: null, format: "neu" }] } }, disciplines: foundationSeedDisciplines, players, rosters: [], playerPotential: meta.playerPotential, playerLifecycle: meta.playerLifecycle } as unknown as GameState;
// Seit 22.12. ist der Standard `alt`; die Probe prueft die Streckung und setzt den Schalter deshalb selbst.
process.env.OLY_ATTRIBUT_SKALA = "gestreckt";
const gestempelt = stempleAttributSkalaNeuesSpiel(roh);
console.log(`Stempel: ${attributSkalaFuer(gestempelt)} | Spieler ${players.length} | Potenzial-Records ${meta.playerPotential?.length ?? 0}`);
const t0 = Date.now();
const neu = streckeNeuesSpiel(gestempelt);
console.log(`Streckung ${Date.now() - t0} ms | Anker: ${neu.seasonState?.attributSkalaAnker ? "ja" : "NEIN"}`);
const anker = neu.seasonState?.attributSkalaAnker;
if (!anker) process.exit(1);
console.log("Faktor", anker.faktor, "| Knoten Schnitt alt", anker.mittelAlt.map((x) => x.toFixed(1)).join(" "), "| neu", anker.mittelNeu.join(" "));
console.log("Knoten Gesamtwert alt", anker.gesamtAlt.map((x) => x.toFixed(1)).join(" "), "| neu", anker.gesamtNeu.map((x) => x.toFixed(1)).join(" "));

const verteilung = (name: string, werte: number[]) => {
  const s = [...werte].sort((a, b) => a - b);
  const q = (a: number) => s[Math.min(s.length - 1, Math.floor(a * (s.length - 1)))]!;
  const mw = werte.reduce((a, b) => a + b, 0) / werte.length;
  const sd = Math.sqrt(werte.reduce((a, b) => a + (b - mw) ** 2, 0) / werte.length);
  console.log(`${name.padEnd(22)} min ${q(0).toFixed(1)} p1 ${q(0.01).toFixed(1)} p10 ${q(0.1).toFixed(1)} p25 ${q(0.25).toFixed(1)} p50 ${q(0.5).toFixed(1)} p75 ${q(0.75).toFixed(1)} p90 ${q(0.9).toFixed(1)} p99 ${q(0.99).toFixed(1)} max ${q(1).toFixed(1)} sd ${sd.toFixed(1)}`);
};
const ids = players.map((p) => p.id);
const neuVon = new Map(neu.players.map((p) => [p.id, p] as const));
const mAlt: number[] = [];
const mNeu: number[] = [];
const gAlt: number[] = [];
const gNeu: number[] = [];
let abweichung = 0;
let randWerte = 0;
let werteGesamt = 0;
for (const id of ids) {
  const a = players.find((p) => p.id === id)!.attributeSheetStats as unknown as Attribute;
  const b = neuVon.get(id)!.attributeSheetStats as unknown as Attribute;
  const ma = mittelAttribute(a);
  const mb = mittelAttribute(b);
  if (ma == null || mb == null) continue;
  mAlt.push(ma);
  mNeu.push(mb);
  gAlt.push(gesamtwertAusAttributen(a));
  gNeu.push(gesamtwertAusAttributen(b));
  for (const v of Object.values(b)) {
    if (typeof v !== "number") continue;
    werteGesamt += 1;
    if (v <= 1.01 || v >= 98.99) randWerte += 1;
  }
}
verteilung("Schnitt alt", mAlt);
verteilung("Schnitt neu", mNeu);
verteilung("Gesamtwert alt", gAlt);
verteilung("Gesamtwert neu", gNeu);
console.log(`Werte bei 1 oder 99: ${((100 * randWerte) / werteGesamt).toFixed(2)} %`);
const rang = (xs: number[]) => {
  const idx = xs.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0]);
  const r = new Array<number>(xs.length);
  idx.forEach(([, i], k) => (r[i] = k));
  return r;
};
const korr = (xs: number[], ys: number[]) => {
  const rx = rang(xs);
  const ry = rang(ys);
  const n = xs.length;
  const mx = rx.reduce((a, b) => a + b, 0) / n;
  const my = ry.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (rx[i]! - mx) * (ry[i]! - my);
    sxx += (rx[i]! - mx) ** 2;
    syy += (ry[i]! - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
};
console.log(`Rangkorrelation Schnitt alt/neu ${korr(mAlt, mNeu).toFixed(4)} | Gesamtwert alt/neu ${korr(gAlt, gNeu).toFixed(4)}`);
const ziel = mAlt.map((m) => {
  const k = anker.mittelAlt;
  const z = anker.mittelNeu;
  let i = 1;
  if (m >= k[k.length - 1]!) i = k.length - 1;
  else if (m > k[0]!) while (i < k.length - 1 && m > k[i]!) i += 1;
  return z[i - 1]! + ((m - k[i - 1]!) / (k[i]! - k[i - 1]!)) * (z[i]! - z[i - 1]!);
});
console.log(`Groesste Abweichung vom Ziel-Schnitt: ${Math.max(...mNeu.map((m, i) => Math.abs(m - ziel[i]!))).toFixed(2)}`);

// Eignung je Disziplin: Rang-Korrelation und Ueberlappung der besten 100.
const disz = Object.keys(players.find((p) => p.disciplineRatings)?.disciplineRatings ?? {});
const kor: number[] = [];
const top: number[] = [];
for (const d of disz) {
  const xs = players.map((p) => p.disciplineRatings?.[d] ?? 0);
  const ys = ids.map((id) => neuVon.get(id)!.disciplineRatings?.[d] ?? 0);
  kor.push(korr(xs, ys));
  const t = (v: number[]) => new Set(v.map((x, i) => [x, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 100).map(([, i]) => i));
  const ta = t(xs);
  const tb = t(ys);
  top.push([...ta].filter((i) => tb.has(i)).length);
}
console.log(`Eignung je Disziplin: Rangkorrelation Ø ${(kor.reduce((a, b) => a + b, 0) / kor.length).toFixed(3)} (min ${Math.min(...kor).toFixed(3)}), beste 100 gleich Ø ${(top.reduce((a, b) => a + b, 0) / top.length).toFixed(1)} (min ${Math.min(...top)})`);
// Obergrenzen
const decken = (neu.playerPotential ?? []).filter((r) => r.hiddenAttributeCeiling);
let unter = 0;
let hoch = 0;
for (const r of decken) {
  const s = neuVon.get(r.playerId)?.attributeSheetStats as unknown as Attribute | undefined;
  if (!s) continue;
  for (const [k, v] of Object.entries(r.hiddenAttributeCeiling ?? {})) {
    if (typeof v === "number" && typeof s[k as keyof Attribute] === "number") {
      if (v < (s[k as keyof Attribute] as number) - 0.001) unter += 1;
      if (v >= 98.99) hoch += 1;
    }
  }
}
console.log(`Obergrenzen: ${decken.length} Spieler, Verstoesse (Decke unter Wert) ${unter}, Decken bei 99: ${hoch}`);
const dm = decken.map((r) => mittelAttribute(r.hiddenAttributeCeiling as Attribute)).filter((x): x is number => x != null);
verteilung("Schnitt der Decken neu", dm);
const dmAlt = (meta.playerPotential ?? []).filter((r) => r.hiddenAttributeCeiling).map((r) => mittelAttribute(r.hiddenAttributeCeiling as Attribute)).filter((x): x is number => x != null);
verteilung("Schnitt der Decken alt", dmAlt);
const hp = (meta.playerPotential ?? []).map((r) => r.hiddenPotentialScore).filter((x): x is number => typeof x === "number");
verteilung("Potenzial (alte Skala)", hp);

// Entwicklung: dieselbe Saison-Rechnung vor und nach der Streckung (Netto der zwoelf Attribute). Soll etwa um den Faktor wachsen, bei gleicher Reihenfolge der Spieler.
const altGs = roh;
const neuGs = neu;
const paare: Array<{ id: string; ea: number; eb: number; aa: number; ab: number; alter: number }> = [];
for (const p of players) {
  const a = alterSaisonFuer(altGs, p);
  const b = alterSaisonFuer(neuGs, neuVon.get(p.id)!);
  if (!a || !b) continue;
  paare.push({ id: p.id, ea: a.entfaltung, eb: b.entfaltung, aa: a.abbau, ab: b.abbau, alter: a.alter });
}
const mittel = (xs: number[]) => (xs.length ? xs.reduce((q, w) => q + w, 0) / xs.length : 0);
const jung = paare.filter((x) => x.alter <= 23);
const alt = paare.filter((x) => x.alter >= 33);
console.log(`\nEntwicklung (alterSaisonFuer, ${paare.length} Spieler mit Lebenslauf): Entfaltung jung Ø ${mittel(jung.map((x) => x.ea)).toFixed(2)} -> ${mittel(jung.map((x) => x.eb)).toFixed(2)} | Abbau ab 33 Ø ${mittel(alt.map((x) => x.aa)).toFixed(2)} -> ${mittel(alt.map((x) => x.ab)).toFixed(2)}`);
console.log(`Parameter: trainingsSkala ${entwicklungsParameterFuer(altGs).trainingsSkala.toFixed(3)} -> ${entwicklungsParameterFuer(neuGs).trainingsSkala.toFixed(3)}`);
