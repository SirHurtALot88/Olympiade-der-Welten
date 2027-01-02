"use client";

/** „Geld in der Liga“ als Fenster: ein Klick bei Sponsor und im Draft (Chris 24.12.). */
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { GameState } from "@/lib/data/olyDataTypes";
import { TEAM_SEITE_EREIGNIS } from "@/lib/foundation/profil-ruf";

import "./liga-geld.css";

const LigaGeldAnsicht = dynamic(() => import("./LigaGeldAnsicht"), { ssr: false });

export default function LigaGeldKnopf({ gameState, teamId, className = "lgd-knopf" }: { gameState: GameState; teamId: string; className?: string }) {
  const [offen, setOffen] = useState(false);
  useEffect(() => {
    if (!offen) return undefined;
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOffen(false);
    };
    // Ein Klick auf einen Klubnamen öffnet die Teamseite; das Fenster läge sonst davor.
    const zu = () => setOffen(false);
    window.addEventListener("keydown", taste, true);
    window.addEventListener(TEAM_SEITE_EREIGNIS, zu);
    return () => {
      window.removeEventListener("keydown", taste, true);
      window.removeEventListener(TEAM_SEITE_EREIGNIS, zu);
    };
  }, [offen]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOffen(true)} data-testid="liga-geld-oeffnen">
        Geld in der Liga
      </button>
      {offen
        ? createPortal(
            <div className="lgd-schleier" onClick={(e) => e.target === e.currentTarget && setOffen(false)}>
              <div className="lgd-fenster" role="dialog" aria-modal="true" aria-label="Geld in der Liga" data-testid="liga-geld-fenster">
                <button type="button" className="lgd-zu" onClick={() => setOffen(false)} autoFocus>
                  Schließen ✕
                </button>
                <LigaGeldAnsicht gameState={gameState} teamId={teamId} />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
