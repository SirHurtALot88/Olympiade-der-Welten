/**
 * Kontoauszug: lesbare Texte statt roher Schluessel (Backlog O39). NUR ANZEIGE, keine Buchung und keine Wertung.
 *
 * Transfer-Eintraege tragen oft keinen Spielernamen (`playerName` fehlt bei den meisten Alt-Eintraegen); der Name kommt dann aus der
 * Spielerliste des Spielstands, zuletzt ein lesbarer Rueckfall. Namen und Preise eines Transfers sind oeffentlich, es wird nichts
 * Verdecktes ueber fremde Spieler gezeigt (kein Wert, kein Potenzial).
 */

import { auslandKlubName } from "@/lib/market/ausland-direktkauf";
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { FACILITY_CATALOG_BY_ID } from "@/lib/facilities/facility-catalog";

/** Vorkommende `source`-Werte der Transferhistorie (Code und Live-Abbild, 13.12.) in lesbarer Form. */
const TRANSFER_QUELLE: Record<string, string> = {
  manual_transfermarkt_buy: "Kauf vom Transfermarkt",
  manual_transfermarkt_sell: "Verkauf am Transfermarkt",
  ai_roster_fill: "Kaderaufbau",
  ai_organic_squad_buy: "Kauf (Kaderplanung)",
  ai_organic_squad_sell: "Verkauf (Kaderplanung)",
  ai_preseason_market_buy: "Kauf vom Transfermarkt",
  ai_preseason_market_sell: "Verkauf am Transfermarkt",
  ai_injury_depth_topup: "Ersatz wegen Verletzung",
  preseason_roster_repair_buy: "Kader aufgefüllt",
  nula_mascot_rule_buy: "Nula-Sonderregel",
  ai_contract_expiry: "Vertragsende",
  ai_contract_renewal: "Vertragsverlängerung",
  manual_contract_renewal: "Vertragsverlängerung",
  contract_dissolution_accepted: "Vertragsauflösung",
  contract_dissolution_offer: "Vertragsauflösung",
  manual_player_release: "Entlassung",
  ai_player_release: "Entlassung",
  manual_contract_expiry: "Vertragsende",
  // Automatik (Saisonlauf, KI, Admin): die internen Namen stehen auch in schon gespeicherten Buchungen.
  admin_preseason_minimum_roster_refill_buy: "Kader aufgefüllt vor Saisonstart",
  admin_contract_minimum_roster_refill_buy: "Kader aufgefüllt nach Vertragsende",
  admin_preseason_cash_recovery_sell: "Verkauf für die Kasse vor Saisonstart",
  preseason_proactive_cash_recovery_sell: "Verkauf für die Kasse vor Saisonstart",
  season1_autoprep_topup: "Kader aufgefüllt vor Saisonstart",
  ai_preseason_finance_emergency_buy: "Notkauf vor Saisonstart",
  emergency_negative_cash_liquidation: "Notverkauf (Kasse im Minus)",
  full_churn_roster_sell: "Verkauf (Kaderumbau)",
  angebot_vorgang: "Transfer nach Angebot",
  auslandsangebot: "Angebot aus dem Ausland",
  spielervermittler: "Über den Spielervermittler",
  verkauf_vormerkung: "Zugesagter Verkauf",
  fenster_ueberhang: "Kader war zum Fensterschluss zu voll",
};

/** Zusätze, die der Saisonlauf an eine Quelle hängt (`…_refill_buy_funding_sell`). */
const QUELLE_ZUSATZ: Array<[string, string]> = [
  ["_emergency_depth_signing", "Notverpflichtung für den Kader"],
  ["_funding_sell", "Verkauf, um den Kader aufzufüllen"],
];

const TRANSFER_ART: Record<TransferHistoryEntry["transferType"], string> = {
  buy: "Kauf",
  sell: "Verkauf",
  contract_exit: "Vertragsende",
};

/** Lesbarer Rückfall für unbekannte Schlüssel: `foo_bar_buy` wird zu „Foo bar buy“, nie ein roher Bezeichner. */
export function lesbarerSchluessel(roh: string | null | undefined, rueckfall = "Transfer"): string {
  const s = (roh ?? "").trim().replace(/[_-]+/g, " ");
  if (!s) return rueckfall;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function transferQuelleText(e: Pick<TransferHistoryEntry, "source" | "transferType">): string {
  const q = e.source ?? "";
  const zusatz = QUELLE_ZUSATZ.find(([ende]) => q.endsWith(ende));
  return TRANSFER_QUELLE[q] ?? zusatz?.[1] ?? (q ? lesbarerSchluessel(q) : TRANSFER_ART[e.transferType]);
}

/** Namen-Nachschlagetabelle (Spielerliste des Spielstands, Verlauf als Zweitquelle für entlassene/verkaufte Spieler). */
export function baueSpielerNamen(gs: Pick<GameState, "players" | "transferHistory">): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of gs.transferHistory ?? []) if (e.playerName) m.set(e.playerId, e.playerName);
  for (const p of gs.players ?? []) if (p.name) m.set(p.id, p.name);
  return m;
}

/** Rückfall ohne Namen: aus der ID `player-0606-lilithara` wird „Lilithara“. */
export function spielerNameAusId(playerId: string): string {
  const teile = playerId.replace(/^player-/, "").split("-");
  if (teile.length > 1 && /^\d+$/.test(teile[0]!)) teile.shift();
  const s = teile.join(" ").trim();
  return s ? s.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : "Unbekannter Spieler";
}

export type TeamNamen = (teamId: string | null | undefined) => string | null;

export function baueTeamNamen(gs: Pick<GameState, "teams">): TeamNamen {
  const m = new Map((gs.teams ?? []).map((t) => [t.teamId, t.name] as const));
  return (id) => (id ? (m.get(id) ?? auslandKlubName(id)) : null);
}

/**
 * Zeilentext eines Transfers: „Lilithara · Kauf vom Transfermarkt · von Team X“.
 * Gegenpartei nur, wenn ein Team beteiligt ist (Käufe aus dem freien Markt haben keinen Verkäufer).
 */
export function transferZeilenText(e: TransferHistoryEntry, namen: Map<string, string>, teamName: TeamNamen): string {
  const spieler = e.playerName ?? namen.get(e.playerId) ?? spielerNameAusId(e.playerId);
  // Abgabe ohne Käufer, die Geld kostet, ist eine Auflösung mit Abfindung und kein Verkauf (Stempel `abgabeAufloesung`).
  const aufgeloest = e.transferType === "sell" && !e.toTeamId && (e.netCashImpact ?? 0) < 0;
  const teile = [spieler, aufgeloest ? "Vertrag aufgelöst (Abfindung)" : transferQuelleText(e)];
  if (e.transferType === "buy") {
    const von = teamName(e.fromTeamId);
    if (von) teile.push(`von ${von}`);
  } else if (e.transferType === "sell") {
    const an = teamName(e.toTeamId);
    if (an) teile.push(`an ${an}`);
  }
  return teile.join(" · ");
}

export function gebaeudeName(facilityId: string): string {
  const eintrag = (FACILITY_CATALOG_BY_ID as Record<string, { label?: string } | undefined>)[facilityId];
  return eintrag?.label ?? lesbarerSchluessel(facilityId, "Gebäude");
}

const APRON_TEXT: Record<string, string> = { levy: "Apron-Abgabe", payout: "Apron-Ausschüttung" };
export function apronText(kind: string): string {
  return APRON_TEXT[kind] ?? lesbarerSchluessel(kind, "Apron");
}

/** Notfall-Kasse der KI: `reason` ist ein Schlüssel. */
export function notfallKasseText(reason: string | null | undefined): string {
  if (reason === "preseason_roster_repair_cash_floor") return "Notfall-Kasse (Kader-Auffüllung)";
  return `Notfall-Kasse (${lesbarerSchluessel(reason, "ohne Angabe")})`;
}

const SPONSOR_TEIL: Record<string, string> = {
  base: "Grundbetrag",
  rank: "Tabellenplatz",
  goal: "Sponsorziel",
  special: "Sponsorziel",
  ziel: "Sponsorziel",
  farbe: "Farb-Partner",
  salary_deduct: "Gehaltsabzug",
};

/** Sponsor-Auszahlungslog: `season_end:<angebot>:v3:rank` wird zu „Sponsor Saisonende: Tabellenplatz“. */
export function sponsorAuszahlungText(phase: string, componentId: string | null | undefined): string {
  const phasenText = phase === "season_end" ? "Saisonende" : phase === "base_first" ? "Basis, erste Hälfte" : phase === "base_second" ? "Basis, zweite Hälfte" : lesbarerSchluessel(phase, "Sponsor");
  const teil = (componentId ?? "").split(":").pop() ?? "";
  if (!teil) return `Sponsor ${phasenText}`;
  if (teil === "salary_deduct") return "Gehaltsabzug (Saisonende)";
  return `Sponsor ${phasenText}: ${SPONSOR_TEIL[teil] ?? lesbarerSchluessel(teil)}`;
}

/** Ledger-Namen der Zeilen (`KontoauszugZeile.quelle`) für die Anzeige „aus …“. */
const LEDGER_TEXT: Record<string, string> = {
  aiEmergencyCashInjections: "Notfall-Kasse",
  apronSettlementLogs: "Apron-Abrechnung",
  arena: "Arena",
  facilityEvents: "Gebäude-Verlauf",
  loanApplyLogs: "Kredit-Abrechnung",
  loanOriginationLogs: "Kreditvergabe",
  kartenStrafen: "Strafen-Buch",
  medaillenVergabe: "Medaillen-Vergabe",
  scoutAuftraegeByTeamId: "Scouting-Aufträge",
  objectiveRewardApplyLogs: "Vorstandsziele",
  spieltagFinanzen: "Spieltag-Abrechnung",
  sponsorEvents: "Sponsorentermine",
  sponsorPayoutLogs: "Sponsor-Auszahlung",
  "teams.budget + startbudgetStaffel": "Startbudget",
  transferHistory: "Transferverlauf",
  vorstandPraemienLogs: "Vorstands-Prämien",
};

export function ledgerText(quelle: string): string {
  return LEDGER_TEXT[quelle] ?? lesbarerSchluessel(quelle, "Spielstand");
}
