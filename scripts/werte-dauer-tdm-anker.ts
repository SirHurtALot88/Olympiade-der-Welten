// ===================================================================================
// BEST OF 3 (01.12., docs/design/dauer-tdm-minidm-01-12.md): E1-ANKER UND PP-PRUEFUNG FUER TDM ALS SERIE.
//
// Voraussetzung: `scripts/miss-dauer-tdm-anker.mjs --schreibe` hat `faktoren.tdm` in data/generated/dauer-wert-faktor.json geschrieben (Quantil-Abbildung
// Serie -> Skala der Referenz). Dieses Skript misst auf einem ANDEREN Saatstrom (Versatz 4242424) je Kadergroesse k alle 45 Paare der Kader-Familie:
//   1. PP-PRUEFUNG: PP-Mittel und p90 der Spieler (C2, ungedeckelt) bei EINEM Gefecht gegen die Serie MIT Faktor -- muessen sich decken (die Anker stehen sonst falsch).
//   2. E1-ANKER `duellSerie`: der Seitenstand der Serie ist die Zahl gewonnener Gefechte (3:0 oder 2:1) und hat weniger als drei Stufen -- wie bei
//      Zeitfahren (1:0) nimmt E1 dann den Leistungsabstand der Seiten (mittlere C2-PP Sieger minus Verlierer, `margeQuelle: "leistung"`, Regel von
//      scripts/werte-ergebnisskala-aus.ts). Die Knoten sind die Lagen 0,025 .. 0,975 dieses Abstands, lP5/lP50/lP95 die Lagen der mittleren Seiten-PP.
//
//   env -u NODE_OPTIONS OLY_FORM_MODUS=echt npx tsx scripts/werte-dauer-tdm-anker.ts [Gefechte je Paar=6] [--schreibe]
// ===================================================================================
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { ppFuerArenaBoxscoreEintrag } from "../lib/resolve/arena-pp-referenz";
import { dauerWertFaktor } from "../lib/resolve/dauer-nach-kadergroesse";
import { ERGEBNIS_LAGEN } from "../lib/resolve/ergebnis-skala";

const WURZEL = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const N = Number(args.find((a) => !a.startsWith("--")) ?? 6);
const SCHREIBE = args.includes("--schreibe");
const KS = [2, 3, 4, 5, 6];
const VERSATZ = 4242424;

type Ev = { teams: Array<{ side: number; punkte: number; eventPlatz: number }>; teilnehmer: Array<{ side: number; wert: number }> };
type Arena = { tdmSerie: (v: unknown) => unknown; tdmGefechtSonde: (kader: unknown, o: unknown) => { events: Ev[] } };

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")) as { varianten: Array<{ heimName: string; gastName: string; heim: unknown; gast: unknown }> };
const teamsNachName = new Map<string, unknown>();
for (const v of familie.varianten) {
  if (!teamsNachName.has(v.heimName)) teamsNachName.set(v.heimName, v.heim);
  if (!teamsNachName.has(v.gastName)) teamsNachName.set(v.gastName, v.gast);
}
const KADER = [...teamsNachName.values()];
const PAARE: number[][] = [];
for (let a = 0; a < KADER.length; a++) for (let b = a + 1; b < KADER.length; b++) PAARE.push([a, b]);

const quantil = (arr: number[], p: number) => {
  const s = [...arr].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  return s[lo]! + (s[Math.min(lo + 1, s.length - 1)]! - s[lo]!) * (i - lo);
};
const mittel = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const runde = (x: number) => Math.round(x * 1000) / 1000;

async function main() {
  const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m: string) => (window as never as { __arena: { formModusMessung: (x: string) => void } }).__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  const messe = async (k: number, serie: boolean): Promise<Ev[]> =>
    (await seite.evaluate(
      ({ kader, paare, n, versatz, k, serie }: { kader: unknown; paare: number[][]; n: number; versatz: number; k: number; serie: boolean }) => {
        const A = (window as never as { __arena: Arena }).__arena;
        const st = window.setTimeout;
        (window as never as { setTimeout: unknown }).setTimeout = () => 0;
        const vorher = A.tdmSerie(serie);
        try { return A.tdmGefechtSonde(kader, { gruppen: paare, n, versatz, jeSeite: k }).events; }
        finally { A.tdmSerie(vorher); window.setTimeout = st; }
      },
      { kader: KADER, paare: PAARE, n: N, versatz: VERSATZ, k, serie },
    )) as Ev[];

  const knotenJeK: Record<string, { knoten: number[]; lP5: number; lP50: number; lP95: number; n: number }> = {};
  const alleAbstaende: number[] = [];
  const alleSeitenPp: number[] = [];
  let schlecht = 0;
  for (const k of KS) {
    const f = dauerWertFaktor("tdm", k);
    if (!f) throw new Error("faktoren.tdm fehlt: erst scripts/miss-dauer-tdm-anker.mjs --schreibe");
    const pp = (events: Ev[], faktor: boolean) =>
      events.map((ev) => ev.teilnehmer.map((t) => ppFuerArenaBoxscoreEintrag({ disciplineId: "tdm", wert: t.wert, playerCount: k, ppSkala: "an", regel: "neu", deckel: false, ...(faktor ? { dauerFaktor: f } : {}) })));
    const alt = await messe(k, false);
    const neu = await messe(k, true);
    const ppAlt = pp(alt, false), ppNeu = pp(neu, true);
    const dm = mittel(ppNeu.flat()) - mittel(ppAlt.flat());
    const d90 = quantil(ppNeu.flat(), 0.9) - quantil(ppAlt.flat(), 0.9);
    const ok = Math.abs(dm) <= 0.3 && Math.abs(d90) <= 0.5;
    if (!ok) schlecht += 1;
    // Abstand der Seiten-PP aus Sicht des Siegers (Serien-Sieger = eventPlatz 1), Seiten-PP je Serie.
    const abstaende: number[] = [];
    const seitenPp: number[] = [];
    neu.forEach((ev, i) => {
      const jeSeite = [0, 1].map((s) => mittel(ev.teilnehmer.map((t, j) => (t.side === s ? ppNeu[i]![j]! : null)).filter((x): x is number => x != null)));
      seitenPp.push(...jeSeite);
      const sieger = ev.teams[0]!.eventPlatz === 1 && ev.teams[1]!.eventPlatz !== 1 ? 0 : ev.teams[1]!.eventPlatz === 1 && ev.teams[0]!.eventPlatz !== 1 ? 1 : null;
      if (sieger == null) return;
      abstaende.push(jeSeite[sieger]! - jeSeite[1 - sieger]!);
    });
    const gesamt3 = neu.filter((ev) => Math.abs(ev.teams[0]!.punkte - ev.teams[1]!.punkte) === 3).length;
    knotenJeK[String(k)] = {
      knoten: ERGEBNIS_LAGEN.map((u) => runde(quantil(abstaende, u))),
      lP5: runde(quantil(seitenPp, 0.05)), lP50: runde(quantil(seitenPp, 0.5)), lP95: runde(quantil(seitenPp, 0.95)), n: abstaende.length,
    };
    alleAbstaende.push(...abstaende);
    alleSeitenPp.push(...seitenPp);
    console.log(`k=${k}  PP-Mittel 1 Gefecht ${mittel(ppAlt.flat()).toFixed(2)} / Serie ${mittel(ppNeu.flat()).toFixed(2)}  p90 ${quantil(ppAlt.flat(), 0.9).toFixed(2)} / ${quantil(ppNeu.flat(), 0.9).toFixed(2)}  ${ok ? "ok" : "ABWEICHUNG"}  |  3:0 in ${((100 * gesamt3) / neu.length).toFixed(0)} % der Serien, Abstand p50 ${knotenJeK[String(k)]!.knoten[6]}`);
  }
  seite.schliessen();
  console.log(schlecht === 0 ? "ANKER STIMMEN" : `${schlecht} Zeilen ausserhalb der Toleranz`);

  if (SCHREIBE) {
    const pe = path.join(WURZEL, "data/generated/ergebnis-skala-kalibrierung.json");
    const e = JSON.parse(readFileSync(pe, "utf8"));
    e.disziplinen.tdm.duellSerie = {
      margeQuelle: "leistung",
      knoten: ERGEBNIS_LAGEN.map((u) => runde(quantil(alleAbstaende, u))),
      lP5: runde(quantil(alleSeitenPp, 0.05)), lP50: runde(quantil(alleSeitenPp, 0.5)), lP95: runde(quantil(alleSeitenPp, 0.95)), n: alleAbstaende.length,
      feldgroessen: knotenJeK,
    };
    e.serieQuellen =
      "BEST OF 3 (01.12., docs/design/dauer-tdm-minidm-01-12.md): `duellSerie` (TDM) = Leistungsabstand der Seiten (mittlere C2-PP Sieger minus Verlierer) der Serie aus drei Gefechten (der Seitenstand 3:0 / 2:1 hat weniger als drei Stufen), gemessen mit scripts/werte-dauer-tdm-anker.ts (Kader-Familie, 45 Paare, Saatstrom 4242424).";
    writeFileSync(pe, JSON.stringify(e, null, 2) + "\n");
    console.log("geschrieben: data/generated/ergebnis-skala-kalibrierung.json (tdm.duellSerie)");
  }
  process.exit(schlecht === 0 ? 0 : 1);
}
void main();
