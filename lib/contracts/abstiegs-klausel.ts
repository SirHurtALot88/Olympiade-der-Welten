/**
 * LIGAKLAUSEL: Abstiegs- und Aufstiegsklausel (29.12., Stempel `abstiegsKlausel`, Doku `docs/regeln/abstiegsklausel.md`).
 *
 * Jeder Vertrag hat genau zwei Gehaelter, eins je Liga (`ligaGehalt`): Liga 2 = 3/4 von Liga 1 (Chris 29.12.: Abstieg -25 %, Aufstieg +33 %,
 * fuer alle Vertraege gleich). Grundwert ist das unterschriebene Gehalt der Heimliga; hin und zurueck hebt sich genau auf.
 *
 * Das gerade geltende Gehalt steht IM VERTRAG (`salary`, Jahresplan, Jahresgehalt): Vorschau, Gehaltssumme, Kaeufer-Wert und Restgehalt
 * lesen damit von selbst dasselbe. Gebucht wird beim Auf-/Abstieg, also nach allen Buchungen der alten Saison.
 */
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { istVorDerAlterungUnterschrieben } from "@/lib/contracts/vertragsende";
import type { GameState, LigaGehalt, RosterEntry } from "@/lib/data/olyDataTypes";
import { abstiegsKlauselFuer } from "@/lib/resolve/abstiegs-klausel";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import { computeLeagueMovement, findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { getLeagueOf, ligaGroesseFuer } from "@/lib/season/league-split";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { offenePlayoffSerie } from "@/lib/season/playoff-lage";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export type Liga = "liga1" | "liga2";

export const ABSTIEGS_KLAUSEL = { kuerzung: 0.25, lageAbSpieltagen: 3 } as const;

// Sechs Stellen: so kommt nach Ab- und Aufstieg wieder genau der alte Betrag heraus (9,2625 x 4/3 = 12,35).
const runde = (wert: number) => Math.round(wert * 1e6) / 1e6;
/** Ohne Zwei-Ligen-Spiel gibt es keine Auf- und Abstiege; dort zaehlt alles als Liga 1. */
const ligaVon = (gameState: GameState, teamId: string): Liga => getLeagueOf(gameState, teamId) ?? "liga1";

const altListen = new WeakMap<string[], Set<string>>();

/** Vertrag von vor der Regel (laufendes Spiel) und seitdem nicht neu unterschrieben. */
function istAltVertrag(gameState: GameState, entry: Pick<RosterEntry, "id" | "ligaGehalt">): boolean {
  const liste = gameState.seasonState.abstiegsKlauselAltvertraege;
  if (!liste || entry.ligaGehalt) return false;
  let menge = altListen.get(liste);
  if (!menge) altListen.set(liste, (menge = new Set(liste)));
  return menge.has(entry.id);
}

/** Traegt dieser Vertrag die Klausel? */
export function hatAbstiegsKlausel(gameState: GameState, entry: Pick<RosterEntry, "id" | "ligaGehalt">): boolean {
  return abstiegsKlauselFuer(gameState) === "neu" && !istAltVertrag(gameState, entry);
}

/** Jahresgehalt eines Liga-1-Vertrags in Liga 2. */
export function gehaltBeiAbstieg(gehalt: number): number {
  return runde(gehalt * (1 - ABSTIEGS_KLAUSEL.kuerzung));
}

/** Jahresgehalt eines Liga-2-Vertrags in Liga 1. */
export function gehaltBeiAufstieg(gehalt: number): number {
  return runde(gehalt / (1 - ABSTIEGS_KLAUSEL.kuerzung));
}

/** Die zwei Gehaelter eines neuen Vertrags, der in `heim` mit `gehalt` unterschrieben wird. */
export function neuesLigaGehalt(heim: Liga, gehalt: number): LigaGehalt {
  return heim === "liga1"
    ? { heim, aktiv: heim, liga1: runde(gehalt), liga2: gehaltBeiAbstieg(gehalt) }
    : { heim, aktiv: heim, liga1: gehaltBeiAufstieg(gehalt), liga2: runde(gehalt) };
}

/** Bei Leihen zaehlt die Liga des Verleihers: ihm gehoert der Vertrag. */
export function vertragsKlub(entry: Pick<RosterEntry, "teamId" | "leihe">): string {
  return entry.leihe?.verleiherTeamId ?? entry.teamId;
}

/**
 * Die beiden Gehaelter eines Vertrags. Ohne `ligaGehalt` wurde er seit seiner Unterschrift noch nie gebucht: Heimliga ist die heutige des
 * Klubs, das unterschriebene Gehalt das Jahresgehalt.
 */
export function ligaGehaltVon(gameState: GameState, entry: RosterEntry): LigaGehalt {
  return entry.ligaGehalt ?? neuesLigaGehalt(ligaVon(gameState, vertragsKlub(entry)), entry.negotiatedAnnualSalary ?? entry.salary);
}

/** Stellt den Vertrag auf das Gehalt der Liga `ziel` (Gehalt, Jahresplan, Jahresgehalt). Ohne Wechsel nur die zwei Gehaelter vermerken. */
export function inLiga(entry: RosterEntry, gehalt: LigaGehalt, ziel: Liga, seasonId: string): RosterEntry {
  if (ziel === gehalt.aktiv) return entry.ligaGehalt === gehalt ? entry : { ...entry, ligaGehalt: gehalt };
  const mal = (wert: number) => runde((wert * gehalt[ziel]) / gehalt[gehalt.aktiv]);
  const salary = mal(entry.salary);
  return {
    ...entry,
    salary,
    upkeep: salary,
    negotiatedAnnualSalary: gehalt[ziel],
    yearlySalarySchedule: entry.yearlySalarySchedule?.map((zeile) => ({ ...zeile, salary: mal(zeile.salary) })),
    ligaGehalt: { ...gehalt, aktiv: ziel, seit: seasonId },
  };
}

const bewegungen = new WeakMap<GameState, { ab: Set<string>; auf: Set<string> }>();

/**
 * Steht Auf- oder Abstieg dieses Klubs schon fest, fuer die Saison nach der laufenden? Erst wenn der Auf-/Abstieg gebucht ist oder alle
 * Spieltage gewertet sind und kein eigenes Playoff mehr offen ist; vorher `null`.
 */
export function bewegungSteht(gameState: GameState, teamId: string): "ab" | "auf" | null {
  const log = findLeagueMovementLog(gameState, gameState.season.id);
  if (log) return log.relegatedTeamIds.includes(teamId) ? "ab" : log.promotedTeamIds.includes(teamId) ? "auf" : null;
  if (!isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return null;
  const spieltage = gameState.season.matchdayIds?.length ?? 0;
  const gewertet = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).length;
  if (spieltage === 0 || gewertet < spieltage) return null;
  if (offenePlayoffSerie(gameState)?.duelle.some((d) => d.liga1TeamId === teamId || d.liga2TeamId === teamId)) return null;
  let bewegung = bewegungen.get(gameState);
  if (!bewegung) {
    const ergebnis = computeLeagueMovement(gameState);
    bewegung = { ab: new Set(ergebnis.relegated.map((t) => t.teamId)), auf: new Set(ergebnis.promoted.map((t) => t.teamId)) };
    bewegungen.set(gameState, bewegung);
  }
  return bewegung.ab.has(teamId) ? "ab" : bewegung.auf.has(teamId) ? "auf" : null;
}

/** Die Liga, in der der Klub naechste Saison spielt, soweit es feststeht; sonst die der laufenden Saison. */
function naechsteLiga(gameState: GameState, teamId: string): Liga {
  const steht = bewegungSteht(gameState, teamId);
  return steht === "ab" ? "liga2" : steht === "auf" ? "liga1" : ligaVon(gameState, teamId);
}

/**
 * JEDE NEUE UNTERSCHRIFT (Verlaengerung, auch im Saisonende-Fenster): zwei neue Gehaelter, Heimliga ist die der laufenden Saison. Steht Auf-
 * oder Abstieg schon fest, gilt gleich das Gehalt der neuen Liga; sonst stellt erst die Buchung um.
 */
export function unterschreibeMitKlausel(gameState: GameState, entry: RosterEntry): RosterEntry {
  const neu: RosterEntry = { ...entry, ligaGehalt: undefined };
  const warAlt = istAltVertrag(gameState, neu);
  // Ohne Regel nur bei einem Altvertrag etwas vermerken: die neue Unterschrift traegt die Klausel, sobald sie gilt.
  if (abstiegsKlauselFuer(gameState) !== "neu") {
    return warAlt ? { ...neu, ligaGehalt: neuesLigaGehalt(ligaVon(gameState, vertragsKlub(neu)), neu.negotiatedAnnualSalary ?? neu.salary) } : neu;
  }
  const klub = vertragsKlub(neu);
  const heim = ligaDerSaisonVon(gameState, klub) ?? ligaVon(gameState, klub);
  return inLiga(neu, neuesLigaGehalt(heim, neu.negotiatedAnnualSalary ?? neu.salary), naechsteLiga(gameState, klub), gameState.season.id);
}

/** Womit verhandelt wird: wurde in dieser Saison schon umgestellt, verhandelt man ueber das unterschriebene Gehalt (sonst zaehlt die Klausel doppelt). */
export function verhandlungsBasis(gameState: GameState, entry: RosterEntry): RosterEntry {
  const gehalt = entry.ligaGehalt;
  return gehalt && gehalt.seit === gameState.season.id ? inLiga(entry, gehalt, gehalt.heim, gameState.season.id) : entry;
}

/** Derselbe Spielstand mit `verhandlungsBasis` fuer alle Vertraege; nur zum Rechnen, nie speichern. */
export function mitVerhandlungsBasis<T extends { gameState: GameState }>(save: T): T {
  const gameState = save.gameState;
  if (!gameState.rosters.some((r) => r.ligaGehalt?.seit === gameState.season.id)) return save;
  return { ...save, gameState: { ...gameState, rosters: gameState.rosters.map((r) => verhandlungsBasis(gameState, r)) } };
}

/** Massstab beim Abwerben: wer als Absteiger gekuerzt ist, zaehlt mit seinem vollen Gehalt, sonst wird er billig leergekauft. */
export function gehaltOhneKuerzung(entry: Pick<RosterEntry, "salary" | "ligaGehalt">): number {
  const salary = entry.salary ?? 0;
  const gehalt = entry.ligaGehalt;
  if (!gehalt || gehalt.heim !== "liga1" || gehalt.aktiv !== "liga2" || !(gehalt.liga2 > 0)) return salary;
  return runde((salary * gehalt.liga1) / gehalt.liga2);
}

/**
 * GEHALT NAECHSTE SAISON IN DER DANN GUELTIGEN LIGA (fuer Geldplan und Vorschau). `liga` = angenommene Liga naechste Saison; ohne Angabe
 * gilt, was feststeht, sonst die heutige. `null` = der Vertrag laeuft aus und ist nicht verlaengert.
 */
export function gehaltNaechsteSaison(gameState: GameState, entry: RosterEntry, liga?: Liga): number | null {
  const schonNaechste = hasSeasonEndContractTickApplied(gameState) || istVorDerAlterungUnterschrieben(gameState, entry);
  if ((entry.contractLength ?? 0) <= (schonNaechste ? 0 : 1)) return null;
  const rate = schonNaechste ? entry.salary : (entry.yearlySalarySchedule?.[1]?.salary ?? entry.salary);
  if (!hatAbstiegsKlausel(gameState, entry)) return rate;
  const gehalt = ligaGehaltVon(gameState, entry);
  return runde((rate * gehalt[liga ?? naechsteLiga(gameState, vertragsKlub(entry))]) / gehalt[gehalt.aktiv]);
}

/** Summe von `gehaltNaechsteSaison` ueber die Vertraege, die dem Klub gehoeren (Leihen beim Verleiher). */
export function gehaltssummeNaechsteSaison(gameState: GameState, teamId: string, liga?: Liga): number {
  return runde(gameState.rosters.filter((r) => vertragsKlub(r) === teamId).reduce((summe, r) => summe + (gehaltNaechsteSaison(gameState, r, liga) ?? 0), 0));
}

/**
 * Beim Auf-/Abstieg, genau einmal je Saison (`applyLeagueMovementOnce`): jeder Vertrag mit Klausel steht danach auf dem Gehalt der neuen Liga
 * seines Klubs. Vor der Buchung zugesagte Kaeufe und Vorvertraege merken sich die Liga, in der sie geschlossen wurden. Ohne Regel gehen
 * umgestellte Vertraege auf ihr unterschriebenes Gehalt zurueck.
 */
export function wendeAbstiegsKlauselAn(
  gameState: GameState,
  input: { seasonId: string; absteiger: readonly string[]; aufsteiger: readonly string[] },
): GameState {
  const neu = abstiegsKlauselFuer(gameState) === "neu";
  const runter = new Set(input.absteiger);
  const hoch = new Set(input.aufsteiger);
  const vorher = (klub: string): Liga => (runter.has(klub) ? "liga1" : hoch.has(klub) ? "liga2" : ligaVon(gameState, klub));
  const nachher = (klub: string): Liga => (runter.has(klub) ? "liga2" : hoch.has(klub) ? "liga1" : ligaVon(gameState, klub));
  let geaendert = false;
  const rosters = gameState.rosters.map((entry) => {
    if (istAltVertrag(gameState, entry) || (!neu && !entry.ligaGehalt)) return entry;
    const klub = vertragsKlub(entry);
    const gehalt = entry.ligaGehalt ?? neuesLigaGehalt(vorher(klub), entry.negotiatedAnnualSalary ?? entry.salary);
    const naechster = inLiga(entry, gehalt, neu ? nachher(klub) : gehalt.heim, input.seasonId);
    if (naechster !== entry) geaendert = true;
    return naechster;
  });
  const stand = geaendert ? { ...gameState, rosters } : gameState;
  if (!neu) return stand;
  const merke = <T extends object>(eintrag: T, klub: string): T =>
    runter.has(klub) || hoch.has(klub) ? { ...eintrag, klauselHeimLiga: vorher(klub) } : eintrag;
  const vorvertraege = stand.seasonState.vorvertraege?.map((v) => (!v.ausland && (v.status === "offen" || v.status === "zugesagt") ? merke(v, v.zielTeamId) : v));
  const angebote = stand.seasonState.angebote?.map((a) => (a.status === "angenommen" ? merke(a, a.kaeuferTeamId) : a));
  return {
    ...stand,
    seasonState: { ...stand.seasonState, ...(vorvertraege ? { vorvertraege } : {}), ...(angebote ? { angebote } : {}) },
  };
}

/** Ein vorgemerkter Vertrag (Kauf, Vorvertrag) beginnt: Heimliga wie bei der Zusage, Gehalt der heutigen Liga. */
export function beginneVorgemerkt(gameState: GameState, entry: RosterEntry, heim: Liga): RosterEntry {
  const gehalt = neuesLigaGehalt(heim, entry.negotiatedAnnualSalary ?? entry.salary);
  return inLiga(entry, gehalt, ligaVon(gameState, vertragsKlub(entry)), gameState.season.id);
}

/**
 * Wie es waehrend der Saison steht, nach ein paar gewerteten Spieltagen: Liga 1 ab der Gefahrenzone = `abstieg`, Liga 2 bis zur
 * Aufstiegs- bzw. Playoff-Zone = `aufstieg`. KI und Geldplan rechnen dann mit beiden Ligen.
 */
export function ligaLage(gameState: GameState, teamId: string): "abstieg" | "aufstieg" | null {
  if (abstiegsKlauselFuer(gameState) !== "neu" || isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return null;
  const gewertet = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).length;
  if (gewertet < ABSTIEGS_KLAUSEL.lageAbSpieltagen) return null;
  const rang = gameState.seasonState.standings?.[teamId]?.rank;
  if (rang == null) return null;
  const grenzen = aufAbGrenzen(ligaGroesseFuer(gameState), aufstiegPlayoffFuer(gameState) === "neu");
  if (ligaVon(gameState, teamId) === "liga1") return rang >= grenzen.gefahrVon ? "abstieg" : null;
  return rang <= grenzen.aufstiegChanceBis ? "aufstieg" : null;
}

/** Gehalt in den Klausel-Texten: unter 2 C zwei Nachkommastellen, sonst verschwindet der Unterschied im Runden. */
export function klauselGeld(wert: number): string {
  const stellen = Math.abs(wert) < 2 ? 2 : 1;
  return wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

/**
 * DIE EINE ZEILE ZUR KLAUSEL (Vertrag, Verlaengern, Kauf): beide Gehaelter. `eintrag` = bestehender Vertrag, `null` = ein Angebot (ein neuer
 * Vertrag hat die Klausel immer). `null` als Ergebnis = nichts zu sagen.
 */
export function abstiegsKlauselSatz(
  gameState: GameState,
  input: { teamId: string; eintrag: RosterEntry | null; gehalt: number | null; verlaengerung?: boolean },
): string | null {
  if (abstiegsKlauselFuer(gameState) !== "neu") return null;
  const { eintrag, gehalt, verlaengerung } = input;
  if (eintrag && istAltVertrag(gameState, eintrag)) return "Dieser Vertrag hat noch keine Liga-Klausel.";
  if (gehalt == null || !(gehalt > 0)) return null;
  const klub = eintrag ? vertragsKlub(eintrag) : input.teamId;
  if (!getLeagueOf(gameState, klub)) return null;
  const paar = eintrag
    ? ligaGehaltVon(gameState, eintrag)
    : neuesLigaGehalt((verlaengerung ? ligaDerSaisonVon(gameState, klub) : null) ?? ligaVon(gameState, klub), gehalt);
  const satz = `Liga-Klausel: in Liga 1 ${klauselGeld(paar.liga1)} C, in Liga 2 ${klauselGeld(paar.liga2)} C je Saison.`;
  const ziel = naechsteLiga(gameState, klub);
  return verlaengerung && !eintrag && bewegungSteht(gameState, klub) && ziel !== paar.heim
    ? `${satz} ${ziel === "liga2" ? "Der Abstieg" : "Der Aufstieg"} steht fest, gezahlt werden ${klauselGeld(paar[ziel])} C.`
    : satz;
}
