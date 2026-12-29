/**
 * ABSTIEGSKLAUSEL (29.12., Stempel `abstiegsKlausel`, Doku `docs/regeln/abstiegsklausel.md`).
 *
 * Steigt ein Klub ab, sinkt das Gehalt jedes Vertrags mit Klausel um 25 % ab der neuen Saison; beim Wiederaufstieg gilt wieder das alte.
 * Die Kuerzung steht IM VERTRAG (`salary`, Jahresplan, Jahresgehalt): Vorschau, Gehaltssumme, Kaeufer-Wert und Restgehalt lesen damit
 * von selbst dasselbe. Gebucht wird sie erst beim Auf-/Abstieg, also nach allen Buchungen der Abstiegssaison.
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import { abstiegsKlauselFuer } from "@/lib/resolve/abstiegs-klausel";
import { getLeagueOf, ligaGroesseFuer } from "@/lib/season/league-split";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const ABSTIEGS_KLAUSEL = { kuerzung: 0.25, kampfAbSpieltagen: 3 } as const;
const FAKTOR = 1 - ABSTIEGS_KLAUSEL.kuerzung;

const runde = (wert: number) => Math.round(wert * 100) / 100;

/** Traegt dieser Vertrag die Klausel? */
export function hatAbstiegsKlausel(gameState: GameState, entry: Pick<RosterEntry, "ohneAbstiegsKlausel">): boolean {
  return abstiegsKlauselFuer(gameState) === "neu" && !entry.ohneAbstiegsKlausel;
}

/** Jahresgehalt nach einem Abstieg. */
export function gehaltBeiAbstieg(gehalt: number): number {
  return runde(gehalt * FAKTOR);
}

/**
 * Steckt ein Liga-1-Klub waehrend der Saison im Abstiegskampf (Tabellenplatz ab der Gefahrenzone, nach ein paar gewerteten Spieltagen)?
 * Dann verlaengert die KI mit Blick auf Liga 2 (`sprengtEinnahmen`).
 */
export function imAbstiegskampf(gameState: GameState, teamId: string): boolean {
  if (abstiegsKlauselFuer(gameState) !== "neu" || getLeagueOf(gameState, teamId) !== "liga1") return false;
  if (isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return false;
  const gewertet = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).length;
  if (gewertet < ABSTIEGS_KLAUSEL.kampfAbSpieltagen) return false;
  const rang = gameState.seasonState.standings?.[teamId]?.rank;
  if (rang == null) return false;
  return rang >= aufAbGrenzen(ligaGroesseFuer(gameState), aufstiegPlayoffFuer(gameState) === "neu").gefahrVon;
}

/** Bei Leihen zaehlt die Liga des Verleihers: ihm gehoert der Vertrag. */
export function vertragsKlub(entry: Pick<RosterEntry, "teamId" | "leihe">): string {
  return entry.leihe?.verleiherTeamId ?? entry.teamId;
}

/** Felder, die jede neue Unterschrift setzt: Klausel drin, alte Kuerzung weg; nach dem letzten Spieltag ist der Abstieg schon eingepreist. */
export function neueUnterschrift(gameState: GameState): Pick<RosterEntry, "ohneAbstiegsKlausel" | "abstiegsKuerzung" | "klauselAbSaisonNach"> {
  return {
    ohneAbstiegsKlausel: undefined,
    abstiegsKuerzung: undefined,
    klauselAbSaisonNach: abstiegsKlauselFuer(gameState) === "neu" && isSeasonEndPhase(gameState.gamePhase ?? "season_active") ? gameState.season.id : undefined,
  };
}

/** Kuerzt einen Vertrag (Gehalt, Jahresplan, Jahresgehalt) und merkt sich das volle Gehalt. Nie doppelt. */
export function kuerzeVertrag(entry: RosterEntry, seasonId: string): RosterEntry {
  if (entry.abstiegsKuerzung) return entry;
  const voll = entry.negotiatedAnnualSalary ?? entry.salary;
  const salary = gehaltBeiAbstieg(entry.salary);
  return {
    ...entry,
    salary,
    upkeep: salary,
    negotiatedAnnualSalary: gehaltBeiAbstieg(voll),
    yearlySalarySchedule: entry.yearlySalarySchedule?.map((zeile) => ({ ...zeile, salary: gehaltBeiAbstieg(zeile.salary) })),
    abstiegsKuerzung: { faktor: FAKTOR, vollesJahresgehalt: voll, seasonId },
  };
}

function stelleWiederHer(entry: RosterEntry): RosterEntry {
  const kuerzung = entry.abstiegsKuerzung;
  if (!kuerzung) return entry;
  const zurueck = (wert: number) => runde(wert / kuerzung.faktor);
  const salary = zurueck(entry.salary);
  return {
    ...entry,
    salary,
    upkeep: salary,
    negotiatedAnnualSalary: kuerzung.vollesJahresgehalt,
    yearlySalarySchedule: entry.yearlySalarySchedule?.map((zeile) => ({ ...zeile, salary: zurueck(zeile.salary) })),
    abstiegsKuerzung: undefined,
  };
}

/**
 * Beim Auf-/Abstieg, genau einmal je Saison (`applyLeagueMovementOnce`): Absteiger zahlen weniger, Aufsteiger wieder voll. Vor dem Abstieg
 * zugesagte Kaeufe und Vorvertraege werden vorgemerkt. Ohne Regel wird nichts gekuerzt, eine alte Kuerzung aber trotzdem zurueckgenommen.
 */
export function wendeAbstiegsKlauselAn(
  gameState: GameState,
  input: { seasonId: string; absteiger: readonly string[]; aufsteiger: readonly string[] },
): GameState {
  const neu = abstiegsKlauselFuer(gameState) === "neu";
  const runter = new Set(neu ? input.absteiger : []);
  const hoch = new Set(input.aufsteiger);
  let geaendert = false;
  const rosters = gameState.rosters.map((entry) => {
    const klub = vertragsKlub(entry);
    let naechster = entry;
    if (hoch.has(klub)) naechster = stelleWiederHer(entry);
    else if (runter.has(klub) && !entry.ohneAbstiegsKlausel && entry.klauselAbSaisonNach !== input.seasonId) naechster = kuerzeVertrag(entry, input.seasonId);
    if (naechster !== entry) geaendert = true;
    return naechster;
  });
  if (runter.size === 0) return geaendert ? { ...gameState, rosters } : gameState;
  const vorvertraege = gameState.seasonState.vorvertraege?.map((v) =>
    !v.ausland && runter.has(v.zielTeamId) && (v.status === "offen" || v.status === "zugesagt") ? { ...v, abstiegsKuerzungVorgemerkt: true } : v,
  );
  const angebote = gameState.seasonState.angebote?.map((a) =>
    runter.has(a.kaeuferTeamId) && a.status === "angenommen" ? { ...a, abstiegsKuerzungVorgemerkt: true } : a,
  );
  return {
    ...gameState,
    rosters,
    seasonState: { ...gameState.seasonState, ...(vorvertraege ? { vorvertraege } : {}), ...(angebote ? { angebote } : {}) },
  };
}

const c = (wert: number) => (Math.round(wert * 10) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * DIE EINE ZEILE ZUR KLAUSEL (Vertrag, Verlaengern, Kauf): was beim Abstieg gilt, oder dass gerade gekuerzt ist. `eintrag` = bestehender
 * Vertrag, `null` = ein Angebot (ein neuer Vertrag hat die Klausel immer). `null` als Ergebnis = nichts zu sagen.
 */
export function abstiegsKlauselSatz(
  gameState: GameState,
  input: { teamId: string; eintrag: RosterEntry | null; gehalt: number | null },
): string | null {
  if (abstiegsKlauselFuer(gameState) !== "neu") return null;
  const { eintrag, gehalt } = input;
  const kuerzung = eintrag?.abstiegsKuerzung;
  if (kuerzung) return `Abstiegsklausel: gekürzt, nach dem Wiederaufstieg wieder ${c(kuerzung.vollesJahresgehalt)} C je Saison.`;
  if (eintrag?.ohneAbstiegsKlausel) return "Dieser Vertrag hat noch keine Abstiegsklausel.";
  if (gehalt == null || !(gehalt > 0)) return null;
  const klub = eintrag ? vertragsKlub(eintrag) : input.teamId;
  const zahlen = `${c(gehaltBeiAbstieg(gehalt))} statt ${c(gehalt)} C je Saison`;
  return getLeagueOf(gameState, klub) === "liga1"
    ? `Abstiegsklausel: bei Abstieg ${zahlen}.`
    : `Abstiegsklausel: nach einem Aufstieg und späterem Abstieg ${zahlen}.`;
}
