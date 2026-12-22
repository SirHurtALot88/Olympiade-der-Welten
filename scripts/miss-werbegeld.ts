/**
 * Werbegeld je Spieler und je Team an EINEM Spielstand, Kurve vom 22.11. gegen die Star-Kurve (22.12.). Nur lesen, keine Saisonlaeufe: die Marke
 * `werbeKurve` wird nur im Speicher gesetzt. Nutzung: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/miss-werbegeld.ts [--save <id>]
 */
import type { GameState } from "@/lib/data/olyDataTypes";

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { marketingTeamUebersicht } = await import("@/lib/marketing/marketing-team");
  const { resolveSeasonGuvPartsByTeam } = await import("@/lib/finance/season-guv-resolver");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const persistence = createPersistenceService();
  const i = process.argv.indexOf("--save");
  const save = i >= 0 ? persistence.getSaveById(process.argv[i + 1]!) : persistence.getActiveSave();
  const basis = save!.gameState;
  const stempel = basis.seasonState.marketingRegel!;

  for (const kurve of [undefined, "star"] as const) {
    // Ohne Marketing-Stand rechnet die Uebersicht mit den heutigen Werten, fuer beide Kurven gleich.
    const gs: GameState = { ...basis, seasonState: { ...basis.seasonState, marketingStand: null, marketingRegel: { ...stempel, werbeKurve: kurve } } };
    const uebersichten = gs.teams.map((t) => marketingTeamUebersicht(gs, t.teamId));
    const alle = uebersichten.flatMap((u) => u.zeilen).sort((a, b) => b.rating - a.rating);
    const n = alle.length;
    const gruppe = (name: string, von: number, bis: number) => {
      const l = alle.slice(von, bis);
      const m = (f: (z: (typeof alle)[number]) => number) => l.reduce((s, z) => s + f(z), 0) / Math.max(1, l.length);
      console.log(`  ${name.padEnd(10)} Staerke ${m((z) => z.rating).toFixed(0)} | Werbegeld ${m((z) => z.ergebnis.werbegeld).toFixed(2)} | ans Team ${m((z) => z.ergebnis.ansTeam).toFixed(2)} | Gehalt ${m((z) => z.gehalt).toFixed(1)}`);
    };
    console.log(`\n=== ${kurve ? "Star-Kurve (Werbesatz nach KI/ausgewogen, Form nach letzten Spieltagen)" : "Kurve 22.11."} (${n} Kaderspieler, ${gs.teams.length} Teams) ===`);
    gruppe("Bester", 0, 1);
    gruppe("Top 10", 0, 10);
    gruppe("Top 10 %", 0, Math.round(n * 0.1));
    gruppe("Mitte 20 %", Math.round(n * 0.4), Math.round(n * 0.6));
    gruppe("Unten 25 %", Math.round(n * 0.75), n);
    const s = (f: (u: (typeof uebersichten)[number]) => number) => uebersichten.reduce((a, u) => a + f(u), 0);
    console.log(`  Liga: Werbegeld ${s((u) => u.werbegeld).toFixed(1)} | Team-Anteile ${s((u) => u.teamAnteile).toFixed(1)} | Teammarke ${s((u) => u.teammarke).toFixed(1)} | Kasse ${s((u) => u.ansKasse).toFixed(1)} | Bremse bei ${uebersichten.filter((u) => u.deckelGreift).length} Teams`);
    console.log(`  Spieler ohne Werbegeld ${alle.filter((z) => z.ergebnis.werbegeld < 0.05).length} | Moral-Zuschlag Summe ${alle.reduce((a, z) => a + z.ergebnis.moralZuschlag, 0)}`);
    console.log(`  Spieler-Werbung in % der Gehaltssumme: ${["liga1", "liga2"].map((liga) => { const l = uebersichten.filter((u) => getLeagueOf(gs, u.teamId) === liga); return `${liga} ${((100 * l.reduce((a, u) => a + u.teamAnteile, 0)) / l.reduce((a, u) => a + u.zeilen.reduce((b, z) => b + z.gehalt, 0), 0)).toFixed(1)} %`; }).join(", ")}`);
    const teile = resolveSeasonGuvPartsByTeam(gs) as unknown as Map<string, Record<string, number>>;
    for (const liga of ["liga1", "liga2"]) {
      const ids = gs.teams.map((t) => t.teamId).filter((id) => getLeagueOf(gs, id) === liga);
      if (!ids.length) continue;
      const m = (k: string) => ids.reduce((a, id) => a + Number(teile.get(id)?.[k] ?? 0), 0) / ids.length;
      const marketing = ids.map((id) => marketingTeamUebersicht(gs, id).ansKasse);
      console.log(`  ${liga}: Marketing je Team ${m("marketingCash").toFixed(1)} (${Math.min(...marketing).toFixed(1)} bis ${Math.max(...marketing).toFixed(1)}) | Sponsor ${m("sponsorCash").toFixed(1)} | Tickets ${m("ticketsCash").toFixed(1)}`);
    }
    const hoechste = [...alle].sort((a, b) => b.ergebnis.werbegeld - a.ergebnis.werbegeld).slice(0, 3);
    console.log(`  Werbegeld-Spitze: ${hoechste.map((z) => `${z.name} ${z.ergebnis.werbegeld.toFixed(1)} (ans Team ${z.ergebnis.ansTeam.toFixed(1)})`).join(", ")}`);
  }

  // Der Kauf-Tisch eines starken freien Spielers (Laufzeit 5, Standard-Klausel).
  const { marketingSpielerFuer } = await import("@/lib/marketing/marketing-kontext");
  const teamId = basis.teams.find((t) => t.teamId === "W-D")?.teamId ?? basis.teams[0]!.teamId;
  const imKader = new Set(basis.rosters.map((r) => r.playerId));
  const stars = basis.players.filter((p) => !imKader.has(p.id)).sort((a, b) => b.rating - a.rating).slice(0, 3);
  for (const p of stars) {
    const werte = [undefined, "star" as const].map((kurve) => {
      const gs: GameState = { ...basis, seasonState: { ...basis.seasonState, marketingStand: null, marketingRegel: { ...stempel, werbeKurve: kurve } } };
      const entry = { id: "x", teamId, playerId: p.id, salary: p.salaryDemand ?? 22, upkeep: 22, contractLength: 5 };
      const e = marketingSpielerFuer(gs, teamId, p, entry as never, 60, false);
      return `Werbegeld ${e.werbegeld.toFixed(1)}, ans Team ${e.ansTeam.toFixed(1)}`;
    });
    console.log(`Freier Star ${p.name} (Staerke ${p.rating.toFixed(0)}) bei ${teamId}: ${werte[0]}  ->  ${werte[1]}`);
  }
}

main().then(() => process.exit(0));
