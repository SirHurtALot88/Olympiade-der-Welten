/* eslint-disable no-console */
/**
 * MESSUNG VORSTAND GEHALT NACH EINNAHMEN (21.12., Stempel `vorstandGehaltBasis`): legt ueber den echten Anlegeweg ein Battle-Spiel an, laesst den Admin-Runner Draft und die ersten
 * Spieltage spielen und haelt je Liga fest: Kadergroesse (Ø, Teams unter 12), Gehaltssumme, nachhaltige Einnahmen, Gehaltstopf des Vorstands (gesamt) und sein Verhaeltnis zu den Einnahmen,
 * dazu die freien Stars (Marktwert >= 40) und wie lange sie frei bleiben. Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 *
 * Nutzung: OLY_VORSTAND_GEHALT_BASIS=alt|neu npx tsx scripts/miss-vorstand-gehalt.ts [--bis-spieltag 10]
 * Im Container braucht der Arena-Vorlauf `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/miss-vorstand-gehalt-${Date.now()}-${process.pid}.sqlite`;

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
  const { berechneVorstandBudgetStand } = await import("@/lib/finance/vorstand-budgetfreigabe");
  const { festeEinnahmenFuer, planbareEinnahmenFuer } = await import("@/lib/finance/gehalt-nach-einnahmen");
  const { vorstandGehaltBasisFuer } = await import("@/lib/resolve/vorstand-gehalt-basis");
  const { resolveSeasonGuvPartsByTeam } = await import("@/lib/finance/season-guv-resolver");
  const { buildSeasonGuv } = await import("@/lib/finance/season-end-guv");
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

  const { NETZ_DISZIPLIN_IDS, eignungVon } = await import("@/lib/foundation/disziplin-netz-modell");
  const { schattenSpielerIds } = await import("@/lib/schatten/schatten-spielstand");
  // POOL-MESSUNG (Chris 21.12.): starke Vertragslose (beste Eignung >= 70 bzw. >= 80, Hockey >= 70 wie im Screenshot) nach dem Draft, wer sie spaeter holt (Ausland oder unsere Liga), wie viele frei bleiben.
  const besteEignung = (p: GS["players"][number]) => Math.max(0, ...NETZ_DISZIPLIN_IDS.map((d) => eignungVon(p, d) ?? 0));
  let poolStart: { ids70: Set<string>; ids80: Set<string>; idsHockey70: Set<string> } | null = null;
  const poolBericht = (gs: GS, label: string) => {
    const unsere = new Map(gs.rosters.map((r) => [r.playerId, r.teamId] as const));
    const ausland = schattenSpielerIds(gs);
    const frei = (gs.players ?? []).filter((p) => !unsere.has(p.id) && !ausland.has(p.id));
    const f70 = new Set(frei.filter((p) => besteEignung(p) >= 70).map((p) => p.id));
    const f80 = new Set(frei.filter((p) => besteEignung(p) >= 80).map((p) => p.id));
    const fH = new Set(frei.filter((p) => (eignungVon(p, "hockey") ?? 0) >= 70).map((p) => p.id));
    if (!poolStart) {
      poolStart = { ids70: f70, ids80: f80, idsHockey70: fH };
      console.log(`POOL ${label}: frei mit Eignung >= 70 (beste Disziplin): ${f70.size}, >= 80: ${f80.size}, Hockey >= 70: ${fH.size} (Ausland-Spieler gesamt: ${ausland.size})`);
      return;
    }
    const wo = (ids: Set<string>) => {
      let uns = 0, aus = 0, fr = 0, unsL1 = 0;
      for (const id of ids) {
        const team = unsere.get(id);
        if (team) { uns += 1; if (getLeagueOf(gs, team) === "liga1") unsL1 += 1; }
        else if (ausland.has(id)) aus += 1;
        else fr += 1;
      }
      return `von ${ids.size}: Ausland ${aus}, unsere Liga ${uns} (davon Liga 1: ${unsL1}), noch frei ${fr}`;
    };
    console.log(`POOL ${label}: Eignung >= 70 (nach Draft frei) ${wo(poolStart.ids70)}`);
    console.log(`POOL ${label}: Eignung >= 80 ${wo(poolStart.ids80)}`);
    console.log(`POOL ${label}: Hockey >= 70 ${wo(poolStart.idsHockey70)}`);
  };
  const starsFrei = new Map<string, number>();
  const bericht = (titel: string, gs: GS, spieltag: number) => {
    const ids = gs.teams.map((t) => t.teamId);
    const vergeben = new Set(gs.rosters.map((r) => r.playerId));
    // PUFFER-PRUEFUNG (Chris 21.12.): deckt der Puffer (Fans/Tickets, Marketing, Medaillen, Farb-Anteil) Gebaeude-Unterhalt und Zinsen? GuV = Saison-GuV (Hochrechnung bis Saisonende).
    const teile = resolveSeasonGuvPartsByTeam(gs);
    console.log(`\n=== ${titel} (Spieltage gewertet: ${gs.seasonState.matchdayResults?.length ?? 0}; Regel ${vorstandGehaltBasisFuer(gs)}) ===`);
    for (const liga of ["liga1", "liga2"] as const) {
      const teamIds = ids.filter((id) => getLeagueOf(gs, id) === liga);
      const zeilen = teamIds.map((id) => {
        const kader = gs.rosters.filter((r) => r.teamId === id);
        const summe = kader.reduce((s, r) => s + (r.salary ?? 0), 0);
        const stand = berechneVorstandBudgetStand(gs, id);
        return { n: kader.length, summe, einnahmen: festeEinnahmenFuer(gs, id), alle: planbareEinnahmenFuer(gs, id), topf: stand.gehalt.gesamt - (stand.kaderpflicht.zuschlagGehalt ?? 0), kp: stand.kaderpflicht.zuschlagGehalt ?? 0, frei: stand.gehalt.frei, gedeckelt: stand.gedeckelt, puffer: planbareEinnahmenFuer(gs, id) - festeEinnahmenFuer(gs, id), unterhalt: teile.get(id)?.facilityUpkeep ?? 0, zins: teile.get(id)?.loanInterest ?? 0, guv: teile.get(id) ? buildSeasonGuv(teile.get(id)!).guv : 0, minus: (teile.get(id) ? buildSeasonGuv(teile.get(id)!).guv : 0) < 0 };
      });
      const m = (f: (z: (typeof zeilen)[number]) => number) => zeilen.reduce((s, z) => s + f(z), 0) / Math.max(1, zeilen.length);
      const unter12 = zeilen.filter((z) => z.n < 12).length;
      const minN = Math.min(...zeilen.map((z) => z.n));
      const e = m((z) => z.einnahmen);
      const eAlle = m((z) => z.alle);
      console.log(
        `${liga}: Kader Ø ${m((z) => z.n).toFixed(1)} (min ${minN}, unter 12: ${unter12}/${zeilen.length}) | Gehaltssumme Ø ${m((z) => z.summe).toFixed(1)} | feste Einnahmen Ø ${e.toFixed(1)} (alle planbaren ${eAlle.toFixed(1)}, fest = ${((e / Math.max(0.1, eAlle)) * 100).toFixed(0)} %) | Gehaltstopf ohne Kaderpflicht Ø ${m((z) => z.topf).toFixed(1)} (Kaderpflicht-Zuschlag Ø ${m((z) => z.kp).toFixed(1)}) (${((m((z) => z.topf) / Math.max(0.1, e)) * 100).toFixed(0)} % der festen, ${((m((z) => z.topf) / Math.max(0.1, eAlle)) * 100).toFixed(0)} % aller) | Gehalt/fest ${((m((z) => z.summe) / Math.max(0.1, e)) * 100).toFixed(0)} %, Gehalt/alle ${((m((z) => z.summe) / Math.max(0.1, eAlle)) * 100).toFixed(0)} % | noch frei im Topf Ø ${m((z) => z.frei).toFixed(1)} | gedeckelt ${zeilen.filter((z) => z.gedeckelt).length}/${zeilen.length}`,
      );
      console.log(`   PUFFER ${liga}: Puffer Ø ${m((z) => z.puffer).toFixed(1)} | Unterhalt Ø ${m((z) => z.unterhalt).toFixed(1)} + Zinsen Ø ${m((z) => z.zins).toFixed(1)} = ${m((z) => z.unterhalt + z.zins).toFixed(1)} | Puffer deckt es: ${zeilen.filter((z) => z.puffer >= z.unterhalt + z.zins).length}/${zeilen.length} Teams | GuV Ø ${m((z) => z.guv).toFixed(1)} (Minus bei ${zeilen.filter((z) => z.minus).length}/${zeilen.length} Teams, schlechtestes ${Math.min(...zeilen.map((z) => z.guv)).toFixed(1)})`);
    }
    poolBericht(gs, titel);
    const stars = (gs.players ?? []).filter((p) => !vergeben.has(p.id) && (p.marketValue ?? 0) >= 40);
    for (const p of stars) if (!starsFrei.has(p.id)) starsFrei.set(p.id, spieltag);
    const nochFrei = stars.length;
    const lang = stars.filter((p) => spieltag - (starsFrei.get(p.id) ?? spieltag) >= 1).length;
    console.log(`Freie Stars (MW >= 40): ${nochFrei}, davon schon beim frueheren Messpunkt frei: ${lang}`);
  };

  poolStart = null;
  bericht("Nach dem Anlegen", persistence.getSaveById(saveId)!.gameState, 0);
  poolStart = null;
  let zustand = startAdminSeasonSimulation({ saveId, seasonCount: 1, mode: "apply", fullChurnStress: false, injuriesTestMode: false }) as Awaited<ReturnType<typeof tickAdminSeasonSimulation>>;
  let letzter = -1;
  for (let tick = 1; tick <= 4000 && zustand && zustand.status === "running"; tick++) {
    zustand = await tickAdminSeasonSimulation(zustand.runId);
    const gs = persistence.getSaveById(saveId)!.gameState;
    const n = gs.seasonState.matchdayResults?.length ?? 0;
    if ((n === 1 || n === 15) && n !== letzter) {
      letzter = n;
      bericht(`Nach Spieltag ${n}`, gs, n);
    }
    if (n >= BIS) break;
  }
  if (zustand) {
    console.log(`RUNNER: Status ${zustand.status}, Phase ${zustand.activePhase}, ${zustand.currentOperation}`);
    for (const l of zustand.logs.slice(-8)) console.log(`RUNNER-LOG: ${JSON.stringify(l).slice(0, 260)}`);
    for (const i of zustand.issues.slice(-5)) console.log(`RUNNER-ISSUE: ${JSON.stringify(i).slice(0, 260)}`);
  }
  bericht(`Nach ${BIS} Spieltagen`, persistence.getSaveById(saveId)!.gameState, BIS);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
