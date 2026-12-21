/* eslint-disable no-console */
/**
 * MESSUNG (21.12.): Verlauf des Startdrafts im echten neuen Battle-Spiel (wie pruef-neues-spiel-40). Druckt je Pick-Runde den
 * Durchschnitt von Leistungswert, Marktwert und Gehalt der Gezogenen, die Zahl der Stars (Leistungswert > 40) je Team und die Restkasse.
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/miss-draft-verlauf-21-12.ts   (Schalter wie OLY_MARKTWERT=alt davor setzen)
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

async function main() {
  const persistence = createPersistenceService();
  const input: NewGameSetupInput = { presetId: "solo_1", gameMode: (process.env.MESS_MODE === "manager" ? "manager" : "battle") as "battle" | "manager", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Draftmessung" };
  const preview = previewNewGameSetup(input);
  const ergebnis = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence);
  const saveId = ergebnis.save.saveId;
  kickoffLeagueSetupDraft({ persistence, saveId, seasonId: ergebnis.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
  for (let i = 0; i < 600; i += 1) {
    const s = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (s === "ready" || s === "failed") { console.log("Draft", s); break; }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const g = persistence.getSaveById(saveId)!.gameState;
  const ss = g.seasonState as any;
  console.log("Stempel", JSON.stringify({ marktwertModell: ss.marktwertModell, ligageld: ss.ligageld, lohnKlassen: ss.lohnKlassen, eigeneSponsoren: ss.eigeneSponsoren, kaderplan: ss.kaderplan, kiDraftKleinBudget: ss.kiDraftKleinBudget }));
  const spieler = new Map(g.players.map((p) => [p.id, p]));
  const verlauf = (ss.ligaDraft?.verlauf ?? []) as any[];
  const picks = verlauf.filter((e) => e.art === "pick" && e.playerId);
  const jeTeam = new Map<string, any[]>();
  for (const e of picks) { const l = jeTeam.get(e.teamId) ?? []; l.push(e); jeTeam.set(e.teamId, l); }
  const runden: Array<{ lw: number[]; abl: number[]; geh: number[] }> = [];
  for (const [, l] of jeTeam) l.forEach((e, i) => {
    const r = (runden[i] ??= { lw: [], abl: [], geh: [] });
    r.lw.push(spieler.get(e.playerId)?.marketValue ?? 0); r.abl.push(e.abloese ?? 0); r.geh.push(e.gehalt ?? 0);
  });
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  console.log("Runde | n | Ø LW | Ø Ablöse | Ø Gehalt");
  runden.forEach((r, i) => console.log(`${i + 1} | ${r.lw.length} | ${avg(r.lw).toFixed(1)} | ${avg(r.abl).toFixed(1)} | ${avg(r.geh).toFixed(2)}`));
  let sterne = 0, alle = 0, summeLw = 0, anz = 0;
  for (const [, l] of jeTeam) { alle += 1; sterne += l.filter((e) => (spieler.get(e.playerId)?.marketValue ?? 0) > 40).length; for (const e of l) { summeLw += spieler.get(e.playerId)?.marketValue ?? 0; anz += 1; } }
  console.log(`Teams ${alle} | Picks ${anz} | Ø LW ${(summeLw / anz).toFixed(1)} | Stars>40 je Team ${(sterne / alle).toFixed(2)}`);
  const kasse = g.teams.map((t) => t.cash ?? 0);
  console.log(`Restkasse Ø ${avg(kasse).toFixed(1)} min ${Math.min(...kasse).toFixed(1)} max ${Math.max(...kasse).toFixed(1)} | Kader Ø ${(g.rosters.length / g.teams.filter((t) => t.teamId && jeTeam.has(t.teamId)).length).toFixed(1)}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
