/**
 * MESSUNG KI-DRAFT-PLAN (Paket K6, `docs/regeln/ki-draft-plan.md`): EIN Startdraft ohne Saison, gleiche Saat vorher und nachher.
 *
 * Aufruf (legt einmal ein neues Battle-Spiel an und draftet zwei Kopien davon):
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/miss-draft-plan.ts anlegen /tmp/oly-draft-plan
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/miss-draft-plan.ts draft /tmp/oly-draft-plan vorher
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/miss-draft-plan.ts draft /tmp/oly-draft-plan nachher
 *   npx tsx scripts/miss-draft-plan.ts vergleich /tmp/oly-draft-plan
 * "vorher" = derselbe Stand ohne den Stempel `seasonState.kiDraftPlan`.
 */
import { loadEnvConfig } from "@next/env";
import fs from "node:fs";
import path from "node:path";

loadEnvConfig(process.cwd());

import { gmReserveC } from "@/lib/ai/gm-reserve";
import { eigenerSpielerView } from "@/lib/ai/organic-squad/draft-adapter";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

type TeamZeile = {
  team: string;
  liga: string;
  kader: number;
  startKasse: number;
  abloese: number;
  gehalt: number;
  kasse: number;
  frei: number;
  gebaeude: number;
  staerke: number;
  schwach: number;
  schwachIn: string[];
  nullBesetzt: number;
};

function datei(ordner: string, name: string): string {
  return path.join(ordner, name);
}

function kopiere(von: string, nach: string): void {
  for (const endung of ["", "-wal", "-shm"]) {
    fs.rmSync(nach + endung, { force: true });
    if (fs.existsSync(von + endung)) fs.copyFileSync(von + endung, nach + endung);
  }
}

function anlegen(ordner: string): void {
  fs.mkdirSync(ordner, { recursive: true });
  const db = datei(ordner, "basis.sqlite");
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(db + endung, { force: true });
  process.env.OLY_APP_SQLITE_PATH = db;
  const persistence = createPersistenceService();
  const input: NewGameSetupInput = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Draftplan-Messung" };
  const preview = previewNewGameSetup(input);
  const ergebnis = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence);
  fs.writeFileSync(datei(ordner, "basis.json"), JSON.stringify({ saveId: ergebnis.save.saveId, seasonId: ergebnis.preview.seasonSetup.seasonId }));
  console.log("angelegt", ergebnis.save.saveId);
}

function auswerten(gameState: GameState, startKasse: Map<string, number>): TeamZeile[] {
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  const ligaVon = gameState.seasonState.leagueByTeamId ?? {};
  const werte = gameState.teams.map((team) => {
    const kader = gameState.rosters.filter((r) => r.teamId === team.teamId);
    const sichten = kader.map((r) => eigenerSpielerView(gameState, team.teamId, spieler.get(r.playerId)!));
    const jeDisziplin = new Map<string, number>();
    let nullBesetzt = 0;
    for (const disziplin of gameState.disciplines) {
      const plaetze = disziplin.playerCount ?? 4;
      const beste = sichten.map((s) => s.disciplineRatings[disziplin.id] ?? 0).sort((a, b) => b - a).slice(0, plaetze);
      jeDisziplin.set(disziplin.id, beste.reduce((s, w) => s + w, 0) / plaetze);
      if (!sichten.some((s) => (s.disciplineRatings[disziplin.id] ?? 0) > 60)) nullBesetzt += 1;
    }
    return { team, kader, jeDisziplin, nullBesetzt };
  });
  return werte.map((eintrag) => {
    const liga = String(ligaVon[eintrag.team.teamId] ?? "1");
    const gegner = werte.filter((w) => String(ligaVon[w.team.teamId] ?? "1") === liga);
    const schwachIn = gameState.disciplines
      .filter((d) => gegner.filter((g) => g.jeDisziplin.get(d.id)! > eintrag.jeDisziplin.get(d.id)!).length >= Math.floor(gegner.length * 0.75))
      .map((d) => d.id);
    const start = startKasse.get(eintrag.team.teamId) ?? 0;
    const zugaenge = (gameState.transferHistory ?? []).filter((t) => t.toTeamId === eintrag.team.teamId);
    const gebaeude = Object.values(getTeamFacilityState(gameState, eintrag.team.teamId).facilities).reduce((s, f) => s + (f?.level ?? 0), 0);
    const gehalt = eintrag.kader.reduce((s, r) => s + (r.salary ?? 0), 0);
    // Frei = Kasse minus Rücklage minus der Teil der Gehälter über den festen Einnahmen (den die Kasse in der Saison zahlt).
    const ruecklage = gmReserveC(getTeamGeneralManager(gameState, eintrag.team.teamId)?.profile?.archetype ?? null, gameState.teamIdentities.find((i) => i.teamId === eintrag.team.teamId)?.finances);
    const frei = Math.max(0, (eintrag.team.cash ?? 0) - ruecklage - Math.max(0, gehalt - festeEinnahmenFuer(gameState, eintrag.team.teamId)));
    return {
      team: eintrag.team.shortCode ?? eintrag.team.teamId,
      liga,
      kader: eintrag.kader.length,
      startKasse: start,
      abloese: zugaenge.reduce((s, t) => s + (t.fee ?? 0), 0),
      gehalt,
      frei,
      kasse: eintrag.team.cash ?? 0,
      gebaeude,
      staerke: [...eintrag.jeDisziplin.values()].reduce((a, b) => a + b, 0) / eintrag.jeDisziplin.size,
      schwach: schwachIn.length,
      schwachIn,
      nullBesetzt: eintrag.nullBesetzt,
    };
  });
}

async function draft(ordner: string, variante: "vorher" | "nachher"): Promise<void> {
  const { saveId, seasonId } = JSON.parse(fs.readFileSync(datei(ordner, "basis.json"), "utf8")) as { saveId: string; seasonId: string };
  const db = datei(ordner, `${variante}.sqlite`);
  kopiere(datei(ordner, "basis.sqlite"), db);
  process.env.OLY_APP_SQLITE_PATH = db;
  if (variante === "vorher") process.env.OLY_KI_DRAFT_PLAN = "alt-sofort";
  const persistence = createPersistenceService();
  const vorher = persistence.getSaveById(saveId)!.gameState;
  const startKasse = new Map(vorher.teams.map((t) => [t.teamId, t.cash ?? 0]));
  const uhr = Date.now();
  kickoffLeagueSetupDraft({ persistence, saveId, seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
  for (;;) {
    const status = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (status === "ready" || status === "failed") {
      console.log("Draft", status, `${Math.round((Date.now() - uhr) / 1000)} s`);
      break;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  const gameState = persistence.getSaveById(saveId)!.gameState;
  fs.writeFileSync(datei(ordner, `${variante}.json`), JSON.stringify(auswerten(gameState, startKasse)));
}

const mittel = (werte: number[]) => (werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0);
const zahl = (w: number, stellen = 1) => w.toFixed(stellen).replace(".", ",");

function vergleich(ordner: string): void {
  const lies = (v: string) => JSON.parse(fs.readFileSync(datei(ordner, `${v}.json`), "utf8")) as TeamZeile[];
  const vorher = lies("vorher");
  const nachher = lies("nachher");
  const kennzahlen: Array<[string, (z: TeamZeile[]) => string]> = [
    ["Ausgegeben vom Startgeld (Ablöse), Mittel", (z) => `${zahl(100 * mittel(z.map((t) => t.abloese / Math.max(1, t.startKasse))), 0)} %`],
    ["Kasse nach Draft, Mittel (C)", (z) => zahl(mittel(z.map((t) => t.kasse)))],
    ["Kasse nach Draft, Summe (C)", (z) => zahl(z.reduce((s, t) => s + t.kasse, 0), 0)],
    ["Ungenutzt über Rücklage und Gehaltslücke, Summe (C)", (z) => zahl(z.reduce((s, t) => s + t.frei, 0), 0)],
    ["Gehalt je Klub, Mittel (C)", (z) => zahl(mittel(z.map((t) => t.gehalt)))],
    ["Kader, Mittel (kleinster)", (z) => `${zahl(mittel(z.map((t) => t.kader)))} (${Math.min(...z.map((t) => t.kader))})`],
    ["Gebäudestufen, Summe", (z) => String(z.reduce((s, t) => s + t.gebaeude, 0))],
    ["Stärke je Disziplin (beste k), Mittel", (z) => zahl(mittel(z.map((t) => t.staerke)))],
    ["Disziplinen ohne soliden Spieler, Mittel (max)", (z) => `${zahl(mittel(z.map((t) => t.nullBesetzt)))} (${Math.max(...z.map((t) => t.nullBesetzt))})`],
    ["Schwächen je Klub (Rang 16–20), höchster Wert", (z) => String(Math.max(...z.map((t) => t.schwach)))],
    ["Klubs mit 8 oder mehr Schwächen", (z) => String(z.filter((t) => t.schwach >= 8).length)],
    ["Klubs mit 12 oder mehr Schwächen", (z) => String(z.filter((t) => t.schwach >= 12).length)],
    ["Schwächen je Klub, Streuung (Standardabweichung)", (z) => {
      const m = mittel(z.map((t) => t.schwach));
      return zahl(Math.sqrt(mittel(z.map((t) => (t.schwach - m) ** 2))));
    }],
  ];
  for (const liga of [...new Set(vorher.map((t) => t.liga))].sort()) {
    console.log(`\n### Liga ${liga}\n\n| Kennzahl | vorher | nachher |\n|---|---|---|`);
    for (const [name, f] of kennzahlen) console.log(`| ${name} | ${f(vorher.filter((t) => t.liga === liga))} | ${f(nachher.filter((t) => t.liga === liga))} |`);
  }
  console.log("\n### Je Klub\n\n| Klub | Liga | Schwächen | Stärke | Kader | Gehalt | Kasse | Ungenutzt |\n|---|---|---|---|---|---|---|---|");
  for (const a of [...vorher].sort((x, y) => x.liga.localeCompare(y.liga) || x.team.localeCompare(y.team))) {
    const b = nachher.find((t) => t.team === a.team)!;
    console.log(`| ${a.team} | ${a.liga} | ${a.schwach} → ${b.schwach} | ${zahl(a.staerke)} → ${zahl(b.staerke)} | ${a.kader} → ${b.kader} | ${zahl(a.gehalt)} → ${zahl(b.gehalt)} | ${zahl(a.kasse)} → ${zahl(b.kasse)} | ${zahl(a.frei)} → ${zahl(b.frei)} |`);
  }
}

async function main() {
  const [modus, ordner, variante] = process.argv.slice(2);
  if (!ordner) throw new Error("Aufruf: miss-draft-plan.ts anlegen|draft|vergleich <ordner> [vorher|nachher]");
  if (modus === "anlegen") anlegen(ordner);
  else if (modus === "draft") await draft(ordner, variante === "vorher" ? "vorher" : "nachher");
  else vergleich(ordner);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
