/**
 * KADER-REGEL JE SAISON (29.11., docs/design/kader-plus2-regel-29-11.md).
 *
 * Chris am 29.11., wörtlich: „ok dann mach +2 und +40 mio zum standard für alle teams das passt dann“. Ein Ausgleich des laufenden
 * Fehlbetrags (ca. 12 C je Team und Saison) ist ausdrücklich NICHT gewünscht. Grundlage ist die Messung
 * `docs/design/kadergroesse-messung2-29-11.md`: Kader Ø 13,6, keine Teams auf Minimum, große Spieltage 95-97 % voll, rho je Spiel unverändert.
 *
 * ZWEI REGELN:
 *   plus2  Pflichtkader 10 (statt 8), Team-Opt + 2 (aus der Team-Matrix, `data/source/team-identities.json`), Maximum 16 (statt 14),
 *          Liga-Draft 18 Runden / 16 Picks / Minimum 10, Startkasse + 40 C je Team (nur die Kasse, nicht `team.budget`, wie bei der
 *          Startbudget-Staffel) und die Auffüll-Regel: der KI-Kaderplan füllt bis zum (neuen) Opt auf, nur aus Kasse über der Notrücklage;
 *          Planer und harte Sperre rechnen mit derselben Zahl (`kaufRahmen`, lib/finance/vorstand-budgetfreigabe.ts).
 *   alt    8 / Team-Opt / 14, keine Zusatzkasse, Auffüllen wie bisher (der Kaderplan zielt auf das Opt der Identität).
 *   (plus4 gibt es nur für Messungen: `OLY_MESS_KADER_PLUS=4`, Pflichtkader 12 / Opt + 4 / Maximum 18 / + 80 C.)
 *
 * „VERKAUFEN IST IMMER ERLAUBT“ bleibt unberührt: die Regel verschiebt nur Minimum, Optimum und Maximum der Kaufplanung und die Sperre
 * für KÄUFE; sie baut keine Größenbremse auf Verkäufe.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.kaderRegel`, je Saison). Jede Rechenstelle und jede Anzeige fragt
 * `kaderRegelFuer(gameState)` bzw. `kaderPlusFuer(gameState)`, nie eine Prozess-Variable. Wo kein Spielstand zur Hand ist (Funktionen, die nur
 * Team und Identität bekommen: `deriveRosterTargets`, `getTeamPlayerMax`), steht die abgeleitete Kopie `kaderPlus` an Team und Identität;
 * `withNormalizedTeamIdentityOverrides` schreibt sie bei jedem Laden und Schreiben aus dem Stempel neu.
 *
 * AB WANN: neues Spiel ab Saison 1 (Stempel und Startkasse beim Anlegen); ein laufender Spielstand ab dem NÄCHSTEN Saisonwechsel
 * (`kaderRegelFuerNeueSaison` im Saisonwechsel, dort bekommt jedes Team einmalig +40 C in die Kasse; Teams unter dem neuen Minimum kaufen im
 * Fenster nach). Eine laufende Saison ohne Stempel rechnet "alt" zu Ende. Nur Battle-Spielstände.
 *
 * SCHALTER `OLY_KADER_REGEL` (nur Server; kein NEXT_PUBLIC, weil der Spielstand die Regel trägt und die Zahlen als `kaderPlus` mitreisen):
 *   nicht gesetzt | "plus2" | "neu" | "an"   neue Saisons mit plus2 (Standard)
 *   "alt" | "aus" | "0" | "false"           neue Saisons wieder wie vorher; gestempelte Saisons behalten ihre Regel
 *   "aus-sofort"                            Notbremse: jeder Rechenweg rechnet sofort "alt" (Stempel bleibt, `kaderRegelFuer` liefert "alt")
 * MESS-SCHALTER `OLY_MESS_KADER_PLUS=0|2|4` (nur Messläufe) geht durch dieselbe Funktion und hat Vorrang vor `OLY_KADER_REGEL`;
 * `OLY_MESS_KADER_AUFFUELLEN=0` schaltet das Auffüllen im Messlauf ab (Kontrollvergleich).
 *
 * Rein, synchron, ohne node:-Importe (läuft auch im Browser).
 */
import type { GameState, SeasonState, Team } from "@/lib/data/olyDataTypes";

export type KaderRegel = "alt" | "plus2" | "plus4";

export type KaderRegelStempel = {
  /** Die Saison, für die der Stempel gilt. Ein Stempel einer anderen Saison zählt nicht. */
  seasonId: string;
  version: KaderRegel;
  /** Die Zusatzkasse ist schon in der Kasse (beim Anlegen im Startbudget, sonst gebucht zum Saisonwechsel). */
  startkasseGebucht?: boolean;
  /**
   * MINDESTKADER +1 (Chris 21.12.): zusätzliche Plätze NUR auf das Minimum (Pflichtkader, Liga-Draft-Minimum, Team-Minimum), nie auf Opt,
   * Maximum oder Startkasse. Fehlt das Feld, gilt 0 (alle Spielstände von vor dem 21.12. und `alt`). Nur neue Spiele tragen es.
   */
  minExtra?: number;
};

/** Plätze, die die Regel auf Minimum, Optimum und Maximum legt. */
export const KADER_PLUS_PLAETZE: Readonly<Record<KaderRegel, number>> = { alt: 0, plus2: 2, plus4: 4 };
/** Startkasse je Platz (Chris 29.11.: +2 -> 40 C; Messung +4 -> 80 C). */
export const KADER_STARTKASSE_JE_PLATZ_C = 20;

/** Die Grundgrößen ohne Regel. */
export const KADER_BASIS = { min: 8, max: 14, ligaDraftRunden: 16, ligaDraftPicks: 14, ligaDraftMin: 8 } as const;

export type KaderRegelSchalter = KaderRegel | "aus-sofort";

export const KADER_REGEL_VORGABE: KaderRegel = "plus2";

/**
 * DER MINDESTKADER (Chris 22.12.: „hebe bitte das absolute minimum von spielern ÜBERALL auf 12 an!“). EINE Zahl für unsere Ligen, das Ausland,
 * Mensch und KI: ein Spieltag braucht höchstens 12 Plätze (zwei 6er-Disziplinen), mit 12 Spielern ist in der Regel jede Kombination voll besetzt.
 */
export const MINDESTKADER = 12;
/** Ab diesem Ziel planen KI-Teams (Chris 22.12.: Spielerschnitt der Teams am besten 14 bis 15). */
export const KI_KADER_ZIEL_UNTEN = 14;
/** Plätze, die ein Spiel zusätzlich zur Kader-Regel auf das Minimum bekommt, damit `MINDESTKADER` gilt (plus2: 8 + 2 + 2 = 12). */
export const KADER_MIN_EXTRA_VORGABE = MINDESTKADER - KADER_BASIS.min - KADER_PLUS_PLAETZE.plus2;

/** Der Zusatz auf das Minimum für eine Regel-Version (0, wenn die Verschiebung allein schon reicht). */
function minExtraFuerVersion(version: KaderRegel): number {
  return Math.max(0, MINDESTKADER - KADER_BASIS.min - KADER_PLUS_PLAETZE[version]);
}

/** Untergrenze für das Kader-Ziel (Opt): mit dem Mindestkader 12 plant die KI mindestens `KI_KADER_ZIEL_UNTEN` Spieler. */
export function kaderOptUntergrenze(plus: number, minExtra: number): number {
  const min = KADER_BASIS.min + plus + minExtra;
  return min >= MINDESTKADER ? Math.max(min, KI_KADER_ZIEL_UNTEN) : min;
}

/**
 * SCHALTER `OLY_KADER_MIN` (nur Server): nicht gesetzt | "neu" | "an" -> Minimum 12 (neue Spiele sofort, laufende ab dem nächsten Saisonwechsel);
 * "alt" | "aus" | "0" | "false" -> neue Spiele und neue Saisons ohne Zusatzplätze (Minimum 10); "aus-sofort" -> Notbremse, jeder Rechenweg rechnet sofort ohne sie.
 */
export function kaderMinSchalter(): "neu" | "alt" | "aus-sofort" {
  const env: Record<string, string | undefined> = typeof process === "undefined" || !process.env ? {} : process.env;
  const w = (env.OLY_KADER_MIN ?? "").trim().toLowerCase();
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  return "neu";
}

function leseSchalter(wert: string | undefined): KaderRegelSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  if (w === "plus4" || w === "4") return "plus4";
  return "plus2";
}

function leseMessSchalter(wert: string | undefined): KaderRegel | null {
  const w = (wert ?? "").trim();
  if (w === "0") return "alt";
  if (w === "2") return "plus2";
  if (w === "4") return "plus4";
  return null;
}

/** Was der Schalter für NEUE Saisons verlangt. Der Mess-Schalter geht vor. Nur Server (im Browser sind beide Variablen leer). */
export function kaderRegelSchalter(): KaderRegelSchalter {
  const env: Record<string, string | undefined> = typeof process === "undefined" || !process.env ? {} : process.env;
  return leseMessSchalter(env.OLY_MESS_KADER_PLUS) ?? leseSchalter(env.OLY_KADER_REGEL) ?? KADER_REGEL_VORGABE;
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId"> & { kaderRegel?: KaderRegelStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function istBattle(gameState: RegelQuelle): boolean {
  return gameState?.scenarioMeta?.gameMode === "battle";
}

function gueltigerStempel(gameState: RegelQuelle): KaderRegelStempel | null {
  const stempel = gameState?.seasonState?.kaderRegel;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId) return null;
  if (stempel.version !== "alt" && stempel.version !== "plus2" && stempel.version !== "plus4") return null;
  return stempel;
}

/** Die Version, die ein NEUER Stempel trägt (die Notbremse stempelt wie der Standard: sie wirkt nur im Rechenweg). */
function versionFuerNeueSaison(schalter: KaderRegelSchalter = kaderRegelSchalter()): KaderRegel {
  return schalter === "aus-sofort" ? KADER_REGEL_VORGABE : schalter;
}

/** Stempel eines neuen Spiels (Saison 1): Regel nach Schalter, die Zusatzkasse steckt im Startbudget (`startbudgetStaffelFuerNeuesSpiel`). */
export function kaderRegelFuerNeuesSpiel(seasonId: string, schalter: KaderRegelSchalter = kaderRegelSchalter()): KaderRegelStempel {
  const version = versionFuerNeueSaison(schalter);
  const minExtra = version !== "alt" && kaderMinSchalter() !== "alt" ? minExtraFuerVersion(version) : 0;
  return { seasonId, version, startkasseGebucht: true, ...(minExtra > 0 ? { minExtra } : {}) };
}

/**
 * Stempel der NÄCHSTEN Saison (Saisonwechsel, preseason-workflow-service.ts). Die Zusatzkasse ist noch nicht gebucht, wenn die Regel
 * mehr Plätze trägt als die der Vorsaison; sonst bleibt nichts zu buchen. Nur Battle-Spielstände (sonst `undefined`).
 */
export function kaderRegelFuerNeueSaison(
  gameState: RegelQuelle,
  nextSeasonId: string,
  schalter: KaderRegelSchalter = kaderRegelSchalter(),
): KaderRegelStempel | undefined {
  if (!istBattle(gameState)) return undefined;
  const version = versionFuerNeueSaison(schalter);
  const vorherStempel = gueltigerStempel(gameState);
  const vorher = KADER_PLUS_PLAETZE[vorherStempel?.version ?? "alt"];
  // Mindestkader 12 (Chris 22.12.: „ÜBERALL“): auch laufende Spiele bekommen ihn zum Saisonwechsel; wer darunter liegt, wird nicht gesperrt, sondern
  // füllt im Wechselfenster auf. Der Rückweg `OLY_KADER_MIN=alt` nimmt die Zusatzplätze zur neuen Saison zurück.
  const minExtra = version !== "alt" && kaderMinSchalter() !== "alt" ? minExtraFuerVersion(version) : 0;
  return { seasonId: nextSeasonId, version, startkasseGebucht: KADER_PLUS_PLAETZE[version] <= vorher, ...(minExtra > 0 ? { minExtra } : {}) };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): ein Battle-Spielstand ohne gültigen Stempel
 * der laufenden Saison bekommt "alt" -- die Saison rechnet wie bisher zu Ende, ab dem nächsten Saisonwechsel gilt der Schalter.
 * Rein und idempotent; dieselbe Referenz, wenn nichts zu tun ist.
 */
export function stempleKaderRegel<T extends NonNullable<RegelQuelle> & Pick<GameState, "seasonState">>(gameState: T): T {
  if (!gameState?.seasonState || !istBattle(gameState)) return gameState;
  const seasonId = saisonIdVon(gameState);
  if (!seasonId || gueltigerStempel(gameState)) return gameState;
  const alt: KaderRegelStempel = { seasonId, version: "alt", startkasseGebucht: true };
  return { ...gameState, seasonState: { ...gameState.seasonState, kaderRegel: alt } };
}

/**
 * DIE REGEL DER LAUFENDEN SAISON -- die einzige Abfrage für Kaufplanung, Sperre, Draft, Identitäten und Anzeige. Notbremse
 * `aus-sofort` (Server): immer "alt". Ohne Stempel (Spielstand von vor dem 29.11., Rechentests, Manager-Modus): "alt".
 */
export function kaderRegelFuer(gameState: RegelQuelle): KaderRegel {
  if (!istBattle(gameState)) return "alt";
  if (kaderRegelSchalter() === "aus-sofort") return "alt";
  return gueltigerStempel(gameState)?.version ?? "alt";
}

/** Plätze, um die Minimum, Optimum und Maximum der laufenden Saison verschoben sind (0, 2; im Messlauf 4). */
export function kaderPlusFuer(gameState: RegelQuelle): number {
  return KADER_PLUS_PLAETZE[kaderRegelFuer(gameState)];
}

/**
 * MINDESTKADER +1: Zusatzplätze der laufenden Saison NUR auf das Minimum (0 ohne Stempelfeld, ohne Battle, mit Notbremse `OLY_KADER_MIN=aus-sofort`).
 * Gezeigt = gebucht: die einzige Abfrage für Pflichtkader, Liga-Draft-Minimum und Team-Minimum.
 */
export function kaderMinExtraFuer(gameState: RegelQuelle): number {
  if (!istBattle(gameState)) return 0;
  if (kaderRegelFuer(gameState) === "alt") return 0;
  if (kaderMinSchalter() === "aus-sofort") return 0;
  const v = gueltigerStempel(gameState)?.minExtra;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

/** Verschiebung des MINIMUMS der laufenden Saison: `kaderPlusFuer` plus Mindestkader-Zusatz. Für jede Rechnung, die ein Minimum aus `8 + plus` bildet. */
export function kaderMinPlusFuer(gameState: RegelQuelle): number {
  return kaderPlusFuer(gameState) + kaderMinExtraFuer(gameState);
}

/** Zusatz-Startkasse je Team in C für eine Verschiebung (0 -> 0, 2 -> 40, 4 -> 80). */
export function kaderStartkassePlusFuer(plus: number): number {
  return plus > 0 ? plus * KADER_STARTKASSE_JE_PLATZ_C : 0;
}

/** Zusatz-Startkasse, die ein NEUES Spiel nach dem Schalter bekommt (fließt in den Aufschlag der Startbudget-Staffel). */
export function kaderStartkasseFuerNeuesSpiel(schalter: KaderRegelSchalter = kaderRegelSchalter()): number {
  return kaderStartkassePlusFuer(KADER_PLUS_PLAETZE[versionFuerNeueSaison(schalter)]);
}

/** Alle festen Grenzen einer Verschiebung. */
export function kaderGrenzenFuerPlus(plus: number, minExtra = 0) {
  return {
    plus,
    pflichtkader: KADER_BASIS.min + plus + minExtra,
    maximum: KADER_BASIS.max + plus,
    ligaDraftRunden: KADER_BASIS.ligaDraftRunden + plus,
    ligaDraftPicks: KADER_BASIS.ligaDraftPicks + plus,
    ligaDraftMin: KADER_BASIS.ligaDraftMin + plus + minExtra,
  };
}

/** Alle festen Grenzen der laufenden Saison eines Spielstands. */
export function kaderGrenzenFuer(gameState: RegelQuelle) {
  return kaderGrenzenFuerPlus(kaderPlusFuer(gameState), kaderMinExtraFuer(gameState));
}

/** Die Verschiebung, die an Team oder Identität als abgeleitete Kopie hängt (fehlt = 0). */
export function kaderPlusVon(...quellen: Array<{ kaderPlus?: number | null } | null | undefined>): number {
  for (const q of quellen) {
    const v = q?.kaderPlus;
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  }
  return 0;
}

/** Mindestkader-Zusatz aus der abgeleiteten Kopie an Team oder Identität (0 ohne). */
export function kaderMinExtraVon(...quellen: Array<{ kaderMinExtra?: number | null } | null | undefined>): number {
  for (const q of quellen) {
    const v = q?.kaderMinExtra;
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  }
  return 0;
}

/**
 * Füllt der KI-Kaderplan in dieser Saison bis zum (verschobenen) Opt auf? Teil der Regel (nur mit Verschiebung). Im Messlauf schaltet
 * `OLY_MESS_KADER_AUFFUELLEN=0` es ab (Kontrollvergleich „wie in der ersten Messung“).
 */
export function kaderFuelltBisOpt(gameState: RegelQuelle): boolean {
  if (kaderPlusFuer(gameState) === 0) return false;
  if (typeof process === "undefined" || !process.env) return true;
  return (process.env.OLY_MESS_KADER_AUFFUELLEN ?? "").trim() !== "0";
}

/**
 * Team-Opt und Team-Minimum der Identitäten aus der Team-Matrix um die Verschiebung anheben. Die Quelle wird bei jedem Laden neu gelesen
 * (`buildResolvedTeamIdentities`), deshalb sitzt die Verschiebung hier und nicht in den gespeicherten Zeilen. Ohne Verschiebung dieselbe Liste.
 */
export function verschiebeIdentitaetsOpt<T extends { playerOpt?: number | null; playerMin?: number | null; kaderPlus?: number; kaderMinExtra?: number }>(
  zeilen: T[],
  plus: number,
  minExtra = 0,
): T[] {
  if (!(plus > 0)) return zeilen;
  const zielUnten = kaderOptUntergrenze(plus, minExtra);
  return zeilen.map((z) => ({
    ...z,
    // Mindestkader +1: das Team-Minimum liegt nie unter dem Boden `8 + plus + minExtra`; ein Team, dessen Tabellen-Minimum schon höher liegt, behält es
    // (kein Stapeln). Das Opt fällt nie unter das so verschobene Minimum.
    ...(typeof z.playerMin === "number" ? { playerMin: Math.max(z.playerMin + plus, KADER_BASIS.min + plus + minExtra) } : {}),
    ...(typeof z.playerOpt === "number"
      ? { playerOpt: Math.max(z.playerOpt + plus, typeof z.playerMin === "number" ? Math.max(z.playerMin + plus, KADER_BASIS.min + plus + minExtra) : 0, minExtra > 0 ? zielUnten : 0) }
      : {}),
    kaderPlus: plus,
    ...(minExtra > 0 ? { kaderMinExtra: minExtra } : {}),
  }));
}

/**
 * SAISONWECHSEL (preseason-workflow-service.ts): bringt die Folgen der neuen Regel in den Spielstand der neuen Saison.
 *  - Zusatz-Startkasse: hat der neue Stempel mehr Plaetze als der der Vorsaison und ist die Kasse noch nicht gebucht, bekommt jedes Team
 *    einmalig `kaderStartkassePlusFuer(delta)` in die Kasse (nur `cash`, nicht `budget`); danach steht `startkasseGebucht`.
 *  - Gespeicherte Strategieprofile tragen `rosterMinTarget`/`rosterOptTarget` als Zahl; sie wandern um dieselbe Anzahl Plaetze mit.
 * `delta` = Plaetze der neuen Regel minus Plaetze der Vorsaison. Rein; dieselbe Referenz, wenn es nichts zu tun gibt.
 */
export function bucheKaderRegelZumSaisonwechsel<T extends Pick<GameState, "teams" | "seasonState">>(
  vorherigerSpielstand: RegelQuelle,
  naechsterSpielstand: T,
): T {
  const stempel = naechsterSpielstand.seasonState?.kaderRegel;
  if (!stempel) return naechsterSpielstand;
  const vorher = KADER_PLUS_PLAETZE[gueltigerStempel(vorherigerSpielstand)?.version ?? "alt"];
  const delta = KADER_PLUS_PLAETZE[stempel.version] - vorher;
  // Genau einmal je Wechsel: ist der Stempel schon gebucht (Kasse UND Strategieziele), aendert ein zweiter Aufruf nichts mehr.
  if (stempel.startkasseGebucht) return naechsterSpielstand;
  const kasseOffen = true;
  const zuschlag = kasseOffen ? kaderStartkassePlusFuer(delta) : 0;
  const teams: Team[] =
    zuschlag > 0
      ? naechsterSpielstand.teams.map((team) => ({ ...team, cash: Math.round(((team.cash ?? 0) + zuschlag) * 100) / 100 }))
      : naechsterSpielstand.teams;
  const profile = naechsterSpielstand.seasonState.teamStrategyProfiles;
  const verschobeneProfile =
    delta !== 0 && profile
      ? Object.fromEntries(
          Object.entries(profile).map(([teamId, p]) => [
            teamId,
            {
              ...p,
              ...(typeof p.rosterMinTarget === "number" ? { rosterMinTarget: p.rosterMinTarget + delta } : {}),
              ...(typeof p.rosterOptTarget === "number" ? { rosterOptTarget: p.rosterOptTarget + delta } : {}),
            },
          ]),
        )
      : profile;
  return {
    ...naechsterSpielstand,
    teams,
    seasonState: {
      ...naechsterSpielstand.seasonState,
      kaderRegel: { ...stempel, startkasseGebucht: true },
      ...(verschobeneProfile ? { teamStrategyProfiles: verschobeneProfile } : {}),
    },
  };
}
