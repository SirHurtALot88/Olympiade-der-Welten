/**
 * ENTWICKLUNGSPLAETZE IM KADER (20.12., Regel `lib/resolve/entwicklungsplaetze.ts`, Stempel `seasonState.entwicklungsplaetze`).
 *
 * Zu den normalen Plaetzen (`getTeamPlayerMax`, 16 mit Kader-Regel) kommen zwei Entwicklungsplaetze fuer Spieler bis 23. Wer darauf steht,
 * wird AUS DEM KADER ABGELEITET und nie gespeichert: hat ein Team mehr Spieler als normale Plaetze, sind die ueberzaehligen Entwicklungsspieler,
 * und zwar die jungen (bis 23) mit dem niedrigsten Marktwert. Rechnung (Kaufsperre, Apron, Abgabedruck) und Anzeige fragen dieselbe Funktion.
 *
 * Das Maximum 18 ist eine Regel („nur junge Spieler“), kein harter Deckel auf Zahlen. Verkaufen bleibt immer erlaubt; wird ein Entwicklungsspieler
 * 24, rutscht er ohne Zutun auf einen normalen Platz (der Kader ist dann ggf. ueber dem Normalmaximum: `ueberMax` > 0, die Anzeige sagt es,
 * ein Zwang zum Verkauf entsteht nicht).
 *
 * Rein, ohne node:-Importe. Ohne Stempel (Regel "alt", Manager-Spielstand, kein Lebenslauf) gibt es keine Entwicklungsplaetze (0).
 */
import { FENSTER_UEBERHANG_PLAETZE, ueberhangFensterOffen } from "@/lib/market/fenster-ueberhang-lage";
import { gehaltsFaktor } from "@/lib/leihe/leihe-gehalt";
import { handgeldProJahrAusEintrag } from "@/lib/contracts/handgeld";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { resolveNegotiatedAnnualSalary } from "@/lib/foundation/player-economy-contract";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { entwicklungsplaetzeFuer } from "@/lib/resolve/entwicklungsplaetze";

/** Zahl der Entwicklungsplaetze je Team, wenn die Regel gilt. */
export const ENTWICKLUNGSPLAETZE_ANZAHL = 2;
/** Hoechstalter (einschliesslich) in der laufenden Saison. Eine Regel, kein Deckel fuer Zahlen. */
export const ENTWICKLUNGS_ALTER_MAX = 23;

type Quelle = Pick<GameState, "season" | "seasonState" | "rosters" | "players" | "teams"> & {
  teamIdentities?: GameState["teamIdentities"];
  playerLifecycle?: GameState["playerLifecycle"];
  scenarioMeta?: { gameMode?: string | null } | null;
};

/** Anzahl Entwicklungsplaetze der laufenden Saison (0 oder 2). */
export function entwicklungsplaetzeAnzahl(gameState: Pick<GameState, "season" | "seasonState"> & { scenarioMeta?: { gameMode?: string | null } | null }): number {
  return entwicklungsplaetzeFuer(gameState as never) === "neu" ? ENTWICKLUNGSPLAETZE_ANZAHL : 0;
}

/** Ist dieses Alter fuer einen Entwicklungsplatz erlaubt? Ohne bekanntes Alter nie. */
export function istEntwicklungsAlter(alter: number | null | undefined): boolean {
  return typeof alter === "number" && Number.isFinite(alter) && alter <= ENTWICKLUNGS_ALTER_MAX;
}

export type EntwicklungsKader = {
  /** Normale Plaetze (16 mit Kader-Regel). */
  normalMax: number;
  /** Entwicklungsplaetze der Saison (0 oder 2). */
  plaetze: number;
  /** Kadergroesse jetzt. */
  groesse: number;
  /** Spieler auf Entwicklungsplaetzen (abgeleitet), hoechstens `plaetze`. */
  belegtIds: string[];
  /** Freie Entwicklungsplaetze: nur gezaehlt, wenn das Team weniger als `normalMax + plaetze` Spieler hat. */
  frei: number;
  /** Spieler ueber `normalMax`, die NICHT durch junge Spieler gedeckt sind (z. B. nach dem Altern). 0 im Normalfall. */
  ueberMax: number;
  /** Ausgeliehene Spieler (stehen auch in `belegtIds`). */
  geliehenIds: string[];
  /** Junge Spieler (bis 23) im Kader. */
  jungeIds: string[];
};

const spielerStellen = new WeakMap<GameState["players"], { anzahl: number; stelle: Map<string, number> }>();

/**
 * Spieler zur Kennung. Die Apron-Rechnung fragt je Team und vielfach je Lauf; jedes Mal eine Karte ueber ~3000 Spieler zu bauen kostete beim
 * Saisonstart mehrere Sekunden. Gemerkt wird nur die STELLE in der Liste und jeder Treffer geprueft: ersetzte Spieler liefern den neuen Stand.
 */
function findeSpieler(players: GameState["players"], id: string): GameState["players"][number] | undefined {
  let karte = spielerStellen.get(players);
  const stelle = karte?.stelle.get(id);
  if (stelle != null && players[stelle]?.id === id) return players[stelle];
  if (karte && stelle == null && karte.anzahl === players.length) return undefined;
  karte = { anzahl: players.length, stelle: new Map(players.map((p, i) => [p.id, i] as const)) };
  spielerStellen.set(players, karte);
  const neu = karte.stelle.get(id);
  return neu == null ? undefined : players[neu];
}

/** Der Kader eines Teams aus Sicht der Entwicklungsplaetze. */
export function entwicklungsKaderVon(gameState: Quelle, teamId: string): EntwicklungsKader {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const identitaet = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const normalMax = getTeamPlayerMax(team, identitaet);
  const plaetze = entwicklungsplaetzeAnzahl(gameState);
  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId);
  // LEIHE (KM6): Geliehene sitzen zuerst auf den Zusatzplaetzen (auch ohne Ueberzahl) und zaehlen damit weder fuer das Normalmaximum noch fuer die Apron.
  const geliehen = kader.filter((eintrag) => eintrag.leihe).map((eintrag) => eintrag.playerId);
  const jung = kader
    .filter((eintrag) => !eintrag.leihe)
    .map((eintrag) => ({ id: eintrag.playerId, mw: findeSpieler(gameState.players, eintrag.playerId)?.marketValue ?? 0, alter: alterVonSpieler(gameState, eintrag.playerId) }))
    .filter((z) => istEntwicklungsAlter(z.alter))
    .sort((a, b) => a.mw - b.mw || (a.id < b.id ? -1 : 1));
  const eigene = kader.length - geliehen.length;
  const ueberzaehlig = Math.max(0, eigene - normalMax);
  const belegt = plaetze > 0 ? jung.slice(0, Math.min(Math.max(0, plaetze - geliehen.length), ueberzaehlig)) : [];
  return {
    normalMax,
    plaetze,
    groesse: kader.length,
    belegtIds: [...geliehen, ...belegt.map((z) => z.id)],
    geliehenIds: geliehen,
    frei: plaetze > 0 ? Math.max(0, normalMax + plaetze - geliehen.length - Math.max(eigene, normalMax)) : 0,
    ueberMax: Math.max(0, ueberzaehlig - belegt.length),
    jungeIds: jung.map((z) => z.id),
  };
}

/**
 * Darf das Team einen weiteren Spieler nehmen, obwohl es schon `normalMax` hat? Ja, wenn die Regel gilt, ein Entwicklungsplatz frei ist und
 * der Spieler bis 23 ist (und der Kader insgesamt junge Spieler genug hat, um die Plaetze ueber dem Normalmaximum zu tragen).
 */
export function darfAufEntwicklungsplatz(gameState: Quelle, teamId: string, playerId: string): boolean {
  const k = entwicklungsKaderVon(gameState, teamId);
  if (k.plaetze <= 0 || k.groesse >= k.normalMax + k.plaetze) return false;
  const eigene = k.groesse - k.geliehenIds.length;
  if (!istEntwicklungsAlter(alterVonSpieler(gameState, playerId))) return false;
  const jungDanach = k.jungeIds.filter((id) => id !== playerId).length + 1;
  const ueberDanach = eigene + 1 - k.normalMax;
  return ueberDanach <= Math.min(jungDanach, k.plaetze - k.geliehenIds.length);
}

/** Sperrt `kaderSizeBefore >= normalMax` den Kauf? Mit Entwicklungsplatz-Ausnahme: false, wenn der Spieler auf einen freien Entwicklungsplatz darf. */
export function kaderVollFuerKauf(gameState: Quelle, teamId: string, playerId: string, kaderSizeBefore: number, normalMax: number): boolean {
  // LEIHE: Geliehene zaehlen nicht fuer das Normalmaximum.
  const geliehen = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId && eintrag.leihe).length;
  if (kaderSizeBefore - geliehen < normalMax) return false;
  // FENSTER_UEBERHANG: im offenen Fenster bis zwei ueber den Hoechstkader; bis Fensterschluss muss er wieder runter.
  if (ueberhangFensterOffen(gameState)) return kaderSizeBefore - geliehen >= normalMax + entwicklungsplaetzeAnzahl(gameState) + FENSTER_UEBERHANG_PLAETZE;
  // `kaderSizeBefore` zaehlt zugesagte Zugaenge mit, `darfAufEntwicklungsplatz` nur den Kader: ohne diese Zeile wurde daraus Platz 19.
  if (kaderSizeBefore >= normalMax + entwicklungsplaetzeAnzahl(gameState)) return true;
  return !darfAufEntwicklungsplatz(gameState, teamId, playerId);
}

function negotiatedJahr(eintrag: RosterEntry): number {
  return (resolveNegotiatedAnnualSalary(eintrag).value ?? 0) + handgeldProJahrAusEintrag(eintrag);
}

/** Verhandelte Gehaelter (wie Apron-Basis) der Entwicklungsspieler eines Teams: werden aus der Apron-Summe genommen. 0 ohne Regel. */
export function entwicklungsGehaltFuerApron(gameState: Quelle, teamId: string): number {
  const k = entwicklungsKaderVon(gameState, teamId);
  if (k.belegtIds.length === 0) return 0;
  const ids = new Set(k.belegtIds);
  return gameState.rosters.filter((eintrag) => eintrag.teamId === teamId && ids.has(eintrag.playerId)).reduce((summe, eintrag) => summe + gehaltsFaktor(eintrag, teamId) * negotiatedJahr(eintrag), 0);
}
