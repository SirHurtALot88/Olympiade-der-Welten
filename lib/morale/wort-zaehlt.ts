/**
 * DAS WORT ZAEHLT (28.12., Stempel `wortZaehlt`, Doku `docs/regeln/wort-zaehlt.md`).
 *
 * Chris 28.12.: Jeder Vertrag traegt eine Rolle. Sperre und Verletzung brechen kein Wort. Ein Star, der schwaecher wird, nimmt
 * eine kleinere Rolle hin, fragt von sich aus nach; ehrlich sein kostet kaum, „du bleibst mein Star“ ohne Einsaetze macht unzufrieden.
 *
 * Eine Rechnung fuer Mensch und KI. Rein, ohne Zufall.
 */
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { erwarteteRolleImTeam, MINDEST_BEZUGSKADER } from "@/lib/contracts/tisch-vertragspunkte";
import type { GameState, KaderRolle, Player, RollenVersprechen, RosterEntry } from "@/lib/data/olyDataTypes";
import { aufgestelltAm } from "@/lib/ereignisse/helfer";
import { altePromisedRole, hatEgoAnspruch, rolleMitEgo, rolleNachRang, rollenIndex, rollenInfo, sollEinsaetze } from "@/lib/market/kaderrolle";
import { ligaDraftDieserSaison } from "@/lib/draft/liga-draft-modell";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { sperreFuer } from "@/lib/resolve/schiri-karten";
import { mittelDerZwoelfAttribute } from "@/lib/resolve/staerke-anker";
import { wortZaehltAktivFuer } from "@/lib/resolve/wort-zaehlt";

export const WORT_ZAEHLT = {
  /** „Wirklich gefallen“: Mittel der zwoelf Attribute um so viel Anteil UND so viele Punkte unter dem Stand der Zusage. */
  gefallenAnteil: 0.05,
  gefallenPunkte: 2,
  /** Druck auf die Moral erst, wenn er so viele Einsaetze hinter dem anteiligen Soll liegt (sonst murrt nach Spieltag 1 die halbe Bank). */
  kulanzEinsaetze: 2,
  /** Er fragt nach, wenn er so viele Einsaetze hinter seinem Soll liegt, fruehestens nach so vielen Spieltagen. */
  fragtAbRueckstand: 2,
  fragtAbSpieltag: 3,
  /** Moral der Antworten und der groesste Abzug, solange ein schwaecher gewordener Spieler noch keine Antwort hat. */
  moralEhrlich: -1,
  /** Je Stufe unter der passenden Rolle kraenkt es (Bescheidene nur halb). */
  moralJeStufeTiefer: -4,
  /** Je Stufe darueber freut es zunaechst, hoechstens `moralStern`. */
  moralJeStufeHoeher: 2,
  moralStern: 3,
  strafeOhneAntwort: -3,
} as const;

/** Seine Staerke wie im Profil, vor der Weltskala: Mittel der zwoelf Attribute. 0, wenn der Bogen fehlt (dann gilt nichts als gefallen). */
export function rohStaerke(player: Pick<Player, "attributeSheetStats">): number {
  return Math.round((mittelDerZwoelfAttribute(player) ?? 0) * 10) / 10;
}

/** Ist er seit der Zusage wirklich schwaecher geworden UND traegt sein Kaderplatz die Rolle nicht mehr? */
export function istAbgefallen(gameState: GameState, teamId: string, player: Player, zusage: RollenVersprechen): boolean {
  if (zusage.staerke == null) return false;
  const jetzt = rohStaerke(player);
  if (jetzt <= 0) return false;
  const fall = zusage.staerke - jetzt;
  if (fall < WORT_ZAEHLT.gefallenPunkte || fall < zusage.staerke * WORT_ZAEHLT.gefallenAnteil) return false;
  return rollenIndex(erwarteteRolleImTeam(gameState, teamId, player)) > rollenIndex(zusage.rolle);
}

export function neueRollenZusage(gameState: GameState, eintrag: RosterEntry, player: Player, rolle: KaderRolle): RollenVersprechen {
  return {
    rolle,
    quote: rollenInfo(rolle).quote,
    seasonId: gameState.season.id,
    gegebenAm: gameState.matchdayState?.matchdayId ?? null,
    staerke: rohStaerke(player),
    ...(eintrag.contractEndSeasonNumber != null ? { bis: eintrag.contractEndSeasonNumber } : {}),
  };
}

/**
 * Jeder Vertrag traegt eine Rolle: fehlende werden aus dem Kaderrang gesetzt, ausdruecklich vereinbarte bekommen den Staerke-Stand
 * der Zusage, ein neues Vertragsende (Verlaengerung) ersetzt die alte Rolle. Waehrend des Drafts passiert nichts (der Kader ist
 * noch nicht da). Ohne Stempel und ohne Aenderung dieselbe Referenz.
 */
export function stelleRollenSicher<T extends GameState>(gameState: T): T {
  if (!gameState?.rosters?.length || !wortZaehltAktivFuer(gameState)) return gameState;
  const draft = ligaDraftDieserSaison(gameState);
  if (draft && draft.status !== "fertig") return gameState;
  const offen = gameState.rosters.filter((r) => {
    const v = r.rollenVersprechen;
    return !r.leihe && (!v || v.staerke == null || (r.contractEndSeasonNumber != null && v.bis !== r.contractEndSeasonNumber));
  });
  if (!offen.length) return gameState;
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  // Dieselbe Rechnung wie `erwarteteRolleImTeam`, aber je Klub nur einmal (am Start fehlen alle Rollen auf einmal).
  const staerken = new Map<string, number[]>();
  const rolleIm = (eintrag: RosterEntry, player: Player): KaderRolle => {
    let kader = staerken.get(eintrag.teamId);
    if (!kader) {
      kader = gameState.rosters.flatMap((r) => {
        const p = r.teamId === eintrag.teamId ? spieler.get(r.playerId) : undefined;
        return p ? [getPlayerRosterStrength(p, r)] : [];
      });
      staerken.set(eintrag.teamId, kader);
    }
    if (spielerTischAktiv(gameState)) return erwarteteRolleImTeam(gameState, eintrag.teamId, player);
    const eigene = getPlayerRosterStrength(player, eintrag);
    const besser = kader.filter((s) => s > eigene).length;
    return rolleMitEgo(rolleNachRang(besser + 1, Math.max(MINDEST_BEZUGSKADER, kader.length)), hatEgoAnspruch(player));
  };
  const neu = new Map<RosterEntry, RosterEntry>();
  for (const eintrag of offen) {
    const player = spieler.get(eintrag.playerId);
    if (!player) continue;
    const v = eintrag.rollenVersprechen;
    const neuerVertrag = !v || (v.bis != null && v.bis !== eintrag.contractEndSeasonNumber);
    if (neuerVertrag) {
      const rolle = rolleIm(eintrag, player);
      neu.set(eintrag, { ...eintrag, promisedRole: altePromisedRole(rolle), rollenVersprechen: { ...neueRollenZusage(gameState, eintrag, player, rolle), vertrag: true } });
    } else {
      neu.set(eintrag, {
        ...eintrag,
        rollenVersprechen: { ...v, staerke: v.staerke ?? rohStaerke(player), ...(eintrag.contractEndSeasonNumber != null ? { bis: eintrag.contractEndSeasonNumber } : {}) },
      });
    }
  }
  return neu.size ? { ...gameState, rosters: gameState.rosters.map((r) => neu.get(r) ?? r) } : gameState;
}

/** Spieltage dieser Saison, an denen er verletzt oder gesperrt gefehlt hat (0 ohne Regel). */
export function ausfallTage(gameState: GameState, zusage: RollenVersprechen): number {
  return wortZaehltAktivFuer(gameState) && zusage.ausfall?.saison === gameState.season.id ? zusage.ausfall.tage : 0;
}

/** Einsaetze, die seine Rolle in dieser Saison verlangt: nur Spieltage, an denen er konnte, zaehlen mit. 0 = das Wort ruht. */
export function rollenSoll(gameState: GameState, zusage: RollenVersprechen, spieltage: number): number {
  const frei = spieltage - ausfallTage(gameState, zusage);
  return frei <= 0 ? 0 : sollEinsaetze(zusage.quote, frei);
}

/** Verletzt oder am anstehenden Spieltag gesperrt: solange ruht das Versprechen. */
export function ruhtGerade(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!wortZaehltAktivFuer(gameState)) return false;
  const matchdayId = gameState.matchdayState?.matchdayId;
  return istVerletzt(gameState, playerId, teamId) || Boolean(matchdayId && sperreFuer(gameState, playerId, matchdayId));
}

/**
 * Nach dem gewerteten Spieltag: wer verletzt oder gesperrt war und nicht gespielt hat, dem zaehlt der Tag nicht. `davor` ist der
 * Stand des gewerteten Spieltags (Sperren und Verletzungen noch nicht abgeraeumt).
 */
export function zaehleAusfaelle<T extends GameState>(gameState: T, davor: GameState, spieltag: number): T {
  const matchdayId = davor.season.matchdayIds?.[spieltag - 1];
  if (!matchdayId || !wortZaehltAktivFuer(gameState)) return gameState;
  const aufgestellt = new Map<string, Set<string> | null>();
  let geaendert = false;
  const rosters = gameState.rosters.map((eintrag) => {
    const v = eintrag.rollenVersprechen;
    if (!v) return eintrag;
    if (!sperreFuer(davor, eintrag.playerId, matchdayId) && !istVerletzt(davor, eintrag.playerId, eintrag.teamId)) return eintrag;
    if (!aufgestellt.has(eintrag.teamId)) aufgestellt.set(eintrag.teamId, aufgestelltAm(davor, eintrag.teamId, spieltag));
    if (aufgestellt.get(eintrag.teamId)?.has(eintrag.playerId)) return eintrag;
    geaendert = true;
    const tage = v.ausfall?.saison === davor.season.id ? v.ausfall.tage : 0;
    return { ...eintrag, rollenVersprechen: { ...v, ausfall: { saison: davor.season.id, tage: tage + 1 } } };
  });
  return geaendert ? { ...gameState, rosters } : gameState;
}
