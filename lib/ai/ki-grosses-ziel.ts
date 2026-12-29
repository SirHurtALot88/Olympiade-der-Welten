/**
 * DAS GROSSE ZIEL (29.12., Regel `kiGrossesZiel`, Doku `docs/regeln/ki-grosses-ziel.md`): ein KI-Klub bündelt sein Kaufgeld auf EINEN möglichst
 * starken Spieler, der zu seiner Linie passt, und füllt den Rest mit dem, was übrig ist. Nur die Kaufseite; die Rechnung steht in `kaeufer-gebot.ts`.
 *
 *  - Grundbedarf zuerst: unter dem Mindestkader gibt es kein großes Ziel.
 *  - Groß = er käme beim Klub unter die besten drei (Hauptachse der Linie, ohne Linie die Summe der vier Achsen).
 *  - Höchstens ein großer Einkauf je Fenster (offene und in diesem Fenster gebuchte Käufe zählen).
 *  - Keine neuen Schulden: Preis plus Gehaltsrest muss aus Kasse und sicheren Einnahmen gehen, die Reserve des Managers bleibt liegen.
 */
import { klubPlanReserveFuer } from "@/lib/ai/klub-plan-reserve";
import { managerPlanungFuer } from "@/lib/ai/manager-planung";
import { ACHSEN, achsWerte, philosophieFuer, type AchsWerte } from "@/lib/ai/klub-philosophie";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istJeSpieltagSaison, ungebuchterAnteil } from "@/lib/finance/finanzen-je-spieltag";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { getTeamAnnualLoanInstallment } from "@/lib/finance/loan-service";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import { kiGrossesZielFuer } from "@/lib/resolve/ki-grosses-ziel";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const GROSSES_ZIEL = {
  /** So viele eigene Spieler bilden die Spitze: wer mindestens so gut wie der schwächste davon ist, ist ein großer Einkauf. */
  spitzeAus: 3,
  /** So weit über die Forderung geht der Klub für sein großes Ziel. */
  aufschlag: 0.15,
} as const;

export type GrossesZiel = {
  /** Wie stark ein Spieler auf dem Maßstab des Klubs ist (höher = besser). */
  staerke: (werte: AchsWerte) => number;
  /** Ab dieser Stärke zählt er als großer Einkauf. */
  schwelle: number;
  /** Höchstens so viel Geld (Ablöse plus Gehaltsrest) ist ohne neue Schulden frei. */
  tragbar: number;
  /** Anteil des Jahresgehalts, den ein Neuzugang jetzt noch kostet. */
  gehaltAnteil: number;
};

/** Was ein Klub ohne neue Schulden für einen Zugang ausgeben kann (Ablöse plus Gehalt bis Saisonende bzw. für die neue Saison). */
export function tragbarFuer(gameState: GameState, teamId: string): { tragbar: number; gehaltAnteil: number } {
  const reserve = klubPlanReserveFuer(gameState, teamId, managerPlanungFuer(gameState, teamId));
  const naechste = isSeasonEndPhase(gameState.gamePhase ?? "season_active");
  if (!naechste && istJeSpieltagSaison(gameState)) {
    return { tragbar: kassenPrognose(gameState, teamId).tief - reserve, gehaltAnteil: ungebuchterAnteil(gameState, teamId) };
  }
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const gehaelter = gameState.rosters
    .filter((r) => r.teamId === teamId && (!naechste || (r.contractLength ?? 0) > 1))
    .reduce((s, r) => s + (r.salary ?? 0), 0);
  return { tragbar: kasse + festeEinnahmenFuer(gameState, teamId) - gehaelter - getTeamAnnualLoanInstallment(gameState, teamId) - reserve, gehaltAnteil: 1 };
}

/** Hat der Klub in diesem Fenster (gleiche Saison und gleicher Spieltag) schon einen großen Spieler geholt, oder wartet gerade einer auf ihn? */
function schonGross(gameState: GameState, teamId: string, staerkeJe: (playerId: string) => number, schwelle: number): boolean {
  const saison = gameState.season.id;
  const spieltag = gameState.matchdayState?.matchdayId ?? null;
  const ids = [
    ...(gameState.transferHistory ?? [])
      .filter((t) => t.seasonId === saison && (t.matchdayId ?? null) === spieltag && t.toTeamId === teamId && t.transferType === "buy")
      .map((t) => t.playerId),
    ...(gameState.seasonState.angebote ?? [])
      .filter((a) => a.seasonId === saison && a.kaeuferTeamId === teamId && ["offen", "gegenforderung", "angenommen"].includes(a.status))
      .map((a) => a.playerId),
    ...(gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.teamId === teamId).map((v) => v.playerId),
  ];
  return ids.some((id) => staerkeJe(id) >= schwelle);
}

/** Das große Ziel eines KI-Klubs in diesem Lauf; `null` = Regel aus, Grundbedarf offen, schon erledigt oder kein Geld. Nur für KI-Klubs aufrufen. */
export function grossesZielFuer(gameState: GameState, teamId: string): GrossesZiel | null {
  if (kiGrossesZielFuer(gameState) !== "neu") return null;
  const eigeneIds = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  const identity = gameState.teamIdentities.find((i) => i.teamId === teamId);
  if (eigeneIds.length < Math.max(MINDESTKADER, identity?.playerMin ?? 0)) return null;
  const linie = philosophieFuer(gameState, teamId);
  const staerke = linie ? (w: AchsWerte) => w[linie.haupt] : (w: AchsWerte) => ACHSEN.reduce((s, a) => s + w[a], 0);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeId = (id: string) => staerke(achsWerte(spieler.get(id)));
  const eigene = eigeneIds.map(jeId).sort((a, b) => b - a);
  const schwelle = eigene[GROSSES_ZIEL.spitzeAus - 1] ?? 0;
  if (schonGross(gameState, teamId, jeId, schwelle)) return null;
  const { tragbar, gehaltAnteil } = tragbarFuer(gameState, teamId);
  if (!(tragbar > 0)) return null;
  return { staerke, schwelle, tragbar, gehaltAnteil };
}
