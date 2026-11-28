/* eslint-disable no-console */
/**
 * MESSUNG (28.11.): Erwartungsraenge je Team und Liga im Abbild, mit Vorsaison-Liga und -Platz.
 * Nutzung: OLY_APP_SQLITE_PATH=/pfad/kopie.sqlite npx tsx scripts/messe-erwartungsrang-am-abbild.ts [--save <id>]
 * Schreibt nichts.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { gueltigeWirtschaftsRegeln } from "@/lib/resolve/wirtschafts-regeln";
import { getLeagueOf } from "@/lib/season/league-split";
import { berechneErwartungsraenge } from "@/lib/sponsors/sponsor-topf-eingaben";
import { findLeagueMovementLog } from "@/lib/season/league-movement-service";

const argv = process.argv.slice(2);
const i = argv.indexOf("--save");
const persistence = createPersistenceService();
const save = i >= 0 ? persistence.getSaveById(argv[i + 1]) : persistence.getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gs = save!.gameState;
console.log(`Spielstand ${save!.saveId} ${save!.name} | Saison ${gs.season?.id} | Phase ${gs.gamePhase}`);
const stempel = gueltigeWirtschaftsRegeln(gs);
console.log("Stempel anker:", stempel?.anker, "vorjahr:", stempel?.vorjahr ? Object.keys(stempel.vorjahr).length : "keiner");
const e = berechneErwartungsraenge(gs);
const snaps = gs.seasonState.seasonSnapshots ?? [];
console.log("Snapshots:", snaps.map((s) => s.seasonId).join(","));
const vorId = snaps.length ? snaps[snaps.length - 1]!.seasonId : null;
const snap = snaps.find((s) => s.seasonId === vorId);
const log = vorId ? findLeagueMovementLog(gs, vorId) : null;
console.log("Bewegungslog:", JSON.stringify({ up: log?.promotedTeamIds, down: log?.relegatedTeamIds }));
const rows = gs.teams.map((t) => {
  const st = snap?.finalStandings?.find((x) => x.teamId === t.teamId);
  return {
    liga: getLeagueOf(gs, t.teamId),
    team: t.teamId,
    name: (t as { name?: string }).name ?? "",
    erw: e[t.teamId] ?? NaN,
    vorAnteil: stempel?.vorjahr?.[t.teamId],
    vorRang: st?.rank,
    auf: log?.promotedTeamIds?.includes(t.teamId),
    ab: log?.relegatedTeamIds?.includes(t.teamId),
  };
});
rows.sort((a, b) => String(a.liga).localeCompare(String(b.liga)) || a.erw - b.erw);
for (const r of rows) {
  console.log(`${r.liga}\t${r.erw.toFixed(2)}\tvorjahrAnteil=${r.vorAnteil?.toFixed(2)}\tvorRang=${r.vorRang}\t${r.auf ? "AUF" : r.ab ? "AB" : ""}\t${r.name}\t${r.team}`);
}

// ── Vergleich alt gegen neu (Auf-/Absteiger-Rahmen), nur im Speicher ─────────────────────────────────────────────────
import { schaetzeErwartungsRang } from "@/lib/finance/vorstand-budget-aktionen";
import { computeTeamExpectation, getSportTargetV2 } from "@/lib/board/team-season-objectives-service";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { aufAbsteigerPlaetzeAusSaisonwechsel } from "@/lib/resolve/wirtschafts-regeln";
import { SPONSOR_TOPF } from "@/lib/sponsors/sponsor-topf-modell";
import type { GameState } from "@/lib/data/olyDataTypes";

const plaetze = aufAbsteigerPlaetzeAusSaisonwechsel(gs, vorId ?? "season-1");
console.log("Plaetze neu:", JSON.stringify(plaetze));
const gsNeu: GameState = { ...gs, seasonState: { ...gs.seasonState, wirtschaftsRegeln: { ...stempel!, aufAbsteiger: "neu", aufAbsteigerPlaetze: plaetze } } };
const zeilen = buildTeamSeasonOverviewRows({ gameState: gs });
const byId = new Map(zeilen.map((r) => [r.teamId, r] as const));
const eNeu = berechneErwartungsraenge(gsNeu);
const vergleich = gs.teams.map((t) => {
  const row = byId.get(t.teamId)!;
  const vA = computeTeamExpectation({ row, rowsByTeamId: byId, identity: null, gameState: gs }).expectedRank;
  const vN = computeTeamExpectation({ row, rowsByTeamId: byId, identity: null, gameState: gsNeu }).expectedRank;
  const zA = getSportTargetV2({ identity: null, teamId: t.teamId, rowsByTeamId: byId, gameState: gs }).rank;
  const zN = getSportTargetV2({ identity: null, teamId: t.teamId, rowsByTeamId: byId, gameState: gsNeu }).rank;
  const mA = schaetzeErwartungsRang(gs, t.teamId).rang;
  const mN = schaetzeErwartungsRang(gsNeu, t.teamId).rang;
  const liga = getLeagueOf(gs, t.teamId);
  const sl = liga === "liga1" ? 1 : 2;
  const dGrund = -SPONSOR_TOPF.steigungKaderErsatz[sl as 1 | 2] * ((eNeu[t.teamId] ?? 0) - (e[t.teamId] ?? 0));
  return { liga, id: t.teamId, name: (t as { name?: string }).name ?? "", aufab: log?.promotedTeamIds?.includes(t.teamId) ? "AUF" : log?.relegatedTeamIds?.includes(t.teamId) ? "AB" : "", sA: e[t.teamId]!, sN: eNeu[t.teamId]!, vA, vN, zA, zN, mA, mN, dGrund, vorRang: snap?.finalStandings?.find((x) => x.teamId === t.teamId)?.rank };
});
vergleich.sort((a, b) => String(a.liga).localeCompare(String(b.liga)) || a.sN - b.sN);
console.log("liga\tteam\tauf/ab\tvorRang\tSponsorE alt->neu\tVorstandE alt->neu\tZielV2 alt->neu\tMarktwertRang alt->neu\tdGrundbetrag(C, F=1)");
for (const v of vergleich) {
  console.log([v.liga, v.name, v.aufab, v.vorRang, `${v.sA.toFixed(2)}->${v.sN.toFixed(2)}`, `${v.vA}->${v.vN}`, `${v.zA}->${v.zN}`, `${v.mA}->${v.mN}`, v.dGrund.toFixed(1)].join("\t"));
}
for (const liga of ["liga1", "liga2"]) {
  const l = vergleich.filter((v) => v.liga === liga);
  console.log(liga, "Summe Sponsor-E alt/neu:", l.reduce((a, v) => a + v.sA, 0).toFixed(3), l.reduce((a, v) => a + v.sN, 0).toFixed(3), "Summe dGrund:", l.reduce((a, v) => a + v.dGrund, 0).toFixed(3));
}

import { resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
console.log("\nVorstand: Vertrauen/Quote jetzt, Swing am Saisonende = 0,12 x (Erwartung alt - neu) bei gleichem Endrang (positiv = mehr Vertrauen)");
for (const v of vergleich) {
  const f = resolveVorstandFreigabe(gs, v.id);
  console.log([v.liga, v.name, `vertrauen=${f.vertrauen?.toFixed(2)}`, `quote=${Math.round(f.anteil * 100)}%`, `swing=${(0.12 * (v.vN - v.vA)).toFixed(2)}`].join("\t"));
}
