/**
 * MARKTGEHALT ALS SPANNE im Spielstand (Schritt 4 des Gehaltskonzepts, 20.12.). Eigene Datei, damit `gehalts-markt-spielstand.ts` und `forderung-aufschlag.ts` sich nicht gegenseitig einbinden.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { konjunkturForderungFuer } from "@/lib/contracts/forderung-aufschlag";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { marktgehaltSpanneFuer, type MarktgehaltSpanne } from "@/lib/contracts/gehalts-markt";
import { marktwertVon, teamPrestigeFuer } from "@/lib/contracts/gehalts-markt-spielstand";
import { spielerRangPerzentil } from "@/lib/contracts/gehalts-lage-spielstand";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { gehaltsMarktAktivFuer } from "@/lib/resolve/gehalts-markt";
import { lohnKlassenAktivFuer } from "@/lib/resolve/lohn-klassen";

type Zustand = Pick<GameState, "players" | "rosters" | "teams" | "season" | "seasonState" | "scenarioMeta">;

/**
 * MARKTGEHALT ALS SPANNE fuer einen Spieler (Schritt 4, Stempel `lohnKlassen` oder `gehaltsMarkt`; sonst `null`): Mitte = erwartetes Gehalt mal Gehaltskurve (mit den Niveaus der Lohnklassen) mal
 * Konjunktur (Weltfaktor), unten und oben siehe `marktgehaltSpanneFuer`. Der Vertrag des Spielers bleibt fest. Anzeige und Erwartung folgen in Schritt 5.
 */
export function marktgehaltSpanneVon(gameState: Zustand, player: Player | null | undefined): MarktgehaltSpanne | null {
  if (!gameState || !player || !(lohnKlassenAktivFuer(gameState) || gehaltsMarktAktivFuer(gameState))) return null;
  const marktwert = marktwertVon(player);
  if (marktwert == null) return null;
  const grund = (resolvePlayerEconomyContract({ player }).expectedSalary ?? 0) * gehaltskurveFaktorFuer(gameState, player) * konjunkturForderungFuer(gameState);
  if (!(grund > 0)) return null;
  const prestigen = (gameState.teams ?? []).map((t) => teamPrestigeFuer(gameState, t.teamId));
  return marktgehaltSpanneFuer({ grundgehalt: grund, anspruch01: spielerRangPerzentil(gameState, marktwert), kleinstesPrestige01: prestigen.length ? Math.min(...prestigen) : 0.5 });
}
