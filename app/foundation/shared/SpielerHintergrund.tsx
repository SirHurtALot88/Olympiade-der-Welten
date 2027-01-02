"use client";

import { useEffect, useState } from "react";

import { NamenText } from "@/app/foundation/shared/NamenText";
import { holeSpielerLore, type SpielerLore } from "@/app/foundation/shared/spieler-lore-client";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";

import "./spieler-hintergrund.css";

/**
 * Wer ist das? Eine Zeile zum Spieler und die Geschichte zum Aufklappen, dort wo man kauft und verhandelt. Reine Anzeige:
 * Texte am Spieler dieses Spiels (in der Werkstatt geändert) vor der gemeinsamen Lore, sonst der alte Text am Spieler.
 * Ohne Text bleibt die Stelle leer (kein Kasten).
 */
export function SpielerHintergrund({ playerId }: { playerId: string }) {
  const spieler = useFoundationStateOptional()?.gameState.players.find((p) => p.id === playerId);
  const [geholt, setGeholt] = useState<{ id: string; lore: SpielerLore | null } | null>(null);
  const [offenFuer, setOffenFuer] = useState<string | null>(null);
  useEffect(() => {
    let weg = false;
    void holeSpielerLore(playerId).then((lore) => { if (!weg) setGeholt({ id: playerId, lore }); });
    return () => { weg = true; };
  }, [playerId]);

  // Erst zeigen, wenn die Antwort da ist: sonst springt der Text vom alten auf den neuen.
  if (geholt?.id !== playerId) return null;
  const spruch = (spieler?.lore?.kurz ?? geholt.lore?.spruch)?.trim() || null;
  const geschichte = (spieler?.lore?.text ?? geholt.lore?.geschichte ?? spieler?.flavorDe)?.trim() || null;
  if (!spruch && !geschichte) return null;
  const offen = offenFuer === playerId;

  return (
    <div className="spt-hintergrund" data-testid="spieler-hintergrund">
      {spruch ? <p className="spt-spruch" data-testid="spieler-spruch">{spruch.charAt(0).toUpperCase() + spruch.slice(1)}</p> : null}
      {geschichte ? (
        <>
          <button type="button" className="spt-knopf" aria-expanded={offen} onClick={() => setOffenFuer(offen ? null : playerId)} data-testid="spieler-geschichte-knopf">
            <span aria-hidden="true">{offen ? "▾" : "▸"}</span> Geschichte
          </button>
          {offen ? <div className="spt-geschichte" data-testid="spieler-geschichte"><NamenText text={geschichte} selbstId={playerId} /></div> : null}
        </>
      ) : null}
    </div>
  );
}
