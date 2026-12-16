/**
 * HARNESS Sichtprüfung „Arena ohne Motor-Spiel im HUD-Rahmen“ (16.12.): die ECHTE `ArenaVollflaecheBuehne` (ohneMotor), `ArenaRegieleiste`
 * und `ArenaBrueckeAnsicht` mit Beispieldaten. ?v=duell | pod  &e=1 (Spiel gewertet). Aufruf nur über aufnahme-bruecke-16-12.mjs.
 */
import { createRoot } from "react-dom/client";
import ArenaVollflaecheBuehne from "@/app/foundation/battle-arena/ArenaVollflaecheBuehne";
import ArenaRegieleiste from "@/app/foundation/battle-arena/ArenaRegieleiste";
import ArenaBrueckeAnsicht from "@/app/foundation/battle-arena/ArenaBrueckeAnsicht";
import { SpielendeWeiterKnopf } from "@/app/foundation/battle-arena/ArenaSpielende";
import type { DisciplineTeamResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";

const q = new URLSearchParams(location.search);
const pod = q.get("v") === "pod";
const ende = q.get("e") === "1";
const disziplin = q.get("d") ?? (pod ? "staffel" : "football");
const NAMEN: Record<string, string> = { football: "Football", staffel: "Staffel", wettessen: "Wettessen" };
const TEAMS = [["M-M", "Moloch Maulwürfe"], ["B-B", "Blutbad Bären"], ["A-A", "Aschen Adler"], ["B-P", "Bleiche Paladine"]];
const SPIELER = ["Camille", "Alyssa", "Rahel", "Brunhild", "Torvald", "Isolde"];
const zeile = (i: number, platz: number): DisciplineTeamResolvePreview =>
  ({
    teamId: TEAMS[i][0], teamName: TEAMS[i][1], disciplineId: disziplin, teamPoints: pod ? [3, 2, 1, 0][platz - 1] : i === 0 ? 3 : 0,
    ergebnisNormiert: pod ? null : i === 0 ? [7, 4] : [4, 7], duellSeiten: null, opponentTeamId: pod ? null : TEAMS[i === 0 ? 1 : 0][0],
    miniDmPod: pod ? { podId: "p", platz: platz as 1, teamIds: TEAMS.map((t) => t[0]) as unknown as [string, string, string, string], wert: 6 } : null,
    entries: SPIELER.map((n, k) => ({ playerId: `${i}-${k}`, activePlayerId: null, playerName: `${n} ${TEAMS[i][0]}`, slotIndex: k, baseValue: 50, fatigueAdjustedValue: 50,
      captainBonus: 0, finalPlayerScore: 50, pointsAwarded: Math.round((12 - k * 1.3 - i * 0.7) * 10) / 10, isCaptain: k === 0, warnings: [] })),
  }) as unknown as DisciplineTeamResolvePreview;
const zeilen = pod ? [zeile(0, 2), zeile(1, 1), zeile(2, 3), zeile(3, 4)] : [zeile(0, 1), zeile(1, 2)];
const regie = {
  spieltagText: "Spieltag 5", ligaText: "Liga 2",
  schritte: [
    { id: "d1", label: "Disziplin 1", disziplinName: "Football", status: ende ? "erledigt" : "aktuell" },
    { id: "d2", label: "Disziplin 2", disziplinName: "Staffel", status: "offen" },
    { id: "w", label: "Wertung", disziplinName: null, status: "offen" },
  ],
  mitspieler: [], eigenesTeamName: "Moloch Maulwürfe",
} as never;
const weiter = { label: "Disziplin 2 · Staffel", gesperrt: false, mitspieler: null, onBereit: null, onWeiter: () => {} } as never;
createRoot(document.getElementById("wurzel")!).render(
  <ArenaVollflaecheBuehne
    ohneMotor istSpieltag spielKennung="x"
    titel={<ArenaRegieleiste regie={regie} aktuellerTitel={NAMEN[disziplin] ?? disziplin} />}
    seiteHervorheben={ende && false} seiteKnopf={!ende}
    zusatz={({ zurSeite }) => ende ? <SpielendeWeiterKnopf weiter={weiter} onZurSeite={zurSeite} /> : <button type="button" className="ist-akzent">Disziplin werten</button>}
  >
    <ArenaBrueckeAnsicht
      disciplineId={disziplin} disziplinName={NAMEN[disziplin] ?? disziplin} zeilen={zeilen} eigenesTeamId="M-M"
      teamName={(id) => TEAMS.find((t) => t[0] === id)?.[1] ?? id}
      ergebnisText={ende ? (pod ? "Moloch Maulwürfe: Platz 2 von 4 → 6 · 2 Pkt." : "Sieg gegen Blutbad Bären 7 : 4 · 3 Pkt.") : null}
      gewertet={ende} nummerText="Disziplin 1 von 2"
    />
  </ArenaVollflaecheBuehne>,
);
document.title = "harness-bereit";
