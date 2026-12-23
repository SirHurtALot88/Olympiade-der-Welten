/**
 * VERTRAGSLÄNGE IM STARTDRAFT (Stempel `draftLaufzeit`, Chris 23.12., Doku `docs/regeln/draft-laufzeit.md`). EINE Rechenstelle für Anzeige,
 * Buchung und den Nachlauf am Draft-Ende.
 *
 * Kein Feilschen und keine Absage: der Spieler nennt für jede Länge einen festen Preis (Gehalt je Länge = Draft-Gehalt × Faktor). Ohne Stempel
 * gibt es kein Angebot und der Faktor ist 1, dann bleibt jeder Draft-Vertrag bei einer Saison.
 */
import { laufzeitForderungsFaktor, type LaufzeitFenster } from "@/lib/contracts/laufzeit-forderung";
import { laufzeitFensterFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { laufzeitBand, laufzeitNachlassFaktor, type LaufzeitBand, type LaufzeitPlanSpieler } from "@/lib/contracts/laufzeit-plan";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { hasMercenaryTrait } from "@/lib/market/transfermarkt-fit";
import { draftLaufzeitAktivFuer } from "@/lib/resolve/draft-laufzeit";
import { laufzeitNachlassFuer } from "@/lib/resolve/laufzeit-plan";

export const DRAFT_LAUFZEITEN = [1, 2, 3, 4, 5] as const;

/**
 * DIE ZAHLEN DES NACHLAUFS, alle an dieser Stelle. KI und Auto-Pick picken mit 1 Saison; am Draft-Ende bekommt jeder Vertrag nach dem Rang im
 * fertigen Kader (1 = teuerster) seine Länge. Vorgabe: Stars und klare Talente lang, Ergänzungsspieler kurz (damit Klubs austauschen können),
 * grob ein Fünftel endet nach Saison 1, nie mehr als etwa 40 % eines Kaders im selben Jahr. Ab 31 gilt die Altersregel des Laufzeit-Plans.
 */
export const DRAFT_LAUFZEIT_PLAN = {
  /** Rang im Kader nach Marktwert: bis hier Star, bis `STAMM_RANG` Stamm, darunter Ergänzung. */
  STAR_RANG: 4,
  STAMM_RANG: 9,
  TALENT: { min: 3, ziel: 4, max: 5 },
  STAR: { min: 3, ziel: 4, max: 5 },
  STAMM: { min: 2, ziel: 3, max: 3 },
  ERGAENZUNG: { min: 1, ziel: 2, max: 3 },
  /** Höchstens dieser Anteil eines Kaders endet im selben Jahr (mindestens `HOECHSTENS_UNTERGRENZE` Verträge). */
  HOECHSTENS_ANTEIL_JE_JAHR: 0.4,
  HOECHSTENS_UNTERGRENZE: 2,
} as const;

export function draftLaufzeitBand(spieler: Pick<LaufzeitPlanSpieler, "alter" | "rang" | "klaresPotenzial">): LaufzeitBand {
  const plan = DRAFT_LAUFZEIT_PLAN;
  const basis = laufzeitBand(spieler);
  if (basis.rolle === "alt") return basis;
  if (basis.rolle === "talent" || (spieler.klaresPotenzial && basis.rolle === "traeger" && (spieler.alter ?? 99) <= 23)) return { rolle: "talent", ...plan.TALENT };
  if (spieler.rang <= plan.STAR_RANG) return { rolle: "traeger", ...plan.STAR };
  if (spieler.rang <= plan.STAMM_RANG) return { rolle: "stamm", ...plan.STAMM };
  return { rolle: "ergaenzung", ...plan.ERGAENZUNG };
}

export function draftHoechstensJeJahr(kaderGroesse: number): number {
  return Math.max(DRAFT_LAUFZEIT_PLAN.HOECHSTENS_UNTERGRENZE, Math.floor(kaderGroesse * DRAFT_LAUFZEIT_PLAN.HOECHSTENS_ANTEIL_JE_JAHR));
}

/** Das Laufzeit-Fenster des Spielers für dieses Team (Wunsch, Mindest, Höchst), `null` ohne die Regel des Verhandlungsfensters. */
export function draftLaufzeitFenster(gameState: GameState, teamId: string, player: Player): LaufzeitFenster | null {
  if (!draftLaufzeitAktivFuer(gameState)) return null;
  return laufzeitFensterFuer(gameState, player, { profil: getTeamStrategyProfile(gameState, teamId), teamId });
}

function faktorAus(gameState: GameState, player: Player, fenster: LaufzeitFenster | null, laufzeit: number) {
  const mercenary = hasMercenaryTrait({ traitsPositive: player.traitsPositive ?? [], traitsNegative: player.traitsNegative ?? [] });
  const nachlass = laufzeitNachlassFuer(gameState) ? laufzeitNachlassFaktor(laufzeit, mercenary) : 1;
  const forderung = laufzeitForderungsFaktor(fenster, laufzeit);
  return { faktor: Math.round(nachlass * forderung * 10000) / 10000, nachlassPct: 1 - nachlass, aufschlagPct: forderung - 1 };
}

/** Eine gültige Länge 1 bis 5, sonst `null`. */
export function gueltigeDraftLaufzeit(wert: unknown): number | null {
  return typeof wert === "number" && (DRAFT_LAUFZEITEN as readonly number[]).includes(wert) ? wert : null;
}

/** Gehaltsfaktor der Länge `laufzeit` für diesen Spieler und dieses Team (1 ohne die Regel). */
export function draftLaufzeitFaktor(gameState: GameState, teamId: string, player: Player, laufzeit: number): number {
  if (!draftLaufzeitAktivFuer(gameState)) return 1;
  return faktorAus(gameState, player, draftLaufzeitFenster(gameState, teamId, player), laufzeit).faktor;
}

/** Vorbelegt beim Pick: die Wunschlänge des Spielers, ohne Fenster oder ohne Regel 1 Saison. */
export function draftLaufzeitStandard(gameState: GameState, teamId: string, player: Player): number {
  return draftLaufzeitFenster(gameState, teamId, player)?.wunsch ?? 1;
}

export type DraftLaufzeitZeile = {
  laufzeit: number;
  /** Gehalt = Draft-Gehalt × Faktor. */
  faktor: number;
  aufschlagPct: number;
  nachlassPct: number;
  /** Nummer der letzten Saison dieses Vertrags. */
  endeSaison: number | null;
};

export type DraftLaufzeitAngebot = { wunsch: number; mindest: number; hoechst: number; zeilen: DraftLaufzeitZeile[] };

/** Die fünf Längen mit ihrem Preis, wie der Pick-Knopf sie zeigt. `null` ohne die Regel (dann gibt es nichts zu wählen). */
export function draftLaufzeitAngebot(gameState: GameState, teamId: string, player: Player): DraftLaufzeitAngebot | null {
  if (!draftLaufzeitAktivFuer(gameState)) return null;
  const fenster = draftLaufzeitFenster(gameState, teamId, player);
  const saison = getCurrentSeasonNumber(gameState);
  return {
    wunsch: fenster?.wunsch ?? 1,
    mindest: fenster?.mindest ?? 1,
    hoechst: fenster?.hoechst ?? 5,
    zeilen: DRAFT_LAUFZEITEN.map((laufzeit) => ({
      laufzeit,
      ...faktorAus(gameState, player, fenster, laufzeit),
      endeSaison: saison == null ? null : saison + laufzeit - 1,
    })),
  };
}
