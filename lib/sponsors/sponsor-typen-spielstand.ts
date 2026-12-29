/**
 * SPONSOR-TYPEN: AUS DEM SPIELSTAND (29.12.). Ob die Regel gilt und die Lage eines Klubs (Werbewert seiner besten Werbegesichter, staerkere oder schwaechere
 * Ligahaelfte). Gelesen nur beim Anlegen der Angebote: die Faktoren stehen danach am Angebot (`typWerte`), gezeigt = gebucht.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { sponsorMixAktivFuer } from "@/lib/resolve/sponsor-mix";
import { sponsorTypenFuer } from "@/lib/resolve/sponsor-typen";
import { SPONSOR_TYPEN_ZAHLEN } from "@/lib/sponsors/sponsor-typen-modell";

/** Die Typen haengen an `sponsorMix` (nur neue Spiele): ohne ihn bleibt alles beim Alten. */
export function sponsorTypenAktivFuer(gameState: GameState): boolean {
  return sponsorMixAktivFuer(gameState) && sponsorTypenFuer(gameState) === "neu";
}

/** Unter diesem Liga-Mittel (C) ist das Marketing noch nicht angelaufen: Werbewert fuer alle 1. */
const WERBE_MINDESTMITTEL = 0.5;

export type SponsorTypLage = { werbewert: number; schwach: boolean; gesichter: string[] };

const cache = new WeakMap<object, Record<string, SponsorTypLage>>();

export function sponsorTypLage(gameState: GameState, teamId: string): SponsorTypLage {
  let alle = cache.get(gameState);
  if (!alle) {
    alle = lageJeKlub(gameState);
    cache.set(gameState, alle);
  }
  return alle[teamId] ?? { werbewert: 1, schwach: false, gesichter: [] };
}

function lageJeKlub(gameState: GameState): Record<string, SponsorTypLage> {
  const wert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const aus: Record<string, SponsorTypLage> = {};
  for (const zweite of [false, true]) {
    const ids = gameState.teams.map((t) => t.teamId).filter((id) => (gameState.seasonState.leagueByTeamId?.[id] === "liga2") === zweite);
    const klubs = ids.map((id) => {
      const kader = gameState.rosters.filter((r) => r.teamId === id);
      const beste = werbeGesichter(gameState, id);
      return { id, kader: kader.reduce((s, r) => s + (wert.get(r.playerId) ?? 0), 0), werbung: beste.reduce((s, z) => s + z.werbegeld, 0), gesichter: beste.map((z) => z.name) };
    });
    const mittel = klubs.reduce((s, k) => s + k.werbung, 0) / Math.max(1, klubs.length);
    const schwache = new Set([...klubs].sort((a, b) => a.kader - b.kader || a.id.localeCompare(b.id)).slice(0, Math.floor(klubs.length / 2)).filter((k) => k.kader > 0).map((k) => k.id));
    for (const k of klubs) aus[k.id] = { werbewert: mittel >= WERBE_MINDESTMITTEL ? k.werbung / mittel : 1, schwach: schwache.has(k.id), gesichter: k.gesichter };
  }
  return aus;
}

function werbeGesichter(gameState: GameState, teamId: string): Array<{ name: string; werbegeld: number }> {
  try {
    return marketingTeamUebersicht(gameState, teamId)
      .zeilen.map((z) => ({ name: z.name, werbegeld: z.ergebnis.werbegeld }))
      .sort((a, b) => b.werbegeld - a.werbegeld)
      .slice(0, SPONSOR_TYPEN_ZAHLEN.gesichter);
  } catch {
    return [];
  }
}
