/**
 * EICHUNG GELDGEBÄUDE (24.12., Stempel `gebaeudeWerte`, Gesamtpaket Scheibe 3 und 6). Kein Saisonlauf, der Spielstand wird nicht verändert.
 * Rechnet mit denselben Funktionen wie Buchung und GuV (`gebaeudeErtrag`), in wie vielen Saisons sich jede Stufe bezahlt, was die KI je Klub zuerst wählt
 * und ob die Liga-Summe der Einnahmen gleich bleibt. Fans wie in einem neuen Spiel (Spalte `weit` der Start-Tabelle), Teammarke nach Fans.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/eiche-geldgebaeude.ts [--save "Oly 0.5 S-C"] [--team S-C]
 */
import { buildAiTeamManagementPreview } from "@/lib/ai/ai-team-management-preview-service";
import { waehleKiGeldBau, geldBauLohnt, KI_GELD_GEBAEUDE } from "@/lib/ai/ki-geld-bau";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import type { GameState, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { gebaeudeErtrag } from "@/lib/facilities/gebaeude-ertrag";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { getLeagueOf } from "@/lib/season/league-split";
import { berechneGeldRestStand, stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";
import start from "@/data/source/team-arena-start.json";

const arg = (name: string, standard: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? standard) : standard;
};
const r = (x: number, n = 1) => (Math.round(x * 10 ** n) / 10 ** n).toFixed(n).replace(".", ",");
const mittel = (w: number[]) => w.reduce((a, b) => a + b, 0) / Math.max(1, w.length);

const persistence = createPersistenceService();
const saveName = arg("--save", "Oly 0.5 S-C");
const eintrag = persistence.listSaves().find((s) => s.name === saveName || s.saveId === saveName);
if (!eintrag) throw new Error(`Spielstand nicht gefunden: ${saveName}`);
const geladen = persistence.getSaveById(eintrag.saveId)!.gameState;

/** Der Stand, wie ihn ein neues Spiel hätte: neue Stempel, neue Start-Fans, keine Gebäude. */
function neuesSpiel(): GameState {
  const seasonId = geladen.seasonState.seasonId;
  let g = stempleGeldRestNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(geladen))));
  const fans = new Map((start as Array<{ teamId: string; weit: { fanbasis: number } }>).map((z) => [z.teamId, z.weit.fanbasis]));
  const arena = Object.fromEntries(g.teams.map((t) => [t.teamId, { ...holeArenaStand(g, t.teamId), fanbasis: fans.get(t.teamId) ?? holeArenaStand(g, t.teamId).fanbasis }]));
  g = {
    ...g,
    seasonState: {
      ...g.seasonState,
      arena,
      teamFacilities: {},
      gebaeudeBauten: {},
      gebaeudeWerte: { seasonId, wechsel: [{ ab: null, format: "neu" }] },
      marketingRegel: g.seasonState.marketingRegel ? { ...g.seasonState.marketingRegel, teammarke: "fans" } : g.seasonState.marketingRegel,
      marketingStand: null,
    },
  } as GameState;
  return g;
}

const gs = neuesSpiel();
const liga = (teamId: string) => (getLeagueOf(gs, teamId) === "liga2" ? 2 : 1);
const fan = (teamId: string) => getTeamFacilityState(gs, teamId).gebaeudeWerte!.geld!.fanFaktor;
const kurz = (teamId: string) => gs.teams.find((t) => t.teamId === teamId)!.shortCode;

const stronghold = gs.teams.find((t) => t.shortCode === arg("--team", "S-C"))!.teamId;
const wenigFans = [...gs.teams].sort((a, b) => fan(a.teamId) - fan(b.teamId))[0]!.teamId;
const gruppen: Array<[string, string[]]> = [
  ["Durchschnitt Liga 1", gs.teams.filter((t) => liga(t.teamId) === 1).map((t) => t.teamId)],
  ["Durchschnitt Liga 2", gs.teams.filter((t) => liga(t.teamId) === 2).map((t) => t.teamId)],
  [`Stronghold (${kurz(stronghold)}, Liga ${liga(stronghold)}, Fan-Faktor ${r(fan(stronghold), 2)})`, [stronghold]],
  [`Wenig Fans (${kurz(wenigFans)}, Liga ${liga(wenigFans)}, Fan-Faktor ${r(fan(wenigFans), 2)})`, [wenigFans]],
];

console.log("Rückzahlung: Ertrag je Saison / netto / Saisons bis alle Stufen bezahlt (nur dieser Schritt)");
for (const id of KI_GELD_GEBAEUDE) {
  console.log(`\n| ${id} | St. 1 | St. 2 | St. 3 | St. 4 | St. 5 |\n|---|---|---|---|---|---|`);
  for (const [name, teams] of gruppen) {
    const zellen = [1, 2, 3, 4, 5].map((n) => {
      const alle = teams.map((t) => gebaeudeErtrag(gs, t, id, n));
      const davor = teams.map((t) => gebaeudeErtrag(gs, t, id, n - 1));
      const netto = mittel(alle.map((e) => e.netto));
      const bis = netto > 0 ? r(mittel(alle.map((e) => e.baukosten)) / netto) : "nie";
      const schritt = netto - mittel(davor.map((e) => e.netto));
      const s = schritt > 0 ? r(mittel(alle.map((e) => e.schrittKosten)) / schritt) : "nie";
      return `${r(mittel(alle.map((e) => e.ertrag)))} / ${r(netto)} / ${bis} (${s})`;
    });
    console.log(`| ${name} | ${zellen.join(" | ")} |`);
  }
}

console.log("\nErste KI-Wahl je Klub (Geldgebäude = schnellste Rückzahlung bis 4 Saisons; Plan = bester Bau im Gebäude-Plan)\n");
console.log("| Klub | Liga | Fan-Faktor | Geldgebäude | Fanshop bis Stufe | Plan |\n|---|---|---|---|---|---|");
let arenaGewaehlt = 0;
for (const t of [...gs.teams].sort((a, b) => liga(a.teamId) - liga(b.teamId) || fan(b.teamId) - fan(a.teamId))) {
  const wahl = waehleKiGeldBau(gs, t.teamId);
  let fanshopBis = 0;
  while (fanshopBis < 5 && geldBauLohnt(gs, t.teamId, "fan_shop", fanshopBis + 1).lohnt) fanshopBis += 1;
  const plan = (buildAiTeamManagementPreview(gs, t.teamId)?.buildingPlan ?? [])
    .filter((z) => z.action === "build_new" || z.action === "upgrade_existing")
    .sort((a, b) => b.score - a.score)[0];
  if (plan?.buildingType === "arena_upgrade") arenaGewaehlt += 1;
  console.log(`| ${t.shortCode} | ${liga(t.teamId)} | ${r(fan(t.teamId), 2)} | ${wahl ? `${wahl.facilityId} ${wahl.stufe} (${r(wahl.saisons)} S.)` : "keines"} | ${fanshopBis} | ${plan ? plan.buildingType : "keiner"} |`);
}
console.log(`\nAlte Arena gewählt: ${arenaGewaehlt} Klubs.`);

// Alle 40 voll ausgebaut: zusätzliche Einnahme, Liga-Summe und Anteil des Rests an den Kosten.
const voll: TeamFacilityCollection["facilities"] = {
  fan_shop: { level: 5, enabled: true, conditionPct: 100 } as never,
  marketing_center: { level: 5, enabled: true, conditionPct: 100 } as never,
};
const gsVoll = { ...gs, seasonState: { ...gs.seasonState, teamFacilities: Object.fromEntries(gs.teams.map((t) => [t.teamId, { facilities: voll }])) } } as GameState;
const zusatz = gs.teams.reduce((s, t) => s + KI_GELD_GEBAEUDE.reduce((a, id) => a + gebaeudeErtrag(gs, t.teamId, id, 5).ertrag, 0), 0);
console.log(`\nAlle 40 Klubs voll: ${r(zusatz, 0)} C zusätzliche Einnahmen je Saison.`);
for (const [name, g] of [["ohne Gebäude", gs], ["alle voll", gsVoll]] as const) {
  const s = stempleGeldRestStandVorab(g);
  const stand = berechneGeldRestStand(g);
  const einnahmen = s.teams.reduce((a, t) => a + erwarteteEinnahmenFuer(s, t.teamId), 0);
  const jeLiga = ([1, 2] as const).map((l) => {
    const rest = (stand?.tvJeLiga[l] ?? 0) + (stand?.sponsorAnteilRest[l] ?? 0);
    return `L${l} ${r((100 * rest) / Math.max(1, s.teams.filter((t) => liga(t.teamId) === l).reduce((a, t) => a + erwarteteEinnahmenFuer(s, t.teamId), 0)), 0)} %`;
  });
  console.log(`${name}: Anteil TV und Sponsor-Rest an den Einnahmen ${jeLiga.join(", ")}`);
  console.log(`${name}: erwartete Einnahmen ${r(einnahmen, 0)} C, Kosten ${r(stand?.kosten ?? 0, 0)} C; TV L1/L2 ${r(stand?.tvJeLiga[1] ?? 0, 0)}/${r(stand?.tvJeLiga[2] ?? 0, 0)} C, Sponsor-Rest L1/L2 ${r(stand?.sponsorAnteilRest[1] ?? 0, 0)}/${r(stand?.sponsorAnteilRest[2] ?? 0, 0)} C`);
}
