/* eslint-disable no-console */
/**
 * MESSUNG (21.12., Stempel `lohnGebiet`): Kader je Gebiet (Olympiade und die vier Kontinente der Auslandswelt, je Liga) nach dem ECHTEN Startdraft, dazu Ø Auslandsgehalt und freier Pool.
 * Legt ueber den echten Anlegeweg ein Battle-Spiel mit 32 KI-Teams an, laesst `kickoffLeagueSetupDraft` laufen (rund 4 Minuten, der Admin-Runner misst den Draft NICHT)
 * und druckt je Liga: Kader, Ø Marktwert der Spieler, Stars (MW >= 40), Gehaltssumme gegen feste Einnahmen, Teams ueber der Sperre, Restkasse.
 * Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 *
 * Aufruf: OLY_LOHN_GEBIET=alt|neu npx tsx scripts/miss-startdraft-gebiet.ts
 * (Schalter VOR dem Aufruf setzen; ein Lauf je Variante, Rauschen etwa +-5 Punkte Quote.)
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/miss-startdraft-gebiet-${Date.now()}-${process.pid}.sqlite`;

async function main() {
  const { kickoffLeagueSetupDraft } = await import("@/lib/game/league-setup-draft-service");
  const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  
  const persistence = createPersistenceService();
  const input = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Draftmessung" } as never;
  const vorschau = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...(input as object), confirmToken: vorschau.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;
  kickoffLeagueSetupDraft({ persistence, saveId, seasonId: angelegt.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
  for (let i = 0; i < 900; i += 1) {
    const st = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (st === "ready" || st === "failed") {
      console.log("Draft", st, "nach", i, "s");
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const gs = persistence.getSaveById(saveId)!.gameState;
  console.log("Stempel draftGehaltRahmen:", JSON.stringify((gs.seasonState as unknown as Record<string, unknown>).draftGehaltRahmen ?? null));
  const mw = new Map((gs.players ?? []).map((p) => [p.id, p.marketValue ?? 0] as const));
  const sw = gs.schattenWelt;
  console.log("Stempel lohnGebiet:", JSON.stringify((gs.seasonState as unknown as Record<string, unknown>).lohnGebiet ?? null), "| lohnKlassen:", JSON.stringify((gs.seasonState as unknown as Record<string, unknown>).lohnKlassen ?? null));
  if (!sw) console.log("Keine Schattenwelt im Spielstand nach dem Startdraft.");
  const roster = new Map<string, number>();
  for (const r of gs.rosters) roster.set(r.teamId, (roster.get(r.teamId) ?? 0) + 1);
  const unsere = (liga: "liga1" | "liga2") => gs.teams.filter((t) => getLeagueOf(gs, t.teamId) === liga).map((t) => roster.get(t.teamId) ?? 0);
  const mittel = (l: number[]) => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : "-");
  const unter12 = (l: number[]) => l.filter((x) => x < 12).length;
  console.log(`Olympiade: L1 Kader Ø ${mittel(unsere("liga1"))} (unter 12: ${unter12(unsere("liga1"))}/${unsere("liga1").length}) | L2 Kader Ø ${mittel(unsere("liga2"))} (unter 12: ${unter12(unsere("liga2"))}/${unsere("liga2").length})`);
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    const t1 = (sw?.teams ?? []).filter((t) => t.k === k && t.liga === 1).map((t) => t.spieler.length);
    const t2 = (sw?.teams ?? []).filter((t) => t.k === k && t.liga === 2).map((t) => t.spieler.length);
    const g = (sw?.teams ?? []).filter((t) => t.k === k).flatMap((t) => t.spieler.map((v) => v.g));
    console.log(`${k}: L1 Kader Ø ${mittel(t1)} (unter 12: ${unter12(t1)}/${t1.length}) | L2 Kader Ø ${mittel(t2)} (unter 12: ${unter12(t2)}/${t2.length}) | Ø Gehalt je Spieler ${g.length ? (g.reduce((a, b) => a + b, 0) / g.length).toFixed(2) : "-"}`);
  }
  const imKlub = new Set([...gs.rosters.map((r) => r.playerId), ...(sw?.teams ?? []).flatMap((t) => t.spieler.map((v) => v.p))]);
  console.log("Freier Pool (Spieler ohne Klub):", (gs.players ?? []).filter((p) => !imKlub.has(p.id)).length);
  console.log("Buch lohnNiveau:", JSON.stringify(gs.seasonState.lohnNiveau ?? null));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
