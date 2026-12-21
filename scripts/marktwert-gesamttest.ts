/* eslint-disable no-console */
/**
 * GESAMTTEST NEUER MARKTWERT AM ECHTEN NEUEN SPIEL (21.12.): legt ueber den echten Anlegeweg ein Battle-Spiel an (Stempel `neu`), laesst den Admin-Runner Saisons spielen
 * (Draft, Spieltage, Transfers, Saisonwechsel) und misst nach jedem Schritt: Stempel, Buch, Marktwert gegen Leistungswert nach Alter, Kassen, Gehaelter, Kader.
 * Wegwerf-Datenbank, nichts geht an den Spielstand von Chris.
 *
 * Nutzung: npx tsx scripts/marktwert-gesamttest.ts [--saisons 1|2|5]
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/marktwert-gesamttest-${Date.now()}.sqlite`;

function arg(name: string, vorgabe: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? vorgabe) : vorgabe;
}

const SAISONS = Number(arg("--saisons", "1")) as 1 | 2 | 5;

async function main() {
  const { applyNewGameSetup, buildNewGameStateFromBaseline } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { startAdminSeasonSimulation, tickAdminSeasonSimulation } = await import("@/lib/admin/season-simulation-runner");
  const { marktwertFuer, marktwertBuchVon } = await import("@/lib/marktwert/marktwert-spielstand");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  type GS = import("@/lib/data/olyDataTypes").GameState;

  const persistence = createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-06-13T10:00:00.000Z" } as never;
  const vorschau = buildNewGameStateFromBaseline(eingabe);
  const angelegt = applyNewGameSetup({ ...(eingabe as object), confirmToken: vorschau.preview.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;

  const bericht = (titel: string, gs: GS) => {
    const ss = gs.seasonState as never as Record<string, { wechsel?: Array<{ format: string }>; ursprung?: string } | undefined>;
    const buch = marktwertBuchVon(gs);
    const kader = new Map<string, number>();
    for (const r of gs.rosters ?? []) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);
    const groessen = [...kader.values()];
    const kassen = gs.teams.map((t) => t.cash ?? 0);
    let lw = 0;
    let mw = 0;
    const band: Record<string, { lw: number; mw: number; n: number }> = {};
    let ohneAlter = 0;
    for (const p of gs.players) {
      const l = p.marketValue ?? 0;
      const m = marktwertFuer(gs, p);
      lw += l;
      mw += m;
      const a = alterVonSpieler(gs as never, p.id);
      if (a == null) {
        ohneAlter++;
        continue;
      }
      const b = a <= 20 ? "<=20" : a <= 23 ? "21-23" : a <= 26 ? "24-26" : a <= 29 ? "27-29" : a <= 32 ? "30-32" : a <= 35 ? "33-35" : "36+";
      (band[b] ??= { lw: 0, mw: 0, n: 0 });
      band[b].lw += l;
      band[b].mw += m;
      band[b].n++;
    }
    const gehalt = (gs.rosters ?? []).reduce((s, r) => s + (r.salary ?? 0), 0);
    console.log(`\n=== ${titel} (Saison ${gs.season.id}, Spieltag ${gs.seasonState.currentMatchdayId ?? "?"}) ===`);
    console.log(`Stempel: ligageld=${ss.ligageld?.wechsel?.at(-1)?.format} lohnKlassen=${ss.lohnKlassen?.wechsel?.at(-1)?.format} marktwertModell=${ss.marktwertModell?.wechsel?.at(-1)?.format}/${ss.marktwertModell?.ursprung}`);
    console.log(`Buch: ${buch ? `tag ${buch.tag}, ${Object.keys(buch.werte).length} Spieler, letzter ${buch.letzter}` : "keins"}`);
    console.log(`Kader: ${groessen.length} Teams, Schnitt ${(groessen.reduce((a, b) => a + b, 0) / Math.max(1, groessen.length)).toFixed(2)}, min ${Math.min(...groessen)}, max ${Math.max(...groessen)}`);
    console.log(`Kassen: Summe ${kassen.reduce((a, b) => a + b, 0).toFixed(0)}, min ${Math.min(...kassen).toFixed(1)}, max ${Math.max(...kassen).toFixed(1)}; Gehaltssumme Kader ${gehalt.toFixed(0)}`);
    console.log(`Marktwert/Leistungswert gesamt: ${(mw / lw).toFixed(3)} (ohne Alter: ${ohneAlter})`);
    console.log(Object.entries(band).map(([k, v]) => `${k} ${(v.mw / v.lw).toFixed(3)} (${v.n})`).join(" | "));
  };

  bericht("Nach dem Anlegen", persistence.getSaveById(saveId)!.gameState);

  let zustand = startAdminSeasonSimulation({ saveId, seasonCount: SAISONS, mode: "apply", fullChurnStress: false, injuriesTestMode: false }) as Awaited<ReturnType<typeof tickAdminSeasonSimulation>>;
  let letzteSaison = "";
  for (let tick = 1; tick <= 1500 && zustand && zustand.status === "running"; tick++) {
    zustand = await tickAdminSeasonSimulation(zustand.runId);
    if (tick % 25 === 0) console.log(`tick ${tick} phase ${zustand?.activePhase} ${zustand?.progressPct}%`);
    const gs = persistence.getSaveById(saveId)!.gameState;
    const marke = `${gs.season.id}`;
    if (zustand?.activePhase === "matchday_advance" && marke !== letzteSaison && (gs.seasonState.matchdayResults?.length ?? 0) % 10 === 0 && (gs.seasonState.matchdayResults?.length ?? 0) > 0) {
      // Zwischenstand je 10 Spieltage
      bericht(`Zwischenstand ${gs.seasonState.matchdayResults?.length} Spieltage`, gs);
    }
  }
  console.log(`\nRunner: ${zustand?.status}, Phase ${zustand?.activePhase}, Probleme: ${zustand?.issues.length ?? 0}`);
  for (const i of (zustand?.issues ?? []).slice(0, 15)) console.log(`  [${i.level}] ${i.code} ${i.message}`);
  bericht("Ende", persistence.getSaveById(saveId)!.gameState);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
