/**
 * INTERESSE ZUM GEGENLESEN (27.12., Paket KM3, `docs/regeln/interesse-stufen.md`): druckt je Spieler die Klubs, Stufen, Gründe und den
 * Aufschlag, gerechnet auf einer KOPIE eines Spielstands. Stempel und Klub-Pläne entstehen nur im Speicher; nichts wird gespeichert.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/zeige-interesse.ts              # fünf begehrteste Spieler des aktiven Teams
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/zeige-interesse.ts "Grim" "Xhya"  # bestimmte Spieler (Namensteile)
 */
import { aktualisiereKlubPlaene } from "@/lib/ai/klub-plan";
import type { GameState } from "@/lib/data/olyDataTypes";
import { interesseAnsichtFuer } from "@/lib/market/interesse-ansicht";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const db = process.env.OLY_APP_SQLITE_PATH;
if (!db || !db.startsWith("/tmp/")) throw new Error("Nur gegen eine Kopie: OLY_APP_SQLITE_PATH=/tmp/… setzen.");

const persistence = createPersistenceService();
const saves = persistence.listSaves();
const saveId = process.env.OLY_SAVE_ID ?? [...saves].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]!.saveId;
const save = persistence.getSaveById(saveId)!;
const seasonId = save.gameState.season.id;
const stand: GameState = aktualisiereKlubPlaene({
  ...save.gameState,
  seasonState: {
    ...save.gameState.seasonState,
    klubPlanRegel: { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
    interesseStufen: { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
  },
});

const teamId = process.env.OLY_TEAM_ID ?? stand.seasonState.activeManagerTeamId ?? stand.teams.find((t) => t.humanControlled)!.teamId;
const team = stand.teams.find((t) => t.teamId === teamId)!;
const kader = stand.rosters.filter((r) => r.teamId === teamId).map((r) => stand.players.find((p) => p.id === r.playerId)!).filter(Boolean);
const gesucht = process.argv.slice(2);
const ansichten = kader.map((p) => interesseAnsichtFuer(stand, teamId, p.id)!).filter(Boolean);
const gewicht = { bietet: 1000, will: 100, interessiert: 10, beobachtet: 1 } as const;
const summe = (a: (typeof ansichten)[number]) => a.klubs.reduce((s, k) => s + gewicht[k.stufe], 0);
const auswahl = gesucht.length
  ? ansichten.filter((a) => gesucht.some((g) => a.name.toLowerCase().includes(g.toLowerCase())))
  : [...ansichten].sort((a, b) => summe(b) - summe(a)).slice(0, 5);

console.log(`Stand: ${saveId} · ${stand.season.id} · ${team.name} (${kader.length} Spieler)`);
for (const a of auswahl) {
  console.log(`\n## ${a.name}`);
  for (const z of a.zeilen) console.log(`  ${z.label}: ${z.betrag != null ? `${z.betrag} C` : `${z.prozent} %`}`);
  console.log(`  Forderung: ${a.forderung == null ? "ablösefrei" : `${a.forderung} C`}${a.wunschpreis != null ? " (Wunschpreis)" : ""}`);
  for (const stufe of ["bietet", "will", "interessiert", "beobachtet"] as const) {
    const klubs = a.klubs.filter((k) => k.stufe === stufe);
    if (!klubs.length) continue;
    console.log(`  ${stufe} (${klubs.length}): ${klubs.map((k) => k.name).join(", ")}`);
    console.log(`    z. B. ${klubs[0]!.name} ${klubs[0]!.grund}`);
  }
  if (a.weitereBieter) console.log(`  weitere Bieter ohne Namen: ${a.weitereBieter}`);
}
console.log(`\nGanzer Kader (ernste/interessiert/beobachtet · Forderung / Marktwert):`);
for (const a of [...ansichten].sort((x, y) => summe(y) - summe(x))) {
  const n = (s: string) => a.klubs.filter((k) => k.stufe === s).length;
  console.log(`  ${a.name}: ${n("bietet") + n("will") + a.weitereBieter}/${n("interessiert")}/${n("beobachtet")} · ${a.forderung} / ${a.marktwert}`);
}

if (!gesucht.length) {
  const alle = stand.rosters.map((r) => interesseAnsichtFuer(stand, r.teamId, r.playerId)).filter((a) => a != null);
  console.log(`\nDie fünf begehrtesten Spieler aller Klubs (von ${alle.length}):`);
  for (const a of [...alle].sort((x, y) => summe(y) - summe(x)).slice(0, 5)) {
    const besitzer = stand.teams.find((t) => t.teamId === stand.rosters.find((r) => r.playerId === a.playerId)!.teamId)!;
    console.log(`\n## ${a.name} (${besitzer.name})`);
    for (const z of a.zeilen) console.log(`  ${z.label}: ${z.betrag != null ? `${z.betrag} C` : `${z.prozent} %`}`);
    console.log(`  Forderung: ${a.forderung} C`);
    for (const k of a.klubs) console.log(`  - ${k.stufe}: ${k.name} ${k.grund}`);
    if (a.weitereBieter) console.log(`  - weitere Bieter ohne Namen: ${a.weitereBieter}`);
  }
}
