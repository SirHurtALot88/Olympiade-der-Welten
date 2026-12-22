/**
 * POSTFACH-MELDUNGEN „Vorvertrag“ (22.12., Stempel `vorvertrag`, Doku `docs/regeln/vorvertrag.md`). Aus `seasonState.vorvertraege` abgeleitet, kein eigener Zustand.
 *   - Eigener Spieler wird angesprochen: offene Meldung, solange er ueberlegt (verlaengern geht dagegen).
 *   - Eigener Spieler hat unterschrieben bzw. eigenes Angebot angenommen/abgelehnt: Info unter „Erledigt“.
 * Info-Schwere, haelt nie einen Spieltag auf. Kein React.
 */
import type { GameInboxItem, GameState, Team, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { vorvertraegeDerSaison } from "@/lib/market/vorvertrag-lesen";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";

export const VORVERTRAG_QUELLE = "vorvertrag";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

function zahl(wert: number): string {
  return wert.toFixed(1).replace(".", ",");
}

export function buildVorvertragMeldungen(input: Eingabe): GameInboxItem[] {
  const gs = input.gameState;
  if (!vorvertragAktivFuer(gs)) return [];
  const teamId = input.team.teamId;
  const delegiert = isBereichDelegiert(getTeamControlSettings(gs, teamId), "transfers");
  const spielerName = (id: string) => gs.players.find((p) => p.id === id)?.name ?? "Spieler";
  const klubName = (v: VorvertragRecord) => v.ausland?.name ?? gs.teams.find((t) => t.teamId === v.zielTeamId)?.name ?? v.zielTeamId;
  const meldung = (v: VorvertragRecord, rolle: "alt" | "neu", offen: boolean, titel: string, text: string): GameInboxItem => ({
    itemId: `${VORVERTRAG_QUELLE}:${input.saveId}:${v.id}:${rolle}:${v.status}`,
    saveId: input.saveId,
    seasonId: gs.season.id,
    matchday: gs.matchdayState.matchdayId,
    teamId,
    playerId: v.playerId,
    createdAt: input.createdAt,
    category: "transfer",
    severity: "info",
    title: titel,
    description: text,
    ctaLabel: "Zum Spieler",
    targetView: "playerProfile",
    targetParams: { team: teamId, player: v.playerId, playerId: v.playerId },
    status: offen ? "open" : "done",
    source: VORVERTRAG_QUELLE,
  });
  const items: GameInboxItem[] = [];
  for (const v of vorvertraegeDerSaison(gs)) {
    const name = spielerName(v.playerId);
    if (v.vonTeamId === teamId) {
      if (v.status === "offen") {
        items.push(
          meldung(
            v,
            "alt",
            !delegiert,
            `${klubName(v)} spricht mit ${name}`,
            `Sein Vertrag läuft aus. ${klubName(v)} bietet ${zahl(v.gehalt)} C je Saison. Verlängere mit mehr Gehalt, bevor er sich entscheidet, sonst geht er zum Saisonende ablösefrei.`,
          ),
        );
      } else if (v.status === "zugesagt" || v.status === "vollzogen") {
        items.push(meldung(v, "alt", false, `${name} wechselt zu ${klubName(v)}`, `${name} hat unterschrieben und geht zum Saisonende ablösefrei.`));
      }
    } else if (v.zielTeamId === teamId) {
      if (v.status === "offen") {
        items.push(meldung(v, "neu", false, `Angebot an ${name} läuft`, `${name} überlegt: ${zahl(v.gehalt)} C je Saison. Er entscheidet nach dem übernächsten Spieltag.`));
      } else if (v.status === "zugesagt" || v.status === "vollzogen") {
        items.push(meldung(v, "neu", false, `${name} kommt zum Saisonende`, `${name} hat unterschrieben (${zahl(v.gehalt)} C je Saison, ablösefrei).`));
      } else if (v.status === "abgelehnt" || v.status === "gescheitert") {
        items.push(
          meldung(v, "neu", false, `${name}: Angebot abgelehnt`, v.grund === "verlaengert" ? `${name} hat bei seinem Klub verlängert.` : `${name} hat sich anders entschieden.`),
        );
      }
    }
  }
  return items;
}
