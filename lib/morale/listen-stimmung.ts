/**
 * STIMMUNG DURCH DIE TRANSFERLISTE (22.12., Doku `docs/regeln/transferliste.md`, Stempel `listenStimmung`).
 *
 * Chris 22.12.: „warum limit 3? man kann doch theoreitsch alle auf die liste setzen. Manche sind darüber sicher eher unglücklich als glücklich“.
 * Statt einer Grenze reagiert der Spieler. Wie er es aufnimmt, wird beim Setzen festgehalten (`lib/market/listen-reaktion.ts`) und steht in
 * `seasonState.listenStimmungen`. Dieses Modul liest nur und liefert die Moral-Zeilen (gezeigt = gebucht):
 *
 *  - GEKRAENKT: der volle Abzug, solange er gelistet ist. Wird er heruntergenommen, baut sich der Abzug erst ueber einige gebuchte Spieltage ab.
 *  - ERFREUT: ein Plus, das ueber einige Spieltage verblasst, solange nichts passiert, und beim Herunternehmen sofort weg ist. Erneutes Listen
 *    frischt es nicht auf, sonst liesse sich Stimmung sammeln.
 *  - UNRUHE: stehen viele Spieler eines Teams auf der Liste, sind die uebrigen etwas verunsichert (weich, ohne Grenze).
 *
 * Bewusst ohne Markt-Importe, damit der Moral-Dienst es ohne Kreis laden kann.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { listenStimmungFuer } from "@/lib/resolve/listen-stimmung";
import { transferlisteRegelFuer } from "@/lib/resolve/transferliste-regel";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";

export type ListenReaktionArt = "gekraenkt" | "erfreut" | "gelassen";

/** Wie ein Spieler das Listen aufgenommen hat (je Team und Spieler hoechstens ein Eintrag je Saison). */
export type ListenStimmungEintrag = {
  teamId: string;
  playerId: string;
  seasonId: string;
  /** Gebuchte Spieltage der Saison beim ERSTEN Listen. */
  ab: number;
  /** Gebuchte Spieltage beim Herunternehmen; `null` = steht noch auf der Liste. */
  weg: number | null;
  art: ListenReaktionArt;
  /** Moral-Punkte mit Vorzeichen (vor der Streckung der Moral). */
  punkte: number;
  /** Kurzer Grund fuer die Anzeige, z. B. „Stammkraft“. */
  warum: string;
};

export const LISTEN_STIMMUNG = {
  /** So viele gebuchte Spieltage wirkt die Kraenkung nach dem Herunternehmen noch nach (linear abnehmend). */
  nachwirkSpieltage: 5,
  /** So viele gebuchte Spieltage haelt die Freude, wenn nichts passiert (linear abnehmend). */
  freudeSpieltage: 6,
  /** Bis zu diesem Anteil des Kaders auf der Liste bleibt die Kabine ruhig. */
  unruheAb: 0.25,
  /** Moral-Abzug je Anteil darueber: ganzer Kader gelistet = rund 6 Punkte. */
  unruheStaerke: 8,
} as const;

export type ListenStimmungZeile = { reasonId: "transferliste_reaktion" | "transferliste_unruhe"; label: string; valueDelta: number };

const runde1 = (x: number) => Math.round(x * 10) / 10;

/** Moral-Abzug (positive Zahl) fuer die uebrigen Spieler, wenn `gelistet` von `kader` auf der Liste stehen. */
export function unruheFuer(gelistet: number, kader: number): number {
  if (!(kader > 0)) return 0;
  return runde1(Math.max(0, gelistet / kader - LISTEN_STIMMUNG.unruheAb) * LISTEN_STIMMUNG.unruheStaerke);
}

type TeamListe = { kader: number; gelistet: Set<string> };
const listen = new WeakMap<object, Map<string, TeamListe>>();

/** Kadergroesse und gelistete Spieler (playerId) eines Teams, je Spielstand einmal gerechnet. */
export function teamListenStand(gameState: GameState, teamId: string): TeamListe {
  const eintraege = gameState.seasonState.transferliste ?? [];
  let jeTeam = listen.get(eintraege);
  if (!jeTeam) listen.set(eintraege, (jeTeam = new Map()));
  let stand = jeTeam.get(teamId);
  if (!stand) {
    const kader = new Map(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => [r.id, r.playerId] as const));
    const gelistet = new Set(eintraege.filter((e) => e.teamId === teamId && kader.get(e.activePlayerId) === e.playerId).map((e) => e.playerId));
    jeTeam.set(teamId, (stand = { kader: kader.size, gelistet }));
  }
  return stand;
}

/** Gilt die Stimmung zur Liste in diesem Spielstand? (Nur zusammen mit der Transferliste.) */
export function listenStimmungAktiv(gameState: GameState): boolean {
  const md = gameState.matchdayState?.matchdayId ?? null;
  return listenStimmungFuer(gameState, md) === "neu" && transferlisteRegelFuer(gameState, md) === "neu";
}

/**
 * Heruntergenommen: den Zeitpunkt festhalten (wie `bucheListenStimmung`, aber ohne Markt-Importe, fuer die Antwort auf einen Brief,
 * die auch im Browser-Paket liegt).
 */
export function beendeListenStimmung(gameState: GameState, teamId: string, playerId: string): GameState {
  const buch = gameState.seasonState.listenStimmungen;
  const trifft = (e: ListenStimmungEintrag) => e.teamId === teamId && e.playerId === playerId && e.weg == null;
  if (!listenStimmungAktiv(gameState) || !buch?.some(trifft)) return gameState;
  const weg = gebuchteSpieltage(gameState);
  return { ...gameState, seasonState: { ...gameState.seasonState, listenStimmungen: buch.map((e) => (trifft(e) ? { ...e, weg } : e)) } };
}

/** Die Moral-Zeilen dieses Spielers aus der Transferliste seines Teams. Ohne Stempel oder ohne Liste leer. */
export function listenStimmungZeilen(gameState: GameState, playerId: string, teamId: string): ListenStimmungZeile[] {
  const buch = gameState.seasonState.listenStimmungen;
  if (!buch?.length || !listenStimmungAktiv(gameState)) return [];
  const zeilen: ListenStimmungZeile[] = [];
  const eigen = buch.find((e) => e.teamId === teamId && e.playerId === playerId);
  const stand = teamListenStand(gameState, teamId);
  const gelistet = stand.gelistet.has(playerId);

  if (eigen) {
    const dieseSaison = eigen.seasonId === gameState.season.id;
    const jetzt = gebuchteSpieltage(gameState);
    if (eigen.art === "erfreut") {
      const rest = gelistet && dieseSaison ? 1 - Math.max(0, jetzt - eigen.ab) / LISTEN_STIMMUNG.freudeSpieltage : 0;
      if (rest > 0) zeilen.push({ reasonId: "transferliste_reaktion", label: `Auf der Transferliste und froh darüber (${eigen.warum})`, valueDelta: runde1(eigen.punkte * rest) });
    } else if (gelistet) {
      const label = eigen.art === "gekraenkt" ? `Auf die Transferliste gesetzt: gekränkt (${eigen.warum})` : "Auf der Transferliste, nimmt es gelassen";
      zeilen.push({ reasonId: "transferliste_reaktion", label, valueDelta: eigen.punkte });
    } else if (eigen.art === "gekraenkt" && dieseSaison && eigen.weg != null) {
      const rest = 1 - Math.max(0, jetzt - eigen.weg) / LISTEN_STIMMUNG.nachwirkSpieltage;
      if (rest > 0) zeilen.push({ reasonId: "transferliste_reaktion", label: `Stand auf der Transferliste, das sitzt noch (${eigen.warum})`, valueDelta: runde1(eigen.punkte * rest) });
    }
  }

  if (!gelistet) {
    const folge = unruheFuer(stand.gelistet.size, stand.kader);
    if (folge > 0) zeilen.push({ reasonId: "transferliste_unruhe", label: `Viele auf der Transferliste (${stand.gelistet.size} von ${stand.kader}): die Kabine ist unruhig`, valueDelta: -folge });
  }
  return zeilen.filter((z) => z.valueDelta !== 0);
}
