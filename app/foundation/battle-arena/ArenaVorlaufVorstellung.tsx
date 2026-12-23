"use client";

import { useEffect, useMemo, useState } from "react";

import { ArenaVorstellungAusSpielstand } from "@/app/foundation/battle-arena/ArenaVorraum";
import { useArenaVerletzungsstand } from "@/app/foundation/battle-arena/use-arena-verletzungsstand";
import { resolveArenaHostSeeds } from "@/lib/battle/arena-host-seed";
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildMatchdayMutatorTraitsBySide } from "@/lib/lineups/legacy-lineup-modifiers";
import { baueFixtureIndex, findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";

/**
 * DUELL-AUFSTELLUNG WÄHREND DER VORLAUF RECHNET (18.12., Chris: der „Arena wird vorbereitet … 28 s“-Kasten ist überflüssig).
 *
 * Solange der Server die Arena-Duelle des Spieltags im Hintergrund rechnet, gibt es noch kein gebuchtes Motor-Spiel und damit
 * keinen Host. Die Aufstellung Slot gegen Slot braucht aber nur den Spielstand: Paarung aus dem Spielplan (dasselbe Fixture, das
 * auch Vorlauf und Buchung nehmen), Bögen aus der Bulk-Route, Verletzungsstand und Mutatoren aus denselben Funktionen wie im
 * Host. „Zur Arena“ ist bis zum Ende des Vorlaufs ein Fortschrittsbalken.
 *
 * Nur Duelle: bei einer Vierergruppe steht die gebuchte Gruppe erst mit dem Vorlauf fest (PPS-Gruppen der Vorschau können anders
 * sein), dort bleibt der Hinweiskasten — gezeigt = gebucht. Der Aufrufer entscheidet das (`art === "duell"` und Fixture da).
 */
export function ArenaVorlaufVorstellung({
  gameState,
  saveId,
  ownTeamId,
  disciplineId,
  disziplinName,
  disziplinNr,
  disziplinAnzahl,
  ladeAnteil,
  ladeText,
}: {
  gameState: GameState;
  saveId: string | null | undefined;
  ownTeamId: string;
  disciplineId: string;
  disziplinName: string;
  disziplinNr: number;
  disziplinAnzahl: number;
  /** Fortschritt des Vorlaufs 0 bis 1 (fertige Disziplinen), `null` = unbekannt. */
  ladeAnteil: number | null;
  ladeText: string | null;
}) {
  const seasonId = gameState.season?.id ?? null;
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const gegnerId = useMemo(() => {
    if (!matchdayId) return null;
    const fixture = baueFixtureIndex(findeSpieltagsFixtures(gameState, matchdayId)).get(ownTeamId) ?? null;
    if (!fixture) return null;
    return fixture.homeTeamId === ownTeamId ? fixture.awayTeamId : fixture.homeTeamId;
  }, [gameState, matchdayId, ownTeamId]);

  // Die Attribut-Bögen fremder Teams streift die kompakte Payload ab (Fog of War) — wie im Host per Bulk-Route nachladen.
  const [bogen, setBogen] = useState<Map<string, Player["attributeSheetStats"]> | null>(null);
  useEffect(() => {
    if (!saveId || saveId === "loading-save" || !gegnerId) return undefined;
    let abgebrochen = false;
    Promise.all(
      [ownTeamId, gegnerId].map(async (teamId) => {
        const params = new URLSearchParams({ saveId, teamId, requestingTeamId: ownTeamId });
        const antwort = await fetch(`/api/singleplayer-state/team-roster-sheets?${params.toString()}`, { cache: "no-store" });
        if (!antwort.ok) return [] as { playerId: string; attributeSheetStats: Player["attributeSheetStats"] }[];
        const nutzlast = (await antwort.json()) as { sheets?: { playerId: string; attributeSheetStats: Player["attributeSheetStats"] }[] };
        return nutzlast.sheets ?? [];
      }),
    )
      .then((ergebnisse) => {
        if (abgebrochen) return;
        const karte = new Map<string, Player["attributeSheetStats"]>();
        for (const sheets of ergebnisse) for (const sheet of sheets) if (sheet.attributeSheetStats) karte.set(sheet.playerId, sheet.attributeSheetStats);
        setBogen(karte);
      })
      .catch(() => {
        if (!abgebrochen) setBogen(null);
      });
    return () => {
      abgebrochen = true;
    };
  }, [saveId, ownTeamId, gegnerId]);

  // Vom Server wie im Host: ohne die Gegnerboegen wuerfelte der Browser anders als die Buchung.
  const verletzung = useArenaVerletzungsstand({ gameState, saveId, matchdayIds: [matchdayId], teamIds: [ownTeamId, gegnerId] });
  const verletzungsstand = verletzung.fuer(matchdayId);

  const mutatoren = useMemo(() => {
    if (!saveId || saveId === "loading-save" || !seasonId || !matchdayId) return null;
    const eintrag = gameState.seasonState?.disciplineSchedule?.find((e) => e.matchdayId === matchdayId);
    if (!eintrag) return null;
    const d1 = eintrag.discipline1?.disciplineId ?? null;
    const d2 = eintrag.discipline2?.disciplineId ?? null;
    const wurf = buildMatchdayMutatorTraitsBySide({ saveId, seasonId, matchdayId, d1DisciplineId: d1, d2DisciplineId: d2 });
    if (disciplineId === d1) return [...wurf.d1];
    if (disciplineId === d2) return [...wurf.d2];
    return null;
  }, [gameState.seasonState?.disciplineSchedule, saveId, seasonId, matchdayId, disciplineId]);

  const kulisseVarianteId = useMemo(() => {
    if (!saveId || saveId === "loading-save" || !seasonId || !matchdayId || !ARENA_RESOLVED_DISCIPLINE_IDS.has(disciplineId)) return null;
    const fixtures = findeSpieltagsFixtures(gameState, matchdayId);
    const fixtureIndex = baueFixtureIndex(fixtures);
    const fixture = fixtureIndex.get(ownTeamId) ?? null;
    if (!fixture) return null;
    const seed = resolveArenaHostSeeds({
      saveId,
      seasonId,
      matchdayId,
      disciplineIds: [disciplineId],
      heimTeamId: fixture.homeTeamId,
      gastTeamId: fixture.awayTeamId,
      fixtureIndex,
    });
    return seed.kulisseByDisciplineId[disciplineId] ?? null;
  }, [gameState, saveId, seasonId, matchdayId, disciplineId, ownTeamId]);

  if (!gegnerId) return null;
  if (!bogen || verletzung.laedt) {
    // Die Bögen kommen in Sekundenbruchteilen; bis dahin kein halbes Bild mit falschen Gegnerzahlen.
    return (
      <p className="muted" role="status" data-testid="arena-vorlauf-vorstellung-laedt" style={{ padding: 24 }}>
        Aufstellung wird geladen …
      </p>
    );
  }
  return (
    <ArenaVorstellungAusSpielstand
      gameState={gameState}
      teamIds={[ownTeamId, gegnerId]}
      ownTeamId={ownTeamId}
      disciplineId={disciplineId}
      matchdayId={matchdayId}
      attributeSheets={bogen}
      verletzungsstand={verletzungsstand}
      mutatoren={mutatoren}
      kulisseVarianteId={kulisseVarianteId}
      disziplinName={disziplinName}
      disziplinNr={disziplinNr}
      disziplinAnzahl={disziplinAnzahl}
      art="duell"
      hinweis="Das ist das gewertete Spiel deines Teams · gezeigt = gebucht"
      onStart={() => undefined}
      onQuickSim={() => undefined}
      quickSimGesperrt
      bereit={false}
      ladeAnteil={ladeAnteil}
      ladeText={ladeText}
    />
  );
}
