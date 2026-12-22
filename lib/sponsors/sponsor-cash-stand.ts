/**
 * DIE EINE RECHNUNG fuer alles, was das Spiel zu "Sponsor" und "TV-Gelder" eines Teams ANZEIGT (Sichtung 22.12., Fund S3):
 * Sponsorenseite, Finanzen (Kopfkachel, Reiter Sponsor, Kontextleiste, Budgets), Team-Profil und Transfer-Chronik lesen hier.
 * Reine Anzeige-Zerlegung, keine Wertung, kein Stempel.
 *
 * Grundregel: die Sponsor-Buchungen (`getSeasonSponsorCashByTeam`) enthalten unter dem Ligageld auch die TV-Gelder. Die TV-Gelder sind
 * ein EIGENER Posten (`tvGeldDerSaison`), deshalb ist `erwartet` = Sponsor-Buchungen der Saison MINUS TV-Gelder - genau der GuV-Posten "Sponsor".
 * `posten` summiert sich immer auf `erwartet`, `gebucht + offen` ebenfalls.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import {
  getSeasonSponsorCashByTeam,
  previewSponsorSettlement,
  sponsorBasisJahr,
} from "@/lib/sponsor/sponsor-settlement-service";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { ligageldAktiv, ligageldLaufendJahr } from "@/lib/sponsors/ligageld-spielstand";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import { tvGeldDerSaison, type TvGeldDerSaison } from "@/lib/sponsors/tv-geld";

export type SponsorPostenKey = "sockel" | "rang" | "farbe" | "ziel" | "sonstiges";

export type SponsorPosten = {
  key: SponsorPostenKey;
  label: string;
  betrag: number;
  /** Wann es aufs Konto kommt. */
  wann: "je Spieltag" | "am Saisonende";
};

export type SponsorBuchungJeSpieltag = {
  spieltag: number;
  /** Sponsor-Anteil dieser Buchung (ohne TV-Gelder). */
  sponsor: number;
  /** TV-Anteil derselben Buchung; 0 ohne Ligageld. */
  tv: number;
};

export type SponsorCashStand = {
  hatVertrag: boolean;
  /** Der Sponsor zahlt keine Rang-Praemien (Stempel `sponsorOhneRang`). */
  ohneRang: boolean;
  /** Name des festen Teils: "Sockel" (ohne Rang-Praemien) bzw. "Garantie". */
  festName: "Sockel" | "Garantie";
  /** Fester Teil des Vertrags je Saison (je Spieltag gezahlt), ohne TV-Gelder. */
  garantie: number;
  /** Alles, was der Sponsor diese Saison zahlt (Stand heute), ohne TV-Gelder und ohne Sponsorentermine. = GuV-Posten "Sponsor". */
  erwartet: number;
  /** Aufschluesselung von `erwartet`; `sockel` steht immer (bei Vertrag), die uebrigen nur, wenn sie nicht 0 sind. */
  posten: SponsorPosten[];
  farbPartner: number;
  /** Schon auf dem Konto, ohne TV-Gelder. */
  gebucht: number;
  /** Davon der feste Teil aus den Spieltags-Buchungen. */
  sockelGebucht: number;
  offen: number;
  /** Die TV-Gelder der Saison als eigener Posten; `null` ohne Ligageld. */
  tv: (Omit<TvGeldDerSaison, "gebucht"> & { aufKonto: number; offen: number }) | null;
  buchungen: SponsorBuchungJeSpieltag[];
  /** Die Saisonabrechnung ist gebucht. */
  abgerechnet: boolean;
};

const r1 = (v: number) => Math.round(v * 10) / 10;

const POSTEN_VON_KEY: Record<string, SponsorPostenKey> = {
  base: "sockel",
  rank: "rang",
  farbe: "farbe",
  special: "ziel",
  goal: "ziel",
};

const POSTEN_LABEL: Record<SponsorPostenKey, string> = {
  sockel: "Garantie",
  rang: "Rang-Prämien",
  farbe: "Farb-Partner",
  ziel: "Sponsorziele",
  sonstiges: "Weitere Vertragsteile",
};

const REIHENFOLGE: readonly SponsorPostenKey[] = ["sockel", "rang", "ziel", "farbe", "sonstiges"];

/** `…:topf:base` / `…:v3:rank` -> "base" / "rank". */
const keyAus = (componentId: string | null | undefined): string => (componentId ?? "").split(":").pop() ?? "";

const cache = new WeakMap<GameState, Map<string, SponsorCashStand>>();

/** Sponsor-Buchungen und offene Abrechnungszeilen ALLER Teams, einmal je Spielstand (sonst rechnete jede Team-Anfrage die ganze Liga neu). */
const ligaCache = new WeakMap<GameState, { cash: Map<string, number>; zeilen: ReturnType<typeof previewSponsorSettlement>["rows"] }>();

function ligaStand(gameState: GameState) {
  let l = ligaCache.get(gameState);
  if (l) return l;
  let zeilen: ReturnType<typeof previewSponsorSettlement>["rows"] = [];
  try {
    zeilen = previewSponsorSettlement(gameState, "season_end").rows;
  } catch {
    // Ohne Vorschau bleibt alles im festen Teil.
  }
  ligaCache.set(gameState, (l = { cash: getSeasonSponsorCashByTeam(gameState), zeilen }));
  return l;
}

export function sponsorCashStand(gameState: GameState, teamId: string): SponsorCashStand {
  let jeTeam = cache.get(gameState);
  if (!jeTeam) cache.set(gameState, (jeTeam = new Map()));
  const hit = jeTeam.get(teamId);
  if (hit) return hit;
  const stand = berechne(gameState, teamId);
  jeTeam.set(teamId, stand);
  return stand;
}

function berechne(gameState: GameState, teamId: string): SponsorCashStand {
  const seasonId = gameState.season.id;
  const hatVertrag = getTeamSponsorContract(gameState, teamId) != null;
  const ohneRang = sponsorOhneRangGilt(gameState);
  const festName = ohneRang ? "Sockel" : "Garantie";
  const tvRoh = tvGeldDerSaison(gameState, teamId);
  const gesamt = ligaStand(gameState).cash.get(teamId) ?? 0;
  const erwartet = r1(gesamt - (tvRoh?.gesamt ?? 0));
  // Der je Spieltag gebuchte Jahresbetrag traegt unter dem Ligageld auch die TV-Gelder; der Sponsor-Teil davon ist der feste Teil des Vertrags.
  const tvImJahresbetrag = ligageldAktiv(gameState) ? ligageldLaufendJahr(gameState, teamId) : 0;
  const garantie = hatVertrag ? r1(Math.max(0, sponsorBasisJahr(gameState, teamId) - tvImJahresbetrag)) : 0;

  const logs = (gameState.seasonState.sponsorPayoutLogs ?? []).filter(
    (l) =>
      l.seasonId === seasonId &&
      l.teamId === teamId &&
      l.componentId !== "salary_deduct" &&
      l.componentId !== "salary_factor_repair",
  );
  const abgerechnet = logs.some((l) => l.phase === "season_end" && keyAus(l.componentId) !== "preisgeld");
  const ledger = summeSpieltagBuchungen(gameState, teamId);

  // Alle Vertragsteile ausser dem festen: noch offene (Vorschau) und schon gebuchte (Logs).
  const summen = new Map<SponsorPostenKey, number>();
  const add = (componentId: string | null | undefined, betrag: number) => {
    const roh = keyAus(componentId);
    if (roh === "base" || roh === "preisgeld") return;
    const key = POSTEN_VON_KEY[roh] ?? "sonstiges";
    summen.set(key, (summen.get(key) ?? 0) + betrag);
  };
  if (hatVertrag || abgerechnet) {
    if (!abgerechnet) {
      for (const row of ligaStand(gameState).zeilen) {
        if (row.teamId === teamId && row.kind !== "ligageld") add(row.componentId, row.cashDelta);
      }
    }
    for (const log of logs) add(log.componentId, log.cashDelta);
    if (abgerechnet && ledger.rangAbschlag !== 0) summen.set("rang", (summen.get("rang") ?? 0) + ledger.rangAbschlag);
  }
  const variabel = r1([...summen.values()].reduce((a, b) => a + r1(b), 0));
  // Sonderziel und Farb-Partner des Vertrags stehen auch mit 0 C in der Liste (offen ist nicht "gibt es nicht").
  if (hatVertrag) {
    const vertrag = getTeamSponsorContract(gameState, teamId)!;
    if (vertrag.components.some((c) => c.kind === "special") && !summen.has("ziel")) summen.set("ziel", 0);
    if ((vertrag.sponsorTopf?.farben.length ?? 0) > 0 && !summen.has("farbe")) summen.set("farbe", 0);
  }
  // Der feste Teil ist der Rest, damit die Zeilen IMMER auf `erwartet` aufgehen.
  if (hatVertrag || abgerechnet) summen.set("sockel", erwartet - variabel);

  const posten: SponsorPosten[] = REIHENFOLGE.flatMap((key) => {
    const betrag = summen.get(key);
    if (betrag == null || ((key === "rang" || key === "sonstiges") && Math.abs(betrag) < 0.05)) return [];
    return [
      {
        key,
        label: key === "sockel" ? festName : key === "ziel" && ohneRang ? "Sonderziele" : POSTEN_LABEL[key],
        betrag: r1(betrag),
        wann: key === "sockel" ? ("je Spieltag" as const) : ("am Saisonende" as const),
      },
    ];
  });

  // Schon gebucht: die Spieltags-Buchungen, aufgeteilt in Sponsor und TV.
  const spieltage = (gameState.seasonState.spieltagFinanzen ?? [])
    .filter((b) => b.seasonId === seasonId && b.teamId === teamId)
    .sort((a, b) => a.matchdayIndex - b.matchdayIndex);
  const buchungen: SponsorBuchungJeSpieltag[] = [];
  let sockelBisher = 0;
  let ledgerBisher = 0;
  spieltage.forEach((b, i) => {
    const n = Math.max(1, b.matchdayCount);
    ledgerBisher += b.sponsorBasis;
    // Ohne TV-Gelder ist die ganze Buchung Sponsor. Mit ausgewiesenem TV-Anteil (Stempel `tvGeldSpieltag`) gilt genau dieser, sonst der feste Teil zu 1/N, hoechstens die Buchung selbst.
    const bis = b.tvGeld != null ? r1(sockelBisher + b.sponsorBasis - b.tvGeld) : tvRoh ? Math.min(ledgerBisher, r1((garantie * (i + 1)) / n)) : ledgerBisher;
    const sponsor = r1(bis - sockelBisher);
    sockelBisher = bis;
    buchungen.push({ spieltag: b.matchdayIndex, sponsor: r1(sponsor + (b.rangAbschlag ?? 0)), tv: r1(b.sponsorBasis - sponsor + (b.tvKorrektur ?? 0)) });
  });
  const tvAusSpieltagen = tvRoh ? r1(ledger.sponsorBasis - sockelBisher + ledger.tvKorrektur) : 0;

  const tvLogs = r1(logs.filter((l) => keyAus(l.componentId) === "preisgeld").reduce((a, l) => a + l.cashDelta, 0));
  const vertragLogs = r1(logs.filter((l) => keyAus(l.componentId) !== "preisgeld").reduce((a, l) => a + l.cashDelta, 0));
  const gebucht = abgerechnet ? erwartet : r1(sockelBisher + ledger.rangAbschlag + vertragLogs);
  const tvGebucht = tvRoh ? (abgerechnet ? r1(tvRoh.gesamt) : r1(tvAusSpieltagen + tvLogs)) : 0;

  return {
    hatVertrag,
    ohneRang,
    festName,
    garantie,
    erwartet,
    posten,
    farbPartner: posten.find((p) => p.key === "farbe")?.betrag ?? 0,
    gebucht,
    sockelGebucht: r1(sockelBisher),
    offen: r1(erwartet - gebucht),
    tv: tvRoh ? { ...tvRoh, gesamt: r1(tvRoh.gesamt), aufKonto: tvGebucht, offen: r1(r1(tvRoh.gesamt) - tvGebucht) } : null,
    buchungen,
    abgerechnet,
  };
}
