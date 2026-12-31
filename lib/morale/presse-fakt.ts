/**
 * PRESSE, DER KERN DES VORWURFS (28.12., Chris: „was packt sie aus???“). Ohne belegten Kern keine Geschichte. Die Fakten werden
 * am Spieltag des Berichts aus dem Spielstand gelesen und am Blatt gespeichert; die Sätze (`lib/zeitung/presse-saetze.ts`)
 * nennen sie „nach Spieltag N“ bzw. mit dem Fenster der Zusage und bleiben damit auch später wahr.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { getCachedPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import { rollenInfo } from "@/lib/market/kaderrolle";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import type { PresseFakt } from "@/lib/morale/presse-kern";
import { AUFSTAND_NR } from "@/lib/morale/liste-aufstand";
import { teamListenStand } from "@/lib/morale/listen-stimmung";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";

/** Der Kern hinter einem geplatzten Gespräch (`eintragId`) oder einem gehaltenen Wort; `null` = nichts Belegbares zu drucken. */
export function presseFakt(gameState: GameState, eintragId: string, gewertet: number): PresseFakt | null {
  const eintrag = ereignisEintraege(gameState).find((e) => e.id === eintragId);
  if (!eintrag) return null;
  const fakt = eintrag.katalogNr === AUFSTAND_NR ? ausAufstand(gameState, eintrag, gewertet) : eintrag.zusage ? ausZusage(gameState, eintrag) : ausGespraech(gameState, eintrag, gewertet);
  return fakt && { ...fakt, ...lageVon(gameState, eintrag, gewertet) };
}

/** Was der Schlusssatz nennen darf: offener Wechselwunsch, letztes Vertragsjahr, nahe Winterpause. */
function lageVon(gameState: GameState, eintrag: EreignisEintrag, gewertet: number) {
  const playerId = eintrag.zusage?.spielerId ?? eintrag.spielerId;
  const zeile = gameState.rosters.find((r) => r.teamId === eintrag.teamId && r.playerId === playerId);
  const wunsch = (gameState.seasonState.wechselWuensche ?? []).some((x) => x.teamId === eintrag.teamId && x.playerId === playerId && x.seit != null);
  const mitte = mittelSpieltagNummer(gameState);
  return {
    ...(wunsch ? { wunsch: true as const } : {}),
    ...(zeile && (zeile.contractLength ?? 0) <= 1 ? { vertragEnde: true as const } : {}),
    ...(mitte != null && gewertet < mitte && mitte - gewertet <= 3 ? { winter: true as const } : {}),
  };
}

/** Ausgesessener Aufstand: gedruckt wird nur, solange er wirklich noch auf der Liste steht. */
function ausAufstand(gameState: GameState, eintrag: EreignisEintrag, gewertet: number): PresseFakt | null {
  return eintrag.spielerId && teamListenStand(gameState, eintrag.teamId).gelistet.has(eintrag.spielerId) ? { k: "liste", nach: gewertet } : null;
}

function ausZusage(gameState: GameState, eintrag: EreignisEintrag): PresseFakt | null {
  const z = eintrag.zusage!;
  if (z.bedingung || z.kabine || (z.status !== "gebrochen" && z.status !== "gehalten")) return null;
  const basis = { seit: z.abSpieltag, bis: z.bisSpieltag, ...(z.status === "gehalten" ? { gehalten: true as const } : {}) };
  if (z.art === "vertrag") return z.status === "gebrochen" && z.gespraech ? null : { k: "wort-vertrag", ...basis };
  if (z.art === "gebaeude") {
    const stufe = gameState.seasonState.teamFacilities?.[eintrag.teamId]?.facilities?.training_center?.level ?? 0;
    if (!z.gebaeude || (z.status === "gebrochen" && stufe >= z.gebaeude.zielStufe)) return null;
    return { k: "wort-bau", ...basis, stufe: z.gebaeude.zielStufe };
  }
  if (z.einsaetze < 1 || (z.status === "gebrochen" && z.stand >= z.einsaetze)) return null;
  return { k: "wort-einsaetze", ...basis, soll: z.einsaetze, ist: z.stand, ...(z.art === "rolle" && z.rolle ? { rolle: z.rolle } : {}) };
}

/** Ein Nein: der Vergleich vom Brief, mit den Zahlen von heute. Stimmt der Vorwurf nicht mehr, gibt es nichts zu berichten. */
function ausGespraech(gameState: GameState, eintrag: EreignisEintrag, gewertet: number): PresseFakt | null {
  const b = eintrag.beschwerde;
  const spielerId = eintrag.spielerId;
  if (!b || !spielerId) return null;
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  const kader = gameState.rosters
    .flatMap((r) => {
      const player = r.teamId === eintrag.teamId && !r.leihe ? spieler.get(r.playerId) : undefined;
      return player ? [{ r, id: player.id, staerke: getPlayerRosterStrength(player, r) }] : [];
    })
    .sort((a, c) => c.staerke - a.staerke || a.id.localeCompare(c.id));
  const ich = kader.findIndex((k) => k.id === spielerId);
  const er = kader.findIndex((k) => k.id === b.vergleichId);
  if (ich < 0 || er < 0) return null;
  const leistung = getCachedPlayerSeasonPerformanceMap(gameState);
  const rang = ich + 1;
  if (b.grund === "einsaetze") {
    const e = leistung.get(spielerId)?.appearances ?? 0;
    const ve = leistung.get(b.vergleichId)?.appearances ?? 0;
    if (ve <= e) return null;
    const zusage = kader[ich]!.r.rollenVersprechen;
    // Die Vertragsrolle wird nur genannt, wenn die Einsätze wirklich darunter liegen.
    const rolle = zusage?.seasonId === gameState.season.id && e < (zusage.quote ?? rollenInfo(zusage.rolle).quote) * gewertet ? zusage.rolle : undefined;
    return { k: "einsaetze", nach: gewertet, e, v: b.vergleichId, ve, rang, ...(rolle ? { rolle } : {}) };
  }
  const gehalt = kader[ich]!.r.salary;
  if (!(kader[er]!.r.salary > gehalt)) return null;
  const mehr = kader.filter((k) => k.r.salary > gehalt).length;
  const punkte = (id: string) => leistung.get(id)?.totalPoints ?? 0;
  const meine = punkte(spielerId);
  const platz = meine > 0 ? 1 + kader.filter((k) => punkte(k.id) > meine).length : 0;
  const punkteRang = platz >= 1 && platz <= 3 ? platz : undefined;
  // Woran er sich misst: Punkte im Team oder die Stärke. Ohne eines von beiden gibt es keinen Vorwurf zu drucken.
  if (!punkteRang && er <= ich) return null;
  return { k: "gehalt", nach: gewertet, v: b.vergleichId, mehr, rang, vergleichRang: er + 1, ...(punkteRang ? { punkteRang } : {}) };
}
