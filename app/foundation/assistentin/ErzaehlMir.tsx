"use client";

/**
 * „Erzähl mir …“ (27.12.): Fuß der Assistentin-Karte mit drei Knöpfen; die Geschichte kommt erst beim Anklicken vom Server
 * und steht in einem eigenen Fenster. Namen sind unterstrichen und öffnen das Profil.
 */
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { RUECKBLICK_AUSWAHL, type Rueckblick, type RueckblickAuswahl, type RueckblickStueck } from "@/lib/assistent/rueckblick/typen";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import { withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { formatRoomWriteErrorCode } from "@/lib/room/parse-room-write-context";

import "./erzaehl-mir.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

type Eigenschaften = {
  gameState: GameState;
  teamId: string;
  saveId: string;
  roomContext: unknown;
  onSpieler: (playerId: string) => void;
  onTeam: (teamId: string) => void;
};

type Fenster = { auswahl: RueckblickAuswahl; rueckblick: Rueckblick | null; fehler: string | null };

export function ErzaehlMir(props: Eigenschaften) {
  const [fenster, setFenster] = useState<Fenster | null>(null);
  const offen = fenster != null;
  const schliesse = useCallback(() => setFenster(null), []);

  useEffect(() => {
    if (!offen) return;
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      schliesse();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [offen, schliesse]);

  async function erzaehle(auswahl: RueckblickAuswahl) {
    setFenster({ auswahl, rueckblick: null, fehler: null });
    // Nur die Antwort der zuletzt gewählten Auswahl zählt; ein geschlossenes Fenster bleibt zu.
    const setze = (teil: Partial<Fenster>) => setFenster((f) => (f?.auswahl === auswahl ? { ...f, ...teil } : f));
    try {
      const body = withRoomContextBody(
        { saveId: props.saveId, teamId: props.teamId, auswahl, activeManagerTeamId: props.teamId, controlMode: "manual" as const },
        props.roomContext as Parameters<typeof withRoomContextBody>[1],
      );
      const response = await fetch("/api/assistent/rueckblick", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        setze({ fehler: formatRoomWriteErrorCode(payload.error) ?? "Ich komme gerade nicht an die Aufzeichnungen." });
        return;
      }
      setze({ rueckblick: payload.rueckblick as Rueckblick });
    } catch {
      setze({ fehler: "Ich komme gerade nicht an die Aufzeichnungen." });
    }
  }

  const stueck = (s: RueckblickStueck, i: number) =>
    typeof s === "string" ? (
      <span key={i}>{s}</span>
    ) : (
      <button
        key={i}
        type="button"
        className="erz-name"
        onClick={() => {
          schliesse();
          if (s.art === "spieler") props.onSpieler(s.id);
          else props.onTeam(s.id);
        }}
      >
        {s.name}
      </button>
    );

  function bild(playerId?: string, teamId?: string) {
    const player = playerId ? props.gameState.players.find((p) => p.id === playerId) : null;
    const team = !player && teamId ? props.gameState.teams.find((t) => t.teamId === teamId) : null;
    const modell = player ? getPlayerPortraitMediaModel(player) : team ? getTeamLogoModel(team) : null;
    const grafik = <OptimizedMediaImage className={`erz-bild${team ? " erz-wappen" : ""}`} src={modell?.src} alt="" fallbackLabel={modell?.initials ?? "?"} />;
    if (player) return <SpielerLink id={player.id} als="span" className="durch-link">{grafik}</SpielerLink>;
    return <TeamLink id={team?.teamId} als="span" className="durch-link">{grafik}</TeamLink>;
  }

  const portrait = assistentinPortrait(props.gameState);
  const rueckblick = fenster?.rueckblick;

  return (
    <div className="erz-fuss" data-testid="erzaehl-mir">
      <b>Erzähl mir …</b>
      <div className="erz-knoepfe">
        {RUECKBLICK_AUSWAHL.map((a) => (
          <button key={a.id} type="button" data-testid={`erzaehl-${a.id}`} onClick={() => void erzaehle(a.id)}>
            {a.label}
          </button>
        ))}
      </div>
      {fenster && typeof document !== "undefined"
        ? createPortal(
            <div className="erz-schleier" onClick={schliesse}>
              <div className="erz-fenster" role="dialog" aria-modal="true" aria-label="Deine Assistentin erzählt" data-testid="erzaehl-fenster" onClick={(e) => e.stopPropagation()}>
                <header>
                  <h2>{rueckblick?.titel ?? "Einen Moment …"}</h2>
                  <nav>
                    {RUECKBLICK_AUSWAHL.map((a) => (
                      <button key={a.id} type="button" className={a.id === fenster.auswahl ? "an" : ""} aria-pressed={a.id === fenster.auswahl} onClick={() => void erzaehle(a.id)}>
                        {a.label}
                      </button>
                    ))}
                  </nav>
                  <button type="button" className="erz-zu" aria-label="Schließen" autoFocus onClick={schliesse}>
                    ✕
                  </button>
                </header>
                <div className="erz-bogen">
                  {portrait ? <OptimizedMediaImage className="erz-portrait" src={portrait} alt="" fallbackLabel="A" loading="eager" /> : null}
                  <p data-testid="erzaehl-bogen">{fenster.fehler ?? (rueckblick ? rueckblick.bogen.stuecke.map(stueck) : "Ich blättere kurz nach.")}</p>
                </div>
                {rueckblick && rueckblick.punkte.length > 0 ? (
                  <ul>
                    {rueckblick.punkte.map((p, i) => (
                      <li key={i} className={`erz-${p.bereich}`} title={p.hinweis}>
                        {bild(p.playerId, p.teamId)}
                        <div>
                          <small>{p.marke}</small>
                          <span>{p.stuecke.map(stueck)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
