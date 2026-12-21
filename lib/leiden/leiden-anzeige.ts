/**
 * Anzeige-Daten der 14 Langzeit-Leiden: Name, Bereich, betroffene Attribute, Hover-Text.
 * Reine Texte, keine Rechnung (Zahlen stehen später in `leiden-tabelle.ts`, Konzept L1).
 * Ton: ernst und knapp (PM-Entscheid 21.12.); Humor gehört nicht in die Akte.
 * Bereiche entsprechen den vier Achsen POW/SPE/MEN/SOC (`ACHSEN_FARBE_HEX`).
 */
import type { LeidenId } from "./leiden-icons";

export type LeidenBereich = "pow" | "spe" | "men" | "soc";
export type LeidenVerlauf = "heilbar" | "chronisch" | "teils bleibend";

export interface LeidenDef {
  id: LeidenId;
  name: string;
  bereich: LeidenBereich;
  /** Attribut mit dem vollen Abzug. */
  primaer: string;
  /** Attribut mit dem halben Abzug. */
  zweit: string;
  verlauf: LeidenVerlauf;
  /** Kurztext für den Hover (ein bis zwei Sätze, ohne Zahlen). */
  hover: string;
}

export const LEIDEN_BEREICH: Record<LeidenBereich, { name: string; kurz: string }> = {
  pow: { name: "Körper", kurz: "POW" },
  spe: { name: "Motorik und Sinne", kurz: "SPE" },
  men: { name: "Kopf und Seele", kurz: "MEN" },
  soc: { name: "Umgang", kurz: "SOC" },
};

export const LEIDEN: readonly LeidenDef[] = [
  { id: "chronische-schmerzen", name: "Chronische Schmerzen", bereich: "pow", primaer: "Power", zweit: "Stamina", verlauf: "chronisch",
    hover: "Anhaltender Schmerz im Körper, der in Schüben kommt. Schwächt Power und Stamina und bremst das Training. Reha-Zentrum und Schonung lindern ihn." },
  { id: "auszehrung", name: "Auszehrung", bereich: "pow", primaer: "Stamina", zweit: "Health", verlauf: "heilbar",
    hover: "Dauerbelastung ohne Erholung hat den Körper ausgebrannt. Schwächt Stamina und Health. Mit Schonung heilt es von selbst, langsam." },
  { id: "kreislaufschwaeche", name: "Kreislaufschwäche", bereich: "pow", primaer: "Health", zweit: "Stamina", verlauf: "teils bleibend",
    hover: "Der Kreislauf trägt die Belastung nicht mehr. Schwächt Health und Stamina. Schwere Fälle bleiben zum Teil bestehen." },
  { id: "grobmotorik", name: "Grobmotorik-Störung", bereich: "spe", primaer: "Speed", zweit: "Power", verlauf: "teils bleibend",
    hover: "Zittern und ungelenke Bewegungen. Schwächt Speed und Power. Schwere Fälle bleiben zur Hälfte. Behandlung: Spezialtrakt Parcours." },
  { id: "feinmotorik", name: "Feinmotorik-Störung", bereich: "spe", primaer: "Dexterity", zweit: "Awareness", verlauf: "teils bleibend",
    hover: "Die Hände gehorchen nicht mehr genau. Schwächt Dexterity und Awareness. Schwere Fälle bleiben zur Hälfte. Behandlung: Spezialtrakt Parcours." },
  { id: "sehschwaeche", name: "Sehschwäche", bereich: "spe", primaer: "Awareness", zweit: "Dexterity", verlauf: "teils bleibend",
    hover: "Das Sehvermögen lässt nach. Schwächt Awareness und Dexterity. Hilfsmittel im Reha-Zentrum gleichen einen Teil aus." },
  { id: "gleichgewicht", name: "Gleichgewichtsstörung", bereich: "spe", primaer: "Speed", zweit: "Awareness", verlauf: "chronisch",
    hover: "Schwindel, meist nach einer Kopfverletzung, kommt in Schüben. Schwächt Speed und Awareness und erhöht die Verletzungsgefahr." },
  { id: "depression", name: "Depression", bereich: "men", primaer: "Will", zweit: "Determination", verlauf: "heilbar",
    hover: "Langanhaltende seelische Erkrankung. Schwächt Will und Determination, senkt Moral und Trainingsrate. Heilbar, Rückfälle sind möglich." },
  { id: "angststoerung", name: "Angststörung", bereich: "men", primaer: "Will", zweit: "Awareness", verlauf: "heilbar",
    hover: "Versagensangst, oft vor wichtigen Spielen. Schwächt Will und Awareness. Psychologischer Dienst und Denklabor helfen." },
  { id: "ptbs", name: "Posttraumatische Belastung", bereich: "men", primaer: "Will", zweit: "Spirit", verlauf: "teils bleibend",
    hover: "Folge eines schweren Erlebnisses. Schwächt Will und Spirit. Schwere Fälle bleiben zur Hälfte. Behandlung: Psychologischer Dienst." },
  { id: "konzentrationsnebel", name: "Konzentrationsnebel", bereich: "men", primaer: "Intelligence", zweit: "Awareness", verlauf: "heilbar",
    hover: "Der Kopf wird nicht klar, Gedanken zerfasern. Schwächt Intelligence und Awareness. Heilt langsam, das Denklabor beschleunigt es." },
  { id: "abschottung", name: "Abschottung", bereich: "soc", primaer: "Charisma", zweit: "Spirit", verlauf: "heilbar",
    hover: "Der Spieler zieht sich zurück. Schwächt Charisma und Spirit. Beziehungen wachsen nicht, der Zusammenhalt im Team sinkt." },
  { id: "sucht", name: "Sucht", bereich: "soc", primaer: "Will", zweit: "Spirit", verlauf: "chronisch",
    hover: "Abhängigkeit (Glücksspiel, Alkohol, Ruhm). Schwächt Will und Spirit. Rückfälle sind der Normalfall, die Heilung dauert lange." },
  { id: "heimweh", name: "Heimweh", bereich: "soc", primaer: "Spirit", zweit: "Charisma", verlauf: "heilbar",
    hover: "Der Wechsel zu einem neuen Team oder in ein anderes Land belastet. Schwächt Spirit und Charisma. Nur im ersten Jahr, vergeht mit der Zeit." },
];

const NACH_ID = new Map<LeidenId, LeidenDef>(LEIDEN.map((l) => [l.id, l]));

export function leidenDef(id: LeidenId): LeidenDef {
  return NACH_ID.get(id)!;
}

export const LEIDEN_STUFE_NAME = { 1: "leicht", 2: "mittel", 3: "schwer" } as const;
export type LeidenStufe = 1 | 2 | 3;

/** Hover am Icon: Name (mit Stufe, falls bekannt), dann die Wirkung. */
export function leidenHoverText(id: LeidenId, stufe?: LeidenStufe): string {
  const l = leidenDef(id);
  const kopf = stufe ? `${l.name} (${LEIDEN_STUFE_NAME[stufe]})` : l.name;
  return `${kopf}. ${l.hover}`;
}

/**
 * Hover an einem verminderten Attribut: nennt das Leiden als Grund, wenn das Attribut betroffen ist
 * (volle oder halbe Wirkung), sonst `null`. Gedacht für Spielerprofil, Kader und Einsatzliste.
 */
export function leidenAttributGrund(id: LeidenId, attribut: string, stufe?: LeidenStufe): string | null {
  const l = leidenDef(id);
  const art = attribut === l.primaer ? "stark" : attribut === l.zweit ? "teilweise" : null;
  if (!art) return null;
  const st = stufe ? `, ${LEIDEN_STUFE_NAME[stufe]}` : "";
  return `${attribut} ist ${art} vermindert: ${l.name}${st}.`;
}
