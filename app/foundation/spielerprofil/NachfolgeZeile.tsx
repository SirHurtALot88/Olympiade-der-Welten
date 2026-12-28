"use client";

import type { NachfolgeVerweise } from "@/lib/alter/ehemalige";
import "./nachfolge-zeile.css";

/** NACHFOLGER (Teil `nachfolger`): „Nachfolger von …“ in der neuen Akte, der Verweis zurück in der alten. */
export function NachfolgeZeile({ nachfolge, onOpenPlayer }: { nachfolge?: NachfolgeVerweise | null; onOpenPlayer?: (playerId: string) => void }) {
  if (!nachfolge) return null;
  const verweis = (ziel: { playerId: string; name: string }) => (
    <button type="button" disabled={!onOpenPlayer} onClick={() => onOpenPlayer?.(ziel.playerId)} data-testid="spielerprofil-nachfolge-verweis">
      {ziel.name}
    </button>
  );
  return (
    <div className="spr-nachfolge" data-testid="spielerprofil-nachfolge">
      {nachfolge.karriereEnde ? (
        <span>
          Karriereende nach Saison {nachfolge.karriereEnde.saison} mit {nachfolge.karriereEnde.alter} Jahren
        </span>
      ) : null}
      {nachfolge.vorgaenger ? <span>Nachfolger von {verweis(nachfolge.vorgaenger)}</span> : null}
      {nachfolge.nachfolger ? <span>Nachfolger: {verweis(nachfolge.nachfolger)}</span> : null}
    </div>
  );
}
