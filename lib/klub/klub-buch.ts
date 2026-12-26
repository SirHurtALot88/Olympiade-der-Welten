/**
 * KLUB-BUCH: das Gedächtnis zwischen Spieler und Klub (Konzept 23.12., Stempel `klubVerhaeltnis`, `lib/resolve/klub-verhaeltnis.ts`).
 *
 * Gespeichert wird in `seasonState.klubBuch` nur dort, wo etwas passiert ist. Alle Zahlen stehen in `klub-regeln.ts`.
 *   - `bucheKlubMoral`       je Spieltag: Moral-Schnitt der laufenden Saison (für die Saisonbuchung)
 *   - `bucheKlubSaisonende`  einmal je Saison im Vertrags-Tick: Saison-Anlässe, Verblassen, Karriereende
 *   - `bucheKlubAbschiede`   Verkauf, Auflösung, Vertragsende, Transferliste (idempotent je Buchung)
 * Keine Wirkung auf Geld, Moral oder Wertung. Alles rein (neuer Stand zurück), browser-tauglich.
 */
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { extractSeasonNumber, getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import {
  KLUB_ANLASS,
  KLUB_ERSTER_KLUB_ALTER,
  KLUB_ERZRIVALE_AB,
  KLUB_LORE,
  KLUB_MORAL_UNZUFRIEDEN,
  KLUB_MORAL_WOLLTE_WEG,
  KLUB_MORAL_ZUFRIEDEN,
  KLUB_TAGEBUCH_SAISONS,
  KLUB_VERBLASSEN,
  KLUB_WUNSCH_MAX,
  type KlubAnlass,
} from "@/lib/klub/klub-regeln";
import { evaluatePromisedRoleAttendanceOutcome } from "@/lib/morale/player-morale-service";
import { klubVerhaeltnisAktivFuer } from "@/lib/resolve/klub-verhaeltnis";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";

/** Ein Tagebuch-Eintrag: Saison-Nummer, Anlass, Punkte (bei Lore abweichend von der Tabelle). */
export type KlubEintrag = [saison: number, anlass: KlubAnlass, punkte: number];

export type KlubPaar = {
  /** Fester Anteil (nach einem Abschied die Hälfte). */
  f: number;
  /** Verblassender Anteil; während der Spieler im Klub ist, sammelt sich hier alles. */
  b: number;
  /** Gebuchte Saisons im Klub. */
  s: number;
  /** Erste Saison im Klub. */
  von: number | null;
  /** Saison des letzten Abschieds; `null` = (wieder) im Klub. */
  weg: number | null;
  /** Wert unmittelbar beim Abschied. */
  abschied?: number | null;
  log: KlubEintrag[];
};

export type KlubMoralZaehler = { t: string; s: string; md: string; n: number; sum: number; l: number };

export type KlubBuch = {
  version: 1;
  paare: Record<string, Record<string, KlubPaar>>;
  /** Schon gebuchte Saisons (Idempotenz). */
  saisons: string[];
  /** Schon gebuchte Abschiede und Listen-Einträge (Idempotenz). */
  abschiede: string[];
  moral: Record<string, KlubMoralZaehler>;
};

export const leeresKlubBuch = (): KlubBuch => ({ version: 1, paare: {}, saisons: [], abschiede: [], moral: {} });

export function klubBuchVon(gameState: { seasonState?: { klubBuch?: KlubBuch | null } | null } | null | undefined): KlubBuch | null {
  return gameState?.seasonState?.klubBuch ?? null;
}

const begrenzt = (x: number) => Math.max(-100, Math.min(100, x));
const zehntel = (x: number) => Math.round(x * 10) / 10;

export function klubWert(paar: Pick<KlubPaar, "f" | "b"> | null | undefined): number {
  return paar ? Math.round(begrenzt(paar.f + paar.b)) : 0;
}

export function loreFuer(playerId: string, teamId: string) {
  return KLUB_LORE.find((l) => l.playerId === playerId && l.teamId === teamId) ?? null;
}

/** Neues Paar; mit Startwert aus der Lore-Liste, falls es einen gibt. */
export function neuesPaar(playerId: string, teamId: string, saison: number): KlubPaar {
  const lore = loreFuer(playerId, teamId);
  return { f: 0, b: lore?.wert ?? 0, s: 0, von: null, weg: null, log: lore ? [[saison, "lore", lore.wert]] : [] };
}

/** Punkte auf den verblassenden Anteil, Gesamtwert bleibt in -100..+100. */
function addiere(paar: KlubPaar, punkte: number): void {
  paar.b = zehntel(begrenzt(paar.f + paar.b + punkte) - paar.f);
}

function kuerzeTagebuch(paar: KlubPaar, saison: number): void {
  paar.log = paar.log.filter(([s, a]) => a === "lore" || s > saison - KLUB_TAGEBUCH_SAISONS);
}

function eintragen(paar: KlubPaar, saison: number, anlaesse: ReadonlyArray<KlubAnlass>): void {
  for (const anlass of anlaesse) {
    const punkte = KLUB_ANLASS[anlass].punkte;
    paar.log.push([saison, anlass, punkte]);
    addiere(paar, punkte);
  }
}

/** Abschied: Punkte drauf, dann die Hälfte fest und die Hälfte verblassend. */
export function bucheAbschiedAufPaar(paar: KlubPaar, saison: number, anlaesse: ReadonlyArray<KlubAnlass>): void {
  eintragen(paar, saison, anlaesse);
  const wert = begrenzt(paar.f + paar.b);
  paar.f = zehntel(wert / 2);
  paar.b = zehntel(wert - paar.f);
  paar.weg = saison;
  paar.abschied = Math.round(wert);
}

function kopie(buch: KlubBuch): KlubBuch {
  return JSON.parse(JSON.stringify(buch)) as KlubBuch;
}

function mitBuch(gameState: GameState, buch: KlubBuch): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, klubBuch: buch } };
}

function paarHolen(buch: KlubBuch, playerId: string, teamId: string, saison: number): KlubPaar {
  const jeKlub = (buch.paare[playerId] ??= {});
  return (jeKlub[teamId] ??= neuesPaar(playerId, teamId, saison));
}

const moralRecord = (gameState: GameState, playerId: string, teamId: string) =>
  (gameState.playerMoraleState ?? []).find((m) => m.playerId === playerId && m.teamId === teamId) ?? null;

/** Je Spieltag (nach der Moral): Schnitt der laufenden Saison mitzählen. Idempotent je Spieltag. */
export function bucheKlubMoral(gameState: GameState, matchdayId: string): GameState {
  if (!klubVerhaeltnisAktivFuer(gameState, matchdayId)) return gameState;
  const alt = klubBuchVon(gameState) ?? leeresKlubBuch();
  const moral = new Map((gameState.playerMoraleState ?? []).map((m) => [`${m.playerId}|${m.teamId}`, m.morale] as const));
  const neu: KlubBuch["moral"] = {};
  const saisonId = gameState.season.id;
  for (const eintrag of gameState.rosters) {
    const wert = moral.get(`${eintrag.playerId}|${eintrag.teamId}`);
    const vorher = alt.moral[eintrag.playerId];
    const weiter = vorher && vorher.t === eintrag.teamId && vorher.s === saisonId ? vorher : null;
    if (wert == null || weiter?.md === matchdayId) {
      if (weiter) neu[eintrag.playerId] = weiter;
      continue;
    }
    neu[eintrag.playerId] = { t: eintrag.teamId, s: saisonId, md: matchdayId, n: (weiter?.n ?? 0) + 1, sum: zehntel((weiter?.sum ?? 0) + wert), l: Math.round(wert) };
  }
  return mitBuch(gameState, { ...alt, moral: neu });
}

/** Moral-Schnitt der laufenden Saison (Zähler, sonst der heutige Wert). */
export function moralSchnittFuer(gameState: GameState, playerId: string, teamId: string): number | null {
  const z = klubBuchVon(gameState)?.moral[playerId];
  if (z && z.t === teamId && z.s === gameState.season.id && z.n > 0) return Math.round(z.sum / z.n);
  const wert = moralRecord(gameState, playerId, teamId)?.morale;
  return wert == null ? null : Math.round(wert);
}

export function moralAnlass(schnitt: number | null): KlubAnlass | null {
  if (schnitt == null) return null;
  if (schnitt >= 70) return "moral_hoch";
  if (schnitt >= 55) return "moral_gut";
  if (schnitt < 25) return "moral_sehr_tief";
  if (schnitt < 40) return "moral_tief";
  return null;
}

/**
 * Die Anlässe EINER Saison für Spieler und Klub. `endstand` = Saisonende (Buchung); sonst Vorschau auf die laufende Saison: was noch nicht feststehen kann
 * (Titel, Auf- und Abstieg, eine noch erfüllbare Rollenzusage) fehlt dort.
 */
export function saisonAnlaesse(gameState: GameState, playerId: string, teamId: string, endstand: boolean): KlubAnlass[] {
  const saisonId = gameState.season.id;
  const s = gameState.seasonState;
  const anlaesse: KlubAnlass[] = ["saison"];
  const moral = moralAnlass(moralSchnittFuer(gameState, playerId, teamId));
  if (moral) anlaesse.push(moral);

  const kader = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  if (kader?.promisedRole) {
    const ergebnis = evaluatePromisedRoleAttendanceOutcome(gameState, playerId, kader.promisedRole)?.outcome;
    if (ergebnis === "exceeded") anlaesse.push("rolle_uebertroffen");
    else if (ergebnis === "fulfilled") anlaesse.push("rolle_gehalten");
    else if (ergebnis === "broken" && endstand) anlaesse.push("rolle_gebrochen");
  }
  for (const eintrag of ereignisEintraege(gameState)) {
    const z = eintrag.zusage;
    if (!z || z.spielerId !== playerId || eintrag.teamId !== teamId || eintrag.seasonId !== saisonId) continue;
    // Die Merkliste aus einem Kabinen-Brief ist kein Wort.
    if (z.kabine?.art === "holen" && z.kabine.ziel === "angebot") continue;
    if (z.status === "gehalten") anlaesse.push("brief_gehalten");
    else if (z.status === "gebrochen") anlaesse.push("brief_gebrochen");
  }
  const wuensche = (gameState.playerDemands ?? []).filter((d) => d.seasonId === saisonId && d.teamId === teamId && d.playerId === playerId);
  for (let i = 0; i < Math.min(KLUB_WUNSCH_MAX, wuensche.filter((d) => d.status === "fulfilled").length); i += 1) anlaesse.push("wunsch_erfuellt");
  if (endstand) {
    for (let i = 0; i < Math.min(KLUB_WUNSCH_MAX, wuensche.filter((d) => d.status === "failed").length); i += 1) anlaesse.push("wunsch_verfehlt");
    const stand = (s.seasonSnapshots ?? []).find((snap) => snap.seasonId === saisonId)?.finalStandings.find((t) => t.teamId === teamId);
    if (stand?.isGold) anlaesse.push("meister");
    const liga = (s.leagueMovementLogs ?? []).find((log) => log.seasonId === saisonId);
    if (liga?.promotedTeamIds.includes(teamId)) anlaesse.push("aufstieg");
    if (liga?.relegatedTeamIds.includes(teamId)) anlaesse.push("abstieg");
  }
  if ((gameState.teamCaptains ?? []).some((c) => c.seasonId === saisonId && c.teamId === teamId && c.playerId === playerId)) anlaesse.push("kapitaen");
  if ((s.contractEvents ?? []).some((e) => e.seasonId === saisonId && e.teamId === teamId && e.playerId === playerId && e.eventType === "contract_renewed")) anlaesse.push("verlaengert");
  if ((s.gescheiterteVerlaengerungen ?? []).some((e) => e.seasonId === saisonId && e.teamId === teamId && e.playerId === playerId)) anlaesse.push("verhandlung_geplatzt");
  return anlaesse;
}

function istErsterKlub(gameState: GameState, buch: KlubBuch, playerId: string, teamId: string): boolean {
  if (Object.entries(buch.paare[playerId] ?? {}).some(([klub, p]) => klub !== teamId && (p.s > 0 || p.weg != null))) return false;
  if ((buch.paare[playerId]?.[teamId]?.s ?? 0) > 0) return false;
  const alter = alterVonSpieler(gameState, playerId);
  return alter != null && alter <= KLUB_ERSTER_KLUB_ALTER;
}

/**
 * Einmal je Saison, im Vertrags-Tick. `vorher` = Stand VOR dem Tick (Kader noch vollständig, laufende Saison), `nachher` = Stand danach (bekommt das Buch).
 * Karriereenden sind vor dem Tick schon aus dem Kader; sie kommen aus den Vertrags-Ereignissen dazu.
 */
export function bucheKlubSaisonende(vorher: GameState, nachher: GameState): GameState {
  if (!klubVerhaeltnisAktivFuer(vorher)) return nachher;
  const saisonId = vorher.season.id;
  const saison = getCurrentSeasonNumber(vorher) ?? 1;
  const alt = klubBuchVon(vorher) ?? leeresKlubBuch();
  if (alt.saisons.includes(saisonId)) return nachher;
  const buch = kopie(alt);

  const karriereEnden = (vorher.seasonState.contractEvents ?? []).filter((e) => e.seasonId === saisonId && e.decisionReason === "karriere_ende");
  const dabei = [
    ...vorher.rosters.map((r) => ({ playerId: r.playerId, teamId: r.teamId })),
    ...karriereEnden.map((e) => ({ playerId: e.playerId, teamId: e.teamId })),
  ];
  const imKlub = new Set<string>();
  for (const { playerId, teamId } of dabei) {
    const schluessel = `${playerId}|${teamId}`;
    if (imKlub.has(schluessel)) continue;
    imKlub.add(schluessel);
    const erster = istErsterKlub(vorher, buch, playerId, teamId);
    const paar = paarHolen(buch, playerId, teamId, saison);
    paar.weg = null;
    paar.abschied = null;
    const anlaesse = saisonAnlaesse(vorher, playerId, teamId, true);
    if (erster) anlaesse.push("erster_klub");
    eintragen(paar, saison, anlaesse);
    paar.s += 1;
    paar.von ??= saison;
    kuerzeTagebuch(paar, saison);
  }

  // Verblassen: nur bei Klubs, in denen der Spieler nicht (mehr) ist, und nicht schon in der Saison des Abschieds.
  for (const [playerId, jeKlub] of Object.entries(buch.paare)) {
    for (const [teamId, paar] of Object.entries(jeKlub)) {
      if (imKlub.has(`${playerId}|${teamId}`) || paar.weg == null || paar.weg >= saison) continue;
      paar.b = zehntel(paar.b * KLUB_VERBLASSEN);
    }
  }

  for (const e of karriereEnden) bucheAbschiedAufPaar(paarHolen(buch, e.playerId, e.teamId, saison), saison, ["ab_karriereende"]);
  buch.saisons.push(saisonId);
  return mitBuch(nachher, buch);
}

type Lage = { moral: number | null; absicht: string | null };

function lageBeimAbschied(quellen: GameState[], playerId: string, teamId: string): Lage {
  for (const quelle of quellen) {
    const record = moralRecord(quelle, playerId, teamId);
    const zaehler = klubBuchVon(quelle)?.moral[playerId];
    const moral = record?.morale ?? (zaehler && zaehler.t === teamId ? zaehler.l : null);
    if (moral != null) return { moral: Math.round(moral), absicht: record?.contractIntent ?? null };
  }
  return { moral: null, absicht: null };
}

const WILL_WEG = new Set(["considering_exit", "refuses_extension"]);
const zufrieden = (l: Lage) => l.moral != null && l.moral >= KLUB_MORAL_ZUFRIEDEN && !WILL_WEG.has(l.absicht ?? "");
const wollteWeg = (l: Lage) => (l.moral != null && l.moral < KLUB_MORAL_WOLLTE_WEG) || WILL_WEG.has(l.absicht ?? "");

function groessererKlub(gameState: GameState, von: string, nach: string): boolean {
  const liga = gameState.seasonState.leagueByTeamId;
  if (liga?.[von] && liga[nach] && liga[von] !== liga[nach]) return liga[nach] === "liga1";
  const rang = (id: string) => gameState.seasonState.standings?.[id]?.rank ?? null;
  const a = rang(von);
  const b = rang(nach);
  return a != null && b != null && b < a;
}

/** Wie ging er? Die Anlässe eines Abschieds aus der Buchung und der Lage davor. */
export function abschiedAnlaesse(gameState: GameState, eintrag: TransferHistoryEntry, lage: Lage): KlubAnlass[] {
  const teamId = eintrag.fromTeamId!;
  const aufgeloest = eintrag.aufloesung === true || String(eintrag.source ?? "").includes("dissolution");
  const anlaesse: KlubAnlass[] = [];
  if (aufgeloest) {
    anlaesse.push((eintrag.buyoutCost ?? 0) > 0 ? "ab_aufgeloest_abfindung" : "ab_aufgeloest_ohne");
  } else if (eintrag.transferType === "contract_exit") {
    const versucht = (gameState.seasonState.gescheiterteVerlaengerungen ?? []).some((e) => e.seasonId === eintrag.seasonId && e.teamId === teamId && e.playerId === eintrag.playerId);
    anlaesse.push(!versucht && zufrieden(lage) && eintrag.source !== "vorvertrag" ? "ab_nicht_verlaengert" : "ab_ausgelaufen");
  } else if (wollteWeg(lage)) {
    anlaesse.push("ab_durfte_gehen");
  } else if (zufrieden(lage)) {
    anlaesse.push("ab_verkauft_zufrieden");
  } else {
    const kauf = (gameState.transferHistory ?? []).find((t) => t.transferType === "buy" && t.playerId === eintrag.playerId && t.seasonId === eintrag.seasonId && t.fromTeamId === teamId);
    const ziel = eintrag.toTeamId ?? kauf?.toTeamId ?? null;
    anlaesse.push(ziel && kauf && kauf.salary > eintrag.salary && groessererKlub(gameState, teamId, ziel) ? "ab_groesserer_klub" : "ab_neutral");
  }
  if (eintrag.transferType === "sell" && eintrag.toTeamId && (getTeamRelationship(teamId, eintrag.toTeamId)?.value ?? 0) <= KLUB_ERZRIVALE_AB) anlaesse.push("ab_erzrivale");
  if (lage.moral != null && lage.moral < KLUB_MORAL_UNZUFRIEDEN) anlaesse.push("ab_unzufrieden");
  return anlaesse;
}

export const istAbschied = (e: TransferHistoryEntry) => (e.transferType === "sell" || e.transferType === "contract_exit") && Boolean(e.fromTeamId) && e.fromTeamId !== e.toTeamId;

/**
 * Alle noch nicht gebuchten Abschiede und Listen-Einträge buchen. `davor` liefert die Moral, falls der Stand sie nicht mehr kennt (Vertrags-Tick).
 * Ein Wert entsteht nur bei Klubs dieser Welt (kein Auslandsklub als abgebender Klub). Idempotent, ohne Neues dieselbe Referenz.
 */
export function bucheKlubAbschiede(gameState: GameState, davor?: GameState): GameState {
  if (!klubVerhaeltnisAktivFuer(gameState)) return gameState;
  const alt = klubBuchVon(gameState) ?? leeresKlubBuch();
  const gebucht = new Set(alt.abschiede);
  const klubs = new Set(gameState.teams.map((t) => t.teamId));
  const quellen = davor ? [davor, gameState] : [gameState];

  const offen = (gameState.transferHistory ?? [])
    .filter((e) => !gebucht.has(e.id) && istAbschied(e) && klubs.has(e.fromTeamId!))
    .sort((a, b) => String(a.happenedAt).localeCompare(String(b.happenedAt)));
  const liste = (gameState.seasonState.transferliste ?? [])
    .map((e) => ({ ...e, schluessel: `liste:${e.seasonId}:${e.teamId}:${e.playerId}` }))
    .filter((e) => !gebucht.has(e.schluessel) && klubs.has(e.teamId));
  if (offen.length === 0 && liste.length === 0) return gameState;

  const buch = kopie(alt);
  const jetzt = getCurrentSeasonNumber(gameState) ?? 1;
  for (const eintrag of liste) {
    buch.abschiede.push(eintrag.schluessel);
    if (!zufrieden(lageBeimAbschied(quellen, eintrag.playerId, eintrag.teamId))) continue;
    const saison = extractSeasonNumber({ seasonId: eintrag.seasonId }) ?? jetzt;
    eintragen(paarHolen(buch, eintrag.playerId, eintrag.teamId, saison), saison, ["liste"]);
  }
  for (const eintrag of offen) {
    buch.abschiede.push(eintrag.id);
    const saison = extractSeasonNumber({ seasonId: eintrag.seasonId }) ?? jetzt;
    const paar = paarHolen(buch, eintrag.playerId, eintrag.fromTeamId!, saison);
    // Zwei Buchungen desselben Abgangs (z. B. Vorvertrag) zählen einmal.
    if (paar.weg === saison) continue;
    paar.von ??= saison;
    bucheAbschiedAufPaar(paar, saison, abschiedAnlaesse(gameState, eintrag, lageBeimAbschied(quellen, eintrag.playerId, eintrag.fromTeamId!)));
  }
  return mitBuch(gameState, buch);
}
