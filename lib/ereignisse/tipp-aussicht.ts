/**
 * SPIELER-TIPP: was der Klub heute sehen darf (Liga-Platz und Kaderstaerke vorher und nachher als Spanne, Preis als Spanne) und der
 * Wissensbonus. Keine eigene Rechnung: Kaderwirkung aus `scout-kaderwirkung.ts`, Wissen aus `scout-kraft.ts`, Preis aus `marktwert-sicht.ts`.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import type { EreignisEintrag, TippAussicht } from "@/lib/ereignisse/typen";
import { marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import { berechneStaerke } from "@/lib/market/transfermarkt-kaderstaerke";
import { scoutFundWissensStufe } from "@/lib/scouting/scout-auftraege";
import { baueScoutKaderKontext, scoutKaderWirkung } from "@/lib/scouting/scout-kaderwirkung";
import { oeffneScoutMappe, schreibeScoutEintraege, scoutKraftProzent } from "@/lib/scouting/scout-kraft";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";

const rund1 = (x: number) => Math.round(x * 10) / 10;

export type TippLage = TippAussicht & { rang: number; ligaGroesse: number; staerke: number };

/** Platz und Staerke der Disziplin heute und mit diesem Spieler, so genau wie `teamId` ihn gerade kennt. `null` = keine Werte. */
export function tippLage(gameState: GameState, teamId: string, player: Player, disziplinId: string): TippLage | null {
  const kontext = baueScoutKaderKontext(gameState, teamId);
  const zeile = scoutKaderWirkung(kontext, player, scoutFundWissensStufe(gameState, teamId, player.id), false).find((z) => z.disziplinId === disziplinId);
  if (!zeile) return null;
  const eigene = kontext.eigene[disziplinId] ?? [];
  const mit = (wert: number) => rund1(berechneStaerke([...eigene.slice(0, 6), wert]));
  return {
    rang: zeile.liga.vorher,
    ligaGroesse: Object.keys(kontext.vorbereitung.staerken).length,
    staerke: rund1(zeile.liga.staerkeVorher),
    rangVon: zeile.liga.nachherBest,
    rangBis: zeile.liga.nachherSchlecht,
    staerkeVon: mit(zeile.bereich.von),
    staerkeBis: mit(zeile.bereich.bis),
  };
}

/** Marktwert-Spanne nach dem Wissen des Klubs. */
export function tippPreis(gameState: GameState, teamId: string, player: Player): { von: number; bis: number } {
  const a = marktwertSichtVon(gameState, teamId, player);
  return { von: rund1(a.von), bis: rund1(a.bis) };
}

/** Wissen auf mindestens `ziel` Prozent heben (ohne Punkte zu verbrauchen, die der Klub selbst verteilt). */
export function mitTippWissen(gameState: GameState, teamId: string, playerId: string, ziel: number): GameState {
  if (!scoutKraftAktivFuer(gameState)) return gameState;
  const fehlt = ziel - scoutKraftProzent(gameState, teamId, playerId);
  if (fehlt <= 0) return gameState;
  const mappe = oeffneScoutMappe(gameState, teamId);
  mappe.gib(playerId, ziel, fehlt);
  return schreibeScoutEintraege(gameState, new Map([[teamId, mappe.eintraege]]));
}

/** Folge „scoutWissen“ eines Briefs: Wissen buchen und am Tipp die Spannen enger ziehen. */
export function hebeScoutWissen(gameState: GameState, eintrag: EreignisEintrag, playerId: string, ziel: number): GameState {
  const stand = mitTippWissen(gameState, eintrag.teamId, playerId, ziel);
  const tipp = eintrag.tipp;
  const player = stand.players.find((p) => p.id === playerId);
  if (stand === gameState || !tipp || !player || playerId !== eintrag.partnerId) return stand;
  const lage = tippLage(stand, eintrag.teamId, player, tipp.disziplinId);
  if (!lage) return stand;
  const preis = tipp.preis ? tippPreis(stand, eintrag.teamId, player) : null;
  return mitEreignisBuch(
    stand,
    ereignisEintraege(stand).map((e) => (e.id === eintrag.id ? { ...e, tipp: { ...tipp, ...lage, preis } } : e)),
  );
}
