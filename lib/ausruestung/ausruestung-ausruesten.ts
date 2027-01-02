/**
 * AUSRUESTUNG: AUSRUESTEN (Phase 2, Kern, 06.12.). Reine Funktionen auf `gameState.ausruestung.teams[teamId]`: Anlegen, Ablegen,
 * Umhaengen, Zerlegen von Getragenem, Aufraeumen nach Verkauf/Vertragsende und „Automatisch ausruesten“ (gierig, keine Suche ueber
 * Kombinationen). Dieselben Funktionen fuer Mensch (Route), KI und Delegation.
 *
 * Entscheidungen Chris 06.12. (docs/design/ausruestung-phase2-mockup-06-12.md):
 *  1 zwei freie Plaetze je Spieler, hoechstens ein Teil je Familie; 5 keine Bindung: geht ein Traeger (Verkauf/Vertragsende), kommt das Teil
 *  ins Lager des abgebenden Teams, bei vollem Lager wird es zerlegt; 6 ein Teil, ein Traeger je Spieltag, Belegung gesperrt ab Abgabe der
 *  Einsatzliste. Getragene Teile stehen in `team.getragen`, nicht im Lager (sie belegen keinen der 16 Lagerplaetze).
 */
import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";
import { LAGER_PLAETZE, STUFEN } from "@/lib/ausruestung/ausruestung-katalog";
import { leseTeam, mitVerlauf, schreibeTeam } from "@/lib/ausruestung/ausruestung-lager";
import { ausruestungRegelFuer, naechsterOffenerSpieltag } from "@/lib/ausruestung/ausruestung-regel";
import { wirkungAusTeilen } from "@/lib/ausruestung/ausruestung-wirkung";
import type { Teil, TeamAusruestung } from "@/lib/ausruestung/ausruestung-typen";
import { getMatchdayScoringProgress, getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export const PLAETZE_JE_SPIELER = 2;
export type Platz = 0 | 1;
type Belegung = Record<string, [string | null, string | null]>;

export type AusruestenFehler =
  | "team_unbekannt"
  | "spieler_nicht_im_kader"
  | "teil_unbekannt"
  | "platz_ungueltig"
  | "gesperrt"
  | "lager_voll"
  | "familie_doppelt"
  | "schon_getragen"
  | "wirkung_aus"
  | "nichts_zu_tun";

export type AusruestenErgebnis =
  | { ok: true; gameState: GameState; meldung: string }
  | { ok: false; grund: AusruestenFehler; meldung: string; gameState: GameState };

export const AUSRUESTEN_FEHLER_TEXT: Record<AusruestenFehler, string> = {
  team_unbekannt: "Team nicht gefunden.",
  spieler_nicht_im_kader: "Dieser Spieler gehört nicht zu deinem Kader.",
  teil_unbekannt: "Dieses Teil gibt es bei dir nicht.",
  platz_ungueltig: "Ungültiger Platz.",
  gesperrt: "Die Einsatzliste ist abgegeben: bis nach dem Spieltag bleibt die Ausrüstung, wie sie ist.",
  lager_voll: "Das Lager ist voll: erst ein Teil zerlegen.",
  familie_doppelt: "Dieser Spieler trägt schon ein Teil dieser Familie.",
  schon_getragen: "Dieses Teil sitzt schon dort.",
  wirkung_aus: "Ausrüsten ist in dieser Regel nicht aktiv.",
  nichts_zu_tun: "Nichts zu tun: kein passendes Teil bringt hier etwas.",
};

const fehler = (gameState: GameState, grund: AusruestenFehler): AusruestenErgebnis => ({
  ok: false,
  grund,
  meldung: AUSRUESTEN_FEHLER_TEXT[grund],
  gameState,
});

function imKader(gameState: Pick<GameState, "rosters">, teamId: string, playerId: string): boolean {
  return (gameState.rosters ?? []).some((r) => r.teamId === teamId && r.playerId === playerId);
}

function getragenListe(t: TeamAusruestung): Teil[] {
  return t.getragen ?? [];
}

function belegungVon(t: TeamAusruestung, playerId: string): [string | null, string | null] {
  const b = t.belegung?.[playerId];
  return b ? [b[0] ?? null, b[1] ?? null] : [null, null];
}

function mitBelegung(t: TeamAusruestung, playerId: string, b: [string | null, string | null]): Belegung {
  const neu: Belegung = { ...(t.belegung ?? {}) };
  if (b[0] == null && b[1] == null) delete neu[playerId];
  else neu[playerId] = b;
  return neu;
}

/** Die Teile eines Spielers in Platzreihenfolge (`null` = leer). */
export function teileVon(t: TeamAusruestung, playerId: string): Array<Teil | null> {
  return belegungVon(t, playerId).map((id) => (id ? getragenListe(t).find((x) => x.id === id) ?? null : null));
}

/** Traegt jemand dieses Teil? Der Spieler und der Platz, sonst `null`. */
export function traegerVon(t: TeamAusruestung, teilId: string): { playerId: string; platz: Platz } | null {
  for (const [playerId, b] of Object.entries(t.belegung ?? {})) {
    if (b[0] === teilId) return { playerId, platz: 0 };
    if (b[1] === teilId) return { playerId, platz: 1 };
  }
  return null;
}

/**
 * GESPERRT AB ABGABE (Entscheidung 6): hat das Team fuer den naechsten offenen Spieltag die Einsatzliste ABGEGEBEN, bleibt die
 * Belegung bis nach dem Spieltag, wie sie ist. Ein Teil, ein Traeger je Spieltag.
 *
 * „Abgegeben“ ist der Status `locked` (der Knopf „Abgeben“ mit Bestaetigung, `lockMatchday`) oder `resolved`. Jedes blosse SPEICHERN
 * der Einsatzliste schreibt `submitted` und sperrt NICHT (Review 06.12.): bis zur Abgabe darf frei ausgeruestet werden.
 *
 * Dazu gilt die Sperre fuer jeden Spieltag der Saison, dessen D2 noch nicht gebucht ist (gestaffelte Buchung: D1 liegt, D2 kommt): der
 * Spieltag zaehlt fuer `naechsterOffenerSpieltag` schon als gebucht, die Belegung darf sich bis D2 aber nicht aendern (Review 06.12.).
 */
export function einsatzlisteAbgegeben(gameState: GameState, teamId: string, matchdayId?: string | null): boolean {
  if (teilweiseGebuchterSpieltag(gameState)) return true;
  const tag = matchdayId ?? naechsterOffenerSpieltag(gameState);
  if (!tag) return false;
  return (gameState.seasonState?.lineupDrafts ?? []).some(
    (d: LineupDraft) => d.teamId === teamId && d.matchdayId === tag && d.seasonId === gameState.season.id && (d.status === "locked" || d.status === "resolved"),
  );
}

/** Ein Spieltag der Saison, dessen erste Seite gebucht ist und dessen zweite noch fehlt (gestaffelte Buchung), sonst `null`. */
export function teilweiseGebuchterSpieltag(gameState: GameState): string | null {
  const ergebnisse = (gameState.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season?.id);
  for (const r of ergebnisse) {
    try {
      if (getMatchdayScoringProgress(gameState, r.matchdayId).completion === "partial") return r.matchdayId;
    } catch {
      // ohne Spielplan kein Fortschritt: nicht sperren
    }
  }
  return null;
}

/**
 * Darf dieses Team jetzt ausruesten? `null` = ja, sonst der Grund. `nurBesitz`: Ablegen und Zerlegen haengen nur am Besitz (und der
 * Sperre), nicht an der Wirkung, damit nach einem Rueckweg („besitz“) nichts an den Spielern festklebt.
 */
export function ausruestenGrund(
  gameState: GameState,
  teamId: string,
  env: Record<string, string | undefined> = process.env,
  opts: { nurBesitz?: boolean } = {},
): AusruestenFehler | null {
  if (!gameState.teams.some((t) => t.teamId === teamId)) return "team_unbekannt";
  const regel = ausruestungRegelFuer(gameState, naechsterOffenerSpieltag(gameState), env);
  if (!regel.besitz || (!opts.nurBesitz && regel.wirkung !== "attribute")) return "wirkung_aus";
  if (einsatzlisteAbgegeben(gameState, teamId)) return "gesperrt";
  return null;
}

type Opts = { env?: Record<string, string | undefined>; ohnePruefung?: boolean; verlauf?: boolean };

/**
 * Teil anlegen: aus dem Lager oder von einem anderen Traeger (Umhaengen). Ist der Platz belegt, wird getauscht: das alte Teil geht ins
 * Lager. Hoechstens ein Teil je Familie am Spieler.
 */
export function legeAn(gameState: GameState, teamId: string, playerId: string, platz: number, teilId: string, opts: Opts = {}): AusruestenErgebnis {
  if (!opts.ohnePruefung) {
    const sperre = ausruestenGrund(gameState, teamId, opts.env ?? process.env);
    if (sperre) return fehler(gameState, sperre);
  }
  if (platz !== 0 && platz !== 1) return fehler(gameState, "platz_ungueltig");
  if (!imKader(gameState, teamId, playerId)) return fehler(gameState, "spieler_nicht_im_kader");
  const t = leseTeam(gameState, teamId);
  const imLager = t.lager.findIndex((p) => p.art === "teil" && p.teil.id === teilId);
  const traeger = traegerVon(t, teilId);
  if (imLager < 0 && !traeger) return fehler(gameState, "teil_unbekannt");
  if (traeger && traeger.playerId === playerId && traeger.platz === platz) return fehler(gameState, "schon_getragen");
  const teil: Teil =
    imLager >= 0 ? (t.lager[imLager] as Extract<TeamAusruestung["lager"][number], { art: "teil" }>).teil : getragenListe(t).find((x) => x.id === teilId)!;

  const hier = belegungVon(t, playerId);
  const hierTeile = teileVon(t, playerId);
  const verdraengt = hierTeile[platz] ?? null;
  const anderes = hierTeile[platz === 0 ? 1 : 0] ?? null;
  if (anderes && anderes.id !== teil.id && anderes.familie === teil.familie) return fehler(gameState, "familie_doppelt");

  if (traeger && traeger.playerId === playerId) {
    // Beide Faecher desselben Spielers: nur die Plaetze tauschen.
    const neueB: [string | null, string | null] = [...hier];
    neueB[traeger.platz] = verdraengt ? verdraengt.id : null;
    neueB[platz] = teil.id;
    return { ok: true, meldung: `${teil.name} umgesteckt.`, gameState: schreibeTeam(gameState, teamId, { ...t, belegung: mitBelegung(t, playerId, neueB) }) };
  }

  let lager = imLager >= 0 ? t.lager.filter((_, i) => i !== imLager) : t.lager;
  let getragen = getragenListe(t).filter((x) => x.id !== teil.id);
  let belegung: Belegung = { ...(t.belegung ?? {}) };
  if (traeger) {
    const b = belegungVon(t, traeger.playerId);
    b[traeger.platz] = null;
    belegung = mitBelegung({ ...t, belegung }, traeger.playerId, b);
  }
  if (verdraengt) {
    if (lager.length >= LAGER_PLAETZE) return fehler(gameState, "lager_voll");
    lager = [...lager, { art: "teil", teil: verdraengt }];
    getragen = getragen.filter((x) => x.id !== verdraengt.id);
  }
  getragen = [...getragen, teil];
  const neueB: [string | null, string | null] = [...hier];
  neueB[platz] = teil.id;
  belegung = mitBelegung({ ...t, belegung }, playerId, neueB);
  const spielerName = gameState.players.find((p) => p.id === playerId)?.name ?? playerId;
  const neu = mitVerlauf({ ...t, lager, getragen, belegung }, gameState.ausruestung?.spieltage ?? 0, `Ausgerüstet: ${teil.name} an ${spielerName}`, opts.verlauf === true);
  return { ok: true, meldung: `${teil.name} an ${spielerName} angelegt.`, gameState: schreibeTeam(gameState, teamId, neu) };
}

/** Teil ablegen: zurueck ins Lager (`lager_voll`, wenn kein Platz frei ist). */
export function legeAb(gameState: GameState, teamId: string, playerId: string, platz: number, opts: Opts = {}): AusruestenErgebnis {
  if (!opts.ohnePruefung) {
    const sperre = ausruestenGrund(gameState, teamId, opts.env ?? process.env, { nurBesitz: true });
    if (sperre) return fehler(gameState, sperre);
  }
  if (platz !== 0 && platz !== 1) return fehler(gameState, "platz_ungueltig");
  const t = leseTeam(gameState, teamId);
  const teil = teileVon(t, playerId)[platz];
  if (!teil) return fehler(gameState, "teil_unbekannt");
  if (t.lager.length >= LAGER_PLAETZE) return fehler(gameState, "lager_voll");
  const b = belegungVon(t, playerId);
  b[platz] = null;
  const neu: TeamAusruestung = {
    ...t,
    lager: [...t.lager, { art: "teil", teil }],
    getragen: getragenListe(t).filter((x) => x.id !== teil.id),
    belegung: mitBelegung(t, playerId, b),
  };
  return { ok: true, meldung: `${teil.name} abgelegt.`, gameState: schreibeTeam(gameState, teamId, neu) };
}

/** Ein getragenes Teil zerlegen (Teile-Zaehler). Gleiche Sperre wie beim Ablegen. */
export function zerlegeGetragenes(gameState: GameState, teamId: string, teilId: string, opts: Opts = {}): AusruestenErgebnis {
  const sperre = ausruestenGrund(gameState, teamId, opts.env ?? process.env, { nurBesitz: true });
  if (sperre) return fehler(gameState, sperre);
  const t = leseTeam(gameState, teamId);
  const tr = traegerVon(t, teilId);
  const teil = getragenListe(t).find((x) => x.id === teilId);
  if (!tr || !teil) return fehler(gameState, "teil_unbekannt");
  const b = belegungVon(t, tr.playerId);
  b[tr.platz] = null;
  const teile = STUFEN[teil.seltenheit].zerlegenTeile;
  let neu: TeamAusruestung = { ...t, teile: t.teile + teile, getragen: getragenListe(t).filter((x) => x.id !== teilId), belegung: mitBelegung(t, tr.playerId, b) };
  neu = mitVerlauf(neu, gameState.ausruestung?.spieltage ?? 0, `Zerlegt: ${teil.name} (+${teile} Teile)`, opts.verlauf === true);
  return { ok: true, meldung: `${teil.name} zerlegt: ${teile} Teile.`, gameState: schreibeTeam(gameState, teamId, neu) };
}

/**
 * AUFRAEUMEN (Entscheidung 5): wer nicht mehr im Kader seines Teams steht (Verkauf, Vertragsende, Entlassung), gibt seine Teile ab: ins
 * Lager des Teams, bei vollem Lager wird das Teil zerlegt (Teile-Zaehler, Meldung im Verlauf). Keine Bindung an den Spieler.
 * Rein und idempotent: ohne Waise dieselbe Referenz. Aufgerufen im Verkaufsweg, nach jedem Spieltag, beim Saisonwechsel, vor jeder Aktion.
 */
export function raeumeAusruestungAuf(gameState: GameState): GameState {
  const a = gameState.ausruestung;
  if (!a) return gameState;
  let aktuell = gameState;
  for (const [teamId, t0] of Object.entries(a.teams ?? {})) {
    if (!t0.belegung || Object.keys(t0.belegung).length === 0) continue;
    const waisen = Object.keys(t0.belegung).filter((pid) => !imKader(gameState, teamId, pid));
    if (waisen.length === 0) continue;
    let t = t0;
    const mensch = gameState.teams.find((x) => x.teamId === teamId)?.humanControlled === true;
    for (const pid of waisen) {
      const spielerName = gameState.players.find((p) => p.id === pid)?.name ?? pid;
      for (const id of t.belegung?.[pid] ?? []) {
        if (!id) continue;
        const teil = getragenListe(t).find((x) => x.id === id);
        if (!teil) continue;
        t = { ...t, getragen: getragenListe(t).filter((x) => x.id !== id) };
        if (t.lager.length < LAGER_PLAETZE) {
          t = mitVerlauf({ ...t, lager: [...t.lager, { art: "teil", teil }] }, a.spieltage, `${spielerName} geht: ${teil.name} liegt wieder im Lager`, mensch);
        } else {
          const n = STUFEN[teil.seltenheit].zerlegenTeile;
          t = mitVerlauf({ ...t, teile: t.teile + n }, a.spieltage, `${spielerName} geht, das Lager ist voll: ${teil.name} zerlegt (+${n} Teile)`, mensch);
        }
      }
      t = { ...t, belegung: mitBelegung(t, pid, [null, null]) };
    }
    aktuell = schreibeTeam(aktuell, teamId, t);
  }
  return aktuell;
}

/** Die aufgestellten Spieler je Disziplin des naechsten Spieltags: aus der Einsatzliste, sonst die besten nach Eignung (Prognose). */
/** `ausEinsatzliste`: die Spieler stehen wirklich in der Einsatzliste; sonst ist es nur die Prognose nach Eignung (die Anzeige sagt dann „voraussichtlich“). */
export function aufgestellteSpieler(gameState: GameState, teamId: string, matchdayId?: string | null): Array<{ disziplinId: string; spielerIds: string[]; ausEinsatzliste: boolean }> {
  const tag = matchdayId ?? naechsterOffenerSpieltag(gameState);
  if (!tag) return [];
  const spielerZuZeile = new Map((gameState.rosters ?? []).map((z) => [z.id, z.playerId] as const));
  const entwurf = (gameState.seasonState?.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.matchdayId === tag && d.seasonId === gameState.season.id);
  if (entwurf && entwurf.entries.length > 0) {
    const out = new Map<string, string[]>();
    for (const e of entwurf.entries) {
      const pid = e.activePlayerId ? spielerZuZeile.get(e.activePlayerId) ?? e.playerId : e.playerId;
      const liste = out.get(e.disciplineId) ?? [];
      if (!liste.includes(pid)) liste.push(pid);
      out.set(e.disciplineId, liste);
    }
    return [...out].map(([disziplinId, spielerIds]) => ({ disziplinId, spielerIds, ausEinsatzliste: true }));
  }
  let plan: ReturnType<typeof getSeasonDisciplineScheduleEntry> = null;
  try {
    plan = getSeasonDisciplineScheduleEntry(gameState, tag);
  } catch {
    plan = null;
  }
  if (!plan) return [];
  const kader = (gameState.rosters ?? [])
    .filter((r) => r.teamId === teamId)
    .map((r) => gameState.players.find((p) => p.id === r.playerId))
    .filter((p): p is NonNullable<typeof p> => !!p);
  const ergebnis: Array<{ disziplinId: string; spielerIds: string[]; ausEinsatzliste: boolean }> = [];
  for (const slot of [plan.discipline1, plan.discipline2]) {
    if (!slot?.disciplineId) continue;
    const k = Math.max(1, slot.playerCount ?? 1);
    const beste = [...kader]
      .sort((a, b) => (b.disciplineRatings?.[slot.disciplineId] ?? 0) - (a.disciplineRatings?.[slot.disciplineId] ?? 0) || a.id.localeCompare(b.id))
      .slice(0, k);
    ergebnis.push({ disziplinId: slot.disciplineId, spielerIds: beste.map((p) => p.id), ausEinsatzliste: false });
  }
  return ergebnis;
}

/**
 * AUTOMATISCH AUSRUESTEN (gierig, keine Suche ueber Kombinationen). Die EINE Funktion fuer den Knopf des Menschen, die KI und die
 * Halbautomatik: fuer die zwei Disziplinen des naechsten Spieltags wird wiederholt das Teil aus dem Lager an den aufgestellten Spieler
 * gelegt, bei dem es auf einem FREIEN Platz am meisten bringt (Summe der Aufschlaege ueber seine Disziplinen, mit Deckel und Regler),
 * ohne Teil derselben Familie. Schon Getragenes bleibt unberuehrt (der Mensch hat dort gesetzt). Abbruch, wenn nichts mehr mindestens
 * +0,05 bringt.
 */
export function automatischAusruesten(gameState: GameState, teamId: string, opts: Opts & { matchdayId?: string | null } = {}): AusruestenErgebnis {
  const env = opts.env ?? process.env;
  const tag = opts.matchdayId ?? naechsterOffenerSpieltag(gameState);
  if (!opts.ohnePruefung) {
    const sperre = ausruestenGrund(gameState, teamId, env);
    if (sperre) return fehler(gameState, sperre);
  }
  const regel = ausruestungRegelFuer(gameState, tag, env);
  const disziplinenVon = new Map<string, string[]>();
  for (const { disziplinId, spielerIds } of aufgestellteSpieler(gameState, teamId, tag)) {
    for (const pid of spielerIds) disziplinenVon.set(pid, [...(disziplinenVon.get(pid) ?? []), disziplinId]);
  }
  let aktuell = gameState;
  let angelegt = 0;
  for (let runde = 0; runde < 64; runde += 1) {
    const t = leseTeam(aktuell, teamId);
    const teile = t.lager.flatMap((p) => (p.art === "teil" ? [p.teil] : []));
    let beste: { gewinn: number; teil: Teil; pid: string; platz: Platz } | null = null;
    for (const [pid, disz] of [...disziplinenVon].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (!imKader(aktuell, teamId, pid)) continue;
      const getragen = teileVon(t, pid);
      const jetzt = getragen.filter((x): x is Teil => !!x);
      const summeJetzt = disz.reduce((s, d) => s + wirkungAusTeilen(jetzt, d, regel, false, matrixStandFuer(gameState)).eignungDelta, 0);
      for (const platz of [0, 1] as const) {
        if (getragen[platz]) continue;
        const anderes = getragen[platz === 0 ? 1 : 0];
        for (const teil of teile) {
          if (anderes && anderes.familie === teil.familie) continue;
          const mit = [...jetzt, teil];
          const gewinn = disz.reduce((s, d) => s + wirkungAusTeilen(mit, d, regel, false, matrixStandFuer(gameState)).eignungDelta, 0) - summeJetzt;
          if (gewinn < 0.05) continue;
          if (!beste || gewinn > beste.gewinn + 1e-9 || (Math.abs(gewinn - beste.gewinn) <= 1e-9 && teil.id < beste.teil.id)) beste = { gewinn, teil, pid, platz };
        }
      }
    }
    if (!beste) break;
    const r = legeAn(aktuell, teamId, beste.pid, beste.platz, beste.teil.id, { env, ohnePruefung: true, verlauf: opts.verlauf });
    if (!r.ok) break;
    aktuell = r.gameState;
    angelegt += 1;
  }
  if (angelegt === 0) return fehler(gameState, "nichts_zu_tun");
  return { ok: true, gameState: aktuell, meldung: angelegt === 1 ? "Ein Teil ausgerüstet." : `${angelegt} Teile ausgerüstet.` };
}
