"use client";

/**
 * Holt Rang und Eignung am Saisonende für das gezeigte Team (`/api/training/saisonende-rang`). Der Browser hat die fremden Werte nicht,
 * deshalb rechnet der Server; der eigene, gerade sichtbare Plan geht mit, damit eine frische Änderung sofort zählt. Je Spielstand-Objekt
 * nur einmal gefragt. Während neu gerechnet wird, bleibt die letzte Antwort desselben Spieltags stehen. Kann der Server gerade nicht
 * rechnen (Spieltagsabschluss läuft), wird ein paar Mal später noch einmal gefragt.
 */
import { useEffect, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { RangAmSaisonende } from "@/lib/training/rang-saisonende";

export type RangSaisonendeStand = { daten: RangAmSaisonende | null; laedt: boolean };

const NOCHMAL_MS = 30_000;
const NOCHMAL_MAX = 4;

const gefragt = new WeakMap<GameState, Map<string, Promise<RangAmSaisonende | null>>>();

function hole(gameState: GameState, saveId: string, teamId: string): Promise<RangAmSaisonende | null> {
  let jeStand = gefragt.get(gameState);
  if (!jeStand) gefragt.set(gameState, (jeStand = new Map()));
  const schluessel = `${saveId}|${teamId}`;
  const da = jeStand.get(schluessel);
  if (da) return da;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const plaene = Object.fromEntries(
    gameState.rosters
      .filter((r) => r.teamId === teamId)
      .map((r) => [r.playerId, { m: spieler.get(r.playerId)?.trainingMode, z: spieler.get(r.playerId)?.trainingsZiel ?? null }]),
  );
  const anfrage = fetch(`/api/training/saisonende-rang?${new URLSearchParams({ saveId, teamId, plaene: JSON.stringify(plaene) })}`, { cache: "no-store" })
    .then(async (antwort) => (antwort.ok ? ((await antwort.json()) as RangAmSaisonende) : null))
    .catch(() => null);
  jeStand.set(schluessel, anfrage);
  // Eine Absage nicht behalten, sonst bliebe die Spalte bis zur nächsten Änderung leer.
  void anfrage.then((daten) => {
    if (!daten) jeStand!.delete(schluessel);
  });
  return anfrage;
}

export function useRangSaisonende(gameState: GameState, saveId: string | null, teamId: string, aktiv: boolean): RangSaisonendeStand {
  const marke = `${saveId}|${teamId}|${gameState.season?.id}|${gameState.matchdayState?.matchdayId}`;
  const [antwort, setAntwort] = useState<{ marke: string; daten: RangAmSaisonende | null; stand: GameState } | null>(null);

  useEffect(() => {
    if (!aktiv || !saveId || typeof fetch !== "function") return;
    let verworfen = false;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const frage = (versuch: number) =>
      void hole(gameState, saveId, teamId).then((daten) => {
        if (verworfen) return;
        setAntwort((alt) => ({ marke, daten: daten ?? (alt?.marke === marke ? alt.daten : null), stand: gameState }));
        if (!daten && versuch < NOCHMAL_MAX) uhr = setTimeout(() => frage(versuch + 1), NOCHMAL_MS);
      });
    frage(0);
    return () => {
      verworfen = true;
      clearTimeout(uhr);
    };
  }, [aktiv, gameState, saveId, teamId, marke]);

  const passend = antwort?.marke === marke ? antwort : null;
  return { daten: passend?.daten ?? null, laedt: aktiv && Boolean(saveId) && passend?.stand !== gameState };
}
