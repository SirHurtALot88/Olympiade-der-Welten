/* eslint-disable no-console */
/**
 * DRAFT-PROBE STARTBUDGET JE LIGA (Gehaltskonzept Schritt 7, docs/regeln/ligageld.md).
 * Legt ein neues Battle-Spiel an (40 Teams, ein Mensch auf Voll KI), laesst den Liga-Draft laufen und druckt je Liga: Startbudget, Startkasse, Kadergroesse nach dem Draft,
 * Kasse, Gehaltssumme, Teams unter 12. Aufruf je Variante in eigenem Prozess (Schalter sind Prozessvariablen):
 *   OLY_APP_SQLITE_PATH=/tmp/probe-<x>.sqlite OLY_LIGA_FORMAT=40 OLY_LIGAGELD=alt|neu npx tsx scripts/miss-startbudget-liga.ts
 * Schreibt NUR in die SQLite, auf die `OLY_APP_SQLITE_PATH` zeigt (Kopie, nie der Spielstand).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const mittel = (zahlen: number[]) => (zahlen.length ? zahlen.reduce((a, b) => a + b, 0) / zahlen.length : 0);
const f = (n: number, d = 1) => n.toFixed(d);

async function main() {
  const persistence = createPersistenceService();
  const input: NewGameSetupInput = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Probe Startbudget" };
  const preview = previewNewGameSetup(input);
  const ergebnis = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence);
  const saveId = ergebnis.save.saveId;
  const vorher = persistence.getSaveById(saveId)!.gameState;
  const liga = vorher.seasonState.leagueByTeamId ?? {};
  const start = new Map(vorher.teams.map((t) => [t.teamId, { budget: t.budget, kasse: t.cash }] as const));
  const t0 = Date.now();
  kickoffLeagueSetupDraft({ persistence, saveId, seasonId: ergebnis.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[probe]" });
  for (let i = 0; i < 900; i += 1) {
    const stand = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (stand === "ready" || stand === "failed") {
      console.log(`Draft ${stand} nach ${Math.round((Date.now() - t0) / 1000)} s`);
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const g = persistence.getSaveById(saveId)!.gameState;
  console.log(`OLY_LIGAGELD=${process.env.OLY_LIGAGELD ?? "(leer)"} ligageldStempel=${g.seasonState.ligageld?.ursprung ?? "-"} ligageldStart=${JSON.stringify(g.seasonState.startbudgetStaffel?.ligageldStart ?? null)}`);
  for (const tier of ["liga1", "liga2"] as const) {
    const ids = g.teams.filter((t) => liga[t.teamId] === tier).map((t) => t.teamId);
    const zeilen = ids.map((id) => {
      const t = g.teams.find((x) => x.teamId === id)!;
      const kader = g.rosters.filter((r) => r.teamId === id);
      return { id, budget: start.get(id)!.budget, startkasse: start.get(id)!.kasse, kasse: t.cash, kader: kader.length };
    });
    const unter12 = zeilen.filter((z) => z.kader < 12).length;
    console.log(
      `${tier}: ${zeilen.length} Teams | Startbudget ${f(mittel(zeilen.map((z) => z.budget)))} | Startkasse ${f(mittel(zeilen.map((z) => z.startkasse)))} | nach Draft: Kader ${f(mittel(zeilen.map((z) => z.kader)), 2)} (min ${Math.min(...zeilen.map((z) => z.kader))}, unter 12: ${unter12}) | Kasse ${f(mittel(zeilen.map((z) => z.kasse)))}`,
    );
    console.log("  " + zeilen.sort((a, b) => b.budget - a.budget).map((z) => `${z.id}:${z.budget}/${z.kader}/${f(z.kasse, 0)}`).join(" "));
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
