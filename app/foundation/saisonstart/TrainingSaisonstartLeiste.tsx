"use client";

/**
 * TRAINING IM SAISONSTART (Chris, 01.01.: „das muss mit in den flow zu beginn der season“): Leiste über der Trainingsseite,
 * solange vor Spieltag 1 das Training dran ist. „Training steht“ bestätigt den Stand und führt zurück in den Ablauf.
 */
import { useState } from "react";

import SeitenWeiter from "@/app/foundation/shell/SeitenWeiter";
import type { SaisonstartUebernehmenFn } from "@/app/foundation/saisonstart/SaisonstartSammel";
import type { GameState } from "@/lib/data/olyDataTypes";
import { saisonstartEmpfehlung, trainingSaisonstartLeiste } from "@/lib/foundation/saisonstart-wahlen";

import "./saisonstart.css";

export default function TrainingSaisonstartLeiste({
  gameState,
  teamId,
  kaderSteht,
  onUebernehmen,
  onWeiter,
}: {
  gameState: GameState;
  teamId: string;
  /** Preseason-Woche 3 „Der Kader steht“. */
  kaderSteht: boolean;
  onUebernehmen: SaisonstartUebernehmenFn;
  onWeiter: () => void;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const leiste = trainingSaisonstartLeiste(gameState, teamId, kaderSteht);
  if (!leiste) return null;

  const weiter = async () => {
    if (leiste.offen) {
      const empfehlung = saisonstartEmpfehlung(gameState, teamId, "training");
      if (!empfehlung) return;
      setLaeuft(true);
      setFehler(null);
      const antwort = await onUebernehmen(empfehlung, teamId);
      setLaeuft(false);
      if (!antwort.ok) return setFehler(antwort.meldung || "Das hat nicht geklappt.");
    }
    onWeiter();
  };

  return (
    <div className="saisonstart-leiste" data-testid="training-saisonstart-leiste">
      <div>
        <div className="saisonstart-kopf">Vor Spieltag 1 · Training</div>
        <p>{fehler ?? "Leg fest, wie hart und worauf jeder trainiert. Wo du kein Ziel setzt, wählt deine Assistentin."}</p>
      </div>
      <SeitenWeiter label={laeuft ? "Speichert …" : "Training steht"} title="Training steht, weiter" busy={laeuft} onClick={() => void weiter()} ziel="training-steht" />
    </div>
  );
}
