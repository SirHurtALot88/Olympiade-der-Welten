/** HARNESS Sichtpruefung Spielplan (16.12., Aufraeumen): die ECHTE `SpielplanModern` mit dem Spielstand einer KOPIE (daten.json). Aufruf nur ueber aufnahme-spielplan-aufraeumen.mjs. */
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import SpielplanModern from "@/app/foundation/spielplan-modern/SpielplanModern";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSpieltagsUebersicht } from "@/lib/foundation/season-matchday-fixtures-overview";

async function start() {
  const gameState = (await (await fetch("/daten.json")).json()) as GameState;
  const ownTeamId = (gameState as { activeManagerTeamId?: string }).activeManagerTeamId ?? null;
  document.title = "harness-laedt";
  const weltQ = new URLSearchParams(location.search).get("welt");
  if (weltQ) sessionStorage.setItem("oly-welt-wahl", JSON.stringify({ welt: weltQ, stufe: 1 }));
  // `?gross=1`: nur fuer die Sichtpruefung der grossen Staffel (20.12.): die Staffel-Pods jeder Liga werden zu EINEM Pod mit allen Teams zusammengelegt (Platz = Reihenfolge).
  const gross = new URLSearchParams(location.search).get("gross") === "1";
  const getUebersicht = gross
    ? (id: string) => {
        const u = buildSpieltagsUebersicht(gameState, id, { saveId: null });
        if (!u) return u;
        const rest = u.miniDmPods.filter((p) => p.disciplineId !== "staffel");
        const staffel = u.miniDmPods.filter((p) => p.disciplineId === "staffel");
        const ligen = [...new Set(staffel.map((p) => p.leagueTier))];
        const merged = ligen.map((liga) => {
          const teile = staffel.filter((p) => p.leagueTier === liga);
          const alle = teile.flatMap((p) => p.mitglieder);
          const gespielt = teile.some((p) => p.gespielt);
          return { ...teile[0]!, podId: `${teile[0]!.podId}-gross`, gespielt, mitglieder: alle.map((m, i) => ({ ...m, platz: gespielt ? i + 1 : null, teamPoints: gespielt ? Math.max(0, 4 - Math.floor(i / 4)) : null })) };
        });
        return { ...u, miniDmPods: [...rest, ...merged] };
      }
    : undefined;
  createRoot(document.getElementById("wurzel")!).render(<SpielplanModern gameState={gameState} ownTeamId={ownTeamId} saveId={null} getUebersicht={getUebersicht} onOpenTeam={() => {}} onNavigate={() => {}} />);
  setTimeout(() => (document.title = "harness-bereit"), 2500);
}
void start();
