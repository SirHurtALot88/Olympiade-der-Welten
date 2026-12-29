/**
 * DAS GROSSE ZIEL (29.12., Regel `kiGrossesZiel`, Doku `docs/regeln/ki-grosses-ziel.md`): ein KI-Klub bündelt sein Kaufgeld auf EINEN möglichst
 * starken Spieler, der zu seiner Linie passt, und füllt den Rest mit dem, was übrig ist. Nur die Kaufseite; die Rechnung steht in `kaeufer-gebot.ts`.
 *
 *  - Grundbedarf zuerst: unter dem Mindestkader gibt es kein großes Ziel.
 *  - Groß = er käme beim Klub unter die besten drei (Hauptachse der Linie, ohne Linie die Summe der vier Achsen).
 *  - Höchstens ein großer Einkauf je Fenster (offene und in diesem Fenster gebuchte Käufe zählen).
 *  - Keine neuen Schulden: Preis plus Gehaltsrest muss aus Kasse und sicheren Einnahmen gehen, die Reserve des Managers bleibt liegen.
 */
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { klubPlanPufferFuer, klubPlanReserveFuer } from "@/lib/ai/klub-plan-reserve";
import { managerPlanungFuer } from "@/lib/ai/manager-planung";
import { ACHSEN, achsWerte, philosophieFuer, type AchsWerte } from "@/lib/ai/klub-philosophie";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istJeSpieltagSaison, ungebuchterAnteil } from "@/lib/finance/finanzen-je-spieltag";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { getTeamAnnualLoanInstallment, getTeamOutstandingDebt } from "@/lib/finance/loan-service";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import { kiGrossesZielFuer } from "@/lib/resolve/ki-grosses-ziel";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

/** Schulden über den festen Jahreseinnahmen: kein Topkauf (Prüfung des Schulden-Threads, `schulden-lage.ts`). */
function zuHochVerschuldet(gameState: GameState, teamId: string): boolean {
  const einnahmen = festeEinnahmenFuer(gameState, teamId);
  return einnahmen > 0 && getTeamOutstandingDebt(gameState, teamId) > einnahmen;
}

export const GROSSES_ZIEL = {
  /** So viele eigene Spieler bilden die Spitze: wer mindestens so gut wie der schwächste davon ist, ist ein großer Einkauf. */
  spitzeAus: 3,
  /** So weit über die Forderung geht der Klub für sein großes Ziel. */
  aufschlag: 0.15,
  /** So viele Saisons bleibt das Geld höchstens fürs Sparziel liegen (die Saison des Beginns zählt mit). */
  sparSaisons: 2,
  /** Während des Sparens nur Zugänge bis zu diesem Anteil des freien Geldes (Lücken günstig füllen). */
  sparKleinAnteil: 0.15,
  /** Umschichten auch bei Platz im Kader, wenn das freie Geld unter diesem Anteil dessen liegt, was mit dem Verkauf möglich wäre. */
  geldKnapp: 0.75,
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
  /** Jährlicher Überschuss der festen Einnahmen über die Gehälter, den die Vorschau noch nicht mitzählt: so viel Gehalt trägt sich selbst. */
  ueberschuss: number;
  /** Der große Einkauf dieses Fensters steht schon: nur noch günstig auffüllen. */
  erledigt: boolean;
};

/** Ablöse, die neben diesem Gehalt noch tragbar ist. */
export function grenzeFuerGehalt(ziel: Pick<GrossesZiel, "tragbar" | "gehaltAnteil" | "ueberschuss">, gehalt: number): number {
  return ziel.tragbar - Math.max(0, gehalt - ziel.ueberschuss) * ziel.gehaltAnteil;
}

export function saisonNummer(gameState: GameState): number {
  return Number(/(\d+)/.exec(gameState.season.id)?.[1] ?? 1);
}

/** Läuft für den Klub gerade ein Sparziel (höchstens zwei Saisons lang)? */
export function sparzielLaeuft(gameState: GameState, teamId: string): boolean {
  if (kiGrossesZielFuer(gameState) !== "neu") return false;
  const eintrag = gameState.seasonState.kiSparziel?.[teamId];
  return eintrag != null && saisonNummer(gameState) - eintrag.seit < GROSSES_ZIEL.sparSaisons;
}

/**
 * Sparen die genannten Klubs? Beginnt ein Sparziel (Saison merken) und löscht alte Einträge; nach Ablauf bleibt der Eintrag eine Saison stehen,
 * damit das Sparen nicht sofort neu beginnt.
 */
export function merkeSparziele(gameState: GameState, teamIds: ReadonlySet<string>): GameState {
  if (kiGrossesZielFuer(gameState) !== "neu") return gameState;
  const jetzt = saisonNummer(gameState);
  const alt = gameState.seasonState.kiSparziel ?? {};
  const neu = Object.fromEntries(Object.entries(alt).filter(([, e]) => jetzt - e.seit <= GROSSES_ZIEL.sparSaisons));
  for (const teamId of teamIds) if (!neu[teamId]) neu[teamId] = { seit: jetzt };
  if (JSON.stringify(neu) === JSON.stringify(alt)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiSparziel: neu } };
}

/** Darf für diesen Klub ein neues Sparziel beginnen oder eines weiterlaufen? Nach zwei Saisons ist erst eine Saison Pause. */
export function darfSparen(gameState: GameState, teamId: string): boolean {
  const eintrag = gameState.seasonState.kiSparziel?.[teamId];
  return eintrag == null || saisonNummer(gameState) - eintrag.seit < GROSSES_ZIEL.sparSaisons;
}

/** Wie viel der Klub bis in zwei Saisons für sein Ziel zusammenbringen kann: heute freies Geld, Erlöse der Abgaben abseits der Linie und der Überschuss. */
export function erreichbarFuer(gameState: GameState, teamId: string, freiJetzt: number): number {
  const abgaben = (klubPlanVon(gameState, teamId)?.kader ?? []).filter((k) => k.urteil === "abgeben" && k.grund === "linie");
  const gehaelter = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);
  const ueberschuss = Math.max(0, festeEinnahmenFuer(gameState, teamId) - gehaelter);
  return freiJetzt + abgaben.reduce((s, k) => s + (k.mindestpreis ?? 0), 0) + GROSSES_ZIEL.sparSaisons * ueberschuss;
}

/** Was ein Klub ohne neue Schulden für einen Zugang ausgeben kann (Ablöse plus Gehalt bis Saisonende bzw. für die neue Saison). */
export function tragbarFuer(gameState: GameState, teamId: string): { tragbar: number; gehaltAnteil: number; ueberschuss: number } {
  const planung = managerPlanungFuer(gameState, teamId);
  const naechste = isSeasonEndPhase(gameState.gamePhase ?? "season_active");
  if (!naechste && istJeSpieltagSaison(gameState)) {
    // Die Vorschau rechnet Gehälter, Raten und Unterhalt schon mit: hier nur noch der Puffer des Managers. Der Tiefpunkt liegt bei Überschuss-Klubs am
    // Anfang, das neue Gehalt zahlt sich dann aus den laufenden Einnahmen.
    const gehaelter = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);
    return {
      tragbar: kassenPrognose(gameState, teamId).tief - klubPlanPufferFuer(gameState, teamId, planung),
      gehaltAnteil: ungebuchterAnteil(gameState, teamId),
      ueberschuss: Math.max(0, festeEinnahmenFuer(gameState, teamId) - gehaelter),
    };
  }
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const gehaelter = gameState.rosters
    .filter((r) => r.teamId === teamId && (!naechste || (r.contractLength ?? 0) > 1))
    .reduce((s, r) => s + (r.salary ?? 0), 0);
  return { tragbar: kasse + festeEinnahmenFuer(gameState, teamId) - gehaelter - getTeamAnnualLoanInstallment(gameState, teamId) - klubPlanReserveFuer(gameState, teamId, planung), gehaltAnteil: 1, ueberschuss: 0 };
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

/**
 * Das große Ziel eines KI-Klubs in diesem Lauf; `null` = Regel aus, Grundbedarf offen, schon erledigt oder zu hoch verschuldet. Ohne tragbares Geld
 * (`tragbar <= 0`) bleibt es als Sparziel bestehen. Nur für KI-Klubs aufrufen.
 */
export function grossesZielFuer(gameState: GameState, teamId: string): GrossesZiel | null {
  if (kiGrossesZielFuer(gameState) !== "neu") return null;
  const eigeneIds = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  const identity = gameState.teamIdentities.find((i) => i.teamId === teamId);
  if (eigeneIds.length < Math.max(MINDESTKADER, identity?.playerMin ?? 0)) return null;
  if (zuHochVerschuldet(gameState, teamId)) return null;
  const linie = philosophieFuer(gameState, teamId);
  const staerke = linie ? (w: AchsWerte) => w[linie.haupt] : (w: AchsWerte) => ACHSEN.reduce((s, a) => s + w[a], 0);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeId = (id: string) => staerke(achsWerte(spieler.get(id)));
  const eigene = eigeneIds.map(jeId).sort((a, b) => b - a);
  const schwelle = eigene[GROSSES_ZIEL.spitzeAus - 1] ?? 0;
  return { staerke, schwelle, ...tragbarFuer(gameState, teamId), erledigt: schonGross(gameState, teamId, jeId, schwelle) };
}
