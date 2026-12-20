/**
 * VERTRAGSLOSE BIETEN SICH SELBST AN, Anbindung an den Spielstand (20.12., Doku `docs/regeln/gehalts-markt.md`). Rechenkern: `selbstangebot.ts`.
 * Alles nur mit aktivem Stempel `vertragsloseAngebot` (`vertragsloseAngebotAktivFuer`: braucht auch Gehaltsmarkt und `OLY_VERHANDLUNG=neu`), sonst dieselbe Referenz zurueck.
 *
 *  1. `aktualisiereSelbstAngebote` (Ende der Fenster, nach dem Lernen am Markt): zaehlt die Fenster seit dem Freiwerden, entscheidet wer sich anbietet, und legt
 *     fuer unsere (nicht delegierten) Teams die passenden Angebote ins Buch `seasonState.selbstAngebote` (daraus entstehen die Postfach-Meldungen).
 *  2. `pruefeEinigung`: das Hoechstgebot bekommt den Spieler nicht automatisch (aufgerufen vom Ausfuehren der Kauf-Vormerkungen). Gescheitert wird im Buch gezaehlt.
 *  3. `selbstAngebotAuslandFuer`: Gehaltsabschlag je Spieler, den die Auslandsklubs in ihrer Kaufentscheidung rechnen.
 *  4. `forderungVerhaeltnisFuer`: nur Anzeige (Transfermarkt): heutige Forderung geteilt durch die Forderung beim Freiwerden.
 * Platzhalter wie im Gehaltsmarkt: Ruf = Kaderstärke-Perzentil, Gehaltsraum = Apron-Decke minus hochgerechnete Basis.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { gehaltsPersoenlichkeitVon, spielerRangPerzentil } from "@/lib/contracts/gehalts-lage-spielstand";
import { forderungMarktFuer, freiStartAufschlagFuer, geldSinnVon, klubReizFuer, zahlungsbereitschaftFuer } from "@/lib/contracts/gehalts-markt";
import { istVertragslos, klubLageVon, marktwertVon, standFaktorFuer, teamPrestigeFuer } from "@/lib/contracts/gehalts-markt-spielstand";
import { angebotsAbschlagFuer, bietetSichAn, einigungGelingt, einigungsChanceFuer, passungFuer, SELBST_ANGEBOT } from "@/lib/contracts/selbstangebot";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { vertragsloseAngebotAktivFuer } from "@/lib/resolve/vertragslose-angebot";

type Buch = NonNullable<GameState["seasonState"]["selbstAngebote"]>;
export type SelbstAngebot = Buch["liste"][number];

/** So viele Angebote je Team und Fenster zeigt das Postfach (die besten nach Passung): Schutz des Posteingangs, keine Spielregel. */
export const SELBST_ANGEBOTE_JE_TEAM = 3;
/** So vielen unserer Teams bietet sich ein Spieler je Fenster an (die passendsten). */
const TEAMS_JE_SPIELER = 3;

const leeresBuch = (seasonId: string): Buch => ({ seasonId, fenster: 0, frei: {}, gescheitert: {}, anbieter: {}, liste: [] });

function buchVon(gameState: Pick<GameState, "seasonState" | "season">): Buch {
  const b = gameState.seasonState.selbstAngebote;
  return b ? b : leeresBuch(gameState.season.id);
}

function basisGehalt(gameState: GameState, player: Player): number {
  return Math.max(1e-6, (resolvePlayerEconomyContract({ player }).expectedSalary ?? 0) * gehaltskurveFaktorFuer(gameState, player));
}

/** Forderung dieses Spielers an diesen Klub: heute (`jetzt`, mit Standzeit) und beim Freiwerden (`normal`). */
export function forderungenFuer(gameState: GameState, player: Player, teamId: string): { normal: number; jetzt: number; markt: number } | null {
  const marktwert = marktwertVon(player);
  if (marktwert == null) return null;
  const geldSinn = geldSinnVon(gehaltsPersoenlichkeitVon(player));
  const eingabe = { grundgehalt: 1, geldSinn, anspruch01: spielerRangPerzentil(gameState, marktwert), prestige01: teamPrestigeFuer(gameState, teamId) };
  const basis = basisGehalt(gameState, player);
  const normal = forderungMarktFuer({ ...eingabe, standFaktor: 1 + freiStartAufschlagFuer(marktwert, geldSinn) }).forderung;
  const jetzt = forderungMarktFuer({ ...eingabe, standFaktor: standFaktorFuer(gameState, player, marktwert) }).forderung;
  return { normal: normal * basis, jetzt: jetzt * basis, markt: jetzt };
}

/** Heutige Forderung geteilt durch die Forderung beim Freiwerden (höchstens 1); `null` ohne aktive Regel, für Spieler unter Vertrag oder ohne Marktwert. Nur Anzeige. */
export function forderungVerhaeltnisFuer(gameState: GameState | null | undefined, player: Player | null | undefined): number | null {
  if (!gameState || !player || !vertragsloseAngebotAktivFuer(gameState)) return null;
  if (!istVertragslos(gameState, player.id)) return null;
  const marktwert = marktwertVon(player);
  if (marktwert == null) return null;
  const geldSinn = geldSinnVon(gehaltsPersoenlichkeitVon(player));
  const start = 1 + freiStartAufschlagFuer(marktwert, geldSinn);
  return angebotsAbschlagFuer(start, standFaktorFuer(gameState, player, marktwert));
}

function sechsterMwVon(gameState: GameState, teamId: string): { sechster: number; kader: number } {
  const ids = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const mws = gameState.players
    .filter((p) => ids.has(p.id))
    .map((p) => marktwertVon(p) ?? 0)
    .sort((a, b) => b - a);
  return { sechster: mws[5] ?? mws[mws.length - 1] ?? 0, kader: ids.size };
}

/**
 * Ende eines Fensters (nach `aktualisiereMarktForderung`): zaehlt, wer sich anbietet, und schreibt die Angebote an unsere Teams ins Buch.
 * Eine Stoerung hält den Abschluss nie auf (der Aufrufer fängt sie).
 */
export function aktualisiereSelbstAngebote(gameState: GameState): GameState {
  if (!vertragsloseAngebotAktivFuer(gameState)) return gameState;
  const alt = buchVon(gameState);
  // Wer im Ausland unter Vertrag steht, ist nicht frei (wie `schattenSpielerIds`, hier ohne den Import, damit kein Kreis zu schatten-spielstand entsteht).
  const ausland = new Set((gameState.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((v) => v.p)));
  const frei: Record<string, number> = {};
  const gescheitert: Record<string, number> = {};
  const anbieter: Buch["anbieter"] = {};
  const kandidaten: Array<{ player: Player; marktwert: number; grund: "ohne_angebot" | "einigung_gescheitert" }> = [];
  for (const player of gameState.players ?? []) {
    if (!istVertragslos(gameState, player.id) || ausland.has(player.id)) continue;
    const marktwert = marktwertVon(player);
    if (marktwert == null) continue;
    frei[player.id] = (alt.frei[player.id] ?? 0) + 1;
    if (alt.gescheitert[player.id]) gescheitert[player.id] = alt.gescheitert[player.id]!;
    if (!bietetSichAn({ marktwert, fensterFrei: frei[player.id]!, gescheitert: gescheitert[player.id] ?? 0 })) continue;
    const grund = (gescheitert[player.id] ?? 0) > 0 ? "einigung_gescheitert" : "ohne_angebot";
    kandidaten.push({ player, marktwert, grund });
    const verhaeltnis = forderungVerhaeltnisFuer(gameState, player);
    anbieter[player.id] = { grund, abschlag: Math.round((verhaeltnis ?? 1) * 10000) / 10000 };
  }

  const fenster = alt.fenster + 1;
  const menschen = (gameState.teams ?? []).filter(
    (t) =>
      (getTeamControlSettings(gameState, t.teamId)?.controlMode ?? (t.humanControlled ? "manual" : "ai")) === "manual" &&
      !isBereichDelegiert(getTeamControlSettings(gameState, t.teamId), "transfers"),
  );
  const rohListe: SelbstAngebot[] = [];
  for (const team of menschen) {
    const lage = klubLageVon(gameState, team.teamId);
    if (!lage) continue;
    const { sechster, kader } = sechsterMwVon(gameState, team.teamId);
    const prestige = teamPrestigeFuer(gameState, team.teamId);
    const eigene: SelbstAngebot[] = [];
    for (const { player, marktwert, grund } of kandidaten) {
      const f = forderungenFuer(gameState, player, team.teamId);
      if (!f) continue;
      const basis = basisGehalt(gameState, player);
      const zb = zahlungsbereitschaftFuer({ leistungsGehalt: 1, bedarf01: lage.bedarf, kasse01: lage.kasse01, raum: lage.raumRelativ(basis) });
      const preisVerhaeltnis = zb > 0 ? f.markt / zb : Number.POSITIVE_INFINITY;
      const passung = passungFuer({ marktwert, sechsterMw: sechster, kaderGroesse: kader, preisVerhaeltnis, anspruch01: spielerRangPerzentil(gameState, marktwert), prestige01: prestige });
      if (passung < SELBST_ANGEBOT.passungAb) continue;
      eigene.push({
        id: `selbstangebot:${gameState.season.id}:${fenster}:${player.id}:${team.teamId}`,
        playerId: player.id,
        teamId: team.teamId,
        fenster,
        grund,
        passung: Math.round(passung * 1000) / 1000,
        marktwert: Math.round(marktwert * 10) / 10,
        forderungNormal: Math.round(f.normal * 100) / 100,
        forderungJetzt: Math.round(f.jetzt * 100) / 100,
      });
    }
    eigene.sort((a, b) => b.passung - a.passung || b.marktwert - a.marktwert || (a.playerId < b.playerId ? -1 : 1));
    rohListe.push(...eigene);
  }
  // Je Spieler nur seinen passendsten unserer Teams, je Team die besten (Schutz des Posteingangs).
  const jeSpieler = new Map<string, number>();
  const jeTeam = new Map<string, number>();
  const liste: SelbstAngebot[] = [];
  for (const a of [...rohListe].sort((x, y) => y.passung - x.passung || y.marktwert - x.marktwert || (x.id < y.id ? -1 : 1))) {
    if ((jeSpieler.get(a.playerId) ?? 0) >= TEAMS_JE_SPIELER || (jeTeam.get(a.teamId) ?? 0) >= SELBST_ANGEBOTE_JE_TEAM) continue;
    jeSpieler.set(a.playerId, (jeSpieler.get(a.playerId) ?? 0) + 1);
    jeTeam.set(a.teamId, (jeTeam.get(a.teamId) ?? 0) + 1);
    liste.push(a);
  }
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, selbstAngebote: { seasonId: gameState.season.id, fenster, frei, gescheitert, anbieter, liste } },
  };
}

export type EinigungsErgebnis = { gelingt: boolean; chance: number; preisVerhaeltnis: number };

/**
 * Das Hoechstgebot bekommt den Spieler nicht automatisch: gelingt die Einigung zwischen diesem Klub und diesem Spieler in diesem Fenster?
 * Rein und deterministisch (Spieler, Klub, Fenster). Ohne aktive Regel oder ohne Daten immer `gelingt` (nichts aendert sich).
 */
export function pruefeEinigung(gameState: GameState, teamId: string, playerId: string): EinigungsErgebnis {
  const offen: EinigungsErgebnis = { gelingt: true, chance: 1, preisVerhaeltnis: 0 };
  if (!vertragsloseAngebotAktivFuer(gameState)) return offen;
  const player = (gameState.players ?? []).find((p) => p.id === playerId);
  const lage = klubLageVon(gameState, teamId);
  if (!player || !lage || !istVertragslos(gameState, playerId)) return offen;
  const marktwert = marktwertVon(player);
  if (marktwert == null) return offen;
  const geldSinn = geldSinnVon(gehaltsPersoenlichkeitVon(player));
  const anspruch = spielerRangPerzentil(gameState, marktwert);
  const prestige = teamPrestigeFuer(gameState, teamId);
  const f = forderungenFuer(gameState, player, teamId);
  if (!f) return offen;
  const basis = basisGehalt(gameState, player);
  const zb = zahlungsbereitschaftFuer({ leistungsGehalt: 1, bedarf01: lage.bedarf, kasse01: lage.kasse01, raum: lage.raumRelativ(basis) });
  const preisVerhaeltnis = zb > 0 ? f.markt / zb : 3;
  const chance = einigungsChanceFuer({ preisVerhaeltnis, reiz: klubReizFuer(anspruch, prestige, geldSinn), geldSinn });
  const fenster = buchVon(gameState).fenster;
  return { gelingt: einigungGelingt(chance, `${gameState.season.id}:${fenster}:${playerId}:${teamId}`), chance, preisVerhaeltnis };
}

/** Merkt gescheiterte Einigungen im Buch (je Spieler eins mehr). Rein. */
export function merkeGescheitert(gameState: GameState, playerIds: readonly string[]): GameState {
  if (playerIds.length === 0 || !vertragsloseAngebotAktivFuer(gameState)) return gameState;
  const buch = buchVon(gameState);
  const gescheitert = { ...buch.gescheitert };
  for (const id of playerIds) gescheitert[id] = (gescheitert[id] ?? 0) + 1;
  return { ...gameState, seasonState: { ...gameState.seasonState, selbstAngebote: { ...buch, seasonId: gameState.season.id, gescheitert } } };
}

/** Gehaltsabschlag (höchstens 1) je Spieler, der sich gerade anbietet: Auslandsklubs rechnen damit in ihrer Kaufentscheidung. Leer ohne aktive Regel. */
export function selbstAngebotAuslandFuer(gameState: GameState | null | undefined): ReadonlyMap<string, number> | undefined {
  if (!gameState || !vertragsloseAngebotAktivFuer(gameState)) return undefined;
  const anbieter = gameState.seasonState.selbstAngebote?.anbieter;
  if (!anbieter) return undefined;
  const karte = new Map<string, number>();
  for (const [id, a] of Object.entries(anbieter)) karte.set(id, Math.min(1, a.abschlag));
  return karte.size > 0 ? karte : undefined;
}
