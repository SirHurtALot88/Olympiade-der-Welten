/**
 * LEIHE UND GEHALT (KM6): wie viel eines Vertrags ein Team gerade trägt. Der Ausleiher nur seinen Anteil, der Verleiher den Rest.
 * Jede Gehaltssumme eines Teams (Buchung je Spieltag, Abrechnung, Budget, 1st Apron und 2nd Apron) rechnet damit. Ohne Importe, damit
 * die Finanzmodule keinen Kreis bekommen.
 */
import type { RosterEntry } from "@/lib/data/olyDataTypes";

export function gehaltsFaktor(entry: Pick<RosterEntry, "teamId" | "leihe">, teamId: string): number {
  if (entry.teamId === teamId) return entry.leihe ? entry.leihe.gehaltsAnteil : 1;
  return entry.leihe?.verleiherTeamId === teamId ? 1 - entry.leihe.gehaltsAnteil : 0;
}

/** Schon gezogene Kaufoptionen (bezahlt wird erst am Saisonende): dieses Geld ist vergeben. */
export function kaufOptionReserviert(rosters: ReadonlyArray<Pick<RosterEntry, "teamId" | "leihe">>, teamId: string): number {
  return rosters.reduce((summe, r) => summe + (r.teamId === teamId && r.leihe?.optionGezogen ? (r.leihe.kaufOption ?? 0) : 0), 0);
}
