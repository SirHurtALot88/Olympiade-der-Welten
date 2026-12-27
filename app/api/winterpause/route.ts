export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { neuerKvCache } from "@/lib/ai/kaeufer-verfuegbarkeit";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import type { GameState } from "@/lib/data/olyDataTypes";
import { merkeWinterZeilen, setzeWinterRuht, type WinterWoche } from "@/lib/foundation/saison-woche/winterpause-brett";
import { angeboteAnVerkaeufer } from "@/lib/market/angebot-lesen";
import { antwortDerVerkaeuferKi, antworteAlsVerkaeufer } from "@/lib/market/angebot-vorgang";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { kalenderFuer } from "@/lib/season/saison-kalender";

type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: "merken" | "ruht" | "wach" | "ki";
  playerId?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/** „Die KI soll das machen“: die offenen Anfragen für eigene Spieler so beantworten, wie es ein KI-Klub täte. Gekauft und verlängert wird nichts. */
function antworteWieDieKi(gameState: GameState, saveId: string, teamId: string): GameState {
  let stand = gameState;
  const kvCache = neuerKvCache(stand);
  for (const angebot of angeboteAnVerkaeufer(gameState, teamId)) {
    if (angebot.status !== "offen") continue;
    const antwort = antwortDerVerkaeuferKi(stand, angebot, saveId, kvCache);
    const ergebnis = antworteAlsVerkaeufer(
      stand,
      teamId,
      angebot.id,
      antwort.status === "angenommen"
        ? { art: "annehmen" }
        : antwort.status === "gegenforderung" && antwort.gegenBetrag != null && antwort.gegenBetrag > angebot.betrag
          ? { art: "gegenfordern", betrag: antwort.gegenBetrag }
          : { art: "ablehnen" },
    );
    if (ergebnis.ok) stand = ergebnis.gameState;
  }
  return stand;
}

/**
 * Winterpause (P5): Bahnen merken, zurückstellen, Anfragen an die KI geben. Käufe, Verkäufe und Verträge laufen NICHT hier,
 * sondern über die vorhandenen Wege (`/api/transfermarkt/angebote`, `/api/contracts/renewal`). Schreibweg wie `/api/kalender/fertig`.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    const aktion = body.aktion;
    if (!saveId || !teamId || !aktion || !["merken", "ruht", "wach", "ki"].includes(aktion) || ((aktion === "ruht" || aktion === "wach") && !playerId)) {
      return NextResponse.json({ ok: false, reason: "missing_fields", meldung: "Angaben fehlen." }, { status: 400 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "winterpause",
      source: "sqlite",
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ ok: false, reason: writeAuth.reason, meldung: "Dieses Team gehört dir nicht." }, { status: writeAuth.status });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found", meldung: "Spielstand nicht gefunden." }, { status: 404 });
    const kalender = kalenderFuer(save.gameState);
    if (!kalender || kalender.aktuell.art !== "winterpause") {
      return NextResponse.json({ ok: false, reason: "keine_winterpause", meldung: "Gerade ist keine Winterpause." }, { status: 409 });
    }
    const woche = kalender.aktuell.imBlock as WinterWoche;

    let stand = merkeWinterZeilen(save.gameState, teamId, woche);
    if (aktion === "ruht" || aktion === "wach") stand = setzeWinterRuht(stand, teamId, playerId, aktion === "ruht", woche);
    if (aktion === "ki") stand = antworteWieDieKi(stand, saveId, teamId);
    persistence.saveSingleplayerState(saveId, stand, { status: save.status });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "winterpause",
      eventType: "save_updated",
      affectedViews: ["home", "market", "inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true, reason: null });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "winterpause_failed", meldung: "Das hat nicht geklappt." }, { status: 500 });
  }
}
