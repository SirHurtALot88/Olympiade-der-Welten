/**
 * BUDGET-GESPRÄCH ÜBER DAS NEULADEN MERKEN (23.12., Fund 1 der Bugsuche: „Vorschlag annehmen“ war nach dem Neuladen wieder offen).
 *
 * Bis zur Unterschrift steht der Schritt samt Wahl nur im Browser (je Spielstand, Saison und Team); die Unterschrift schreibt
 * den Spielstand und räumt die Ablage weg. Reine Oberfläche, der Spielstand wird hier nie verändert.
 */
import type { TischWahl } from "@/lib/finance/verhandlungstisch-punkte";
import type { BudgetWahl } from "@/lib/finance/vorstand-budget-gespraech";

export type BudgetEntwurfOrt = { saveId: string; seasonId: string; teamId: string };
export type BudgetEntwurf = { schritt: 2 | 3; wahl: BudgetWahl; punkte?: TischWahl };

type Speicher = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function speicherVomBrowser(): Speicher | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const schluessel = (ort: BudgetEntwurfOrt) => `oly-budget-entwurf:${ort.saveId}|${ort.seasonId}|${ort.teamId}`;

export function merkeBudgetEntwurf(ort: BudgetEntwurfOrt, entwurf: BudgetEntwurf, speicher = speicherVomBrowser()): void {
  try {
    speicher?.setItem(schluessel(ort), JSON.stringify(entwurf));
  } catch {
    // Volle oder gesperrte Ablage: dann eben ohne Merken.
  }
}

export function vergissBudgetEntwurf(ort: BudgetEntwurfOrt, speicher = speicherVomBrowser()): void {
  try {
    speicher?.removeItem(schluessel(ort));
  } catch {
    // Siehe oben.
  }
}

/** Der gemerkte Stand oder `null`. Fehlende Felder der Wahl kommen aus `start` (ältere Ablage). */
export function liesBudgetEntwurf(ort: BudgetEntwurfOrt, start: BudgetWahl, speicher = speicherVomBrowser()): BudgetEntwurf | null {
  try {
    const roh = speicher?.getItem(schluessel(ort));
    if (!roh) return null;
    const e = JSON.parse(roh) as Partial<BudgetEntwurf> | null;
    if (!e || (e.schritt !== 2 && e.schritt !== 3) || !e.wahl || typeof e.wahl !== "object") return null;
    return { schritt: e.schritt, wahl: { ...start, ...e.wahl }, ...(e.punkte && typeof e.punkte === "object" ? { punkte: e.punkte } : {}) };
  } catch {
    return null;
  }
}

/**
 * Was die Seite als Tisch zeigt. Die Vereinbarung (Schritt 3) zeigt nach der Unterschrift nur, was unterschrieben ist; offene Bitten aus
 * Schritt 2 gehören nicht dazu (02.01.: „Noch nicht“ plus „ohne Änderung akzeptieren“ zeigte Rang 3, gestempelt war Rang 1).
 */
export function gezeigteTischPunkte<T>(schritt: 1 | 2 | 3, unterschrieben: T | null, entwurf: T): T {
  return schritt === 3 && unterschrieben != null ? unterschrieben : entwurf;
}
