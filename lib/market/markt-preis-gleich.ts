/**
 * MARKT_PREIS_GLEICH (20.12., Stempel `marktPreisGleich`, Doku `docs/regeln/markt-preis-gleich.md`): Verkaufserlös und Kaufpreis am Markt
 * aus EINER Rechenstelle.
 *
 * Der Kaufpreis eines Spielers am Markt ist sein Marktwert (`marktKaufpreisFuer`; die Kaufbuchung liest genau diese Funktion).
 * Der Verkaufserlös an den Markt (`applySellPricingPolicyToBreakdown`, KI-Verkaufsplanung) darf diesen Preis nie überschreiten
 * (`deckeleVerkaufAnMarkt`): ohne Bracket-Aufschlag, ohne Rangbonus, ohne Teampassung über 1. Wer verkauft und einen gleich guten
 * Spieler am Markt nachkauft, macht dabei keinen Gewinn mehr. Abschläge bleiben unberührt (Kaderdruck, Kasse im Minus, schwache
 * Passung, Untergrenze 0,75 × MW). Reine Funktionen ohne IO.
 *
 * NICHT betroffen: Verkaufswert VK (Vertragsende, Draft-Vorrecht, Anzeige), Angebote zwischen Teams (Vorgang V1, eigener Preis),
 * Auslands-Angebote und Spielervermittler (eigene Preisregeln).
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { abloesefreiEinstand } from "@/lib/market/vereinslos-kaufpreis";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { marktPreisGleichFuer } from "@/lib/resolve/markt-preis-gleich";
import { marktwertUeberschreibung } from "@/lib/marktwert/marktwert-spielstand";

/** Der Kaufpreis eines Spielers am Markt (ohne Handgeld): sein Marktwert. Die Kaufbuchung und die Deckelung lesen dieselbe Zahl. */
export function marktKaufpreisFuer(player: Player, gameState?: Pick<GameState, "players" | "season" | "seasonState"> | null): number | null {
  // MARKTWERT-MODELL (21.12.): im neuen Modell ist der Kaufpreis der Marktwert; Kaufbuchung, Deckel und Vorschau lesen dieselbe Zahl.
  return marktwertUeberschreibung(gameState as never, player) ?? resolvePlayerEconomyContract({ player }).marketValue ?? null;
}

/** Gilt die Regel jetzt (laufender Spieltag laut Spielstand)? EINE Frage für alle Rechenstellen. */
export function marktPreisGleichAktivFuer(gameState: GameState, matchdayId?: string | null): boolean {
  return marktPreisGleichFuer(gameState, matchdayId ?? gameState.matchdayState?.matchdayId ?? null) === "neu";
}

/** Reiner Kern: der Verkaufserlös an den Markt, begrenzt auf den Kaufpreis desselben Spielers (nie unter 0, nie erhöht). */
export function deckeleVerkaufspreis(salePrice: number | null | undefined, marktwert: number | null | undefined): number | null {
  if (salePrice == null || !Number.isFinite(salePrice)) return salePrice ?? null;
  if (marktwert == null || !Number.isFinite(marktwert) || marktwert <= 0) return salePrice;
  return Math.min(salePrice, marktwert);
}

type MitPreis = { saleFactor: number | null; salePrice: number | null; baseMarketValue: number | null };

/**
 * Wendet die Regel auf eine Preisaufschlüsselung an; ohne aktive Regel unverändert (dasselbe Objekt). Die Grenze ist der Kaufpreis
 * desselben Spielers (`marktKaufpreisFuer`, der laufende Marktwert), bei eingefrorenem Saison-MW der niedrigere von beiden.
 */
export function deckeleVerkaufAnMarkt<T extends MitPreis>(gameState: GameState, breakdown: T, player?: Player | null, matchdayId?: string | null, rosterEntry?: RosterEntry | null): T {
  const ersterDeckel = deckeleAnKaufpreis(gameState, breakdown, player, matchdayId);
  // VEREINSLOS_ABLOESE (20.12.): ein ablösefrei geholter Spieler bringt am Markt höchstens Einstand (Ablöse 0 plus Handgeld), solange die Saison läuft.
  const eintrag = rosterEntry ?? (player ? gameState.rosters?.find((r) => r.playerId === player.id) ?? null : null);
  const einstand = abloesefreiEinstand(gameState, eintrag);
  if (einstand == null || ersterDeckel.salePrice == null || ersterDeckel.salePrice <= einstand) return ersterDeckel;
  const mw = ersterDeckel.baseMarketValue ?? 0;
  return {
    ...ersterDeckel,
    salePrice: Number(einstand.toFixed(2)),
    saleFactor: mw > 0 ? Number((einstand / mw).toFixed(3)) : ersterDeckel.saleFactor,
  };
}

function deckeleAnKaufpreis<T extends MitPreis>(gameState: GameState, breakdown: T, player?: Player | null, matchdayId?: string | null): T {
  if (!marktPreisGleichAktivFuer(gameState, matchdayId)) return breakdown;
  const kauf = player ? marktKaufpreisFuer(player, gameState) : null;
  const grenze = kauf != null && kauf > 0 && breakdown.baseMarketValue != null ? Math.min(kauf, breakdown.baseMarketValue) : (kauf ?? breakdown.baseMarketValue);
  const gedeckelt = deckeleVerkaufspreis(breakdown.salePrice, grenze);
  if (gedeckelt == null || breakdown.salePrice == null || gedeckelt >= breakdown.salePrice) return breakdown;
  const mw = breakdown.baseMarketValue ?? 0;
  return {
    ...breakdown,
    salePrice: Number(gedeckelt.toFixed(2)),
    saleFactor: mw > 0 ? Number((gedeckelt / mw).toFixed(3)) : breakdown.saleFactor,
  };
}
