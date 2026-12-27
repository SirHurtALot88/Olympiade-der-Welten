"use client";

/** Schreibwege der Winterpause: die vorhandenen Routen, immer mit Raum-Angaben (Mehrspieler) und einer lesbaren Meldung. */
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

export type WinterAntwort = { ok: boolean; meldung: string; daten: Record<string, unknown> };

export async function winterPost(
  pfad: "/api/winterpause" | "/api/transfermarkt/angebote" | "/api/transfermarkt/abschluss" | "/api/contracts/renewal",
  basis: { saveId: string; teamId: string; source: string },
  inhalt: Record<string, unknown>,
): Promise<WinterAntwort> {
  try {
    const antwort = await fetch(pfad, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        withRoomContextBody(
          { saveId: basis.saveId, teamId: basis.teamId, activeManagerTeamId: basis.teamId, source: basis.source, ...inhalt },
          readFoundationRoomContextFromLocation(),
        ),
      ),
    });
    const daten = (await antwort.json().catch(() => ({}))) as Record<string, unknown>;
    const ok = antwort.ok && daten.success !== false && daten.ok !== false;
    const grund = typeof daten.error === "string" ? daten.error : null;
    const meldung = ok ? "" : typeof daten.meldung === "string" ? daten.meldung : grund ? angebotGrundText(grund) || "Das hat nicht geklappt." : "Das hat nicht geklappt.";
    return { ok, meldung, daten };
  } catch {
    return { ok: false, meldung: "Keine Verbindung zum Server.", daten: {} };
  }
}
