/**
 * REGEL TDM_SKILLS, STANDARD AUS (Schritt 1 des Skill-Konzepts, Motor `arena-engine/82-15-tdm-skills.js`, docs/regeln/tdm-skills.md; 31.12.): im TDM ersetzt
 * ein Skill einen Schlag.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.tdmSkills`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TDM_SKILLS` (Server):
 *   nicht gesetzt | "alt" | "aus"     keine Skills (Standard)
 *   "an" | "neu"                      Skills fuer neue Spiele sofort, fuer laufende erst ab dem naechsten Saisonwechsel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmSkills = "alt" | "neu";

export type TdmSkillsWechsel = RegelWechsel<TdmSkills>;

export type TdmSkillsStempel = RegelStempel<TdmSkills>;

export const TDM_SKILLS_VORGABE: TdmSkills = "alt";

const kern = definiereRegelStempel<TdmSkills>({
  feld: "tdmSkills",
  envName: "OLY_TDM_SKILLS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_SKILLS_VORGABE,
  // Nachruesten nur am Saisonwechsel (dort wird spaeter auch ausgelost): ein laufender Spielstand wechselt nie mitten in der Saison auf Skills.
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmSkillsSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function tdmSkillsStempelNachLaden(gameState: RegelStempelQuelle, schalter: TdmSkills = tdmSkillsSchalter()): TdmSkillsStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.tdmSkills`. Rein und idempotent. */
export function stempleTdmSkills<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function tdmSkillsFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TdmSkills {
  return kern.fuer(gameState, matchdayId);
}

/** Umschlag-Feld fuer TDM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function tdmSkillsUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { tdmSkills?: "an" } {
  return tdmSkillsFuer(gameState, matchdayId) === "neu" ? { tdmSkills: "an" } : {};
}
