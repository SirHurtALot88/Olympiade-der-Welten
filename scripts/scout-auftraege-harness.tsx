/** HARNESS Sichtprüfung Scouting-Aufträge (13.12.): die ECHTE Seite `ScoutAuftraegeSeite` mit echtem Spielstand-Abbild, ohne Schale. Aufruf nur über aufnahme-scout-auftraege-13-12.mjs. */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import ScoutAuftraegeSeite from "@/app/foundation/scouting-auftraege/ScoutAuftraegeSeite";
import type { GameState } from "@/lib/data/olyDataTypes";

const q = new URLSearchParams(location.search);
const variante = q.get("daten") || "echt";

function Wurzel() {
  const [stand, setStand] = useState<{ gameState: GameState; teamId: string } | null>(null);
  const [gs, setGs] = useState<GameState | null>(null);
  useEffect(() => {
    fetch(`/_daten/${variante}.json`).then((r) => r.json()).then((d) => { setStand(d); setGs(d.gameState); document.title = "harness-bereit"; });
  }, []);
  if (!stand || !gs) return <div style={{ color: "#fff", padding: 20 }}>lädt …</div>;
  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", padding: "8px" }} data-test-wurzel>
      <ScoutAuftraegeSeite
        gameState={gs}
        teamId={stand.teamId}
        teamName={gs.teams.find((t) => t.teamId === stand.teamId)?.name ?? stand.teamId}
        kannSchreiben
        onAendern={(f) => setGs((alt) => (alt ? f(alt) : alt))}
        onOpenMarket={() => undefined}
        onOpenFacilities={() => undefined}
        onOpenPlayer={() => undefined}
      />
    </div>
  );
}
createRoot(document.getElementById("wurzel")!).render(<Wurzel />);
