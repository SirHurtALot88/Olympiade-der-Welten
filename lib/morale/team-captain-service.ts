import { werbeKurveFuer } from "@/lib/marketing/marketing-regel";
import type { GameState, Player, TeamCaptainRecord } from "@/lib/data/olyDataTypes";
import { BOARD_V2_CAPTAIN } from "@/lib/board/board-objectives-config";
import { getCachedPlayerRatingContractMap, mvsBetrag } from "@/lib/foundation/player-rating-contract";
import {
  CAPTAIN_TEAM_POWER_EFFECT_FACTOR,
  CAPTAIN_TEAM_POWER_MAX_PCT,
  areTeamPowersEnabled,
} from "@/lib/lineups/team-powers";
import { buildTeamPlayerDemandMap } from "@/lib/morale/player-demands-service";
import { anzahlGebuchterSpieltage, baueKapitaensDatensatz, kapitaensVorschlag, naechsterSpieltag, profilStandVon } from "@/lib/morale/kapitaens-binde";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";

const CAPTAIN_POSITIVE_TRAITS = new Set(["eloquent", "motivated", "ambitious", "disciplined", "resourceful", "loyal"]);

function normalizeTrait(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function getTraits(player: Pick<Player, "traitsPositive" | "traitsNegative">) {
  return [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map(normalizeTrait).filter(Boolean);
}


function round(value: number, digits = 1) {
  return Number(value.toFixed(digits));
}

/**
 * Erklaersatz des Kapitaens. Verspricht nur, was wirkt (07.12.): Team-Powers sind abgeschaltet, der Rivalitaets-Druck kommt in der Arena nicht
 * an; mit Regel "profil" nennt der Satz die acht Wirkungen.
 */
export function getTeamCaptainEffectsTooltip(gameState?: Parameters<typeof kapitaensProfilAktiv>[0]) {
  if (gameState && kapitaensProfilAktiv(gameState)) {
    const strahl = werbeKurveFuer(gameState as Parameters<typeof werbeKurveFuer>[0]) === "star" ? "Werbe-Ärger" : "Werbegeld";
    return "Der Saison-Kapitän bringt ein Profil aus acht Wirkungen: Rückhalt, Aufrichten und Kabinenfrieden (Moral), Draht zum Vorstand, Strahlkraft (" + strahl + "), Spielplan und Nervenstärke (Form in der Wertung, zusammen höchstens +3,0) und Härte (Erschöpfung). Jede Wirkung ist eine Stufe von −2 bis +5.";
  }
  return areTeamPowersEnabled()
    ? "Der Saison-Kapitän puffert Moral, nimmt Druck vom Vorstand und verstärkt eine gespielte Team-Power leicht."
    : "Der Saison-Kapitän puffert Moral bei verfehlten Forderungen und nimmt Druck vom Vorstand.";
}

/**
 * Ein Kapitäns-Effekt mit vollstaendiger Herleitung fuer die UI.
 *
 * Hintergrund: die Chips zeigten nur Rohwerte ("Power +8%"), was zwei Dinge
 * verschwieg — der Team-Power-Wert wird real geviertelt und wirkt nur mit einer
 * gespielten Team-Power, und die Vorstands-Daempfung tauchte gar nicht auf,
 * obwohl sie der wohl wichtigste Effekt ist. `formula` macht jeden Wert aus dem
 * Fuehrungswert nachrechenbar, `caveat` nennt die Bedingung.
 */
export type CaptainEffectExplanation = {
  key: "morale" | "rivalry" | "boardPressure" | "teamPower";
  label: string;
  /** Bereits formatierter Anzeigewert inkl. Vorzeichen/Einheit. */
  displayValue: string;
  /** Herleitung aus dem Führungswert, z. B. "Führung 75,6 ÷ 18 · max 6". */
  formula: string;
  /** Worauf der Effekt konkret wirkt. */
  appliesTo: string;
  /** Einschraenkung, ohne die der Wert irrefuehrend waere. */
  caveat: string | null;
  /** Fertige Zeile fuer ein `title`-Attribut. */
  tooltip: string;
};

function formatDe(value: number, digits = 1) {
  return value.toFixed(digits).replace(".", ",");
}

/**
 * Zerlegt die Kapitäns-Effekte in nachvollziehbare Einzelposten.
 *
 * Bewusst NICHT enthalten ist `conflictSoftenChancePct`: das Feld wird zwar
 * berechnet und gespeichert, aber von keiner Spiellogik gelesen (nur Typen,
 * Test-Fixtures und ein Audit-Skript referenzieren es). Es als Effekt
 * anzuzeigen wuerde eine Wirkung versprechen, die es nicht gibt.
 */
export function buildCaptainEffectExplanations(record: {
  leadershipScore: number;
  effects: Pick<
    TeamCaptainRecord["effects"],
    "moraleBuffer" | "rivalryPressureReductionPct" | "teamPowerModifierPct"
  >;
}): CaptainEffectExplanation[] {
  const score = record.leadershipScore;
  const effects = record.effects;
  // Wirksamer Team-Power-Aufschlag — dieselbe Konstante wie in der Auflösung.
  const effectiveTeamPowerPct =
    Math.max(0, Math.min(CAPTAIN_TEAM_POWER_MAX_PCT, effects.teamPowerModifierPct)) * CAPTAIN_TEAM_POWER_EFFECT_FACTOR;
  // Vorstands-Daempfung: nicht Teil von `effects`, sondern direkt aus dem
  // Fuehrungswert (team-season-objectives-service, Board-V2).
  const boardDamp = Math.max(0, Math.min(BOARD_V2_CAPTAIN.maxDamp, score / BOARD_V2_CAPTAIN.leadershipDivisor));

  const rows: CaptainEffectExplanation[] = [
    {
      key: "morale",
      label: "Moral-Puffer",
      displayValue: `+${formatDe(effects.moraleBuffer)}`,
      formula: `Führung ${formatDe(score)} ÷ 18 · zwischen 1 und 6`,
      appliesTo: "Deckelt, wie viel Moral ein Spieler pro Ereignis verlieren kann.",
      caveat: null,
      tooltip: "",
    },
    {
      key: "rivalry",
      label: "Rivalitäts-Druck",
      displayValue: `−${formatDe(effects.rivalryPressureReductionPct)} %`,
      formula: `Führung ${formatDe(score)} ÷ 3,5 · zwischen 4 und 24`,
      appliesTo: "Dämpft den Druck durch Top-Rivalen in der Disziplin beim Spieltag.",
      caveat: "Das ist der Duell-Druck in der Arena — nicht der Vorstands-Druck.",
      tooltip: "",
    },
    {
      key: "boardPressure",
      label: "Vorstands-Druck",
      displayValue: `−${formatDe(boardDamp)}`,
      formula: `Führung ${formatDe(score)} ÷ ${BOARD_V2_CAPTAIN.leadershipDivisor} · max ${formatDe(BOARD_V2_CAPTAIN.maxDamp)}`,
      appliesTo: "Senkt den wahrgenommenen Druck des Vorstands und damit dein Rauswurf-Risiko.",
      caveat: null,
      tooltip: "",
    },
    {
      key: "teamPower",
      label: "Team-Power",
      // Anzeige = WIRKSAMER Wert. Der Rohwert steht in der Formel, damit die
      // Viertelung sichtbar ist statt zu verschwinden.
      displayValue: `+${formatDe(effectiveTeamPowerPct)} %`,
      formula: `Führung ${formatDe(score)} ÷ 9 = ${formatDe(effects.teamPowerModifierPct)} (max ${CAPTAIN_TEAM_POWER_MAX_PCT}), davon ×${String(CAPTAIN_TEAM_POWER_EFFECT_FACTOR).replace(".", ",")}`,
      appliesTo: "Schlägt auf die Wirkung einer gespielten Team-Power auf.",
      caveat: "Wirkt nur, wenn in der Disziplin eine aktive Team-Power gespielt wird — und nicht bei Debuff-Powers.",
      tooltip: "",
    },
  ];

  // Der Kapitaen verstaerkt eine gespielte Team-Power. Ist die Mechanik abgeschaltet, ist der
  // Aufschlag garantiert wirkungslos — dann darf er auch nicht als Effekt ausgewiesen werden,
  // sonst verspricht der Chip einen Nutzen, den es nicht gibt. Die uebrigen drei Effekte
  // (Moral, Rivalitaet, Vorstand) sind davon unberuehrt.
  const visibleRows = areTeamPowersEnabled() ? rows : rows.filter((row) => row.key !== "teamPower");

  return visibleRows.map((row) => ({
    ...row,
    tooltip: [`${row.label} ${row.displayValue}`, row.appliesTo, `Herleitung: ${row.formula}`, row.caveat]
      .filter(Boolean)
      .join(" · "),
  }));
}

/**
 * Ein einzelner Beitrag zur Führungswertung — macht transparent, WARUM ein
 * Spieler wie gut als Kapitän ist (welcher Attributwert mit welchem Gewicht
 * wie viele Punkte beisteuert).
 */
export type CaptainLeadershipFactor = {
  key: "charisma" | "will" | "determination" | "awareness" | "rating" | "traits";
  label: string;
  /** Rohwert des Attributs (bzw. Trait-Bonus-Rohsumme) vor Gewichtung. */
  rawValue: number;
  /** Gewicht in der Formel (Trait-Bonus fließt 1:1 ein → weight 1). */
  weight: number;
  /** Beigetragene Führungspunkte (rawValue × weight, gerundet). */
  points: number;
};

/**
 * Zerlegt die Führungswertung eines Spielers in ihre Einzelbeiträge. Nutzt
 * dieselben Attribut-Fallbacks wie {@link buildCaptainRecordForPlayer}, damit
 * die Summe der `points` (bis auf Rundung) dem `leadershipScore` entspricht.
 */
export function buildCaptainLeadershipBreakdown(
  gameState: GameState,
  player: Player,
  ratings = getCachedPlayerRatingContractMap(gameState),
): CaptainLeadershipFactor[] {
  const stats = player.attributeSheetStats;
  const traits = getTraits(player);
  const traitBonus = traits.reduce(
    (sum, trait) => sum + (CAPTAIN_POSITIVE_TRAITS.has(trait) ? 4 : trait === "renegade" || trait === "scandalous" ? 1.5 : 0),
    0,
  );
  const charisma = stats?.charisma ?? player.coreStats.soc ?? 0;
  const will = stats?.will ?? player.coreStats.men ?? 0;
  const determination = stats?.determination ?? player.coreStats.pow ?? 0;
  const awareness = stats?.awareness ?? player.coreStats.men ?? 0;
  const rating = mvsBetrag(ratings.get(player.id)) ?? player.ovr ?? 0;

  return [
    { key: "charisma", label: "Charisma", rawValue: round(charisma, 0), weight: 0.32, points: round(charisma * 0.32, 1) },
    { key: "will", label: "Wille", rawValue: round(will, 0), weight: 0.2, points: round(will * 0.2, 1) },
    { key: "determination", label: "Entschlossenheit", rawValue: round(determination, 0), weight: 0.18, points: round(determination * 0.18, 1) },
    { key: "awareness", label: "Spielübersicht", rawValue: round(awareness, 0), weight: 0.16, points: round(awareness * 0.16, 1) },
    { key: "rating", label: "Klasse (MVS)", rawValue: round(rating, 0), weight: 0.08, points: round(rating * 0.08, 1) },
    { key: "traits", label: "Charakter-Boni", rawValue: round(traitBonus, 1), weight: 1, points: round(traitBonus, 1) },
  ];
}

/** Datensatz eines Spielers als Kapitaen. EINE Rechenstelle (`baueKapitaensDatensatz`, lib/morale/kapitaens-binde.ts). */
export function buildCaptainRecordForPlayer(gameState: GameState, teamId: string, player: Player): TeamCaptainRecord {
  return baueKapitaensDatensatz(gameState, teamId, player, "manual_assignment");
}

export type TeamCaptainCandidateProfile = TeamCaptainRecord & {
  hasCaptaincyDemand: boolean;
  demandLabel: string | null;
  /** Transparente Zerlegung der Führungswertung — „warum" dieser Spieler wie gut ist. */
  leadershipBreakdown: CaptainLeadershipFactor[];
};

export function buildCaptainCandidateProfiles(gameState: GameState, teamId: string): TeamCaptainCandidateProfile[] {
  const rosterIds = new Set(gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId));
  const players = gameState.players.filter((player) => rosterIds.has(player.id));
  const demandMap = buildTeamPlayerDemandMap(gameState, teamId);
  const ratings = getCachedPlayerRatingContractMap(gameState);

  return players
    .map((player) => {
      const record = buildCaptainRecordForPlayer(gameState, teamId, player);
      const captaincyDemand = (demandMap.get(player.id) ?? []).find((demand) => demand.type === "captaincy") ?? null;
      return {
        ...record,
        hasCaptaincyDemand: Boolean(captaincyDemand),
        demandLabel: captaincyDemand?.label ?? null,
        leadershipBreakdown: buildCaptainLeadershipBreakdown(gameState, player, ratings),
      };
    })
    .sort(
      (left, right) =>
        right.leadershipScore - left.leadershipScore ||
        Number(right.hasCaptaincyDemand) - Number(left.hasCaptaincyDemand) ||
        left.playerName.localeCompare(right.playerName, "de"),
    );
}

export function hasPersistedTeamCaptain(gameState: GameState, teamId: string) {
  return (gameState.teamCaptains ?? []).some(
    (entry) => entry.seasonId === gameState.season.id && entry.teamId === teamId,
  );
}

export type KapitaensWahlRolle = "kapitaen" | "vize";

/**
 * SCHREIBWEG KAPITAEN / VIZE (07.12.). Zur Saisonpause und vor dem ersten gebuchten Spieltag frei; mitten in der Saison ist EIN Wechsel des
 * Kapitaens erlaubt (Moralpreis in `player-morale-service.ts`: Kader −3 fuer zwei Spieltage, der Abgesetzte −5 bzw. mit Ego-Trait −12/−15,
 * der Neue wirkt am ersten Spieltag halb). Ein zweiter Wechsel wird abgelehnt. Der Vize ist jederzeit frei. Kostet nie Geld.
 */
export function setTeamCaptain(gameState: GameState, teamId: string, playerId: string, opts: { rolle?: KapitaensWahlRolle } = {}): GameState {
  const rolle = opts.rolle ?? "kapitaen";
  const player = gameState.players.find((entry) => entry.id === playerId);
  if (!player) {
    throw new Error("Spieler für Kapitänswahl nicht gefunden.");
  }
  const onRoster = gameState.rosters.some((entry) => entry.teamId === teamId && entry.playerId === playerId);
  if (!onRoster) {
    throw new Error("Nur Kader-Spieler können Kapitän werden.");
  }
  const bisher = (gameState.teamCaptains ?? []).find((entry) => entry.seasonId === gameState.season.id && entry.teamId === teamId) ?? null;
  const existing = (gameState.teamCaptains ?? []).filter((entry) => !(entry.seasonId === gameState.season.id && entry.teamId === teamId));
  const gebucht = anzahlGebuchterSpieltage(gameState);

  if (rolle === "vize") {
    // Ohne ernannten Kapitaen wird der Vorschlag zugleich ernannt (sonst gaebe es einen Vize ohne Kapitaen).
    const basis = bisher ?? (() => {
      const v = kapitaensVorschlag(gameState, teamId, { ohneSpielerId: playerId });
      return v ? buildCaptainRecordForPlayer(gameState, teamId, v.kapitaen) : null;
    })();
    if (!basis) throw new Error("Ohne Kapitän kann kein Vize ernannt werden.");
    if (basis.playerId === playerId) throw new Error("Der Kapitän kann nicht zugleich Vize sein.");
    const mitVize = { ...basis, vizePlayerId: player.id, vizePlayerName: player.name };
    return { ...gameState, teamCaptains: [...existing, mitSchnappschuss(gameState, teamId, mitVize)] };
  }

  const captain = buildCaptainRecordForPlayer(gameState, teamId, player);
  let wechsel: TeamCaptainRecord["wechsel"] = bisher?.wechsel ?? null;
  // Wer den Klub verlassen hat, wird nicht abgesetzt: die Neuwahl ist kein „Wechsel“ und kostet nichts (25.12.).
  if (bisher && bisher.playerId !== playerId && gebucht > 0 && kapitaensProfilAktiv(gameState) && !kapitaenIstWeg(gameState, teamId, bisher)) {
    if (bisher.wechsel) {
      throw new Error("Der Kapitän wurde in dieser Saison schon einmal gewechselt. Der nächste Wechsel ist zur Saisonpause frei.");
    }
    wechsel = { matchdayId: naechsterSpieltag(gameState), vonPlayerId: bisher.playerId, vonPlayerName: bisher.playerName, anzahlGebuchtBeimWechsel: gebucht };
  }
  const vizeBleibt = bisher?.vizePlayerId && bisher.vizePlayerId !== playerId ? bisher.vizePlayerId : null;
  return {
    ...gameState,
    teamCaptains: [
      ...existing,
      mitSchnappschuss(gameState, teamId, {
        ...captain,
        vizePlayerId: vizeBleibt,
        vizePlayerName: vizeBleibt ? bisher?.vizePlayerName ?? null : null,
        ...(wechsel ? { wechsel } : {}),
      }),
    ],
  };
}

const kapitaenIstWeg = (gameState: GameState, teamId: string, record: Pick<TeamCaptainRecord, "playerId">) =>
  !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === record.playerId);

function mitSchnappschuss(gameState: GameState, teamId: string, record: TeamCaptainRecord): TeamCaptainRecord {
  return kapitaensProfilAktiv(gameState) ? { ...record, profilStand: profilStandVon(gameState, teamId, record) } : record;
}

/** Darf der Kapitaen jetzt noch gewechselt werden? Frei vor dem ersten gebuchten Spieltag; danach einmal je Saison (Regel "profil"). */
export function kapitaensWechselStatus(gameState: GameState, teamId: string): { frei: boolean; moeglich: boolean; text: string } {
  const bisher = (gameState.teamCaptains ?? []).find((entry) => entry.seasonId === gameState.season.id && entry.teamId === teamId) ?? null;
  if (!bisher || anzahlGebuchterSpieltage(gameState) === 0 || !kapitaensProfilAktiv(gameState)) {
    return { frei: true, moeglich: true, text: "Vor dem ersten Spieltag ist die Wahl frei." };
  }
  if (kapitaenIstWeg(gameState, teamId, bisher)) return { frei: true, moeglich: true, text: "Dein Kapitän hat den Klub verlassen, die Neuwahl ist frei." };
  if (bisher.wechsel) return { frei: false, moeglich: false, text: "Der eine Wechsel dieser Saison ist verbraucht; zur Saisonpause wieder frei." };
  return { frei: false, moeglich: true, text: "Ein Wechsel mitten in der Saison kostet den ganzen Kader 3 Moral; der Neue wirkt am ersten Spieltag halb." };
}
