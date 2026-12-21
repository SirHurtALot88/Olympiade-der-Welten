/* eslint-disable no-console */
/**
 * MEHRSAISONS-TEST AM ECHTEN NEUEN SPIEL (21.12.): legt ueber den echten Anlegeweg ein neues Spiel an (Stempel `neu`: Ligageld, Lohnklassen, Marktwert), laesst den Admin-Runner
 * ohne Arena (`--modus manager`, nur Ergebnisrechnung) mehrere Saisons spielen und haelt je Saison fest: Kadergroesse, Gehalt in % der Einnahmen, Pleiten (Kasse unter 0),
 * Marktwert zu Leistungswert nach Alter, Netto-Entwicklung der Staerke im Liga-Schnitt, Klassenerhalt der Aufsteiger, Sponsor- und TV-Geld.
 * Wegwerf-Datenbank, nichts geht an den Spielstand von Chris. Ergebnis als Markdown-Tabelle unter /mnt/project-files/marktwert-test/.
 *
 * Nutzung: npx tsx scripts/marktwert-mehrsaisons.ts [--saisons 3] [--modus manager|battle] [--ticks 4000]
 */
import fs from "node:fs";
import path from "node:path";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/marktwert-mehrsaisons-${Date.now()}.sqlite`;

function arg(name: string, vorgabe: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? vorgabe) : vorgabe;
}

const SAISONS = Number(arg("--saisons", "3"));
const MODUS = arg("--modus", "manager");
const MAX_TICKS = Number(arg("--ticks", "4000"));
const AUS_DIR = "/mnt/project-files/marktwert-test/";
const AUS = `${AUS_DIR}mehrsaisons-${MODUS}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.md`;

type Zeile = Record<string, string | number>;

async function main() {
  const { applyNewGameSetup, buildNewGameStateFromBaseline } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { startAdminSeasonSimulation, tickAdminSeasonSimulation } = await import("@/lib/admin/season-simulation-runner");
  const { marktwertFuer, staerkeVon } = await import("@/lib/marktwert/marktwert-spielstand");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  type GS = import("@/lib/data/olyDataTypes").GameState;

  const persistence = createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: MODUS, now: "2026-06-13T10:00:00.000Z" } as never;
  const vorschau = buildNewGameStateFromBaseline(eingabe);
  const angelegt = applyNewGameSetup({ ...(eingabe as object), confirmToken: vorschau.preview.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;
  const ausgabe: string[] = [];
  const schreibe = (s: string) => {
    console.log(s);
    ausgabe.push(s);
  };

  const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
  const f = (x: number, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : "–");

  type Stand = { saison: string; staerke: Map<string, number>; lw: Map<string, number> };
  const stande: Stand[] = [];

  const kaderStand = (gs: GS) => {
    const kader = new Map<string, number>();
    for (const r of gs.rosters ?? []) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);
    const g = [...kader.values()];
    return { n: g.length, schnitt: mittel(g), min: g.length ? Math.min(...g) : NaN, max: g.length ? Math.max(...g) : NaN, unter12: g.filter((x) => x < 12).length };
  };

  const mwNachAlter = (gs: GS) => {
    const band: Record<string, { lw: number; mw: number }> = {};
    const gesamt = { lw: 0, mw: 0 };
    for (const p of gs.players) {
      const l = p.marketValue ?? 0;
      const m = marktwertFuer(gs, p);
      gesamt.lw += l;
      gesamt.mw += m;
      const a = alterVonSpieler(gs as never, p.id);
      if (a == null) continue;
      const b = a <= 20 ? "≤20" : a <= 23 ? "21–23" : a <= 26 ? "24–26" : a <= 29 ? "27–29" : a <= 32 ? "30–32" : a <= 35 ? "33–35" : "36+";
      (band[b] ??= { lw: 0, mw: 0 });
      band[b].lw += l;
      band[b].mw += m;
    }
    const reihenfolge = ["≤20", "21–23", "24–26", "27–29", "30–32", "33–35", "36+"];
    return `${f(gesamt.mw / Math.max(1e-9, gesamt.lw), 3)} gesamt; ` + reihenfolge.filter((b) => band[b]).map((b) => `${b} ${f(band[b]!.mw / band[b]!.lw, 2)}`).join(", ");
  };

  const merkeStand = (gs: GS): Stand => {
    const staerke = new Map<string, number>();
    const lw = new Map<string, number>();
    const imKader = new Set((gs.rosters ?? []).map((r) => r.playerId));
    for (const p of gs.players) {
      if (!imKader.has(p.id)) continue;
      const s = staerkeVon(p);
      if (s != null) staerke.set(p.id, s);
      lw.set(p.id, p.marketValue ?? 0);
    }
    return { saison: gs.season.id, staerke, lw };
  };

  const entwicklung = (a: Stand, b: Stand) => {
    const ds: number[] = [];
    const dl: number[] = [];
    for (const [id, s0] of a.staerke) {
      const s1 = b.staerke.get(id);
      if (s1 != null) ds.push(s1 - s0);
    }
    for (const [id, l0] of a.lw) {
      const l1 = b.lw.get(id);
      if (l1 != null && l0 > 0) dl.push(l1 / l0 - 1);
    }
    return { stärke: mittel(ds), n: ds.length, lwProzent: mittel(dl) * 100 };
  };

  const saisonZeile = (gs: GS, seasonId: string): Zeile | null => {
    const snap = (gs.seasonState.seasonSnapshots ?? []).find((s) => s.seasonId === seasonId);
    if (!snap) return null;
    const zeilen = snap.finalStandings;
    const proLiga = (tier: string) => zeilen.filter((r) => (r.leagueTier ?? "L1") === tier);
    const summe = (rs: typeof zeilen, key: string) => rs.reduce((s, r) => s + ((r.guvPosten ?? []).filter((p) => p.key === key && p.counted).reduce((a, p) => a + p.amount, 0)), 0);
    const einnahmen = (rs: typeof zeilen) =>
      rs.reduce((s, r) => s + (r.guvPosten ?? []).filter((p) => p.counted && p.amount > 0 && !["transfers", "kredittilgung"].includes(p.key)).reduce((a, p) => a + p.amount, 0), 0);
    const proTeam = (rs: typeof zeilen, x: number) => (rs.length ? x / rs.length : NaN);
    const aus: Zeile = {};
    for (const tier of ["L1", "L2"]) {
      const rs = proLiga(tier);
      if (!rs.length) continue;
      const ein = einnahmen(rs);
      const gehalt = -summe(rs, "gehaelter");
      aus[`${tier} Teams`] = rs.length;
      aus[`${tier} Einnahmen/Team`] = f(proTeam(rs, ein), 1);
      aus[`${tier} Gehalt %`] = f((gehalt / Math.max(1e-9, ein)) * 100, 0);
      aus[`${tier} Sponsor/Team`] = f(proTeam(rs, summe(rs, "sponsor")), 1);
      aus[`${tier} TV-Geld/Team`] = f(proTeam(rs, rs.reduce((s, r) => s + (r.tvGeldCash ?? summe([r], "tvgeld")), 0)), 1);
      aus[`${tier} Kasse<0`] = rs.filter((r) => (r.cashTotal ?? r.cashEnd ?? 0) < 0).length;
      aus[`${tier} Kasse Ø`] = f(mittel(rs.map((r) => r.cashTotal ?? r.cashEnd ?? 0)), 0);
    }
    return aus;
  };

  schreibe(`# Mehrsaisons-Test neuer Marktwert, Modus ${MODUS}, ${SAISONS} Saisons\n`);
  schreibe(`Neues Spiel über den echten Anlegeweg; Stempel: ${(() => {
    const ss = persistence.getSaveById(saveId)!.gameState.seasonState as never as Record<string, { wechsel?: Array<{ format: string }> } | undefined>;
    return `ligageld=${ss.ligageld?.wechsel?.at(-1)?.format}, lohnKlassen=${ss.lohnKlassen?.wechsel?.at(-1)?.format}, marktwertModell=${ss.marktwertModell?.wechsel?.at(-1)?.format}`;
  })()}\n`);

  const marken: string[] = [];
  const zeitStart = Date.now();
  let zustand = startAdminSeasonSimulation({ saveId, seasonCount: 5, mode: "apply", fullChurnStress: false, injuriesTestMode: false }) as Awaited<ReturnType<typeof tickAdminSeasonSimulation>>;
  let letzteSaison = "";
  let beendet = 0;
  for (let tick = 1; tick <= MAX_TICKS && zustand && zustand.status === "running"; tick++) {
    zustand = await tickAdminSeasonSimulation(zustand.runId);
    const gs = persistence.getSaveById(saveId)!.gameState;
    const snaps = gs.seasonState.seasonSnapshots ?? [];
    if (tick % 40 === 0) console.log(`tick ${tick} ${((Date.now() - zeitStart) / 60000).toFixed(1)} min, Saison ${gs.season.id}, Phase ${zustand?.activePhase} ${zustand?.progressPct}%, Snapshots ${snaps.length}`);
    // Erster Stand: sobald Kader da sind (nach dem Draft).
    if (!stande.length && (gs.rosters ?? []).length > 300) {
      stande.push(merkeStand(gs));
      marken.push(`Start (${gs.season.id}): Kader ${JSON.stringify(kaderStand(gs))}; MW/LW ${mwNachAlter(gs)}`);
      console.log(marken.at(-1));
    }
    if (snaps.length > beendet) {
      beendet = snaps.length;
      const abgeschlossen = snaps.at(-1)!.seasonId;
      stande.push(merkeStand(gs));
      const z = saisonZeile(gs, abgeschlossen);
      const ent = stande.length >= 2 ? entwicklung(stande.at(-2)!, stande.at(-1)!) : null;
      marken.push(
        `Ende ${abgeschlossen}: Kader ${JSON.stringify(kaderStand(gs))}; MW/LW ${mwNachAlter(gs)}; Entwicklung Stärke Ø ${ent ? f(ent.stärke, 2) : "–"} (n=${ent?.n ?? 0}), LW ${ent ? f(ent.lwProzent, 1) : "–"} %; ${JSON.stringify(z)}`,
      );
      console.log(marken.at(-1));
      fs.mkdirSync(AUS_DIR, { recursive: true });
      fs.writeFileSync(AUS.replace(/\.md$/, ".zwischen.txt"), marken.join("\n") + "\n");
      if (beendet >= SAISONS) break;
    }
    letzteSaison = gs.season.id;
  }
  void letzteSaison;

  const gs = persistence.getSaveById(saveId)!.gameState;
  const snaps = gs.seasonState.seasonSnapshots ?? [];
  schreibe(`Laufzeit ${((Date.now() - zeitStart) / 60000).toFixed(1)} min, Runner-Status ${zustand?.status}, Phase ${zustand?.activePhase}, Probleme ${zustand?.issues.length ?? 0}`);
  for (const i of (zustand?.issues ?? []).filter((x) => x.level === "red").slice(0, 10)) schreibe(`  [red] ${i.code} ${i.message}`);

  // Tabellen je Saison
  schreibe(`\n## Je Saison\n`);
  for (const snap of snaps.slice(0, SAISONS)) {
    const z = saisonZeile(gs, snap.seasonId);
    schreibe(`### ${snap.seasonId}\n`);
    if (z) schreibe(Object.entries(z).map(([k, v]) => `- ${k}: ${v}`).join("\n"));
  }
  schreibe(`\n## Verlauf\n`);
  for (const m of marken) schreibe(`- ${m}`);

  // Aufsteiger: Teams, die in Saison n in L2 standen und in n+1 in L1.
  schreibe(`\n## Aufsteiger und Klassenerhalt\n`);
  for (let i = 0; i + 1 < snaps.length; i++) {
    const a = snaps[i]!;
    const b = snaps[i + 1]!;
    const c = snaps[i + 2];
    const tierA = new Map(a.finalStandings.map((r) => [r.teamCode, r.leagueTier ?? "L1"] as const));
    const auf = b.finalStandings.filter((r) => (r.leagueTier ?? "L1") === "L1" && tierA.get(r.teamCode) === "L2");
    if (!auf.length) continue;
    const ranks = auf.map((r) => r.rank);
    const halten = c ? auf.filter((r) => (c.finalStandings.find((x) => x.teamCode === r.teamCode)?.leagueTier ?? "L1") === "L1").length : null;
    schreibe(`- Aufstieg nach ${a.seasonId}: ${auf.length} Teams, Rang in ${b.seasonId} (Liga 1) Ø ${f(mittel(ranks), 1)}, davon ${c ? `${halten} gehalten (Klassenerhalt ${f(((halten ?? 0) / auf.length) * 100, 0)} %)` : "Folgesaison fehlt"}`);
  }

  fs.mkdirSync(AUS_DIR, { recursive: true });
  fs.writeFileSync(AUS, ausgabe.join("\n") + "\n");
  console.log(`\nErgebnis: ${AUS}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
