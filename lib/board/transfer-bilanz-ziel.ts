/**
 * TRANSFER-BILANZ -> VORSTANDS-VERTRAUEN (07.12.). Die Bilanz bucht ihre Wirkung NICHT selbst in `boardConfidence`, sondern als
 * ein Eintrag der Vorstandsziele (`vorstand-transfer-bilanz`, Quelle `vorstand_transfer_bilanz`): so laeuft sie durch dieselbe
 * Vertrauens-Rechnung wie jedes andere Ziel (lebender Wert = Basis + Summe der Deltas, Abrechnung am Saisonende) und kann nicht
 * zweimal gebucht werden. Dieses Modul liest nur den gespeicherten Datensatz (`seasonState.transferBilanzen`), rechnet nichts neu
 * und importiert nichts aus dem Zielservice (kein Kreis).
 *
 * Chris 07.12.: „bau das, 1 ja 2 ja schon buchen“ — Wirkung klein, hoechstens ±0,30 je Saison, Halbzeit hoechstens ±0,15.
 * Nie Geldstrafe, nie Verkaufssperre, keine Kadergroessen-Bremse: der Eintrag traegt nur `boardConfidenceDelta`, kein Geld.
 */
import type { GameState, TransferBilanzAnlass, TransferBilanzRecord } from "@/lib/data/olyDataTypes";

export const TRANSFER_BILANZ_ZIEL_ID = "vorstand-transfer-bilanz";
export const TRANSFER_BILANZ_ZIEL_QUELLE = "vorstand_transfer_bilanz";

export function istTransferBilanzZiel(objectiveId: string | null | undefined): boolean {
  return objectiveId === TRANSFER_BILANZ_ZIEL_ID;
}

/** Harte Obergrenze der Wirkung je Saison. */
export const TRANSFER_BILANZ_SAISON_MAX = 0.3;
/** Obergrenze der Wirkung, die schon zur Halbzeit gebucht wird. */
export const TRANSFER_BILANZ_HALBZEIT_MAX = 0.15;

/** Saison-Summe nach Stufe: Volltreffer +0,30, Gut angelegt +0,15, Solide 0, Enttaeuschend -0,15, Fehlgriff -0,30; kein Urteil 0. */
export const TRANSFER_BILANZ_SAISON_SUMME: Record<number, number> = { 0: 0, 1: -0.3, 2: -0.15, 3: 0, 4: 0.15, 5: 0.3 };
/** Halbzeit-Wert nach Stufe (hoechstens ±0,15): das Saisonende ersetzt ihn durch die Saison-Summe und bucht die Differenz. */
export const TRANSFER_BILANZ_HALBZEIT_SUMME: Record<number, number> = { 0: 0, 1: -0.15, 2: -0.1, 3: 0, 4: 0.1, 5: 0.15 };

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Die Bilanzen eines Teams in der laufenden Saison, Halbzeit zuerst. */
export function transferBilanzenDesTeams(gameState: Pick<GameState, "seasonState" | "season">, teamId: string, seasonId: string = gameState.season.id): TransferBilanzRecord[] {
  return (gameState.seasonState.transferBilanzen ?? [])
    .filter((b) => b.teamId === teamId && b.seasonId === seasonId)
    .sort((a, b) => (a.anlass === b.anlass ? 0 : a.anlass === "halbzeit" ? -1 : 1));
}

/** Die zuletzt gebuchte Bilanz (Ende vor Halbzeit) oder `null`. */
export function neuesteTransferBilanz(gameState: Pick<GameState, "seasonState" | "season">, teamId: string, seasonId?: string): TransferBilanzRecord | null {
  const alle = transferBilanzenDesTeams(gameState, teamId, seasonId);
  return alle[alle.length - 1] ?? null;
}

export function transferBilanzFuerAnlass(gameState: Pick<GameState, "seasonState" | "season">, teamId: string, anlass: TransferBilanzAnlass, seasonId?: string): TransferBilanzRecord | null {
  return transferBilanzenDesTeams(gameState, teamId, seasonId).find((b) => b.anlass === anlass) ?? null;
}

/** Bisher fuer dieses Team in dieser Saison gebuchte Vertrauens-Wirkung (immer innerhalb ±0,30). */
export function transferBilanzGebucht(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): number {
  const b = neuesteTransferBilanz(gameState, teamId);
  if (!b || !b.vertrauen.wirkt) return 0;
  return Math.max(-TRANSFER_BILANZ_SAISON_MAX, Math.min(TRANSFER_BILANZ_SAISON_MAX, r2(b.vertrauen.gebuchtGesamt)));
}

export type TransferBilanzZielEntwurf = {
  objectiveId: string;
  category: "roster";
  label: string;
  detail: string;
  targetValue: string;
  currentValue: string;
  status: "open";
  boardConfidenceDelta: number;
  source: string;
};

const STUFEN_WORT = ["Noch kein Urteil", "Fehlgriff", "Enttäuschend", "Solide", "Gut angelegt", "Volltreffer"] as const;

/**
 * Der Zieleintrag fuer die Vertrauens-Rechnung, oder `null` ohne gebuchte Wirkung. `status` bleibt IMMER "open": der Eintrag ist
 * kein Ziel, das man verfehlt (kein "failed"-Zaehler, kein Druck, keine Flow-Sperre); das Delta zaehlt trotzdem im lebenden Wert
 * und in der Abrechnung (Sonderfall in `team-season-objectives-service.ts`, wie beim Gespraechs-Vertrauen).
 */
export function transferBilanzZielEntwurf(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): TransferBilanzZielEntwurf | null {
  const b = neuesteTransferBilanz(gameState, teamId);
  if (!b || !b.vertrauen.wirkt) return null;
  const delta = transferBilanzGebucht(gameState, teamId);
  const wort = STUFEN_WORT[b.gesamt.stufe] ?? STUFEN_WORT[0];
  return {
    objectiveId: TRANSFER_BILANZ_ZIEL_ID,
    category: "roster",
    label: `Transfer-Bilanz: ${wort}`,
    detail:
      b.anlass === "halbzeit"
        ? `Halbzeit-Urteil des Vorstands über die Neuzugänge (${b.gesamt.bewertet} bewertet). Gebucht ${delta >= 0 ? "+" : "−"}${Math.abs(delta).toFixed(2).replace(".", ",")}; das Saisonende ersetzt das Urteil, höchstens ±0,30 je Saison.`
        : `Schlussbilanz des Vorstands über die Neuzugänge (${b.gesamt.bewertet} bewertet). Gebucht ${delta >= 0 ? "+" : "−"}${Math.abs(delta).toFixed(2).replace(".", ",")} (höchstens ±0,30 je Saison).`,
    targetValue: "Solide",
    currentValue: wort,
    status: "open",
    boardConfidenceDelta: delta,
    source: TRANSFER_BILANZ_ZIEL_QUELLE,
  };
}
