/**
 * HARNESS Sichtprüfung rote Pflicht-Meldungen (16.12.): das ECHTE `PostfachModern` mit echten Meldungen aus `buildGameInboxItems`.
 * Die Leertaste rechnet mit den echten Funktionen (`baueTaktPlan`, `entscheideLeertaste`, `ersterKritischerSprung`, Postfach-Fokus);
 * nur die Schale darum ist nachgebaut (die Leertaste-Behandlung der App steckt im großen Scope-Hook). Aufruf über aufnahme-postfach-pflicht.mjs.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import PostfachModern from "@/app/foundation/inbox-v2/PostfachModern";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { baueTaktPlan, entscheideLeertaste, ersterKritischerSprung } from "@/lib/foundation/foundation-takt-plan";
import { buildGameInboxItems } from "@/lib/foundation/game-inbox-service";
import { istAusfallPflicht, istOffeneAusfallPflicht } from "@/lib/foundation/inbox-ausfall-pflicht";
import { setzeInboxGelesen } from "@/lib/foundation/inbox-gelesen";
import { setzePostfachFokus } from "@/lib/foundation/postfach-fokus-store";

const team = (teamId: string, name: string): Team => ({ teamId, shortCode: teamId, name, budget: 325, cash: 50, identityId: teamId, humanControlled: true, rosterLimit: 12, logoPath: null }) as Team;
const spieler = (id: string, name: string, klasse: string): Player =>
  ({
    id, name, rating: 50, marketValue: 10, salaryDemand: 2, pps: null, ovr: null, className: klasse, race: "Human", alignment: "neutral", gender: "n/a",
    subclasses: [], traitsPositive: [], traitsNegative: [], coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, preferredDisciplineIds: [], disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 }, flavorEn: "", flavorDe: "", fatigue: 10, form: 0, potential: 0, trainingMode: "mittel",
    currentXP: 0, injuryStatus: "healthy",
  }) as Player;
const steuerung = (teamId: string, label: string) => ({
  teamId, controlMode: "manual" as const, ownerId: "user_local", ownerSlot: "user" as const, displayLabel: label,
  aiLineupPreviewEnabled: false, aiLineupApplyEnabled: false, aiLineupAutoApplyEnabled: false, aiTransferPreviewEnabled: false,
  aiTransferAutoApplyEnabled: false, aiSellPreviewEnabled: false, aiSellAutoApplyEnabled: false,
});
const MD = Array.from({ length: 9 }, (_, i) => `season-3-matchday-${i + 1}`);
const spieler3 = [spieler("player-0001-camille", "Camille", "Hero"), spieler("player-0002-alyssa", "Alyssa", "Runner"), spieler("player-0003-rahel", "Rahel", "Tank")];
const start = {
  gamePhase: "season_active",
  season: { id: "season-3", name: "Season 3", year: 2028, currentMatchday: 5, matchdayIds: MD },
  seasonState: {
    seasonId: "season-3", schedule: [], standings: {},
    teamControlSettings: { "M-M": steuerung("M-M", "Chris") },
    matchdayResults: [{ id: "r4", seasonId: "season-3", matchdayId: MD[3], status: "preview_applied", updatedAt: "2028-01-01T00:00:00Z" }],
    playerAvailabilityState: [{ playerId: "player-0001-camille", teamId: "M-M", fatigue: 20, injuryStatus: "injured", injuryUntilMatchday: MD[5], injuredAtSeasonId: "season-3", injuredAtMatchdayId: MD[3], injuryReason: "x" }],
    kartenKonto: { version: 1, spieler: {}, sperren: [{ spielerId: "player-0002-alyssa", grund: "rot", gebuchtSaisonId: "season-3", gebuchtMatchdayId: MD[3], sperreSaisonId: "season-3", sperreMatchdayId: MD[4] }] },
  },
  matchdayState: { matchdayId: MD[4], status: "open", resolvedFixtureIds: MD.slice(0, 4) },
  teams: [team("M-M", "Mayhem Mavericks")],
  players: spieler3,
  rosters: spieler3.map((p) => ({ teamId: "M-M", playerId: p.id, contractLength: 2, salary: 2 })),
  disciplines: [], transferHistory: [], teamIdentities: [],
} as unknown as GameState;

function App() {
  const [gs, setGs] = useState(start);
  const [ansicht, setAnsicht] = useState<"spieltag" | "inbox">("spieltag");
  const [log, setLog] = useState("Spieltag 4 gewertet. Leertaste drücken.");
  const items = useMemo(() => buildGameInboxItems({ saveId: "save-1", gameState: gs, activeTeamId: "M-M", activeOwnerId: "user_local", hostMode: false }), [gs]);
  // Andere kritische Punkte (Einsatzliste usw.) sind nicht Thema dieser Aufnahme.
  const offen = items.filter((i) => i.teamId === "M-M" && i.status === "open" && (istAusfallPflicht(i) || i.severity !== "critical"));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      const plan = baueTaktPlan({
        steps: [], currentStepId: "", formatGrund: (g: string) => g, sprungZuSchritt: () => () => undefined,
        inbox: offen.map((i) => ({
          id: i.itemId, title: i.title, detail: i.description, severity: i.severity, pflicht: istAusfallPflicht(i),
          sprung: () => { if (istOffeneAusfallPflicht(i)) { setzePostfachFokus(i.itemId); setAnsicht("inbox"); setLog(`Leertaste: springt in die Inbox zu „${i.title}“ (rote Pflicht-Meldung).`); } },
        })),
      });
      const entscheidung = entscheideLeertaste({ textZiel: false, dialogOffen: false, eigeneLeertaste: false, deaktiviert: false, anzahlKritisch: plan.kritisch.length });
      if (entscheidung === "springen") ersterKritischerSprung(plan)?.();
      else { setAnsicht("spieltag"); setLog("Leertaste: alles gelesen, es geht weiter zum nächsten Schritt (Einsatzliste)."); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const kritisch = offen.filter(istOffeneAusfallPflicht).length;
  return (
    <div className="bc" style={{ height: "100vh", display: "grid", gridTemplateRows: "auto 1fr", fontSize: "calc(100vw / 120)" }}>
      <div data-testid="harness-leiste" style={{ padding: "0.8vh 1vw", background: "#14161c", borderBottom: "1px solid #2a2e38", color: "#e8e6df", display: "flex", gap: "2vw", alignItems: "center", fontFamily: "var(--schrift-zahl)" }}>
        <b style={{ color: kritisch > 0 ? "#ff5a4d" : "#7ad07a" }}>{kritisch > 0 ? `${kritisch} rote Pflicht-Meldung${kritisch === 1 ? "" : "en"} noch ungelesen` : "alle roten Meldungen gelesen"}</b>
        <span>{log}</span>
      </div>
      <div style={{ minHeight: 0, overflow: "hidden", height: "calc(100vh - 4.5vh)" }}>
        {ansicht === "inbox" ? (
          <PostfachModern
            gameState={gs} items={items} aktivesTeamId="M-M" onWaehleTeam={() => undefined}
            onGelesen={(_t: string, ids: string[], gelesen: boolean) => setGs((alt) => setzeInboxGelesen(alt, "user_local", ids, gelesen))}
            onTrainingModus={() => undefined} onStatus={() => undefined} onOeffne={() => undefined}
          />
        ) : (
          <div style={{ padding: "4vh 3vw", color: "#8d8a80", fontFamily: "var(--schrift-zahl)" }}>Spieltag-Ansicht (Platzhalter): hier geht es nach dem Lesen weiter.</div>
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById("wurzel")!).render(<App />);
document.title = "harness-bereit";
