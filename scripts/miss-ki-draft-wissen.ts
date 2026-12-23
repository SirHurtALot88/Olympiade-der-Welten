/**
 * MESSUNG KI_KLUB_WISSEN im Startdraft (22.12., `docs/regeln/ki-klub-wissen.md`): ein echtes neues Spiel wird EINMAL angelegt, dann läuft derselbe Code-Draft
 * (ohne API, ohne Saisonlauf) auf je einer Kopie, vorher mit `OLY_KI_KLUB_WISSEN=alt-sofort` (KI sieht alles), nachher ohne Schalter (KI sieht nur ihr Wissen).
 * Nur auf Wegwerf-SQLites, nie auf dem Spielstand. Aufruf:
 *   OLY_APP_SQLITE_PATH=/tmp/kw/basis.sqlite npx tsx scripts/miss-ki-draft-wissen.ts anlage
 *   cp /tmp/kw/basis.sqlite /tmp/kw/vorher.sqlite && OLY_KI_KLUB_WISSEN=alt-sofort OLY_APP_SQLITE_PATH=/tmp/kw/vorher.sqlite npx tsx scripts/miss-ki-draft-wissen.ts lauf
 *   cp /tmp/kw/basis.sqlite /tmp/kw/nachher.sqlite && OLY_APP_SQLITE_PATH=/tmp/kw/nachher.sqlite npx tsx scripts/miss-ki-draft-wissen.ts lauf
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
const z = (x: number, n = 1) => x.toFixed(n);

/** Übliche Stärke je Marktwert-Klasse (Median über alle Spieler): „zu teuer“ = deutlich schwächer als üblich für diesen Preis. */
function ueblicheStaerke(spieler: Player[]) {
  const klasse = (mw: number) => Math.round(Math.log(Math.max(1, mw)) * 4);
  const werte = new Map<number, number[]>();
  for (const p of spieler) werte.set(klasse(p.marketValue), [...(werte.get(klasse(p.marketValue)) ?? []), p.rating ?? 0]);
  return (p: Player) => median(werte.get(klasse(p.marketValue)) ?? [p.rating ?? 0]);
}

function bericht(g: GameState, sekunden: number) {
  const spieler = new Map(g.players.map((p) => [p.id, p]));
  const ueblich = ueblicheStaerke(g.players);
  const teams = g.teams.map((t) => {
    const kader = g.rosters.filter((r) => r.teamId === t.teamId);
    const s = kader.map((r) => spieler.get(r.playerId)).filter((p): p is Player => p != null);
    const gehalt = kader.reduce((summe, r) => summe + (r.salary ?? 0), 0);
    const beste6 = s.map((p) => p.rating ?? 0).sort((a, b) => b - a).slice(0, 6);
    return { id: t.teamId, kader: s.length, kasse: t.cash ?? 0, gehalt, rest: (t.cash ?? 0) - gehalt, s, beste6: mittel(beste6) };
  });
  const alle = teams.flatMap((t) => t.s);
  const quote = alle.map((p) => (ueblich(p) > 0 ? (p.rating ?? 0) / ueblich(p) : 1));
  const zeile = (name: string, werte: number[], n = 1) => console.log(`${name.padEnd(44)} Ø ${z(mittel(werte), n)}  min ${z(Math.min(...werte), n)}  max ${z(Math.max(...werte), n)}`);
  console.log(`\nDraft ${z(sekunden, 0)} s, ${teams.length} Teams, ${alle.length} Spieler gezogen`);
  zeile("Kadergröße", teams.map((t) => t.kader), 1);
  zeile("Marktwert je gezogenem Spieler", alle.map((p) => p.marketValue), 1);
  zeile("Stärke (beste 6) je Team", teams.map((t) => t.beste6), 1);
  zeile("Kasse nach dem Draft", teams.map((t) => t.kasse));
  zeile("Kasse minus Saisongehalt (ohne Einnahmen)", teams.map((t) => t.rest));
  console.log(`Teams unter 12: ${teams.filter((t) => t.kader < 12).length} | Teams mit Kasse < 0: ${teams.filter((t) => t.kasse < 0).length}`);
  console.log(`Zu teuer für die Leistung (< 80 % der üblichen Stärke): ${quote.filter((q) => q < 0.8).length} von ${alle.length} | Schnäppchen (> 120 %): ${quote.filter((q) => q > 1.2).length}`);
}

async function main() {
  const persistence = createPersistenceService();
  if (process.argv[2] === "anlage") {
    const input: NewGameSetupInput = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Klub-Wissen-Messung" };
    const ergebnis = applyNewGameSetup({ ...input, confirmToken: previewNewGameSetup(input).confirmToken }, persistence);
    const s = persistence.getSaveById(ergebnis.save.saveId)!.gameState.seasonState as unknown as Record<string, unknown>;
    console.log("angelegt", ergebnis.save.saveId, JSON.stringify({ kiKlubWissen: !!s.kiKlubWissen, scoutSpannen: !!s.scoutSpannen, scoutKraft: !!s.scoutKraft, marktwertNebel: !!s.marktwertNebel }));
    process.exit(0);
  }
  const eintrag = persistence.listSaves().find((s) => s.name === "Klub-Wissen-Messung");
  if (!eintrag) throw new Error("Erst 'anlage' laufen lassen.");
  const seasonId = persistence.getSaveById(eintrag.saveId)!.gameState.season.id;
  const start = Date.now();
  kickoffLeagueSetupDraft({ persistence, saveId: eintrag.saveId, seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
  for (let i = 0; i < 3600; i += 1) {
    const status = persistence.getSaveById(eintrag.saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (status === "ready" || status === "failed") {
      console.log("Draft", status);
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  bericht(persistence.getSaveById(eintrag.saveId)!.gameState, (Date.now() - start) / 1000);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
