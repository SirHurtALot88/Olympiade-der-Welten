"use client";

/**
 * AUFSCHUB (Teil "gespraech-zwei"): einmal je Versprechen um mehr Zeit bitten. Der Preis steht vor dem Klick da; die Antwort rechnet
 * der Server (`POST /api/ansprache` mit `aufschub`).
 */
import { useState } from "react";

import { inGeschlecht } from "@/lib/contracts/spieler-tisch-texte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { zusageKurz } from "@/lib/ereignisse/zusage-ende";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { darfAufschubBitten } from "@/lib/morale/aufschub-kern";
import { pronomen } from "@/lib/text/pronomen";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import "./aufschub.css";

/** Das offene Versprechen aus einem Gespraech: es steht als eigener Eintrag neben dem Brief. */
export function versprechenAusGespraech(gameState: GameState, brief: EreignisEintrag): string | null {
  const treffer = ereignisEintraege(gameState).find(
    (e) => e.teamId === brief.teamId && e.seasonId === brief.seasonId && e.zusage?.beschwerde && e.zusage.status === "offen" && e.zusage.spielerId === brief.spielerId,
  );
  return treffer?.id ?? null;
}

export default function AufschubKnopf({ eintragId }: { eintragId: string }) {
  const kontext = useFoundationStateOptional();
  const [sicher, setSicher] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [antwort, setAntwort] = useState<{ text: string; gut: boolean } | null>(null);
  const gameState = kontext?.gameState ?? null;
  const teamId = kontext?.activeManagerTeamId ?? null;
  if (!kontext || !gameState || !teamId) return null;
  const eintrag = ereignisEintraege(gameState).find((e) => e.id === eintragId && e.teamId === teamId);
  if (antwort) {
    return (
      <div className={`auf-box ${antwort.gut ? "auf-gut" : "auf-schlecht"}`} data-testid="aufschub-antwort">
        {antwort.text}
      </div>
    );
  }
  if (!eintrag?.zusage || kontext.readMeta.readOnly || darfAufschubBitten(gameState, eintrag)) return null;

  async function bitten() {
    if (!kontext || !teamId || !eintrag) return;
    setLaeuft(true);
    try {
      const res = await fetch("/api/ansprache", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            { saveId: kontext.activeSaveId, teamId, playerId: eintrag.zusage!.spielerId, aufschub: eintrag.id, activeManagerTeamId: teamId, source: kontext.readMeta.source },
            readFoundationRoomContextFromLocation(),
          ),
        ),
      });
      const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; meldung?: string; angenommen?: boolean };
      setAntwort({ text: payload.meldung ?? "Das hat nicht geklappt.", gut: Boolean(res.ok && payload.ok && payload.angenommen) });
      await kontext.loadSave(kontext.activeSaveId);
    } catch {
      setAntwort({ text: "Nicht gespeichert. Bitte noch einmal versuchen.", gut: false });
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="auf-box" data-testid="aufschub">
      <span>
        <b>Deine Zusage wird knapp?</b>
        <small data-testid="aufschub-zusage">Deine Zusage: {zusageKurz(eintrag.zusage)}.</small>
        <small>{inGeschlecht("Einmal darfst du um mehr Zeit bitten. Das kostet etwas Vertrauen. Sagt er Nein, kostet es mehr, und die Frist bleibt.", pronomen(gameState.players.find((p) => p.id === eintrag.spielerId)).key)}</small>
      </span>
      <button type="button" disabled={laeuft} onClick={() => (sicher ? void bitten() : setSicher(true))} data-testid="aufschub-knopf">
        {sicher ? "Wirklich bitten" : "Um Aufschub bitten"}
      </button>
    </div>
  );
}
