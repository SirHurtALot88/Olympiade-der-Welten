/**
 * „Was du angestoßen hast“ (P8, Mockup saison-26-12 Ansicht 2): was für dein Team läuft und später fertig wird. Rein.
 * Nur Gebuchtes: Angebote, Bauten, Zusagen, Scout-Aufträge, auslaufende Verträge. Was gerade als Karte gezeigt wird, fehlt hier.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { leseTeamBauten } from "@/lib/facilities/facility-bauzeit";
import { auslaufendeVertraege } from "@/lib/foundation/start-kalender/modell";
import { angeboteAnVerkaeufer, angeboteVonKaeufer } from "@/lib/market/angebot-lesen";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { offeneZusagen } from "@/lib/morale/versprechen";

export type AngestossenZeile = {
  id: string;
  playerId: string | null;
  text: string;
  /** Kurzes Schild: wann oder in welchem Stand. */
  wann: string;
  ansicht: "marketV2" | "trainingCompact" | "inboxV2" | "scoutingCenterV2" | "teams";
};

const zahlC = (wert: number) => `${wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;

export function baueAngestossen(gameState: GameState, teamId: string, ohne: ReadonlySet<string> = new Set()): AngestossenZeile[] {
  const spielerName = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? "Ein Spieler";
  const teamName = (id: string) => vereinsName(gameState, id);
  const zeilen: AngestossenZeile[] = [];

  for (const a of angeboteVonKaeufer(gameState, teamId)) {
    if (a.status !== "offen" && a.status !== "angenommen") continue;
    zeilen.push({
      id: `angebot:${a.id}`,
      playerId: a.playerId,
      text: `${zahlC(a.betrag)} für ${spielerName(a.playerId)} bei ${teamName(a.verkaeuferTeamId)}`,
      wann: a.status === "offen" ? "wartet" : "im Fenster",
      ansicht: "marketV2",
    });
  }
  for (const a of angeboteAnVerkaeufer(gameState, teamId)) {
    if (a.status !== "gegenforderung" && a.status !== "angenommen") continue;
    zeilen.push({
      id: `angebot:${a.id}`,
      playerId: a.playerId,
      text:
        a.status === "gegenforderung"
          ? `Deine Forderung für ${spielerName(a.playerId)} an ${teamName(a.kaeuferTeamId)}`
          : `${spielerName(a.playerId)} geht zu ${teamName(a.kaeuferTeamId)}`,
      wann: a.status === "gegenforderung" ? "wartet" : "im Fenster",
      ansicht: "marketV2",
    });
  }
  for (const bau of leseTeamBauten(gameState, teamId)) {
    zeilen.push({
      id: `bau:${bau.facilityId}`,
      playerId: null,
      text: `${FACILITY_CATALOG_BY_ID[bau.facilityId as FacilityId]?.label ?? "Gebäude"} auf Stufe ${bau.zielStufe}`,
      wann: `in ${bau.noch} ${bau.noch === 1 ? "Spieltag" : "Spieltagen"}`,
      ansicht: "trainingCompact",
    });
  }
  for (const { eintrag, zusage } of offeneZusagen(gameState, teamId)) {
    zeilen.push({
      id: `zusage:${eintrag.id}`,
      playerId: zusage.spielerId ?? null,
      text: `Dein Wort an ${zusage.spielerId ? spielerName(zusage.spielerId) : "die Mannschaft"}`,
      wann: `bis Spieltag ${zusage.bisSpieltag}`,
      ansicht: "inboxV2",
    });
  }
  const auftraege = (gameState.seasonState.scoutAuftraegeByTeamId?.[teamId]?.auftraege ?? []).filter((a) => !a.pausiert);
  if (auftraege.length > 0) {
    zeilen.push({
      id: "scouting",
      playerId: null,
      text: `${auftraege.length === 1 ? "Ein Scout-Auftrag" : `${auftraege.length} Scout-Aufträge`} unterwegs`,
      wann: "läuft",
      ansicht: "scoutingCenterV2",
    });
  }
  const enden = auslaufendeVertraege(gameState, teamId);
  if (enden.length > 0) {
    zeilen.push({
      id: "vertraege",
      playerId: gameState.players.find((p) => p.name === enden[0])?.id ?? null,
      text: enden.length === 1 ? `Vertrag von ${enden[0]} läuft aus` : `${enden.length} Verträge laufen aus`,
      wann: "Postseason",
      ansicht: "teams",
    });
  }
  return zeilen.filter((zeile) => !ohne.has(zeile.id));
}
