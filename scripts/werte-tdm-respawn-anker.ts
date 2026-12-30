// ===================================================================================
// TDM-FORMAT RESPAWN (P7, 13.12., docs/design/tdm-benchmark-bau-13-12.md Abschnitt P7): PP-QUANTIL-ABBILDUNG UND E1-ANKER FUER DAS RESPAWN-GEFECHT.
//
// Die PP-Referenz (`tdm-pps-referenz.json`), die C2-Anker und die E1-Anker sind auf EIN Gefecht bis zur Ausschaltung gezogen. Das Respawn-Gefecht hat eine andere Verteilung
// des Anteils (`wert`) und als Seitenstand die Ausschaltungen (Marge = Unterschied der Ausschaltungen, bei Entscheidung nach Team-Impact 1). Dieses Skript misst auf derselben
// Kader-Familie (alle 45 Paare der zehn Teams, jeder Kader auf die besten k gekuerzt wie die echte Aufstellung) je Kadergroesse k:
//   1. `faktoren["tdm-respawn"][k]` in data/generated/dauer-wert-faktor.json: Quantile p1..p99,5 des Anteils beim Einzelgefecht (`qAlt`, aus `faktoren.tdm`, Skala der Referenz)
//      und beim Respawn-Gefecht (`qNeu`, zwei Saatstroeme 0 und 10000000): die Quantil-Abbildung fuehrt den Respawn-Wert auf die Skala der Referenz zurueck (wie bei der Serie).
//   2. PP-PRUEFUNG auf einem ANDEREN Saatstrom (Versatz 4242424): PP-Mittel und p90 der Spieler (C2, ungedeckelt) beim Einzelgefecht gegen das Respawn-Gefecht MIT Faktor muessen
//      sich decken (die Anker stehen sonst falsch).
//   3. E1-ANKER `duellRespawn` in data/generated/ergebnis-skala-kalibrierung.json: Marge = Unterschied der Ausschaltungen (`margeQuelle: "marge"`), Knoten an den Lagen
//      `ERGEBNIS_LAGEN`, dazu lP5/lP50/lP95 der mittleren Seiten-PP; je Kadergroesse und gesamt.
//
//   env -u NODE_OPTIONS OLY_FORM_MODUS=echt npx tsx scripts/werte-tdm-respawn-anker.ts [Gefechte je Paar=6] [--schreibe]
// ===================================================================================
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { ppFuerArenaBoxscoreEintrag } from "../lib/resolve/arena-pp-referenz";
import type { DauerWertFaktor } from "../lib/resolve/dauer-nach-kadergroesse";
import { ERGEBNIS_LAGEN } from "../lib/resolve/ergebnis-skala";

const WURZEL = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const N = Number(args.find((a) => !a.startsWith("--")) ?? 6);
const SCHREIBE = args.includes("--schreibe");
// --faellt (30.12.): Anker der neuen Regeln tdmFaellt/tdmSammeln (mit Matrix-Stand speed-tdm) in eigenen Schluesseln; die alten bleiben unberuehrt.
const FAELLT = args.includes("--faellt");
const FAKTOR = FAELLT ? "tdm-respawn-faellt" : "tdm-respawn";
const ANKER = FAELLT ? "duellRespawnFaellt" : "duellRespawn";
const KS = [2, 3, 4, 5, 6];
const STROEME = [0, 10000000];
const VERSATZ = 4242424;
const QP = [0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 0.995];

type Ev = { teams: Array<{ side: number; punkte: number; seite: number; eventPlatz: number }>; teilnehmer: Array<{ side: number; wert: number }> };
type Arena = { tdmSerie: (v: unknown) => unknown; tdmFormat: (v: unknown) => unknown; tdmGefechtSonde: (kader: unknown, o: unknown) => { events: Ev[] } };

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
const runde = (x: number, n = 3) => Math.round(x * 10 ** n) / 10 ** n;

async function main() {
  const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m: string) => (window as never as { __arena: { formModusMessung: (x: string) => void } }).__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  if (FAELLT) await seite.evaluate(() => {
    const A = (window as never as { __arena: Record<string, (v: string) => unknown> }).__arena;
    A.matrixStand!("speed-tdm"); A.kampfLeicht!("an"); A.tdmRollen!("an"); A.tdmFaellt!("an"); A.tdmSammeln!("an");
  });
  // einzel = das Einzelgefecht von vor dem Best of 3 (Referenz-Skala), respawn = das neue Format
  const messe = async (k: number, einzel: boolean, versatz: number): Promise<Ev[]> =>
    (await seite.evaluate(
      ({ kader, paare, n, versatz, k, einzel }: { kader: unknown; paare: number[][]; n: number; versatz: number; k: number; einzel: boolean }) => {
        const A = (window as never as { __arena: Arena }).__arena;
        const st = window.setTimeout;
        (window as never as { setTimeout: unknown }).setTimeout = () => 0;
        const vorS = einzel ? A.tdmSerie(false) : null;
        const vorF = einzel ? A.tdmFormat("serie") : null;
        try { return A.tdmGefechtSonde(kader, { gruppen: paare, n, versatz, jeSeite: k }).events; }
        finally { if (einzel) { A.tdmSerie(vorS); A.tdmFormat(vorF); } window.setTimeout = st; }
      },
      { kader: KADER.map((t) => (t as unknown[]).slice(0, k)), paare: PAARE, n: N, versatz, k, einzel },
    )) as Ev[];

  const dwf = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/dauer-wert-faktor.json"), "utf8"));
  const faktorenNeu: Record<string, DauerWertFaktor> = {};
  const knotenJeK: Record<string, { knoten: number[]; lP5: number; lP50: number; lP95: number; n: number }> = {};
  const alleMargen: number[] = [];
  const alleSeitenPp: number[] = [];
  let schlecht = 0;
  for (const k of KS) {
    // 1. Quantil-Abbildung
    // qAlt = das Einzelgefecht (Skala der Referenz) auf DERSELBEN gekuerzten Kader-Familie und denselben Saatstroemen: nur so sind beide Verteilungen vergleichbar
    // (die alten qAlt aus faktoren.tdm stammen vom Messwerkzeug mit vollen Familien-Kadern, nicht von der echten Aufstellung auf k).
    const wAlt: number[] = [];
    for (const v of STROEME) for (const ev of await messe(k, true, v)) for (const t of ev.teilnehmer) wAlt.push(t.wert);
    const qAlt = QP.map((p) => runde(quantil(wAlt, p)));
    const werte: number[] = [];
    for (const v of STROEME) for (const ev of await messe(k, false, v)) for (const t of ev.teilnehmer) werte.push(t.wert);
    const qNeu = QP.map((p) => runde(quantil(werte, p)));
    const f: DauerWertFaktor = { p50: runde(qNeu[4]! / Math.max(1e-9, qAlt[4]!), 2), p995: runde(qNeu[9]! / Math.max(1e-9, qAlt[9]!), 3), marge: 1, qAlt, qNeu };
    faktorenNeu[String(k)] = f;
    // 2. PP-Pruefung und E1 auf dem anderen Saatstrom
    const pp = (events: Ev[], faktor: boolean) =>
      events.map((ev) => ev.teilnehmer.map((t) => ppFuerArenaBoxscoreEintrag({ disciplineId: "tdm", wert: t.wert, playerCount: k, ppSkala: "an", regel: "neu", deckel: false, ...(faktor ? { dauerFaktor: f } : {}) })));
    const alt = await messe(k, true, VERSATZ);
    const neu = await messe(k, false, VERSATZ);
    const ppAlt = pp(alt, false), ppNeu = pp(neu, true);
    const dm = mittel(ppNeu.flat()) - mittel(ppAlt.flat());
    const d90 = quantil(ppNeu.flat(), 0.9) - quantil(ppAlt.flat(), 0.9);
    const ok = Math.abs(dm) <= 0.3 && Math.abs(d90) <= 0.5;
    if (!ok) schlecht += 1;
    const margen: number[] = [];
    const seitenPp: number[] = [];
    neu.forEach((ev, i) => {
      const jeSeite = [0, 1].map((s) => mittel(ev.teilnehmer.map((t, j) => (t.side === s ? ppNeu[i]![j]! : null)).filter((x): x is number => x != null)));
      seitenPp.push(...jeSeite);
      // der Seitenstand der Buchung (`seite`: Ausschaltungen, bei Entscheidung nach Team-Impact plus ein Punkt)
      margen.push(Math.abs(ev.teams[0]!.seite - ev.teams[1]!.seite));
    });
    knotenJeK[String(k)] = {
      knoten: ERGEBNIS_LAGEN.map((u) => runde(quantil(margen, u))),
      lP5: runde(quantil(seitenPp, 0.05)), lP50: runde(quantil(seitenPp, 0.5)), lP95: runde(quantil(seitenPp, 0.95)), n: margen.length,
    };
    alleMargen.push(...margen);
    alleSeitenPp.push(...seitenPp);
    console.log(`k=${k}  PP-Mittel Einzel ${mittel(ppAlt.flat()).toFixed(2)} / Respawn ${mittel(ppNeu.flat()).toFixed(2)}  p90 ${quantil(ppAlt.flat(), 0.9).toFixed(2)} / ${quantil(ppNeu.flat(), 0.9).toFixed(2)}  ${ok ? "ok" : "ABWEICHUNG"}  Marge p50 ${quantil(margen, 0.5).toFixed(1)} p95 ${quantil(margen, 0.95).toFixed(1)}  qNeu ${JSON.stringify(qNeu)}`);
  }
  seite.schliessen();
  console.log(schlecht === 0 ? "ANKER STIMMEN" : `${schlecht} Zeilen ausserhalb der Toleranz`);

  if (SCHREIBE) {
    dwf.faktoren[FAKTOR] = faktorenNeu;
    writeFileSync(path.join(WURZEL, "data/generated/dauer-wert-faktor.json"), JSON.stringify(dwf, null, 1) + "\n");
    const pe = path.join(WURZEL, "data/generated/ergebnis-skala-kalibrierung.json");
    const e = JSON.parse(readFileSync(pe, "utf8"));
    e.disziplinen.tdm[ANKER] = {
      margeQuelle: "marge",
      knoten: ERGEBNIS_LAGEN.map((u) => runde(quantil(alleMargen, u))),
      lP5: runde(quantil(alleSeitenPp, 0.05)), lP50: runde(quantil(alleSeitenPp, 0.5)), lP95: runde(quantil(alleSeitenPp, 0.95)), n: alleMargen.length,
      feldgroessen: knotenJeK,
    };
    if (!FAELLT) e.respawnQuellen =
      "TDM-FORMAT RESPAWN (P7, 13.12., docs/design/tdm-benchmark-bau-13-12.md): `duellRespawn` (TDM) = Unterschied der Ausschaltungen (Seitenstand der Buchung) des Respawn-Gefechts, gemessen mit scripts/werte-tdm-respawn-anker.ts auf Saatstrom 4242424 ueber alle 45 Paare der Kader-Familie je k; die PP-Abbildung steht in dauer-wert-faktor.json unter `tdm-respawn`.";
    writeFileSync(pe, JSON.stringify(e, null, 2) + "\n");
    console.log("geschrieben: dauer-wert-faktor.json (tdm-respawn) und ergebnis-skala-kalibrierung.json (tdm.duellRespawn)");
  }
  process.exit(schlecht === 0 ? 0 : 1);
}
void main();
