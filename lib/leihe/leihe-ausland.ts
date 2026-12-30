/**
 * LEIHE MIT AUSLANDSKLUBS (28.12., Stempel `auslandLeihe`, Doku `docs/regeln/leihe.md`). Rein, ohne node:-Importe; importiert nicht `leihe.ts`.
 *
 * Chris 28.12.: Die Regeln gelten für alle, auch im Ausland. Gerechnet wird auf einer SICHT (`leiheSicht`), in der der Auslandsklub als Team mit Kader
 * erscheint; gebucht wird in `schattenWelt`. Der Spieler steht immer genau an einer Stelle:
 *  - aus dem Ausland zu uns: im Kader des Ausleihers, sein Auslandsvertrag liegt in `leihe.ausland`;
 *  - von uns ins Ausland: beim Auslandsklub, sein ganzer Kadereintrag liegt im Vertrag (`lh`). Er ist dort geschützt wie ein vorgemerkter Spieler.
 */
import { pronomen } from "@/lib/text/pronomen";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { istJeSpieltagSaison } from "@/lib/finance/finanzen-je-spieltag";
import { baueAuslandSicht, istAuslandKlubId, mitAuslandKasse } from "@/lib/market/ausland-direktkauf";
import { auslandLeiheAktivFuer } from "@/lib/resolve/ausland-leihe";
import { leiheAktivFuer } from "@/lib/resolve/leihe";
import type { SchattenTeam, SchattenVertrag } from "@/lib/schatten/schatten-typen";
import { getLeagueOf } from "@/lib/season/league-split";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

/** Mehr Spieler hat kein Auslandsklub (wie der Wächter der Auslandswelt). */
export const AUSLAND_LEIHE_KADER_MAX = 16;
/** So viel seiner Gehaltssumme behält ein Auslandsklub nach einer Leihe in der Kasse (wie beim Kauf). */
const KASSE_REST = 0.25;

const r2 = (wert: number) => Math.round(wert * 100) / 100;

export function auslandLeiheMoeglich(gameState: GameState): boolean {
  return Boolean(gameState.schattenWelt) && leiheAktivFuer(gameState) && auslandLeiheAktivFuer(gameState) && istJeSpieltagSaison(gameState);
}

export function mitAusland(b: { verleiherTeamId: string; ausleiherTeamId: string }): boolean {
  return istAuslandKlubId(b.verleiherTeamId) || istAuslandKlubId(b.ausleiherTeamId);
}

export function auslandKlub(gameState: Pick<GameState, "schattenWelt">, klubId: string): SchattenTeam | null {
  return gameState.schattenWelt?.teams.find((t) => t.id === klubId) ?? null;
}

/** Der Vertrag eines Spielers bei einem Auslandsklub (auch ein dorthin verliehener), sonst `null`. */
export function auslandVertragMitKlub(gameState: Pick<GameState, "schattenWelt">, playerId: string): { klub: SchattenTeam; vertrag: SchattenVertrag } | null {
  for (const klub of gameState.schattenWelt?.teams ?? []) {
    const vertrag = klub.spieler.find((v) => v.p === playerId);
    if (vertrag) return { klub, vertrag };
  }
  return null;
}

/** Alle gerade von uns ins Ausland verliehenen Kadereinträge. */
export function insAuslandVerliehen(gameState: Pick<GameState, "schattenWelt">): RosterEntry[] {
  return (gameState.schattenWelt?.teams ?? []).flatMap((klub) => klub.spieler.flatMap((v) => (v.lh ? [v.lh] : [])));
}

/** Sicht mit dem Auslandsklub als Team (NIE speichern). Für unsere Teams derselbe Spielstand. */
export function leiheSicht(gameState: GameState, klubId: string): GameState {
  return istAuslandKlubId(klubId) ? baueAuslandSicht(gameState, klubId) : gameState;
}

/** Spielklasse 1 oder 2, bei uns wie im Ausland. */
export function spielStufe(gameState: GameState, teamId: string): 1 | 2 {
  const klub = istAuslandKlubId(teamId) ? auslandKlub(gameState, teamId) : null;
  if (klub) return klub.liga;
  return getLeagueOf(gameState, teamId) === "liga2" ? 2 : 1;
}

export function kasseVon(gameState: GameState, teamId: string): number {
  return auslandKlub(gameState, teamId)?.kasse ?? gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
}

/** Geld von Kasse zu Kasse, egal ob unser Team oder Auslandsklub. */
export function zahleVerein(gameState: GameState, von: string, an: string, betrag: number): GameState {
  if (!betrag) return gameState;
  const stand = { ...gameState, teams: gameState.teams.map((t) => (t.teamId === von ? { ...t, cash: r2(t.cash - betrag) } : t.teamId === an ? { ...t, cash: r2(t.cash + betrag) } : t)) };
  return mitAuslandKasse(stand, new Map([[von, -betrag], [an, betrag]]));
}

/**
 * Gehalt einer Auslandsleihe (`teil` = Anteil der Saison, für den geliehen wird, `gehalt` je Saison). Unsere Teams zahlen je Spieltag nur, solange der
 * Spieler im Kader steht; der Auslandsklub zahlt am Saisonende nur seine eigenen Verträge. Deshalb wird sein Teil beim Abschluss der Leihe geregelt:
 *  - er verleiht: er zahlt den schon gespielten Teil und seinen Rest der Leihzeit;
 *  - er leiht: er zahlt das Gehalt der Leihzeit und bekommt unseren Anteil davon.
 */
export function auslandLeiheGehalt(teil: number, gehalt: number, anteil: number, verleiherAusland: boolean): { klubKasse: number; vonUns: number } {
  if (verleiherAusland) return { klubKasse: -r2(gehalt * (1 - teil) + gehalt * teil * (1 - anteil)), vonUns: 0 };
  const vonUns = r2(gehalt * teil * (1 - anteil));
  return { klubKasse: -r2(gehalt * teil), vonUns };
}

/** Warum der Auslandsklub diese Leihe nicht bezahlen kann; `null` = er kann. `kosten` = was seine Kasse insgesamt kostet. */
export function auslandKasseSperre(gameState: GameState, klubId: string, kosten: number): string | null {
  const klub = auslandKlub(gameState, klubId);
  if (!klub) return "Diesen Klub gibt es nicht.";
  if (kosten <= 0) return null;
  const gehaelter = klub.spieler.reduce((summe, v) => summe + v.g, 0);
  return klub.kasse - kosten >= gehaelter * KASSE_REST ? null : "Dafür hat der Klub gerade kein Geld.";
}

function aendereKlub(gameState: GameState, klubId: string, aendere: (klub: SchattenTeam) => SchattenTeam): GameState {
  const welt = gameState.schattenWelt!;
  return { ...gameState, schattenWelt: { ...welt, teams: welt.teams.map((t) => (t.id === klubId ? aendere(t) : t)) } };
}

/** Der Spieler geht in die Leihe: aus dem Auslandsklub in unseren Kader, oder aus unserem Kader zum Auslandsklub. `sicht` enthält seinen Eintrag. */
export function wechsleInAuslandLeihe(gameState: GameState, sicht: GameState, playerId: string, verleiher: string, ausleiher: string, leihe: NonNullable<RosterEntry["leihe"]>): GameState {
  const eintrag = sicht.rosters.find((r) => r.playerId === playerId && r.teamId === verleiher)!;
  if (istAuslandKlubId(verleiher)) {
    const vertrag = auslandKlub(gameState, verleiher)!.spieler.find((v) => v.p === playerId)!;
    const stand = aendereKlub(gameState, verleiher, (k) => ({ ...k, spieler: k.spieler.filter((v) => v.p !== playerId) }));
    return { ...stand, rosters: [...stand.rosters, { ...eintrag, id: `leihe:${playerId}`, teamId: ausleiher, leihe: { ...leihe, ausland: vertrag } }] };
  }
  const beimKlub: RosterEntry = { ...eintrag, teamId: ausleiher, leihe };
  const stand = { ...gameState, rosters: gameState.rosters.filter((r) => !(r.playerId === playerId && r.teamId === verleiher)) };
  const e = eintrag.contractEndSeasonNumber ?? parseSeasonNumber(gameState.season.id) + Math.max(0, eintrag.contractLength - 1);
  // `g: 0`: sein Gehalt für die Leihzeit ist mit dem Abschluss bezahlt. `fest`: der Klub gibt ihn nicht weiter.
  return aendereKlub(stand, ausleiher, (k) => ({ ...k, spieler: [...k.spieler, { p: playerId, g: 0, e, fest: 1, lh: beimKlub }] }));
}

/**
 * Die Auslandsleihe endet: zurück zum Verleiher, oder (`kaufPreis`) fest zum Ausleiher. Das Geld der Kaufoption bucht der Aufrufer.
 * `entry` ist der Kadereintrag während der Leihe.
 */
export function beendeAuslandLeiheKader(gameState: GameState, entry: RosterEntry, gekauft: boolean, gehalt: number): GameState {
  const { leihe, ...ohne } = entry;
  const l = leihe!;
  if (istAuslandKlubId(l.verleiherTeamId)) {
    if (gekauft) return { ...gameState, rosters: gameState.rosters.map((r) => (r.playerId === entry.playerId ? { ...ohne, purchasePrice: l.kaufOption } : r)) };
    const stand = { ...gameState, rosters: gameState.rosters.filter((r) => r.playerId !== entry.playerId) };
    if (!stand.schattenWelt || !l.ausland) return stand;
    return aendereKlub(stand, l.verleiherTeamId, (k) => ({ ...k, spieler: [...k.spieler, l.ausland!] }));
  }
  const klubId = entry.teamId;
  const vertrag = auslandKlub(gameState, klubId)?.spieler.find((v) => v.p === entry.playerId);
  const stand = aendereKlub(gameState, klubId, (k) => ({
    ...k,
    spieler: gekauft ? k.spieler.map((v) => (v.p === entry.playerId ? { p: v.p, g: r2(gehalt), e: v.e } : v)) : k.spieler.filter((v) => v.p !== entry.playerId),
  }));
  if (gekauft || !vertrag) return stand;
  return { ...stand, rosters: [...stand.rosters, { ...ohne, teamId: l.verleiherTeamId }] };
}

/** Bevor die Auslandswelt aufgelöst wird: alle ins Ausland Verliehenen kommen heim. */
export function holeAlleAusDemAusland(gameState: GameState): GameState {
  const weg = insAuslandVerliehen(gameState);
  if (weg.length === 0) return gameState;
  return weg.reduce((stand, entry) => beendeAuslandLeiheKader(stand, entry, false, 0), gameState);
}

/** Grund, wenn kein Auslandsklub den eigenen Spieler nähme. */
export function keinAuslandsziel(gameState: GameState, playerId: string | null | undefined): string {
  const pr = pronomen(gameState.players.find((p) => p.id === playerId));
  return `Kein Auslandsklub nimmt ${pr.ihn}: ${pr.er} käme dort nicht unter die besten 10 oder es fehlt ein Kaderplatz.`;
}

/** Auslandsklubs (nie eine Stufe höher) mit freiem Platz, bei denen er unter die besten `brauchtIhn` käme; der beste Platz zuerst. */
export function auslandKlubsMitPlatz(gameState: GameState, ich: string, playerId: string, brauchtIhn: number) {
  if (!auslandLeiheMoeglich(gameState)) return [];
  const wert = marktwertFuerId(gameState, playerId);
  const stufe = spielStufe(gameState, ich);
  return gameState.schattenWelt!.teams
    .filter((k) => k.liga >= stufe && k.spieler.length < AUSLAND_LEIHE_KADER_MAX)
    .map((k) => ({ k, rang: 1 + k.spieler.filter((v) => marktwertFuerId(gameState, v.p) > wert).length }))
    .filter((z) => z.rang <= brauchtIhn)
    .sort((a, b) => a.rang - b.rang || b.k.kasse - a.k.kasse || (a.k.id < b.k.id ? -1 : 1));
}
