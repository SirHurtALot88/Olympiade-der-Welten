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

/**
 * Neue Zahlen (02.01., Stempel `angebotsRegel`, Doku `docs/regeln/angebots-regel.md`): 1 C Extra-Handgeld zählt wie `wert` C Gehalt,
 * verteilt auf die Laufzeit. Bis `gerade` Gehaltsplus linear, darüber abnehmend und höchstens `maxBonus`.
 */
export const HANDGELD_WERT = { wert: 0.6, wertVorne: 0.8, gerade: 0.15, maxBonus: 0.25 } as const;

export type HandgeldLaufzeit = { laufzeit: number; vorneSchwer: boolean };

function wertBonus(aufschlag: number, jahresgehalt: number, l: HandgeldLaufzeit): number {
  const je = (aufschlag * (l.vorneSchwer ? HANDGELD_WERT.wertVorne : HANDGELD_WERT.wert)) / Math.max(1, l.laufzeit);
  const a = je / jahresgehalt;
  const rest = HANDGELD_WERT.maxBonus - HANDGELD_WERT.gerade;
  return a <= HANDGELD_WERT.gerade ? a : HANDGELD_WERT.gerade + rest * (1 - Math.exp(-(a - HANDGELD_WERT.gerade) / rest));
}

/** Wie viel Gehaltsplus (Anteil, 0,05 = 5 %) ein Aufschlag bei diesem Jahresgehalt bedeutet. */
export function handgeldBonusFuer(aufschlag: number | null | undefined, jahresgehalt: number | null | undefined, neu?: HandgeldLaufzeit | null): number {
  if (typeof aufschlag !== "number" || typeof jahresgehalt !== "number" || !Number.isFinite(aufschlag) || !Number.isFinite(jahresgehalt)) return 0;
  if (aufschlag <= 0 || jahresgehalt <= 0) return 0;
  if (neu) return wertBonus(aufschlag, jahresgehalt, neu);
  return HANDGELD_AUFSCHLAG.maxBonus * (1 - Math.exp(-aufschlag / (HANDGELD_AUFSCHLAG.skala * jahresgehalt)));
}

/** Eingabe auf einen brauchbaren Betrag bringen (nie negativ, zwei Stellen). */
export function aufschlagBetrag(wert: unknown): number {
  return typeof wert === "number" && Number.isFinite(wert) && wert > 0 ? Math.round(wert * 100) / 100 : 0;
}

/** Der Satz unter dem Regler. */
export function handgeldWirkungText(bonus: number): string {
  if (bonus <= 0) return "Zählt für die Zusage wie ein Gehaltsplus.";
  return `Zählt für die Zusage wie ${(bonus * 100).toFixed(1).replace(".", ",")} % mehr Gehalt.`;
}
