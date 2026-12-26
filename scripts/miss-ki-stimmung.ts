// KI-Aufstellungen eines Spieltags mit und ohne Teil "staerke" auf einer KOPIE des Abbilds (schreibt in die Kopie!).
//   cp abbild.sqlite a.sqlite && OLY_APP_SQLITE_PATH=a.sqlite MESS_STAERKE=0 npx tsx scripts/miss-ki-stimmung.ts > ohne.json
//   cp abbild.sqlite b.sqlite && OLY_APP_SQLITE_PATH=b.sqlite MESS_STAERKE=1 npx tsx scripts/miss-ki-stimmung.ts > mit.json
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { formMoralStaerkeAktiv } from "@/lib/morale/form-moral-modifikator";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const persistence = createPersistenceService();
const saveId = process.env.OLY_MESS_SAVE ?? persistence.getActiveSave?.()?.saveId;
if (!saveId) throw new Error("OLY_MESS_SAVE setzen");
const start = persistence.getSaveById(saveId)!.gameState;
const seasonId = start.season.id;
const matchdayId = start.matchdayState.matchdayId;
const mitTeil = process.env.MESS_STAERKE === "1";
const gs: GameState = {
  ...start,
  seasonState: {
    ...start.seasonState,
    lineupDrafts: (start.seasonState.lineupDrafts ?? []).filter((d) => d.matchdayId !== matchdayId),
    menschenRegel: mitTeil ? { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["staerke"] } : null,
  } as GameState["seasonState"],
};
persistence.saveSingleplayerState(saveId, gs);

const t = performance.now();
applyAiLegacyLineupBatchLocally({ saveId, seasonId, matchdayId, dryRun: false, includeWarningTeams: true, forceAiTeams: true, overwriteExisting: true }, persistence);
const ms = Math.round(performance.now() - t);

const nach = persistence.getSaveById(saveId)!.gameState;
const drafts = (nach.seasonState.lineupDrafts ?? []).filter((d) => d.matchdayId === matchdayId);
console.log(
  JSON.stringify({
    saveId,
    matchdayId,
    aktiv: formMoralStaerkeAktiv(nach),
    ms,
    teams: Object.fromEntries(
      drafts.map((d) => [d.teamId, d.entries.map((e) => `${e.disciplineSide}:${e.playerId}${e.isCaptain ? ":C" : ""}`).sort()]),
    ),
  }),
);
process.exit(0);
