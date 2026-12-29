/**
 * KI-KLUBS GEBEN IHR GELD AUS (Stempel `kiGeldNutzen`, Doku `docs/regeln/ki-geld-nutzen.md`): die eine Stelle für Kaderziel, Rücklage und Baugeld der KI-Klubs.
 * Gilt nur für echte KI-Klubs (Steuerung „ai“), nie für Menschen, auch nicht für delegierte Bereiche. Ohne die Regel liefert jede Funktion `null` bzw. den alten Wert.
 */
import { gmReserveC } from "@/lib/ai/gm-reserve";
import type { GameState, TeamGeneralManagerArchetype } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { GELD_VERTEILUNG } from "@/lib/resolve/geld-verteilung";
import { kiGeldNutzenAktivFuer } from "@/lib/resolve/ki-geld-nutzen";
import { getLeagueOf } from "@/lib/season/league-split";
import { apronLinienFaktoren } from "@/lib/season/apron-service";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { apronPrognoseFuer } from "@/lib/market/apron-prognose";
import { draftApronAktivFuer } from "@/lib/resolve/draft-apron";

/** Kaderziel eines KI-Klubs (Chris 22.12.: 16 Spieler plus 2 junge Nachwuchsspieler), wenn Geld und Gehalt es tragen. */
export const KI_KADER_VOLL = 16;

/** Anteil des Geldes über der Rücklage, der nach den Käufen eines Fensters in Gebäude geht, nach GM-Vorliebe. */
const BAU_ANTEIL: Readonly<Record<TeamGeneralManagerArchetype, number>> = {
  facility_architect: 1,
  systems_tinkerer: 0.8,
  talent_builder: 0.8,
  culture_keeper: 0.75,
  elite_curator: 0.7,
  depth_spammer: 0.7,
  rivalry_hawk: 0.6,
  star_chaser: 0.5,
  risk_gambler: 0.5,
  bargain_hunter: 0.4,
};

export function kiGeldBauAnteil(archetype: TeamGeneralManagerArchetype | null | undefined): number {
  return (archetype ? BAU_ANTEIL[archetype] : undefined) ?? 0.7;
}

export function istKiGeldKlub(gameState: GameState | null | undefined, teamId: string): boolean {
  if (!gameState || !kiGeldNutzenAktivFuer(gameState)) return false;
  if (getTeamControlSettings(gameState, teamId)?.controlMode === "ai") return true;
  // Im laufenden Startdraft auch jeder Klub, dessen Picks die KI macht (delegierter Draft): sie fuellt nach denselben Zielen.
  const draft = gameState.seasonState?.ligaDraft;
  return draft != null && draft.status !== "fertig" && draft.teams?.[teamId]?.autoPick === true;
}

/** Das Kaderziel: für KI-Klubs mindestens `KI_KADER_VOLL` (nie über `rosterMax`), sonst unverändert `opt`. */
export function kiGeldKaderZiel(gameState: GameState, teamId: string, opt: number, rosterMax: number): number {
  return istKiGeldKlub(gameState, teamId) ? Math.max(opt, Math.min(KI_KADER_VOLL, rosterMax)) : opt;
}

function archetypVon(gameState: GameState, teamId: string): TeamGeneralManagerArchetype | null {
  return getTeamGeneralManager(gameState, teamId)?.profile?.archetype ?? null;
}

/** GM-Typen, die breit einkaufen: kein früher Star-Griff, egal wie ehrgeizig der Klub ist. */
const BREITE_GMS: ReadonlySet<TeamGeneralManagerArchetype> = new Set(["depth_spammer", "bargain_hunter", "culture_keeper"]);

/** Wie viele der ersten Draft-Picks höher greifen (Chris 22.12.: „die Mavericks sind doch auch so ein Star-Chaser-Team. Also von sich aus schon“): Ehrgeiz des Klubs und GM. */
export function kiGeldSterne(gameState: GameState, teamId: string): number {
  const gm = archetypVon(gameState, teamId);
  if (gm && BREITE_GMS.has(gm)) return 0;
  const ehrgeiz = gameState.teamIdentities?.find((i) => i.teamId === teamId)?.ambition ?? 5;
  if (gm === "star_chaser" || ehrgeiz >= 8.5) return 3;
  return ehrgeiz >= 7 || gm === "elite_curator" || gm === "risk_gambler" ? 1 : 0;
}

/** Abstand zur geschätzten Linie: der Gehalts-Median der Liga liegt am Draftende etwas unter den sicheren Einnahmen, gebuchte Gehälter leicht über den Draft-Preisen. */
const SPARER_LINIEN_ABSTAND = 0.9;

/** Regel `draftApron`: Sparer bleiben unter der 1. Linie, alle anderen dürfen leicht darüber (an ihr entlanghangeln). Beides hält Abstand zur 2. Linie, die Schätzung streut. */
export const DRAFT_APRON_SPARER = 0.95;
export const DRAFT_APRON_KI = 1.07;

/**
 * Gehaltsgrenze eines KI-Klubs im Startdraft; `undefined` = keine Grenze. Mindestkader und Zielkader gehen vor (`draft-builder.ts`).
 *
 * Mit `draftApron` (Chris 29.12.: „die sollten auf jeden Fall nicht über den Second Apron kommen … der erste ist ja noch okay“): je KI-Klub an der
 * vorausgeschätzten 1. Linie SEINER Liga (`apronPrognoseFuer`, zieht mit jedem Pick die Gehälter aller Klubs nach).
 * Ohne die Regel: nur Sparer-GMs (Chris 22.12. zu den Cash Creators), geschätzte 2. Linie aus den sicheren Einnahmen der Liga.
 */
export function kiGeldGehaltsGrenze(gameState: GameState, teamId: string): number | undefined {
  const sparer = archetypVon(gameState, teamId) === "bargain_hunter";
  if (draftApronAktivFuer(gameState)) {
    const prognose = apronPrognoseFuer(gameState, teamId);
    if (prognose) return prognose.line1 * (sparer ? DRAFT_APRON_SPARER : DRAFT_APRON_KI);
  }
  if (!sparer) return undefined;
  const liga = getLeagueOf(gameState, teamId);
  const einnahmen = gameState.teams
    .filter((t) => getLeagueOf(gameState, t.teamId) === liga)
    .map((t) => festeEinnahmenFuer(gameState, t.teamId))
    .sort((a, b) => a - b);
  const median = einnahmen.length ? einnahmen[Math.floor(einnahmen.length / 2)]! : 0;
  return median > 0 ? apronLinienFaktoren(gameState).line2 * median * SPARER_LINIEN_ABSTAND : undefined;
}

/** GM-Typen, die auf Angriff spielen: sie planen den ersten Draft bis zum Saisonende. */
const OFFENSIVE_GMS: ReadonlySet<TeamGeneralManagerArchetype> = new Set(["star_chaser", "risk_gambler", "rivalry_hawk"]);
/** Diese GMs tun das auch, wenn ihr Klub sehr ehrgeizig ist (Chris 22.12.: „Loaded Dice … wieso haben die denn so viel?“). Sparer und Kuratoren nie. */
const OFFENSIV_BEI_EHRGEIZ: ReadonlySet<TeamGeneralManagerArchetype> = new Set(["systems_tinkerer", "talent_builder", "facility_architect", "depth_spammer"]);
const OFFENSIV_AB_EHRGEIZ = 7;

/** Kasse, die ein offensiver Klub nach dem Startdraft mindestens behält (nie ins Minus während der Saison). */
export const KI_OFFENSIV_KASSE_MIN = 12;
/** Geplante Kasse am Saisonende (Chris 22.12.: „dass die irgendwo vielleicht bei 20 bis 30 rauskommen und nicht bei 100“). */
export const KI_OFFENSIV_ENDE_ZIEL = 22;
/** Offensive Klubs verlangen je Pick etwas mehr als den Platz-Schnitt, sonst bleibt am Ende Geld liegen, für das kein Platz mehr frei ist. */
export const KI_OFFENSIV_PLATZ_ANTEIL = 1.1;
/**
 * Um so viel liegen die Einnahmen der Saisonprognose über den zu Draft-Beginn planbaren (gemessen 22.12.: 16 bis 17 C): Fans und Marketing wachsen mit dem Kader,
 * dazu Leistungsteil des Sponsors und Vorstandsziele.
 */
export const KI_OFFENSIV_MEHR_EINNAHMEN = 14;

export function kiGeldOffensiv(gameState: GameState, teamId: string): boolean {
  const gm = archetypVon(gameState, teamId);
  if (!gm || !istKiGeldKlub(gameState, teamId)) return false;
  const ehrgeiz = gameState.teamIdentities?.find((i) => i.teamId === teamId)?.ambition ?? 5;
  return OFFENSIVE_GMS.has(gm) || (OFFENSIV_BEI_EHRGEIZ.has(gm) && ehrgeiz >= OFFENSIV_AB_EHRGEIZ);
}

/** Rücklage in C nach GM-Charakter und Finanzwert; `null` = Regel gilt für dieses Team nicht (dann die alte Rücklage). */
export function kiGeldRuecklage(gameState: GameState, teamId: string): number | null {
  if (!istKiGeldKlub(gameState, teamId)) return null;
  const ruecklage = gmReserveC(archetypVon(gameState, teamId), gameState.teamIdentities?.find((i) => i.teamId === teamId)?.finances);
  const draft = gameState.seasonState?.ligaDraft;
  return draft != null && draft.status !== "fertig" && kiGeldOffensiv(gameState, teamId) ? Math.min(ruecklage, KI_OFFENSIV_KASSE_MIN) : ruecklage;
}

/**
 * Baugeld nach einem Fenster (die Käufe sind durch): der GM-Anteil von allem, was über Rücklage und Verlängerungsreserve liegt, abzüglich des diese Saison
 * schon aus dem Überschuss Verbauten. Unter dem Mindestkader wird nicht gebaut. `null` = Regel gilt nicht.
 */
export function kiGeldBaurest(gameState: GameState, teamId: string, schonVerbaut: number): number | null {
  const ruecklage = kiGeldRuecklage(gameState, teamId);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (ruecklage == null || !team) return null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  if (kader.length < GELD_VERTEILUNG.bau.mindestKader) return 0;
  const auslaufend = kader.filter((r) => r.contractLength <= 1).reduce((s, r) => s + (r.salary ?? 0), 0);
  const ueber = Math.max(0, (team.cash ?? 0) - ruecklage - GELD_VERTEILUNG.bau.verlaengerungAnteil * auslaufend);
  const anteil = kiGeldBauAnteil(archetypVon(gameState, teamId));
  return Math.max(0, anteil * (ueber + Math.max(0, schonVerbaut)) - Math.max(0, schonVerbaut));
}
