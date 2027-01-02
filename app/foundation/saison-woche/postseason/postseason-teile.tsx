"use client";

/** Gemeinsame Bausteine der drei Postseason-Seiten: Schreibweg, Gesicht, Logo. */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import "./postseason.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export type Antwort = { ok: boolean; status: number; daten: Record<string, unknown> };

/** POST mit dem Kontext des Raums und dem eigenen Team; Netzfehler kommen als `ok: false` zurück. */
export async function sendePostseason(kontext: WochenSeitenProps, url: string, body: Record<string, unknown>): Promise<Antwort> {
  try {
    const antwort = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        withRoomContextBody(
          { saveId: kontext.saveId, teamId: kontext.teamId, activeManagerTeamId: kontext.teamId, source: kontext.source, ...body },
          readFoundationRoomContextFromLocation(),
        ),
      ),
    });
    const daten = (await antwort.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: antwort.ok && daten.success !== false, status: antwort.status, daten };
  } catch {
    return { ok: false, status: 0, daten: { error: "keine_verbindung" } };
  }
}

export function Logo({ url, className = "", teamId }: { url: string; className?: string; teamId?: string | null }) {
  return (
    <TeamLink id={teamId} als="span" className="durch-link">
      <OptimizedMediaImage className={`dpo-logo ${className}`} src={url} alt="" fallbackLabel="?" loading="eager" />
    </TeamLink>
  );
}

export function Gesicht({ url, name, className = "", playerId }: { url: string | null; name: string; className?: string; playerId?: string | null }) {
  return (
    <SpielerLink id={playerId} als="span" className="durch-link">
      <OptimizedMediaImage className={`dpo-gesicht ${className}`} src={url ?? ""} alt={name} title={name} fallbackLabel={name.slice(0, 2)} loading="eager" />
    </SpielerLink>
  );
}
