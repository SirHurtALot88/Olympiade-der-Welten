"use client";

import { useEffect, useMemo, useState } from "react";

import { ArenaVorstellungAusSpielstand, type VorraumStoerung } from "@/app/foundation/battle-arena/ArenaVorraum";
import { useArenaVerletzungsstand } from "@/app/foundation/battle-arena/use-arena-verletzungsstand";
import { resolveArenaHostSeeds } from "@/lib/battle/arena-host-seed";
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { bogenKarte, gemerkteBoegen, holeTeamBogen } from "@/lib/foundation/battle-arena/arena-boegen";
import { buildMatchdayMutatorTraitsBySide } from "@/lib/lineups/legacy-lineup-modifiers";
import { baueFixtureIndex, findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";

/** So lange lädt der Vorraum still, bevor „Neu versuchen“ dazukommt. */
const LANGSAM_NACH_MS = 45_000;

/**
 * DER VORRAUM, SOLANGE DIE ARENA LÄDT (18.12., Chris: der „Arena wird vorbereitet … 28 s“-Kasten ist überflüssig; 25.12.: der Bildschirm
 * mit den Teams „sollte eigentlich vorher da sein“).
 *
 * Er steht sofort nach „Arena starten“ und bleibt stehen, während der Server die Wertung holt, die Arena-Duelle rechnet und der Browser die
 * Arena aufbaut. Er braucht nur den Spielstand: Paarung aus dem Spielplan (dasselbe Fixture, das auch Vorlauf und Buchung nehmen), Mutatoren
 * aus derselben Funktion wie im Host. Bögen und Verletzungsstand kommen nach; bis dahin bleiben Gegnerzahlen, die daran hängen, leer statt
 * falsch. „Zur Arena“ ist bis zum Ende des Ladens ein Fortschrittsbalken.
 *
 * Nur Duelle: bei einer Vierergruppe steht die gebuchte Gruppe erst mit dem Vorlauf fest (PPS-Gruppen der Vorschau können anders
 * sein), dort zeigt der Aufrufer das Ladebild — gezeigt = gebucht.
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
  fehler = null,
  onErneut,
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
  /** Das Laden ist gescheitert: klarer Satz, der Hauptknopf wird zu „Neu versuchen“. */
  fehler?: string | null;
  onErneut?: () => void;
}) {
  const seasonId = gameState.season?.id ?? null;
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const gegnerId = useMemo(() => {
    if (!matchdayId) return null;
    const fixture = baueFixtureIndex(findeSpieltagsFixtures(gameState, matchdayId)).get(ownTeamId) ?? null;
    if (!fixture) return null;
    return fixture.homeTeamId === ownTeamId ? fixture.awayTeamId : fixture.homeTeamId;
  }, [gameState, matchdayId, ownTeamId]);

  // Die Attribut-Bögen fremder Teams streift die kompakte Payload ab (Fog of War) — wie im Host per Bulk-Route nachladen. Schon einmal
  // geholte Bögen dieses Spieltags stehen sofort bereit (Wechsel Vorlauf → Arena ohne Lücke).
  const anfragen = useMemo(
    () => (saveId && saveId !== "loading-save" && gegnerId ? [ownTeamId, gegnerId].map((teamId) => ({ saveId, matchdayId, teamId, requestingTeamId: ownTeamId })) : null),
    [saveId, matchdayId, ownTeamId, gegnerId],
  );
  const [geholt, setGeholt] = useState<{ fuer: typeof anfragen; karte: Map<string, Player["attributeSheetStats"]> } | null>(null);
  useEffect(() => {
    if (!anfragen) return undefined;
    let abgebrochen = false;
    Promise.all(anfragen.map(holeTeamBogen))
      .then((teams) => {
        if (!abgebrochen) setGeholt({ fuer: anfragen, karte: bogenKarte(teams) });
      })
      // Ohne Bögen bleiben nur die Zahlen des Gegners offen; die Arena selbst holt sie noch einmal und meldet den Fehler.
      .catch(() => undefined);
    return () => {
      abgebrochen = true;
    };
  }, [anfragen]);
  const bogen = useMemo(() => (geholt && geholt.fuer === anfragen ? geholt.karte : anfragen ? gemerkteBoegen(anfragen) : null), [geholt, anfragen]);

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

  // Dauert es ungewöhnlich lange, führt ein Knopf weiter; das Laden läuft dabei weiter.
  const [versuch, setVersuch] = useState({ nr: 0, langsam: false });
  const mitKnopf = onErneut != null;
  useEffect(() => {
    if (!mitKnopf) return undefined;
    const timer = window.setTimeout(() => setVersuch((v) => ({ ...v, langsam: true })), LANGSAM_NACH_MS);
    return () => window.clearTimeout(timer);
  }, [mitKnopf, versuch.nr]);

  if (!gegnerId) return null;
  const stoerung: VorraumStoerung | null = !onErneut
    ? null
    : fehler
      ? { text: fehler, fehler: true, onErneut }
      : versuch.langsam
        ? {
            text: "Das Laden dauert länger als sonst.",
            fehler: false,
            onErneut: () => {
              setVersuch((v) => ({ nr: v.nr + 1, langsam: false }));
              onErneut();
            },
          }
        : null;
  return (
    <ArenaVorstellungAusSpielstand
      gameState={gameState}
      teamIds={[ownTeamId, gegnerId]}
      ownTeamId={ownTeamId}
      disciplineId={disciplineId}
      matchdayId={matchdayId}
      attributeSheets={bogen}
      gegnerOffen={bogen == null}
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
      stoerung={stoerung}
    />
  );
}
