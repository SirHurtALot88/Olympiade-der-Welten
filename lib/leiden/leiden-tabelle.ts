/**
 * ZAHLEN DER LANGZEIT-LEIDEN (23.12., Stempel `spielerLeiden`, `docs/regeln/spieler-leiden.md`). Eine Wahrheit für Wirkung, Häufigkeit, Dauer und Behandlung;
 * Namen, Attribute und Texte stehen in `leiden-anzeige.ts`.
 */
import type { SpecialistWingVariant } from "@/lib/facilities/facility-catalog";
import type { LeidenId } from "./leiden-icons";
import { leidenDef } from "./leiden-anzeige";

/** Abzug auf das Hauptattribut je Stufe (Anteil vom unbelasteten Wert); das Zweitattribut trägt die Hälfte. */
export const LEIDEN_ABZUG = [0.05, 0.12, 0.25] as const;
/** Anteil, um den der Trainingszuwachs je Stufe sinkt. */
export const LEIDEN_TRAINING_MINUS = [0.1, 0.25, 0.45] as const;
export const LEIDEN_MORAL_SEELISCH = [-3, -7, -12] as const;
export const LEIDEN_MORAL_KOERPERLICH = [-1, -3, -5] as const;

/** Körper und Motorik behandelt jede Reha-Stufe, Kopf und Umgang erst der Psychologische Dienst (Reha ab Stufe 3). */
export function leidenArt(id: LeidenId): "koerper" | "seele" {
  const b = leidenDef(id).bereich;
  return b === "men" || b === "soc" ? "seele" : "koerper";
}

export const PSYCHOLOGISCHER_DIENST_AB = 3;
/** Behandlungsplätze je Reha-Stufe (0 bis 5). */
export const BEHANDLUNGS_PLAETZE = [0, 1, 1, 2, 3, 4] as const;
export const HEILUNG_KOERPER_JE_STUFE = 0.12;
export const HEILUNG_SEELE_JE_STUFE = 0.15;
/** „Leicht“ trainieren schont: Heilung schneller. */
export const HEILUNG_SCHONEN = 1.25;
/** Auslandsklubs haben keine Gebäude: sie heilen wie mit dieser Reha-Stufe (Platz immer frei). */
export const AUSLAND_REHA_STUFE = 3;

/** Höchste Stufe je Leiden (Heimweh bleibt höchstens mittel). */
export function hoechstStufe(id: LeidenId): 1 | 2 | 3 {
  return id === "heimweh" ? 2 : 3;
}

/** Bleibender Anteil eines SCHWER begonnenen Leidens (teils bleibend); 0 = heilt ganz. */
export const BLEIBT_ANTEIL: Partial<Record<LeidenId, number>> = {
  grobmotorik: 0.5,
  feinmotorik: 0.5,
  sehschwaeche: 0.5,
  ptbs: 0.5,
  kreislaufschwaeche: 1 / 3,
};

/** Chance, dass ein an sich chronisches Leiden wirklich bleibt. Über alle Fälle rund jeder zwanzigste. */
export const CHRONISCH_CHANCE = 0.2;

/** Würfel der Stufe: leicht, mittel, schwer. */
export const STUFEN_ANTEIL = [0.5, 0.33, 0.17] as const;
/** Mittlere Dauer in Spieltagen je Stufe. */
export const DAUER_MITTEL = [8, 20, 40] as const;
export const DAUER_MINDESTENS = 3;

/* ---- Behandlung mit Kosten (Stempel `leidenBehandlung`, 24.12.) -------------------------------------------------- */

/**
 * Preis je Spieltag und Fall als Anteil vom TAGESGEHALT (Jahresgehalt / Spieltage), je Stufe des Gebäudes, das den Platz stellt.
 * PM 21.12.: 15 %. Höhere Stufe = günstiger (Koordinator 24.12.).
 */
export const BEHANDLUNG_ANTEIL_REHA = [0, 0.15, 0.14, 0.13, 0.12, 0.1] as const;
export const BEHANDLUNG_ANTEIL_SPEZ = [0, 0, 0, 0.11, 0.095, 0.08] as const;
/** Der Spezialtrakt behandelt ab dieser Stufe, je Variante nur seine Leiden, mit eigenen Plätzen. */
export const SPEZ_BEHANDLUNG_AB = 3;
export const SPEZ_PLAETZE = [0, 0, 0, 1, 2, 3] as const;
export const SPEZ_BEHANDELT: Record<SpecialistWingVariant, readonly LeidenId[]> = {
  power_gym: ["chronische-schmerzen"],
  agility_track: ["grobmotorik", "feinmotorik"],
  mind_lab: ["konzentrationsnebel", "angststoerung"],
  social_studio: ["abschottung", "sucht"],
};

/* ---- Verweigerung (sehr selten, nur schwere Fälle) --------------------------------------------------------------- */

/** Chance je Spieltag für einen passenden schweren Fall, den nächsten Spieltag nicht anzutreten. */
export const VERWEIGERUNG_CHANCE = 0.05;
/** Passende Eigenschaft erhöht sie, eine laufende Behandlung halbiert sie. */
export const VERWEIGERUNG_VERANLAGT = 1.5;
export const VERWEIGERUNG_IN_BEHANDLUNG = 0.5;

/** Die KI behandelt nur, wenn die Kasse das Vielfache der erwarteten Gesamtkosten trägt. */
export const KI_BEHANDLUNG_KASSE_FAKTOR = 2;

/* ---- Häufigkeit ------------------------------------------------------------------------------------------------- */

/** Neue Fälle je Saison in 40 Teams (PM 21.12.). Ausland entsprechend je Klub. */
export const FAELLE_JE_SAISON_40 = 25;
/** Davon höchstens so viele ohne jeden Anlass (Chris 23.12.: „nur in sehr seltenen Fällen einfach so“). */
export const OHNE_ANLASS_ANTEIL = 0.05;
/**
 * WEICHE BREMSE statt Deckel: Die Anlass-Chancen werden mit ((Soll+P)/(Ist+P))² der laufenden Saison malgenommen, in diesen Grenzen.
 * Damit hängt die Zahl der Fälle nicht daran, wie oft ein Anlass in einem Spielstand wirklich vorkommt. Ohne Anlass entsteht auch mit Boost nichts.
 */
export const BREMSE = { polster: 3, hoch: 2, min: 0.1, max: 4 } as const;
/** Auslandsspieler haben weniger sichtbare Anlässe (keine Stimmung, keine Einsatzliste): ihre Chancen zählen höher. */
export const AUSLAND_ANLASS_FAKTOR = 2.5;
