/**
 * Rohdaten für den Reiter „Warum“ der Ergebnisseite: je Team die Zerlegung (gespeichert, sonst aus der Vorschau, sonst nur die alten
 * gespeicherten Summen), die gelegten Formkarten und der Kapitän. Reine Aufbereitung, kein React, keine Wertung.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { eignungImNebel, type NebelStufeHud } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { resolveEffectiveLineupModifiers } from "@/lib/lineups/legacy-lineup-modifiers";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import type { ErgebnisTeile } from "@/lib/resolve/ergebnis-teile";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { nebelStufeFuer } from "@/lib/training/trainings-vorlieben-sicht";

export type WarumKarte = { farbe: string; wert: number; spieler: string };

export type WarumSpieler = {
  playerId: string | null;
  name: string;
  /** Eignung, wie sie der Betrachter sehen darf (Scouting-Nebel); `null`, wenn unbekannt. */
  eignung: { von: number; bis: number; exakt: boolean } | null;
};

export type WarumTeamDaten = {
  teamId: string;
  /** Vollständige Zerlegung; `null` bei Spielen ohne gespeicherte Werte (dann nur `alt`). */
  teile: ErgebnisTeile | null;
  /** Die auch bei älteren Spielen gespeicherten Summen. */
  alt: { staerke: number; form: number; gesamt: number } | null;
  karten: WarumKarte[];
  kapitaen: string | null;
  spieler: WarumSpieler[];
};

/** Die an diesem Spieltag auf einer Seite gelegten Formkarten eines Teams (selbst gelegt oder aus dem Plan). */
export function kartenVonTeam(gameState: Pick<GameState, "seasonState" | "season">, teamId: string, matchdayId: string, seite: "d1" | "d2"): WarumKarte[] {
  const zustand = gameState.seasonState;
  const entwurf = (zustand?.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.matchdayId === matchdayId) ?? null;
  const modifiers = resolveEffectiveLineupModifiers({
    modifiers: entwurf?.modifiers,
    formCardPlans: zustand?.formCardPlans,
    seasonId: gameState.season?.id ?? null,
    teamId,
    matchdayId,
  });
  return [modifiers[seite]?.primaryFormCardId, modifiers[seite]?.secondaryFormCardId].flatMap((id) => {
    const k = id ? (zustand?.formCards ?? []).find((x) => x.id === id) : null;
    return k ? [{ farbe: k.cardColor, wert: k.cardValue, spieler: k.playerName }] : [];
  });
}

/** Die gebuchten Zeilen eines Spiels (alle Teams) an diesem Spieltag der laufenden Saison. */
function gebuchteZeilen(gameState: Pick<GameState, "seasonState" | "season">, matchdayId: string, disciplineId: string) {
  const seasonId = gameState.season?.id ?? null;
  return (gameState.seasonState?.disciplineResults ?? []).filter(
    (r) => r.disciplineId === disciplineId && r.matchdayResultId.endsWith(`__${matchdayId}`) && (!seasonId || r.matchdayResultId.includes(`__${seasonId}__`)),
  );
}

/**
 * Zerlegung und Kapitän je Team, ohne Eignungen: gebucht gewinnt, vor dem Buchen die Vorschau. Die alten Summen der Zeile taugen
 * dafür nicht: bei Spielen aus der Simulation sind sie eine Schätzung, nicht das, womit gespielt wurde.
 */
export function zerlegungJeTeam(input: {
  gameState: Pick<GameState, "seasonState" | "season"> & Partial<Pick<GameState, "players">>;
  preview: LegacyMatchdayResolvePreview | null | undefined;
  matchdayId: string;
  disciplineId: string;
}): Map<string, { teile: ErgebnisTeile | null; kapitaen: string | null }> {
  const { gameState, preview, matchdayId, disciplineId } = input;
  const gebucht = gebuchteZeilen(gameState, matchdayId, disciplineId);
  const vorschau = preview?.disciplinePreviews.find((d) => d.disciplineId === disciplineId)?.teamResults ?? [];
  const namen = new Map((gameState.players ?? []).map((p) => [p.id, p.name] as const));
  const teamIds = new Set([...vorschau.map((z) => z.teamId), ...gebucht.map((r) => r.teamId)]);
  return new Map(
    [...teamIds].map((teamId) => {
      const zeile = gebucht.find((r) => r.teamId === teamId) ?? null;
      const vz = vorschau.find((z) => z.teamId === teamId) ?? null;
      const seite = zeile?.disciplineSide ?? vz?.disciplineSide ?? "d1";
      const entwurf = (gameState.seasonState?.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.matchdayId === matchdayId) ?? null;
      const binde = (entwurf?.entries ?? []).find((e) => e.disciplineSide === seite && e.isCaptain)?.playerId ?? vz?.entries.find((e) => e.isCaptain)?.playerId;
      return [teamId, { teile: (zeile ? zeile.teile : vz?.teile) ?? null, kapitaen: binde ? namen.get(binde) ?? null : null }] as const;
    }),
  );
}

export function baueWarumDaten(input: {
  gameState: Pick<GameState, "seasonState" | "season"> & Partial<Pick<GameState, "players" | "rosters">>;
  preview: LegacyMatchdayResolvePreview | null | undefined;
  matchdayId: string | null | undefined;
  disciplineId: string;
  teamIds: readonly string[];
  /** Wer schaut: fremde Eignungen nur so genau wie gescoutet. */
  ownTeamId?: string | null;
}): Record<string, WarumTeamDaten> {
  const { gameState, preview, matchdayId, disciplineId, teamIds, ownTeamId } = input;
  const spielerVon = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  const eignungVon = (teamId: string, playerId: string) => {
    const spieler = spielerVon.get(playerId);
    if (ownTeamId && teamId !== ownTeamId && spieler) {
      // Spannen-Spiel: fremde Eignung wie im Profil.
      const d = scoutFremdSichtFuer(gameState as GameState, ownTeamId, spieler)?.disziplinen[disciplineId];
      if (d) return { von: d.von, bis: d.bis, exakt: d.von === d.bis };
    }
    const roh = spieler?.disciplineRatings?.[disciplineId as keyof Player["disciplineRatings"]];
    if (typeof roh !== "number" || !Number.isFinite(roh)) return null;
    let stufe: NebelStufeHud = 2;
    if (ownTeamId && teamId !== ownTeamId) {
      try {
        stufe = nebelStufeFuer(gameState as GameState, ownTeamId, playerId);
      } catch {
        stufe = 0; // ohne Scouting-Daten lieber grob als zu genau
      }
    }
    const n = eignungImNebel(roh, stufe);
    return { von: n.von, bis: n.bis, exakt: n.exakt };
  };
  const ergebnis: Record<string, WarumTeamDaten> = {};
  if (!matchdayId) return ergebnis;
  const zustand = gameState.seasonState;
  const gebucht = gebuchteZeilen(gameState, matchdayId, disciplineId);
  const vorschau = preview?.disciplinePreviews.find((d) => d.disciplineId === disciplineId) ?? null;
  for (const teamId of teamIds) {
    const zeile = gebucht.find((r) => r.teamId === teamId) ?? null;
    const vz = vorschau?.teamResults.find((z) => z.teamId === teamId) ?? null;
    // Gebucht gewinnt: nach dem Buchen zählt, was gespeichert ist; vorher ist die Vorschau genau das, was gebucht wird.
    const teile = zeile ? zeile.teile ?? null : vz?.teile ?? null;
    // Spiele aus der Simulation ohne gespeicherte Zerlegung (vor dem 22.12. gebucht): die Summen der Zeile sind dort nur eine
    // Schätzung, also wird gar nicht verglichen.
    const geschaetzt = zeile?.resolutionSource === "arena" || zeile?.resolutionSource === "mini_dm_pod";
    const alt = zeile
      ? geschaetzt
        ? null
        : { staerke: zeile.baseScore, form: zeile.formModifier ?? 0, gesamt: zeile.totalScore }
      : vz
        ? { staerke: vz.baseScore, form: vz.formModifier ?? 0, gesamt: vz.finalPreviewScore }
        : null;
    if (!teile && !alt && !zeile) continue;
    const seite = zeile?.disciplineSide ?? vz?.disciplineSide ?? "d1";
    const entwurf = (zustand?.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.matchdayId === matchdayId) ?? null;
    const karten = kartenVonTeam(gameState, teamId, matchdayId, seite);
    const aufstellung = vz?.entries.length
      ? vz.entries
      : (entwurf?.entries ?? []).filter((e) => e.disciplineSide === seite);
    const spieler = aufstellung.flatMap((e) =>
      e.playerId ? [{ playerId: e.playerId, name: spielerVon.get(e.playerId)?.name ?? ("playerName" in e ? String(e.playerName) : e.playerId), eignung: eignungVon(teamId, e.playerId) }] : [],
    );
    const binde = aufstellung.find((e) => e.isCaptain)?.playerId;
    const kapitaen = binde ? spieler.find((s) => s.playerId === binde)?.name ?? null : null;
    ergebnis[teamId] = { teamId, teile, alt, karten, kapitaen, spieler };
  }
  return ergebnis;
}
