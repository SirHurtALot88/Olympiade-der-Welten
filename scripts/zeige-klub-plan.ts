/**
 * KLUB-PLAN ZUM GEGENLESEN (27.12., Paket K2, `docs/regeln/klub-plan.md`): rechnet den Plan auf einer KOPIE eines Spielstands und druckt ihn als Text.
 * Liest nur; der Stempel wird nur im Speicher gesetzt.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/zeige-klub-plan.ts H-T C-K T-G W-W C-C
 */
import { aktualisiereKlubPlaene, baueKlubPlanKontext, berechneKlubPlan, klubPlanToepfeFuer } from "@/lib/ai/klub-plan";
import { managerPlanungFuer } from "@/lib/ai/manager-planung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const db = process.env.OLY_APP_SQLITE_PATH;
if (!db || !db.startsWith("/tmp/")) throw new Error("Nur gegen eine Kopie: OLY_APP_SQLITE_PATH=/tmp/… setzen.");

const persistence = createPersistenceService();
const saves = persistence.listSaves();
const saveId = process.env.OLY_SAVE_ID ?? [...saves].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]!.saveId;
const save = persistence.getSaveById(saveId)!;
const stand: GameState = {
  ...save.gameState,
  seasonState: {
    ...save.gameState.seasonState,
    klubPlanRegel: { seasonId: save.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
  },
};

const spielerName = new Map(stand.players.map((p) => [p.id, p.name]));
const teamName = new Map(stand.teams.map((t) => [t.teamId, `${t.shortCode ?? ""} ${t.name}`]));
const disziplinName = new Map(stand.disciplines.map((d) => [d.id, d.name]));
const gesucht = process.argv.slice(2);
const kurz = (teamId: string) => stand.teams.find((t) => t.teamId === teamId)?.shortCode ?? teamId;

const start = Date.now();
const kontext = baueKlubPlanKontext(stand);
for (const code of gesucht.length ? gesucht : ["H-T", "C-K", "T-G", "W-W", "C-C"]) {
  const team = stand.teams.find((t) => t.shortCode === code || t.teamId === code);
  if (!team) {
    console.log(`\n## ${code}: nicht gefunden`);
    continue;
  }
  const planung = managerPlanungFuer(stand, team.teamId);
  const plan = berechneKlubPlan(stand, team.teamId, kontext);
  const t = klubPlanToepfeFuer(stand, team.teamId, plan.anteile);
  const gm = getTeamGeneralManager(stand, team.teamId);
  const kader = stand.rosters.filter((r) => r.teamId === team.teamId).length;
  console.log(`\n## ${teamName.get(team.teamId)} (Liga ${kontext.lage.ligaVon(team.teamId)})`);
  console.log(`Manager: ${gm?.profile.archetype ?? "ohne"} · ${planung.charakter} · Weitblick ${planung.weitblick.toFixed(2)} · Sorgfalt ${planung.sorgfalt.toFixed(2)}`);
  console.log(`Ziel: ${plan.ziel} · Kader ${kader}, Ziel ${plan.kaderZiel} · Bau-Schwerpunkt ${plan.bauFokus}`);
  console.log(`Geld: Kasse ${t.kasse} + sicher ${t.sichereEinnahmen} = ${t.gesamt} → Gehalt ${t.gehalt}, Kredit ${t.kredit}, Reserve ${t.reserve}, Verlängern ${t.verlaengern}, Kaufen ${t.kaufen}, Bauen ${t.bauen}, gesperrt ${t.gesperrt}${t.fehlbetrag ? `, FEHLT ${t.fehlbetrag}` : ""}`);
  console.log(`Schwächen: ${plan.schwaechen.map((s) => `${disziplinName.get(s.disciplineId)} (Rang ${s.rang}, +${s.punkte} Punkte in ${s.duelle} ${s.duelle === 1 ? "Duell" : "Duellen"})`).join("; ") || "keine"}`);
  for (const urteil of ["verlaengern", "halten", "abgeben"] as const) {
    const zeilen = plan.kader.filter((z) => z.urteil === urteil);
    if (zeilen.length) console.log(`${urteil}: ${zeilen.map((z) => `${spielerName.get(z.playerId)} (${z.grund}${z.mindestpreis != null ? `, ab ${z.mindestpreis}` : ""})`).join(", ")}`);
  }
  console.log(`Wünsche (${plan.wuensche.length}):`);
  for (const w of plan.wuensche) {
    console.log(`  - ${spielerName.get(w.playerId)} (${w.besitzerTeamId ? kurz(w.besitzerTeamId) : "vertragslos"}) für ${w.star ? "den Kern (Star)" : w.disciplineId ? disziplinName.get(w.disciplineId) : "die Breite"}: ${w.weg === "vertragsende" ? "ablösefrei" : `bis ${w.hoechstpreis}`}, Weg ${w.weg}`);
  }
}
console.log(`\nFünf Klubs: ${Date.now() - start} ms`);

const alle = Date.now();
const nachher = aktualisiereKlubPlaene(stand);
const plaene = Object.values(nachher.seasonState.klubPlan ?? {});
const ohneWunsch = Object.entries(nachher.seasonState.klubPlan ?? {}).filter(([, p]) => p.wuensche.length === 0).map(([id]) => kurz(id));
const zweiter = Date.now();
const nochmal = aktualisiereKlubPlaene(nachher);
console.log(
  `Alle Klubs: ${plaene.length} Pläne, ${(JSON.stringify(nachher.seasonState.klubPlan).length / 1024).toFixed(1)} KB, ${zweiter - alle} ms; ` +
    `zweiter Lauf ${Date.now() - zweiter} ms, ${nochmal === nachher ? "unverändert" : "GEÄNDERT"}; ohne Wünsche: ${ohneWunsch.join(", ") || "keiner"}`,
);
const wege = new Map<string, number>();
for (const p of plaene) for (const w of p.wuensche) wege.set(w.weg, (wege.get(w.weg) ?? 0) + 1);
console.log(`Wege: ${[...wege].map(([k, v]) => `${k} ${v}`).join(", ")}`);
