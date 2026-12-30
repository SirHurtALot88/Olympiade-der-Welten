/**
 * „DAS KOSTET DEIN TEAM“ im Verhandlungsfenster (Chris 22.12.): die Gehälter der laufenden und nächsten Saisons, obendrauf der neue Spieler
 * nach dem gewählten Zahlungsplan. Keine eigene Rechnung: der Bestand kommt aus der Tabelle des Reiters Verträge
 * (`buildTeamContractSeasonTable`), der neue Vertrag aus demselben Jahresplan wie die Unterschrift (`jahresplan`).
 */
import { zugesagteZugaenge } from "@/lib/market/kauf-zusage";
import type { ContractShape, GameState } from "@/lib/data/olyDataTypes";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { ersteGedeckteSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { jahresplan } from "@/lib/contracts/vertragswert";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { istJeSpieltagSaison, spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { buildTeamContractSeasonTable } from "@/lib/market/contract-negotiation-preview";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { naechstesVerkaufsFenster } from "@/lib/market/vormerk-regel";
import { marktRundeVon } from "@/lib/season/markt-runden-stand";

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
export function teamGehaelterJeSaison(gameState: GameState, teamId: string, ohnePlayerId?: string | null): TeamGehaelter {
  const tabelle = buildTeamContractSeasonTable({ gameState, teamId, seasonLabelBase: gameState.season.name || gameState.season.id });
  const laufend = abloeseSaisonNr(gameState.season.id);
  const ersteSaison = laufend + (hasSeasonEndContractTickApplied(gameState) ? 1 : 0);
  const betraege = tabelle.totalsCommitted.map((zeile) => zeile.salary);
  // Zugesagte Neuzugänge stehen noch in keinem Kader, kosten aber ab ihrem Wechsel (Probelauf 30.12.).
  const versatz = Math.max(0, wechselStart(gameState).saison - ersteSaison);
  for (const zugang of zugesagteZugaenge(gameState, teamId, ohnePlayerId)) {
    zugang.jahresGehaelter.forEach((gehalt, jahr) => {
      const i = versatz + jahr;
      while (betraege.length <= i) betraege.push(0);
      betraege[i] = r2((betraege[i] ?? 0) + gehalt);
    });
  }
  return { ersteSaison, betraege };
}

/** Wann der Wechsel läuft und welche Saison das erste Vertragsjahr ist. */
export function wechselStart(gameState: GameState): { saison: number; fenster: "jetzt" | "mitte" | "wechsel" } {
  const gedeckt = ersteGedeckteSaisonNummer(gameState) ?? abloeseSaisonNr(gameState.season.id);
  // Im Saisonende-Fenster zählt die erste gedeckte Saison schon als die nächste.
  if (gedeckt > abloeseSaisonNr(gameState.season.id)) return { saison: gedeckt, fenster: "wechsel" };
  // In der Marktwoche kommt er am Ende der laufenden Runde, also noch vor dem ersten Spieltag.
  if (istMittelFensterOffen(gameState) || marktRundeVon(gameState) != null) return { saison: gedeckt, fenster: "jetzt" };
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

/**
 * Welchen Anteil der laufenden Saison sein Gehalt noch kostet: je Spieltag nur, solange er im Kader steht. Kommt er erst zum Saisonwechsel,
 * kostet er in dieser Saison nichts; ohne Spieltags-Buchung zahlt am Saisonende das volle Jahr.
 */
export function gehaltsAnteilDieseSaison(gameState: GameState, fenster: "jetzt" | "mitte" | "wechsel"): number {
  if (fenster === "wechsel") return 0;
  if (!istJeSpieltagSaison(gameState)) return 1;
  const gebucht = fenster === "mitte" ? (mittelSpieltagNummer(gameState) ?? gebuchteSpieltage(gameState)) : gebuchteSpieltage(gameState);
  return Math.max(0, Math.min(1, 1 - gebucht / spieltageDerSaison(gameState)));
}

/** `vorher` = null: die Zeile hat keinen Stand davor (der mögliche Bonus). */
export type BudgetZeile = { id: "kasse" | "transfer" | "gehalt" | "bonus" | "saisonende"; vorher: number | null; nachher: number };

/**
 * Die Töpfe vor und nach der Verpflichtung: freie Kasse und Transferbudget verlieren Ablöse plus Handgeld, das Gehaltsbudget das
 * Gehalt des ersten Vertragsjahres (so prüft auch der Vorstand), die Kasse am Saisonende (Prognose der Finanzseite) zusätzlich den Gehaltsanteil dieser Saison und den vollen Bonus
 * (Höchstfall: er zählt nur, wenn der Spieler spielt).
 * Eine Zeile ohne Zahl (kein Deckel, keine Prognose) entfällt.
 */
export function baueBudgetZeilen(input: {
  kasse: number;
  summe: number;
  transferFrei: number | null;
  gehaltFrei: number | null;
  gehalt: number | null;
  prognoseEnde: number | null;
  /** Gehalt, das in dieser Saison wirklich noch fällig wird. */
  gehaltDieseSaison: number;
  /** Höchster möglicher Bonus an den abgebenden Klub. */
  bonusMax?: number;
}): BudgetZeile[] {
  const bonus = input.bonusMax ?? 0;
  const zeilen: BudgetZeile[] = [{ id: "kasse", vorher: r2(input.kasse), nachher: r2(input.kasse - input.summe) }];
  if (input.transferFrei != null) zeilen.push({ id: "transfer", vorher: r2(input.transferFrei), nachher: r2(input.transferFrei - input.summe) });
  if (input.gehaltFrei != null && input.gehalt != null) zeilen.push({ id: "gehalt", vorher: r2(input.gehaltFrei), nachher: r2(input.gehaltFrei - input.gehalt) });
  if (bonus > 0) zeilen.push({ id: "bonus", vorher: null, nachher: r2(bonus) });
  if (input.prognoseEnde != null) zeilen.push({ id: "saisonende", vorher: r2(input.prognoseEnde), nachher: r2(input.prognoseEnde - input.summe - input.gehaltDieseSaison - bonus) });
  return zeilen;
}
