/* eslint-disable no-console */
/**
 * MESSUNG (13.12.): Wie viele Teams im Abbild bekommen eine Bitte ohne Gegenleistung durch (Urteil „zustimmung“), mit Gegenangebot
 * oder abgelehnt, in der Rechnung davor (x2, Grundpreise) und mit der Verhandlungs-Regel (x1,25, Preise je Typ).
 * Nutzung: OLY_APP_SQLITE_PATH=/pfad/kopie.sqlite npx tsx scripts/messe-vorstand-gespraech-vertrauen.ts
 * Schreibt nichts (rechnet auf Kopien im Speicher; die Stempel werden dort gesetzt).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { zielTauschAngebote } from "@/lib/board/ziel-tausch-angebote";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { beurteileGespraech, gespraechCharakter, type GespraechAntrag } from "@/lib/finance/vorstand-gespraech";

const save = createPersistenceService().getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gs0 = save.gameState;
console.log(`Spielstand ${save.saveId} | Saison ${gs0.season?.id} | Phase ${gs0.gamePhase}`);

const stempel = (gs: GameState, verhandlung: "alt" | "neu"): GameState => {
  const w = (format: "alt" | "neu") => ({ seasonId: gs.season.id, wechsel: [{ ab: null, format }] });
  return { ...gs, seasonState: { ...gs.seasonState, vorstandGespraechRegel: w("neu"), vorstandVerhandlung: w(verhandlung) } } as GameState;
};
const alt = stempel(gs0, "alt");
const neu = stempel(gs0, "neu");

const vertrauen = gs0.teams.map((t) => berechneVorstandBudgetStand(alt, t.teamId).vertrauen).filter((x): x is number => x != null).sort((a, b) => a - b);
console.log("Vertrauen: min", vertrauen[0], "Mitte", vertrauen[Math.floor(vertrauen.length / 2)], "max", vertrauen[vertrauen.length - 1]);
const typen = { antreiber: 0, kaufmann: 0, kassenwart: 0 } as Record<string, number>;
for (const t of gs0.teams) typen[gespraechCharakter(alt, t.teamId).charakter]!++;
console.log("Typen", JSON.stringify(typen));

type Bitte = { name: string; antrag: (gs: GameState, teamId: string) => GespraechAntrag | null };
const bitten: Bitte[] = [
  {
    name: "Ziel tauschen",
    antrag: (gs, teamId) => {
      const ziel = (gs.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === teamId && o.seasonId === gs.season.id && !o.optional);
      if (!ziel) return null;
      const a = zielTauschAngebote(gs, teamId, ziel.objectiveId, gespraechCharakter(gs, teamId).charakter)[0];
      return a ? { bitte: "ziel", zielId: ziel.objectiveId, angebotId: a.id, zusagen: [] } : null;
    },
  },
  { name: "Lieblingsspieler freigeben", antrag: () => ({ bitte: "liebling", zusagen: [] }) },
  { name: "Sonderbudget (halber Vorbehalt)", antrag: (gs, teamId) => ({ bitte: "sonder", betrag: Math.max(0.5, Math.floor(berechneVorstandBudgetStand(gs, teamId).gehalt.gesperrt)) / 2, zusagen: [] }) },
  { name: "Rücklage anzapfen (ein Viertel)", antrag: (gs, teamId) => ({ bitte: "anzapf", betrag: berechneVorstandBudgetStand(gs, teamId).herleitung.ruecklageZiel / 4, zusagen: [] }) },
  { name: "Freigabe anheben", antrag: () => ({ bitte: "stufe", zusagen: [] }) },
  { name: "Alles auf eine Karte", antrag: () => ({ bitte: "alles", zusagen: [] }) },
];
const zaehle = (gs: GameState, b: Bitte) => {
  const n = { zustimmung: 0, gegenangebot: 0, ablehnung: 0, gesperrt: 0, ohne: 0 };
  for (const t of gs.teams) {
    const antrag = b.antrag(gs, t.teamId);
    if (!antrag) { n.ohne++; continue; }
    const e = beurteileGespraech(gs, t.teamId, antrag);
    if (e.sperre) n.gesperrt++;
    else n[e.urteil]++;
  }
  return `${n.zustimmung} durch / ${n.gegenangebot} Gegenangebot / ${n.ablehnung} abgelehnt${n.gesperrt ? ` / ${n.gesperrt} gesperrt` : ""}${n.ohne ? ` / ${n.ohne} ohne Bitte` : ""}`;
};
console.log("\nTeams:", gs0.teams.length, "(Vertrauen x2, Grundpreise  →  Verhandlung neu)");
for (const b of bitten) console.log(`${b.name.padEnd(34)} ${zaehle(alt, b).padEnd(60)} → ${zaehle(neu, b)}`);
