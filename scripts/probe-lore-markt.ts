/**
 * PROBE KI_LORE_MARKT (20.12.): Passung zur Team-Geschichte bei Verkauf und Merkliste, Regel alt gegen neu am selben Abbild, nichts wird geschrieben.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/probe-lore-markt.ts [--team S-S,D-P,...] [--save <id>]   (immer auf die KOPIE zeigen)
 * Verkauf: je KI-Team `planOrganicSellsForTeam` (wie die Verkaufsrunde) mit Stempel kiLoreMarkt alt und neu; gemessen wird die Passung (`storyDelta` mit
 * der Lore-Regel) der Abgaenge und der Verbliebenen. Merkliste: Passung der besten fuenf Eintraege je Team (`berechneKiMerklisteFuerTeam`).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_AUTO_EXPORT_SAVES = "0";
process.env.OLY_AUTO_EXPORT_PUSH = "0";

import { berechneKiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste";
import { baueStoryKontext, ladeSpielerOptik, storyDelta } from "@/lib/ai/organic-squad/draft-story";
import { planOrganicSellsForTeam } from "@/lib/ai/organic-squad/draft-adapter";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const args = process.argv.slice(2);
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : null;
};
const nurTeams = (opt("team") ?? "").split(",").filter(Boolean);
const service = createPersistenceService();
const save = opt("save") ? service.getSaveById(opt("save")!) : service.getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const basis: GameState = save.gameState;
const r2 = (v: number) => Math.round(v * 100) / 100;
const mittel = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const wechsel = (format: "alt" | "neu") => ({ seasonId: basis.season.id, wechsel: [{ ab: null, format }] });
const mit = (format: "alt" | "neu"): GameState => ({
  ...basis,
  seasonState: { ...basis.seasonState, kiDraftStory: wechsel("neu"), kiDraftLore: wechsel("neu"), kiLoreMarkt: wechsel(format) },
});
const alt = mit("alt");
const neu = mit("neu");
const optik = ladeSpielerOptik();
const spielerNach = new Map<string, Player>(basis.players.map((p) => [p.id, p]));
const kontext = (teamId: string) => baueStoryKontext(neu, teamId);
const passung = (teamId: string, p: Player) => storyDelta(kontext(teamId), p, optik);

type Zeile = { team: string; abgaengeAlt: number; abgaengeNeu: number; passAbAlt: number; passAbNeu: number; passKader: number; merkAlt: number; merkNeu: number; ersatz: string };
const zeilen: Zeile[] = [];
const pool = { alt: [] as Array<{ team: string; p: Player }>, neu: [] as Array<{ team: string; p: Player }> };
const teams = basis.teams.filter((t) => !t.humanControlled && (nurTeams.length === 0 || nurTeams.includes(t.teamId)));
for (const team of teams) {
  const kader = basis.rosters.filter((r) => r.teamId === team.teamId);
  const roster = kader.map((r) => spielerNach.get(r.playerId)).filter((p): p is Player => !!p);
  if (roster.length === 0) continue;
  const purchasePriceByPlayerId: Record<string, number> = {};
  for (const r of kader) if (typeof r.purchasePrice === "number") purchasePriceByPlayerId[r.playerId] = r.purchasePrice;
  const identity = basis.teamIdentities.find((i) => i.teamId === team.teamId);
  const plan = (gs: GameState) =>
    planOrganicSellsForTeam({ gameState: gs, team, identity, roster, purchasePriceByPlayerId, allowBelowMin: true, draftSeed: `probe:${team.teamId}`, vertragsende: true });
  const pa = plan(alt).decisions.map((d) => spielerNach.get(d.playerId)).filter((p): p is Player => !!p);
  const pn = plan(neu).decisions.map((d) => spielerNach.get(d.playerId)).filter((p): p is Player => !!p);
  const merke = (gs: GameState) => berechneKiMerklisteFuerTeam(gs, team.teamId).slice(0, 5).map((e) => spielerNach.get(e.playerId)).filter((p): p is Player => !!p);
  for (const p of pa) pool.alt.push({ team: team.teamId, p });
  for (const p of pn) pool.neu.push({ team: team.teamId, p });
  const ma = merke(alt);
  const mn = merke(neu);
  zeilen.push({
    team: team.teamId,
    abgaengeAlt: pa.length,
    abgaengeNeu: pn.length,
    passAbAlt: r2(mittel(pa.map((p) => passung(team.teamId, p)))),
    passAbNeu: r2(mittel(pn.map((p) => passung(team.teamId, p)))),
    passKader: r2(mittel(roster.map((p) => passung(team.teamId, p)))),
    merkAlt: r2(mittel(ma.map((p) => passung(team.teamId, p)))),
    merkNeu: r2(mittel(mn.map((p) => passung(team.teamId, p)))),
    ersatz: pn.filter((p) => !pa.includes(p)).map((p) => p.name).slice(0, 3).join(", "),
  });
}
console.log(`Spielstand ${save.saveId} | ${basis.season.id} | KI-Teams ${zeilen.length}`);
console.log("Team   Abg alt/neu  Passung Abgaenge alt -> neu  | Kader-Ø | Merkliste alt -> neu | neu abgegeben");
for (const z of zeilen) console.log(`${z.team.padEnd(6)} ${String(z.abgaengeAlt).padStart(3)}/${String(z.abgaengeNeu).padEnd(3)}  ${String(z.passAbAlt).padStart(6)} -> ${String(z.passAbNeu).padEnd(6)} | ${String(z.passKader).padStart(5)} | ${String(z.merkAlt).padStart(5)} -> ${String(z.merkNeu).padEnd(5)} | ${z.ersatz}`);
const gesamt = (f: (z: Zeile) => number) => r2(mittel(zeilen.map(f)));
console.log(`Ø Abgaenge je Team alt ${gesamt((z) => z.abgaengeAlt)} neu ${gesamt((z) => z.abgaengeNeu)} | Passung Abgaenge alt ${gesamt((z) => z.passAbAlt)} neu ${gesamt((z) => z.passAbNeu)} (Kader-Ø ${gesamt((z) => z.passKader)}) | Merkliste alt ${gesamt((z) => z.merkAlt)} neu ${gesamt((z) => z.merkNeu)}`);
const poolZeile = (name: string, liste: Array<{ team: string; p: Player }>) =>
  console.log(`${name}: ${liste.length} Abgaenge, Passung Ø ${r2(mittel(liste.map((x) => passung(x.team, x.p))))} (Anteil mit Passung unter 0: ${r2(liste.filter((x) => passung(x.team, x.p) < 0).length / Math.max(1, liste.length))}), Marktwert Ø ${r2(mittel(liste.map((x) => x.p.marketValue ?? 0)))}`);
poolZeile("alt", pool.alt);
poolZeile("neu", pool.neu);
const nurNeu = pool.neu.filter((x) => !pool.alt.some((y) => y.p.id === x.p.id));
const nurAlt = pool.alt.filter((x) => !pool.neu.some((y) => y.p.id === x.p.id));
console.log("nur alt abgegeben:", nurAlt.map((x) => `${x.team}:${x.p.name}(${r2(passung(x.team, x.p))})`).join(", "));
console.log("nur neu abgegeben:", nurNeu.map((x) => `${x.team}:${x.p.name}(${r2(passung(x.team, x.p))})`).join(", "));
