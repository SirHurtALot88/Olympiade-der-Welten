/**
 * BUDGET JE SPIELER (Chris 23.12., nur Anzeige): „wenn ich noch 100 Millionen Budget habe, 100 geteilt durch 7, wenn ich noch 7 Spieler brauche“.
 * Freies Transferbudget durch die Spieler, die bis zur Wunschgröße des GM fehlen. Sperrt und bucht nichts.
 */
export type BudgetJeSpieler =
  | { art: "erreicht"; wunsch: number }
  | { art: "offen"; wunsch: number; fehlen: number; frei: number; jeSpieler: number };

/** `null`: keine Wunschgröße bekannt oder kein endlicher Betrag, dann steht nichts da. */
export function budgetJeSpieler(input: { frei: number; kader: number; wunsch: number | null | undefined }): BudgetJeSpieler | null {
  const { kader, wunsch } = input;
  if (wunsch == null || !Number.isFinite(wunsch) || wunsch <= 0 || !Number.isFinite(input.frei)) return null;
  const ziel = Math.round(wunsch);
  const fehlen = ziel - kader;
  if (fehlen <= 0) return { art: "erreicht", wunsch: ziel };
  const frei = Math.max(0, input.frei);
  // Abgerundet auf eine Nachkommastelle: fehlen x jeSpieler liegt nie ueber dem Budget.
  return { art: "offen", wunsch: ziel, fehlen, frei, jeSpieler: Math.floor((frei / fehlen) * 10 + 1e-9) / 10 };
}
