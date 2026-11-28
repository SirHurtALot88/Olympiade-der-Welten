// ===================================================================================
// BATTLEFIELD-POD: C2-/E1-ANKER JE FORMAT AUS DEM MOTOR (28.11., docs/design/battlefield-bau-28-11.md Abschnitt 6).
//
// Muster `miss-basketball-anker-proxy.mjs` (Basketball-Puste 22.11.): die gebuchten Anker stammen aus drei frischen
// Battle-Saves (Stunden Rechenzeit); fuer ein neues Format zieht diese Sonde stattdessen am Motor, WIE STARK sich die
// Verteilungen zwischen zwei Formaten verschieben, und liefert die Verhaeltnisse, mit denen die gespeicherten Anker
// uebertragen werden:
//   - E1 (Pod): Spanne Platz 1 bis 4 in Kontrollpunkt-Punkten an den Lagen ERGEBNIS_LAGEN, je Feldgroesse.
//   - C2 (PP): rohe Spieler-PP (alte Kurve ohne Deckel, Referenz DES Formats) -> je "Spieltag" (8 Pods derselben
//     Feldgroesse = beide Ligen mit je 16 Teams) Tagesbester und Median aller Einsaetze, Median ueber die Spieltage.
// Kader: alle 210 Vierergruppen der Kader-Familie, zwei Saatstroeme, Formkarten je Pod (battlefieldPodSonde).
//
//   OLY_FORM_MODUS=echt npx tsx scripts/miss-battlefield-anker-proxy.ts [--von=domination5] [--nach=domination5frei]
//        [--n=2] [--json=<datei>]
// ===================================================================================
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ERGEBNIS_LAGEN } from "@/lib/resolve/ergebnis-skala";
import { ppAusKurveSkaliert } from "@/lib/resolve/pp-skala";
import { resolveBattlefieldPodSpielerPpReferenz, type BattlefieldPodRohFormat } from "@/lib/resolve/mini-dm-pod-resolve";

type NodeSeite = { evaluate: <T>(fn: unknown, arg: unknown) => Promise<T>; schliessen: () => void };

const args = process.argv.slice(2);
const wert = (n: string) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? null;
const VON = (wert("von") ?? "domination5") as BattlefieldPodRohFormat;
const NACH = (wert("nach") ?? "domination5frei") as BattlefieldPodRohFormat;
const N = Number(wert("n") ?? 2);
const JSON_AUS = wert("json");
const PODS_JE_TAG = 8;

type Sonde = { events: Array<{ teams: Array<{ punkte: number }>; teilnehmer: Array<{ roh?: number }> }> };

const familie = JSON.parse(readFileSync("data/generated/kaderfamilie-live-save.json", "utf8")) as {
  varianten: Array<{ heimName: string; gastName: string; heim: unknown; gast: unknown }>;
};
const teams = new Map<string, unknown>();
for (const v of familie.varianten) {
  if (!teams.has(v.heimName)) teams.set(v.heimName, v.heim);
  if (!teams.has(v.gastName)) teams.set(v.gastName, v.gast);
}
const KADER = [...teams.values()];
const GRUPPEN: number[][] = [];
for (let a = 0; a < KADER.length; a++) for (let b = a + 1; b < KADER.length; b++) for (let c = b + 1; c < KADER.length; c++) for (let d = c + 1; d < KADER.length; d++) GRUPPEN.push([a, b, c, d]);

const lage = (sortiert: number[], q: number) => sortiert[Math.min(sortiert.length - 1, Math.max(0, Math.ceil(q * sortiert.length) - 1))]!;
const median = (w: number[]) => lage([...w].sort((a, b) => a - b), 0.5);

async function miss(seite: NodeSeite, format: BattlefieldPodRohFormat, k: number) {
  await seite.evaluate((f: string) => (window as any).__arena.battlefieldFormat(f), format);
  const spannen: number[] = [], tage: Array<{ top: number; med: number }> = [];
  const referenz = resolveBattlefieldPodSpielerPpReferenz(k, format);
  for (const versatz of [0, 10000000]) {
    const r = await seite.evaluate<Sonde>(
      ([kader, gruppen, n, v, js]: [unknown, number[][], number, number, number]) => (window as any).__arena.battlefieldPodSonde(kader, { gruppen, n, versatz: v, jeSeite: js }),
      [KADER, GRUPPEN, N, versatz, k],
    );
    let tag: number[] = [], pods = 0;
    for (const ev of r.events) {
      const p = ev.teams.map((t) => t.punkte);
      spannen.push(Math.max(...p) - Math.min(...p));
      for (const t of ev.teilnehmer) tag.push(ppAusKurveSkaliert({ disciplineId: "battlefield", wert: t.roh ?? 0, referenz, modus: "roh", playerCount: k }));
      if (++pods % PODS_JE_TAG === 0) { tage.push({ top: Math.max(...tag), med: median(tag) }); tag = []; }
    }
  }
  const s = spannen.sort((a, b) => a - b);
  return { k, pods: s.length, knoten: ERGEBNIS_LAGEN.map((q) => lage(s, q)), rTop: median(tage.map((t) => t.top)), rMed: median(tage.map((t) => t.med)), tage: tage.length };
}

async function main() {
const { oeffneNodeSeite } = (await import(path.resolve("scripts/lib/node-arena-seite.mjs"))) as { oeffneNodeSeite: (dir: string) => Promise<NodeSeite> };
const seite = await oeffneNodeSeite(path.resolve("public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m: string) => (window as any).__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
const aus: Record<string, unknown> = { von: VON, nach: NACH, n: N, feldgroessen: {} };
const r2 = (x: number) => Math.round(x * 1000) / 1000;
console.log(`Anker-Proxy Battlefield-Pod ${VON} -> ${NACH}, ${GRUPPEN.length} Gruppen x ${N} x 2 Stroeme je Feldgroesse${process.env.OLY_FORM_MODUS ? ", Form " + process.env.OLY_FORM_MODUS : ""}`);
for (const k of [2, 3, 4, 5, 6]) {
  const a = await miss(seite, VON, k), b = await miss(seite, NACH, k);
  const knotenVerh = b.knoten.map((x, i) => r2(x / Math.max(1e-9, a.knoten[i]!)));
  const zeile = { von: a, nach: b, rTopVerh: r2(b.rTop / a.rTop), rMedVerh: r2(b.rMed / a.rMed), knotenVerh, spanneMedianVerh: r2(b.knoten[6]! / a.knoten[6]!) };
  (aus.feldgroessen as Record<string, unknown>)[String(k)] = zeile;
  console.log(`k=${k}: Spanne Median ${a.knoten[6]} -> ${b.knoten[6]} (x${zeile.spanneMedianVerh}), Knoten x[${knotenVerh.join(" ")}] | rTop ${a.rTop.toFixed(2)} -> ${b.rTop.toFixed(2)} (x${zeile.rTopVerh}), rMed ${a.rMed.toFixed(2)} -> ${b.rMed.toFixed(2)} (x${zeile.rMedVerh}), ${a.tage} Tage`);
}
seite.schliessen();
if (JSON_AUS) writeFileSync(JSON_AUS, JSON.stringify(aus, null, 2));
process.exit(0);
}
void main();
