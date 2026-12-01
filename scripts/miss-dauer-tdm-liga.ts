// ===================================================================================
// TDM-DAUER UEBER DIE LIGA (01.12., docs/design/dauer-tdm-minidm-01-12.md Abschnitt 4): wie lang sind Gefecht und Serie bei den Paarungen EINER Liga?
// Die Kader-Familie (zehn Teams, ein Paar bei der Wanduhr-Messung) ist eine Stichprobe; ein Gefecht dauert aber so lange, bis ein Team ausgeschaltet ist, also haengt
// die Dauer am Staerkeabstand der Paarung. Dieses Skript nimmt die Kader aller 32 Teams einer SPIELSTAND-KOPIE (`buildArenaTeam`, k Spieler je Seite), laesst alle
// Paarungen (jede zweite der 496) als Einzelgefecht und als Serie im Node-Motor rechnen und gibt die Takte und die daraus folgende Dauer aus:
//     Dauer [s] = Dehnung x (3 Sim-s Anmarsch je Gefecht + 1,7 Sim-s je Takt) + 2 Tafeln x 3 s
//   OLY_APP_SQLITE_PATH=<kopie> OLY_FORM_MODUS=echt npx tsx scripts/miss-dauer-tdm-liga.ts <saveId> [k=6] [dehnung=1,5]
// ===================================================================================
import path from "node:path";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const [saveId, kArg, dArg] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH || !saveId) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx scripts/miss-dauer-tdm-liga.ts <saveId> [k] [dehnung]");
const K = Number(kArg ?? 6);
const DEHNUNG = Number(dArg ?? 1.5);
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]!; };
const mittel = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

async function main() {
  const gs = createPersistenceService().getSaveById(saveId!)!.gameState;
  const teamIds = [...new Set(gs.rosters.map((r) => r.teamId))];
  const kader = teamIds.map((id) => buildArenaTeam(gs, id));
  const paare: number[][] = [];
  for (let a = 0; a < teamIds.length; a++) for (let b = a + 1; b < teamIds.length; b += 2) paare.push([a, b]);
  const seite = await oeffneNodeSeite(path.resolve(__dirname, "../public/mockups"));
  const messe = async (serie: boolean): Promise<number[][]> =>
    (await seite.evaluate(
      ({ kader, paare, k, serie }: { kader: unknown; paare: number[][]; k: number; serie: boolean }) => {
        const A = (window as never as { __arena: { tdmSerie: (v: unknown) => unknown; tdmGefechtSonde: (a: unknown, b: unknown) => { events: Array<{ dauer: number }> } } }).__arena;
        const st = window.setTimeout;
        (window as never as { setTimeout: unknown }).setTimeout = () => 0;
        const vorher = A.tdmSerie(serie);
        try { return A.tdmGefechtSonde(kader, { gruppen: paare, n: 2, versatz: 0, jeSeite: k }).events.map((e) => [e.dauer, e.gefechte]); }
        finally { A.tdmSerie(vorher); window.setTimeout = st; }
      },
      { kader, paare, k: K, serie },
    )) as number[][];
  const eins = await messe(false);
  const serie = await messe(true);
  seite.schliessen();
  console.log(`Liga ${saveId}: ${teamIds.length} Teams, ${paare.length} Paarungen x 2 Wiederholungen, k=${K}, Dehnung ${DEHNUNG}`);
  const zeile = (name: string, a: number[]) => console.log(`${name.padEnd(12)} Takte p10 ${q(a, 0.1)} p25 ${q(a, 0.25)} p50 ${q(a, 0.5)} p75 ${q(a, 0.75)} p90 ${q(a, 0.9)} Mittel ${mittel(a).toFixed(1)}`);
  zeile("1 Gefecht", eins.map((x) => x[0]!));
  zeile("Serie", serie.map((x) => x[0]!));
  const anteil = (n: number) => ((100 * serie.filter((x) => x[1] === n).length) / serie.length).toFixed(0);
  console.log(`Gefechte je Serie: 3 = ${anteil(3)} %, 4 = ${anteil(4)} %, 5 = ${anteil(5)} %`);
  const dauer = serie.map(([t, n]) => DEHNUNG * (3 * n! + 1.7 * t!) + 3 * (n! - 1));
  const dauer1 = eins.map(([t]) => 1.88 * (3 + 1.7 * t!));
  console.log(`Dauer 1 Gefecht (Dehnung 1,88)   p10 ${q(dauer1, 0.1).toFixed(0)} p50 ${q(dauer1, 0.5).toFixed(0)} p90 ${q(dauer1, 0.9).toFixed(0)} Mittel ${mittel(dauer1).toFixed(0)} s`);
  console.log(`Dauer Serie (Dehnung ${DEHNUNG})        p10 ${q(dauer, 0.1).toFixed(0)} p25 ${q(dauer, 0.25).toFixed(0)} p50 ${q(dauer, 0.5).toFixed(0)} p75 ${q(dauer, 0.75).toFixed(0)} p90 ${q(dauer, 0.9).toFixed(0)} Mittel ${mittel(dauer).toFixed(0)} s,  im Band 180 bis 300: ${((100 * dauer.filter((x) => x >= 180 && x <= 300).length) / dauer.length).toFixed(0)} %`);
  process.exit(0);
}
void main();
