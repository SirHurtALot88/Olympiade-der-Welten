/** HARNESS Sichtprüfung Support in der Spielerakte (16.12.): der ECHTE `TabKarriere` mit Beispieldaten (Support-Werte wie vom TDM-Motor), ohne Spielstand. Aufruf nur über aufnahme-profil-support-16-12.mjs. */
import { createRoot } from "react-dom/client";
import { TabKarriere } from "@/app/foundation/spielerprofil/TabKarriere";

const q = new URLSearchParams(location.search);
const ohne = q.get("ohne") === "1";
const zeile = (n: number, team: string, pp: number, rang: number, aktiv = false) => ({
  seasonId: `s${n}`, seasonName: `Saison ${n}`, teamName: team, teamCode: team.slice(0, 3).toUpperCase(), leagueTier: 1, isActiveSeason: aktiv,
  appearances: 14 + n, pps: pp, totalPoints: pp, ppsRank: rang, marketValue: 4.2 + n * 0.6, salary: 1.1 + n * 0.2,
});
const support = ohne ? null : {
  saison: { hilfen: 9, hilfenBekommen: 2, hochgezogen: 0, angeschoben: 0, opferSek: 0, heilungen: 6, geheilt: 143.4, abgefangen: 3, abgefangenSchaden: 28.6 },
  karriere: { hilfen: 31, hilfenBekommen: 11, hochgezogen: 4, angeschoben: 3, opferSek: 6.8, heilungen: 17, geheilt: 412.7, abgefangen: 7, abgefangenSchaden: 69.3 },
};
const data = {
  historyRows: [zeile(1, "Eisenfaust", 61.2, 14), zeile(2, "Eisenfaust", 66.8, 9), zeile(3, "Sturmwacht", 70.1, 6, true)],
  flavorDe: "Seraph-11 wacht über die Linie. Wo andere zuschlagen, hält sie die anderen am Leben.",
  seasonAwards: [{ seasonId: "s2", awardId: "a1", icon: "★", label: "Hilfsbereitester Spieler", seasonName: "Saison 2", value: 12 }],
  transferHistory: [{ id: "t1", transferType: "buy", seasonLabel: "Saison 3", toTeamName: "Sturmwacht", fromTeamName: "Eisenfaust", fee: 5.1 }],
  support,
};

createRoot(document.getElementById("wurzel")!).render(
  <div className="bc spr" style={{ height: "100vh", display: "flex", padding: "1vh 1vw", boxSizing: "border-box" }}>
    <TabKarriere data={data as never} />
  </div>,
);
document.title = "harness-bereit";
