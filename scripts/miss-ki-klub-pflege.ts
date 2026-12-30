/**
 * KI-KLUB-PFLEGE: Wirkung an der KOPIE eines Spielstands (kein Saisonlauf, nichts wird gebucht). Ohne und mit Regel:
 * Vize-Besetzung, Trainingsstufen der KI-Klubs, Ausbildungsklubs mit ihren Kern-Talenten.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-ki-klub-pflege.ts [KLUB]
 */
import { ausbildungsKlub, istFuehrungsfigur, kaufPflegeFuer, laufendeTrainingsBasis, talentKernIds } from "@/lib/ai/ki-klub-pflege";
import { buildTeamPlayerTrainingLoadPlans } from "@/lib/ai/ai-player-training-load-service";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktualisiereKapitaensDatensaetze } from "@/lib/morale/kapitaens-binde";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const klub = process.argv[2] ?? "T-T";
const roh = createPersistenceService().getActiveSave()!.gameState;
const mit: GameState = { ...roh, seasonState: { ...roh.seasonState, kiKlubPflege: { seasonId: roh.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } };
const ki = mit.teams.filter((t) => istKiTeam(mit, t.teamId));
console.log(`Stand ${roh.season.id} ${roh.matchdayState.matchdayId}, ${ki.length} KI-Klubs`);

const binden = (gs: GameState) => {
  const saetze = (gs.teamCaptains ?? []).filter((r) => r.seasonId === gs.season.id && ki.some((t) => t.teamId === r.teamId));
  const da = (team: string, id?: string | null) => Boolean(id) && gs.rosters.some((r) => r.teamId === team && r.playerId === id);
  return `Kapitaen ${saetze.filter((r) => da(r.teamId, r.playerId)).length}, Vize ${saetze.filter((r) => da(r.teamId, r.vizePlayerId)).length}`;
};
console.log(`Binde gespeichert: ${binden(roh)} | mit Regel: ${binden(aktualisiereKapitaensDatensaetze(mit))}`);

for (const [name, gs] of [["ohne", roh], ["mit", mit]] as const) {
  const zahl = { leicht: 0, mittel: 0, hart: 0 };
  const eigen = { leicht: 0, mittel: 0, hart: 0 };
  for (const team of ki) {
    const gesetzt = gs.seasonState.aiManagerTrainingSettings?.[team.teamId]?.trainingIntensity;
    const basis = gesetzt === "light" ? "light" : gesetzt === "hard" ? "hard" : "normal";
    for (const plan of buildTeamPlayerTrainingLoadPlans({ gameState: gs, teamId: team.teamId, teamBaselineIntensity: laufendeTrainingsBasis(gs, team.teamId, basis) })) {
      zahl[plan.selectedMode] += 1;
      if (team.teamId === klub) eigen[plan.selectedMode] += 1;
    }
  }
  console.log(`Training ${name}: alle KI`, JSON.stringify(zahl), `${klub}`, JSON.stringify(eigen));
}

const namen = (id: string) => mit.players.find((p) => p.id === id)?.name ?? id;
const schulen = ki.filter((t) => ausbildungsKlub(mit, t.teamId));
console.log(`Ausbildungsklubs ${schulen.length}: ${schulen.map((t) => t.teamId).join(" ")}`);
console.log(`${klub} Kern-Talente: ${[...talentKernIds(mit, klub)].map(namen).join(", ") || "-"}`);
console.log(`Fuehrungsfiguren in der Welt: ${mit.players.filter(istFuehrungsfigur).length} von ${mit.players.length}; ${klub}: ${mit.players.filter((p) => istFuehrungsfigur(p) && mit.rosters.some((r) => r.teamId === klub && r.playerId === p.id)).map((p) => p.name).join(", ") || "keine"}`);
const vira = mit.players.find((p) => p.name === "Vira");
const pflege = kaufPflegeFuer(mit, klub);
if (vira && pflege) console.log(`Vira fuer 55 bei MW 29 zu teuer: ${pflege.zuTeuer(vira, 55, 29)}`);
