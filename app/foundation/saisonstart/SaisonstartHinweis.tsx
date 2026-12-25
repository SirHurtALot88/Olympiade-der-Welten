"use client";

/**
 * SAISONSTART-WAHL (25.12.): der Kasten zu einem offenen Schritt des Saisonstarts, mit Empfehlung, einem Satz Grund und „Empfehlung
 * übernehmen“. Ein Baustein für die Dauerkarten-Karte, die Botschafter-Ansicht und die Arena (dort als Halt vor Spieltag 1).
 */
import { useState } from "react";

import type { ArenaAktionFn } from "@/lib/arena/arena-aktion-typen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { saisonstartEmpfehlung, saisonstartStand, type SaisonstartWahl } from "@/lib/foundation/saisonstart-wahlen";
import type { MarketingAktionFn } from "@/lib/marketing/marketing-aktion-typen";

import "./saisonstart.css";

const TITEL: Record<SaisonstartWahl, string> = { dauerkarten: "Dauerkarten wählen", botschafter: "Markenbotschafter wählen" };

export default function SaisonstartHinweis({
  art,
  gameState,
  teamId,
  onArenaAktion,
  onMarketingAktion,
  onSelbstWaehlen,
}: {
  art: SaisonstartWahl;
  gameState: GameState;
  teamId: string;
  onArenaAktion?: ArenaAktionFn;
  onMarketingAktion?: MarketingAktionFn;
  /** Nur dort, wo die Auswahl nicht auf derselben Seite steht. */
  onSelbstWaehlen?: () => void;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (saisonstartStand(gameState, teamId, art) !== "offen") return null;
  const empfehlung = saisonstartEmpfehlung(gameState, teamId, art);
  if (!empfehlung) return null;
  const kann = empfehlung.art === "dauerkarten" ? Boolean(onArenaAktion) : Boolean(onMarketingAktion);

  async function uebernehmen() {
    if (!empfehlung || laeuft) return;
    setLaeuft(true);
    const r =
      empfehlung.art === "dauerkarten"
        ? await onArenaAktion?.({ aktion: "dauerkarten", stufe: empfehlung.stufe, teamId })
        : await onMarketingAktion?.({ aktion: "aushaengeschild", playerId: empfehlung.playerId });
    setFehler(r && !r.ok ? r.meldung : null);
    setLaeuft(false);
  }

  return (
    <div className="saisonstart-hinweis" data-testid={`saisonstart-${art}`}>
      <div className="saisonstart-kopf">Vor Spieltag 1 · {TITEL[art]}</div>
      <div className="saisonstart-empfehlung">
        Empfehlung: <b>{empfehlung.kurz}</b>
      </div>
      <p>{empfehlung.grund}</p>
      <div className="saisonstart-knoepfe">
        <button type="button" className="is-ja" disabled={!kann || laeuft} onClick={uebernehmen} data-testid={`saisonstart-${art}-uebernehmen`}>
          Empfehlung übernehmen
        </button>
        {onSelbstWaehlen ? (
          <button type="button" onClick={onSelbstWaehlen} data-testid={`saisonstart-${art}-selbst`}>
            Selbst wählen
          </button>
        ) : null}
      </div>
      {fehler ? <p role="status">{fehler}</p> : null}
    </div>
  );
}
