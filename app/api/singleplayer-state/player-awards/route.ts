export const dynamic = "force-dynamic";

import { mitEhemaligen } from "@/lib/alter/ehemalige";
import { NextResponse } from "next/server";

import { awardsZahlenVerdeckt } from "@/lib/foundation/spielerprofil-awards-sicht";
import { baueAwardsReiterModell, berechneAwardsSaisonStand, type AwardsSaisonStand } from "@/lib/foundation/spielerprofil-awards-modell";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/**
 * Reiter „Awards“ im Spielerprofil, gerechnet auf dem VOLLSTAENDIGEN Spielstand: die Raenge ohne Podest, der Saisonrueckblick und die
 * Vergleichswerte der Vorsaison stehen nur dort (die Kurzfassung im Browser traegt sie nicht). Wird erst beim Oeffnen des Reiters geholt.
 *
 * Der teure Teil (Rangfolgen der laufenden Saison) ist fuer alle Spieler gleich und wird je Spielstand-Fassung einmal gerechnet.
 * `teamId` = Team des anfragenden Managers (Mehrspieler): ohne Server-Session das einzige Signal, wer fragt; davon haengt ab, welche
 * Zahlen fremder Spieler verdeckt bleiben (wie bei `player-discipline-ranks`).
 */
const saisonStaende = new Map<string, AwardsSaisonStand>();
const MERKEN_HOECHSTENS = 3;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim();
  const playerId = searchParams.get("playerId")?.trim();
  const teamId = searchParams.get("teamId")?.trim() || null;

  if (!saveId || !playerId) {
    return NextResponse.json({ ok: false, error: "saveId and playerId are required." }, { status: 400 });
  }
  const save = createPersistenceService().getSaveById(saveId);
  if (!save) {
    return NextResponse.json({ ok: false, error: `Save ${saveId} not found.` }, { status: 404 });
  }
  if (!mitEhemaligen(save.gameState).players.some((entry) => entry.id === playerId)) {
    return NextResponse.json({ ok: false, error: `Player ${playerId} not found.` }, { status: 404 });
  }

  const key = `${saveId}|${save.updatedAt}`;
  let saisonStand = saisonStaende.get(key);
  if (!saisonStand) {
    saisonStand = berechneAwardsSaisonStand(save.gameState, saveId);
    saisonStaende.set(key, saisonStand);
    while (saisonStaende.size > MERKEN_HOECHSTENS) saisonStaende.delete(saisonStaende.keys().next().value!);
  }

  const verdeckt = awardsZahlenVerdeckt({ gameState: save.gameState, playerId, requestingTeamId: teamId });
  const modell = baueAwardsReiterModell(save.gameState, playerId, { saveId, betrachterTeamId: teamId, verdeckt, saisonStand });
  return NextResponse.json({ ok: true, modell });
}
