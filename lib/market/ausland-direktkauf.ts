/**
 * DIREKTKAUF BEIM AUSLANDSKLUB (22.12., Stempel `auslandDirektkauf`, Doku `docs/regeln/ausland-direktkauf.md`).
 *
 * Chris 22.12.: „Man soll ja Spieler direkt bei Auslandclubs kaufen.“ Kein zweiter Verhandlungsweg: der Auslandsklub ist im Angebots-Vorgang
 * (`angebot-vorgang.ts`) ein Verkäufer wie unsere Teams. Dafür gibt es hier eine SICHT auf den Spielstand, in der der Klub als Team mit
 * Kadereinträgen erscheint. Die Sicht wird nur zum Rechnen und Anzeigen benutzt und NIE gespeichert; gebucht wird in `schattenWelt`.
 *
 * Die Abloese geht an die Kasse des Klubs, der alte Vertrag endet, niemand zahlt den Restvertrag.
 */
import schattenTeamsJson from "@/data/source/schatten-teams.json";
import type { GameState, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { auslandDirektkaufAktivFuer } from "@/lib/resolve/ausland-direktkauf";
import { gelaufenerGehaltsAnteil } from "@/lib/schatten/gehalt-anteil";
import { bucheKonto, kontoSaison } from "@/lib/schatten/kontobuch";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import type { SchattenTeam, SchattenTeamStamm, SchattenVertrag, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

const STAMM: ReadonlyMap<string, SchattenTeamStamm> = new Map(
  (schattenTeamsJson as unknown as { teams: SchattenTeamStamm[] }).teams.map((stamm) => [stamm.id, stamm] as const),
);

/** Kennung eines Auslandsklubs ("AUR-1-01")? Unsere Teams haben nie so eine Kennung. */
export function istAuslandKlubId(teamId: string | null | undefined): boolean {
  return teamId != null && STAMM.has(teamId);
}

/** Name eines Auslandsklubs, sonst `null`. */
export function auslandKlubName(teamId: string): string | null {
  return STAMM.get(teamId)?.name ?? null;
}

/** Name fuer Anzeigen: unser Team oder Auslandsklub, sonst die Kennung. */
export function vereinsName(gameState: Pick<GameState, "teams">, teamId: string): string {
  return gameState.teams.find((team) => team.teamId === teamId)?.name ?? STAMM.get(teamId)?.name ?? teamId;
}

/** Gilt die Regel und gibt es eine Auslandswelt? */
export function auslandDirektkaufMoeglich(gameState: GameState, matchdayId?: string | null): boolean {
  return Boolean(gameState.schattenWelt) && auslandDirektkaufAktivFuer(gameState, matchdayId);
}

export type AuslandVertrag = { klub: SchattenTeam; vertrag: SchattenVertrag; restSaisons: number };

/** Bei welchem Auslandsklub steht der Spieler unter Vertrag? `null` fuer unsere Spieler, Vertragslose und ohne Welt. */
export function auslandVertragVon(gameState: GameState, playerId: string): AuslandVertrag | null {
  const welt = gameState.schattenWelt;
  if (!welt) return null;
  for (const klub of welt.teams) {
    const vertrag = klub.spieler.find((eintrag) => eintrag.p === playerId);
    // Die letzte Vertragssaison zaehlt mit: Vertrag bis Saison e heisst in Saison e noch ein Jahr.
    if (vertrag) return { klub, vertrag, restSaisons: Math.max(0, vertrag.e - parseSeasonNumber(gameState.season.id) + 1) };
  }
  return null;
}

const sichten = new WeakMap<GameState, Map<string, GameState>>();

/** Der Klub als Team mit Kader (nur zum Rechnen und Anzeigen). */
export function baueAuslandSicht(gameState: GameState, klubId: string): GameState {
  const klub = gameState.schattenWelt?.teams.find((eintrag) => eintrag.id === klubId);
  const stamm = STAMM.get(klubId);
  if (!klub || !stamm || gameState.teams.some((team) => team.teamId === klubId)) return gameState;
  const saison = parseSeasonNumber(gameState.season.id);
  const team: Team = {
    teamId: klubId,
    shortCode: stamm.kuerzel,
    name: stamm.name,
    logoPath: auslandLogoUrl(klubId),
    budget: 0,
    cash: klub.kasse,
    identityId: klubId,
    humanControlled: false,
    rosterLimit: 18,
  };
  // Ein dorthin Verliehener erscheint mit seinem Leihvertrag (damit gelten dieselben Sperren wie bei jedem Geliehenen).
  const kader: RosterEntry[] = klub.spieler.map((vertrag) => vertrag.lh ?? ({
    id: `ausland:${klubId}:${vertrag.p}`,
    teamId: klubId,
    playerId: vertrag.p,
    contractLength: Math.max(0, vertrag.e - saison + 1),
    contractEndSeasonNumber: vertrag.e,
    contractShape: "balanced",
    salary: vertrag.g,
    upkeep: vertrag.g,
    negotiatedAnnualSalary: vertrag.g,
    joinedSeasonId: gameState.season.id,
  }));
  return { ...gameState, teams: [...gameState.teams, team], rosters: [...gameState.rosters, ...kader] };
}

/** Sicht mit diesem Verein als Team, wenn er ein Auslandsklub ist und die Regel gilt; sonst derselbe Spielstand. NIE speichern. */
export function sichtFuerVerein(gameState: GameState, teamId: string | null | undefined): GameState {
  if (!teamId || !istAuslandKlubId(teamId) || !auslandDirektkaufMoeglich(gameState)) return gameState;
  let jeKlub = sichten.get(gameState);
  if (!jeKlub) sichten.set(gameState, (jeKlub = new Map()));
  let sicht = jeKlub.get(teamId);
  if (!sicht) jeKlub.set(teamId, (sicht = baueAuslandSicht(gameState, teamId)));
  return sicht;
}

/** Wie `sichtFuerVerein`, aber ueber den Spieler: steht er im Ausland, erscheint sein Klub samt Kader. NIE speichern. */
export function sichtFuerSpieler(gameState: GameState, playerId: string): GameState {
  if (!auslandDirektkaufMoeglich(gameState) || gameState.rosters.some((eintrag) => eintrag.playerId === playerId)) return gameState;
  return sichtFuerVerein(gameState, auslandVertragVon(gameState, playerId)?.klub.id);
}

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Bucht Zahlungen an oder von Auslandsklubs (Raten, Klauseln) auf deren Kasse; unsere Teams in `delta` werden hier nicht angefasst. Rein. */
export function mitAuslandKasse(gameState: GameState, delta: ReadonlyMap<string, number>): GameState {
  const welt = gameState.schattenWelt;
  if (!welt || ![...delta.keys()].some((id) => istAuslandKlubId(id))) return gameState;
  return {
    ...gameState,
    schattenWelt: { ...welt, teams: welt.teams.map((klub) => (delta.has(klub.id) ? { ...klub, kasse: r2(klub.kasse + (delta.get(klub.id) ?? 0)) } : klub)) },
  };
}

/** Der Wechsel zu uns: der Spieler verlaesst den Klub, der Vertrag endet, die bar gezahlte Abloese landet in der Klubkasse. Rein. */
export function verlasseAuslandsKlub(gameState: GameState, klubId: string, playerId: string, barBetrag: number): GameState {
  const welt = gameState.schattenWelt;
  if (!welt) return gameState;
  // Den schon gespielten Teil der Saison zahlt der Klub noch selbst (am Saisonende steht der Spieler nicht mehr in seinem Kader).
  const anteilGehalt = r2((welt.teams.find((klub) => klub.id === klubId)?.spieler.find((vertrag) => vertrag.p === playerId)?.g ?? 0) * gelaufenerGehaltsAnteil(gameState));
  kontoSaison(parseSeasonNumber(gameState.season.id));
  bucheKonto(klubId, "gehalt", -anteilGehalt);
  return {
    ...gameState,
    schattenWelt: {
      ...welt,
      teams: welt.teams.map((klub) =>
        klub.id === klubId ? { ...klub, kasse: r2(klub.kasse + barBetrag - anteilGehalt), spieler: klub.spieler.filter((vertrag) => vertrag.p !== playerId) } : klub,
      ),
    },
  };
}

/**
 * Auslandsspieler, fuer die eine Abloese vereinbart ist (Status "angenommen"): bis zum Fenster spielt er beim alten Klub, und die Auslandswelt
 * darf ihn dort weder verlaengern lassen noch verkaufen, entlassen oder ersetzen (sonst waere er doppelt vergeben).
 */
export function vorgemerkteAuslandSpieler(gameState: Partial<Pick<GameState, "seasonState" | "schattenWelt">>): Set<string> {
  return new Set([
    ...(gameState.seasonState?.angebote ?? [])
      .filter((angebot) => angebot.status === "angenommen" && istAuslandKlubId(angebot.verkaeuferTeamId))
      .map((angebot) => angebot.playerId),
    // Von uns dorthin verliehen (`lh`): genauso unantastbar.
    ...(gameState.schattenWelt?.teams ?? []).flatMap((klub) => klub.spieler.filter((v) => v.lh).map((v) => v.p)),
  ]);
}

/**
 * Laesst einen Schritt der Auslandswelt rechnen, ohne die vorgemerkten Spieler anzufassen: waehrenddessen stehen sie in keinem Kader, danach
 * wieder bei ihrem Klub. Am Saisonende zahlt der Klub ihr Gehalt weiter, und ein auslaufender Vertrag laeuft bis zum Fenster.
 */
export function mitVorgemerktenGesichert(
  gameState: GameState,
  welt: SchattenWeltDaten,
  rechne: (welt: SchattenWeltDaten) => SchattenWeltDaten,
  opt: { saisonende?: boolean } = {},
): SchattenWeltDaten {
  const ids = vorgemerkteAuslandSpieler(gameState);
  if (ids.size === 0) return rechne(welt);
  const entnommen = new Map<string, SchattenVertrag[]>();
  const ohne: SchattenWeltDaten = {
    ...welt,
    teams: welt.teams.map((klub) => {
      const raus = klub.spieler.filter((vertrag) => ids.has(vertrag.p));
      if (raus.length === 0) return klub;
      entnommen.set(klub.id, raus);
      return { ...klub, spieler: klub.spieler.filter((vertrag) => !ids.has(vertrag.p)) };
    }),
  };
  if (entnommen.size === 0) return rechne(welt);
  const neu = rechne(ohne);
  if (neu === ohne) return welt;
  const saison = parseSeasonNumber(gameState.season.id);
  return {
    ...neu,
    teams: neu.teams.map((klub) => {
      const zurueck = entnommen.get(klub.id);
      if (!zurueck) return klub;
      if (!opt.saisonende) return { ...klub, spieler: [...klub.spieler, ...zurueck] };
      const gehalt = zurueck.reduce((summe, vertrag) => summe + vertrag.g, 0);
      return { ...klub, kasse: r2(klub.kasse - gehalt), spieler: [...klub.spieler, ...zurueck.map((vertrag) => ({ ...vertrag, e: Math.max(vertrag.e, saison) }))] };
    }),
  };
}
