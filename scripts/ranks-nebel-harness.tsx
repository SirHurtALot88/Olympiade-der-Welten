/** HARNESS Sichtpruefung Ranks (14.12., Nebel-Stufenfarbe): die ECHTE `RanksModern` mit dem Spielstand einer KOPIE (daten.json). Aufruf nur ueber aufnahme-ranks-nebel-14-12.mjs. */
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import RanksModern from "@/app/foundation/ranks-v2/RanksModern";
import type { GameState } from "@/lib/data/olyDataTypes";

async function start() {
  const gameState = (await (await fetch("/daten.json")).json()) as GameState;
  const ownTeamId = (gameState as { activeManagerTeamId?: string }).activeManagerTeamId ?? null;
  document.title = "harness-laedt";
  createRoot(document.getElementById("wurzel")!).render(<RanksModern gameState={gameState} ownTeamId={ownTeamId} spieltage={undefined as never} onOpenTeam={() => {}} onOpenPlayer={() => {}} />);
  setTimeout(() => (document.title = "harness-bereit"), 2500);
}
void start();
