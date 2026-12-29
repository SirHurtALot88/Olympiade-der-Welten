/**
 * TEIL-SPEICHERN (24.12., Tempo Runde 3): kleine Klicks schicken nur ihre Änderung statt des ganzen Spielstands (rund 15 MB).
 *
 * Betroffen sind die vier Listen, die ein Merken, Entfernen, Umsortieren oder Verkauf-Vormerken anfasst: `merkliste`,
 * `seasonState.transferWishlist`, `seasonState.scoutingWatchlist` und `seasonState.transferSellMarkers`. Geschickt werden je Schlüssel
 * die Zeilen, wie der Browser sie hat (leer = entfernt). Was daraus folgt (Spiegel in die Beobachtungsliste, Scouting-Wissen), rechnet
 * der Server selbst aus SEINEM Stand (`wendeTeilAenderungAn`).
 *
 * SICHERHEITSREGEL: Der Teilweg gilt nur, wenn „Server-bekannter Stand + Änderung“ dasselbe ergibt wie das, was der Browser zeigt
 * (`ermittleTeilAenderung`). Ändert sich irgendetwas anderes mit, gilt „ganz“ = der alte Weg über den ganzen Spielstand.
 *
 * Reine Funktionen für Browser und Server.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { normalisiereMerklistenBesitzer } from "@/lib/merkliste/merkliste-service";
import { syncWishlistToScoutingWatchlist } from "@/lib/scouting/scouting-watchlist-service";

export type TeilListe = "merkliste" | "transferWishlist" | "scoutingWatchlist" | "transferSellMarkers";

type Zeile = Record<string, unknown>;

/** `schluessel` ist JSON aus `[besitzerOderTeam, …]`; `zeilen` sind alle Zeilen dieses Schlüssels (leer = entfernt). */
export type TeilOp = { liste: TeilListe; schluessel: string; zeilen: Zeile[] };

export type TeilAenderung = { saisonId: string; ops: TeilOp[] };

export type TeilErgebnis = { art: "nichts" } | { art: "teil"; teil: TeilAenderung } | { art: "ganz" };

export const TEIL_LISTEN: readonly TeilListe[] = ["merkliste", "transferWishlist", "scoutingWatchlist", "transferSellMarkers"];

/** Server-Schalter `OLY_TEIL_SPEICHERN=aus`: die Route antwortet mit diesem Code, der Browser nimmt dann den alten Weg. */
export const TEIL_SPEICHERN_AUS_CODE = "teil_speichern_aus";

const text = (wert: unknown) => (typeof wert === "string" ? wert : "");

/** Schlüssel einer Zeile. Das erste Element ist immer der Besitzer (Merkliste) bzw. das Team (übrige Listen). */
export function schluesselVon(liste: TeilListe, zeile: Zeile): string {
  if (liste === "merkliste") {
    return JSON.stringify([normalisiereMerklistenBesitzer(zeile.ownerId as string | null | undefined), text(zeile.art), text(zeile.id)]);
  }
  if (liste === "transferWishlist") {
    return JSON.stringify([text(zeile.teamId), text(zeile.seasonId), text(zeile.playerId), zeile.ki ? "ki" : ""]);
  }
  return JSON.stringify([text(zeile.teamId), text(zeile.seasonId), text(zeile.playerId)]);
}

function leseListe(stand: GameState, liste: TeilListe): Zeile[] {
  const roh = liste === "merkliste" ? stand.merkliste : stand.seasonState[liste];
  return (roh ?? []) as unknown as Zeile[];
}

function schreibeListe(stand: GameState, liste: TeilListe, zeilen: Zeile[]): GameState {
  if (liste === "merkliste") return { ...stand, merkliste: zeilen as unknown as GameState["merkliste"] };
  return { ...stand, seasonState: { ...stand.seasonState, [liste]: zeilen } };
}

function gruppiere(liste: TeilListe, zeilen: Zeile[]): Map<string, Zeile[]> {
  const gruppen = new Map<string, Zeile[]>();
  for (const zeile of zeilen) {
    const schluessel = schluesselVon(liste, zeile);
    const gruppe = gruppen.get(schluessel);
    if (gruppe) gruppe.push(zeile);
    else gruppen.set(schluessel, [zeile]);
  }
  return gruppen;
}

/** Welche Schlüssel haben sich zwischen den beiden Ständen geändert? Ohne Prüfung, ob sonst noch etwas anders ist. */
export function ermittleListenOps(basis: GameState, aktuell: GameState): TeilOp[] {
  const ops: TeilOp[] = [];
  for (const liste of TEIL_LISTEN) {
    const vorher = leseListe(basis, liste);
    const nachher = leseListe(aktuell, liste);
    if (vorher === nachher) continue;
    const alt = gruppiere(liste, vorher);
    const neu = gruppiere(liste, nachher);
    for (const [schluessel, zeilen] of neu) {
      const bisher = alt.get(schluessel);
      if (!bisher || JSON.stringify(bisher) !== JSON.stringify(zeilen)) ops.push({ liste, schluessel, zeilen });
    }
    for (const schluessel of alt.keys()) {
      if (!neu.has(schluessel)) ops.push({ liste, schluessel, zeilen: [] });
    }
  }
  return ops;
}

export function teilDerOp(op: Pick<TeilOp, "schluessel">): string {
  // `schluessel` kommt bei einem Teil-Speichern-Aufruf unmittelbar aus dem Request-Body (route.ts, istTeilAenderung()
  // prueft nur `typeof === "string"`, nicht ob es gueltiges JSON ist). Ein kaputter Schluessel darf hier nicht als
  // unbehandelte SyntaxError bis zum generischen 500-Fang durchschlagen (bug-2026-12-27T13-40-53-347Z-qk8q0x):
  // "" lässt die aufrufenden Pruefungen (team_not_found, merkliste_fremder_besitzer) sauber greifen statt abzustuerzen.
  let teile: unknown;
  try {
    teile = JSON.parse(op.schluessel);
  } catch {
    return "";
  }
  return Array.isArray(teile) ? text(teile[0]) : "";
}

/**
 * Wendet die Änderung auf einen Stand an (Server: seinen eigenen; Browser: zur Gegenprobe). Zweimal anwenden ist einmal anwenden.
 * Hat sich an Wunsch- oder Beobachtungsliste eines Teams etwas geändert, folgen Spiegel und Scouting-Wissen wie beim Klick selbst
 * (`syncWishlistToScoutingWatchlist`).
 */
export function wendeTeilAenderungAn(stand: GameState, teil: TeilAenderung): GameState {
  let next = stand;
  const teams = new Set<string>();
  for (const liste of TEIL_LISTEN) {
    const ops = teil.ops.filter((op) => op.liste === liste);
    if (ops.length === 0) continue;
    const jeSchluessel = new Map(ops.map((op) => [op.schluessel, op.zeilen] as const));
    const eingesetzt = new Set<string>();
    const behalten: Zeile[] = [];
    let geaendert = false;
    for (const zeile of leseListe(next, liste)) {
      const schluessel = schluesselVon(liste, zeile);
      const ersatz = jeSchluessel.get(schluessel);
      if (!ersatz) {
        behalten.push(zeile);
        continue;
      }
      if (!eingesetzt.has(schluessel)) {
        eingesetzt.add(schluessel);
        behalten.push(...ersatz);
      }
    }
    const neue = ops.filter((op) => !eingesetzt.has(op.schluessel)).flatMap((op) => op.zeilen);
    const ergebnis = [...neue, ...behalten];
    geaendert = JSON.stringify(ergebnis) !== JSON.stringify(leseListe(next, liste));
    if (!geaendert) continue;
    next = schreibeListe(next, liste, ergebnis);
    if (liste === "transferWishlist" || liste === "scoutingWatchlist") {
      for (const op of ops) teams.add(teilDerOp(op));
    }
  }
  for (const teamId of teams) {
    if (teamId) next = syncWishlistToScoutingWatchlist(next, teamId);
  }
  return next;
}

/** Reihenfolge dieser Listen trägt keine Bedeutung (sortiert wird nach `priorityRank` bzw. Zeitstempel). */
const alsMenge = (wert: unknown) => ((wert ?? []) as unknown[]).map((zeile) => JSON.stringify(zeile)).sort().join("\n");

/** Scouting-Wissen ohne `startedAt`: neu angelegte Einträge stempelt jede Seite mit ihrer eigenen Uhr. */
function wissenAlsText(wert: unknown): string {
  const jeTeam = (wert ?? {}) as Record<string, Zeile[] | undefined>;
  return Object.keys(jeTeam)
    .sort()
    .map((teamId) => {
      const eintraege = (jeTeam[teamId] ?? []).map((eintrag) => JSON.stringify({ ...eintrag, startedAt: undefined })).sort();
      return eintraege.length ? `${teamId}:${eintraege.join(",")}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

/** Felder, die der Browser nie selbst schreibt (wie `buildAutoPersistContentSignature`). */
const NIE_VOM_BROWSER = new Set(["saveVersion", "persistedSeasonDerivations", "seasonSnapshots"]);

function gleich(schluessel: string, a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if ((TEIL_LISTEN as readonly string[]).includes(schluessel)) return alsMenge(a) === alsMenge(b);
  if (schluessel === "scoutIntelByTeamId") return wissenAlsText(a) === wissenAlsText(b);
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Inhaltsgleich aus Sicht des Speicherns. Unveränderte Objekte (gleiche Referenz) kosten nichts. */
export function standInhaltGleich(a: GameState, b: GameState): boolean {
  const obenA = a as unknown as Zeile;
  const obenB = b as unknown as Zeile;
  for (const schluessel of new Set([...Object.keys(obenA), ...Object.keys(obenB)])) {
    if (NIE_VOM_BROWSER.has(schluessel)) continue;
    if (schluessel === "seasonState") {
      const saisonA = (obenA.seasonState ?? {}) as Zeile;
      const saisonB = (obenB.seasonState ?? {}) as Zeile;
      if (saisonA === saisonB) continue;
      for (const feld of new Set([...Object.keys(saisonA), ...Object.keys(saisonB)])) {
        if (!NIE_VOM_BROWSER.has(feld) && !gleich(feld, saisonA[feld], saisonB[feld])) return false;
      }
      continue;
    }
    if (!gleich(schluessel, obenA[schluessel], obenB[schluessel])) return false;
  }
  return true;
}

export function ermittleTeilAenderung(basis: GameState, aktuell: GameState): TeilErgebnis {
  if (basis === aktuell) return { art: "nichts" };
  if (basis.season.id !== aktuell.season.id) return { art: "ganz" };
  const teil: TeilAenderung = { saisonId: basis.season.id, ops: ermittleListenOps(basis, aktuell) };
  if (!standInhaltGleich(wendeTeilAenderungAn(basis, teil), aktuell)) return { art: "ganz" };
  return teil.ops.length === 0 ? { art: "nichts" } : { art: "teil", teil };
}

/** `stand`, aber die vier Listen und das daraus folgende Scouting-Wissen wie in `basis`: offene Klicks gelten nicht als gespeichert. */
export function mitAltenListen(stand: GameState, basis: GameState): GameState {
  let next = stand;
  for (const liste of TEIL_LISTEN) {
    if (leseListe(stand, liste) !== leseListe(basis, liste)) next = schreibeListe(next, liste, leseListe(basis, liste));
  }
  const wissen = basis.seasonState.scoutIntelByTeamId;
  if (stand.seasonState.scoutIntelByTeamId !== wissen) next = { ...next, seasonState: { ...next.seasonState, scoutIntelByTeamId: wissen } };
  return next;
}
