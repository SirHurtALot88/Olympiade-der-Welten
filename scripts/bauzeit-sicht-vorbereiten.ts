/**
 * SICHTPRUEFUNG BAUZEIT (07.12., docs/design/bauzeit-07-12.md): arbeitet auf einer KOPIE des Live-Abbilds (nie auf dem Server-Stand).
 *
 *   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/bauzeit-sicht-vorbereiten.ts <saveId> <teamKuerzel>
 *
 * Setzt den Stempel `seasonState.bauzeitRegel` (wie die Lade-Migration), startet fuer das Team ein paar Ausbauten ueber denselben
 * Schreibweg wie die Seite (`previewFacilityUpgrade` / `applyFacilityUpgrade`) und gibt Stand und Bauten aus.
 */
import { applyFacilityUpgrade, previewFacilityUpgrade } from "@/lib/facilities/facility-upgrade-service";
import { bauPosition, gebuchteSpieltage, legeBauAn, leseTeamBauten } from "@/lib/facilities/facility-bauzeit";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { bauzeitWirktFuer, stempleBauzeitRegel } from "@/lib/resolve/bauzeit-regel";
import type { FacilityId } from "@/lib/facilities/facility-catalog";

const [saveId, kuerzel] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH || !saveId || !kuerzel) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx scripts/bauzeit-sicht-vorbereiten.ts <saveId> <teamKuerzel>");

const persistence = createPersistenceService();
let save = persistence.getSaveById(saveId)!;
const team = save.gameState.teams.find((t) => t.shortCode === kuerzel || t.teamId === kuerzel);
if (!team) throw new Error(`Team ${kuerzel} nicht gefunden`);
console.log(`Team ${team.shortCode} (${team.teamId}) Kasse ${team.cash} · ${save.gameState.season.id} · gewertet ${gebuchteSpieltage(save.gameState)} · Position ${bauPosition(save.gameState)}`);

save = persistence.saveSingleplayerState(saveId, stempleBauzeitRegel(save.gameState)) ?? save;
console.log(`Stempel: ${JSON.stringify(save.gameState.seasonState.bauzeitRegel)} wirkt=${bauzeitWirktFuer(save.gameState)}`);
const stand = getTeamFacilityState(save.gameState, team.teamId);
console.log("Stufen:", Object.fromEntries(Object.entries(stand.facilities).map(([id, f]) => [id, f.level])));

// Auf der KOPIE: Stufen vorgeben und Bauten direkt eintragen (die Vorstands-Freigabe des Abbilds steht im Draft auf null). Nur fuer die Sicht.
if (process.env.BAUZEIT_ERZWINGEN === "1") {
  const gs0 = save.gameState;
  const pos = bauPosition(gs0);
  const stufen: Record<string, number> = { recovery_center: 2, training_center: 1, fan_shop: 1, scouting_office: 3, analytics_room: 5 };
  let gs = {
    ...gs0,
    seasonState: {
      ...gs0.seasonState,
      teamFacilities: {
        ...(gs0.seasonState.teamFacilities ?? {}),
        [team.teamId]: { facilities: Object.fromEntries(Object.entries(stufen).map(([id, level]) => [id, { level, enabled: true, conditionPct: id === "scouting_office" ? 72 : 100 }])) },
      },
    },
  };
  // recovery 2 -> 3 (3 Spieltage), vor einem Spieltag begonnen; training 1 -> 2 (2), fan_shop 1 -> 2 (2) frisch
  gs = legeBauAn(gs, team.teamId, { facilityId: "recovery_center", vonStufe: 2, zielStufe: 3, bauzeit: 3, startPos: pos - 1, fertigPos: pos + 2, kosten: 14, variante: null, gestartetAm: new Date().toISOString() });
  gs = legeBauAn(gs, team.teamId, { facilityId: "fan_shop", vonStufe: 1, zielStufe: 2, bauzeit: 2, startPos: pos, fertigPos: pos + 2, kosten: 12, variante: null, gestartetAm: new Date().toISOString() });
  save = persistence.saveSingleplayerState(saveId, gs) ?? save;
  console.log("erzwungen: Stufen + Bauten (Sicht-Kopie)");
}

const wahl = (process.env.BAUZEIT_GEBAEUDE ?? (process.env.BAUZEIT_ERZWINGEN === "1" ? "" : "recovery_center,training_center,fan_shop")).split(",").filter(Boolean) as FacilityId[];
for (const id of wahl) {
  const vorschau = previewFacilityUpgrade(save, team.teamId, id, id === "specialist_wing" ? "power_gym" : null);
  console.log(`${id}: ok=${vorschau.ok} Stufe ${vorschau.currentLevel}->${vorschau.nextLevel} Kosten ${vorschau.upgradeCost} Bauzeit ${vorschau.bauzeit ? `${vorschau.bauzeit.spieltage} (${vorschau.bauzeit.fertigAnText})` : "keine"} ${vorschau.blockingReasons.join(",")}`);
  if (!vorschau.ok) continue;
  const r = applyFacilityUpgrade(save, team.teamId, id, vorschau.confirmToken, id === "specialist_wing" ? "power_gym" : null, persistence);
  if (r.applied) save = r.save ?? persistence.getSaveById(saveId)!;
}
console.log("Bauten:", JSON.stringify(leseTeamBauten(save.gameState, team.teamId).map((b) => ({ id: b.facilityId, von: b.vonStufe, ziel: b.zielStufe, noch: b.noch, fertigAn: b.fertigAn })), null, 0));
process.exit(0);
