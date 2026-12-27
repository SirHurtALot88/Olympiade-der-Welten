/**
 * KI-TRAINING NACH LAGE (`kiTrainingLage`): Trainingsstufen aller KI-Klubs je Spieltag ohne und mit Regel, auf einer KOPIE eines Spielstands.
 * Kein Saisonlauf, nichts wird geschrieben; Erschoepfung und Verletzte bleiben auf dem Stand der Kopie. „Last“ = Erschoepfung aus dem Training.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-ki-training-lage.ts
 */
import { kiTrainingsKlubLageFuer, passePlaeneAnTrainingsLageAn } from "@/lib/ai/ki-training-lage";
import { buildTeamPlayerTrainingLoadPlans } from "@/lib/ai/ai-player-training-load-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueTrainingsZielKontext, berechneSpieltagsZuwachs, kiTrainingsZielVorschlag } from "@/lib/training/spieltag-training";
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
// Zuwachs aus Training (Summe der Attributpunkte) je Modus, einmal je Spieler am Stand der Kopie gerechnet; ueber die Spieltage nach gewaehltem Modus summiert.
const zielKontext = baueTrainingsZielKontext(stand, stand.matchdayState.matchdayId);
const spielerById = new Map(stand.players.map((p) => [p.id, p] as const));
const gemerkt = new Map<string, number>();
const zuwachsVon = (playerId: string, modus: "leicht" | "mittel" | "hart") => {
  const k = `${playerId}|${modus}`;
  let w = gemerkt.get(k);
  if (w == null) {
    const player = spielerById.get(playerId)!;
    const ziel = kiTrainingsZielVorschlag(zielKontext, player);
    w = ziel ? (berechneSpieltagsZuwachs({ gameState: stand, player: { ...player, trainingMode: modus }, ziel, quelle: "ki", modus })?.summe ?? 0) : 0;
    gemerkt.set(k, w);
  }
  return w;
};
const zuwachs = new Map<string, { vorher: number; nachher: number }>();
const addZuwachs = (name: string, vorher: number, nachher: number) => {
  const z = zuwachs.get(name) ?? zuwachs.set(name, { vorher: 0, nachher: 0 }).get(name)!;
  z.vorher += vorher;
  z.nachher += nachher;
};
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
      const [a, b] = [zuwachsVon(plan.playerId, vorher[i]!.selectedMode), zuwachsVon(plan.playerId, plan.selectedMode)];
      addZuwachs("alle", a, b);
      addZuwachs(`Typ ${klub.charakter}`, a, b);
      addZuwachs(plan.rosterRank <= 6 ? "Stammkraefte (bis 6)" : "Bank (ab 7)", a, b);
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
console.log("\nZuwachs aus Training (Attributpunkte, Summe ueber alle Spieltage):");
for (const [name, z] of [...zuwachs].sort(([a], [b]) => a.localeCompare(b))) {
  console.log(`${name.padEnd(20)} vorher ${z.vorher.toFixed(0).padStart(7)}  nachher ${z.nachher.toFixed(0).padStart(7)}  ${((100 * (z.nachher - z.vorher)) / z.vorher).toFixed(1)}%`);
}
