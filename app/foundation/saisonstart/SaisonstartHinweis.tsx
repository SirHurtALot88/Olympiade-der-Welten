"use client";

/**
 * SAISONSTART-WAHL (25.12.): der Kasten zu einer offenen Wahl direkt auf ihrer Seite (Dauerkarten-Karte, Botschafter-Ansicht), mit
 * Empfehlung, einem Satz Grund und „Empfehlung übernehmen“. Die Sammelschritte stehen in `SaisonstartSammel.tsx`.
 */
import { useState } from "react";

import type { ArenaAktionFn } from "@/lib/arena/arena-aktion-typen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { saisonstartEmpfehlung, saisonstartStand } from "@/lib/foundation/saisonstart-wahlen";
import type { MarketingAktionFn } from "@/lib/marketing/marketing-aktion-typen";
import { sponsorZielMitBotschafter } from "@/lib/sponsors/sponsor-topf-buchung";

import "./saisonstart.css";

const TITEL = { dauerkarten: "Dauerkarten wählen", botschafter: "Markenbotschafter wählen" } as const;

export default function SaisonstartHinweis({
  art,
  gameState,
  teamId,
  onArenaAktion,
  onMarketingAktion,
}: {
  art: keyof typeof TITEL;
  gameState: GameState;
  teamId: string;
  onArenaAktion?: ArenaAktionFn;
  onMarketingAktion?: MarketingAktionFn;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (saisonstartStand(gameState, teamId, art) !== "offen") return null;
  const empfehlung = saisonstartEmpfehlung(gameState, teamId, art);
  if (!empfehlung || (empfehlung.art !== "dauerkarten" && empfehlung.art !== "botschafter")) return null;
  const kann = empfehlung.art === "dauerkarten" ? Boolean(onArenaAktion) : Boolean(onMarketingAktion);
  const ziel = empfehlung.art === "botschafter" ? sponsorZielMitBotschafter(gameState, teamId, empfehlung.playerId) : null;

  async function uebernehmen() {
    if (!empfehlung || laeuft || (empfehlung.art !== "dauerkarten" && empfehlung.art !== "botschafter")) return;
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
      {ziel && ziel.dann !== ziel.jetzt ? (
        <p data-testid="saisonstart-sponsorziel">
          Dein Sponsorziel heißt dann <b>Platz {ziel.dann} oder besser</b> unter allen Spielern deiner Liga nach PP (bisher Platz {ziel.jetzt}).
        </p>
      ) : null}
      <div className="saisonstart-knoepfe">
        <button type="button" className="is-ja" disabled={!kann || laeuft} onClick={uebernehmen} data-testid={`saisonstart-${art}-uebernehmen`}>
          Empfehlung übernehmen
        </button>
      </div>
      {fehler ? <p role="status">{fehler}</p> : null}
    </div>
  );
}
