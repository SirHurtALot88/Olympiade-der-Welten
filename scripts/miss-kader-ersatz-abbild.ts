/**
 * MESSUNG KADER_ERSATZ am Abbild (29.12.), schreibt nichts. Rechnet die Draft-Laufzeiten eines Spielstands zum Draft-Stand (`…--0-start`) mit und ohne
 * Regel neu und gibt je Klub den größten Anteil des Kaderwerts aus, der in derselben Saison endet.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-kader-ersatz-abbild.ts   (immer auf eine KOPIE zeigen)
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { vergibDraftLaufzeiten } from "@/lib/draft/draft-laufzeit-nachlauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const save = createPersistenceService().getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const basis = save.gameState;
const wert = new Map(basis.players.map((p) => [p.id, p.marketValue ?? p.displayMarketValue ?? 0]));
const FOKUS = ["M-M", "V-V", "W-D", "H-T", "T-G", "D-P", "P-I", "C-D"];

function rechne(regel: "alt" | "neu"): Map<string, number> {
  const stempel = { seasonId: basis.season.id, ursprung: "neu" as const, wechsel: [{ ab: null, format: regel }] };
  const gs: GameState = {
    ...basis,
    rosters: basis.rosters.map((r) => {
      const kopie = { ...r, contractLength: 1 };
      delete kopie.contractEndSeasonNumber;
      return kopie;
    }),
    seasonState: { ...basis.seasonState, kaderErsatz: stempel, ligaDraft: basis.seasonState.ligaDraft ? { ...basis.seasonState.ligaDraft, laufzeitenVergeben: false } : undefined },
  };
  const neu = vergibDraftLaufzeiten(gs);
  const jeTeam = new Map<string, number>();
  for (const team of neu.teams) {
    const kader = neu.rosters.filter((r) => r.teamId === team.teamId);
    const gesamt = kader.reduce((s, r) => s + (wert.get(r.playerId) ?? 0), 0);
    if (!gesamt) continue;
    const jeEnde = new Map<number, number>();
    for (const r of kader) jeEnde.set(r.contractLength, (jeEnde.get(r.contractLength) ?? 0) + (wert.get(r.playerId) ?? 0));
    jeTeam.set(team.teamId, Math.max(...jeEnde.values()) / gesamt);
  }
  return jeTeam;
}

for (const regel of ["alt", "neu"] as const) {
  const m = rechne(regel);
  const w = [...m.values()].sort((a, b) => a - b);
  console.log(
    `${regel}: größtes Endjahr je Klub Median ${(w[Math.floor(w.length / 2)]! * 100).toFixed(0)} %, Spitze ${(w[w.length - 1]! * 100).toFixed(0)} %, über 33 %: ${w.filter((x) => x > 0.334).length}/${w.length}, über 45 %: ${w.filter((x) => x > 0.45).length}`,
  );
  console.log("   " + FOKUS.filter((f) => m.has(f)).map((f) => `${f} ${(m.get(f)! * 100).toFixed(0)}`).join(" · "));
}
