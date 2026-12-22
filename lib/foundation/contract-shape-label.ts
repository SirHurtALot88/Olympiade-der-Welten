import type { ContractShape } from "@/lib/data/olyDataTypes";

/**
 * Die kanonischen Labels der Vertragsform — eine Quelle fuer alle Ansichten.
 *
 * Entscheidung: deutsch. Die Abkuerzungen FL/BL (siehe `formatContractShapeShortLabel` in
 * `player-economy-contract.ts`) bleiben davon unberuehrt — sie sind Kuerzel fuer Tabellenspalten,
 * kein zweites Vokabular, das gelernt werden muesste.
 *
 * Vorher standen hier drei verschiedene Saetze nebeneinander: "vorne schwer" im Markt-Kauf,
 * "Front-loaded" in der Teams-Ansicht und der Vertragsverhandlung, "Vorne schwer" in der
 * Spieler-Tabelle. Ein erster Anlauf, das zusammenzuziehen, landete bei Englisch (siehe Git-
 * Historie dieser Datei) und riss dabei die Teams-Ansicht und die Vertragsverhandlung aus ihrem
 * sonst durchgehend deutschen Text. Wer etwas ergaenzt, ergaenzt es hier — nicht an einer der
 * frueheren Stellen.
 */
export const CONTRACT_SHAPE_LABELS: Record<ContractShape, string> = {
  balanced: "Ausgeglichen",
  front_loaded: "Vorne schwer",
  back_loaded: "Hinten schwer",
};

/**
 * ZAHLUNGSPLAN im Verhandlungsfenster (Chris 22.12.): „Front Loaded, Back Loaded oder normal“ in einfachen Worten, der englische Begriff klein dabei.
 * Dieselben drei Formen wie oben, nur ausfuehrlicher erklaert.
 */
export const ZAHLUNGSPLAN_TEXT: Record<ContractShape, { wort: string; englisch: string; satz: string }> = {
  balanced: { wort: "Normal", englisch: "gleichmäßig", satz: "Jedes Jahr gleich viel." },
  front_loaded: { wort: "Vorne mehr", englisch: "Front Loaded", satz: "Erste Jahre teurer, später günstiger." },
  back_loaded: { wort: "Hinten mehr", englisch: "Back Loaded", satz: "Jetzt günstiger, später teurer." },
};

/**
 * Beschriftet eine Vertragsform. Der Rueckfall bleibt Sache der aufrufenden Ansicht: die
 * Tabellen zeigen einen Gedankenstrich, der Markt-Kauf zeigt "offen", weil dort ein noch
 * nicht verhandelter Vertrag gemeint ist und nicht ein fehlender Wert.
 */
export function contractShapeLabel(shape: ContractShape | null | undefined, fallback: string): string {
  if (shape === "balanced" || shape === "front_loaded" || shape === "back_loaded") {
    return CONTRACT_SHAPE_LABELS[shape];
  }
  return fallback;
}
