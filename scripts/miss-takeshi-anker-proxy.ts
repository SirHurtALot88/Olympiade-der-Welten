// ===================================================================================
// TAKESHI-KURS: POD-REFERENZ, C2- UND E1-ANKER JE REGEL AUS DEM MOTOR (29.11., docs/design/spieldauer-runde2-29-11.md Abschnitt 4).
//
// Muster `miss-battlefield-anker-proxy.ts` (28.11.): die gebuchten Takeshi-Anker stammen aus der Kader-Familie bzw. frischen Saves.
// Fuer den langen Kurs zieht diese Sonde am Motor, WIE STARK sich die Verteilungen zwischen den beiden Regeln verschieben, und liefert
// die Verhaeltnisse, mit denen die gespeicherten Werte uebertragen werden (alter Kurs = unveraenderte Kopie, gezeigt = gebucht):
//   - Pod-Referenz (`bahn-pod-referenz.json`): m90/Median/p95 der Teamwert-Luecken zwischen Nachbarplaetzen und p50/p99,5 des
//     Laeuferwerts, je Kadergroesse k -- genau die Groessen von scripts/ziehe-bahn-pod-referenz.mjs.
//   - E1 (`ergebnis-skala-kalibrierung.json`, Pod): Spanne Platz 1 bis 4 an den Lagen ERGEBNIS_LAGEN.
//   - C2 (`pp-skala-kalibrierung.json`): rohe Spieler-PP (Kurve ohne Deckel, Pod-Referenz DER Regel) -> je "Spieltag" (8 Pods derselben
//     Kadergroesse = beide Ligen) Tagesbester und Median aller Einsaetze, Median ueber die Spieltage.
// Kader: alle 210 Vierergruppen der Kader-Familie, zwei Saatstroeme, spieleBahnPod mit formSaat und k wie im Liga-Vorlauf.
//
//   OLY_FORM_MODUS=echt npx tsx scripts/miss-takeshi-anker-proxy.ts [--n=1] [--json=<datei>] [--von=alt|lang] [--nach=lang|weit]
// 30.11. (docs/design/takeshi-langer-kurs-30-11.md): `--von=lang --nach=weit` -- die Werte des Kurses weit = die Werte des Kurses lang
// (`takeshis-castleKursLang`) x Verhaeltnis weit/lang. Ohne die Schalter wie am 29.11. (alt -> lang).
// ===================================================================================
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ERGEBNIS_LAGEN } from "@/lib/resolve/ergebnis-skala";
import { ppAusKurveSkaliert } from "@/lib/resolve/pp-skala";

type NodeSeite = { evaluate: <T>(fn: unknown, arg: unknown) => Promise<T>; schliessen: () => void };

const args = process.argv.slice(2);
const wert = (n: string) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? null;
const N = Number(wert("n") ?? 1);
const JSON_AUS = wert("json");
const VON = wert("von") ?? "alt";
const NACH = wert("nach") ?? "lang";
// 06.12. (docs/design/takeshi-pp-06-12.md): `--von`/`--nach` duerfen auch ein JSON-Objekt fuer den Messhebel `takeshiKurs` sein, z. B.
// `--von='{"weltF":2.2,"rezept":{...}}'` (Kurs weit mit dem Grundrezept) gegen `--nach=weit` (Kurs weit mit dem Rezept vom 06.12.). Ein
// JSON-`--von` liest die gespeicherten Werte ohne Suffix (`takeshis-castle`).
const VON_SCHLUESSEL = VON === "alt" ? "takeshis-castleKursAlt" : VON === "lang" ? "takeshis-castleKursLang" : "takeshis-castle";
const regelArg = (r: string): unknown => (r.startsWith("{") ? JSON.parse(r) : r);
const PODS_JE_TAG = 8;
const D = "takeshis-castle";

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

const referenzDatei = JSON.parse(readFileSync("data/generated/bahn-pod-referenz.json", "utf8")) as {
  disziplinen: Record<string, { feldgroessen: Record<string, { spieler: { p50: number; p995: number } }> }>;
};

const perzentil = (werte: number[], q: number) => {
  const s = [...werte].sort((x, y) => x - y);
  const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
};
const lage = (sortiert: number[], q: number) => sortiert[Math.min(sortiert.length - 1, Math.max(0, Math.ceil(q * sortiert.length) - 1))]!;
const median = (w: number[]) => lage([...w].sort((a, b) => a - b), 0.5);
const r3 = (x: number) => Math.round(x * 1000) / 1000;

type Pod = { teams: Array<[number, number]>; werte: number[] };

async function laeufe(seite: NodeSeite, regel: string, k: number): Promise<Pod[]> {
  await seite.evaluate((r: unknown) => (window as any).__arena.takeshiKurs(r), regelArg(regel));
  const aus: Pod[] = [];
  for (const versatz of [0, 10_000_000]) {
    const roh = await seite.evaluate<Pod[]>(
      ([kader, gruppen, n, v, kk]: [unknown[], number[][], number, number, number]) => {
        const out: Array<{ teams: Array<[number, number]>; werte: number[] }> = [];
        gruppen.forEach((gr, g) => {
          const tm = gr.map((i) => kader[i]);
          for (let i = 0; i < n; i++) {
            const saat = (424242 + v + g * 104729 + i * 7919) >>> 0;
            const r = (window as any).__arena.spieleBahnPod("takeshis-castle", tm, saat, null, { formSaat: saat, k: kk });
            out.push({ teams: r.teams.map((t: { eventPlatz: number; wert: number }) => [t.eventPlatz, t.wert]), werte: r.boxscore.map((b: { wert: number }) => b.wert) });
          }
        });
        return out;
      },
      [KADER, GRUPPEN, N, versatz, k],
    );
    aus.push(...roh);
  }
  await seite.evaluate(() => (window as any).__arena.takeshiKurs(null), null);
  return aus;
}

function kennzahlen(pods: Pod[], k: number, referenz: { p50: number; p995: number }) {
  const luecken: number[] = [], spieler: number[] = [], spannen: number[] = [], tage: Array<{ top: number; med: number }> = [];
  let tag: number[] = [];
  pods.forEach((p, i) => {
    spieler.push(...p.werte);
    const s = [...p.teams].sort((a, b) => a[0] - b[0]);
    for (let j = 0; j + 1 < s.length; j++) { const l = s[j]![1] - s[j + 1]![1]; if (l > 0) luecken.push(l); }
    spannen.push(s[0]![1] - s[s.length - 1]![1]);
    for (const w of p.werte) tag.push(ppAusKurveSkaliert({ disciplineId: D, wert: w, referenz, modus: "roh", playerCount: k }));
    if ((i + 1) % PODS_JE_TAG === 0) { tage.push({ top: Math.max(...tag), med: median(tag) }); tag = []; }
  });
  const sp = [...spannen].sort((a, b) => a - b);
  return {
    pods: pods.length, m90: perzentil(luecken, 0.9), lMedian: perzentil(luecken, 0.5), lP95: perzentil(luecken, 0.95),
    p50: perzentil(spieler, 0.5), p995: perzentil(spieler, 0.995),
    knoten: ERGEBNIS_LAGEN.map((q) => lage(sp, q)), rTop: median(tage.map((t) => t.top)), rMed: median(tage.map((t) => t.med)), tage: tage.length,
  };
}

async function main() {
  const { oeffneNodeSeite } = (await import(path.resolve("scripts/lib/node-arena-seite.mjs"))) as { oeffneNodeSeite: (dir: string) => Promise<NodeSeite> };
  const seite = await oeffneNodeSeite(path.resolve("public/mockups"));
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m: string) => (window as any).__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  const aus: Record<string, unknown> = { n: N, gruppen: GRUPPEN.length, feldgroessen: {} };
  console.log(`Anker-Proxy Takeshi ${VON} -> ${NACH}, ${GRUPPEN.length} Gruppen x ${N} x 2 Stroeme je Kadergroesse${process.env.OLY_FORM_MODUS ? ", Form " + process.env.OLY_FORM_MODUS : ""}`);
  for (const k of [2, 3, 4, 5, 6]) {
    const refAlt = referenzDatei.disziplinen[VON_SCHLUESSEL]!.feldgroessen[String(k)]!.spieler;
    const podsAlt = await laeufe(seite, VON, k);
    const podsLang = await laeufe(seite, NACH, k);
    // Pod-Referenz des langen Kurses = gespeicherte Referenz x Verhaeltnis der frisch gemessenen p50/p99,5; damit rechnet C2 "lang".
    const a0 = kennzahlen(podsAlt, k, refAlt);
    const b0 = kennzahlen(podsLang, k, refAlt);
    const refLang = { p50: refAlt.p50 * (b0.p50 / a0.p50), p995: refAlt.p995 * (b0.p995 / a0.p995) };
    const b = kennzahlen(podsLang, k, refLang);
    const zeile = {
      alt: a0, lang: b,
      verh: {
        m90: r3(b.m90 / a0.m90), lMedian: r3(b.lMedian / a0.lMedian), lP95: r3(b.lP95 / a0.lP95), p50: r3(b.p50 / a0.p50), p995: r3(b.p995 / a0.p995),
        knoten: b.knoten.map((x, i) => r3(x / Math.max(1e-9, a0.knoten[i]!))), rTop: r3(b.rTop / a0.rTop), rMed: r3(b.rMed / a0.rMed),
      },
    };
    (aus.feldgroessen as Record<string, unknown>)[String(k)] = zeile;
    console.log(`k=${k}: m90 ${a0.m90.toFixed(2)} -> ${b.m90.toFixed(2)} (x${zeile.verh.m90}), Spieler p50 ${a0.p50.toFixed(2)} -> ${b.p50.toFixed(2)} (x${zeile.verh.p50}), p99,5 x${zeile.verh.p995}, ` +
      `Spanne Median x${zeile.verh.knoten[6]}, Knoten x[${zeile.verh.knoten.join(" ")}] | rTop x${zeile.verh.rTop}, rMed x${zeile.verh.rMed}, ${a0.tage} Tage`);
  }
  seite.schliessen();
  if (JSON_AUS) writeFileSync(JSON_AUS, JSON.stringify(aus, null, 2));
  process.exit(0);
}
void main();
