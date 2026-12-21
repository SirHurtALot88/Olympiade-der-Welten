/**
 * MESSUNG EINNAHMEN IM NEUEN SPIEL (21.12., Stempel `eigeneSponsoren`/`ligageld`): legt ueber den echten Anlegeweg ein Battle-Spiel an, laesst den Admin-Runner
 * Draft und die ersten Spieltage spielen und zerlegt dann die Einnahmen je Liga: Gesamt, TV-Gelder, Sponsor-Rest, Tickets, Marketing, Medaillen, Vorstandsziele, Gehalt.
 * Die Zahlen sind die Hochrechnung der Saison (Gebuchtes plus Erwartung, dieselbe Funktion wie GuV und Anzeige). Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 *
 * Nutzung: npx tsx scripts/miss-einnahmen-neues-spiel.ts [--bis-spieltag 10]
 * Vergleich alt/neu: einmal mit `OLY_EIGENE_SPONSOREN=alt` (alter Topf aus den Gehaeltern am Stichtag), einmal ohne. Der Weltfaktor wird je Spiel gewuerfelt: die Zeile "Faktor"
 * gehoert zur Zahl (Zahlen durch den Faktor teilen, wenn zwei Laeufe verglichen werden).
 * Im Container braucht der Arena-Vorlauf `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`; spaetestens ab Spieltag 11 haengt er dort.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/miss-einnahmen-${Date.now()}.sqlite`;

function arg(name: string, vorgabe: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? vorgabe) : vorgabe;
}

const BIS = Number(arg("--bis-spieltag", "10"));

async function main() {
  const { applyNewGameSetup, buildNewGameStateFromBaseline } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { startAdminSeasonSimulation, tickAdminSeasonSimulation } = await import("@/lib/admin/season-simulation-runner");
  const { resolveSeasonGuvPartsByTeam } = await import("@/lib/finance/season-guv-resolver");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { einnahmenFaktorFuer } = await import("@/lib/resolve/sponsor-regel");
  const { eigeneSponsorenFuer } = await import("@/lib/resolve/eigene-sponsoren");
  const { ligageldFuer } = await import("@/lib/resolve/ligageld");
  const { markeJeKlub } = await import("@/lib/sponsors/sponsor-topf-eingaben");
  type GS = import("@/lib/data/olyDataTypes").GameState;

  const persistence = createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-06-13T10:00:00.000Z" } as never;
  const vorschau = buildNewGameStateFromBaseline(eingabe);
  const angelegt = applyNewGameSetup({ ...(eingabe as object), confirmToken: vorschau.preview.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;

  // Sponsor-Rest (ohne TV-Geld) je Klub mit den Zutaten der Marke, je Liga absteigend (Spitze, Mitte, Ende). Nur mit --klubs.
  const klubTabelle = (gs: GS, teile: ReturnType<typeof resolveSeasonGuvPartsByTeam>) => {
    const marke = markeJeKlub(gs);
    for (const liga of ["liga1", "liga2"] as const) {
      const zeilen = gs.teams
        .filter((t) => getLeagueOf(gs, t.teamId) === liga)
        .map((t) => {
          const p = teile.get(t.teamId) as unknown as Record<string, number | null | undefined>;
          const m = marke[t.teamId]!;
          const grund = (gs.seasonState.sponsorRegel as { eingefroren?: { teams: Record<string, { grundbetrag: number }> } } | undefined)?.eingefroren?.teams?.[t.teamId]?.grundbetrag ?? 0;
          return { name: t.name ?? t.teamId, rest: Number(p?.sponsorCash ?? 0) - Number(p?.tvGeldCash ?? 0), grund, ...m };
        })
        .sort((a, b) => b.rest - a.rest);
      const mitteln = zeilen.reduce((s, z) => s + z.rest, 0) / Math.max(1, zeilen.length);
      const nachGrund = [...zeilen].sort((a, b) => b.grund - a.grund);
      const grundMittel = zeilen.reduce((s, z) => s + z.grund, 0) / Math.max(1, zeilen.length);
      console.log(`  ${liga}: Sponsor-Rest je Klub (Mittel ${mitteln.toFixed(1)}, Platz 1 gegen letzter ${(zeilen[0]!.rest / Math.max(0.1, zeilen[zeilen.length - 1]!.rest)).toFixed(2)}); Grundbetrag Mittel ${grundMittel.toFixed(1)}, Spitze ${nachGrund[0]!.grund.toFixed(1)}, Ende ${nachGrund[nachGrund.length - 1]!.grund.toFixed(1)} (${(nachGrund[0]!.grund / Math.max(0.1, nachGrund[nachGrund.length - 1]!.grund)).toFixed(2)})`);
      for (const z of zeilen) console.log(`    ${String(z.name).padEnd(24)} ${z.rest.toFixed(1).padStart(6)} Grund ${z.grund.toFixed(1).padStart(5)} | Ruf ${z.ruf.toFixed(0).padStart(3)} Fans ${z.fans.toFixed(0).padStart(6)} Stars ${z.stars.toFixed(0).padStart(4)} Beliebtheit ${z.beliebtheit.toFixed(1)}`);
    }
  };

  const bericht = (titel: string, gs: GS) => {
    const teile = resolveSeasonGuvPartsByTeam(gs);
    const kader = new Map<string, number>();
    for (const r of gs.rosters ?? []) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);
    const mittel = (liga: "liga1" | "liga2", f: (id: string, p: Record<string, number | null | undefined>) => number) => {
      const ids = gs.teams.map((t) => t.teamId).filter((id) => getLeagueOf(gs, id) === liga);
      return ids.reduce((s, id) => s + f(id, teile.get(id) as never), 0) / Math.max(1, ids.length);
    };
    console.log(`\n=== ${titel} (Spieltage gewertet: ${gs.seasonState.matchdayResults?.length ?? 0}) ===`);
    console.log(`Stempel: ligageld=${ligageldFuer(gs)} eigeneSponsoren=${eigeneSponsorenFuer(gs)} Faktor(Welt)=${einnahmenFaktorFuer(gs).toFixed(3)}`);
    for (const liga of ["liga1", "liga2"] as const) {
      const n = (p: Record<string, number | null | undefined>, k: string) => Number(p?.[k] ?? 0);
      const tv = mittel(liga, (_i, p) => n(p, "tvGeldCash"));
      const sponsorGesamt = mittel(liga, (_i, p) => n(p, "sponsorCash"));
      const tickets = mittel(liga, (_i, p) => n(p, "ticketsCash"));
      const marketing = mittel(liga, (_i, p) => n(p, "marketingCash"));
      const medaillen = mittel(liga, (_i, p) => n(p, "medaillenCash"));
      const ziele = mittel(liga, (_i, p) => Math.max(0, n(p, "objectiveCashDelta")));
      const gebaeude = mittel(liga, (_i, p) => n(p, "facilityIncome"));
      const gehalt = mittel(liga, (_i, p) => n(p, "salaryTotal"));
      const einnahmen = sponsorGesamt + tickets + marketing + medaillen + ziele + gebaeude;
      const kaderN = mittel(liga, (id) => kader.get(id) ?? 0);
      console.log(
        `${liga}: Einnahmen ${einnahmen.toFixed(1)} | TV ${tv.toFixed(1)} | Sponsor-Rest ${(sponsorGesamt - tv).toFixed(1)} | Tickets ${tickets.toFixed(1)} | Marketing ${marketing.toFixed(1)} | Medaillen ${medaillen.toFixed(1)} | Ziele ${ziele.toFixed(1)} | Gehalt ${gehalt.toFixed(1)} (${((gehalt / Math.max(0.1, einnahmen)) * 100).toFixed(0)} %) | Kader ${kaderN.toFixed(1)}`,
      );
    }
    if (process.argv.includes("--klubs")) klubTabelle(gs, teile);
    const sp = gs.seasonState.sponsorRegel as { eingefroren?: { faktor: number; betriebsteil: number; topf: number; hauptTopf: number } } | undefined;
    if (sp?.eingefroren) console.log(`Summe Grundbetraege ${Object.values((sp.eingefroren as unknown as { teams: Record<string, { grundbetrag: number }> }).teams).reduce((a, t) => a + t.grundbetrag, 0).toFixed(1)}`);
    if (sp?.eingefroren) console.log(`Topf eingefroren: Faktor ${sp.eingefroren.faktor.toFixed(3)}, Betriebsteil ${sp.eingefroren.betriebsteil.toFixed(0)}, Topf ${sp.eingefroren.topf.toFixed(0)}, Hauptsponsor-Topf ${sp.eingefroren.hauptTopf.toFixed(0)}`);
  };

  bericht("Nach dem Anlegen", persistence.getSaveById(saveId)!.gameState);
  let zustand = startAdminSeasonSimulation({ saveId, seasonCount: 1, mode: "apply", fullChurnStress: false, injuriesTestMode: false }) as Awaited<ReturnType<typeof tickAdminSeasonSimulation>>;
  for (let tick = 1; tick <= 1500 && zustand && zustand.status === "running"; tick++) {
    zustand = await tickAdminSeasonSimulation(zustand.runId);
    const gs = persistence.getSaveById(saveId)!.gameState;
    if ((gs.seasonState.matchdayResults?.length ?? 0) >= BIS) break;
  }
  bericht(`Nach ${BIS} Spieltagen`, persistence.getSaveById(saveId)!.gameState);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
