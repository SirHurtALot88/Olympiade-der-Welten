/**
 * LISTE „VORGEMERKT“ (Chris 19.12., Stempel `transferImmer`): alle Vormerkungen eines Teams in einer Liste, Kauf, Verkauf und Verlaengerung,
 * jede Zeile mit dem Fenster, in dem sie laeuft, und stornierbar. Dazu die Reservierung: der Preis vorgemerkter Kaeufe zaehlt schon gegen das
 * Budget, gebucht wird erst bei der Ausfuehrung. Rein (Anzeige und Route lesen dieselbe Funktion).
 */
import { verlaengerungVormerkungenFuer } from "@/lib/contracts/verlaengerung-vormerkung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { kaufReserviert, kaufVormerkungenFuer, naechstesKaufFenster } from "@/lib/market/kauf-vormerkung";
import { vormerkungenFuer } from "@/lib/market/verkauf-vormerkung";
import { naechstesVerkaufsFenster, transferImmerAktiv, VORMERK_FENSTER_ZU } from "@/lib/market/vormerk-regel";

export type VormerkArt = "kauf" | "verkauf" | "verlaengerung";

export type VormerkZeile = {
  id: string;
  art: VormerkArt;
  teamId: string;
  playerId: string;
  /** Kader-Eintrag (nur Verkauf und Verlaengerung). */
  activePlayerId: string | null;
  spielerName: string;
  /** Bild-URL des Spielers (Kopfbild), falls es eins gibt. */
  portraitUrl: string | null;
  /** Wann es laeuft, ausgeschrieben („zur Saisonmitte“, „zum Saisonwechsel“, „mit den Verträgen zum Saisonende“). */
  fensterText: string;
  /** Reservierter Betrag in C (nur Kauf, nur mit Stempel). */
  reserviert: number | null;
  /** Wert beim Vormerken (Kauf: Marktwert, Verkauf: Marktwert; Verlaengerung: neue Laufzeit als Text). */
  detail: string | null;
  vorgemerktAm: string | null;
};

export type VormerkUebersicht = {
  regelAktiv: boolean;
  zeilen: VormerkZeile[];
  reserviert: number;
  kasse: number | null;
  /** Kasse minus Reservierung (nie unter 0 angezeigt). */
  frei: number | null;
};

function spielerName(gameState: GameState, playerId: string): string {
  return gameState.players.find((spieler) => spieler.id === playerId)?.name ?? "Spieler";
}

function portraitUrl(gameState: GameState, playerId: string): string | null {
  const spieler = gameState.players.find((eintrag) => eintrag.id === playerId);
  return spieler ? getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl ?? null, spieler.portraitPath ?? null) ?? null : null;
}

function deZahl(wert: number): string {
  return wert.toFixed(1).replace(".", ",");
}

export function vormerkUebersicht(gameState: GameState, teamId: string): VormerkUebersicht {
  const regelAktiv = transferImmerAktiv(gameState);
  const kaufFenster = naechstesKaufFenster(gameState);
  const verkaufFenster = naechstesVerkaufsFenster(gameState);
  const zeilen: VormerkZeile[] = [];
  for (const k of kaufVormerkungenFuer(gameState, teamId)) {
    zeilen.push({
      id: k.id,
      art: "kauf",
      teamId,
      playerId: k.playerId,
      activePlayerId: null,
      spielerName: spielerName(gameState, k.playerId),
      portraitUrl: portraitUrl(gameState, k.playerId),
      fensterText: kaufFenster ? VORMERK_FENSTER_ZU[kaufFenster] : "im nächsten Fenster",
      reserviert: regelAktiv && k.reserviert != null ? k.reserviert : null,
      detail: k.marktwertDamals != null ? `Marktwert ${deZahl(k.marktwertDamals)} C` : null,
      vorgemerktAm: k.vorgemerktAm,
    });
  }
  for (const v of vormerkungenFuer(gameState, teamId)) {
    zeilen.push({
      id: v.id,
      art: "verkauf",
      teamId,
      playerId: v.playerId,
      activePlayerId: v.activePlayerId,
      spielerName: spielerName(gameState, v.playerId),
      portraitUrl: portraitUrl(gameState, v.playerId),
      fensterText: VORMERK_FENSTER_ZU[verkaufFenster],
      reserviert: null,
      detail: v.marktwertDamals != null ? `Wert beim Vormerken ${deZahl(v.marktwertDamals)} C` : null,
      vorgemerktAm: v.vorgemerktAm,
    });
  }
  for (const l of verlaengerungVormerkungenFuer(gameState, teamId)) {
    zeilen.push({
      id: l.id,
      art: "verlaengerung",
      teamId,
      playerId: l.playerId,
      activePlayerId: l.activePlayerId,
      spielerName: spielerName(gameState, l.playerId),
      portraitUrl: portraitUrl(gameState, l.playerId),
      fensterText: "mit den Verträgen zum Saisonende",
      reserviert: null,
      detail: `${l.laufzeit} ${l.laufzeit === 1 ? "Saison" : "Saisons"}`,
      vorgemerktAm: l.vorgemerktAm,
    });
  }
  const reserviert = kaufReserviert(gameState, teamId);
  const kasse = gameState.teams.find((team) => team.teamId === teamId)?.cash ?? null;
  return { regelAktiv, zeilen, reserviert, kasse, frei: kasse != null ? Math.max(0, kasse - reserviert) : null };
}
