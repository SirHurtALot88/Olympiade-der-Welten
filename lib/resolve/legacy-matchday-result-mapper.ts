import type { ErgebnisAnzeigeZahl } from "@/lib/resolve/ergebnis-anzeige-typen";
import type {
  ArenaAusfall,
  DisciplineHighlightCandidate,
  DisciplineResolutionSource,
  LegacyMatchdayResolvePreview,
  PlayerPerformancePreview,
  ResolveHighlightType,
} from "@/lib/resolve/legacy-matchday-resolve-types";
// S. Kommentar an diesem Import in legacy-lineup-types.ts -- `import type` zieht keine
// Playwright-/`node:fs`-Laufzeitimporte mit.
import type { ArenaMomentEintrag } from "@/lib/battle/arena-headless-runner";
import type { EinsatzWertTeile } from "@/lib/data/olyDataTypes";
import type { SupportWerte } from "@/lib/resolve/arena-support";

export type MatchdayResultPayloadStatus = "preview_applied" | "superseded" | "voided";
export type ResultReadinessStatus =
  | "ready"
  | "underfilled_roster"
  | "missing_lineup"
  | "invalid_lineup"
  | "missing_score_coverage"
  | "unknown";

export type LegacyMatchdayResultMapperInput = {
  preview: LegacyMatchdayResolvePreview;
  sourceVersion: string;
  status?: MatchdayResultPayloadStatus;
  readinessByTeamId?: Record<
    string,
    {
      readinessStatus: ResultReadinessStatus;
      reasonCodes?: string[];
      shortReason?: string;
    }
  >;
  auditAction?: string;
};

export type MatchdayResultWritePayload = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  status: MatchdayResultPayloadStatus;
  sourceVersion: string;
  teamsTotal: number;
  teamsReady: number;
  teamsUnderfilled: number;
  teamsMissingLineup: number;
  teamsInvalidLineup: number;
  teamsMissingScoreCoverage: number;
  warningsCount: number;
};

export type DisciplineResultWritePayload = {
  id: string;
  matchdayResultId: string;
  teamId: string;
  disciplineId: string;
  disciplineSide: "d1" | "d2";
  rank: number;
  baseScore: number;
  totalScore: number;
  formModifier: number | null;
  teile?: import("@/lib/resolve/ergebnis-teile").ErgebnisTeile;
  readinessStatus: ResultReadinessStatus;
  warnings: string[];
  /**
   * STANDINGS-BYPASS-FIX (docs/design/standings-bypass-fix-plan-15-09.md, 15.09.): additiv
   * durchgereicht aus `DisciplineTeamResolvePreview` (legacy-matchday-resolve-types.ts), das diese
   * Felder schon 1:1 traegt. Vorher endete `teamPoints`/`pointSource`/`resolutionSource`/
   * `arenaMatchSeed` genau hier -- der Mapper baute die Zeile nur aus `rank`/`baseScore`/
   * `finalPreviewScore`, und der korrekt gerechnete Arena-Team-Punktestand (2/1/0) ging fuer alle
   * 13 arena-aufgeloesten Disziplinen verloren, bevor er die Persistenz je erreichte.
   */
  teamPoints: number | null;
  pointSource: string;
  resolutionSource?: DisciplineResolutionSource;
  arenaMatchSeed?: string | null;
  /** "SPIEL DES TAGES" (Task #31 Paket 1, Klasse A) -- s. Kommentar an `DisciplineTeamResolvePreview.momente`. */
  momente?: ArenaMomentEintrag[] | null;
  /** ANZEIGE-ZAHL (21.11.): s. `ErgebnisAnzeigeZahl`. */
  ergebnisAnzeige?: ErgebnisAnzeigeZahl | null;
  /** WERTUNGSMODUS (28.11.): Team-Score oder Solo-Duelle dieser Arena-Zeile. */
  wertungsModus?: "team" | "solo" | null;
  /** GEWICHTHEBEN (06.12.): "schicht" = Sandsack-Schicht (Silo-kg); fehlt = Hantel (Sinclair). Bestimmt die Einheit der Team-Summe. */
  gewichthebenFormat?: "schicht" | "seil" | null;
  /** SICHTBARE ARENA-AUSFÄLLE -- s. Kommentar an `DisciplineTeamResolvePreview.arenaAusfall`. */
  arenaAusfall?: ArenaAusfall | null;
  /**
   * PUNKTEVERHAELTNIS (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md): nur an
   * Duell-Zeilen gesetzt, s. `DisciplineTeamResolvePreview.marge`/`verhaeltnis`/`margeM90`.
   */
  opponentTeamId?: string | null;
  marge?: number | null;
  verhaeltnis?: number | null;
  margeM90?: number | null;
  duellSeiten?: [number, number] | null;
  /** NIVEAU+MARGE 0-10-NORMIERUNG (Teil B, 19.10.) -- s. `DisciplineResultRecord.ergebnisNormiert`. */
  ergebnisNormiert?: [number, number] | null;
  /**
   * ERGEBNISSKALA (18.11., lib/resolve/ergebnis-skala.ts): `"e1"`, wenn `ergebnisNormiert`,
   * `verhaeltnis` und `miniDmPod.wert` dieser Zeile nach der einheitlichen Skala E1 gerechnet sind
   * (Saison-Stempel `seasonState.wertungsSkalen.ergebnis`). Fehlt = Skala vom 19.10.
   */
  ergebnisSkala?: "e1";
  /**
   * PP-SKALA DER ZEILE (18.11., lib/resolve/wertungs-skalen.ts `ppSkalaVersionFuerZeile()`): `"c2"`, wenn
   * die Spieler-PP dieser Zeile mit C2 gerechnet wurden. Der Ledger rechnet PPS-Duell-Zeilen damit nach
   * derselben Skala nach, mit der sie gebucht wurden -- auch nach einer Umstellung mitten in der Saison.
   */
  ppSkala?: "c2";
  /**
   * MINI-DM-POD-RESOLVE (19.10.) -- s. `DisciplineResultRecord.miniDmPod` (olyDataTypes.ts).
   * `quelle`/`rundenPunkteSumme`/`teilnahme` additiv seit PR 4 (Opus-Plan 21.10.).
   */
  miniDmPod?: {
    podId: string;
    platz: number;
    teamIds: readonly string[];
    wert: number;
    /** STAFFEL „GROSS“ (18.12.): Eintrag der Bilanzspalte nach Vierteln, s. `DisciplineResultRecord.miniDmPod.bilanz`. Nur an Pods mit 16 Teams. */
    bilanz?: "3P" | "2P" | "U" | "N";
    quelle?: "pps" | "ffa" | "bahn";
    rundenPunkteSumme?: number;
    teilnahme?: readonly boolean[];
    /** BAHN-POD (02.11., `quelle: "bahn"`): Teamwert des Vier-Team-Rennens (Burgpunkte bzw. Zielzeit). */
    teamWert?: number | null;
  } | null;
};

export type PlayerDisciplinePerformanceWritePayload = {
  id: string;
  matchdayResultId: string;
  teamId: string;
  playerId: string;
  activePlayerId: string | null;
  disciplineId: string;
  disciplineSide: "d1" | "d2";
  slotIndex: number;
  baseValue: number;
  finalPlayerScore: number;
  formSystematisch?: number | null;
  mutatorScoreBonus: number | null;
  mutatorPpsBonus: number | null;
  /** MUTATOR ORGANISCH (29.09.): Trefferzahl 0/1/2, s. `PlayerDisciplinePerformanceRecord.mutatorHits`. */
  mutatorHits: number | null;
  /** SUPPORT (Teamhilfe, 13.12.): nur gesetzt, wenn dieser Spieler geholfen hat oder ihm geholfen wurde. */
  support?: SupportWerte;
  scoreContribution: number;
  rankInTeam: number;
  rankInDiscipline: number;
  isTop10: boolean;
  isMvpCandidate: boolean;
  storyWeight: number | null;
  /** s. `PlayerDisciplinePerformanceRecord.erwartetePp` / `.wertTeile`. */
  erwartetePp?: number;
  einsatzPp?: number;
  wertTeile?: EinsatzWertTeile;
};

export type DisciplineHighlightWritePayload = {
  id: string;
  matchdayResultId: string;
  disciplineId: string | null;
  highlightType: ResolveHighlightType;
  teamId: string | null;
  playerId: string | null;
  relatedTeamId: string | null;
  importanceScore: number;
  shortSummary: string | null;
  payload: Record<string, unknown>;
};

export type ResultAuditLogWritePayload = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  matchdayResultId: string;
  action: string;
  payload: Record<string, unknown>;
};

export type LegacyMatchdayResultWriteBundle = {
  matchdayResultPayload: MatchdayResultWritePayload;
  disciplineResultPayloads: DisciplineResultWritePayload[];
  playerPerformancePayloads: PlayerDisciplinePerformanceWritePayload[];
  highlightPayloads: DisciplineHighlightWritePayload[];
  auditPayload: ResultAuditLogWritePayload;
};

function toStableId(...parts: Array<string | number>) {
  return parts.join("__");
}

function getFallbackReadinessStatus(
  teamId: string,
  preview: LegacyMatchdayResolvePreview,
): ResultReadinessStatus {
  if (preview.missingLineups.some((team) => team.teamId === teamId)) {
    return "missing_lineup";
  }
  return "ready";
}

function getDisciplineSideForPlayer(
  performance: PlayerPerformancePreview,
  preview: LegacyMatchdayResolvePreview,
): "d1" | "d2" {
  const disciplinePreview = preview.disciplinePreviews.find(
    (entry) => entry.disciplineId === performance.disciplineId,
  );
  return disciplinePreview?.disciplineSide ?? "d1";
}

function normalizeHighlightPayload(candidate: DisciplineHighlightCandidate) {
  return candidate.payload ?? {};
}

export function mapLegacyMatchdayResolvePreviewToResultPayload(
  input: LegacyMatchdayResultMapperInput,
): LegacyMatchdayResultWriteBundle {
  const { preview } = input;
  const status = input.status ?? "preview_applied";
  const matchdayResultId = toStableId(
    "matchday-result",
    preview.saveId,
    preview.seasonId,
    preview.matchdayId,
  );

  const readinessStatuses = preview.teamResults.map((teamResult) => {
    return (
      input.readinessByTeamId?.[teamResult.teamId]?.readinessStatus ??
      getFallbackReadinessStatus(teamResult.teamId, preview)
    );
  });

  const countByStatus = (target: ResultReadinessStatus) =>
    readinessStatuses.filter((statusValue) => statusValue === target).length;

  const matchdayResultPayload: MatchdayResultWritePayload = {
    id: matchdayResultId,
    saveId: preview.saveId,
    seasonId: preview.seasonId,
    matchdayId: preview.matchdayId,
    status,
    sourceVersion: input.sourceVersion,
    teamsTotal: preview.teamResults.length,
    teamsReady: countByStatus("ready"),
    teamsUnderfilled: countByStatus("underfilled_roster"),
    teamsMissingLineup: countByStatus("missing_lineup"),
    teamsInvalidLineup: countByStatus("invalid_lineup"),
    teamsMissingScoreCoverage: countByStatus("missing_score_coverage"),
    warningsCount: preview.warnings.length,
  };

  const disciplineResultPayloads: DisciplineResultWritePayload[] = preview.disciplinePreviews.flatMap(
    (disciplinePreview) =>
      disciplinePreview.teamResults.map((teamResult) => {
        const readinessStatus =
          input.readinessByTeamId?.[teamResult.teamId]?.readinessStatus ??
          getFallbackReadinessStatus(teamResult.teamId, preview);

        return {
          id: toStableId(
            "discipline-result",
            matchdayResultId,
            teamResult.teamId,
            disciplinePreview.disciplineId,
            disciplinePreview.disciplineSide,
          ),
          matchdayResultId,
          teamId: teamResult.teamId,
          disciplineId: disciplinePreview.disciplineId,
          disciplineSide: disciplinePreview.disciplineSide,
          rank: teamResult.rank,
          baseScore: teamResult.baseScore,
          totalScore: teamResult.finalPreviewScore,
          formModifier: teamResult.formModifier,
          readinessStatus,
          warnings: teamResult.warnings,
          teamPoints: teamResult.teamPoints,
          pointSource: teamResult.pointSource,
          resolutionSource: teamResult.resolutionSource,
          arenaMatchSeed: teamResult.arenaMatchSeed,
          momente: teamResult.momente,
          ...(teamResult.ergebnisAnzeige ? { ergebnisAnzeige: teamResult.ergebnisAnzeige } : {}),
          ...(teamResult.wertungsModus ? { wertungsModus: teamResult.wertungsModus } : {}),
          ...(teamResult.teile ? { teile: teamResult.teile } : {}),
          ...(teamResult.gewichthebenFormat ? { gewichthebenFormat: teamResult.gewichthebenFormat } : {}),
          // SICHTBARE ARENA-AUSFÄLLE: additiv wie `verhaeltnis` zwei Zeilen weiter unten -- der
          // Schlüssel erscheint nur, wenn die Preview-Zeile tatsächlich einen Ausfall trägt. Ein
          // unbedingtes `arenaAusfall: teamResult.arenaAusfall ?? null` (wie zuvor hier) hätte
          // AUCH Manager-Mode-Zeilen (dort ist `arenaAusfall` nie gesetzt) ein neues Feld
          // `arenaAusfall: null` eingeschrieben -- widerspricht dem Muster direkt darunter
          // ("nur Duell-Zeilen tragen die Felder, Manager-Mode bleibt unveraendert").
          ...(teamResult.arenaAusfall ? { arenaAusfall: teamResult.arenaAusfall } : {}),
          // PUNKTEVERHAELTNIS: nur Duell-Zeilen tragen die Felder (Manager-Mode-Zeilen bleiben unveraendert).
          ...(teamResult.verhaeltnis != null
            ? {
                opponentTeamId: teamResult.opponentTeamId ?? null,
                marge: teamResult.marge ?? null,
                verhaeltnis: teamResult.verhaeltnis,
                margeM90: teamResult.margeM90 ?? null,
                duellSeiten: teamResult.duellSeiten ?? null,
                ergebnisNormiert: teamResult.ergebnisNormiert ?? null,
              }
            : {}),
          // MINI-DM-POD-RESOLVE: eigener additiver Schluessel (nicht an `verhaeltnis != null`
          // gekoppelt wie oben, weil ein Pod-Verhaeltnis fuer Platz 2/3 durchaus 0 sein kann, ohne
          // dass das etwas ueber das Vorhandensein des Pods aussagt) -- nur gesetzt, wenn diese
          // Zeile tatsaechlich aus einem Pod stammt.
          ...(teamResult.miniDmPod ? { miniDmPod: teamResult.miniDmPod } : {}),
          // ERGEBNISSKALA E1 (18.11.): nur an Zeilen, die nach E1 gerechnet sind -- aeltere Saisons
          // bekommen keinen neuen Schluessel.
          ...(teamResult.ergebnisSkala ? { ergebnisSkala: teamResult.ergebnisSkala } : {}),
          ...(teamResult.ppSkala ? { ppSkala: teamResult.ppSkala } : {}),
        };
      }),
  );

  const playerPerformancePayloads: PlayerDisciplinePerformanceWritePayload[] = preview.disciplinePreviews.flatMap(
    (disciplinePreview) =>
      disciplinePreview.topPlayers.map((player) => ({
        id: toStableId(
          "player-performance",
          matchdayResultId,
          player.teamId,
          player.disciplineId,
          getDisciplineSideForPlayer(player, preview),
          player.slotIndex,
        ),
        matchdayResultId,
        teamId: player.teamId,
        playerId: player.playerId,
        activePlayerId: player.activePlayerId ?? null,
        disciplineId: player.disciplineId,
        disciplineSide: getDisciplineSideForPlayer(player, preview),
        slotIndex: player.slotIndex,
        baseValue: player.baseValue,
        finalPlayerScore: player.finalPlayerScore,
        ...(player.formSystematisch != null ? { formSystematisch: player.formSystematisch } : {}),
        mutatorScoreBonus: player.mutatorBonus ?? null,
        mutatorPpsBonus: player.mutatorPpsBonus ?? null,
        mutatorHits: player.mutatorHits ?? null,
        ...(player.support ? { support: player.support } : {}),
        scoreContribution: player.pointsAwarded ?? player.scoreContribution,
        rankInTeam: player.rankInTeam,
        rankInDiscipline: player.rankInDiscipline,
        isTop10: player.isTop10,
        isMvpCandidate: player.isMvpCandidate,
        storyWeight: player.storyWeight ?? null,
        ...(player.erwartetePp != null ? { erwartetePp: player.erwartetePp } : {}),
        ...(player.einsatzPp ? { einsatzPp: player.einsatzPp } : {}),
        ...(player.wertTeile ? { wertTeile: player.wertTeile } : {}),
      })),
  );

  const highlightPayloads: DisciplineHighlightWritePayload[] = preview.disciplinePreviews.flatMap(
    (disciplinePreview) =>
      disciplinePreview.highlightCandidates.map((candidate, index) => ({
        id: toStableId(
          "discipline-highlight",
          matchdayResultId,
          disciplinePreview.disciplineId,
          candidate.highlightType,
          index,
        ),
        matchdayResultId,
        disciplineId: candidate.disciplineId ?? null,
        highlightType: candidate.highlightType,
        teamId: candidate.teamId ?? null,
        playerId: candidate.playerId ?? null,
        relatedTeamId: candidate.relatedTeamId ?? null,
        importanceScore: candidate.importanceScore,
        shortSummary: candidate.shortSummary ?? null,
        payload: normalizeHighlightPayload(candidate),
      })),
  );

  const auditPayload: ResultAuditLogWritePayload = {
    id: toStableId("result-audit", matchdayResultId, input.auditAction ?? "prepare_apply_payload"),
    saveId: preview.saveId,
    seasonId: preview.seasonId,
    matchdayId: preview.matchdayId,
    matchdayResultId,
    action: input.auditAction ?? "prepare_apply_payload",
    payload: {
      sourceVersion: input.sourceVersion,
      warnings: preview.warnings,
      missingLineups: preview.missingLineups,
      missingScores: preview.missingScores,
      readinessByTeamId: input.readinessByTeamId ?? {},
    },
  };

  return {
    matchdayResultPayload,
    disciplineResultPayloads,
    playerPerformancePayloads,
    highlightPayloads,
    auditPayload,
  };
}
