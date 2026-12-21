/** HARNESS Sichtprüfung Ablöse-Raten (21.12., Football-Manager-Logik): der ECHTE Kasten `AngebotMachen` mit einem kleinen Spielstand (Stempel angebotVorgang + abloeseRaten, Saison 1, Spieltag 1). Aufruf nur über aufnahme-raten-fm.mjs. */
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import "@/app/foundation/spielerprofil/spielerprofil.css";
import { AngebotMachen } from "@/app/foundation/spielerprofil/AngebotMachen";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";

const stempel = (extra: Record<string, unknown> = {}) => ({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ...extra });

function spielstand(angebote: unknown[]): GameState {
  return {
    season: { id: "season-1", currentMatchday: 1, matchdayIds: Array.from({ length: 20 }, (_, i) => `season-1-matchday-${i + 1}`) },
    matchdayState: { matchdayId: "season-1-matchday-1", status: "planning" },
    seasonState: { seasonId: "season-1", angebotVorgang: stempel(), abloeseRaten: stempel({ ursprung: "neu" }), angebote },
    teams: [{ teamId: "M1", name: "Death Peaches", cash: 120 }, { teamId: "V1", name: "Eisenfaust FC", cash: 80 }],
    rosters: [],
    players: [],
  } as unknown as GameState;
}

const daten = { playerId: "p1", teamId: "V1", teamName: "Eisenfaust FC", marketValue: 60 } as unknown as PlayerDetailDrawerData;
const weg = { meinTeamId: "M1", biete: async () => ({ ok: true, reason: null }) };
const angebot = (extra: Record<string, unknown>) => ({
  id: "a1", seasonId: "season-1", anbieterart: "mensch", kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r1",
  betrag: 70, gestelltAm: null, status: "offen", reserviert: 40, ...extra,
});

function Wurzel() {
  const modus = new URLSearchParams(location.search).get("modus") ?? "neu";
  const angebote =
    modus === "gegen-sofort" ? [angebot({ status: "gegenforderung", betrag: 80, sofort: 0, raten: 4, gegenBetrag: 60, gegenSofort: 60, gegenRaten: 0 })]
    : modus === "gegen-raten" ? [angebot({ status: "gegenforderung", betrag: 66, sofort: 30, raten: 3, gegenBetrag: 67, gegenSofort: 30, gegenRaten: 3 })]
    : [];
  document.title = "harness-bereit";
  return (
    <div className="bc spr" style={{ minHeight: "100vh", padding: "4vh 4vw", fontSize: "calc(100vw / 80)", boxSizing: "border-box" }}>
      <div className="spr-ent" style={{ maxWidth: "46em" }}>
        <AngebotMachen data={daten} gameState={spielstand(angebote)} weg={weg} />
      </div>
    </div>
  );
}
createRoot(document.getElementById("wurzel")!).render(<Wurzel />);
