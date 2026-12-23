/**
 * VERLETZUNGS-ARTEN (V1, 21.12., Papier Abschnitt 4): welche Art eine Einsatzverletzung ist, haengt an der Disziplin des Einsatzes.
 * Primaerattribut verliert den vollen Anteil, Zweitattribut die Haelfte davon (Schaden ab V4). Die Eignungsmatrix bleibt unangetastet, Schaden wirkt nur ueber die Attributwerte.
 * Quelle der Mischung: `verletzung-folgeschaeden-skripte/mc.py` (Tabelle `MIX`).
 */
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";

export type VerletzungsArt =
  | "knieband"
  | "muskelriss"
  | "schulter"
  | "ruecken"
  | "kopf"
  | "rippen_organe"
  | "handsehne"
  | "auge"
  | "trauma"
  | "gesicht"
  | "folterfolge"
  | "magen"
  /** Nur im Katalog (Stempel `verletzungsKatalog`, `verletzungs-zuordnung.ts`); die alte Mischung zieht diese Art nie. */
  | "fuss";

export type ArtZeile = { name: string; primaer: PlayerGeneratorAttributeKey; zweit: PlayerGeneratorAttributeKey };

/** Annahme: Torment ist das „Aushalten und Zufuegen von Schmerz“; faellt die Deutung anders aus, aendert sich nur die Zeile „folterfolge“. */
export const ARTEN: Record<VerletzungsArt, ArtZeile> = {
  knieband: { name: "Knieband", primaer: "speed", zweit: "dexterity" },
  muskelriss: { name: "Muskelriss", primaer: "speed", zweit: "stamina" },
  schulter: { name: "Schulterverletzung", primaer: "power", zweit: "dexterity" },
  ruecken: { name: "Rückenverletzung", primaer: "power", zweit: "stamina" },
  kopf: { name: "Gehirnerschütterung", primaer: "intelligence", zweit: "awareness" },
  rippen_organe: { name: "Rippen- und Organverletzung", primaer: "health", zweit: "stamina" },
  handsehne: { name: "Handsehnenriss", primaer: "dexterity", zweit: "power" },
  auge: { name: "Augenverletzung", primaer: "awareness", zweit: "dexterity" },
  trauma: { name: "Trauma", primaer: "will", zweit: "spirit" },
  gesicht: { name: "Gesichtsverletzung", primaer: "charisma", zweit: "spirit" },
  folterfolge: { name: "Folterfolge", primaer: "torment", zweit: "will" },
  magen: { name: "Magenverletzung", primaer: "health", zweit: "stamina" },
  fuss: { name: "Fuß- und Knöchelverletzung", primaer: "speed", zweit: "dexterity" },
};

/** Mischung je Disziplin; die Anteile jeder Zeile ergeben 1. Reihenfolge ist Teil der Wuerfelregel (gleiche Saat, gleiche Art), nicht aendern ohne Absicht. */
export const ART_MISCHUNG: Record<string, ReadonlyArray<readonly [VerletzungsArt, number]>> = {
  tdm: [["kopf", 0.2], ["rippen_organe", 0.25], ["schulter", 0.15], ["knieband", 0.15], ["trauma", 0.1], ["ruecken", 0.15]],
  "mini-dm": [["kopf", 0.2], ["rippen_organe", 0.25], ["trauma", 0.15], ["knieband", 0.15], ["schulter", 0.15], ["handsehne", 0.1]],
  battlefield: [["rippen_organe", 0.25], ["kopf", 0.2], ["knieband", 0.15], ["trauma", 0.2], ["schulter", 0.2]],
  breaking: [["folterfolge", 0.4], ["trauma", 0.3], ["rippen_organe", 0.2], ["handsehne", 0.1]],
  football: [["knieband", 0.3], ["kopf", 0.25], ["schulter", 0.2], ["ruecken", 0.15], ["rippen_organe", 0.1]],
  hockey: [["kopf", 0.25], ["auge", 0.2], ["knieband", 0.2], ["schulter", 0.2], ["rippen_organe", 0.15]],
  fechten: [["handsehne", 0.3], ["auge", 0.25], ["schulter", 0.2], ["knieband", 0.15], ["gesicht", 0.1]],
  "takeshis-castle": [["knieband", 0.3], ["ruecken", 0.2], ["schulter", 0.2], ["handsehne", 0.15], ["kopf", 0.15]],
  climbing: [["schulter", 0.3], ["handsehne", 0.3], ["ruecken", 0.2], ["knieband", 0.2]],
  gewichtheben: [["ruecken", 0.35], ["schulter", 0.35], ["handsehne", 0.15], ["rippen_organe", 0.15]],
  basketball: [["knieband", 0.45], ["handsehne", 0.2], ["schulter", 0.15], ["kopf", 0.2]],
  spurt: [["muskelriss", 0.5], ["knieband", 0.5]],
  staffel: [["muskelriss", 0.5], ["knieband", 0.5]],
  "time-trial": [["muskelriss", 0.4], ["knieband", 0.3], ["ruecken", 0.3]],
  eiskunstlauf: [["knieband", 0.4], ["muskelriss", 0.3], ["gesicht", 0.15], ["handsehne", 0.15]],
  tennis: [["schulter", 0.4], ["handsehne", 0.3], ["muskelriss", 0.3]],
  showcase: [["gesicht", 0.5], ["trauma", 0.5]],
  "speed-schach": [["trauma", 0.7], ["auge", 0.3]],
  "i-spy": [["kopf", 0.4], ["auge", 0.3], ["knieband", 0.3]],
  wettessen: [["magen", 0.8], ["trauma", 0.2]],
};

/** Zieht die Art aus der Mischung der Disziplin; `u` ist gleichverteilt in [0, 1). `null` ohne bekannte Disziplin. */
export function zieheArt(disziplinId: string | null | undefined, u: number): VerletzungsArt | null {
  const mischung = disziplinId ? ART_MISCHUNG[disziplinId] : undefined;
  if (!mischung || mischung.length === 0) return null;
  let rest = u;
  for (const [art, anteil] of mischung) {
    if (rest < anteil) return art;
    rest -= anteil;
  }
  return mischung[mischung.length - 1][0];
}
