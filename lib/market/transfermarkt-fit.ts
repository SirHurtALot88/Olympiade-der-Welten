import { KERN_FIT, teamKernVon } from "@/lib/foundation/team-kern";
import { getTeamRaceFit, getTeamSubclassFit, getTeamSubclassFitSum } from "@/lib/market/team-fit-matrix";

type TokenizedPlayer = {
  race: string | null | undefined;
  alignment: string | null | undefined;
  subclasses: string[];
  traitsPositive: string[];
  traitsNegative: string[];
};

export type TransfermarktFitBreakdown = {
  fitRace: number;
  fitSubclasses: number;
  fitTraits: number;
  fitAlignment: number;
  teamFit: number | null;
};

export const NEGATIVE_MERCENARY_FIT_MALUS = 1.5;
export const MERCENARY_NEGATIVE_FIT_PENALTY = -NEGATIVE_MERCENARY_FIT_MALUS;
export const MERCENARY_NEGATIVE_FIT_PENALTY_REASON = "negative_fit_mercenary_penalty";
export const TRANSFERMARKT_BRACKET_STARTS = [0, 12.5, 17.5, 22.5, 30, 37.5, 45, 55, 70] as const;

export function normalizeTransfermarktToken(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  return String(value)
    .replace(/[\s-]/g, "_")
    .replace(/([A-Z])/g, "_$1")
    .toLowerCase()
    .replace(/^_/, "")
    .replace(/__+/g, "_");
}

export function toStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => String(entry ?? "").trim())
    .filter(Boolean);
}

export function getTransfermarktBracket(marketValue: number | null | undefined) {
  const value = Number(marketValue) || 0;
  const bracketValue = value > 1000 ? value / 1000 : value;

  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[1]) return 1;
  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[2]) return 2;
  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[3]) return 3;
  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[4]) return 4;
  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[5]) return 5;
  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[6]) return 6;
  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[7]) return 7;
  if (bracketValue < TRANSFERMARKT_BRACKET_STARTS[8]) return 8;
  return 9;
}

export function getTransfermarktBracketRange(bracket: number) {
  const normalizedBracket = Math.max(1, Math.min(9, Math.round(bracket)));
  const min = TRANSFERMARKT_BRACKET_STARTS[normalizedBracket - 1] ?? 0;
  const max = normalizedBracket < 9 ? TRANSFERMARKT_BRACKET_STARTS[normalizedBracket] ?? null : null;
  return { min, max };
}

export function hasMercenaryTrait(input: Pick<TokenizedPlayer, "traitsPositive" | "traitsNegative">) {
  return [...input.traitsPositive, ...input.traitsNegative].some(
    (trait) => normalizeTransfermarktToken(trait) === "mercenary",
  );
}

export function isNegativeMercenaryFitMalusExemptTeam(input: {
  teamId?: string | null;
  teamName?: string | null;
}) {
  const teamId = normalizeTransfermarktToken(input.teamId);
  const teamName = normalizeTransfermarktToken(input.teamName);
  return teamId === "w_l" || teamName === "wrecking_legionnaires";
}

export function getNegativeMercenaryFitMalus(input: {
  teamId?: string | null;
  teamName?: string | null;
  isMercenary: boolean;
  teamFit: number | null | undefined;
}) {
  if (!input.isMercenary || input.teamFit == null || input.teamFit >= 0) {
    return 0;
  }

  return isNegativeMercenaryFitMalusExemptTeam(input) ? 0 : NEGATIVE_MERCENARY_FIT_MALUS;
}

export function getMercenaryNegativeFitPenalty(input: {
  teamId?: string | null;
  teamName?: string | null;
  isMercenary: boolean;
  teamFit: number | null | undefined;
}) {
  const malus = getNegativeMercenaryFitMalus(input);
  return malus > 0 ? -malus : 0;
}

export function applyMercenaryNegativeFitPenaltyToFinalPickScore(input: {
  finalPickScoreBeforePenalty: number;
  mercenaryNegativeFitPenalty: number;
}) {
  return Number((input.finalPickScoreBeforePenalty + input.mercenaryNegativeFitPenalty).toFixed(1));
}

/** Roster token-frequency maps used by calculateTransfermarktFit. Depends ONLY on the roster, so a
 * hot loop scoring many candidates against the SAME roster should build this ONCE and pass it in
 * (via calculateTransfermarktFit's `rosterTokenCounts` option) instead of rebuilding it per candidate. */
export type TransfermarktRosterTokenCounts = {
  races: Map<string, number>;
  alignments: Map<string, number>;
  subclasses: Map<string, number>;
  traits: Map<string, number>;
};

/** Precompute the roster token counts once for reuse across many candidate fit scorings. */
export function buildTransfermarktRosterTokenCounts(players: TokenizedPlayer[]): TransfermarktRosterTokenCounts {
  return buildTokenCounts(players);
}

function buildTokenCounts(players: TokenizedPlayer[]): TransfermarktRosterTokenCounts {
  const races = new Map<string, number>();
  const alignments = new Map<string, number>();
  const subclasses = new Map<string, number>();
  const traits = new Map<string, number>();

  for (const player of players) {
    const race = normalizeTransfermarktToken(player.race);
    if (race) {
      races.set(race, (races.get(race) ?? 0) + 1);
    }

    const alignment = normalizeTransfermarktToken(player.alignment);
    if (alignment) {
      alignments.set(alignment, (alignments.get(alignment) ?? 0) + 1);
    }

    for (const subclass of player.subclasses.map(normalizeTransfermarktToken).filter(Boolean)) {
      subclasses.set(subclass, (subclasses.get(subclass) ?? 0) + 1);
    }

    for (const trait of [...player.traitsPositive, ...player.traitsNegative].map(normalizeTransfermarktToken).filter(Boolean)) {
      traits.set(trait, (traits.get(trait) ?? 0) + 1);
    }
  }

  return { races, alignments, subclasses, traits };
}

function scorePresenceToken(token: string, counts: Map<string, number>, mismatchPenalty: number) {
  if (!token) {
    return 0;
  }

  const matches = counts.get(token) ?? 0;
  return matches > 0 ? matches : mismatchPenalty;
}

function scorePresenceArray(tokens: string[], counts: Map<string, number>, mismatchPenalty: number) {
  return tokens.reduce((sum, token) => sum + scorePresenceToken(token, counts, mismatchPenalty), 0);
}

export function calculateTransfermarktFit(
  player: TokenizedPlayer,
  rosterPlayers: TokenizedPlayer[],
  options?: {
    teamId?: string | null;
    /** Precomputed roster token counts (see buildTransfermarktRosterTokenCounts). Pass this when
     * scoring MANY candidates against the same roster to avoid rebuilding it per candidate — it is a
     * pure speedup, identical to the value buildTokenCounts(rosterPlayers) would return. */
    rosterTokenCounts?: TransfermarktRosterTokenCounts;
    /** SUPERFIT (Stempel `teamKern`): Kern-Rasse und Kern-Unterklasse zaehlen 10. Nur fuer die ANZEIGE; Gehalt, Vertrag, Moral und Preis
     * lassen das Feld weg und rechnen mit der Matrix (hoechstens 5 je Merkmal). */
    superfit?: boolean;
  },
): TransfermarktFitBreakdown {
  if (!rosterPlayers.length && !options?.teamId) {
    return {
      fitRace: 0,
      fitSubclasses: 0,
      fitTraits: 0,
      fitAlignment: 0,
      teamFit: 0,
    };
  }

  const tokenCounts = options?.rosterTokenCounts ?? buildTokenCounts(rosterPlayers);
  const raceKey = normalizeTransfermarktToken(player.race);
  const alignmentKey = normalizeTransfermarktToken(player.alignment);
  const subclassKeys = player.subclasses.map(normalizeTransfermarktToken).filter(Boolean);
  const traitKeys = [...player.traitsPositive, ...player.traitsNegative].map(normalizeTransfermarktToken).filter(Boolean);

  const matrixRaceFit = getTeamRaceFit({ teamId: options?.teamId, race: player.race });
  const matrixSubclassFit = getTeamSubclassFitSum({ teamId: options?.teamId, subclasses: player.subclasses });
  const hasRosterContext = rosterPlayers.length > 0;

  const kern = options?.superfit ? teamKernVon(options.teamId) : null;
  const kernRasse = kern?.rassen?.some((rasse) => normalizeTransfermarktToken(rasse) === raceKey) ?? false;
  const kernAufschlag = (kern?.unter ?? [])
    .filter((unter) => subclassKeys.includes(normalizeTransfermarktToken(unter)))
    .reduce((sum, unter) => sum + KERN_FIT - (getTeamSubclassFit({ teamId: options?.teamId, subclass: unter }) ?? 0), 0);
  const fitRace = kernRasse ? KERN_FIT : matrixRaceFit ?? scorePresenceToken(raceKey, tokenCounts.races, -2);
  const fitAlignment = hasRosterContext ? scorePresenceToken(alignmentKey, tokenCounts.alignments, -1) : 0;
  const fitSubclasses = (matrixSubclassFit ?? scorePresenceArray(subclassKeys, tokenCounts.subclasses, -1)) + kernAufschlag;
  const fitTraits = hasRosterContext ? scorePresenceArray(traitKeys, tokenCounts.traits, -1) : 0;

  const teamFit =
    matrixRaceFit != null || matrixSubclassFit != null
      ? fitRace + fitSubclasses + fitAlignment * 2 + fitTraits * 0.8
      : fitRace * 3 + fitAlignment * 2 + fitSubclasses * 1 + fitTraits * 0.8;

  return {
    fitRace,
    fitSubclasses,
    fitTraits,
    fitAlignment,
    teamFit: Number(teamFit.toFixed(2)),
  };
}

/**
 * Die Marktregel für den Team-Fit (alter Markt, `transfermarkt-read-service`, unverändert übernommen): Ein freier Spieler mit
 * NEGATIVEM Fit zum gewählten Team wird standardmäßig nicht eingeblendet. Sichtbar sind Fit ≥ 0 und Mercenaries (die sind
 * von der Regel ausgenommen). Ohne Team (kein Fit gerechnet) bleibt alles sichtbar. `negativEinblenden` hebt die Regel auf —
 * der Schalter in Transfermarkt und Draft-Brett.
 */
export function istFitSichtbar(
  spieler: { fit: number | null | undefined; mercenary: boolean | null | undefined },
  negativEinblenden = false,
): boolean {
  if (negativEinblenden) return true;
  if (spieler.mercenary) return true;
  if (spieler.fit == null) return true;
  return spieler.fit >= 0;
}

/** Wie viele der Spieler die Regel ausblendet (für die Zahl am Schalter). */
export function zaehleFitAusgeblendet(
  spieler: ReadonlyArray<{ fit: number | null | undefined; mercenary: boolean | null | undefined }>,
): number {
  let n = 0;
  for (const s of spieler) if (!istFitSichtbar(s, false)) n += 1;
  return n;
}

/** Stufen des Fit-Schwellenfilters „Fit > X“ (Chris, 21.11.): aus, > 0, > 5, > 10, > 15, > 20. */
export const FIT_SCHWELLEN = [0, 5, 10, 15, 20] as const;

/** „aus“ als Zahl (das Filter-Gedächtnis kennt keine `null`-Startwerte). */
export const FIT_AUS = -1;

/** Reihum für den Stufen-Knopf: aus, > 0, > 5, … > 20, aus. */
export function naechsteFitSchwelle(aktuell: number | null | undefined): number {
  if (aktuell == null || aktuell < 0) return FIT_SCHWELLEN[0];
  const i = FIT_SCHWELLEN.findIndex((x) => x === aktuell);
  return i < 0 || i + 1 >= FIT_SCHWELLEN.length ? FIT_AUS : FIT_SCHWELLEN[i + 1];
}

/**
 * Fit-Schwelle: der Fit muss GRÖSSER als die Schwelle sein. Mercenaries bleiben wie bei der Sichtbarkeitsregel Ausnahme
 * (sie tragen "Merc" statt einer Fit-Zahl-Pflicht); ohne gerechneten Fit (kein Team) greift die Schwelle nicht.
 */
export function erfuelltFitSchwelle(
  spieler: { fit: number | null | undefined; mercenary: boolean | null | undefined },
  schwelle: number | null | undefined,
): boolean {
  if (schwelle == null || schwelle < 0) return true;
  if (spieler.mercenary) return true;
  if (spieler.fit == null) return true;
  return spieler.fit > schwelle;
}

/** Sortierschlüssel der Fit-Spalte: Mercenaries ohne Fit-Zahl und Spieler ohne Fit ans Ende. */
export function fitSortWert(spieler: { fit: number | null | undefined }): number | null {
  return typeof spieler.fit === "number" && Number.isFinite(spieler.fit) ? spieler.fit : null;
}
