/** HARNESS Sichtprüfung Karten und Sperren in der Spielerakte (16.12.): der ECHTE `TabKarriere` mit Beispieldaten (Karten wie vom Kartenkonto gelesen), ohne Spielstand. Aufruf nur über aufnahme-profil-karten-16-12.mjs. */
import { createRoot } from "react-dom/client";
import { TabKarriere } from "@/app/foundation/spielerprofil/TabKarriere";

const q = new URLSearchParams(location.search);
const ohne = q.get("ohne") === "1";
const zeile = (n: number, team: string, pp: number, rang: number, aktiv = false) => ({
  seasonId: `s${n}`, seasonName: `Saison ${n}`, teamName: team, teamCode: team.slice(0, 3).toUpperCase(), leagueTier: 1, isActiveSeason: aktiv,
  appearances: 14 + n, pps: pp, totalPoints: pp, ppsRank: rang, marketValue: 4.2 + n * 0.6, salary: 1.1 + n * 0.2,
});
const karten = ohne ? null : {
  saison: { gelb: 3, zeit: 1, rot: 1 },
  karriere: { gelb: 8, zeit: 2, rot: 2 },
  gelbOffen: 4,
  sperren: 3,
  gesperrtNaechster: true,
};
const data = {
  historyRows: [zeile(1, "Eisenfaust", 61.2, 14), zeile(2, "Eisenfaust", 66.8, 9), zeile(3, "Sturmwacht", 70.1, 6, true)],
  flavorDe: "Grimmbart tritt, wo es wehtut. Der Schiri kennt seinen Namen.",
  seasonAwards: [],
  transferHistory: [{ id: "t1", transferType: "buy", seasonLabel: "Saison 3", toTeamName: "Sturmwacht", fromTeamName: "Eisenfaust", fee: 5.1 }],
  support: null,
  karten,
};

createRoot(document.getElementById("wurzel")!).render(
  <div className="bc spr" style={{ height: "100vh", display: "flex", padding: "1vh 1vw", boxSizing: "border-box" }}>
    <TabKarriere data={data as never} />
  </div>,
);
document.title = "harness-bereit";
