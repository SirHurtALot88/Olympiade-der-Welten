"use client";

import { uebernimmServerVersion } from "@/lib/foundation/server-version";
import { useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { behandlungsAngebot, setzeLeidenBehandlung } from "@/lib/leiden/leiden-angebot";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

const geld = (w: number) => `${w.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;
const tage = (n: number) => `${n} ${n === 1 ? "Spieltag" : "Spieltage"}`;

const FEHLER: Record<string, string> = {
  kein_platz: "Alle passenden Behandlungsplätze sind belegt.",
  kein_gebaeude: "Dafür fehlt das passende Gebäude.",
  kasse: "Die Kasse reicht nicht.",
  regel_aus: "In diesem Spielstand läuft die Behandlung von selbst.",
};

/**
 * Preis, Dauer und Wirkung VOR der Entscheidung, dazu der Knopf. Nur für den eigenen Kader und nur mit der Regel `leidenBehandlung`.
 * Schreibweg: `/api/leiden/behandlung`; die Anzeige springt sofort um, der Server liefert die neue `saveVersion`.
 */
export function LeidenBehandlungKasten({ gameState, teamId, playerId, leidenId }: { gameState: GameState; teamId: string; playerId: string; leidenId: string }) {
  const kontext = useFoundationStateOptional();
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const player = gameState.players.find((p) => p.id === playerId);
  const l = player?.leiden?.find((x) => x.id === leidenId);
  const angebot = player && l ? behandlungsAngebot(gameState, teamId, player, l) : null;
  if (!player || !l || !angebot) return null;

  const an = !angebot.gewaehlt;
  const gesperrt = an && angebot.sperre != null;
  const saveId = kontext?.activeSaveId ?? null;

  async function umschalten() {
    if (!kontext || !saveId) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/leiden/behandlung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomContextBody({ saveId, teamId, playerId, leidenId, an, activeManagerTeamId: teamId }, readFoundationRoomContextFromLocation())),
      });
      const payload = await antwort.json().catch(() => ({}));
      if (!antwort.ok || !payload.success) {
        setMeldung(FEHLER[payload.error as string] ?? "Nicht gespeichert. Bitte Seite neu laden.");
        return;
      }
      kontext.setGameState((aktuell) => {
        const ergebnis = setzeLeidenBehandlung(aktuell, teamId, playerId, leidenId, an);
        const naechster = ergebnis.ok ? ergebnis.gameState : aktuell;
        return { ...naechster, saveVersion: uebernimmServerVersion(naechster.saveVersion, payload.saveVersion) };
      });
    } catch {
      setMeldung("Nicht gespeichert. Bitte noch einmal versuchen.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="leiden-kur" data-testid={`leiden-behandlung-${leidenId}`}>
      <dl className="leiden-kur__werte">
        <div>
          <dt>Preis</dt>
          <dd>{angebot.preisJeSpieltag != null ? geld(angebot.preisJeSpieltag) : "–"}</dd>
          <small>{angebot.kostenGesamt != null ? `je Spieltag, rund ${geld(angebot.kostenGesamt)}` : "je Spieltag"}</small>
        </div>
        <div>
          <dt>Dauer</dt>
          <dd>{angebot.spieltageMit != null ? tage(angebot.spieltageMit) : "–"}</dd>
          <small>{angebot.spieltageOhne != null ? `ohne: ${tage(angebot.spieltageOhne)}` : "ohne: heilt nur halb"}</small>
        </div>
        <div>
          <dt>Wirkung</dt>
          <dd>{l.stufe > 1 ? "Wird milder" : "Heilt aus"}</dd>
          <small>{angebot.ort ?? "kein Platz"}</small>
        </div>
      </dl>
      <div className="leiden-kur__fuss">
        <button type="button" className={an ? "" : "is-an"} disabled={laeuft || gesperrt || !saveId} onClick={() => void umschalten()}>
          {an ? "Behandeln" : "Behandlung beenden"}
        </button>
        {meldung ? <p>{meldung}</p> : angebot.sperrText ? <p>{angebot.sperrText}</p> : angebot.laeuft ? <p>Läuft. Gezahlt wird je Spieltag.</p> : null}
      </div>
    </div>
  );
}
