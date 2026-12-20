/**
 * PROBE (20.12.): warum haben so viele Teams 0 C Transferbudget frei? Liest den Vorstandsstand je Team am Abbild, schreibt nichts.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/probe-vorstand-budget-null.ts
 */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const save = createPersistenceService().getActiveSave();
if (!save) { console.error("Kein Spielstand"); process.exit(2); }
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleVorstandFensterTopf } from "@/lib/resolve/vorstand-fenster-topf";
import { fensterTopfAktiv } from "@/lib/finance/vorstand-budgetfreigabe";
// --mitte: tut so, als stuende der Spielstand im Fenster zur Saisonmitte (Spieltag 10 gewertet, 11 steht an), Kasse bleibt wie sie ist.
let gs = save.gameState;
if (process.argv.includes("--mitte")) {
  const ids = gs.season.matchdayIds ?? [];
  const mitte = Math.floor(ids.length / 2);
  gs = stempleVorstandFensterTopf(stempleTransferMitte(gs));
  gs = { ...gs, gamePhase: "season_active", season: { ...gs.season, currentMatchday: mitte + 1 }, matchdayState: { ...gs.matchdayState, matchdayId: ids[mitte]!, status: "ready" as never } };
  console.log(`MITTE-FENSTER simuliert: Spieltag ${mitte + 1}, Fenster offen laut Code: ${fensterTopfAktiv(gs)}`);
}
const r1 = (v: number) => Math.round(v * 10) / 10;
console.log(`Spielstand ${save.saveId} | ${gs.season.id} | Teams ${gs.teams.length} | Spieltage gewertet ${gs.seasonState.matchdayResults?.length ?? 0}`);
console.log("team | menschlich | kasse | kader | vertr | quote | anfang | ruecklage | gehPuffer | verfuegbar | verkauf | ausgegeben | gesamt | frei | gesperrt | kaderpflicht | umschicht");
const rows = gs.teams.map((t) => {
  const s = berechneVorstandBudgetStand(gs, t.teamId);
  const h = s.herleitung;
  return { id: t.teamId, mensch: !!(t as any).ownerId, kasse: t.cash, kader: s.kaderpflicht.kaderIst, s, h };
});
for (const r of rows) {
  const { s, h } = r;
  console.log([r.id, r.mensch ? "M" : "KI", r1(r.kasse), r.kader, s.vertrauen?.toFixed(1), s.wirksamerAnteil, r1(h.anfangskasse), r1(h.ruecklageZiel), r1(h.gehaltspuffer), r1(h.verfuegbar), r1(h.verkaufserloese), r1(s.ausgegeben), r1(s.freigegebenGesamt), r1(s.nochFrei), r1(s.gesperrt), r1(s.kaderpflicht.zuschlagAbloese), r1(s.zustand.umschichtung)].join(" | "));
}
const null0 = rows.filter((r) => r.s.nochFrei < 0.05);
console.log(`\nMit 0 C frei: ${null0.length} von ${rows.length}`);
const grund = (r: typeof rows[number]) => {
  const { s, h } = r;
  if (!s.gedeckelt) return "nicht gedeckelt";
  if (r.kasse <= h.ruecklageZiel + h.gehaltspuffer + 0.05) return "Kasse unter Ruecklage+Puffer";
  if (s.ausgegeben >= s.freigegebenGesamt - 0.05) return "Topf aufgebraucht (ausgegeben >= gesamt)";
  return "sonst";
};
const g = new Map<string, number>();
for (const r of null0) g.set(grund(r), (g.get(grund(r)) ?? 0) + 1);
console.log([...g.entries()].map(([k, v]) => `${k}: ${v}`).join("\n"));
console.log(`Saison ${gs.season.id}, Spieltag-Stand: transferHistory dieser Saison ${(gs.transferHistory ?? []).filter((e) => e.seasonId === gs.season.id).length}`);
