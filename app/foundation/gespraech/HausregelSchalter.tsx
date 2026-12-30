"use client";

/**
 * HAUSREGEL BEI KARTEN (Regel `kartenStrafen`): „Klub zahlt“ oder „Spieler zahlt“, je Team. Gilt fuer jede Karte ab jetzt und fuer offene
 * Karten-Gespraeche; alle anderen gebuchten Strafen bleiben. Geschrieben wird allein vom Server (`POST /api/ereignisse/hausregel`).
 */
import { useState } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { kartenStrafenAktivFuer } from "@/lib/resolve/karten-strafen";
import { strafenHausregelVon } from "@/lib/resolve/karten-strafe-buchung";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import "./hausregel.css";

const WAHL = [
  { id: "klub", label: "Klub zahlt", tipp: "Jede Kartenstrafe geht aus der Klubkasse." },
  { id: "spieler", label: "Spieler zahlt", tipp: "Jede Kartenstrafe wird vom Gehalt einbehalten. Die Klubkasse bleibt unberührt." },
] as const;

export default function HausregelSchalter({ teamId: fest }: { teamId?: string | null }) {
  const kontext = useFoundationStateOptional();
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState(false);
  const gameState = kontext?.gameState ?? null;
  const teamId = fest ?? kontext?.activeManagerTeamId ?? null;
  if (!kontext || !gameState || !teamId || !kartenStrafenAktivFuer(gameState)) return null;
  const aktuell = strafenHausregelVon(gameState, teamId);
  const gesperrt = laeuft || kontext.readMeta.readOnly || teamId !== kontext.activeManagerTeamId;

  async function setze(zahler: "klub" | "spieler") {
    if (!kontext || !teamId || zahler === aktuell) return;
    setLaeuft(true);
    setFehler(false);
    try {
      const res = await fetch("/api/ereignisse/hausregel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody({ saveId: kontext.activeSaveId, teamId, zahler, activeManagerTeamId: teamId, source: kontext.readMeta.source }, readFoundationRoomContextFromLocation()),
        ),
      });
      const payload = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (!res.ok || !payload.ok) setFehler(true);
      await kontext.loadSave(kontext.activeSaveId);
    } catch {
      setFehler(true);
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="hausregel" data-testid="hausregel">
      <span data-bc-tip="Gilt für alle Karten, über die du nicht selbst entscheidest: ab jetzt und für offene Gespräche.">Hausregel bei Karten</span>
      <span className="hausregel-wahl" role="radiogroup" aria-label="Hausregel bei Karten">
        {WAHL.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={aktuell === w.id}
            className={aktuell === w.id ? "hausregel-an" : ""}
            onClick={() => void setze(w.id)}
            disabled={gesperrt}
            data-bc-tip={w.tipp}
            data-testid={`hausregel-${w.id}`}
          >
            {w.label}
          </button>
        ))}
      </span>
      {fehler ? <em>Nicht gespeichert. Bitte noch einmal versuchen.</em> : null}
    </div>
  );
}
