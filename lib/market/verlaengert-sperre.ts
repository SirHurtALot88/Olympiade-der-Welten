/**
 * WECHSELSPERRE NACH DER VERLAENGERUNG (Chris 23.12., Stempel `verlaengertSperre`, Doku `docs/regeln/verlaengert-sperre.md`).
 *
 * Wer verlaengert, kann den Spieler nicht im selben Transferfenster an einen anderen Klub abgeben (kein „verlaengern, weil er gerade viel
 * wert ist, und sofort verkaufen“). Aufloesen durch den Klub und Karriereende bleiben unberuehrt. Gleich fuer Mensch und KI.
 *
 * Die Sperre steht am Kader-Eintrag (`RosterEntry.wechselSperre`), gesetzt nur bei einer Verlaengerung. Ohne neue Verlaengerung ist also
 * nie jemand gesperrt, auch wenn die Regel in einem laufenden Spiel erst spaeter dazukommt.
 *
 * EINE Stelle fuer alle Fragen: `frischVerlaengertGrund` (sperrt gerade?), `wechselSperreBeiVerlaengerung` (was setzt eine Verlaengerung
 * jetzt?). Browser-tauglich (nur Lesen und Rechnen).
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { schonGewechseltImFenster } from "@/lib/market/haltefrist";
import { mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { verlaengertSperreFuer, verlaengertSperreNotbremse } from "@/lib/resolve/verlaengert-sperre";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export type WechselSperre = NonNullable<RosterEntry["wechselSperre"]>;

/**
 * DIE ABAENDERBARE STELLE. Chris hat den Fall „erste Saisonhaelfte“ vorgegeben (Winterfenster zu, zum Saisonende wieder frei). Fuer eine
 * Verlaengerung NACH dem Winterfenster ist die Auslegung: das Fenster zum Saisonwechsel ist zu, danach frei. `null` = nach dem
 * Winterfenster gar keine Sperre.
 */
export const SPERRE_NACH_DEM_WINTERFENSTER: WechselSperre["bis"] | null = "saisonwechsel";

export const FRISCH_VERLAENGERT_PRAEFIX = "frisch_verlaengert";

/** Grund-Codes: wann er wieder wechseln darf. */
export type FrischVerlaengertGrund = `${typeof FRISCH_VERLAENGERT_PRAEFIX}:${"saisonende" | "saisonmitte" | "naechste_saisonmitte" | "leihe" | "fenster"}`;

export function verlaengertSperreAktiv(gameState: GameState): boolean {
  return !verlaengertSperreNotbremse() && verlaengertSperreFuer(gameState) === "neu";
}

function saisonNummer(gameState: GameState): number {
  return Number(/(\d+)\s*$/.exec(gameState.season?.id ?? "")?.[1] ?? 0);
}

function gebuchteSpieltageDerSaison(gameState: GameState): number {
  return new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId)).size;
}

/** Ist in dieser Saison das Winterfenster vorbei (oder gibt es keins)? Waehrend des offenen Winterfensters: nein. */
function winterFensterVorbei(gameState: GameState): boolean {
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null || !transferMitteAktiv(gameState) || isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return true;
  return gebuchteSpieltageDerSaison(gameState) > mitte || (gameState.season.currentMatchday ?? 1) > mitte + 1;
}

/** Vor Spieltag 1 laeuft noch das Fenster vom Saisonwechsel. */
function vorDemErstenSpieltag(gameState: GameState): boolean {
  return (gameState.gamePhase ?? "season_active") === "season_active" && (gameState.season.currentMatchday ?? 1) <= 1 && gebuchteSpieltageDerSaison(gameState) === 0;
}

/** Was eine Verlaengerung JETZT sperrt; `null` = nichts (Regel aus). */
export function wechselSperreBeiVerlaengerung(gameState: GameState): WechselSperre | null {
  if (!verlaengertSperreAktiv(gameState)) return null;
  const bis = winterFensterVorbei(gameState) ? SPERRE_NACH_DEM_WINTERFENSTER : "winter";
  return bis ? { saison: saisonNummer(gameState), bis } : null;
}

/** Der Kader-Eintrag nach einer Verlaengerung: mit der Sperre von jetzt (bzw. ohne, wenn keine gilt). */
export function mitWechselSperre(gameState: GameState, eintrag: RosterEntry): RosterEntry {
  const sperre = wechselSperreBeiVerlaengerung(gameState);
  if (!sperre && !eintrag.wechselSperre) return eintrag;
  return { ...eintrag, wechselSperre: sperre };
}

function grundFuer(gameState: GameState, sperre: WechselSperre): FrischVerlaengertGrund | null {
  const jetzt = saisonNummer(gameState);
  if (sperre.bis === "winter") {
    return jetzt === sperre.saison && !winterFensterVorbei(gameState) ? "frisch_verlaengert:saisonende" : null;
  }
  if (jetzt === sperre.saison) return "frisch_verlaengert:naechste_saisonmitte";
  return jetzt === sperre.saison + 1 && vorDemErstenSpieltag(gameState) ? "frisch_verlaengert:saisonmitte" : null;
}

/** Darf er gerade nicht wechseln? Grund-Code, sonst `null`. */
export function frischVerlaengertGrund(gameState: GameState, playerId: string | null | undefined): FrischVerlaengertGrund | null {
  if (!playerId) return null;
  const eintrag = gameState.rosters.find((r) => r.playerId === playerId);
  // LEIHE (KM6): geliehen heisst geliehen. Weder der Ausleiher noch sonst wer kann ihn verkaufen, tauschen oder abwerben, solange die Leihe laeuft.
  if (eintrag?.leihe) return "frisch_verlaengert:leihe";
  // HALTEFRIST (29.12.): hoechstens ein Wechsel je Spieler und Fenster, fuer alle Klubs.
  if (schonGewechseltImFenster(gameState, playerId)) return "frisch_verlaengert:fenster";
  const sperre = eintrag?.wechselSperre;
  if (!sperre || !verlaengertSperreAktiv(gameState)) return null;
  return grundFuer(gameState, sperre);
}

export function istFrischVerlaengert(gameState: GameState, playerId: string | null | undefined): boolean {
  return frischVerlaengertGrund(gameState, playerId) != null;
}

const WIEDER_AB: Record<string, string> = {
  saisonende: "zum Saisonende",
  saisonmitte: "zur Saisonmitte",
  naechste_saisonmitte: "zur Saisonmitte der nächsten Saison",
};

export function istFrischVerlaengertGrund(grund: string | null | undefined): boolean {
  return Boolean(grund?.startsWith(`${FRISCH_VERLAENGERT_PRAEFIX}:`));
}

/** Der Satz zur Sperre, fuer Knoepfe, Verlauf und Meldungen. */
export function frischVerlaengertText(grund: string | null | undefined): string {
  if (grund?.endsWith(":leihe")) return "Gerade verliehen, ein Wechsel geht erst nach der Leihe";
  if (grund?.endsWith(":fenster")) return "In diesem Transferfenster schon gewechselt, weiter geht es erst im nächsten";
  const wann = WIEDER_AB[(grund ?? "").split(":")[1] ?? ""] ?? "im nächsten Transferfenster";
  return `Vertrag gerade verlängert, Wechsel erst wieder ${wann}`;
}

/** Die kurze Marke an einem gesperrten Knopf: sagt, WARUM (gezeigt = Grund). */
export function frischVerlaengertKurz(grund: string | null | undefined): string {
  if (grund?.endsWith(":leihe")) return "verliehen";
  if (grund?.endsWith(":fenster")) return "schon gewechselt";
  return "gerade verlängert";
}

/** Der Hinweis VOR der Unterschrift; `null`, wenn die Verlaengerung nichts sperrt. */
export function verlaengernHinweis(gameState: GameState, playerId: string): string | null {
  const sperre = wechselSperreBeiVerlaengerung(gameState);
  if (!sperre) return null;
  const wann = sperre.bis === "winter" ? WIEDER_AB.saisonende : vorDemErstenSpieltag(gameState) ? WIEDER_AB.saisonmitte : WIEDER_AB.naechste_saisonmitte;
  const offen =
    (gameState.seasonState.verkaufVormerkungen ?? []).some((v) => v.playerId === playerId) ||
    (gameState.seasonState.transferliste ?? []).some((e) => e.playerId === playerId) ||
    (gameState.seasonState.angebote ?? []).some((a) => a.playerId === playerId && (a.status === "offen" || a.status === "gegenforderung")) ||
    (gameState.seasonState.auslandsAngebotListe ?? []).some((a) => a.playerId === playerId && a.status === "offen");
  return `Nach der Unterschrift ist ein Wechsel erst wieder ${wann} möglich.${offen ? " Verkaufspläne und offene Angebote enden damit." : ""}`;
}

/**
 * Nach einer Verlaengerung enden alle noch nicht vereinbarten Wechsel des Spielers: Verkaufs-Vormerkung (auch Vermittler-Auftrag),
 * Transferliste, offene Angebote und Gegenforderungen (auch als Tauschabgang), offene Auslandsangebote. Bereits angenommene Angebote sind
 * vor der Unterschrift vereinbart und laufen weiter. Rein; ohne Sperre dieselbe Referenz.
 */
export function beendeOffeneWechsel(gameState: GameState, playerIds: readonly string[]): GameState {
  const gesperrt = new Map<string, FrischVerlaengertGrund>();
  for (const id of playerIds) {
    const grund = frischVerlaengertGrund(gameState, id);
    if (grund) gesperrt.set(id, grund);
  }
  if (gesperrt.size === 0) return gameState;
  const state = gameState.seasonState;
  const md = gameState.matchdayState?.matchdayId ?? null;
  const trifft = (a: { playerId: string; status: string; tauschAbgangPlayerId?: string | null }) =>
    (a.status === "offen" || a.status === "gegenforderung") && (gesperrt.has(a.playerId) || gesperrt.has(a.tauschAbgangPlayerId ?? ""));
  return {
    ...gameState,
    seasonState: {
      ...state,
      ...(state.verkaufVormerkungen?.some((v) => gesperrt.has(v.playerId)) ? { verkaufVormerkungen: state.verkaufVormerkungen.filter((v) => !gesperrt.has(v.playerId)) } : {}),
      ...(state.transferliste?.some((e) => gesperrt.has(e.playerId)) ? { transferliste: state.transferliste.filter((e) => !gesperrt.has(e.playerId)) } : {}),
      ...(state.angebote?.some(trifft)
        ? {
            angebote: state.angebote.map((a) =>
              trifft(a) ? { ...a, status: "abgelehnt" as const, reserviert: 0, grund: gesperrt.get(a.playerId) ?? gesperrt.get(a.tauschAbgangPlayerId ?? ""), aktualisiertAm: md } : a,
            ),
          }
        : {}),
      ...(state.auslandsAngebotListe?.some((a) => a.status === "offen" && gesperrt.has(a.playerId))
        ? {
            auslandsAngebotListe: state.auslandsAngebotListe.map((a) =>
              a.status === "offen" && gesperrt.has(a.playerId) ? { ...a, status: "entfallen" as const, grund: gesperrt.get(a.playerId)! } : a,
            ),
          }
        : {}),
    },
  };
}
