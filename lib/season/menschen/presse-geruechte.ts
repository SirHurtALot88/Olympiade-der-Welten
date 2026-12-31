/**
 * SPUR MENSCHEN, Schritt „presse-geruechte“ nach dem Spieltag (Presse P2): höchstens ein Gerücht je Spieltag aus einem echten
 * Angebot oder Interesse, jedes dritte eine Ente mit späterer Richtigstellung. Regeln: `lib/morale/presse-geruechte.ts`.
 * Privat bleibt privat: von Menschen zählt NUR ein abgegebenes Angebot, nie Merkliste, Scouting oder Plan.
 */
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { saat } from "@/lib/ereignisse/helfer";
import { getCachedPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import { getLeagueOf } from "@/lib/season/league-split";
import { angebotLebt, angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { GERUECHTE, PRESSE_GERUECHTE_TEIL, presseGeruechte, type GeruechtArt, type GeruechtKern, type PresseGeruecht } from "@/lib/morale/presse-geruechte";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { zeitungsLigen } from "@/lib/zeitung/lage";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

type Quelle = { playerId: string; zielTeamId: string; art: GeruechtArt };

/** Die belegte Tatsache zum Spieler: Punkte vorne, sonst auslaufender Vertrag, sonst selten im Einsatz. */
export function geruechtKern(gameState: GameState, playerId: string, gewertet: number): GeruechtKern | null {
  const zeile = gameState.rosters.find((r) => r.playerId === playerId);
  if (!zeile) return null;
  const leistung = getCachedPlayerSeasonPerformanceMap(gameState);
  const punkte = (id: string) => leistung.get(id)?.totalPoints ?? 0;
  const meine = punkte(playerId);
  if (meine > 0 && gameState.rosters.filter((r) => r.teamId === zeile.teamId && punkte(r.playerId) > meine).length < 3) return { k: "punkte" };
  if ((zeile.contractLength ?? 0) <= 1) return { k: "vertrag" };
  const e = leistung.get(playerId)?.appearances ?? 0;
  if (gewertet >= 5 && e * 4 <= gewertet) return { k: "bank", e, nach: gewertet };
  return null;
}

/** Echte Angebote und echtes Interesse, das Wahrste zuerst. */
function echteQuellen(gameState: GameState): Quelle[] {
  const aus: Quelle[] = angeboteDerSaison(gameState)
    .filter(angebotLebt)
    .map((a) => ({ playerId: a.playerId, zielTeamId: a.kaeuferTeamId, art: "angebot" as const }));
  const gebote = gameState.seasonState.kiGebote;
  if (gebote?.seasonId === gameState.season.id) {
    for (const g of gebote.gebote) if (istKiTeam(gameState, g.teamId)) aus.push({ playerId: g.playerId, zielTeamId: g.teamId, art: "wunsch" });
  }
  for (const team of gameState.teams) {
    if (!istKiTeam(gameState, team.teamId)) continue;
    for (const w of klubPlanVon(gameState, team.teamId)?.wuensche ?? []) {
      const geld = w.weg === "kasse" || w.weg === "raten" || w.weg === "erst_verkaufen";
      aus.push({ playerId: w.playerId, zielTeamId: team.teamId, art: geld ? "wunsch" : "lose" });
    }
  }
  // Die Merkzettel der KI-Klubs: ein Blick ohne Angebot. Die von Menschen werden nie gelesen.
  for (const w of gameState.seasonState.transferWishlist ?? []) {
    if (w.seasonId === gameState.season.id && w.teamId && istKiTeam(gameState, w.teamId)) aus.push({ playerId: w.playerId, zielTeamId: w.teamId, art: "lose" });
  }
  return aus;
}

/** Erfunden wird nur das Interesse: ein KI-Klub und ein Spieler, zu dem es etwas Wahres zu sagen gibt. */
function enten(gameState: GameState): Quelle[] {
  const ki = gameState.teams.filter((t) => istKiTeam(gameState, t.teamId)).map((t) => t.teamId);
  if (!ki.length) return [];
  return gameState.rosters.map((r) => ({ playerId: r.playerId, zielTeamId: ki[saat(`ente|${gameState.season.id}|${r.playerId}`) % ki.length]!, art: "ente" as const }));
}

function waehle(gameState: GameState, alle: readonly PresseGeruecht[], gewertet: number): PresseGeruecht | null {
  const ente = alle.length % GERUECHTE.entenAnteil === GERUECHTE.entenAnteil - 1;
  // Damit „gemunkelt“ nicht immer falsch ist: das zweite von drei ist echtes Interesse im selben Ton.
  const munkeln = alle.length % GERUECHTE.entenAnteil === 1;
  const spielerDran = new Set(alle.map((g) => g.playerId));
  const klubPause = new Set(alle.filter((g) => gewertet - g.spieltag < GERUECHTE.klubPause).map((g) => g.zielTeamId));
  const zeilen = new Map(gameState.rosters.map((r) => [r.playerId, r]));
  // Nur, was die Zeitung auch druckt: ein Klub aus einer gespielten Liga ist dabei.
  const { haupt, beide } = zeitungsLigen(gameState);
  const imBlatt = (teamId: string) => haupt == null || beide || getLeagueOf(gameState, teamId) === (haupt === 1 ? "liga1" : "liga2");
  const rang: Record<GeruechtArt, number> = munkeln ? { lose: 0, angebot: 1, wunsch: 2, ente: 3 } : { angebot: 0, wunsch: 1, lose: 2, ente: 3 };
  const wurf = (q: Quelle) => saat(`geruecht|${gameState.season.id}|${gewertet}|${q.zielTeamId}|${q.playerId}`);
  const quellen = ente ? enten(gameState) : echteQuellen(gameState);
  // Ein Angebot bleibt „sagt“; fehlt ein loser Blick, wird ein Wunsch leiser erzählt.
  const vorrat = (munkeln ? quellen.map((q) => (q.art === "wunsch" ? { ...q, art: "lose" as const } : q)) : quellen)
    .filter((q) => {
      const zeile = zeilen.get(q.playerId);
      return zeile != null && !zeile.leihe && zeile.teamId !== q.zielTeamId && (imBlatt(zeile.teamId) || imBlatt(q.zielTeamId)) && !spielerDran.has(q.playerId) && !klubPause.has(q.zielTeamId);
    })
    .sort((a, b) => rang[a.art] - rang[b.art] || wurf(a) - wurf(b));
  for (const q of vorrat) {
    const kern = geruechtKern(gameState, q.playerId, gewertet);
    // Ohne wahren Kern keine Geschichte: beim Angebot und beim festen Wunsch ist das Interesse selbst der Kern.
    if (!kern && (q.art === "lose" || q.art === "ente")) continue;
    return {
      id: `${gameState.season.id}:${gewertet}:${q.zielTeamId}:${q.playerId}`,
      seasonId: gameState.season.id,
      spieltag: gewertet,
      playerId: q.playerId,
      besitzerTeamId: zeilen.get(q.playerId)!.teamId,
      zielTeamId: q.zielTeamId,
      art: q.art,
      ...(kern ? { kern } : {}),
    };
  }
  return null;
}

/** Enten stellt der Bote später richtig, außer der Klub ist inzwischen wirklich an ihm dran. */
function korrigiere(gameState: GameState, alle: PresseGeruecht[], gewertet: number): PresseGeruecht[] {
  const echt = echteQuellen(gameState);
  return alle.map((g) => {
    if (g.art !== "ente" || g.korrigiert != null || gewertet - g.spieltag < GERUECHTE.korrekturNach) return g;
    const gewechselt = gameState.rosters.some((r) => r.playerId === g.playerId && r.teamId === g.zielTeamId);
    if (gewechselt || echt.some((q) => q.playerId === g.playerId && q.zielTeamId === g.zielTeamId)) return g;
    return { ...g, korrigiert: gewertet };
  });
}

export const menschenPresseGeruechte: MenschenSchritt = (gameState, kontext) => {
  if (!menschenTeilAktiv(gameState, PRESSE_GERUECHTE_TEIL, kontext.matchdayId)) return gameState;
  const vorher = presseGeruechte(gameState);
  const liste = korrigiere(gameState, vorher, kontext.gewertet);
  const neu = vorher.some((g) => g.spieltag === kontext.gewertet) ? null : waehle(gameState, liste, kontext.gewertet);
  if (!neu && liste.every((g, i) => g === vorher[i])) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, presseGeruechte: neu ? [...liste, neu] : liste } };
};
