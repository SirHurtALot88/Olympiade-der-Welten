import type { GamePhase, SeasonEconomyFactorRecord, SeasonState } from "@/lib/data/olyDataTypes";
import { BOERSE, boerseSchritt } from "@/lib/season/welt-boerse";

export const SEASON_ECONOMY_FACTOR_WINDOW_SIZE = 5;

/**
 * Die Stationen der Saisonende-Kette — dort steht `horizonIndex 0` noch auf der ABGELAUFENEN Saison.
 *
 * WARUM ES DIESE LISTE BRAUCHT: das Fenster rueckt erst im LETZTEN Schritt der Kette vor
 * (`next_season_setup` ruft `advanceSeasonEconomyFactorWindow` und setzt dabei die Phase auf
 * `season_active`, siehe preseason-workflow-service.ts). Alles davor — Verkaeufe, Verlaengerungen,
 * Ablösungen — entscheidet also ueber eine Saison, deren Faktor im Fenster schon als
 * `horizonIndex 1` steht, waehrend `horizonIndex 0` noch die gerade abgerechnete Saison beschreibt.
 * Wer in diesen Phasen `horizonIndex 0` liest, liest einen bekannten Wert der falschen Saison.
 *
 * NICHT in der Liste und mit Absicht: `season_active` (die neue Saison laeuft bereits, das Fenster
 * ist schon vorgerueckt — dort ist `horizonIndex 0` richtig; in genau diesem Fenster wird auch
 * gekauft, siehe `isEarlySeasonTransferSetup` in transfer-window-policy.ts), `lineup_setup`,
 * `next_season_ready` (beide hinter dem Vorruecken) und `preseason_management` (nur noch der
 * frische Aufbau vor dem allerersten Spieltag eines neuen Spiels).
 */
const PHASEN_VOR_DEM_FAKTOR_VORRUECKEN = new Set<GamePhase>([
  "season_completed",
  "season_review",
  "season_rewards",
  "player_development",
  "karriereenden",
  "season_end_management",
  "transfer_sell_phase",
  "transfer_buy_phase",
]);

/**
 * Steht das Faktor-Fenster noch auf der ABGELAUFENEN Saison? Dann betrifft jede Entscheidung, die
 * jetzt getroffen wird, die Saison auf `horizonIndex 1`.
 *
 * Hier und nicht bei der KI: es ist eine Aussage ueber das Fenster dieser Datei, nicht ueber die
 * Verwendung. Ohne Phase (Altstaende) gilt `season_active` — dieselbe Annahme wie ueberall sonst im
 * Baum.
 */
export function isBeforeSeasonEconomyFactorAdvance(gamePhase: GamePhase | string | null | undefined): boolean {
  return PHASEN_VOR_DEM_FAKTOR_VORRUECKEN.has((gamePhase ?? "season_active") as GamePhase);
}

/**
 * Uniform shift added to BOTH the default per-season pattern AND the random roll range (both ends), so the
 * whole salary-factor distribution can be raised/lowered with one knob. Default 0 (neutral, owner decision):
 * the salary factor must stay THE dominant payout scaler without an artificial upward drift. A same-seed A/B
 * had previously shown shift 0.1 makes the whole league MW+Cash ~+10% richer per season with the top/bottom
 * gap essentially unchanged (peak Schere 1.87 vs 1.84, <2.0) — but that lift COMPOUNDS across seasons, so it
 * was removed to avoid multi-season inflation. Set OLY_SALARY_FACTOR_SHIFT=0.1 to restore the upward-trending
 * pattern; keep any value modest because it compounds.
 */
const SALARY_FACTOR_SHIFT = Number(process.env.OLY_SALARY_FACTOR_SHIFT ?? 0) || 0;
/**
 * Random roll span for the salary factor, both ends shiftable via SALARY_FACTOR_SHIFT. This is the
 * canonical span every season's factor is drawn from — [0.82, 1.24] at the neutral shift. The old
 * design pinned Season 1 (and its carried-forward window) to a fixed sheet pattern whose first value
 * was 1.09, so every new game started at exactly 1.09. Per owner request the factor must be a fresh
 * random draw within this span for EVERY new game and EVERY follow-up season (deterministic per save
 * via the seeded roll, so it stays stable across reloads and prize/economy re-reads within a season).
 * The only thing that pins the factor to scripted values now is an explicit balancing pattern
 * (OLY_LONG_RUN_SALARY_FACTOR_PATTERN); normal gameplay always rolls.
 */
const SALARY_FACTOR_ROLL_MIN = 0.82 + SALARY_FACTOR_SHIFT;
const SALARY_FACTOR_ROLL_WIDTH = 0.42;

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * Die laufende Nummer einer Saison aus ihrer Id ("season-3" → 3).
 *
 * Exportiert, weil das Fenster seine Horizonte nur relativ beschriftet ("Season +2"). Wer die
 * Faktoren dem Spieler zeigt, braucht die ECHTE Saisonnummer ("Saison 5") — und die darf nicht
 * daneben nochmal aus der Id geparst werden, sonst haetten zwei Stellen eine eigene Meinung
 * darueber, was "die naechste Saison" heisst.
 */
export function parseSeasonNumber(seasonId: string) {
  const parsed = Number(seasonId.match(/(\d+)$/)?.[1] ?? 1);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function getHorizonLabel(horizonIndex: number) {
  return horizonIndex === 0 ? "Aktuell" : `Season +${horizonIndex}`;
}

function hashToUint(input: string) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createSeededRandom(seed: string) {
  let state = hashToUint(seed) || 1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 1 | state);
    state ^= state + Math.imul(state ^ (state >>> 7), 61 | state);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
}

function rollFutureSeasonFactor(seed: string) {
  const random = createSeededRandom(seed);
  return round2(SALARY_FACTOR_ROLL_MIN + random() * SALARY_FACTOR_ROLL_WIDTH);
}

/**
 * Reads OLY_LONG_RUN_SALARY_FACTOR_PATTERN, e.g. "1.18,1.15,0.85,0.85,0.88" for Season 1-5.
 * Used only for the initial (Season 1, unseeded) window so balancing runs can deterministically
 * script "N good seasons then M bad seasons" scenarios instead of relying on the randomized
 * factor rolls. The window then shifts season-by-season via advanceSeasonEconomyFactorWindow as usual.
 */
export function parseSalaryFactorPatternEnv(): number[] | null {
  const raw = process.env.OLY_LONG_RUN_SALARY_FACTOR_PATTERN;
  if (!raw || !raw.trim()) return null;
  const values = raw
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((value) => Number.isFinite(value) && value > 0);
  return values.length > 0 ? values.map(round2) : null;
}

/**
 * WELT-BÖRSE (Stempel weltBoerse, lib/season/welt-boerse.ts): der Faktor einer Saison aus dem der Vorsaison. Der Zufall hängt nur an der
 * absoluten Saisonnummer (nicht an dem Zeitpunkt, zu dem gewürfelt wird), also stabil über Neuladen und Wiederholung.
 */
function boerseFaktorFuerSaison(saveId: string, absolutNummer: number, vorher: number) {
  return boerseSchritt(vorher, createSeededRandom(`${saveId}:welt-boerse:${absolutNummer}`));
}

/**
 * VORHERSAGE (Chris, 01.01.): die Faktoren stehen je Saison fest (Kette ab der laufenden Saison), gezeigt wird fuer die vier
 * naechsten nur eine Spanne, in der der echte Wert IMMER liegt. Die Abstaende nach unten und oben sind getrennt gewuerfelt
 * (je Zielsaison fest) und wachsen mit der Entfernung um eigene Zufallsschritte: die Spanne wird beim Naeherruecken nur enger,
 * der Wert liegt nicht in der Mitte und laesst sich aus zwei Ansichten nicht ausrechnen. Der echte Wert steht NIE im Fenster,
 * dort steht die Mitte der Spanne; alle Leser des Fensters sehen also nur die Vorhersage.
 */
export type VorhersageWort = "Krise" | "schwach" | "normal" | "gut" | "Boom";
export type FaktorVorhersage = { von: number; bis: number; mitte: number; wort: VorhersageWort };

/** Das Wort kommt allein aus der gezeigten Spanne. */
function wortFuer(mitte: number): VorhersageWort {
  if (mitte < 0.86) return "Krise";
  if (mitte < 0.95) return "schwach";
  if (mitte <= 1.05) return "normal";
  return mitte <= 1.15 ? "gut" : "Boom";
}

const inGrenzen = (x: number) => round2(Math.min(BOERSE.max, Math.max(BOERSE.min, x)));

/** Abstand vom echten Wert zu einem Rand: Grundabstand 0,02 bis 0,08, je weitere Saison Entfernung 0,01 bis 0,05 dazu. */
function randAbstand(saveId: string, zielSaison: number, seite: "unten" | "oben", abstand: number) {
  const u = createSeededRandom(`${saveId}:welt-boerse:vorhersage:${zielSaison}:${seite}`);
  let weite = 0.02 + 0.06 * u();
  for (let j = 2; j <= abstand; j += 1) weite += 0.01 + 0.04 * u();
  return weite;
}

function vorhersageRechnen(saveId: string, saison: number, abstand: number, aktuell: number): FaktorVorhersage {
  let f = aktuell;
  for (let k = saison + 1; k <= saison + abstand; k += 1) f = boerseFaktorFuerSaison(saveId, k, f);
  const von = inGrenzen(f - randAbstand(saveId, saison + abstand, "unten", abstand));
  const bis = inGrenzen(f + randAbstand(saveId, saison + abstand, "oben", abstand));
  const mitte = round2((von + bis) / 2);
  return { von, bis, mitte, wort: wortFuer(mitte) };
}

/** Vorhersage zu einem Eintrag des Fensters; `null` fuer die laufende Saison und den alten Wuerfel. Braucht nur das Fenster. */
export function faktorVorhersage(
  fenster: ReadonlyArray<SeasonEconomyFactorRecord>,
  eintrag: SeasonEconomyFactorRecord,
): FaktorVorhersage | null {
  const dieser = fenster.filter((r) => r.seasonId === eintrag.seasonId);
  if (eintrag.horizonIndex < 1 || !dieser.some((r) => r.source === "prognose")) return null;
  const aktuell = dieser.find((r) => r.horizonIndex === 0);
  const saveId = aktuell?.rollSeed?.split(":welt-boerse:")[0] ?? dieser.find((r) => r.horizonIndex === 1)?.rollSeed?.split(":welt-boerse:")[0];
  if (!aktuell || !saveId) return null;
  return vorhersageRechnen(saveId, parseSeasonNumber(eintrag.seasonId), eintrag.horizonIndex, aktuell.factor);
}

const komma2 = (v: number) => v.toFixed(2).replace(".", ",");
/** „0,94 bis 1,06“; `mal` fuer Anzeigen, die den Faktor mit dem Grundwert der Einnahme-Regel zeigen. */
export function spanneText(v: Pick<FaktorVorhersage, "von" | "bis">, mal = 1) {
  return `${komma2(v.von * mal)} bis ${komma2(v.bis * mal)}`;
}

/** Die laufende Saison steht fest, die vier naechsten zeigt das Fenster als Vorhersage (`welt-boerse.ts` Baustein C). */
function boerseFenster(input: {
  saveId: string;
  seasonId: string;
  generatedAt: string;
  /** Faktor der laufenden Saison, wenn er schon feststeht (Fortschreibung); sonst wird er aus der Kette ab Saison 1 gewürfelt. */
  aktuell?: number | null;
}): SeasonEconomyFactorRecord[] {
  const nummer = parseSeasonNumber(input.seasonId);
  let aktuell: number = input.aktuell ?? BOERSE.mittel;
  if (input.aktuell == null) {
    for (let k = 1; k <= nummer; k += 1) aktuell = boerseFaktorFuerSaison(input.saveId, k, aktuell);
  }
  return Array.from({ length: SEASON_ECONOMY_FACTOR_WINDOW_SIZE }, (_, horizonIndex) => {
    const fest = horizonIndex === 0;
    return {
      seasonId: input.seasonId,
      seasonLabel: getHorizonLabel(horizonIndex),
      horizonIndex,
      factor: fest ? aktuell : vorhersageRechnen(input.saveId, nummer, horizonIndex, aktuell).mitte,
      source: fest ? "rolled" : "prognose",
      rollSeed: fest ? `${input.saveId}:welt-boerse:${nummer}` : null,
      carriedFromSeasonId: null,
      generatedAt: input.generatedAt,
    } satisfies SeasonEconomyFactorRecord;
  });
}

function buildSeedWindow(input: {
  saveId: string;
  seasonId: string;
  patternFactors?: number[] | null;
  generatedAt?: string;
  /** Welt-Börse statt gleichverteiltem Würfel (nur wenn kein festes Muster vorgegeben ist). */
  boerse?: boolean;
}) {
  const seasonOffset = parseSeasonNumber(input.seasonId) - 1;
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  if (input.boerse && !(input.patternFactors ?? parseSalaryFactorPatternEnv())) {
    return boerseFenster({ saveId: input.saveId, seasonId: input.seasonId, generatedAt });
  }
  // Scripted balancing pattern (explicit param or OLY_LONG_RUN_SALARY_FACTOR_PATTERN) pins the factor;
  // otherwise every horizon is a fresh per-save random draw within the salary-factor span. This is what
  // makes a new game start on a random factor instead of the old fixed 1.09.
  const pattern = input.patternFactors ?? parseSalaryFactorPatternEnv();

  return Array.from({ length: SEASON_ECONOMY_FACTOR_WINDOW_SIZE }, (_, horizonIndex) => {
    const absoluteIndex = seasonOffset + horizonIndex;
    const scripted = pattern?.[absoluteIndex];
    const hasScripted = typeof scripted === "number" && Number.isFinite(scripted);
    const rollSeed = `${input.saveId}:${input.seasonId}:season-economy-factor:${absoluteIndex + 1}`;
    return {
      seasonId: input.seasonId,
      seasonLabel: getHorizonLabel(horizonIndex),
      horizonIndex,
      factor: hasScripted ? round2(scripted as number) : rollFutureSeasonFactor(rollSeed),
      source: hasScripted ? "sheet_seed" : "rolled",
      rollSeed: hasScripted ? null : rollSeed,
      carriedFromSeasonId: null,
      generatedAt,
    } satisfies SeasonEconomyFactorRecord;
  });
}

function normalizeWindow(records: SeasonEconomyFactorRecord[], seasonId: string) {
  return records
    .filter((record) => record.seasonId === seasonId)
    .sort((left, right) => left.horizonIndex - right.horizonIndex)
    .slice(0, SEASON_ECONOMY_FACTOR_WINDOW_SIZE)
    .map((record, horizonIndex) => ({
      ...record,
      seasonLabel: getHorizonLabel(horizonIndex),
      horizonIndex,
      factor: round2(record.factor),
    }));
}

export function getSeasonEconomyFactorWindow(input: {
  saveId: string;
  seasonId: string;
  seasonState?: Pick<SeasonState, "seasonEconomyFactors">;
  /**
   * Explicit scripted balancing pattern (Season 1-indexed). When omitted, buildSeedWindow falls back
   * to OLY_LONG_RUN_SALARY_FACTOR_PATTERN; when that is unset too (normal gameplay) every season's
   * factor is a fresh per-save random roll within the salary-factor span.
   */
  patternFactors?: number[] | null;
  /** Welt-Börse (Stempel weltBoerse): nur für das Seed-Fenster einer neuen Saison ohne gespeichertes Fenster. */
  boerse?: boolean;
}) {
  const existingWindow = normalizeWindow(input.seasonState?.seasonEconomyFactors ?? [], input.seasonId);
  if (existingWindow.length === SEASON_ECONOMY_FACTOR_WINDOW_SIZE) {
    return existingWindow;
  }

  return buildSeedWindow(input);
}

export function advanceSeasonEconomyFactorWindow(input: {
  saveId: string;
  fromSeasonId: string;
  toSeasonId: string;
  seasonState?: Pick<SeasonState, "seasonEconomyFactors">;
  // 2026-07-04: lets a scripted multi-season pattern (see parseSalaryFactorPatternEnv) reach beyond
  // the initial 5-value seed window. Without this, only the first SEASON_ECONOMY_FACTOR_WINDOW_SIZE
  // (5) pattern values were ever consumed (buildSeedWindow only runs once, at season-1, and slices
  // to a 5-length window) — any pattern entries beyond index 4 were silently dropped and every later
  // season's factor fell back to a deterministic-but-uncontrolled random roll instead of the
  // caller's intended value. Passing the same pattern array on every advance call lets a 10 (or
  // longer) season pattern stay in full effect for the whole run.
  patternFactors?: number[] | null;
  /**
   * Welt-Börse (Stempel weltBoerse): nur Aktuell steht im Fenster, +1 bis +4 sind eine Vorhersage; der Faktor der neuen Saison folgt aus
   * der laufenden (Beharrung, Einbrüche). Ein festes Muster (Balancing-Läufe) hat Vorrang.
   */
  boerse?: boolean;
}) {
  const now = new Date().toISOString();
  const currentWindow = getSeasonEconomyFactorWindow({
    saveId: input.saveId,
    seasonId: input.fromSeasonId,
    seasonState: input.seasonState,
  });
  if (input.boerse && !input.patternFactors?.length && !parseSalaryFactorPatternEnv()) {
    // Der echte Faktor der neuen Saison steht nicht im Fenster: er folgt aus der laufenden Saison und dem Seed der neuen.
    const laufend = currentWindow[0]?.factor ?? BOERSE.mittel;
    const aktuell = boerseFaktorFuerSaison(input.saveId, parseSeasonNumber(input.toSeasonId), laufend);
    const nextWindow = boerseFenster({ saveId: input.saveId, seasonId: input.toSeasonId, generatedAt: now, aktuell }).map((record) => ({
      ...record,
      carriedFromSeasonId: input.fromSeasonId,
    }));
    return { previousWindow: currentWindow, nextWindow, rerolledSeasonPlus4: nextWindow[SEASON_ECONOMY_FACTOR_WINDOW_SIZE - 1]! };
  }
  const newRollSeed = `${input.saveId}:${input.toSeasonId}:season-economy-factor:new-s-plus-4`;
  // The newly-revealed horizon+4 slot corresponds to absolute season number
  // parseSeasonNumber(toSeasonId) + (WINDOW_SIZE - 1), i.e. 0-based index into patternFactors.
  const newSlotAbsoluteIndex = parseSeasonNumber(input.toSeasonId) - 1 + (SEASON_ECONOMY_FACTOR_WINDOW_SIZE - 1);
  const patternValueForNewSlot = input.patternFactors?.[newSlotAbsoluteIndex];
  const hasPatternValue = typeof patternValueForNewSlot === "number" && Number.isFinite(patternValueForNewSlot);
  const nextWindow: SeasonEconomyFactorRecord[] = Array.from({ length: SEASON_ECONOMY_FACTOR_WINDOW_SIZE }, (_, horizonIndex) => {
    const carried = currentWindow[horizonIndex + 1] ?? null;
    if (carried) {
      return {
        ...carried,
        seasonId: input.toSeasonId,
        seasonLabel: getHorizonLabel(horizonIndex),
        horizonIndex,
        source: carried.source === "rolled" ? "rolled" : "carried",
        carriedFromSeasonId: input.fromSeasonId,
        generatedAt: now,
      };
    }

    return {
      seasonId: input.toSeasonId,
      seasonLabel: getHorizonLabel(horizonIndex),
      horizonIndex,
      factor: hasPatternValue ? round2(patternValueForNewSlot) : rollFutureSeasonFactor(newRollSeed),
      source: hasPatternValue ? "sheet_seed" : "rolled",
      rollSeed: hasPatternValue ? null : newRollSeed,
      carriedFromSeasonId: input.fromSeasonId,
      generatedAt: now,
    };
  });

  return {
    previousWindow: currentWindow,
    nextWindow,
    rerolledSeasonPlus4: nextWindow[SEASON_ECONOMY_FACTOR_WINDOW_SIZE - 1],
  };
}
