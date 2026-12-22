/**
 * SPONSOR OHNE RANG-PRAEMIEN: DIE FRAGE (21.12., Stempel `sponsorOhneRang`, Regel `lib/resolve/sponsor-ohne-rang.ts`, Doku `docs/regeln/ligageld.md`, Abschnitt "Sponsor ohne Rang-Praemien").
 *
 * EINE Stelle fuer alle Rechenwege (Angebote, Stichtag, Anzeige, KI): gilt die Regel in diesem Spielstand? Sie gilt nur zusammen mit dem Ligageld, denn der Tabellenplatz
 * wird dann ueber die TV-Gelder bezahlt; ohne Ligageld ginge er ganz verloren.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { sponsorOhneRangAktivFuer } from "@/lib/resolve/sponsor-ohne-rang";
import { ligageldAktiv } from "@/lib/sponsors/ligageld-spielstand";

/** Zahlt der Sponsor in dieser Saison keine Rang-Praemien mehr (Sockel + Sonderziele + Farb-Partner)? `null`/ohne Spielstand: nein. */
export function sponsorOhneRangGilt(gameState: GameState | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  return sponsorOhneRangAktivFuer(gameState, matchdayId) && ligageldAktiv(gameState);
}
