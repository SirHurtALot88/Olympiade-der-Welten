/**
 * SAISONSTAND „Die zehn besten Spieler“ (30.12., Chris). Laufende Saison: die Zeilen der Bestenliste (gebuchte PP, keine neue Rechnung),
 * gefiltert auf die gezeigte Liga. Vor dem ersten Spieltag: die Stärksten nach dem, was das eigene Team sehen darf (Scouting-Nebel: fremde
 * Spieler nur als Spanne, sortiert nach deren Mitte, nie nach dem wahren Wert).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { BlSaisonSpieler, BlSaisonSpielerModell } from "@/lib/foundation/bestenlisten/saison-modell";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { scoutFundWissensStufe, sichtbarerBereich } from "@/lib/scouting/scout-auftraege";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { istEigenerSpieler } from "@/lib/scouting/scout-sicht";

export const TOP_ANZAHL = 10;
/** So viele gebuchte Spieltage zeigt die Form. */
export const TOP_FORM = 5;

export type TopZeile = {
  playerId: string;
  /** Heutiger Klub (Wappen, Hervorhebung). */
  teamId: string;
  name: string;
  portraitSrc: string | null;
  initials: string;
  /** PP der Saison bzw. Mitte der sichtbaren Stärke (nur Reihenfolge). */
  wert: number;
  /** Rang in der gezeigten Liga vor dem letzten gebuchten Spieltag; `null` = damals noch ohne Einsatz. */
  vorRang: number | null;
  /** Gewonnene (positiv) bzw. verlorene Plätze seitdem. */
  wechsel: number | null;
  /** Nur vor dem ersten Spieltag: die sichtbare Stärke. */
  staerke: { von: number; bis: number } | null;
  /** PP je Spieltag der letzten `TOP_FORM` gebuchten; `null` = nicht eingesetzt. */
  form: Array<{ spieltag: number; pp: number | null }>;
  beste: { disziplinId: string; pp: number | null } | null;
};

/** Die zehn mit den meisten PP dieser Saison in der gezeigten Liga (Reihenfolge und Zahlen der Bestenliste). */
export function topNachPp(saison: BlSaisonSpielerModell, saisonNr: number, inLiga: (teamId: string) => boolean): TopZeile[] {
  const tage = saison.spieltage.slice(-TOP_FORM);
  const jeSaison = (x: BlSaisonSpieler) => x.spieler.saisons.find((s) => s.nr === saisonNr)!;
  const liga = saison.zeilen.filter((x) => {
    const s = jeSaison(x);
    return s.e > 0 && s.teamId != null && inLiga(s.teamId);
  });
  // Rangfolge vor dem letzten Spieltag über alle Spieler der Liga, Gleichstand wie heute (Name).
  const letzter = saison.spieltage[saison.spieltage.length - 1];
  const vorher = liga
    .flatMap((x) => {
      const e = x.einsaetze.filter((q) => q.spieltag !== letzter);
      return e.length ? [{ x, pp: e.reduce((a, q) => a + q.pp, 0) }] : [];
    })
    .sort((a, b) => b.pp - a.pp || a.x.spieler.name.localeCompare(b.x.spieler.name, "de"));
  const vorRangVon = new Map(vorher.map((v, i) => [v.x, i + 1] as const));
  return liga
    .slice(0, TOP_ANZAHL)
    .map((x, i) => {
      const vorRang = vorRangVon.get(x) ?? null;
      const s = jeSaison(x);
      const beste = [...s.disz].sort((a, b) => b[1].pp - a[1].pp)[0];
      return {
        playerId: x.spieler.playerId,
        teamId: x.spieler.teamId ?? s.teamId!,
        name: x.spieler.name,
        portraitSrc: x.spieler.portraitSrc,
        initials: x.spieler.initials,
        wert: s.pp,
        vorRang,
        wechsel: vorRang == null ? null : vorRang - (i + 1),
        staerke: null,
        form: tage.map((spieltag) => {
          const e = x.einsaetze.filter((q) => q.spieltag === spieltag);
          return { spieltag, pp: e.length ? e.reduce((a, q) => a + q.pp, 0) : null };
        }),
        beste: beste ? { disziplinId: beste[0], pp: beste[1].pp } : null,
      };
    });
}

/** Die Stärke, die `teamId` von diesem Spieler sehen darf. */
export function sichtbareStaerke(gameState: GameState, teamId: string | null, player: Player): { von: number; bis: number } | null {
  const spanne = scoutFremdSichtFuer(gameState, teamId, player);
  if (spanne) return spanne.staerke ?? null;
  const wahr = potenzialAnzeigeFuer(gameState, player.id)?.staerke;
  if (wahr == null) return null;
  // Ohne Spannen-Spiel (alte Stände) zeigt der Nebel bei Fremden den Korb der Wissensstufe.
  if (scoutSpannenAktivFuer(gameState) || isScoutingNebelAus(gameState) || (teamId && istEigenerSpieler(gameState, teamId, player.id))) return { von: wahr, bis: wahr };
  return sichtbarerBereich(wahr, teamId ? scoutFundWissensStufe(gameState, teamId, player.id) : 0, false);
}

/** Vor dem ersten Spieltag: die zehn sichtbar Stärksten in den Kadern der gezeigten Liga. */
export function topNachStaerke(
  gameState: GameState,
  teamId: string | null,
  inLiga: (teamId: string) => boolean,
  bild: (player: Player) => { portraitSrc: string | null; initials: string },
): TopZeile[] {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const alle = gameState.rosters.flatMap((r) => {
    const player = inLiga(r.teamId) ? spieler.get(r.playerId) : undefined;
    const staerke = player ? sichtbareStaerke(gameState, teamId, player) : null;
    return player && staerke ? [{ player, teamId: r.teamId, staerke, wert: (staerke.von + staerke.bis) / 2 }] : [];
  });
  alle.sort((a, b) => b.wert - a.wert || a.player.name.localeCompare(b.player.name, "de"));
  return alle.slice(0, TOP_ANZAHL).map(({ player, teamId: klub, staerke, wert }) => {
    // Beste Disziplin aus denselben sichtbaren Werten (bei Fremden die Mitte der Spanne).
    const sicht = scoutFremdSichtFuer(gameState, teamId, player);
    const werte: Array<[string, number]> = sicht
      ? Object.entries(sicht.disziplinen).flatMap(([id, s]): Array<[string, number]> => (s ? [[id, (s.von + s.bis) / 2]] : []))
      : Object.entries(player.disciplineRatings ?? {}).flatMap(([id, w]): Array<[string, number]> => (typeof w === "number" ? [[id, w]] : []));
    const beste = werte.sort((a, b) => b[1] - a[1])[0];
    return {
      playerId: player.id,
      teamId: klub,
      name: player.name,
      ...bild(player),
      wert,
      vorRang: null,
      wechsel: null,
      staerke,
      form: [],
      beste: beste ? { disziplinId: beste[0], pp: null } : null,
    };
  });
}
