"use client";

// Grafischer, statistik-reicher, TEAM-EINGEFÄRBTER (2-Farben) Schnell-Drawer für
// die Disziplin-Bühne. Öffnet als Overlay über der laufenden Arena (die im
// Hintergrund gemountet bleibt) und zeigt eine kompakte, in sich geschlossene
// Karte für einen Spieler oder ein Team. KEINE Navigation aus dem Drawer heraus
// (der Drawer IST die vollständige Schnellansicht) — alles wird defensiv aus
// `gameState` gelesen, fehlende Felder werden weggelassen.
//
// 2-Farben-Contract (auf dem Wurzelelement als CSS-Variablen gesetzt):
//   --team-a  = Primärfarbe (RAW)          → nur Crest + Header-Keil
//   --team-b  = Sekundärfarbe (RAW)        → nur Crest + Header-Keil
//   --accent  = floorTeamAccent(Primär)    → primäre UI-Rolle
//   --accent2 = floorTeamAccent(Sekundär)  → sekundäre, gedämpfte UI-Rolle
// Achsen (POW/SPE/MEN/SOC) und die Semantik (good/warn/risk, Gold-Ränge) werden
// NIE team-eingefärbt.

import { bereichRelativ, bereichSkalaFuer } from "@/lib/foundation/bereich-relativ";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { getPlayerPortraitBrowserUrl, getPlayerPortraitInitials, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { NlProgressBar } from "@/components/foundation/new-look/NlProgressBar";
import PlayerMark from "@/app/foundation/discipline-stage/arena/PlayerMark";
import TeamMark from "@/app/foundation/discipline-stage/arena/TeamMark";
import type { StageLivePlayerResult, StageLiveResultsByTeam } from "@/app/foundation/discipline-stage/arena/DisciplineStageNativeArena";
import {
  buildPlayerDrawerDataFromGameState,
  type PlayerDetailDrawerData,
} from "@/lib/foundation/player-detail-drawer";
import {
  getCurrentMatchdayDisciplineSchedule,
  getTeamMatchdayLineupDraft,
} from "@/lib/foundation/matchday-lineup-readiness";
import { buildTeamLineupSections } from "@/lib/foundation/discipline-stage/discipline-stage-team-lineup";
import { buildPlayerRatingContractMap, type PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import FoundationPlayerPortraitCard from "@/components/foundation/player-portrait-card/FoundationPlayerPortraitCard";
import { createEmptyLeaguePlayerHeatPools } from "@/lib/foundation/player-league-heat";
import { getPlayerStarTier } from "@/lib/foundation/player-star-tier";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { getTeamColor, teamHasSecondary, floorTeamAccent } from "@/lib/foundation/team-colors";
import { fmt1 } from "./stage-format";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

export type DisciplineStageDrawerTarget =
  | { kind: "player"; playerId: string }
  | { kind: "team"; teamId: string }
  | null;

export type DisciplineStageDrawerProps = {
  target: DisciplineStageDrawerTarget;
  gameState: GameState;
  /** Aktuelle Disziplin — treibt die hervorgehobene Statistik und die Lineup-Seite. */
  disciplineId: string;
  onClose: () => void;
  /**
   * Bewusst NICHT verdrahtet: ein „Volles Profil" würde den User aus der
   * laufenden Arena werfen. Prop bleibt optional für Aufrufer-Kompatibilität.
   */
  onOpenFull?: (target: { kind: "player"; playerId: string } | { kind: "team"; teamId: string }) => void;
  /** Team-View: einen Spieler des Teams anwählen → Drawer wechselt auf Spieler (ohne Navigation). */
  onSelectPlayer?: ((playerId: string) => void) | null;
  /**
   * Vom Arena-Payload gefeldete Spieler-IDs je Team. Treibt die Team-Sektion
   * „In dieser Disziplin" auch im Test/Vorschau-Modus, wo keine lineupDrafts
   * existieren (dort sind die Drafts leer und alle Spieler fielen auf die Bank).
   */
  fieldedPlayerIdsByTeam?: Record<string, string[]>;
  /** Live-Ergebnisse aufgedeckter Spieler je Team (Netto + Boni/Abzüge + PP). */
  liveResultsByTeam?: StageLiveResultsByTeam;
  /** Die 2 aktiven Mutatoren dieser Disziplin (welche beiden es sind). */
  disciplineMutators?: string[];
  /**
   * Kanonische, ligaweite OVR/Rang-Karte (Server-Slice, volles Save) — dieselbe Quelle wie
   * Kader/Spielerprofil/Ranglisten. Fehlt sie, rechnen Spieler- und Team-Karte defensiv
   * lokal aus `gameState` (kompakter Client-Payload → siehe
   * docs/CLIENT_PAYLOAD_LEERE_ABLEITUNGEN.md, das ist der bisherige, ungenaue Fallback).
   */
  ratingByPlayerId?: Map<string, PlayerRatingContractRow> | null;
};

// ---------------------------------------------------------------------------
// Hilfsfunktionen (defensiv – gameState-Teilbäume können in alten Saves fehlen)
// ---------------------------------------------------------------------------

function findPlayer(gameState: GameState, playerId: string): Player | null {
  return gameState.players?.find((p) => p.id === playerId) ?? null;
}

function findTeam(gameState: GameState, teamId: string): Team | null {
  return gameState.teams?.find((t) => t.teamId === teamId) ?? null;
}

function findTeamOfPlayer(gameState: GameState, playerId: string): Team | null {
  const entry = gameState.rosters?.find((r) => r.playerId === playerId);
  if (!entry) return null;
  return findTeam(gameState, entry.teamId);
}

function disciplineName(gameState: GameState, disciplineId: string): string {
  return gameState.disciplines?.find((d) => d.id === disciplineId)?.name ?? disciplineId;
}

function rankLabel(rank: number | null | undefined): string | null {
  return rank != null && Number.isFinite(rank) ? `#${rank}` : null;
}

/**
 * Mindestgröße des Liga-Rang-Pools, ab der ein „#N" überhaupt etwas aussagt.
 *
 * Sämtliche Ränge der Karte (OVR, PP, MVS, Achsen) werden gegen die Spieler auf ALLEN
 * Kadern der Liga gerechnet — bei 32 Teams sind das rund 256. Ist dieser Pool degeneriert,
 * weil die Kader im geladenen Stand (noch) fast leer sind, ist jeder Spieler automatisch
 * Erster: dann stand auf der Karte „#1" quer durch alle Werte, und OVR normalisierte sich
 * auf glatte 100 — beides eine Aussage über nichts. Unter dieser Schwelle wird der Rang
 * deshalb weggelassen statt erfunden. 20 ≈ zwei bis drei Kader: weniger als das ist kein
 * Ligavergleich mehr.
 */
const MIN_LEAGUE_RANK_POOL = 20;

/**
 * Größe des Pools, gegen den gerankt wird: jeder Spieler, der auf irgendeinem Kader der Liga
 * steht — exakt das `activePlayerIds` aus `buildPlayerDrawerDataFromGameState` und
 * `buildPlayerRatingContractMap`. Nicht das eigene Team, nicht die Teilnehmer der laufenden
 * Disziplin.
 */
function getLeagueRankPoolSize(gameState: GameState): number {
  return new Set((gameState.rosters ?? []).map((entry) => entry.playerId).filter(Boolean)).size;
}

/** Trägt der Pool einen Ligavergleich? Siehe MIN_LEAGUE_RANK_POOL. */
function isLeagueRankUsable(gameState: GameState): boolean {
  return getLeagueRankPoolSize(gameState) >= MIN_LEAGUE_RANK_POOL;
}

// CSS-Custom-Properties in ein Style-Objekt gießen (TS-freundlicher Cast).
function withVars(vars: Record<string, string>, rest?: React.CSSProperties): React.CSSProperties {
  return { ...(vars as unknown as React.CSSProperties), ...(rest ?? {}) };
}

type AxisMeta = { id: "pow" | "spe" | "men" | "soc"; label: string; tone: "pow" | "spe" | "men" | "soc"; coreKey: "pow" | "spe" | "men" | "soc" };
const AXES: AxisMeta[] = [
  { id: "pow", label: "POW", tone: "pow", coreKey: "pow" },
  { id: "spe", label: "SPE", tone: "spe", coreKey: "spe" },
  { id: "men", label: "MEN", tone: "men", coreKey: "men" },
  { id: "soc", label: "SOC", tone: "soc", coreKey: "soc" },
];

// ---------------------------------------------------------------------------
// Wiederverwendbare Style-Bausteine
// ---------------------------------------------------------------------------

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--nl-mut)",
  fontWeight: 800,
  marginBottom: 8,
};

function Section({
  title,
  accentRole,
  children,
  right,
  emphasis,
}: {
  title: string;
  /** "primary" = --accent, "secondary" = --accent2, "neutral" = ungefärbt. */
  accentRole?: "primary" | "secondary" | "neutral";
  children: React.ReactNode;
  right?: React.ReactNode;
  /** Fokus-Gruppe (aktuelle Disziplin): etwas mehr Titel-Gewicht + Abstand. */
  emphasis?: boolean;
}) {
  const role = accentRole ?? "neutral";
  const border =
    role === "primary"
      ? "1px solid color-mix(in srgb, var(--accent) 45%, var(--nl-line))"
      : role === "secondary"
        ? "1px solid color-mix(in srgb, var(--accent2) 32%, var(--nl-line))"
        : "1px solid var(--nl-line)";
  const titleColor =
    role === "primary" ? "var(--accent)" : role === "secondary" ? "var(--accent2)" : "var(--nl-mut)";
  const bg =
    role === "primary"
      ? "color-mix(in srgb, var(--accent) 6%, var(--nl-bg))"
      : "var(--nl-bg)";
  const titleStyle: React.CSSProperties = emphasis
    ? { ...labelStyle, color: titleColor, marginBottom: 8, fontSize: 12.5, fontWeight: 900, letterSpacing: "0.1em" }
    : { ...labelStyle, color: titleColor, marginBottom: 8 };
  return (
    <div style={{ background: bg, border, borderRadius: 12, padding: 12, marginTop: emphasis ? 4 : undefined }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={titleStyle}>{title}</div>
        {right ?? null}
      </div>
      {children}
    </div>
  );
}

function TraitChip({ text, tone }: { text: string; tone: "good" | "risk" }) {
  const color = tone === "good" ? "var(--nl-good)" : "var(--nl-risk)";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        fontSize: 11.5,
        fontWeight: 700,
        padding: "3px 8px",
        borderRadius: 999,
        color,
        border: `1px solid ${color}`,
        background: `color-mix(in srgb, ${color} 12%, transparent)`,
      }}
    >
      {tone === "good" ? "＋" : "−"} {text}
    </span>
  );
}

/** Achsen-Balken mit FESTEM Ton (nie team-eingefärbt) + Wert und optionalem Rang. */
// `rankText` statt einer rohen Zahl: der Aufrufer entscheidet über das Liga-Gate
// (MIN_LEAGUE_RANK_POOL) und übergibt null, wenn kein belastbarer Rang existiert.
function AxisBar({ meta, value, rankText }: { meta: AxisMeta; value: number | null; rankText: string | null }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 6, marginBottom: 3 }}>
        <span style={{ fontSize: 10.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 800 }}>
          {meta.label}
        </span>
        <span style={{ display: "inline-flex", alignItems: "baseline", gap: 6, fontVariantNumeric: "tabular-nums" }}>
          <span style={{ fontSize: 13, fontWeight: 800 }}>{typeof value === "number" ? fmt1(value) : "–"}</span>
          {rankText ? <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--nl-mut)" }}>{rankText}</span> : null}
        </span>
      </div>
      <NlProgressBar value={typeof value === "number" ? value : 0} max={100} tone={meta.tone} showValue={false} />
    </div>
  );
}

/** Mini-Balken mit --accent-Füllung (Best-Disziplinen). NlProgressBar kann keine
 *  rohe Team-Farbe füllen (es nutzt Ton-Tokens), daher ein schlanker Eigenbalken. */
function AccentMiniBar({ value, max = 100 }: { value: number; max?: number }) {
  const ratio = Math.max(0, Math.min(1, value / (max > 0 ? max : 100)));
  return (
    <div style={{ height: 6, borderRadius: 999, background: "var(--nl-bg-2, var(--nl-bg))", border: "1px solid var(--nl-line)", overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${Math.round(ratio * 1000) / 10}%`, borderRadius: "inherit", background: "var(--accent)" }} />
    </div>
  );
}

/** Kleine KPI-Kachel; `role="primary"` zieht --accent (Glow + Rahmen). */
function HeadlineTile({
  label,
  value,
  rank,
  role,
  big,
}: {
  label: string;
  value: string;
  rank?: string | null;
  role?: "primary" | "neutral";
  big?: boolean;
}) {
  const primary = role === "primary";
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        textAlign: "center",
        borderRadius: 10,
        padding: "8px 6px",
        background: primary ? "color-mix(in srgb, var(--accent) 12%, var(--nl-panel))" : "var(--nl-panel)",
        border: primary ? "1px solid color-mix(in srgb, var(--accent) 55%, var(--nl-line))" : "1px solid var(--nl-line)",
        boxShadow: primary ? "0 0 16px color-mix(in srgb, var(--accent) 22%, transparent)" : undefined,
      }}
    >
      <div style={{ fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 700 }}>
        {label}
      </div>
      <div
        style={{
          fontSize: big ? 24 : 18,
          fontWeight: 800,
          fontVariantNumeric: "tabular-nums",
          marginTop: 2,
          color: primary ? "var(--accent)" : "var(--nl-ink)",
        }}
      >
        {value}
      </div>
      {rank ? <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--nl-mut)", marginTop: 1 }}>{rank}</div> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Inhalt: Spieler
// ---------------------------------------------------------------------------

function PlayerBody({
  gameState,
  playerId,
  disciplineId,
  ratingByPlayerId,
}: {
  gameState: GameState;
  playerId: string;
  disciplineId: string;
  /** Kanonische OVR/Rang-Karte (siehe DisciplineStageDrawerProps.ratingByPlayerId). */
  ratingByPlayerId?: Map<string, PlayerRatingContractRow> | null;
}) {
  const player = findPlayer(gameState, playerId);

  // Vollprofil-Datenbuilder wiederverwenden (konsistente Ränge, keine Neuberechnung).
  // Defensiv: schlägt der Builder fehl, greifen direkte gameState-Felder als Fallback.
  const data: PlayerDetailDrawerData | null = useMemo(() => {
    try {
      // Voll-Reveal-Arena-Drawer: Gegner-Stats müssen entmaskt sein. Das Team des
      // Spielers als „manageable" übergeben → data.pps, data.ppsRank und
      // axisCards[].seasonPointsRank sind auch für Gegner echt (nicht maskiert).
      const teamIdOfPlayer = gameState.rosters?.find((r) => r.playerId === playerId)?.teamId ?? null;
      return buildPlayerDrawerDataFromGameState({
        gameState,
        playerId,
        source: "sqlite",
        manageableTeamIds: [teamIdOfPlayer].filter(Boolean) as string[],
        // Kanonische OVR statt der lokal aus dem kompakten Client-Payload nachgerechneten
        // (siehe ratingByPlayerId-Kommentar oben / docs/CLIENT_PAYLOAD_LEERE_ABLEITUNGEN.md).
        liveRatingsById: ratingByPlayerId ?? null,
      });
    } catch {
      return null;
    }
  }, [gameState, playerId, ratingByPlayerId]);

  const leagueRankUsable = useMemo(() => isLeagueRankUsable(gameState), [gameState]);
  /** Rang nur zeigen, wenn er aus einem echten Ligavergleich stammt (siehe MIN_LEAGUE_RANK_POOL). */
  const leagueRankLabel = (rank: number | null | undefined): string | null =>
    leagueRankUsable ? rankLabel(rank) : null;

  if (!player) {
    return <div style={{ fontSize: 13, color: "var(--nl-mut)", fontStyle: "italic" }}>Spieler nicht gefunden.</div>;
  }

  const team = findTeamOfPlayer(gameState, playerId);
  const color = getTeamColor(team?.shortCode ?? null);
  const hasSecondary = teamHasSecondary(team?.shortCode ?? null);
  const portraitUrl = getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null);
  const logoUrl = team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath ?? null) : null;
  const roleLabel = player.referenceClass || player.className || null;
  const bracketLabel = player.bracketLabel || null;

  // Auszeichnungen (echte Live-Daten, kein Builder-Umbau): Saison-MVP/Top-10-Zähler
  // aus seasonPerformance + laufender Disziplin-MVP-Status aus den Performance-Rows.
  const mvpCount = data?.seasonPerformance?.mvpCount ?? 0;
  const top10Count = data?.seasonPerformance?.top10Count ?? 0;
  const discMvp = (gameState.seasonState.playerDisciplinePerformances ?? []).some(
    (r) => r.playerId === playerId && r.disciplineId === disciplineId && r.isMvpCandidate,
  );

  // Achsenwerte: Builder-Werte bevorzugt (mit Rang), sonst rohe coreStats.
  const axisById = new Map((data?.axisCards ?? []).map((c) => [c.id, c] as const));

  // Kopfzahlen.
  // Kanonisch: data.ovr = ovrNormalized. Kein Fallback auf den rohen, inkonsistenten
  // player.ovr-Wert (sonst weicht die Karte von der Zeile ab, die sie öffnet).
  const ovr = data?.ovr ?? null;
  const ovrRank = data?.ovrRank ?? null;
  // Saison-PP (verdient) — kein Fallback auf player.pps (importiertes Karriere-Rating).
  const pps = data?.pps ?? null;
  const ppsRank = data?.ppsRank ?? null;
  const mvs = data?.mvs ?? player.economyAfterUpgradePreview?.mvsUnchanged ?? null;
  const mvsRank = data?.mvsRank ?? null;
  // Ligaweite Top-Riege fürs große Kopf-Portrait (Blickfang) — ausschliesslich
  // über den OVR-Rang, wie im Spielerprofil-Hero.
  const headStarTier = getPlayerStarTier(ovrRank);

  // Aktuelle Disziplin.
  const discEntry = (data?.disciplineValues ?? []).find((d) => d.id === disciplineId) ?? null;
  const currentDiscValue =
    discEntry?.value ?? player.currentDisciplineValues?.[disciplineId] ?? player.disciplineRatings?.[disciplineId] ?? null;
  const currentDiscRank = discEntry?.rank ?? null;

  // Beste Disziplinen (Builder liefert bereits absteigend sortiert) – Top-3.
  let best: Array<{ id: string; label: string; value: number; rank: number | null }> = (data?.disciplineValues ?? [])
    .filter((d) => typeof d.value === "number" && d.id !== disciplineId)
    .slice(0, 3)
    .map((d) => ({ id: d.id, label: d.label, value: d.value as number, rank: d.rank ?? null }));
  if (best.length === 0) {
    const src = player.currentDisciplineValues ?? player.disciplineRatings ?? {};
    best = Object.entries(src)
      .filter(([id, v]) => typeof v === "number" && id !== disciplineId)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, v]) => ({ id, label: disciplineName(gameState, id), value: v, rank: null }));
  }

  const topPositive = (data?.traitsPositive ?? player.traitsPositive ?? []).slice(0, 4);
  const topNegative = (data?.traitsNegative ?? player.traitsNegative ?? []).slice(0, 2);
  const hasTraits = topPositive.length > 0 || topNegative.length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Kopf – großes Portrait als Blickfang */}
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        {/* --nl-accent lokal auf die Team-Farbe biegen → Portrait-Ring wird team-akzentuiert */}
        <span style={withVars({ "--nl-accent": "var(--accent)" }, { display: "inline-flex", flex: "none" })}>
          <PlayerMark
            src={portraitUrl}
            alt={player.name}
            size={84}
            spotlight
            starTier={headStarTier}
            title={player.name}
          />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <TeamMark
              src={logoUrl}
              alt={team?.name ?? ""}
              size={40}
              radius={9}
              placeholderColor={color.primary}
              placeholderSecondaryColor={hasSecondary ? color.secondary ?? null : null}
              placeholderLabel={team?.shortCode ?? null}
              title={team?.name ?? undefined}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 18, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {player.name}
              </div>
              {team ? (
                <div style={{ fontSize: 12, color: "var(--nl-mut)", marginTop: 1 }}>
                  <span style={{ fontWeight: 800 }}>{team.shortCode}</span> · {team.name}
                </div>
              ) : null}
            </div>
          </div>
          {(roleLabel || bracketLabel) ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {roleLabel ? (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    padding: "3px 9px",
                    borderRadius: 999,
                    color: "var(--accent)",
                    border: "1px solid color-mix(in srgb, var(--accent) 55%, var(--nl-line))",
                    background: "color-mix(in srgb, var(--accent) 12%, transparent)",
                  }}
                >
                  {roleLabel}
                </span>
              ) : null}
              {bracketLabel ? (
                <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, color: "var(--nl-mut)", border: "1px solid var(--nl-line)" }}>
                  {bracketLabel}
                </span>
              ) : null}
            </div>
          ) : null}
          {/* Auszeichnungen — Disziplin-MVP (live) + Saison-MVP/Top-10-Zähler */}
          {(discMvp || mvpCount > 0 || top10Count > 0) ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
              {discMvp ? (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 900,
                    padding: "3px 9px",
                    borderRadius: 999,
                    color: "var(--nl-warn)",
                    border: "1px solid var(--nl-warn)",
                    background: "color-mix(in srgb, var(--nl-warn) 22%, var(--nl-panel))",
                  }}
                >
                  ★ MVP (Disziplin)
                </span>
              ) : null}
              {mvpCount > 0 ? (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "3px 9px",
                    borderRadius: 999,
                    color: "var(--nl-warn)",
                    border: "1px solid color-mix(in srgb, var(--nl-warn) 45%, var(--nl-line))",
                    background: "transparent",
                  }}
                >
                  MVP ×{mvpCount} Saison
                </span>
              ) : null}
              {top10Count > 0 ? (
                <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, color: "var(--nl-mut)", border: "1px solid var(--nl-line)", background: "transparent" }}>
                  Top-10 ×{top10Count}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Aktuelle Disziplin (hervorgehoben, --accent) */}
      <Section title="Aktuelle Disziplin" accentRole="primary">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {disciplineName(gameState, disciplineId)}
          </span>
          <span style={{ display: "inline-flex", alignItems: "baseline", gap: 8, flex: "none" }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
              {typeof currentDiscValue === "number" ? fmt1(currentDiscValue) : "–"}
            </span>
            {leagueRankLabel(currentDiscRank) ? (
              <span style={{ fontSize: 12, fontWeight: 800, color: "var(--nl-mut)" }}>{leagueRankLabel(currentDiscRank)}</span>
            ) : null}
          </span>
        </div>
        {/* DISZIPLIN-LAUFBAHN (Q2, docs/design/disziplin-laufbahn-q2-15-10.md): kompakte
            Karriere-Zeile — nur Zähler, die der Spieltag schon trägt, nie eine erfundene "0".
            Dasselbe `data.disciplineValues[].laufbahn` wie das ausklappbare Panel im Spielerprofil
            (PlayerDetailDrawer.tsx), hier ohne Saison-für-Saison-Liste (kein Platz im Drawer). */}
        {discEntry?.laufbahn ? (
          <div
            style={{
              marginTop: 8,
              paddingTop: 8,
              borderTop: "1px solid var(--nl-line)",
              display: "flex",
              flexWrap: "wrap",
              gap: "4px 12px",
              fontSize: 11.5,
              color: "var(--nl-mut)",
            }}
          >
            <span>
              <strong style={{ color: "var(--nl-ink)" }}>{discEntry.laufbahn.careerAppearances}</strong> Einsätze Laufbahn
            </span>
            {typeof discEntry.laufbahn.career.siege === "number" ? (
              <span>
                <strong style={{ color: "var(--nl-ink)" }}>{discEntry.laufbahn.career.siege}</strong>× Rang 1
              </span>
            ) : null}
            {typeof discEntry.laufbahn.career.podien === "number" ? (
              <span>
                <strong style={{ color: "var(--nl-ink)" }}>{discEntry.laufbahn.career.podien}</strong>× Top 3
              </span>
            ) : null}
            {typeof discEntry.laufbahn.career.bestRang === "number" ? (
              <span>
                bester Rang <strong style={{ color: "var(--nl-ink)" }}>{discEntry.laufbahn.career.bestRang}</strong>
              </span>
            ) : null}
          </div>
        ) : null}
      </Section>

      {/* Kopfzahlen: OVR (groß, --accent), PP, MVS */}
      <div style={{ display: "flex", gap: 6 }}>
        <HeadlineTile label="OVR" value={ovr != null ? fmt1(ovr) : "–"} rank={leagueRankLabel(ovrRank)} role="primary" big />
        <HeadlineTile label="PP" value={pps != null ? fmt1(pps) : "–"} rank={leagueRankLabel(ppsRank)} />
        <HeadlineTile label="MVS" value={mvs != null ? fmt1(mvs) : "–"} rank={mvs != null ? leagueRankLabel(mvsRank) : null} />
      </div>

      {/* Achsen (feste Töne, nie team-eingefärbt) */}
      <Section title="Kernwerte">
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {AXES.map((meta) => {
            const card = axisById.get(meta.id);
            // Wie im Spielerprofil relativ zur Welt (Chris 25.12.).
            const value = bereichRelativ(bereichSkalaFuer(gameState), player, meta.coreKey);
            // Zahl und Rang müssen dieselbe Größe beschreiben. Hier steht der ATTRIBUTWERT
            // (POW 65,9) — dazu gehört `valueRank`, der Rang genau dieses Attributs in der
            // Liga. Vorher hing daneben `seasonPointsRank`, also der Rang der in POW-Diszis
            // gesammelten Saison-PPs: ein Rang, der zur angezeigten Zahl nicht passte.
            const rank = card?.valueRank ?? null;
            return <AxisBar key={meta.id} meta={meta} value={value} rankText={leagueRankLabel(rank)} />;
          })}
        </div>
      </Section>

      {/* Beste Disziplinen (--accent-Füllung) */}
      {best.length > 0 ? (
        <Section title="Beste Disziplinen" accentRole="primary">
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {best.map((d) => (
              <div key={d.id}>
                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
                  <span style={{ fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.label}</span>
                  <span style={{ display: "inline-flex", alignItems: "baseline", gap: 6, flex: "none", fontVariantNumeric: "tabular-nums" }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{fmt1(d.value)}</span>
                    {leagueRankLabel(d.rank) ? <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--nl-mut)" }}>{leagueRankLabel(d.rank)}</span> : null}
                  </span>
                </div>
                <AccentMiniBar value={d.value} />
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      {/* Traits */}
      {hasTraits ? (
        <Section title="Wichtigste Wesenszüge">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {topPositive.map((t) => (
              <TraitChip key={`pos-${t}`} text={traitAnzeige(t)} tone="good" />
            ))}
            {topNegative.map((t) => (
              <TraitChip key={`neg-${t}`} text={traitAnzeige(t)} tone="risk" />
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Inhalt: Team
// ---------------------------------------------------------------------------

/** Eine kompakte Spielerzeile im Team-Lineup. */
function LineupRow({
  gameState,
  playerId,
  slotLabel,
  ovr,
  rank,
  railColor,
  tintColor,
  seasonPps,
  unavailable,
  onSelectPlayer,
}: {
  gameState: GameState;
  playerId: string;
  slotLabel?: string | null;
  /** Kanonischer OVR (ovrNormalized) aus dem Rating-Contract; kein roher player.ovr. */
  ovr: number | null;
  /** Ligaweiter OVR-Rang (`ovrRankById`) — Anzeige-Rang UND Grundlage des Star-Tier-Rahmens am Portrait. */
  rank: number | null;
  /** Farbe des 2px-Rails links (Sektions-Marker). */
  railColor?: string | null;
  /** Optionale, dezente Team-Tönung des Zeilenhintergrunds. */
  tintColor?: string | null;
  /** Saison-PP (verdient) aus dem Rating-Contract; kein Karriere-Rating. */
  seasonPps?: number | null;
  unavailable?: boolean;
  onSelectPlayer?: ((playerId: string) => void) | null;
}) {
  const player = findPlayer(gameState, playerId);
  if (!player) return null;
  const portraitUrl = getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null);
  const pps = seasonPps ?? null;
  const clickable = Boolean(onSelectPlayer);
  return (
    <div
      onClick={clickable ? () => onSelectPlayer!(player.id) : undefined}
      title={clickable ? "Spieler-Karte anzeigen" : undefined}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "6px 8px",
        borderRadius: 9,
        cursor: clickable ? "pointer" : "default",
        borderLeft: railColor ? `2px solid ${railColor}` : "2px solid transparent",
        background: tintColor ?? "var(--nl-panel)",
        opacity: unavailable ? 0.62 : 1,
      }}
    >
      <PlayerMark src={portraitUrl} alt={player.name} size={52} title={player.name} starTier={getPlayerStarTier(rank)} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {player.name}
          </span>
          {unavailable ? (
            <span style={{ fontSize: 10, fontWeight: 800, color: "var(--nl-risk)", flex: "none" }}>✚</span>
          ) : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
          {slotLabel ? (
            <span style={{ fontSize: 10, fontWeight: 700, color: "var(--nl-mut)", flex: "none" }}>{slotLabel}</span>
          ) : null}
          {/* Achsen-Pips (feste Töne, nie team-eingefärbt) */}
          <div style={{ display: "flex", gap: 5, alignItems: "flex-end", height: 12 }}>
            {AXES.map((meta) => {
              const v = bereichRelativ(bereichSkalaFuer(gameState), player, meta.coreKey) ?? 0;
              const h = Math.max(2, Math.min(12, Math.round((v / 100) * 12)));
              return (
                <span
                  key={meta.id}
                  title={`${meta.label} ${fmt1(v)}`}
                  style={{ width: 4, height: h, borderRadius: 2, background: `var(--nl-${meta.tone})`, display: "inline-block" }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2, flex: "none", fontVariantNumeric: "tabular-nums" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 10, color: "var(--nl-mut)", fontWeight: 700 }}>OVR</span>
          <span style={{ fontSize: 14, fontWeight: 800 }}>{ovr != null ? fmt1(ovr) : "–"}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 10.5, color: "var(--nl-mut)", fontWeight: 700 }}>PP {pps != null ? fmt1(pps) : "–"}</span>
          {rankLabel(rank) ? (
            <span style={{ fontSize: 10.5, fontWeight: 800, color: "var(--nl-mut)", border: "1px solid var(--nl-line)", borderRadius: 999, padding: "1px 6px" }}>
              OVR {rankLabel(rank)}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Größere Portrait-Karte (Rail-Tile, 1:1 Full-Art) für die Spieler der aktuellen
 * Disziplin. Kanonische Ratings kommen aus dem Rating-Contract (row), damit OVR/
 * Rang exakt zur geöffneten Spieler-Karte passen. Klick → onSelectPlayer.
 */
/**
 * PLATZ JE SPIELER IM FELD DIESER DISZIPLIN.
 *
 * GEMELDET VON CHRIS: „es waere gut auf den portriats zu sehen welchen rank und wie viel score sie
 * in der aktiven diszi hatten."
 *
 * Gerankt wird ueber ALLE Teams hinweg — ein Platz „innerhalb der eigenen vier Spieler" waere keine
 * Auskunft, sondern eine Verwechslungsgefahr. Grundlage sind ausschliesslich die BEREITS
 * AUFGEDECKTEN Ergebnisse (`liveResultsByTeam` traegt genau die), also dieselbe Quelle, aus der die
 * Buehne ihre Reihenfolge nimmt. Nichts wird nachgerechnet und nichts vorweggenommen: solange erst
 * die Haelfte geworfen hat, ist der Platz ausdruecklich der Platz unter den bisher Aufgedeckten,
 * und der Nenner sagt das auch.
 *
 * Gleichstand teilt sich den Platz (1-2-2-4) — zwei identische Wuerfe duerfen nicht dadurch
 * getrennt werden, in welcher Reihenfolge ihre Teams im Objekt stehen.
 */
function buildDisciplineRankByPlayerId(liveResultsByTeam: StageLiveResultsByTeam | undefined): {
  rankByPlayerId: Map<string, number>;
  fieldSize: number;
} {
  const alle: Array<{ playerId: string; net: number }> = [];
  for (const eintraege of Object.values(liveResultsByTeam ?? {})) {
    for (const eintrag of eintraege ?? []) {
      if (typeof eintrag.net !== "number" || !Number.isFinite(eintrag.net)) continue;
      alle.push({ playerId: eintrag.playerId, net: eintrag.net });
    }
  }
  const rankByPlayerId = new Map<string, number>();
  for (const eintrag of alle) {
    const besser = alle.filter((anderer) => anderer.net > eintrag.net).length;
    rankByPlayerId.set(eintrag.playerId, besser + 1);
  }
  return { rankByPlayerId, fieldSize: alle.length };
}

function DisciplinePortraitCard({
  gameState,
  playerId,
  disciplineId,
  row,
  seasonPps,
  unavailable,
  liveResult,
  disciplineRank,
  disciplineFieldSize,
  onSelectPlayer,
}: {
  gameState: GameState;
  playerId: string;
  disciplineId: string;
  row?: PlayerRatingContractRow | null;
  seasonPps?: number | null;
  unavailable?: boolean;
  liveResult?: StageLivePlayerResult | null;
  /** Platz im FELD dieser Disziplin (über alle Teams), abgeleitet aus den bereits aufgedeckten Ergebnissen. */
  disciplineRank?: number | null;
  /** Wie viele Ergebnisse bisher aufgedeckt sind — der Nenner zum Rang. */
  disciplineFieldSize?: number | null;
  onSelectPlayer?: ((playerId: string) => void) | null;
}) {
  const player = findPlayer(gameState, playerId);
  if (!player) return null;
  const portraitUrl = getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null);
  const clickable = Boolean(onSelectPlayer);
  // Wert der AKTUELLEN Disziplin (z.B. Staffel) — unten auf der Karte, damit die
  // Spieler direkt an ihrer Diszi-Stärke ablesbar sind, nicht nur an OVR.
  const discValue = player.currentDisciplineValues?.[disciplineId] ?? player.disciplineRatings?.[disciplineId] ?? null;
  const discLabel = disciplineName(gameState, disciplineId);
  return (
    <FoundationPlayerPortraitCard
      playerId={player.id}
      name={player.name}
      portraitUrl={portraitUrl}
      portraitInitials={getPlayerPortraitInitials(player.name)}
      playerOvr={row?.ovrNormalized ?? null}
      ovrRank={row?.ovrRank ?? null}
      playerPps={seasonPps ?? row?.ppsSeason ?? null}
      ppsRank={row?.ppsSeasonRank ?? null}
      playerMvs={row?.mvs ?? null}
      mvsRank={row?.mvsRank ?? null}
      pow={bereichRelativ(bereichSkalaFuer(gameState), player, "pow")}
      spe={bereichRelativ(bereichSkalaFuer(gameState), player, "spe")}
      men={bereichRelativ(bereichSkalaFuer(gameState), player, "men")}
      soc={bereichRelativ(bereichSkalaFuer(gameState), player, "soc")}
      leagueHeatPools={createEmptyLeaguePlayerHeatPools()}
      variant="team"
      context="roster"
      density="full"
      portraitLayout="rail"
      known
      highlight={unavailable ? "Fehlt" : null}
      interactive={clickable}
      onOpen={clickable ? () => onSelectPlayer!(player.id) : undefined}
      title={clickable ? "Spieler-Karte anzeigen" : undefined}
      style={{ opacity: unavailable ? 0.62 : 1 }}
      footerSlot={
        liveResult ? (
          // Spieler war in dieser Disziplin schon dran → sofort zeigen, was er
          // GEHOLT hat (Netto) + die Boni/Abzüge (Basis → Mods) und die Player Points.
          <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 10.5, fontVariantNumeric: "tabular-nums" }}>
            {/* GEMELDET VON CHRIS: „es waere gut auf den portriats zu sehen welchen rank und wie
                viel score sie in der aktiven diszi hatten". Der Score stand schon da („Geholt"),
                der Platz im Feld fehlte. Er wird NICHT neu gerechnet, sondern aus denselben
                aufgedeckten Ergebnissen abgeleitet, aus denen die Buehne ihre Reihenfolge nimmt
                — siehe `buildDisciplineRankByPlayerId`. */}
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 6 }}>
              <span style={{ color: "var(--nl-mut)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                {disciplineRank != null ? (
                  <span
                    data-discipline-rank={disciplineRank}
                    title={
                      disciplineFieldSize != null
                        ? `Platz ${disciplineRank} von ${disciplineFieldSize} bisher aufgedeckten Ergebnissen in ${discLabel}`
                        : `Platz ${disciplineRank} in ${discLabel}`
                    }
                    style={{
                      color:
                        disciplineRank === 1
                          ? "var(--nl-gold)"
                          : disciplineRank === 2
                            ? "var(--nl-silver)"
                            : disciplineRank === 3
                              ? "var(--nl-bronze)"
                              : "var(--nl-mut)",
                      fontWeight: 900,
                    }}
                  >
                    #{disciplineRank}
                    {disciplineFieldSize != null ? (
                      <span style={{ color: "var(--nl-mut-2)", fontWeight: 700 }}>/{disciplineFieldSize}</span>
                    ) : null}
                  </span>
                ) : (
                  "Geholt"
                )}
              </span>
              <span style={{ color: "var(--accent, var(--nl-accent))", fontWeight: 800, fontSize: 13, flex: "none" }}>{fmt1(liveResult.net)}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1px 7px", lineHeight: 1.35 }}>
              <span style={{ color: "var(--nl-mut-2)", fontWeight: 700 }}>Basis {fmt1(liveResult.base)}</span>
              {liveResult.mods.map((m, i) => (
                <span key={i} style={{ fontWeight: 700, color: m.sign > 0 ? "var(--nl-good)" : "var(--nl-risk)" }}>
                  {m.sign > 0 ? "+" : "−"}{fmt1(m.amt)} {traitAnzeige(m.k)}
                </span>
              ))}
            </div>
            {liveResult.pointsAwarded != null ? (
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 6 }}>
                <span style={{ color: "var(--nl-mut)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}>Player Points</span>
                <span style={{ fontWeight: 800, flex: "none" }}>{fmt1(liveResult.pointsAwarded)}</span>
              </div>
            ) : null}
          </div>
        ) : discValue != null ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, fontSize: 11, fontVariantNumeric: "tabular-nums" }}>
            <span style={{ color: "var(--nl-mut)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{discLabel}</span>
            <span style={{ color: "var(--accent, var(--nl-accent))", fontWeight: 800, flex: "none" }}>{fmt1(discValue)}</span>
          </div>
        ) : null
      }
    />
  );
}

function TeamBody({
  gameState,
  teamId,
  disciplineId,
  onSelectPlayer,
  fieldedPlayerIdsByTeam,
  liveResultsByTeam,
  disciplineMutators,
  ratingByPlayerId,
}: {
  gameState: GameState;
  teamId: string;
  disciplineId: string;
  onSelectPlayer?: ((playerId: string) => void) | null;
  fieldedPlayerIdsByTeam?: Record<string, string[]>;
  liveResultsByTeam?: StageLiveResultsByTeam;
  disciplineMutators?: string[];
  /** Kanonische OVR/Rang-Karte (siehe DisciplineStageDrawerProps.ratingByPlayerId). */
  ratingByPlayerId?: Map<string, PlayerRatingContractRow> | null;
}) {
  const team = findTeam(gameState, teamId);
  // Live-Ergebnis je Spieler-ID für dieses Team (schnelle Lookup-Map).
  const liveByPlayerId = useMemo(() => {
    const map = new Map<string, StageLivePlayerResult>();
    for (const r of liveResultsByTeam?.[teamId] ?? []) map.set(r.playerId, r);
    return map;
  }, [liveResultsByTeam, teamId]);

  // Platz im Feld dieser Disziplin — ueber ALLE Teams, siehe `buildDisciplineRankByPlayerId`.
  const disciplineRanking = useMemo(() => buildDisciplineRankByPlayerId(liveResultsByTeam), [liveResultsByTeam]);

  // Roster-IDs des Teams (einmal) — Basis für Rating-Lookup und Ersatzbank.
  const rosterIds = useMemo(
    () => (gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId),
    [gameState.rosters, teamId],
  );

  // Kanonische Ratings je Roster-Spieler — EINMAL gebaut (kein schwerer Drawer-Builder
  // pro Zeile). Quelle bevorzugt die durchgereichte `ratingByPlayerId` (Server-Slice auf
  // dem vollen Save — dieselbe wie Kader/Spielerprofil/Ranglisten). Lokaler Fallback:
  // buildPlayerRatingContractMap OHNE playerIds-Filter → Normalisierung UND Rang über den
  // vollen aktiven/gerosterten Pool (stabil) — exakt derselbe Pool, den der Karten-Builder
  // (buildPlayerDrawerData…) und die Hover-Vorschau nutzen. Würde man hier
  // { playerIds: rosterIds } übergeben, kollabierte der OVR-Normalisierungs-/Rang-Pool auf
  // ein einzelnes Team → OVR + „OVR #N" wichen von der geöffneten Karte ab. Der Fallback
  // rechnet aus dem KOMPAKTEN Client-Payload nach und liefert dort eine plausible, aber
  // FALSCHE OVR (siehe docs/CLIENT_PAYLOAD_LEERE_ABLEITUNGEN.md) — er greift nur, wenn
  // keine kanonische Karte durchgereicht wurde (z. B. dev-arena ohne Shell-Kontext).
  const { ratingById, ovrById, ovrRankById, seasonPpsById } = useMemo(() => {
    const rows = new Map<string, PlayerRatingContractRow>();
    const ovr = new Map<string, number | null>();
    const ovrRank = new Map<string, number | null>();
    const pps = new Map<string, number | null>();
    if (rosterIds.length === 0) {
      return { ratingById: rows, ovrById: ovr, ovrRankById: ovrRank, seasonPpsById: pps };
    }
    try {
      const ratingMap =
        ratingByPlayerId && ratingByPlayerId.size > 0 ? ratingByPlayerId : buildPlayerRatingContractMap(gameState);
      // Bei degeneriertem Pool (fast leere Kader) wäre jeder Spieler „#1" — dann gar kein
      // Rang statt eines erfundenen. Gleiches Gate wie in der Spieler-Ansicht.
      const rankUsable = isLeagueRankUsable(gameState);
      for (const pid of rosterIds) {
        const r = ratingMap.get(pid);
        if (r) rows.set(pid, r);
        ovr.set(pid, r?.ovrNormalized ?? null);
        ovrRank.set(pid, rankUsable ? r?.ovrRank ?? null : null);
        pps.set(pid, r?.ppsSeason ?? null);
      }
    } catch {
      // defensiv: keine Ratings → Werte bleiben leer statt Crash.
    }
    return { ratingById: rows, ovrById: ovr, ovrRankById: ovrRank, seasonPpsById: pps };
  }, [gameState, rosterIds, ratingByPlayerId]);

  if (!team) {
    return <div style={{ fontSize: 13, color: "var(--nl-mut)", fontStyle: "italic" }}>Team nicht gefunden.</div>;
  }

  const color = getTeamColor(team.shortCode);
  const hasSecondary = teamHasSecondary(team.shortCode);
  const logoUrl = getTeamLogoBrowserUrl(team.teamId, team.logoPath ?? null);

  const standing = gameState.seasonState?.standings?.[teamId] ?? null;
  const rank = standing?.rank ?? standing?.startplatz ?? null;
  const points = standing?.points ?? null;

  // Lineup-Kontext für diesen Spieltag (defensiv – Schedule/Draft können fehlen).
  const schedule = getCurrentMatchdayDisciplineSchedule(gameState);
  const draft = getTeamMatchdayLineupDraft(gameState, teamId);
  const entries = draft?.entries ?? [];

  const d1Id = schedule?.discipline1?.disciplineId;
  const d2Id = schedule?.discipline2?.disciplineId;
  const onSchedule = d1Id === disciplineId || d2Id === disciplineId;
  const currentSide: "d1" | "d2" = d1Id === disciplineId ? "d1" : "d2";
  const otherDisciplineId = (currentSide === "d1" ? d2Id : d1Id) ?? null;

  const hasDraft = (draft?.entries?.length ?? 0) > 0;

  // Im Test/Vorschau-Modus sind die Drafts leer; dann feldern wir aus den vom
  // Arena-Payload übergebenen Spieler-IDs (sonst fielen alle auf die Ersatzbank).
  const fieldedIds = (fieldedPlayerIdsByTeam?.[teamId] ?? []).filter(Boolean);

  // Aufstellung → Katalog-Spieler-IDs. Die Auflösung liegt bewusst in einer eigenen,
  // testbaren Aufbereitung: `entry.activePlayerId` ist die Id des KADER-EINTRAGS, nicht
  // die des Spielers — direkt in `gameState.players` gesucht fand sie nie jemanden, und
  // die Sektion „In dieser Disziplin" blieb leer, obwohl aufgestellt war. Sektionen und
  // Ersatzbank kommen aus derselben Quelle, damit niemand gleichzeitig oben in der
  // Disziplin und unten auf der Bank steht. Der Arena-Payload bleibt zweite Quelle für
  // die eingesetzte Menge (Test/Vorschau und abgeschlossene Disziplin).
  const lineupSections = buildTeamLineupSections({
    entries: hasDraft ? entries : [],
    rosters: gameState.rosters ?? [],
    teamId,
    currentSide,
    fieldedPlayerIds: fieldedIds,
  });
  const section1 = lineupSections.currentSide;
  const section2 = lineupSections.otherSide;
  const benchIds = lineupSections.benchPlayerIds;

  const matchdayId = gameState.matchdayState?.matchdayId ?? "";
  const isUnavailable = (pid: string): boolean => {
    if (!matchdayId) return false;
    try {
      return getPlayerAvailabilityView(gameState, pid, teamId, matchdayId).isUnavailable;
    } catch {
      return false;
    }
  };

  const secondaryRail = "color-mix(in srgb, var(--accent2) 70%, transparent)";
  const section2Tint = "color-mix(in srgb, var(--accent2) 5%, var(--nl-panel))";
  const hasLineupContext = Boolean(schedule || draft) || fieldedIds.length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Kopf – großes Crest als Blickfang */}
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <TeamMark
          src={logoUrl}
          alt={team.name}
          size={72}
          radius={14}
          placeholderColor={color.primary}
          placeholderSecondaryColor={hasSecondary ? color.secondary ?? null : null}
          placeholderLabel={team.shortCode}
          title={team.name}
        />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 19, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {team.name}
          </div>
          <div style={{ fontSize: 12, color: "var(--nl-mut)", marginTop: 2, fontWeight: 800 }}>{team.shortCode}</div>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <div
              style={{
                textAlign: "center",
                borderRadius: 9,
                padding: "5px 12px",
                background: "color-mix(in srgb, var(--accent) 12%, var(--nl-panel))",
                border: "1px solid color-mix(in srgb, var(--accent) 55%, var(--nl-line))",
              }}
            >
              <div style={{ fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 700 }}>
                Saison-Rang
              </div>
              <div style={{ fontSize: 17, fontWeight: 800, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
                {rank != null ? rank : "–"}
              </div>
            </div>
            <div
              style={{
                textAlign: "center",
                borderRadius: 9,
                padding: "5px 12px",
                background: "color-mix(in srgb, var(--accent2) 12%, var(--nl-panel))",
                border: "1px solid color-mix(in srgb, var(--accent2) 45%, var(--nl-line))",
              }}
            >
              <div style={{ fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 700 }}>
                Punkte
              </div>
              <div style={{ fontSize: 17, fontWeight: 800, color: "var(--accent2)", fontVariantNumeric: "tabular-nums" }}>
                {typeof points === "number" ? fmt1(points) : "–"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {!hasLineupContext ? (
        <div style={{ fontSize: 12.5, color: "var(--nl-mut)", fontStyle: "italic", padding: "4px 2px" }}>
          Für diesen Spieltag liegt noch keine Aufstellung vor.
        </div>
      ) : null}

      {/* Sektion 1: In dieser Disziplin (--accent, primär) */}
      <Section title="In dieser Disziplin" accentRole="primary" emphasis right={<span style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)" }}>{disciplineName(gameState, disciplineId)}</span>}>
        {/* Die 2 aktiven Mutatoren dieser Disziplin — „welche beiden es sind", darf
            in keiner Disziplin fehlen. */}
        {disciplineMutators && disciplineMutators.length > 0 ? (
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
            <span style={{ fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 800 }}>Mutatoren</span>
            {disciplineMutators.map((m, i) => (
              <span
                key={i}
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: "var(--accent2, var(--nl-accent))",
                  padding: "2px 8px",
                  borderRadius: 999,
                  background: "color-mix(in srgb, var(--accent2, var(--nl-accent)) 12%, var(--nl-panel))",
                  border: "1px solid color-mix(in srgb, var(--accent2, var(--nl-accent)) 45%, var(--nl-line))",
                }}
              >
                {traitAnzeige(m)}
              </span>
            ))}
          </div>
        ) : null}
        {hasDraft && onSchedule && section1.length > 0 ? (
          <div className="dstage-portrait-rail-grid">
            {section1
              .map((e) => {
                const pid = e.playerId;
                return (
                  <DisciplinePortraitCard
                    key={`${e.disciplineSide}-${e.slotIndex}-${pid}`}
                    gameState={gameState}
                    playerId={pid}
                    disciplineId={disciplineId}
                    row={ratingById.get(pid) ?? null}
                    seasonPps={seasonPpsById.get(pid) ?? null}
                    unavailable={isUnavailable(pid)}
                    liveResult={liveByPlayerId.get(pid) ?? null}
                    disciplineRank={disciplineRanking.rankByPlayerId.get(pid) ?? null}
                    disciplineFieldSize={disciplineRanking.fieldSize || null}
                    onSelectPlayer={onSelectPlayer}
                  />
                );
              })}
          </div>
        ) : fieldedIds.length > 0 ? (
          <div className="dstage-portrait-rail-grid">
            {fieldedIds.map((pid) => (
              <DisciplinePortraitCard
                key={pid}
                gameState={gameState}
                playerId={pid}
                disciplineId={disciplineId}
                row={ratingById.get(pid) ?? null}
                seasonPps={seasonPpsById.get(pid) ?? null}
                unavailable={isUnavailable(pid)}
                liveResult={liveByPlayerId.get(pid) ?? null}
                disciplineRank={disciplineRanking.rankByPlayerId.get(pid) ?? null}
                disciplineFieldSize={disciplineRanking.fieldSize || null}
                onSelectPlayer={onSelectPlayer}
              />
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: "var(--nl-mut)", fontStyle: "italic" }}>Keine Aufstellung für diese Disziplin.</div>
        )}
      </Section>

      {/* Sektion 2: Andere Disziplin (Spieltag) (--accent2, sekundär) */}
      {hasDraft && onSchedule && section2.length > 0 ? (
        <Section
          title="Andere Disziplin (Spieltag)"
          accentRole="secondary"
          right={
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--accent2)", border: "1px solid color-mix(in srgb, var(--accent2) 45%, var(--nl-line))", borderRadius: 999, padding: "2px 8px" }}>
              {otherDisciplineId ? disciplineName(gameState, otherDisciplineId) : "—"}
            </span>
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {section2
              .map((e) => {
                const pid = e.playerId;
                return (
                  <LineupRow
                    key={`${e.disciplineSide}-${e.slotIndex}-${pid}`}
                    gameState={gameState}
                    playerId={pid}
                    slotLabel={`Slot ${e.slotIndex + 1}`}
                    ovr={ovrById.get(pid) ?? null}
                    rank={ovrRankById.get(pid) ?? null}
                    railColor={secondaryRail}
                    tintColor={section2Tint}
                    seasonPps={seasonPpsById.get(pid) ?? null}
                    unavailable={isUnavailable(pid)}
                    onSelectPlayer={onSelectPlayer}
                  />
                );
              })}
          </div>
        </Section>
      ) : fieldedIds.length > 0 ? (
        <Section title="Andere Disziplin (Spieltag)" accentRole="secondary">
          <div style={{ fontSize: 12.5, color: "var(--nl-mut)", fontStyle: "italic" }}>
            Erscheint, sobald eine Aufstellung vorliegt.
          </div>
        </Section>
      ) : null}

      {/* Sektion 3: Ersatzbank (neutral) */}
      {benchIds.length > 0 ? (
        <Section title={`Ersatzbank (${benchIds.length})`} accentRole="neutral">
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {benchIds.map((pid) => (
              <LineupRow
                key={pid}
                gameState={gameState}
                playerId={pid}
                ovr={ovrById.get(pid) ?? null}
                rank={ovrRankById.get(pid) ?? null}
                seasonPps={seasonPpsById.get(pid) ?? null}
                unavailable={isUnavailable(pid)}
                onSelectPlayer={onSelectPlayer}
              />
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Drawer-Rahmen
// ---------------------------------------------------------------------------

export default function DisciplineStageDrawer({
  target,
  gameState,
  disciplineId,
  onSelectPlayer,
  fieldedPlayerIdsByTeam,
  liveResultsByTeam,
  disciplineMutators,
  onClose,
  ratingByPlayerId,
}: DisciplineStageDrawerProps): React.JSX.Element | null {
  // Erst nach dem Mount in document.body portalen (SSR-fest) — verhindert, dass ein
  // ancestor-`transform` das `position:fixed`-Overlay zur containing-block-relativen
  // Box macht (Bug: Drawer öffnete „oben" statt viewport-fixiert).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (!target) {
      setEntered(false);
      return;
    }
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose],
  );
  useEffect(() => {
    if (!target) return;
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [target, handleKeyDown]);

  const headerTitle = useMemo(() => {
    if (!target) return "";
    return target.kind === "player" ? "Spieler-Karte" : "Team-Karte";
  }, [target]);

  // 2-Farben-Contract: Team-Kürzel je nach Ziel bestimmen und CSS-Variablen ableiten.
  const themeVars = useMemo<Record<string, string>>(() => {
    let code: string | null = null;
    if (target?.kind === "player") {
      code = findTeamOfPlayer(gameState, target.playerId)?.shortCode ?? null;
    } else if (target?.kind === "team") {
      code = findTeam(gameState, target.teamId)?.shortCode ?? null;
    }
    const color = getTeamColor(code);
    const hasSecondary = teamHasSecondary(code);
    return {
      "--team-a": color.primary,
      "--team-b": hasSecondary ? color.secondary ?? "var(--nl-line-2)" : "var(--nl-line-2)",
      "--accent": floorTeamAccent(color.primary),
      "--accent2": hasSecondary && color.secondary ? floorTeamAccent(color.secondary) : "var(--nl-mut)",
    };
  }, [target, gameState]);

  if (!target || !mounted || typeof document === "undefined") return null;

  const translate = entered || reducedMotion ? "0" : "100%";
  const transition = reducedMotion ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease";

  return createPortal(
    // WICHTIG: `is-new-look` MUSS am Portal-Wurzelknoten hängen. Die --nl-*-Tokens sind
    // in globals.css ausschließlich unter `.is-new-look` definiert (die Klasse sitzt auf
    // <main>), und dieses Panel hängt in document.body — also außerhalb davon. Ohne die
    // Klasse laufen `var(--nl-panel)` & Co. ins Leere: Karte und Backdrop wurden
    // durchsichtig und die Arena schien durch die Spieler-Karte hindurch.
    <div className="is-new-look" style={{ position: "fixed", inset: 0, zIndex: 60 }}>
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          background: "color-mix(in srgb, var(--nl-bg) 62%, transparent)",
          opacity: entered || reducedMotion ? 1 : 0,
          transition: reducedMotion ? "none" : "opacity 220ms ease",
        }}
      />

      {/* Panel – trägt die vier Team-CSS-Variablen */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={headerTitle}
        style={withVars(themeVars, {
          position: "fixed",
          top: 0,
          right: 0,
          height: "100vh",
          width: "min(440px, 94vw)",
          zIndex: 60,
          background: "var(--nl-panel)",
          borderLeft: "1px solid var(--nl-line)",
          boxShadow: "-8px 0 32px color-mix(in srgb, var(--nl-bg) 70%, transparent)",
          display: "flex",
          flexDirection: "column",
          transform: `translateX(${translate})`,
          transition,
        })}
      >
        {/* Top-Hairline: links 0–55% --accent, rechts 55–100% --accent2 */}
        <div
          aria-hidden
          style={{
            height: 3,
            flex: "none",
            background: "linear-gradient(to right, var(--accent) 0 55%, var(--accent2) 55% 100%)",
          }}
        />

        {/* Kopfzeile mit diagonalem RAW-Team-Keil */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            padding: "12px 14px",
            borderBottom: "1px solid var(--nl-line)",
            flex: "none",
            overflow: "hidden",
          }}
        >
          {/* kleiner diagonaler Keil (RAW ↙team-a / ↗team-b) */}
          <span
            aria-hidden
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 46,
              height: 46,
              opacity: 0.7,
              background: "linear-gradient(to top right, var(--team-a) 0 50%, var(--team-b) 50% 100%)",
              clipPath: "polygon(100% 0, 100% 100%, 0 0)",
              pointerEvents: "none",
            }}
          />
          <div style={{ ...labelStyle, marginBottom: 0 }}>{headerTitle}</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            title="Schließen (Esc)"
            style={{
              position: "relative",
              width: 30,
              height: 30,
              borderRadius: 8,
              border: "1px solid var(--nl-line)",
              background: "var(--nl-bg)",
              color: "var(--nl-mut)",
              cursor: "pointer",
              fontSize: 16,
              lineHeight: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: "none",
            }}
          >
            ×
          </button>
        </div>

        {/* dünnes sekundäres Rail unter dem Header (--accent2, gedämpft) */}
        <div aria-hidden style={{ height: 2, flex: "none", background: "color-mix(in srgb, var(--accent2) 70%, transparent)" }} />

        {/* Scroll-Inhalt */}
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 14 }}>
          {target.kind === "player" ? (
            <PlayerBody
              gameState={gameState}
              playerId={target.playerId}
              disciplineId={disciplineId}
              ratingByPlayerId={ratingByPlayerId}
            />
          ) : (
            <TeamBody
              gameState={gameState}
              teamId={target.teamId}
              disciplineId={disciplineId}
              onSelectPlayer={onSelectPlayer}
              fieldedPlayerIdsByTeam={fieldedPlayerIdsByTeam}
              liveResultsByTeam={liveResultsByTeam}
              disciplineMutators={disciplineMutators}
              ratingByPlayerId={ratingByPlayerId}
            />
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
