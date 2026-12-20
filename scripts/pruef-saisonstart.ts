/* eslint-disable no-console */
/**
 * PRÜFLAUF: startet die neue Saison am Abbild (nach `e2e-saisonende-am-save-abbild.ts`), wartet auf den KI-Lauf der Vorbereitung und
 * druckt Zeiten, Größe, Kassen, Kader, Gehälter, Laufzeiten, Schatten-Welt. Nur auf einer KOPIE ausführen (`OLY_APP_SQLITE_PATH`).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { starteKiSaisonstartKaufLaufImHintergrund } from "@/lib/ai/ai-preseason-background-service";
import { applyPreSeasonNextSeasonSetup, buildPreSeasonWorkflowPreview } from "@/lib/season/preseason-workflow-service";

const saveId = process.argv[2]!;
const z = (n: number) => Math.round(n * 100) / 100;

function stand(label: string, persistence: ReturnType<typeof createPersistenceService>) {
  const g = persistence.getSaveById(saveId)!.gameState as any;
  const cash: number[] = g.teams.map((t: any) => t.cash);
  const proTeam = new Map<string, number>();
  for (const r of g.rosters) proTeam.set(r.teamId, (proTeam.get(r.teamId) ?? 0) + 1);
  const kader = g.teams.map((t: any) => proTeam.get(t.teamId) ?? 0);
  const laufzeit: Record<string, number> = {};
  for (const r of g.rosters) laufzeit[r.contractLength] = (laufzeit[r.contractLength] ?? 0) + 1;
  const sal: number[] = g.rosters.map((r: any) => r.salary).sort((a: number, b: number) => a - b);
  console.log(
    label,
    JSON.stringify({
      saison: g.season.id,
      phase: g.gamePhase,
      kasseMin: z(Math.min(...cash)),
      kasseMax: z(Math.max(...cash)),
      kasseSumme: z(cash.reduce((a, b) => a + b, 0)),
      negativ: g.teams.filter((t: any) => t.cash < 0).map((t: any) => t.teamId + ":" + z(t.cash)),
      kaderMin: Math.min(...kader),
      kaderMax: Math.max(...kader),
      unter6: g.teams.filter((t: any) => (proTeam.get(t.teamId) ?? 0) < 6).length,
      laufzeit,
      gehaltMed: sal[Math.floor(sal.length / 2)],
      gehaltMax: sal[sal.length - 1],
      bytes: Buffer.byteLength(JSON.stringify(g)),
      schatten: g.seasonState.schattenWelt?.wechsel?.slice(-1)[0] ?? null,
      schattenKeys: Object.keys(g.seasonState).filter((k) => /schatten|ausland/i.test(k)),
      spielerGesamt: g.players.length,
      historie: g.transferHistory.length,
    }),
  );
}

async function main() {
  const persistence = createPersistenceService();
  stand("VOR", persistence);
  if (process.argv.includes("--menschen-auf-ki")) {
    // Offene Vertragsentscheidungen des Menschen blockieren den Saisonstart (wie in der App); fuer den Lauf uebernimmt die KI.
    const roh = persistence.getSaveById(saveId)!.gameState;
    const settings = { ...((roh.seasonState as any).teamControlSettings ?? {}) } as Record<string, Record<string, unknown>>;
    for (const t of roh.teams.filter((k) => k.humanControlled)) settings[t.teamId] = { ...(settings[t.teamId] ?? {}), controlMode: "ai" };
    const geaendert = {
      ...roh,
      teams: roh.teams.map((t) => ({ ...t, humanControlled: false })),
      seasonState: { ...roh.seasonState, teamControlSettings: settings },
    };
    persistence.saveSingleplayerState(saveId, geaendert as never, {} as never);
  }
  const vor = persistence.getSaveById(saveId)!;
  const t0 = Date.now();
  const vorschau = await buildPreSeasonWorkflowPreview(vor, persistence);
  const token = vorschau.steps.find((s) => s.stepId === "next_season_setup")?.confirmToken ?? null;
  console.log(`Vorschau ${Date.now() - t0} ms, Token ${token ? "ja" : "NEIN"}`);
  if (!token) return;
  const t1 = Date.now();
  const r = await applyPreSeasonNextSeasonSetup(vor, token, persistence);
  console.log(`Saisonstart angewandt=${r.applied} in ${Date.now() - t1} ms`, (r.blockingReasons ?? []).slice(0, 3));
  stand("NACH_START", persistence);
  const t2 = Date.now();
  // Wie die Route `preseason-workflow`: nach dem Saisonstart stoesst der Server den KI-Kauflauf der neuen Saison detached an.
  const kick = starteKiSaisonstartKaufLaufImHintergrund({ saveId, scope: { room: null, participant: null, activeOwnerId: null }, logPrefix: "[pruef]", persistence });
  console.log("KI-Kauflauf:", kick.gestartet, kick.grund);
  if (kick.promise) await kick.promise;
  for (let i = 0; i < 900; i += 1) {
    const g = persistence.getSaveById(saveId)!.gameState as any;
    const runs = (g.seasonState.aiPreseasonAutomationRuns ?? {}) as Record<string, { status?: string }>;
    const aktiv = Object.entries(runs).filter(([k, v]) => k.startsWith(g.season.id) && v.status === "running");
    const fertig = Object.entries(runs).filter(([k, v]) => k.startsWith(g.season.id) && v.status === "completed");
    if (i > 5 && aktiv.length === 0 && fertig.length > 0) break;
    if (i > 60 && aktiv.length === 0 && fertig.length === 0) break;
    await new Promise((res) => setTimeout(res, 1000));
  }
  console.log(`KI-Vorbereitungslauf wartete ${Date.now() - t2} ms`);
  const g = persistence.getSaveById(saveId)!.gameState as any;
  console.log("RUNS", JSON.stringify(g.seasonState.aiPreseasonAutomationRuns).slice(0, 1500));
  stand("NACH_KI", persistence);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
