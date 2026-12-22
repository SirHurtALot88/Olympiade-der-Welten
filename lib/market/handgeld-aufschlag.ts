/**
 * EXTRA-HANDGELD (22.12., Stempel `handgeldAufschlag`, Doku `docs/regeln/handgeld.md`). Chris: „müsste man in verhandlungen nicht das handgeld auch anpassen können um sich
 * abzusetzen von konkurrenten?“ Wer ablösefrei holt, darf auf das Handgeld der Marktklasse etwas drauflegen. Rein, keine Spielstand-Lesung; den Stempel fragt `lib/resolve/handgeld-aufschlag.ts`.
 *
 * WIRKUNG: der Aufschlag zählt für die Zusage wie ein Gehaltsplus, mit abnehmender Wirkung und einer Grenze, der er sich nur nähert. Er ersetzt weder Gehalt noch Laufzeit, Rolle oder Ansehen:
 * Wechselwille und „am Geld liegt es nicht“ bleiben, und auch mit sehr viel Handgeld ist es nie mehr als `maxBonus` Gehalt. Alle Zahlen sind ungemessene Vorschläge.
 */
export const HANDGELD_AUFSCHLAG = {
  /** Höchstwert, dem sich die Wirkung nähert: wie dieser Anteil mehr Gehalt. */
  maxBonus: 0.08,
  /** Aufschlag in Anteilen des Jahresgehalts, bei dem gut 60 % der Wirkung erreicht sind. */
  skala: 0.3,
} as const;

/** Wie viel Gehaltsplus (Anteil, 0,05 = 5 %) ein Aufschlag bei diesem Jahresgehalt bedeutet. */
export function handgeldBonusFuer(aufschlag: number | null | undefined, jahresgehalt: number | null | undefined): number {
  if (typeof aufschlag !== "number" || typeof jahresgehalt !== "number" || !Number.isFinite(aufschlag) || !Number.isFinite(jahresgehalt)) return 0;
  if (aufschlag <= 0 || jahresgehalt <= 0) return 0;
  return HANDGELD_AUFSCHLAG.maxBonus * (1 - Math.exp(-aufschlag / (HANDGELD_AUFSCHLAG.skala * jahresgehalt)));
}

/** Eingabe auf einen brauchbaren Betrag bringen (nie negativ, zwei Stellen). */
export function aufschlagBetrag(wert: unknown): number {
  return typeof wert === "number" && Number.isFinite(wert) && wert > 0 ? Math.round(wert * 100) / 100 : 0;
}

/** Der Satz unter dem Regler. */
export function handgeldWirkungText(bonus: number): string {
  if (bonus <= 0) return "Zählt für die Zusage wie ein Gehaltsplus, mit abnehmender Wirkung.";
  return `Zählt für die Zusage wie ${(bonus * 100).toFixed(1).replace(".", ",")} % mehr Gehalt. Jeder weitere Coin wirkt weniger.`;
}
