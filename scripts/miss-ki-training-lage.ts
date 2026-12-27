/**
 * KI-TRAINING NACH LAGE (`kiTrainingLage`): Trainingsstufen aller KI-Klubs je Spieltag ohne und mit Regel, auf einer KOPIE eines Spielstands.
 * Kein Saisonlauf, nichts wird geschrieben; Erschoepfung und Verletzte bleiben auf dem Stand der Kopie. „Last“ = Erschoepfung aus dem Training.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-ki-training-lage.ts
 */
import { kiTrainingsKlubLageFuer, passePlaeneAnTrainingsLageAn } from "@/lib/ai/ki-training-lage";
import { buildTeamPlayerTrainingLoadPlans } from "@/lib/ai/ai-player-training-load-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { FATIGUE_LOAD_BY_MODE } from "@/lib/training/training-mode-presentation";

const save = createPersistenceService().getActiveSave()!;
const roh = save.gameState;
const stand: GameState = {
  ...roh,
  seasonState: { ...roh.seasonState, kiTrainingLage: { seasonId: roh.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } },
};
const ki = stand.teams.filter((t) => (getTeamControlSettings(stand, t.teamId)?.controlMode ?? (t.humanControlled ? "manual" : "ai")) === "ai");

const zaehl = () => ({ leicht: 0, mittel: 0, hart: 0, last: 0, n: 0 });
const summe = new Map<string, ReturnType<typeof zaehl>>();
const add = (name: string, modus: "leicht" | "mittel" | "hart") => {
  const z = summe.get(name) ?? summe.set(name, zaehl()).get(name)!;
  z[modus] += 1;
  z.last += FATIGUE_LOAD_BY_MODE[modus];
  z.n += 1;
};
const lagen: Record<string, number> = {};
for (const matchdayId of stand.season.matchdayIds ?? []) {
  const gs: GameState = { ...stand, matchdayState: { ...stand.matchdayState, matchdayId } };
  for (const team of ki) {
    const einstellung = gs.seasonState.aiManagerTrainingSettings?.[team.teamId]?.trainingIntensity;
    const vorher = buildTeamPlayerTrainingLoadPlans({
      gameState: gs,
      teamId: team.teamId,
      teamBaselineIntensity: einstellung === "light" ? "light" : einstellung === "hard" ? "hard" : "normal",
    });
    const klub = kiTrainingsKlubLageFuer(gs, team.teamId, save.saveId);
    if (!klub) continue;
    lagen[klub.lage] = (lagen[klub.lage] ?? 0) + 1;
    const nachher = passePlaeneAnTrainingsLageAn(gs, team.teamId, save.saveId, klub, vorher);
    for (const [i, plan] of nachher.entries()) {
      add("alle vorher", vorher[i]!.selectedMode);
      add("alle nachher", plan.selectedMode);
      for (const gruppe of [`Lage ${klub.lage}`, `Typ ${klub.charakter}`]) {
        add(`${gruppe} vorher`, vorher[i]!.selectedMode);
        add(`${gruppe} nachher`, plan.selectedMode);
      }
    }
  }
}
console.log(`${ki.length} KI-Klubs, Lagen (Klub-Spieltage):`, lagen);
for (const [name, z] of [...summe].sort(([a], [b]) => a.localeCompare(b))) {
  const p = (x: number) => `${((100 * x) / z.n).toFixed(1)}%`;
  console.log(`${name.padEnd(28)} leicht ${p(z.leicht).padStart(6)}  mittel ${p(z.mittel).padStart(6)}  hart ${p(z.hart).padStart(6)}  Last je Spieler ${(z.last / z.n).toFixed(2)}`);
}
