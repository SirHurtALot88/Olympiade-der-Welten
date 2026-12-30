/**
 * AUSWÄRTSREISEN, Buchung (28.12.). Zwei Bewegungen, beide in `seasonState.reisen` festgehalten:
 *   1. je Auswärtsspiel: Kasse minus Reisekosten, Müdigkeit für die Eingesetzten;
 *   2. am Ende jedes Vier-Spieltage-Blocks: der Reisetopf je Liga fließt ganz zurück (3/4 nach Weg, 1/4 gleich).
 * Je Liga ist die Summe aus beidem auf den Cent null: es verschwindet und entsteht kein Geld.
 */
import type { GameState, ReisenStand } from "@/lib/data/olyDataTypes";
import { getLeagueOf } from "@/lib/season/league-split";
import {
  auswaertsfahrt, automatischeReiseStufe, eigeneReiseWahl, reisekostenCent, reisenAktiv, reisenAutomatisch,
  REISE, REISE_STUFEN, wahlSchluessel, type ReiseStufe,
} from "@/lib/reisen/reisen-kern";

const r2 = (v: number) => Math.round(v * 100) / 100;

function mitKasse(gameState: GameState, centJeKlub: ReadonlyMap<string, number>): GameState {
  if (!centJeKlub.size) return gameState;
  return {
    ...gameState,
    teams: gameState.teams.map((t) => (centJeKlub.has(t.teamId) ? { ...t, cash: r2((t.cash ?? 0) + centJeKlub.get(t.teamId)! / 100) } : t)),
  };
}

/** Müdigkeit auf Konto und Spieler (beide, damit der Trainingsanteil dazwischen gleich bleibt). */
function mitMuedigkeit(gameState: GameState, punkteJeSpieler: ReadonlyMap<string, number>): GameState {
  if (!punkteJeSpieler.size) return gameState;
  const dazu = (wert: number, punkte: number) => r2(Math.min(100, wert + punkte));
  return {
    ...gameState,
    players: gameState.players.map((p) => (punkteJeSpieler.has(p.id) ? { ...p, fatigue: dazu(p.fatigue ?? 0, punkteJeSpieler.get(p.id)!) } : p)),
    seasonState: {
      ...gameState.seasonState,
      playerAvailabilityState: gameState.seasonState.playerAvailabilityState?.map((v) =>
        punkteJeSpieler.has(v.playerId) ? { ...v, fatigue: dazu(v.fatigue ?? 0, punkteJeSpieler.get(v.playerId)!) } : v,
      ),
    },
  };
}

/** Nur die laufende und die vorige Saison behalten, damit der Spielstand nicht mit den Jahren wächst. */
function gekuerzt(stand: ReisenStand, seasonId: string): ReisenStand {
  const saisons = [...new Set([...(stand.fahrten ?? []).map((f) => f.s), seasonId])];
  const behalten = new Set(saisons.slice(-2));
  return { ...stand, fahrten: (stand.fahrten ?? []).filter((f) => behalten.has(f.s)), topf: (stand.topf ?? []).filter((t) => behalten.has(t.s)) };
}

/** Bucht alle Auswärtsfahrten eines gewerteten Spieltags (idempotent je Klub und Spieltag). */
export function bucheReisen(gameState: GameState, matchdayId: string): GameState {
  if (!reisenAktiv(gameState, matchdayId)) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  const stand = gameState.seasonState.reisen ?? {};
  const gebucht = new Set((stand.fahrten ?? []).filter((f) => f.s === seasonId && f.m === matchdayId).map((f) => f.t));
  const eingesetzt = new Map<string, string[]>();
  const ergebnisse = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.matchdayId === matchdayId).map((r) => r.id));
  for (const zeile of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisse.has(zeile.matchdayResultId)) continue;
    const liste = eingesetzt.get(zeile.teamId) ?? [];
    if (!liste.includes(zeile.playerId)) liste.push(zeile.playerId);
    eingesetzt.set(zeile.teamId, liste);
  }
  const erschoepfung = new Map((gameState.seasonState.playerAvailabilityState ?? []).map((v) => [v.playerId, v.fatigue ?? 0]));

  const fahrten: NonNullable<ReisenStand["fahrten"]> = [];
  const kasse = new Map<string, number>();
  const muede = new Map<string, number>();
  for (const team of gameState.teams) {
    if (gebucht.has(team.teamId)) continue;
    const fahrt = auswaertsfahrt(gameState, team.teamId, matchdayId);
    if (!fahrt) continue;
    const spieler = eingesetzt.get(team.teamId) ?? [];
    let stufe: ReiseStufe = "normal";
    if (fahrt.weit) {
      stufe =
        eigeneReiseWahl(gameState, team.teamId, matchdayId) ??
        (reisenAutomatisch(gameState, team.teamId) ? automatischeReiseStufe(team.cash ?? 0, spieler.map((id) => erschoepfung.get(id) ?? 0)) : "normal");
    }
    const cent = reisekostenCent(fahrt.entfernung, fahrt.liga === "liga1", stufe);
    fahrten.push({ s: seasonId, m: matchdayId, t: team.teamId, g: fahrt.gegnerId, km: fahrt.entfernung, c: cent, st: stufe, l: fahrt.liga });
    kasse.set(team.teamId, -cent);
    const punkte = REISE_STUFEN[stufe].erschoepfung;
    if (punkte) for (const id of spieler) muede.set(id, punkte);
  }
  if (!fahrten.length) return gameState;

  // Die Einzelwahl ist mit der Buchung verbraucht, „immer so“ bleibt.
  const schluessel = wahlSchluessel(seasonId, matchdayId);
  const wahl = stand.wahl
    ? Object.fromEntries(Object.entries(stand.wahl).map(([teamId, w]) => {
        if (!w.spieltag?.[schluessel]) return [teamId, w];
        const rest = { ...w.spieltag };
        delete rest[schluessel];
        return [teamId, { ...w, spieltag: rest }];
      }))
    : undefined;
  const neu = gekuerzt({ ...stand, ...(wahl ? { wahl } : {}), fahrten: [...(stand.fahrten ?? []), ...fahrten] }, seasonId);
  const mit = mitMuedigkeit(mitKasse(gameState, kasse), muede);
  return { ...mit, seasonState: { ...mit.seasonState, reisen: neu } };
}

/** Verteilt `gesamt` Cent nach Gewichten, auf den Cent genau (größter Rest zuerst). */
export function verteileCent(gesamt: number, gewichte: readonly number[]): number[] {
  const summe = gewichte.reduce((s, g) => s + g, 0);
  if (!summe) return gewichte.map(() => 0);
  const roh = gewichte.map((g) => (gesamt * g) / summe);
  const cent = roh.map(Math.floor);
  const offen = gesamt - cent.reduce((s, c) => s + c, 0);
  const reihenfolge = roh.map((r, i) => [r - cent[i]!, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0; i < offen; i += 1) cent[reihenfolge[i]![1]]! += 1;
  return cent;
}

/** Was jeder Klub einer Liga aus den gesammelten Fahrten zurückbekommt (Cent). Die Summe ist genau das Eingezahlte. */
export function reisetopfAnteile(teamIds: readonly string[], fahrten: ReadonlyArray<{ t: string; km: number; c: number }>): Map<string, number> {
  const ids = [...teamIds].sort();
  const gesamt = fahrten.reduce((s, f) => s + f.c, 0);
  const weg = ids.map((id) => fahrten.filter((f) => f.t === id).reduce((s, f) => s + f.km, 0));
  const nachWeg = Math.round(gesamt * REISE.anteilNachWeg);
  const a = weg.some((w) => w > 0) ? verteileCent(nachWeg, weg) : ids.map(() => 0);
  const b = verteileCent(gesamt - a.reduce((s, c) => s + c, 0), ids.map(() => 1));
  return new Map(ids.map((id, i) => [id, a[i]! + b[i]!]));
}

/**
 * Zahlt den Reisetopf aus, wenn der Block zu Ende ist (oder die Regel inzwischen aus ist: Bezahltes wird immer zurückgegeben).
 * Idempotent: ausgezahlte Fahrten sind über Saison und Block markiert.
 */
export function zahleReisetopfAus(gameState: GameState, input: { matchdayId: string; gewertet: number; letzter: boolean }): GameState {
  const stand = gameState.seasonState.reisen;
  const seasonId = gameState.seasonState.seasonId;
  const faellig = input.letzter || input.gewertet % REISE.block === 0 || !reisenAktiv(gameState, input.matchdayId);
  if (!stand?.fahrten?.length || !faellig) return gameState;
  const ausgezahlt = new Set((stand.topf ?? []).filter((t) => t.s === seasonId).flatMap((t) => t.spieltage));
  const offen = stand.fahrten.filter((f) => f.s === seasonId && !ausgezahlt.has(f.m));
  if (!offen.length) return gameState;
  const spieltage = [...new Set(offen.map((f) => f.m))];
  const ligen = new Map<string, string[]>();
  for (const t of gameState.teams) {
    const liga = getLeagueOf(gameState, t.teamId) ?? "liga";
    ligen.set(liga, [...(ligen.get(liga) ?? []), t.teamId]);
  }
  const kasse = new Map<string, number>();
  const topf: NonNullable<ReisenStand["topf"]> = [];
  for (const [liga, teamIds] of ligen) {
    for (const [teamId, cent] of reisetopfAnteile(teamIds, offen.filter((f) => f.l === liga))) {
      if (!cent) continue;
      kasse.set(teamId, cent);
      topf.push({ s: seasonId, m: input.matchdayId, t: teamId, c: cent, spieltage });
    }
  }
  if (!topf.length) return gameState;
  const mit = mitKasse(gameState, kasse);
  return { ...mit, seasonState: { ...mit.seasonState, reisen: { ...stand, topf: [...(stand.topf ?? []), ...topf] } } };
}

/** Setzt die Wahl eines Menschen für das nächste Auswärtsspiel; `immer` merkt sie für alle weiten Fahrten. */
export function setzeReiseWahl(gameState: GameState, input: { teamId: string; matchdayId: string; stufe: ReiseStufe; immer: boolean }): GameState {
  const stand = gameState.seasonState.reisen ?? {};
  const vorher = stand.wahl?.[input.teamId] ?? {};
  const spieltag = { ...vorher.spieltag, [wahlSchluessel(gameState.seasonState.seasonId, input.matchdayId)]: input.stufe };
  const wahl = { ...stand.wahl, [input.teamId]: { ...(input.immer ? { immer: input.stufe } : {}), spieltag } };
  return { ...gameState, seasonState: { ...gameState.seasonState, reisen: { ...stand, wahl } } };
}
