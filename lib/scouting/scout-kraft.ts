/**
 * SCOUT-KRAFT, DIE EINE RECHENSTELLE (Chris, 22.12.; Zahlen `scout-kraft-zahlen.ts`, Regel `lib/resolve/scout-kraft.ts`): was ein Team über
 * fremde Spieler weiß (0 bis 100 %), wie Punkte verteilt werden, wie Wissen verblasst und was ein Duell bringt. Für Mensch und KI gleich.
 *
 * Speicher (`seasonState.scoutWissen`): ein gemeinsames Verzeichnis der Spieler-Ids und je Team ein kurzer Text mit Einträgen
 * `nummer.prozent.tag[.folge]`, getrennt durch `;`. `tag` ist der letzte Kontakt (Spieltage seit Saison 0, über Saisons fortlaufend),
 * `folge` nur dann, wenn ein Duell oder eine Suche bestimmt hat, welche Attribute zuerst aufgedeckt wurden (Zeichen 0-b).
 * Verblasst wird beim Lesen; geschrieben wird nur bei Kontakt.
 *
 * Blatt-Modul (nur Typen, Zahlen, Regel): `scouting-reveal-state.ts` und `lib/ai/ki-nebel.ts` lesen es ohne Importkreis.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import type { GameState, ScoutWissenStand } from "@/lib/data/olyDataTypes";
import { playerGeneratorAttributeKeys, type PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { resolveDisciplineWeightProfile } from "@/lib/player-generator/spiel-eignung-overrides";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { aufdeckAnzahl, aufdeckReihenfolge } from "@/lib/scouting/scout-spanne";
import {
  SCOUT_DUELL_PROZENT,
  SCOUT_KRAFT_ANTEIL,
  SCOUT_KRAFT_JE_STUFE,
  SCOUT_KRAFT_PROFILE_MAX,
  SCOUT_KRAFT_REGLER,
  SCOUT_VERGESSEN,
  SCOUT_WELTSTARS,
} from "@/lib/scouting/scout-kraft-zahlen";
import { type MatrixStand } from "@/lib/player-generator/matrix-stand";

export function scoutKraftJeSpieltag(buerostufe: number): number {
  const index = Math.min(SCOUT_KRAFT_JE_STUFE.length - 1, Math.max(0, Math.floor(Number.isFinite(buerostufe) ? buerostufe : 0)));
  return SCOUT_KRAFT_JE_STUFE[index]!;
}

/** Was nach `alter` Spieltagen ohne Kontakt (und `pausen` Saisonpausen) von `prozent` übrig ist. */
export function verblassen(prozent: number, alter: number, pausen = 0): number {
  const { ruheSpieltage, schnell, boden, pauseAbzug } = SCOUT_VERGESSEN;
  const tage = Math.max(0, Math.floor(alter) - ruheSpieltage);
  const wert = Math.round(Math.max(0, Math.min(100, prozent)));
  if (wert >= boden) return Math.max(boden, wert - tage * schnell);
  return Math.max(0, wert - Math.max(0, pausen) * pauseAbzug);
}

function saisonNummer(gameState: GameState): number {
  const treffer = gameState.season.id.match(/(\d+)\D*$/);
  return treffer ? Number(treffer[1]) : gameState.season.year;
}

function spieltageJeSaison(gameState: GameState): number {
  return Math.max(1, gameState.season.totalMatchdays ?? gameState.season.matchdayIds?.length ?? 20);
}

/** Fortlaufender Spieltag (über Saisongrenzen) zu `spieltag` der laufenden Saison. */
export function scoutTag(gameState: GameState, spieltag: number = gameState.season.currentMatchday): number {
  return saisonNummer(gameState) * spieltageJeSaison(gameState) + spieltag;
}

/** Was ein Stand vom Spieltag `tag` am Spieltag `heute` noch wert ist. */
function nochBekannt(prozent: number, tag: number, heute: number, je: number): number {
  const saison = (t: number) => Math.floor((t - 1) / je);
  return verblassen(prozent, heute - tag, saison(heute) - saison(tag));
}

const WELTSTARS = new WeakMap<object, ReadonlySet<string>>();

/** Die größten Namen der Welt (nach Marktwert): für jedes Team nie unter `SCOUT_WELTSTARS.prozent`. */
export function scoutWeltstars(gameState: GameState): ReadonlySet<string> {
  let stars = WELTSTARS.get(gameState.players);
  if (!stars) {
    const reihe = [...gameState.players].sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0) || (a.id < b.id ? -1 : 1));
    WELTSTARS.set(gameState.players, (stars = new Set(reihe.slice(0, SCOUT_WELTSTARS.anzahl).map((p) => p.id))));
  }
  return stars;
}

/** Die Attribute, die in einer Disziplin zählen, das schwerste zuerst. */
export function disziplinAttribute(disziplinId: string, stand: MatrixStand): PlayerGeneratorAttributeKey[] {
  return (Object.entries(resolveDisciplineWeightProfile(disziplinId, stand)) as Array<[PlayerGeneratorAttributeKey, number]>)
    .filter(([, gewicht]) => gewicht > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([attribut]) => attribut);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Speicher
// ---------------------------------------------------------------------------------------------------------------------------------

export type ScoutEintrag = { prozent: number; tag: number; folge: string };

const NUMMERN = new WeakMap<object, Map<string, number>>();
const TEAMS = new WeakMap<object, Map<string, Map<string, ScoutEintrag>>>();

function nummern(ids: readonly string[]): Map<string, number> {
  let karte = NUMMERN.get(ids);
  if (!karte) NUMMERN.set(ids, (karte = new Map(ids.map((id, i) => [id, i] as const))));
  return karte;
}

function zerlege(ids: readonly string[], text: string | undefined): Map<string, ScoutEintrag> {
  const karte = new Map<string, ScoutEintrag>();
  if (!text) return karte;
  for (const stueck of text.split(";")) {
    const [nummer, prozent, tag, folge] = stueck.split(".");
    const id = ids[Number(nummer)];
    if (id != null) karte.set(id, { prozent: Number(prozent), tag: Number(tag), folge: folge ?? "" });
  }
  return karte;
}

/** Die gespeicherten Einträge eines Teams (unverblasst). Nur lesen, nie verändern. */
export function scoutEintraege(gameState: GameState, teamId: string): ReadonlyMap<string, ScoutEintrag> {
  const stand = gameState.seasonState?.scoutWissen;
  if (!stand) return new Map();
  let jeTeam = TEAMS.get(stand.teams);
  if (!jeTeam) TEAMS.set(stand.teams, (jeTeam = new Map()));
  let karte = jeTeam.get(teamId);
  if (!karte) jeTeam.set(teamId, (karte = zerlege(stand.ids, stand.teams[teamId])));
  return karte;
}

/** Schreibt die Einträge mehrerer Teams zurück; ganz Vergessenes fällt weg, das Verzeichnis wächst nur um neue Spieler. */
export function schreibeScoutEintraege(gameState: GameState, neu: ReadonlyMap<string, ReadonlyMap<string, ScoutEintrag>>, zusatz: Partial<ScoutWissenStand> = {}): GameState {
  const alt: ScoutWissenStand = gameState.seasonState.scoutWissen ?? { ids: [], teams: {} };
  const ids = [...alt.ids];
  const nummer = new Map(nummern(alt.ids));
  const teams = { ...alt.teams };
  const heute = scoutTag(gameState);
  const je = spieltageJeSaison(gameState);
  for (const [teamId, karte] of neu) {
    const stuecke: string[] = [];
    for (const [playerId, eintrag] of karte) {
      if (nochBekannt(eintrag.prozent, eintrag.tag, heute, je) <= 0) continue;
      let n = nummer.get(playerId);
      if (n == null) {
        n = ids.push(playerId) - 1;
        nummer.set(playerId, n);
      }
      stuecke.push(eintrag.folge ? `${n}.${eintrag.prozent}.${eintrag.tag}.${eintrag.folge}` : `${n}.${eintrag.prozent}.${eintrag.tag}`);
    }
    teams[teamId] = stuecke.join(";");
  }
  return { ...gameState, seasonState: { ...gameState.seasonState, scoutWissen: { ...alt, ...zusatz, ids: ids.length === alt.ids.length ? alt.ids : ids, teams } } };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Lesen
// ---------------------------------------------------------------------------------------------------------------------------------

const ABGAENGE = new WeakMap<object, Map<string, Map<string, number>>>();

/** Fortlaufender Spieltag, an dem `teamId` seine früheren Spieler zuletzt abgegeben hat (aus `transferHistory`). */
function abgaenge(gameState: GameState, teamId: string): ReadonlyMap<string, number> {
  const historie = gameState.transferHistory ?? [];
  let jeTeam = ABGAENGE.get(historie);
  if (!jeTeam) {
    jeTeam = new Map();
    const ids = gameState.season.matchdayIds ?? [];
    const je = spieltageJeSaison(gameState);
    for (const eintrag of historie) {
      if ((eintrag.transferType !== "sell" && eintrag.transferType !== "contract_exit") || !eintrag.fromTeamId) continue;
      const saison = Number(eintrag.seasonId?.match(/(\d+)\D*$/)?.[1]);
      if (!Number.isFinite(saison)) continue;
      const index = eintrag.matchdayId ? ids.indexOf(eintrag.matchdayId) : -1;
      const spieltag = index >= 0 ? index + 1 : (spieltagNummer(eintrag.matchdayId) ?? 1);
      let karte = jeTeam.get(eintrag.fromTeamId);
      if (!karte) jeTeam.set(eintrag.fromTeamId, (karte = new Map()));
      karte.set(eintrag.playerId, Math.max(karte.get(eintrag.playerId) ?? 0, saison * je + spieltag));
    }
    ABGAENGE.set(historie, jeTeam);
  }
  return jeTeam.get(teamId) ?? new Map();
}

export type ScoutWissen = { prozent: number; folge: PlayerGeneratorAttributeKey[] };

const folgeZuAttributen = (folge: string): PlayerGeneratorAttributeKey[] =>
  [...folge].map((z) => playerGeneratorAttributeKeys[parseInt(z, 36)]).filter((a): a is PlayerGeneratorAttributeKey => a != null);
const attributeZuFolge = (attribute: readonly PlayerGeneratorAttributeKey[]): string =>
  attribute.map((a) => playerGeneratorAttributeKeys.indexOf(a).toString(36)).join("");

/** Das Wissen aus allem, was zählt: Kontakte (verblasst), früherer eigener Spieler (beim Abgang 100) und Weltstar-Sockel. */
function rechneProzent(gameState: GameState, eintrag: ScoutEintrag | undefined, abgang: number | undefined, playerId: string, heute: number): number {
  const je = spieltageJeSaison(gameState);
  let prozent = eintrag ? nochBekannt(eintrag.prozent, eintrag.tag, heute, je) : 0;
  if (abgang != null) prozent = Math.max(prozent, nochBekannt(100, abgang, heute, je));
  if (prozent < SCOUT_WELTSTARS.prozent && scoutWeltstars(gameState).has(playerId)) prozent = SCOUT_WELTSTARS.prozent;
  return prozent;
}

/** Was `teamId` über den FREMDEN Spieler jetzt weiß. Den eigenen Kader prüft der Aufrufer (immer 100). */
export function scoutKraftWissen(gameState: GameState, teamId: string, playerId: string): ScoutWissen {
  const eintrag = scoutEintraege(gameState, teamId).get(playerId);
  const prozent = rechneProzent(gameState, eintrag, abgaenge(gameState, teamId).get(playerId), playerId, scoutTag(gameState));
  return { prozent, folge: eintrag ? folgeZuAttributen(eintrag.folge) : [] };
}

export function scoutKraftProzent(gameState: GameState, teamId: string, playerId: string): number {
  return scoutKraftWissen(gameState, teamId, playerId).prozent;
}

/** Alle fremden Spieler, die `teamId` gerade kennt (nur über 0), für Listen und die KI-Sicht. */
export function scoutKraftBekannte(gameState: GameState, teamId: string): Map<string, number> {
  // Im Rechen-Merker einmal je Stand und Klub (die KI-Sicht fragt mehrmals). Die Karte nicht verändern.
  return gemerktJe("scout-kraft-bekannte", gameState, teamId, () => rechneBekannte(gameState, teamId));
}

function rechneBekannte(gameState: GameState, teamId: string): Map<string, number> {
  const ergebnis = new Map<string, number>();
  if (!scoutKraftAktivFuer(gameState)) return ergebnis;
  const eigene = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  for (const playerId of [...scoutEintraege(gameState, teamId).keys(), ...abgaenge(gameState, teamId).keys(), ...scoutWeltstars(gameState)]) {
    if (eigene.has(playerId) || ergebnis.has(playerId)) continue;
    const prozent = scoutKraftProzent(gameState, teamId, playerId);
    if (prozent > 0) ergebnis.set(playerId, prozent);
  }
  return ergebnis;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Arbeiten: eine Mappe je Team, Punkte hineingeben, am Ende zurückschreiben
// ---------------------------------------------------------------------------------------------------------------------------------

export type ScoutMappe = {
  /** Wissen jetzt (verblasst, mit Ehemaligen). */
  wissen: (playerId: string) => number;
  /** Hebt den Spieler höchstens bis `ziel` und höchstens um `punkte`; gibt die verbrauchten Punkte zurück. */
  gib: (playerId: string, ziel: number, punkte: number, zuerst?: readonly PlayerGeneratorAttributeKey[]) => number;
  eintraege: Map<string, ScoutEintrag>;
};

export function oeffneScoutMappe(gameState: GameState, teamId: string, tag: number = scoutTag(gameState)): ScoutMappe {
  const eintraege = new Map(scoutEintraege(gameState, teamId));
  const ehemals = abgaenge(gameState, teamId);
  const wissen = (playerId: string): number => rechneProzent(gameState, eintraege.get(playerId), ehemals.get(playerId), playerId, tag);
  const gib: ScoutMappe["gib"] = (playerId, ziel, punkte, zuerst) => {
    const vorher = wissen(playerId);
    const kosten = Math.floor(Math.min(punkte, Math.max(0, Math.min(100, ziel) - vorher)));
    if (kosten <= 0) return 0;
    const prozent = Math.round(vorher + kosten);
    const alteFolge = eintraege.get(playerId)?.folge ?? "";
    let folge = alteFolge;
    // Die Folge wird nur fortgeschrieben, wenn ein Kontakt eine Richtung hat (oder es schon eine gibt); was sichtbar war, bleibt vorn.
    const sichtbar = aufdeckAnzahl(vorher);
    const jetzt = aufdeckAnzahl(prozent);
    if (jetzt > folge.length && (folge.length > 0 || (zuerst?.length ?? 0) > 0)) {
      const behalten = aufdeckReihenfolge(playerId, mitSpannenSaat(gameState, teamId), folgeZuAttributen(folge)).slice(0, Math.max(sichtbar, folge.length));
      const bevorzugt = (zuerst ?? []).filter((a) => !behalten.includes(a));
      folge = attributeZuFolge(aufdeckReihenfolge(playerId, mitSpannenSaat(gameState, teamId), [...behalten, ...bevorzugt]).slice(0, jetzt));
    }
    eintraege.set(playerId, { prozent, tag, folge });
    return kosten;
  };
  return { wissen, gib, eintraege };
}

export type ScoutProfilLauf = {
  id: string;
  anteil: number;
  /** Regler tief (0) bis breit (1). */
  breite: number;
  /** Bis hierhin deckt das Profil seine Passenden auf (fehlt = 100). */
  ziel?: number;
  /** Passende Spieler, der beste erste Eindruck zuerst. */
  kandidaten: readonly string[];
  /** Attribute, die dieses Profil zuerst ansehen will. */
  zuerst?: readonly PlayerGeneratorAttributeKey[];
  /** Die bisherigen Funde des Profils: sie werden vor den übrigen Guten vertieft. */
  funde?: readonly string[];
};

export type ScoutLaufErgebnis = {
  /** Spieler je Profil, die in diesem Lauf Punkte bekamen, in der Reihenfolge der Arbeit. */
  angesehen: Map<string, string[]>;
  uebrig: number;
};

/**
 * Punkte eines Profils für NEUE Spieler (bis `neuZiel`); der Rest seines Anteils vertieft. Chris 22.12.: weniger Profile gehen TIEFER. In der
 * Standardstellung sieht sich deshalb auch ein einzelnes Profil nur etwa so viele neue Spieler an wie eines von dreien; wer den Regler Richtung
 * breit zieht, holt bis zum vollen Anteil dazu. Bei drei Profilen ist es schlicht Anteil × Regler. Seite (Vorschau) und Lauf rechnen gleich.
 */
export function scoutKraftNeuPunkte(frei: number, anteil: number, summe: number, anzahl: number, breite: number): number {
  if (summe <= 0 || anteil <= 0) return 0;
  const { neuJeBreite, standard } = SCOUT_KRAFT_REGLER;
  const budget = Math.floor((frei * anteil) / summe);
  const fehlend = Math.max(0, SCOUT_KRAFT_PROFILE_MAX - anzahl);
  const wieBeiDreien = fehlend === 0 ? budget : (frei * anteil) / (summe + fehlend * SCOUT_KRAFT_ANTEIL.normal);
  const regler = Math.max(0, Math.min(1, Number.isFinite(breite) ? breite : standard));
  if (regler <= standard) return wieBeiDreien * neuJeBreite * regler;
  const weg = (regler - standard) / (1 - standard);
  return neuJeBreite * (wieBeiDreien * standard * (1 - weg) + budget * weg);
}

/**
 * Verteilt `punkte` in der Mappe: zuerst ausdrückliche Auffrisch-Wünsche, dann je Profil nach seinem Anteil auf neue Spieler, die besten und
 * die Favoriten; was übrig bleibt, vertieft die Passenden, und wenn alle voll sind, sieht der Scout ähnliche Spieler an.
 */
export function verteileScoutKraft(input: {
  mappe: ScoutMappe;
  punkte: number;
  profile: readonly ScoutProfilLauf[];
  auffrischen?: readonly string[];
  favoriten?: readonly string[];
  /** Zahl der Suchprofile für „weniger geht tiefer“ (fehlt = `profile.length`). Der allgemeine Blick ohne Profil bleibt breit und gibt 3 an. */
  profilAnzahl?: number;
  /** Erst gefragt, wenn nach allen Profilen noch Punkte übrig sind. */
  aehnliche?: () => readonly string[];
}): ScoutLaufErgebnis {
  const { mappe } = input;
  const angesehen = new Map<string, string[]>();
  let frei = Math.max(0, Math.floor(input.punkte));

  const arbeite = (budget: number, liste: Iterable<string>, ziel: number, ab: number, profil?: ScoutProfilLauf): number => {
    let rest = budget;
    for (const playerId of liste) {
      if (rest <= 0) break;
      const stand = mappe.wissen(playerId);
      if (stand < ab || stand >= ziel) continue;
      const kosten = mappe.gib(playerId, ziel, rest, profil?.zuerst);
      if (kosten <= 0) continue;
      rest -= kosten;
      if (profil) angesehen.get(profil.id)!.push(playerId);
    }
    return rest;
  };

  frei = arbeite(frei, input.auffrischen ?? [], 100, 0);

  const summe = input.profile.reduce((s, p) => s + Math.max(0, p.anteil), 0);
  let uebrig = summe > 0 ? 0 : frei;
  const budgets = input.profile.map((p) => (summe > 0 ? Math.floor((frei * Math.max(0, p.anteil)) / summe) : 0));
  if (summe > 0) uebrig = frei - budgets.reduce((a, b) => a + b, 0);

  input.profile.forEach((profil, i) => {
    angesehen.set(profil.id, []);
    const ziel = profil.ziel ?? 100;
    const { neuZiel, halbZiel } = SCOUT_KRAFT_REGLER;
    const budget = budgets[i]!;
    const neuPunkte = scoutKraftNeuPunkte(frei, profil.anteil, summe, input.profilAnzahl ?? input.profile.length, profil.breite);
    const fuerHalb = Math.floor((budget - neuPunkte) / 2);
    const fuerGanz = fuerHalb;
    const restNeu = arbeite(budget - fuerHalb - fuerGanz, profil.kandidaten, Math.min(neuZiel, ziel), 0, profil);
    const restHalb = arbeite(fuerHalb + restNeu, profil.kandidaten, Math.min(halbZiel, ziel), neuZiel, profil);
    let rest = fuerGanz + restHalb;
    rest = arbeite(rest, input.favoriten ?? [], 100, 0, profil);
    rest = arbeite(rest, profil.funde ?? [], ziel, 0, profil);
    rest = arbeite(rest, profil.kandidaten, ziel, halbZiel, profil);
    // Enge Suche durch: alle Passenden weiter vertiefen.
    uebrig += arbeite(rest, profil.kandidaten, ziel, 0, profil);
  });

  uebrig = arbeite(uebrig, input.favoriten ?? [], 100, 0);
  if (uebrig > 0 && input.aehnliche) {
    const aehnliche = input.aehnliche();
    uebrig = arbeite(uebrig, aehnliche, SCOUT_KRAFT_REGLER.neuZiel, 0);
    uebrig = arbeite(uebrig, aehnliche, 100, 0);
  }
  return { angesehen, uebrig };
}

/** Das Duell: jeder eingesetzte Gegner wird `SCOUT_DUELL_PROZENT` bekannter, zuerst in den Attributen, die in der Disziplin zählen. */
export function duellKontakt(mappe: ScoutMappe, playerId: string, zuerst: readonly PlayerGeneratorAttributeKey[]): void {
  mappe.gib(playerId, 100, SCOUT_DUELL_PROZENT, zuerst);
}
