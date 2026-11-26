/**
 * MARKETING-SATZ (Chris, 26.11.): „man kann den marketing satz selber einstellen, je mehr die spieler erhalten desto besser deren motivation,
 * wenn der eigenanteil hoeher wird, wenn man mehr einsacken will kostet das moral. standard 60% spieler. Maximum ist 70% was das team nehmen
 * kann und spieler auf 30% reduzieren.“
 *
 * Eine Rechenstelle fuer Seite und Server: `pruefeMarketingSatz` sagt, ob der Satz gilt und warum nicht, `setzeMarketingSatz` schreibt ihn
 * (`seasonState.marketingSatz`) und rechnet den Marketing-Stand des Teams sofort neu, `satzVorschau` rechnet jede Stufe mit DERSELBEN Funktion wie
 * die Buchung (gezeigt = gebucht). Berechtigung (nur der Manager des Teams) prueft der Schreibweg ueber `authorizeServerRoomWrite`, nie diese Datei.
 * Rechenkern und Konstanten: `marketing-modell.ts` (`MARKETING_SATZ`); KI-Wahl und Aufloesung: `marketing-kontext.ts` (`marketingSatzFuer`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { marketingSatzFuer } from "@/lib/marketing/marketing-kontext";
import { marketingAktiv, marketingSatzSchalter } from "@/lib/marketing/marketing-regel";
import { MARKETING_SATZ } from "@/lib/marketing/marketing-modell";
import { aktualisiereMarketingStand, marketingStandFuer, marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { buildMoraleLookupIndex } from "@/lib/morale/player-morale-service";

export type MarketingSatzPruefung = { ok: true; spielerProzent: number } | { ok: false; reason: string; meldung: string };

/** Die Stufen des Reglers: 30, 35, ... 90 Prozent Spieler. */
export const MARKETING_SATZ_STUFEN: readonly number[] = Array.from(
  { length: (MARKETING_SATZ.spielerMax - MARKETING_SATZ.spielerMin) / MARKETING_SATZ.schritt + 1 },
  (_, i) => MARKETING_SATZ.spielerMin + i * MARKETING_SATZ.schritt,
);

export function pruefeMarketingSatz(gameState: GameState, wert: unknown): MarketingSatzPruefung {
  if (marketingSatzSchalter() === "aus-sofort") {
    return { ok: false, reason: "notbremse", meldung: "Der Marketing-Satz ist abgeschaltet." };
  }
  if (!marketingAktiv(gameState)) {
    return { ok: false, reason: "regel_aus", meldung: "Marketing gilt in dieser Saison noch nicht (ab dem nächsten Saisonwechsel)." };
  }
  if (typeof wert !== "number" || !Number.isFinite(wert) || !Number.isInteger(wert / MARKETING_SATZ.schritt)) {
    return { ok: false, reason: "ungueltig", meldung: `Der Satz geht in ${MARKETING_SATZ.schritt}er-Schritten.` };
  }
  if (wert < MARKETING_SATZ.spielerMin) {
    return {
      ok: false,
      reason: "team_ueber_70",
      meldung: `Das Team darf höchstens ${MARKETING_SATZ.teamMax} % nehmen: die Spieler behalten mindestens ${MARKETING_SATZ.spielerMin} %.`,
    };
  }
  if (wert > MARKETING_SATZ.spielerMax) {
    return { ok: false, reason: "spieler_ueber_max", meldung: `Mehr als ${MARKETING_SATZ.spielerMax} % an die Spieler gibt es nicht: das Team behält mindestens ${100 - MARKETING_SATZ.spielerMax} %.` };
  }
  return { ok: true, spielerProzent: wert };
}

export function setzeMarketingSatz(
  gameState: GameState,
  teamId: string,
  wert: unknown,
  jetzt: string = new Date().toISOString(),
): { ok: true; gameState: GameState } | { ok: false; reason: string; meldung: string } {
  const pruefung = pruefeMarketingSatz(gameState, wert);
  if (!pruefung.ok) return pruefung;
  if (!gameState.teams.some((t) => t.teamId === teamId)) return { ok: false, reason: "team_unbekannt", meldung: "Das Team gibt es nicht." };
  let naechster: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      marketingSatz: {
        ...(gameState.seasonState.marketingSatz ?? {}),
        [teamId]: { spielerProzent: pruefung.spielerProzent, von: "mensch", geaendertAm: jetzt },
      },
    },
  };
  // Wirkt sofort: gibt es schon einen Marketing-Stand (Kasse, Moral), wird er mit dem neuen Satz neu eingefroren (der Satz steht im Kader-Hash).
  const stand = marketingStandFuer(naechster, teamId);
  if (stand) naechster = aktualisiereMarketingStand(naechster, stand.berechnetAmSpieltag, teamId);
  return { ok: true, gameState: naechster };
}

export type MarketingSatzStufe = {
  spielerProzent: number;
  teamProzent: number;
  /** Teammarke + Team-Anteile je Saison (C): das, was in die Kasse geht. */
  ansKasse: number;
  teamAnteile: number;
  /** Mittlerer Moral-Zuschlag ueber den Kader (Punkte) samt Spanne; der Teil allein aus dem Satz steht in `moralSatzMittel`. */
  moralMittel: number;
  moralMin: number;
  moralMax: number;
  moralSatzMittel: number;
  deckelGreift: boolean;
};

/**
 * Jede Stufe des Reglers mit der echten Rechnung (`marketingTeamUebersicht` auf einer Huelle mit diesem Satz und ohne eingefrorenen Stand, so
 * dass alle Stufen mit demselben heutigen Moral-Stand rechnen). `gewaehlt` ist die Stufe, die gerade gilt.
 */
export function satzVorschau(gameState: GameState, teamId: string): { gewaehlt: MarketingSatzStufe; stufen: MarketingSatzStufe[] } {
  const basis: GameState = { ...gameState, seasonState: { ...gameState.seasonState, marketingStand: null } };
  const index = buildMoraleLookupIndex(basis);
  const stufeFuer = (spielerProzent: number): MarketingSatzStufe => {
    const huelle: GameState = {
      ...basis,
      seasonState: {
        ...basis.seasonState,
        marketingSatz: { ...(basis.seasonState.marketingSatz ?? {}), [teamId]: { spielerProzent, von: "mensch" } },
      },
    };
    const u = marketingTeamUebersicht(huelle, teamId, index);
    const n = Math.max(1, u.zeilen.length);
    const moral = u.zeilen.map((z) => z.ergebnis.moralZuschlag);
    return {
      spielerProzent,
      teamProzent: 100 - spielerProzent,
      ansKasse: u.ansKasse,
      teamAnteile: u.teamAnteile,
      moralMittel: moral.reduce((s, x) => s + x, 0) / n,
      moralMin: moral.length ? Math.min(...moral) : 0,
      moralMax: moral.length ? Math.max(...moral) : 0,
      moralSatzMittel: u.zeilen.reduce((s, z) => s + z.ergebnis.moralSatz, 0) / n,
      deckelGreift: u.deckelGreift,
    };
  };
  const stufen = MARKETING_SATZ_STUFEN.map(stufeFuer);
  const gilt = marketingSatzFuer(gameState, teamId).spielerProzent;
  return { gewaehlt: stufen.find((s) => s.spielerProzent === gilt) ?? stufeFuer(gilt), stufen };
}
