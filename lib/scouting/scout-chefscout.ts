/**
 * CHEFSCOUT, KI-AUFTRÄGE UND GERÜCHTE (Scouting-Aufträge PR 3 und 4, 13.12.; docs/design/scouting-auftraege-chefscout-13-12.md).
 *
 * Chris, 13.12.: Der Chefscout (bei der KI: die KI selbst) ist Standard und füllt freie Plätze nach Bedarf. Legt der Mensch selbst einen
 * Auftrag an, überschreibt er die KI (`legeScoutAuftragAn` verdrängt den jüngsten automatischen Auftrag); endet sein Auftrag, übernimmt die
 * Automatik wieder. KI-Teams vergeben dieselben Aufträge mit demselben Nebel, denselben Plätzen und demselben Tempo wie der Mensch.
 *
 * EINE BEDARFSRECHNUNG: der Bedarf kommt aus `buildOrganicDraftFrame` + `buildStepTeamState` (`disciplineNeeds`), derselben Rechnung, mit der
 * die KI kauft und ihre Merkliste füllt (`ki-merkliste.ts`). Hier gibt es keine zweite Heuristik. Der Kern (`scout-auftraege.ts`) liest nur
 * das Ergebnis aus `stand.bedarf` und importiert die schwere Rechnung nie.
 *
 * ABLAUF JE SPIELTAG (`fuehreScoutAuftraegeMitChefscout`, gerufen von `advanceScoutIntelTick`, auch für abwesende Menschen):
 *   1. Bedarf rechnen (nur für Teams, die ihn brauchen: Automatik an oder ein Bedarfs-Auftrag) und im Stand ablegen.
 *   2. Filter der automatischen Bedarfs-Aufträge nachziehen (Marktwert höchstens Freigabe des Vorstands bzw. Kasse, Gehalt höchstens der
 *      teuerste eigene Spieler) und freie Plätze mit Bedarfs-Aufträgen füllen (Quelle „chefscout“ bzw. „ki“).
 *   3. Der Kern lässt alle Aufträge laufen (Gebühr, Reifen, Sichtung).
 *   4. Auto-Wunschliste (nur Menschen, Standard an): der beste neue Fund je Auftrag kommt ans Ende der Wunschliste.
 *   5. Gerüchte: höchstens zwei Teams je Spieltag lassen ihren Suchbereich in die Liga-News durchsickern (Bereich, nie Filter, nie Funde;
 *      für alle Teams gleich, per Hash gewählt, kein Zufall).
 * Eine Störung in Schritt 1, 2, 4 oder 5 darf den Spieltag nie aufhalten: sie wird gewarnt und übersprungen.
 *
 * NIE hart ein Team: alles läuft über `gameState.teams`, Besitz nur über die Steuerung (`controlMode`), Delegation über `isBereichDelegiert`.
 */
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { buildOrganicDraftFrame } from "@/lib/ai/organic-squad/draft-adapter";
import { LORE_MARKT, loreMarktAktiv, loreMarktPassung } from "@/lib/ai/organic-squad/draft-story";
import { buildStepTeamState, createOrganicPlanStepState } from "@/lib/ai/organic-squad/draft-builder";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import type {
  GameState,
  Player,
  ScoutAuftrag,
  ScoutAuftragBereich,
  ScoutAuftragQuelle,
  ScoutAuftragTeamStand,
  ScoutBedarf,
  ScoutGeruecht,
  ScoutStaerkeStufe,
  TransferWishlistEntry,
} from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import {
  fuehreScoutAuftraegeAus,
  legeScoutAuftragAn,
  loeseScoutBereichAuf,
  scoutAuftraegeAktivFuer,
  scoutAuftragPlaetze,
  scoutChefscoutPlaetze,
  scoutAuftragStand,
  scoutSpieltagSchluessel,
  setzeScoutAuftragStand,
} from "@/lib/scouting/scout-auftraege";
import { getNextWishlistPriorityRank } from "@/lib/scouting/scouting-wishlist-slots";
import { syncWishlistToScoutingWatchlist } from "@/lib/scouting/scouting-watchlist-service";

/** Wie viele Lücken der Bedarf höchstens führt (mehr Plätze als vier gibt es nie). */
export const SCOUT_BEDARF_MAX = 6;
/** Eine Lücke bleibt im Bedarf, solange sie unter den besten so vielen liegt (gegen Hin-und-her-Wandern des Auftrags). */
export const SCOUT_BEDARF_HYSTERESE = 4;
/** Höchstens so viele Einträge der Auto-Wunschliste je Team (die Liste selbst ist unbegrenzt, aber nicht zuspammen). */
export const SCOUT_AUTO_WUNSCH_MAX = 8;
/** Höchstens so viele Gerüchte je Spieltag liga-weit, und so viele Spieltage Pause je Team. */
export const SCOUT_GERUECHTE_JE_SPIELTAG = 2;
export const SCOUT_GERUCHT_PAUSE = 6;
/** So viele Gerüchte bleiben im Spielstand (die ältesten fallen weg). */
export const SCOUT_GERUECHTE_MAX = 24;

// ---------------------------------------------------------------------------------------------------------------------------------
// Wer ist KI, wer hat die Automatik an
// ---------------------------------------------------------------------------------------------------------------------------------

/** Wie `istKiTeam` in `ki-merkliste.ts` (hier nachgebaut, um keinen Importkreis mit dem Scouting-Dienst zu öffnen). */
function istKiGefuehrt(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  if (!team) return false;
  const modus = getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai");
  return modus === "ai";
}

/** Die Automatik eines Teams: KI-Teams immer, Menschen nach Schalter; sind „Käufe, Verkäufe und Verträge“ an die KI delegiert, ist sie immer an. */
export function chefscoutAktiv(gameState: GameState, teamId: string, stand: ScoutAuftragTeamStand = scoutAuftragStand(gameState, teamId)): boolean {
  if (istKiGefuehrt(gameState, teamId)) return true;
  // Scout-Plan (22.12.): wer selbst spielt, legt seine Profile selbst an (keine vorgefertigten). Ohne Profil sieht sich der Scout allgemein um.
  if (stand.chefscout && !scoutKraftAktivFuer(gameState)) return true;
  return isBereichDelegiert(getTeamControlSettings(gameState, teamId), "transfers");
}

function quelleFuer(gameState: GameState, teamId: string): ScoutAuftragQuelle {
  return istKiGefuehrt(gameState, teamId) ? "ki" : "chefscout";
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Bedarf
// ---------------------------------------------------------------------------------------------------------------------------------

function rundeBetrag(wert: number): number {
  return Math.round(wert * 10) / 10;
}

/**
 * Der Bedarf eines Teams, gerechnet wie beim KI-Kauf. `vorher` sorgt für Ruhe: eine Lücke behält ihren Platz, solange sie unter den
 * besten `SCOUT_BEDARF_HYSTERESE` liegt, denn wandert der Bedarf eines Auftrags, fängt dessen Fundliste neu an.
 * Gibt `null` zurück, wenn das Team fehlt oder die Rechnung nichts liefert.
 */
export function berechneScoutBedarf(gameState: GameState, teamId: string, schluessel: string, vorher?: ScoutBedarf | null): ScoutBedarf | null {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  if (!team) return null;
  const eigene = new Set((gameState.rosters ?? []).filter((e) => e.teamId === teamId).map((e) => e.playerId));
  const startkader: Player[] = gameState.players.filter((p) => eigene.has(p.id));
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId);
  // Keine Kandidaten: es geht nur um Kader, Kasse und Vorstand. Dieselbe Rechnung wie `berechneKiMerklisteFuerTeam`.
  const frame = buildOrganicDraftFrame({ gameState, team, identity, startingSquad: startkader, candidates: [], draftSeed: null });
  const zustand = buildStepTeamState(frame.planInput, createOrganicPlanStepState(frame.planInput));
  const rangliste = [...zustand.disciplineNeeds].sort(
    (a, b) => b.needWeight - a.needWeight || a.coveredCount - b.coveredCount || (a.disciplineId < b.disciplineId ? -1 : 1),
  );
  if (rangliste.length === 0) return null;
  const nachId = new Map(rangliste.map((n) => [n.disciplineId, n] as const));
  const spitze = new Set(rangliste.slice(0, SCOUT_BEDARF_HYSTERESE).map((n) => n.disciplineId));
  const plaetze: Array<string | null> = Array.from({ length: SCOUT_BEDARF_MAX }, (_, i) => {
    const alt = vorher?.disziplinen[i]?.disziplinId;
    return alt && spitze.has(alt) ? alt : null;
  });
  const benutzt = new Set(plaetze.filter((id): id is string => id != null));
  const frei = rangliste.filter((n) => !benutzt.has(n.disciplineId));
  for (let i = 0; i < plaetze.length; i += 1) {
    if (plaetze[i] != null) continue;
    const naechste = frei.shift();
    plaetze[i] = naechste?.disciplineId ?? null;
  }
  const disziplinen = plaetze
    .filter((id): id is string => id != null)
    .map((id) => {
      const need = nachId.get(id)!;
      // Wer in der Disziplin keinen einzigen soliden Spieler hat, sucht „solide“ (ab 55), sonst „stark“ (ab 65).
      const stufe: ScoutStaerkeStufe = need.coveredCount === 0 ? "solide" : "stark";
      return { disziplinId: id, stufe, abgedeckt: need.coveredCount };
    });
  // Marktwert-Grenze: die Freigabe des Vorstands, mindestens aber die halbe Kasse (der Scout sucht für das nächste Transferfenster, und die
  // Freigabe wächst mit dem Kassensturz); nie über der Kasse. Gemessen am Abbild 13.12.: die Freigabe allein lag mitten in der Saison bei 0 bis 7 C
  // und ließ kaum ein Suchfeld übrig (Markt im Mittel 26 C).
  const kasse = Math.max(0, frame.planInput.economy.cash);
  const grenze = Math.min(kasse, Math.max(frame.planInput.economy.feeCap ?? kasse, kasse * 0.5));
  const vertraege = new Map(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => [r.playerId, r.salary] as const));
  const eigeneGehaelter = startkader.map((p) => vertraege.get(p.id) ?? grundGehaltFuer(gameState, p) ?? 0);
  return {
    schluessel,
    disziplinen,
    marktwertBis: Number.isFinite(grenze) ? Math.max(0, rundeBetrag(grenze)) : null,
    gehaltBis: eigeneGehaelter.length > 0 ? Math.max(...eigeneGehaelter) : null,
  };
}

function hatBedarfsAuftrag(stand: ScoutAuftragTeamStand): boolean {
  return stand.auftraege.some((a) => a.bereich.art === "bedarf");
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Chefscout und KI: Bedarf schreiben, Filter nachziehen, freie Plätze füllen
// ---------------------------------------------------------------------------------------------------------------------------------

function bedarfFilter(bedarf: ScoutBedarf) {
  return { marktwertBis: bedarf.marktwertBis, gehaltBis: bedarf.gehaltBis, auchAndereTeams: false };
}

/**
 * `bedarfStand`: der Stand, auf dem der Bedarf gerechnet wird. Die Vorbereitung eines Teams ändert nur dessen eigene Aufträge; rechnen alle
 * Teams auf demselben Stand-Objekt, werden die ligaweiten Ableitungen (Tabellenplatz im Vorstandsbudget) einmal statt je Team gerechnet.
 */
function bereiteTeamVor(gameState: GameState, teamId: string, schluessel: string, jetzt: string, bedarfStand: GameState = gameState): GameState {
  const stand = scoutAuftragStand(gameState, teamId);
  if (stand.letzterSpieltag === schluessel) return gameState;
  if (!scoutAuftraegeAktivFuer(gameState)) return gameState;
  const auto = chefscoutAktiv(gameState, teamId, stand);
  const frei = scoutChefscoutPlaetze(gameState, teamId) - stand.auftraege.length;
  const braucht = (auto && frei > 0) || hatBedarfsAuftrag(stand);
  if (!braucht) return gameState;

  const bedarf = berechneScoutBedarf(bedarfStand, teamId, schluessel, stand.bedarf);
  if (!bedarf) return gameState;
  // Filter der automatischen Bedarfs-Aufträge nachziehen (die Kasse und die Freigabe des Vorstands ändern sich).
  let aktuell: ScoutAuftragTeamStand = {
    ...stand,
    bedarf,
    auftraege: stand.auftraege.map((a) => (a.bereich.art === "bedarf" && a.quelle !== "mensch" ? { ...a, filter: { ...a.filter, ...bedarfFilter(bedarf) } } : a)),
  };
  let next = setzeScoutAuftragStand(gameState, teamId, aktuell);
  if (!auto) return next;

  // Freie Plätze füllen: je Platz ein Bedarfs-Auftrag; der k-te nimmt die k-te Lücke (`loeseScoutBereichAuf`).
  const quelle = quelleFuer(gameState, teamId);
  for (let i = 0; i < frei; i += 1) {
    const belegt = aktuell.auftraege.filter((a) => a.bereich.art === "bedarf" && !a.pausiert).length;
    if (belegt >= bedarf.disziplinen.length) break;
    const ergebnis = legeScoutAuftragAn(next, teamId, { quelle, bereich: { art: "bedarf" }, filter: bedarfFilter(bedarf) }, jetzt);
    if (!ergebnis.ok) break;
    next = ergebnis.gameState;
    aktuell = scoutAuftragStand(next, teamId);
  }
  return next;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Auto-Wunschliste
// ---------------------------------------------------------------------------------------------------------------------------------

function wunschEintrag(gameState: GameState, teamId: string, player: Player, auftrag: ScoutAuftrag, schluessel: string, jetzt: string): TransferWishlistEntry {
  return {
    id: `scout-wunsch-${teamId}-${player.id}`,
    saveId: "scout-auftraege",
    seasonId: gameState.season.id,
    playerId: player.id,
    playerName: player.name,
    className: player.className,
    race: player.race,
    marketValue: player.marketValue ?? null,
    salary: grundGehaltFuer(gameState, player),
    bracket: null,
    pow: player.coreStats?.pow ?? null,
    spe: player.coreStats?.spe ?? null,
    men: player.coreStats?.men ?? null,
    soc: player.coreStats?.soc ?? null,
    teamId,
    createdAt: jetzt,
    priorityRank: getNextWishlistPriorityRank(gameState, teamId),
    autoScout: { auftragId: auftrag.id, seit: schluessel },
  };
}

/**
 * Der beste NEUE Fund jedes laufenden Auftrags kommt ans Ende der Wunschliste, wenn er unter den besten drei der Fundliste steht, noch nicht
 * auf der Liste ist und das Team noch Platz in seinem Kontingent hat (`SCOUT_AUTO_WUNSCH_MAX`). Dort wird er über die Scouting-Plätze der
 * Wunschliste voll aufgedeckt. Nur menschliche Teams: die KI führt ihre Merkliste selbst nach Kaufnutzen (`ki-merkliste.ts`).
 */
function legeAutoWunschlisteAn(gameState: GameState, teamId: string, schluessel: string, jetzt: string): GameState {
  const stand = scoutAuftragStand(gameState, teamId);
  if (stand.autoWunschliste === false || istKiGefuehrt(gameState, teamId)) return gameState;
  const spielerNach = new Map(gameState.players.map((p) => [p.id, p] as const));
  let next = gameState;
  for (const auftrag of stand.auftraege) {
    if (auftrag.letzterLauf?.schluessel !== schluessel || auftrag.letzterLauf.ruhte) continue;
    const eintraege = next.seasonState.transferWishlist ?? [];
    const meine = eintraege.filter((e) => e.teamId === teamId && !e.ki);
    if (meine.filter((e) => e.autoScout).length >= SCOUT_AUTO_WUNSCH_MAX) break;
    const bekannt = new Set(meine.map((e) => e.playerId));
    const spitze = auftrag.funde.slice(0, 3);
    const neu = spitze.find((fund) => fund.seit === schluessel && !bekannt.has(fund.playerId));
    const player = neu ? spielerNach.get(neu.playerId) : undefined;
    if (!player) continue;
    next = {
      ...next,
      seasonState: { ...next.seasonState, transferWishlist: [...eintraege, wunschEintrag(next, teamId, player, auftrag, schluessel, jetzt)] },
    };
    next = syncWishlistToScoutingWatchlist(next, teamId);
  }
  return next;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Gerüchte
// ---------------------------------------------------------------------------------------------------------------------------------

function fnv(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Was vom Suchbereich nach außen dringt: nur Art und Wert, nie Schwelle, Stärke, Filter oder Funde. */
function geruchtVon(bereich: ScoutAuftragBereich | null): { art: ScoutGeruecht["art"]; wert: string } | null {
  if (!bereich) return null;
  switch (bereich.art) {
    case "achse": return { art: "achse", wert: bereich.achse };
    case "disziplin": return { art: "disziplin", wert: bereich.disziplinId };
    case "klasse": return { art: "klasse", wert: bereich.className };
    case "rasse": return { art: "rasse", wert: bereich.race };
    case "rolle": return { art: "rolle", wert: bereich.rolle };
    default: return null;
  }
}

function spieltagNummer(gameState: GameState, matchdayId?: string | null): number {
  const index = matchdayId ? (gameState.season.matchdayIds ?? []).indexOf(matchdayId) : -1;
  return index >= 0 ? index + 1 : gameState.season.currentMatchday ?? 0;
}

/**
 * Höchstens `SCOUT_GERUECHTE_JE_SPIELTAG` Teams je Spieltag, gewählt nach Hash (Saison, Spieltag, Team), nie Zufall. Jedes Team hat danach
 * `SCOUT_GERUCHT_PAUSE` Spieltage Ruhe. Menschen und KI laufen durch denselben Topf, ohne Vorzug.
 */
function erzeugeGeruechte(gameState: GameState, schluessel: string, nummer: number): GameState {
  const saisonId = gameState.season.id;
  const staende = gameState.seasonState.scoutAuftraegeByTeamId ?? {};
  const kandidaten: Array<{ teamId: string; hash: number; gerucht: { art: ScoutGeruecht["art"]; wert: string } }> = [];
  for (const [teamId, stand] of Object.entries(staende)) {
    const letztes = stand.letztesGeruecht;
    if (letztes && letztes.seasonId === saisonId && nummer - letztes.spieltag < SCOUT_GERUCHT_PAUSE) continue;
    const auftrag = stand.auftraege.find((a) => !a.pausiert && !a.letzterLauf?.ruhte && geruchtVon(loeseScoutBereichAuf(stand, a)) != null);
    if (!auftrag) continue;
    const gerucht = geruchtVon(loeseScoutBereichAuf(stand, auftrag));
    if (gerucht) kandidaten.push({ teamId, hash: fnv(`${saisonId}:${schluessel}:${teamId}`), gerucht });
  }
  if (kandidaten.length === 0) return gameState;
  kandidaten.sort((a, b) => a.hash - b.hash || (a.teamId < b.teamId ? -1 : 1));
  const gewaehlt = kandidaten.slice(0, SCOUT_GERUECHTE_JE_SPIELTAG);
  const neue: ScoutGeruecht[] = gewaehlt.map((k) => ({ id: `scout-geruecht:${saisonId}:${schluessel}:${k.teamId}`, seasonId: saisonId, schluessel, teamId: k.teamId, ...k.gerucht }));
  const neueStaende = { ...staende };
  for (const k of gewaehlt) neueStaende[k.teamId] = { ...staende[k.teamId]!, letztesGeruecht: { seasonId: saisonId, spieltag: nummer } };
  const alte = (gameState.seasonState.scoutGeruechte ?? []).filter((g) => !neue.some((n) => n.id === g.id));
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      scoutAuftraegeByTeamId: neueStaende,
      scoutGeruechte: [...alte, ...neue].slice(-SCOUT_GERUECHTE_MAX),
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Der Spieltag
// ---------------------------------------------------------------------------------------------------------------------------------

export type ScoutSpieltagOptionen = {
  matchdayId?: string | null;
  teamIds?: string[];
  jetzt?: string;
};

function gewarnt(schritt: string, gameState: GameState, arbeit: () => GameState): GameState {
  try {
    return arbeit();
  } catch (error) {
    console.warn(`[scout-chefscout] ${schritt} übersprungen:`, error);
    return gameState;
  }
}

/**
 * Ein Spieltag der Scouting-Aufträge samt Chefscout, KI, Auto-Wunschliste und Gerüchten. Ohne Stempel „neu“ gibt die Funktion denselben
 * Spielstand zurück (Referenz). Idempotent je (Saison, Spieltag, Team) über den Kern.
 */
export function fuehreScoutAuftraegeMitChefscout(gameState: GameState, optionen: ScoutSpieltagOptionen = {}): GameState {
  // Scout-Kraft läuft auch ohne die Auftrags-Regel: das Büro bringt seine Punkte immer.
  if (!scoutAuftraegeAktivFuer(gameState, optionen.matchdayId) && !scoutKraftAktivFuer(gameState)) return gameState;
  const schluessel = scoutSpieltagSchluessel(gameState, optionen.matchdayId);
  const jetzt = optionen.jetzt ?? new Date().toISOString();
  const teamIds = optionen.teamIds ?? gameState.teams.map((t) => t.teamId);

  let next = gameState;
  for (const teamId of teamIds) next = gewarnt(`Vorbereitung ${teamId}`, next, () => bereiteTeamVor(next, teamId, schluessel, jetzt, gameState));

  // Wer heute schon lief (Idempotenz), bekommt weder Wunschliste noch Gerücht ein zweites Mal.
  const liefHeute = new Set(teamIds.filter((id) => scoutAuftragStand(next, id).letzterSpieltag === schluessel));
  // LORE-MARKT (Stempel `kiLoreMarkt`): automatische Auftraege sichten Passende der Team-Geschichte zuerst (nur Reihenfolge des Suchfelds).
  const loreSichtung = loreMarktAktiv(next) ? (teamId: string, player: Player) => loreMarktPassung(next, teamId, player) * LORE_MARKT.sichtungPunkteJePassung : undefined;
  next = fuehreScoutAuftraegeAus(next, { matchdayId: optionen.matchdayId, teamIds, jetzt, loreSichtung });

  const gelaufen = teamIds.filter((id) => !liefHeute.has(id) && scoutAuftragStand(next, id).letzterSpieltag === schluessel);
  for (const teamId of gelaufen) next = gewarnt(`Auto-Wunschliste ${teamId}`, next, () => legeAutoWunschlisteAn(next, teamId, schluessel, jetzt));
  if (gelaufen.length > 0) next = gewarnt("Gerüchte", next, () => erzeugeGeruechte(next, schluessel, spieltagNummer(next, optionen.matchdayId)));
  return next;
}
