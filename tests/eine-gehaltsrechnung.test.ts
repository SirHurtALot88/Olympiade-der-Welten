/**
 * EINE GEHALTSRECHNUNG (Chris 22.12.: „es darf ja nur ein Gehalt geben“): womit die KI plant und was die Seiten zeigen, muss dem gebuchten Gehalt entsprechen.
 * Vorher plante die KI mit dem Grundgehalt ohne Gehaltskurve, für schwache Spieler das Zwei- bis Dreifache des gebuchten Gehalts.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-eine-gehaltsrechnung-${process.pid}.sqlite`);
/** So weit darf eine Schätzung vom gebuchten Gehalt abweichen (Laufzeit und Vertragsform kommen erst beim Vertrag dazu). */
const TOLERANZ = 0.1;

let persistence: PersistenceService;
let gs: GameState;

const abweichung = (schaetzung: number, gebucht: number) => Math.abs(schaetzung - gebucht) / gebucht;

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const dienst = await import("@/lib/draft/liga-draft-dienst");
  persistence = createPersistenceService();
  const frisch = persistence.createFreshSeasonOneSave({ name: "eine-gehaltsrechnung" });
  dienst.starteLigaDraft({ persistence, saveId: frisch.saveId, regeln: { maxRunden: 4, minKader: 3, maxPicksJeTeam: 4 } });
  dienst.laufeKiZuege({ persistence, saveId: frisch.saveId, maxPicks: 500 });
  gs = persistence.getSaveById(frisch.saveId)!.gameState;
}, 600_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("eine Gehaltsrechnung", () => {
  it("die Planung der KI trifft bei jedem Draft-Pick das gebuchte Gehalt", async () => {
    const { toOrganicPlayerView } = await import("@/lib/ai/organic-squad/draft-adapter");
    const picks = gs.seasonState.ligaDraft!.verlauf.filter((e) => e.playerId && (e.gehalt ?? 0) > 0);
    expect(picks.length).toBeGreaterThan(50);
    const spieler = new Map(gs.players.map((p) => [p.id, p] as const));
    // Vor dem Kauf: ohne Kader-Eintrag rechnet die Planung aus dem Spielerblatt.
    const frei: GameState = { ...gs, rosters: gs.rosters.filter((r) => !picks.some((e) => e.playerId === r.playerId)) };
    const daneben = picks
      .map((e) => ({ id: e.playerId!, geplant: toOrganicPlayerView(spieler.get(e.playerId!)!, undefined, undefined, undefined, frei).salary, gebucht: e.gehalt! }))
      .filter((z) => abweichung(z.geplant, z.gebucht) > TOLERANZ);
    expect(daneben).toEqual([]);
    // Der Test hat nur Biss, wenn die Gehaltskurve wirkt: das Grundgehalt allein liegt oft weit daneben.
    expect(picks.filter((e) => abweichung(spieler.get(e.playerId!)!.salaryDemand ?? 0, e.gehalt!) > TOLERANZ).length).toBeGreaterThan(10);
  });

  it("Transfermarkt-Liste und Buchung rechnen über viele Spieler dasselbe", async () => {
    const { listLocalTransfermarktFreeAgents, previewLocalTransfermarktBuy } = await import("@/lib/market/transfermarkt-local-service");
    const { grundGehaltFuer } = await import("@/lib/contracts/grund-gehalt");
    const saveId = persistence.getActiveSave?.()?.saveId ?? persistence.listSaves()[0]!.saveId;
    const liste = listLocalTransfermarktFreeAgents({ saveId, seasonId: gs.season.id, limit: 2000 } as never).items.filter((i) => (i.salary ?? 0) > 0);
    expect(liste.length).toBeGreaterThan(100);
    const spieler = new Map(gs.players.map((p) => [p.id, p] as const));
    // Quer durch alle Preisklassen: jeder n-te nach Marktwert.
    const sortiert = [...liste].sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0));
    const stichprobe = sortiert.filter((_, i) => i % Math.ceil(sortiert.length / 40) === 0);
    const team = [...gs.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
    for (const zeile of stichprobe) {
      const p = spieler.get(zeile.playerId) as Player;
      expect(zeile.salary).toBeCloseTo(grundGehaltFuer(gs, p)!, 2);
      const gebucht = previewLocalTransfermarktBuy({ saveId, seasonId: gs.season.id, teamId: team, playerId: zeile.playerId, contractLength: 1, draftFestkonditionen: true } as never).salary!;
      expect(abweichung(zeile.salary!, gebucht), `${zeile.playerId}: Liste ${zeile.salary}, gebucht ${gebucht}`).toBeLessThanOrEqual(TOLERANZ);
    }
  });

  it("Wächter: in Planung, Draft und Scouting wird salaryDemand nie als Preis gelesen", () => {
    const wurzel = path.resolve(__dirname, "..");
    const dateien = [
      "lib/ai/organic-squad/draft-adapter.ts",
      "lib/ai/ai-notkader-service.ts",
      "lib/ai/ai-mindestkader-service.ts",
      "lib/ai/ki-merkliste.ts",
      "lib/draft/liga-draft-dienst.ts",
      "lib/scouting/scout-auftraege.ts",
      "lib/scouting/scout-auftraege-ansicht.ts",
      "lib/scouting/scout-chefscout.ts",
      "lib/scouting/scout-profil.ts",
      "lib/scouting/scouting-report-service.ts",
    ];
    const treffer = dateien.flatMap((d) =>
      fs
        .readFileSync(path.join(wurzel, d), "utf8")
        .split("\n")
        .filter((z) => z.includes("salaryDemand") && !z.trim().startsWith("*") && !z.trim().startsWith("//"))
        .map((z) => `${d}: ${z.trim()}`),
    );
    expect(treffer).toEqual([]);
  });
});
