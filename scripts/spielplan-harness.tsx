/** HARNESS Sichtpruefung Spielplan (16.12., Aufraeumen): die ECHTE `SpielplanModern` mit dem Spielstand einer KOPIE (daten.json). Aufruf nur ueber aufnahme-spielplan-aufraeumen.mjs. */
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import SpielplanModern from "@/app/foundation/spielplan-modern/SpielplanModern";
import type { GameState } from "@/lib/data/olyDataTypes";

async function start() {
  const gameState = (await (await fetch("/daten.json")).json()) as GameState;
  const ownTeamId = (gameState as { activeManagerTeamId?: string }).activeManagerTeamId ?? null;
  document.title = "harness-laedt";
  createRoot(document.getElementById("wurzel")!).render(<SpielplanModern gameState={gameState} ownTeamId={ownTeamId} saveId={null} onOpenTeam={() => {}} onNavigate={() => {}} />);
  setTimeout(() => (document.title = "harness-bereit"), 2500);
}
void start();
