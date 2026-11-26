/**
 * MISST DEN MARKETING-SATZ (Chris, 26.11.): je Stufe 30..90 % Spieler die Team-Einnahme je Saison und die Moral-Wirkung (Mittel und Spanne ueber
 * den Kader), fuer mehrere Teams eines frischen Spiels mit 8 Spielern je Team. Und die Verteilung der KI-Wahl ueber die 32 Teams.
 *
 *   npx tsx scripts/miss-marketing-satz.ts [anzahlTeams]
 *
 * Rechnet mit denselben Funktionen wie die Seite und die Buchung (`satzVorschau`, `marketingSatzFuer`). Schreibt nichts.
 */
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { kiMarketingSatz } from "@/lib/marketing/marketing-kontext";
import { stempleMarketingBeimAnlegen } from "@/lib/marketing/marketing-regel";
import { satzVorschau } from "@/lib/marketing/marketing-satz";
import type { GameState } from "@/lib/data/olyDataTypes";

function bestuecke(gameState: GameState, jeTeam = 8): GameState {
  const used = new Set(gameState.rosters.map((r) => r.playerId));
  const frei = gameState.players.filter((p) => !used.has(p.id));
  let zaehler = 0;
  const rosters = [...gameState.rosters];
  for (const team of gameState.teams) {
    for (let i = 0; i < jeTeam; i += 1) {
      const player = frei[zaehler++]!;
      rosters.push({
        id: `satz-roster-${team.teamId}-${i}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: 5 + (i % 4),
        upkeep: 5 + (i % 4),
        purchasePrice: 10,
        currentValue: 10,
        joinedSeasonId: gameState.season.id,
      });
    }
  }
  return { ...gameState, rosters };
}

const anzahl = Number(process.argv[2] ?? 6);
const gs = stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(bestuecke(createFreshSeasonOneGameState())));
const teams = gs.teams.slice(0, anzahl).map((t) => t.teamId);
const f1 = (x: number) => x.toFixed(1).replace(".", ",");

console.log("Marketing-Satz: Mittel ueber", teams.length, "Teams (8 Spieler je Team)\n");
console.log("Spieler  Team  | Kasse C/Saison (Team-Anteile) | Moral Mittel (Spanne min..max) | davon aus dem Satz | Deckel");
const summen = new Map<number, { kasse: number; teamAnteile: number; moral: number; satzMoral: number; min: number; max: number; deckel: number }>();
for (const teamId of teams) {
  for (const s of satzVorschau(gs, teamId).stufen) {
    const a = summen.get(s.spielerProzent) ?? { kasse: 0, teamAnteile: 0, moral: 0, satzMoral: 0, min: 99, max: -99, deckel: 0 };
    a.kasse += s.ansKasse;
    a.teamAnteile += s.teamAnteile;
    a.moral += s.moralMittel;
    a.satzMoral += s.moralSatzMittel;
    a.min = Math.min(a.min, s.moralMin);
    a.max = Math.max(a.max, s.moralMax);
    a.deckel += s.deckelGreift ? 1 : 0;
    summen.set(s.spielerProzent, a);
  }
}
const standard = summen.get(60)!;
for (const [prozent, a] of [...summen.entries()].sort((x, y) => x[0] - y[0])) {
  const n = teams.length;
  console.log(
    `${String(prozent).padStart(5)} %  ${String(100 - prozent).padStart(3)} %  | ${f1(a.kasse / n).padStart(5)} (${f1(a.teamAnteile / n).padStart(5)}), gegen 60 %: ${f1((a.kasse - standard.kasse) / n).padStart(5)} | ${f1(a.moral / n).padStart(5)} (${a.min}..${a.max}), gegen 60 %: ${f1((a.moral - standard.moral) / n).padStart(5)} | ${f1(a.satzMoral / n).padStart(5)} | ${a.deckel}/${n}`,
  );
}

const ki = gs.teams.map((t) => kiMarketingSatz(gs, t.teamId));
const histo = new Map<number, number>();
for (const k of ki) histo.set(k, (histo.get(k) ?? 0) + 1);
console.log("\nKI-Wahl (Spieler-Anteil) ueber", ki.length, "Teams:", [...histo.entries()].sort((a, b) => a[0] - b[0]).map(([k, n]) => `${k} %: ${n}`).join(" · "));
console.log("Mittel Spieler-Anteil", f1(ki.reduce((s, x) => s + x, 0) / ki.length), "% (Standard 60)");
