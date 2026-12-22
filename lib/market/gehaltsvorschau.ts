/**
 * „DAS KOSTET DEIN TEAM“ im Verhandlungsfenster (Chris 22.12.): die Gehälter der laufenden und nächsten Saisons, obendrauf der neue Spieler
 * nach dem gewählten Zahlungsplan. Keine eigene Rechnung: der Bestand kommt aus der Tabelle des Reiters Verträge
 * (`buildTeamContractSeasonTable`), der neue Vertrag aus demselben Jahresplan wie die Unterschrift (`jahresplan`).
 */
import type { ContractShape, GameState } from "@/lib/data/olyDataTypes";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { ersteGedeckteSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { jahresplan } from "@/lib/contracts/vertragswert";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { buildTeamContractSeasonTable } from "@/lib/market/contract-negotiation-preview";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { naechstesVerkaufsFenster } from "@/lib/market/vormerk-regel";

/** So viele Saisons zeigt das Bild höchstens (laufende plus fünf Vertragsjahre). */
export const VORSCHAU_SAISONS_MAX = 6;

export type TeamGehaelter = {
  /** Saisonnummer der ersten Zeile (die erste Saison, für die noch Gehalt fällig wird). */
  ersteSaison: number;
  /** Gebundene Gehälter je Saison, Zeile 0 = `ersteSaison`. */
  betraege: number[];
};

export type NeuerVertrag = { gehalt: number; laufzeit: number; form: ContractShape };

export type GehaltsZeile = {
  saison: number;
  bestand: number;
  /** Anteil des neuen Spielers in dieser Saison (0, wenn sein Vertrag dann nicht läuft). */
  neu: number;
  gesamt: number;
  /** Um so viel liegt die Summe über dem heutigen Gehaltsrahmen (0 = passt); `null` ohne Rahmen. */
  drueber: number | null;
};

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Die gebundenen Gehälter des Teams je Saison, wie im Reiter Verträge. */
export function teamGehaelterJeSaison(gameState: GameState, teamId: string): TeamGehaelter {
  const tabelle = buildTeamContractSeasonTable({ gameState, teamId, seasonLabelBase: gameState.season.name || gameState.season.id });
  const laufend = abloeseSaisonNr(gameState.season.id);
  return { ersteSaison: laufend + (hasSeasonEndContractTickApplied(gameState) ? 1 : 0), betraege: tabelle.totalsCommitted.map((zeile) => zeile.salary) };
}

/** Wann der Wechsel läuft und welche Saison das erste Vertragsjahr ist. */
export function wechselStart(gameState: GameState): { saison: number; fenster: "jetzt" | "mitte" | "wechsel" } {
  const gedeckt = ersteGedeckteSaisonNummer(gameState) ?? abloeseSaisonNr(gameState.season.id);
  // Im Saisonende-Fenster zählt die erste gedeckte Saison schon als die nächste.
  if (gedeckt > abloeseSaisonNr(gameState.season.id)) return { saison: gedeckt, fenster: "wechsel" };
  if (istMittelFensterOffen(gameState)) return { saison: gedeckt, fenster: "jetzt" };
  if (naechstesVerkaufsFenster(gameState) === "mitte") return { saison: gedeckt, fenster: "mitte" };
  return { saison: gedeckt + 1, fenster: "wechsel" };
}

/**
 * Baut die Zeilen des Bildes. `rahmenHeute` = gebundene Gehälter der ersten Zeile plus das, was der Vorstand heute noch freigibt
 * (`null` ohne Deckel). Spätere Saisons werden an demselben heutigen Rahmen gemessen, denn einen späteren gibt es noch nicht.
 */
export function baueGehaltsVorschau(input: { team: TeamGehaelter; neu: NeuerVertrag | null; startSaison: number; gehaltFrei: number | null }): { zeilen: GehaltsZeile[]; rahmenHeute: number | null } {
  const { team, neu } = input;
  const versatz = Math.max(0, input.startSaison - team.ersteSaison);
  const plan = neu && neu.gehalt > 0 && neu.laufzeit > 0 ? jahresplan(neu.gehalt, Math.round(neu.laufzeit), neu.form) : [];
  const letzteBelegte = team.betraege.reduce((letzte, betrag, index) => (betrag > 0 ? index : letzte), 0);
  const anzahl = Math.min(VORSCHAU_SAISONS_MAX, Math.max(3, letzteBelegte + 1, plan.length > 0 ? versatz + plan.length : 0));
  const rahmenHeute = input.gehaltFrei != null ? r2((team.betraege[0] ?? 0) + input.gehaltFrei) : null;
  const zeilen = Array.from({ length: anzahl }, (_, index): GehaltsZeile => {
    const bestand = r2(team.betraege[index] ?? 0);
    const dazu = r2(plan[index - versatz] ?? 0);
    const gesamt = r2(bestand + dazu);
    return { saison: team.ersteSaison + index, bestand, neu: dazu, gesamt, drueber: rahmenHeute != null ? r2(Math.max(0, gesamt - rahmenHeute)) : null };
  });
  return { zeilen, rahmenHeute };
}
