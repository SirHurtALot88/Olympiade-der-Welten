
/**
 * MESSUNG LIGA 2 GEHALT (21.12.): legt ueber den echten Anlegeweg ein Battle-Spiel an, laesst den Admin-Runner Draft und eine Saison (10 Spieltage inkl. Mittelfenster) spielen und haelt je Liga fest:
 * Kader, Gehaltssumme gegen nachhaltige Einnahmen, Gehaltsverteilung der Spieler, Gehalt je Marktwert-Klasse, wer seit dem letzten Messpunkt neu im Kader ist (Ø Marktwert/Gehalt, wie viele unter 2 C),
 * dazu die freien Spieler nach Marktwert-Klasse mit ihrer Forderung an einen Liga-2-Klub. Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 *
 * Nutzung: npx tsx scripts/miss-liga2-gehalt.ts [--bis-spieltag 99]
 * Im Container braucht der Arena-Vorlauf `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`. Laufzeit etwa 12 Minuten.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/miss-liga2-gehalt-${Date.now()}-${process.pid}.sqlite`;

function arg(name: string, vorgabe: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? vorgabe) : vorgabe;
}

const BIS = Number(arg("--bis-spieltag", "10"));

async function main() {
  const { applyNewGameSetup, buildNewGameStateFromBaseline } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { startAdminSeasonSimulation, tickAdminSeasonSimulation } = await import("@/lib/admin/season-simulation-runner");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { nachhaltigeEinnahmenFuer } = await import("@/lib/finance/gehalt-nach-einnahmen");
  type GS = import("@/lib/data/olyDataTypes").GameState;

  const persistence = createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-06-13T10:00:00.000Z" } as never;
  const vorschau = buildNewGameStateFromBaseline(eingabe);
  const angelegt = applyNewGameSetup({ ...(eingabe as object), confirmToken: vorschau.preview.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;
  const { applyGameModeOwnership } = await import("@/lib/foundation/team-control-settings");
  const { chooseSponsorOfferForAiTeams } = await import("@/lib/sponsor/sponsor-offer-service");
  persistence.saveSingleplayerState(
    saveId,
    chooseSponsorOfferForAiTeams(applyGameModeOwnership(persistence.getSaveById(saveId)!.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] })),
  );

  const { forderungenFuer } = await import("@/lib/contracts/selbstangebot-spielstand");
  const { schattenSpielerIds } = await import("@/lib/schatten/schatten-spielstand");
  let notwege = 0;
  const warnAlt = console.warn;
  console.warn = (...a: unknown[]) => { if (String(a[0]).includes("NOTWEG")) notwege += 1; else warnAlt(...a); };
  const klassen = [[0, 2], [2, 5], [5, 10], [10, 15], [15, 1e9]] as const;
  const mwKlassen = [[0, 12], [12, 20], [20, 30], [30, 40], [40, 1e9]] as const;
  let vorher = new Map<string, string>();
  const bericht = (titel: string, gs: GS) => {
    const spieler = new Map(gs.players.map((p) => [p.id, p] as const));
    const ids = gs.teams.map((t) => t.teamId);
    console.log(`\n=== ${titel} (Spieltage gewertet: ${gs.seasonState.matchdayResults?.length ?? 0}) NOTWEGE bisher: ${notwege} ===`);
    const jetzt = new Map(gs.rosters.map((r) => [r.playerId, r.teamId] as const));
    for (const liga of ["liga1", "liga2"] as const) {
      const teamIds = ids.filter((id) => getLeagueOf(gs, id) === liga);
      const kader = gs.rosters.filter((r) => teamIds.includes(r.teamId));
      const sal = kader.map((r) => r.salary ?? 0);
      const e = teamIds.reduce((s, id) => s + nachhaltigeEinnahmenFuer(gs, id), 0) / teamIds.length;
      const summe = sal.reduce((s, x) => s + x, 0) / teamIds.length;
      const hist = klassen.map(([a, b]) => `${a}-${b > 1e8 ? "+" : b}: ${sal.filter((x) => x >= a && x < b).length}`).join(", ");
      const mwHist = mwKlassen.map(([a, b]) => {
        const k = kader.filter((r) => { const mw = spieler.get(r.playerId)?.marketValue ?? 0; return mw >= a && mw < b; });
        const g = k.reduce((s, r) => s + (r.salary ?? 0), 0) / Math.max(1, k.length);
        return `MW ${a}-${b > 1e8 ? "+" : b}: ${k.length} Sp. Gehalt Ø ${g.toFixed(1)}`;
      }).join(" | ");
      console.log(`${liga}: Kader Ø ${(kader.length / teamIds.length).toFixed(1)}, Gehalt Ø ${summe.toFixed(1)}, Einnahmen Ø ${e.toFixed(1)} (${((summe / e) * 100).toFixed(0)} %)`);
      console.log(`  Gehaltsverteilung Spieler: ${hist}`);
      console.log(`  je MW-Klasse: ${mwHist}`);
      if (vorher.size) {
        const neu = kader.filter((r) => vorher.get(r.playerId) !== r.teamId);
        const neuSal = neu.map((r) => r.salary ?? 0);
        const mwNeu = neu.map((r) => spieler.get(r.playerId)?.marketValue ?? 0);
        const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
        console.log(`  seit letztem Messpunkt neu im Kader: ${neu.length} (Ø MW ${avg(mwNeu).toFixed(1)}, Ø Gehalt ${avg(neuSal).toFixed(1)}, unter 2 C: ${neuSal.filter((x) => x < 2).length}, MW>=40: ${mwNeu.filter((x) => x >= 40).length})`);
      }
    }
    // Freie: Forderung an einen Liga-2-Klub nach MW-Klasse
    const ausland = schattenSpielerIds(gs);
    const frei = gs.players.filter((p) => !jetzt.has(p.id) && !ausland.has(p.id) && (p.marketValue ?? 0) > 0);
    const l2 = ids.find((id) => getLeagueOf(gs, id) === "liga2")!;
    const zeilen = mwKlassen.map(([a, b]) => {
      const k = frei.filter((p) => (p.marketValue ?? 0) >= a && (p.marketValue ?? 0) < b);
      const f = k.map((p) => forderungenFuer(gs, p, l2)?.jetzt ?? NaN).filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
      const med = f.length ? f[Math.floor(f.length / 2)]! : NaN;
      return `MW ${a}-${b > 1e8 ? "+" : b}: ${k.length} frei, Forderung Median ${med.toFixed(1)}, unter 2 C: ${f.filter((x) => x < 2).length}, unter 4 C: ${f.filter((x) => x < 4).length}`;
    });
    console.log(`Freie (ohne Ausland) und Forderung an Liga-2-Klub ${l2}:\n  ${zeilen.join("\n  ")}`);
    vorher = new Map(jetzt);
  };

  bericht("Nach dem Anlegen", persistence.getSaveById(saveId)!.gameState);
  let zustand = startAdminSeasonSimulation({ saveId, seasonCount: 1, mode: "apply", fullChurnStress: false, injuriesTestMode: false }) as Awaited<ReturnType<typeof tickAdminSeasonSimulation>>;
  const gemeldet = new Set<number>();
  for (let tick = 1; tick <= 4000 && zustand && zustand.status === "running"; tick++) {
    zustand = await tickAdminSeasonSimulation(zustand.runId);
    const gs = persistence.getSaveById(saveId)!.gameState;
    const n = gs.seasonState.matchdayResults?.length ?? 0;
    if ((n === 0 && tick === 1) || ([10, 11, 13, 17].includes(n) && !gemeldet.has(n))) {
      gemeldet.add(n);
      bericht(`Nach Tick ${tick} / Spieltag ${n}`, gs);
    }
    if (n >= BIS) break;
  }
  bericht(`Nach ${BIS} Spieltagen`, persistence.getSaveById(saveId)!.gameState);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
