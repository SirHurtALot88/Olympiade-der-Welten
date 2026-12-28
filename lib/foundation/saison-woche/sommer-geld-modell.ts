/**
 * SOMMERGELD auf den Wochenseiten (Mockups markt-klubbeziehungen-27-12, 1-geld und 2-vorstand): nur Lesen. Die Zahlen kommen aus
 * dem Topf der Abrechnung und aus `berechneVorstandBudgetStand`, denselben Quellen wie Kaufprüfung und Buchung.
 */
import type { GameState, SommerGeldTopf } from "@/lib/data/olyDataTypes";
import { sommerGeldTopfVon } from "@/lib/finance/sommer-geld-lesen";
import { sommerUrteilVon } from "@/lib/finance/sommer-urteil-lesen";
import { gespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { VORSTAND_PORTRAET } from "@/lib/finance/vorstand-portraet";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

export function vorstandGesicht(gameState: GameState, teamId: string) {
  const charakter = gespraechCharakter(gameState, teamId).charakter;
  return { charakter, bild: `/portraits/vorstand/${VORSTAND_PORTRAET[charakter].datei}.png` };
}

export type SommerZeile = { id: string; titel: string; betrag: number };

const POSTEN_TITEL: Record<NonNullable<SommerGeldTopf["posten"]>[number]["art"], (text?: string) => string> = {
  sponsor: (name) => (name ? `Sponsor ${name}` : "Sponsor"),
  ziele: (stand) => (stand ? `Ziele erreicht: ${stand}` : "Vorstandsziele"),
  gehaelter: () => "Gehälter",
  gebaeude: () => "Gebäude",
  kredit: () => "Kreditrate",
  steuer: () => "Luxussteuer",
  sonstiges: () => "Sonstiges",
};
/** Diese drei stehen auch mit „keine“ da: sie gehen laut Regel vom Sommergeld ab. */
const IMMER = new Set(["gebaeude", "kredit", "steuer"]);

export function sommerGeldDaten(gameState: GameState, teamId: string) {
  const topf = sommerGeldTopfVon(gameState, teamId);
  if (!topf) return null;
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const zeilen: SommerZeile[] = (topf.posten ?? [])
    .filter((p) => IMMER.has(p.art) || Math.abs(p.betrag) >= 0.05)
    .map((p) => ({ id: p.art, titel: POSTEN_TITEL[p.art](p.text), betrag: p.betrag }));
  return {
    zeilen,
    uebrig: topf.grundlage,
    satz: topf.satz,
    rest: topf.rest,
    betrag: topf.betrag,
    frei: stand.investition.frei,
    ausgegeben: stand.investition.ausgegeben,
    kasseVorher: topf.kasseVorher,
    kasseNachher: topf.kasseNachher,
  };
}

/** Was aus dem Sommer-Topf gekauft wurde: Käufe zwischen Abrechnung und Saisonwechsel. */
export function sommerEinkaeufe(gameState: GameState, teamId: string) {
  const von = gameState.seasonState.sommerGeldToepfe?.[teamId]?.angelegtAm;
  const bis = sommerUrteilVon(gameState, teamId)?.angelegtAm;
  if (!von || !bis) return { zeilen: [] as SommerZeile[], summe: 0 };
  const kaeufe = (gameState.transferHistory ?? []).filter((t) => t.transferType === "buy" && t.toTeamId === teamId && t.happenedAt >= von && t.happenedAt <= bis);
  const zeilen: SommerZeile[] = kaeufe.map((t) => ({ id: t.id, titel: t.playerName ?? gameState.players.find((p) => p.id === t.playerId)?.name ?? "Neuzugang", betrag: t.fee }));
  const handgeld = r2(kaeufe.reduce((summe, t) => summe + (t.handgeld ?? 0) + (t.vermittlerGebuehr ?? 0), 0));
  if (handgeld > 0.004) zeilen.push({ id: "handgeld", titel: "Handgeld und Gebühren", betrag: handgeld });
  return { zeilen, summe: r2(zeilen.reduce((summe, z) => summe + z.betrag, 0)) };
}

/** Wie viele Ziele der abgeschlossenen Saison geschafft wurden. */
export function zieleDerVorsaison(gameState: GameState, teamId: string): { geschafft: number; gesamt: number } | null {
  const logs = gameState.seasonState.objectiveRewardApplyLogs ?? [];
  const letzte = logs.filter((l) => l.seasonId !== gameState.season.id).at(-1);
  const ziele = (letzte?.payload.ziele ?? []).filter((z) => z.teamId === teamId && (z.status === "completed" || z.status === "failed"));
  return ziele.length ? { geschafft: ziele.filter((z) => z.status === "completed").length, gesamt: ziele.length } : null;
}
