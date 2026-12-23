/**
 * SOLL IM MARKTWERT-BAND (07.12., Transfer-Bilanz; seit 23.12. auch fuer die Leistungs-Moral): was man von einem Spieler dieser
 * Marktwert-Klasse erwarten darf = Median der PP je Einsatz der Ligaspieler mit aehnlichem Marktwert. EINE Rechnung fuer beide.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertUeberschreibung } from "@/lib/marktwert/marktwert-spielstand";

/** Unter so vielen Einsaetzen gibt es kein Urteil (dieselbe Mindestprobe wie `player-board-trust-service.ts`). */
export const TRANSFER_BILANZ_MINDEST_EINSAETZE = 3;
/** Marktwert-Band um den Marktwert, in dem das Soll gesucht wird. */
export const TRANSFER_BILANZ_BAND = 0.2;
/** Mindestzahl Vergleichsspieler im Band; sonst wird das Band verdoppelt, dann gilt die ganze Liga. */
export const TRANSFER_BILANZ_MINDEST_VERGLEICH = 5;

export type MarktwertBandVergleich = { mw: number; ppJe: number; playerId: string };

export function median(werte: readonly number[]): number | null {
  const s = werte.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (s.length === 0) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function marktwertVon(spieler: Player | null | undefined, gameState?: GameState | null): number | null {
  // MARKTWERT-MODELL (21.12.): die Bilanz vergleicht Kauf- und heutigen Wert in Marktwerten (nur Stempel `neu`).
  const neu = marktwertUeberschreibung(gameState, spieler);
  if (neu != null) return neu;
  const v = spieler?.displayMarketValue ?? spieler?.marketValue;
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return v > 1000 ? v / 100 : v;
}

/** Soll fuer `playerId` mit Marktwert `mw`; der Spieler selbst zaehlt nicht mit. */
export function sollImMarktwertBand(vergleich: readonly MarktwertBandVergleich[], playerId: string, mw: number | null): number | null {
  const andere = vergleich.filter((v) => v.playerId !== playerId);
  if (mw != null && mw > 0) {
    for (const band of [TRANSFER_BILANZ_BAND, TRANSFER_BILANZ_BAND * 2]) {
      const im = andere.filter((v) => Math.abs(v.mw - mw) <= band * mw);
      if (im.length >= TRANSFER_BILANZ_MINDEST_VERGLEICH) return median(im.map((v) => v.ppJe));
    }
  }
  return median(andere.map((v) => v.ppJe));
}
