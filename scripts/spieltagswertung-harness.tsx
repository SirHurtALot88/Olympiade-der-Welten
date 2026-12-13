/** HARNESS Sichtprüfung Spieltagswertung (13.12.): rendert die ECHTE Komponente mit gebuchten Ergebnissen einer Spielstand-KOPIE. Aufruf nur über aufnahme-spieltagswertung-13-12.mjs. */
import { createRoot } from "react-dom/client";
import DisciplineStageSpieltagswertung from "@/app/foundation/discipline-stage/DisciplineStageSpieltagswertung";

const daten = await (await fetch("/daten.json")).json();
const q = new URLSearchParams(location.search);
createRoot(document.getElementById("wurzel")!).render(
  <div style={{ padding: 24 }}>
    <DisciplineStageSpieltagswertung
      teamResults={daten.teamResults}
      standings={daten.standings}
      d1={daten.d1}
      d2={daten.d2}
      d1Revealed
      d2Revealed
      teamMetaById={new Map(daten.teamMeta)}
      ownTeamId={daten.ownTeamId}
      leagueByTeam={new Map(Object.entries(daten.liga)) as never}
      anfangsAnsicht={q.get("a") === "begegnungen" ? "begegnungen" : "wertung"}
    />
  </div>,
);
document.title = "harness-bereit";
