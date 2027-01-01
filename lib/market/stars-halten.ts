/**
 * STARS HALTEN UND IM AUSLAND EINKAUFEN (29.12., Stempel `starsHalten`, Doku `docs/regeln/stars-halten.md`).
 *
 * Ziel (Chris 29.12.): nach 20 Saisons 45 bis 50 der 300 Staerksten bei uns, langsam aufholend. Anfangs ans Ausland zu verkaufen ist gewollt.
 * Alle Fragen der Regel an EINER Stelle: Staffelung der Laufzeiten, Verkauf zwei Saisons vor Ablauf, Verstaerkungen im Ausland, Preisgrenze unter
 * unseren KI-Klubs. Browser-tauglich (nur Lesen und Rechnen), nur KI-Klubs; Menschen bleiben frei.
 */
import { ueberschussPreisFaktor } from "@/lib/market/ueberschuss-kauf";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { kaderSparkurs } from "@/lib/contracts/kader-ersatz";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { istGeldverleiher } from "@/lib/finance/geldverleiher";
import { handelsUntergrenze } from "@/lib/finance/handelsklub";
import { createDefaultTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { haltefristSperrt } from "@/lib/market/haltefrist";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { fruehVerlaengernAktivFuer } from "@/lib/resolve/frueh-verlaengern";
import { starsHaltenAktivFuer } from "@/lib/resolve/stars-halten";

/** `@stellschraube` */
export const STARS_HALTEN_WERTE = {
  /** Die so vielen wertvollsten Spieler eines Klubs sind seine Stars. */
  kern: 6,
  /** Hoechstens so viele Stars sollen in derselben Saison auslaufen (Ziel der KI, keine Sperre). */
  gleichzeitig: 2,
  /** Bis zu diesem Alter fragt die KI (wie `KI_FRUEH.STAR_BIS_ALTER`); nur wer gefragt wurde, kommt zum Verkauf. */
  bisAlter: 30,
  /** So viele Stars bietet ein Klub je Saison hoechstens an (gezaehlt im Spielstand, `seasonState.starsNein`). */
  verkaeufeJeKlub: 2,
  /** Verstaerkung = wertvoller als der so vielte eigene Spieler. */
  verstaerkungRang: 8,
  /** Reich = Kasse mindestens dieses Vielfache der Jahresgehaelter des Kaders. */
  reichAbGehalt: 1,
  /** Ab diesem Sparwille (Strategieprofil `cashPriority`, 0 bis 10) sucht ein reicher Klub keine Verstaerkungen. */
  sparerAb: 9,
  /** Verstaerkungen ruecken in der Zielliste um diesen Faktor nach vorn. */
  verstaerkungGewicht: 1.5,
  /** Unter KI-Klubs: hoechstens dieses Vielfache des Marktwerts, fuer echte Stars mehr. */
  deckel: 1.3,
  deckelStar: 1.5,
  starAbMarktwert: 40,
} as const;

type Kader = ReadonlyArray<{ eintrag: RosterEntry; mw: number }>;
const KADER = new WeakMap<object, Map<string, Kader>>();

/** Kader eines Klubs, wertvollste zuerst (je Kader-Stand einmal gerechnet). */
export function kaderNachWert(gameState: GameState, teamId: string): Kader {
  let karte = KADER.get(gameState.rosters);
  if (!karte) KADER.set(gameState.rosters, (karte = new Map()));
  let kader = karte.get(teamId);
  if (!kader) {
    const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
    kader = gameState.rosters
      .filter((r) => r.teamId === teamId)
      .map((eintrag) => ({ eintrag, mw: marktwertFuer(gameState, spieler.get(eintrag.playerId)) }))
      .sort((a, b) => b.mw - a.mw || (a.eintrag.playerId < b.eintrag.playerId ? -1 : 1));
    karte.set(teamId, kader);
  }
  return kader;
}

/** Rang im Kader (1 = wertvollster); `null`, wenn er nicht dort steht. */
export function kernRang(gameState: GameState, teamId: string, playerId: string): number | null {
  const i = kaderNachWert(gameState, teamId).findIndex((z) => z.eintrag.playerId === playerId);
  return i >= 0 && i < STARS_HALTEN_WERTE.kern ? i + 1 : null;
}

/**
 * STAFFELUNG: die Laufzeiten in der Reihenfolge, in der der Klub sie fuer diesen Star anbieten soll. Zuerst die, bei denen hoechstens
 * `gleichzeitig` Stars im selben Jahr auslaufen, sonst moeglichst nah am Wunsch. `von`/`bis` begrenzen; `ziel` steht ohne Regel allein.
 */
export function gestaffelteLaufzeiten(gameState: GameState, teamId: string, playerId: string, ziel: number, von: number, bis: number): number[] {
  const start = Math.max(von, Math.min(bis, ziel));
  if (!starsHaltenAktivFuer(gameState) || !steuertKiTeam(gameState, teamId) || kernRang(gameState, teamId, playerId) == null) return [start];
  const andere = kaderNachWert(gameState, teamId)
    .slice(0, STARS_HALTEN_WERTE.kern)
    .filter((z) => z.eintrag.playerId !== playerId)
    .map((z) => z.eintrag.contractLength ?? 0);
  const voll = (laufzeit: number) => (andere.filter((l) => l === laufzeit).length >= STARS_HALTEN_WERTE.gleichzeitig ? 1 : 0);
  const wahl: number[] = [];
  for (let l = von; l <= bis; l += 1) wahl.push(l);
  return wahl.sort((a, b) => voll(a) - voll(b) || Math.abs(a - start) - Math.abs(b - start) || b - a);
}

/** Die Stars dieses Klubs, die in DIESER Saison gefragt wurden und nicht verlaengert haben (hoechstens `verkaeufeJeKlub`). */
function starNeinListe(gameState: GameState, teamId: string): string[] {
  const merker = gameState.seasonState.starsNein;
  return merker?.seasonId === gameState.season.id ? (merker.spieler[teamId] ?? []) : [];
}

/** Haelt ein Nein fest. Nur KI-Klubs; nach dem zweiten in dieser Saison kommt keiner mehr dazu, auch wenn der erste schon verkauft ist. */
export function merkeStarNein(gameState: GameState, teamId: string, playerId: string): GameState {
  if (!starsHaltenAktivFuer(gameState) || !steuertKiTeam(gameState, teamId)) return gameState;
  const liste = starNeinListe(gameState, teamId);
  if (liste.includes(playerId) || liste.length >= STARS_HALTEN_WERTE.verkaeufeJeKlub) return gameState;
  const merker = gameState.seasonState.starsNein;
  const spieler = merker?.seasonId === gameState.season.id ? merker.spieler : {};
  const starsNein = { seasonId: gameState.season.id, spieler: { ...spieler, [teamId]: [...liste, playerId] } };
  return { ...gameState, seasonState: { ...gameState.seasonState, starsNein } };
}

/**
 * VERKAUF ZWEI SAISONS VOR ABLAUF: Stars, die gefragt wurden und nicht verlaengert haben, bietet der KI-Klub an, solange noch zwei Saisons Vertrag
 * den vollen Preis bringen. Wer nie gefragt wurde (erst spaeter unter die ersten sechs gerueckt), bleibt; wer gerade erst kam (Haltefrist), auch.
 */
export function starVerkaeufe(gameState: GameState, teamId: string): Array<{ activePlayerId: string; playerId: string }> {
  if (!starsHaltenAktivFuer(gameState) || !fruehVerlaengernAktivFuer(gameState) || !steuertKiTeam(gameState, teamId)) return [];
  if (kaderSparkurs(gameState, teamId)) return [];
  const nein = starNeinListe(gameState, teamId);
  if (nein.length === 0) return [];
  return kaderNachWert(gameState, teamId)
    .filter(({ eintrag }) => {
      if (!nein.includes(eintrag.playerId) || eintrag.contractLength !== 2 || eintrag.inSaisonVerlaengerung?.seasonId === gameState.season.id) return false;
      const alter = alterVonSpieler(gameState, eintrag.playerId);
      if (alter != null && alter > STARS_HALTEN_WERTE.bisAlter) return false;
      return !istFrischVerlaengert(gameState, eintrag.playerId) && !haltefristSperrt(gameState, teamId, eintrag.playerId);
    })
    .map(({ eintrag }) => ({ activePlayerId: eintrag.id, playerId: eintrag.playerId }));
}

/**
 * VERSTAERKUNGEN IM AUSLAND: sucht dieser KI-Klub aktiv? Nur wer mehr Kasse hat, als er braucht, und nicht aus Ueberzeugung spart (Geldverleiher,
 * hoher Sparwille). Gibt den Marktwert zurueck, ueber dem ein Spieler eine Verstaerkung ist, sonst `null`.
 */
export function verstaerkungAbMarktwert(gameState: GameState, teamId: string): number | null {
  if (!starsHaltenAktivFuer(gameState) || !steuertKiTeam(gameState, teamId) || istGeldverleiher(gameState, teamId)) return null;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return null;
  if ((createDefaultTeamStrategyProfile(team, null).bias?.cashPriority ?? 0) >= STARS_HALTEN_WERTE.sparerAb) return null;
  const kader = kaderNachWert(gameState, teamId);
  const gehaelter = kader.reduce((s, z) => s + (z.eintrag.salary ?? 0), 0);
  if (!(gehaelter > 0) || (team.cash ?? 0) < STARS_HALTEN_WERTE.reichAbGehalt * gehaelter) return null;
  return kader[STARS_HALTEN_WERTE.verstaerkungRang - 1]?.mw ?? 0;
}

/** PREISGRENZE unter unseren KI-Klubs: Hoechstbetrag fuer diesen Spieler, `Infinity`, wo die Regel nicht greift (Mensch, Ausland, alt). */
export function klubPreisGrenze(gameState: GameState, kaeuferTeamId: string, verkaeuferTeamId: string, playerId: string): number {
  if (!starsHaltenAktivFuer(gameState) || istAuslandKlubId(verkaeuferTeamId) || istAuslandKlubId(kaeuferTeamId)) return Infinity;
  if (!steuertKiTeam(gameState, kaeuferTeamId) || !steuertKiTeam(gameState, verkaeuferTeamId)) return Infinity;
  const mw = marktwertFuer(gameState, gameState.players.find((p) => p.id === playerId));
  if (!(mw > 0)) return Infinity;
  const grund = mw >= STARS_HALTEN_WERTE.starAbMarktwert ? STARS_HALTEN_WERTE.deckelStar : STARS_HALTEN_WERTE.deckel;
  // UEBERSCHUSS_KAUF: wer viel uebrig hat, zahlt mehr Aufschlag.
  const faktor = ueberschussPreisFaktor(gameState, kaeuferTeamId, mw, grund);
  // HANDELSKLUB: seine Untergrenze (Einstand plus Gewinn) bleibt stehen.
  return Math.round(Math.max(mw * faktor, handelsUntergrenze(gameState, verkaeuferTeamId, playerId) ?? 0) * 100) / 100;
}
