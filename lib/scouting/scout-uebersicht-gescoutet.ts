/**
 * GESCOUTETE SPIELER IN DER ÜBERSICHT (Chris, 21.12.): wer vom Scout schon gesichtet wurde, steht in der Übersicht, auch wenn er nicht auf der
 * Wunschliste liegt (Funde, knapp Verfehlte und Kurzberichte der Scouting-Aufträge, dazu das, was das Büro nebenher selbst sieht). Dazu steht,
 * AUS WELCHEM AUFTRAG er kommt (oder „allgemein“, wenn kein Auftrag dahinter steht) und in welchem Team er gerade spielt.
 *
 * Nur Anzeige, nichts im Spielstand ändert sich. Mehrspieler: alles für das übergebene Team (aktives Team des Aufrufers), nie ein festes.
 * Die Sicherheit kommt aus derselben Stelle wie überall (`getPlayerScoutCertainty`, mit Verblassen), die Stufe aus `getEffectiveScoutingLevel`.
 */
import { marktwertSichtText, marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import type { GameState, PlayerScoutIntelRecord } from "@/lib/data/olyDataTypes";
import { auftragTitel } from "@/lib/scouting/scout-auftraege-ansicht";
import { scoutAuftragStand } from "@/lib/scouting/scout-auftraege";
import { getEffectiveScoutingLevel, getPlayerScoutCertainty } from "@/lib/scouting/scouting-reveal-state";
import { teamNameDesSpielers } from "@/lib/scouting/scout-spieler-team";
import { scoutRecordGiltJetzt, scoutWissenAktivFuer } from "@/lib/scouting/scout-wissen";

export type GescouteterArt = "fund" | "knapp" | "kurz" | "allgemein" | "wunschliste";

export type GescouteterSpieler = {
  playerId: string;
  playerName: string;
  className: string;
  race: string;
  /** Sicherheit in Prozent (0 bis 100), wie überall im Scouting. */
  certainty: number;
  effectiveScoutingLevel: number;
  /** Sortierwert: was das Team sieht (bei einer Spanne der untere Rand). */
  marketValue: number | null;
  marketValueText: string;
  /** Team, in dem der Spieler jetzt spielt; `null` = ohne Team (frei). */
  teamName: string | null;
  art: GescouteterArt;
  /** Kurzer Text für die Spalte „Quelle“: „Auftrag: Takeshi stark“, „Chefscout: …“, „allgemein“. */
  quelle: string;
};

const ART_RANG: Record<GescouteterArt, number> = { fund: 0, knapp: 1, kurz: 2, wunschliste: 3, allgemein: 4 };

function quelleFuer(gameState: GameState, teamId: string, record: PlayerScoutIntelRecord): { art: GescouteterArt; quelle: string } {
  if (record.source === "auftrag") {
    const auftrag = scoutAuftragStand(gameState, teamId).auftraege.find((a) => a.id === record.auftragId) ?? null;
    if (!auftrag) return { art: "kurz", quelle: "früherer Auftrag" };
    const vorsatz = auftrag.quelle === "chefscout" ? "Chefscout" : auftrag.quelle === "ki" ? "KI" : "Auftrag";
    const art: GescouteterArt = auftrag.funde.some((f) => f.playerId === record.playerId)
      ? "fund"
      : auftrag.knappDaneben.some((f) => f.playerId === record.playerId)
        ? "knapp"
        : "kurz";
    return { art, quelle: `${vorsatz}: ${auftragTitel(gameState, auftrag)}` };
  }
  if (record.source === "passive_need") return { art: "allgemein", quelle: "allgemein (Büro sucht selbst)" };
  return { art: "wunschliste", quelle: record.source === "watchlist" ? "Beobachtet" : "Wunschliste" };
}

/**
 * Alle vom Scouting dieses Teams gesichteten Spieler, die NICHT schon in der Wunschliste-Tabelle stehen (`ausschluss`) und nicht im eigenen Kader.
 * Reihenfolge: Funde, knapp Verfehlte, Kurzberichte, Rest; darin nach Sicherheit und Name.
 */
export function baueGescoutetUebersicht(gameState: GameState, teamId: string, ausschluss: ReadonlySet<string> = new Set()): GescouteterSpieler[] {
  const aktiv = scoutWissenAktivFuer(gameState);
  const eigene = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeSpieler = new Map<string, PlayerScoutIntelRecord>();
  for (const record of gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? []) {
    if (eigene.has(record.playerId) || ausschluss.has(record.playerId)) continue;
    if (!scoutRecordGiltJetzt(gameState, record, aktiv)) continue;
    // Mehrere Records je Spieler: der Auftrag zählt als Quelle (er sagt mehr), sonst der erste.
    const alt = jeSpieler.get(record.playerId);
    if (!alt || (alt.source !== "auftrag" && record.source === "auftrag")) jeSpieler.set(record.playerId, record);
  }
  const zeilen: GescouteterSpieler[] = [];
  for (const [playerId, record] of jeSpieler) {
    const player = spieler.get(playerId);
    if (!player) continue;
    const certainty = getPlayerScoutCertainty(gameState, teamId, playerId);
    if (certainty <= 0) continue;
    const { art, quelle } = quelleFuer(gameState, teamId, record);
    zeilen.push({
      playerId,
      playerName: player.name,
      className: player.className ?? "",
      race: player.race ?? "",
      certainty,
      effectiveScoutingLevel: getEffectiveScoutingLevel(gameState, teamId, playerId),
      marketValue: marktwertSichtVon(gameState, teamId, player).von,
      marketValueText: marktwertSichtText(marktwertSichtVon(gameState, teamId, player)),
      teamName: teamNameDesSpielers(gameState, playerId),
      art,
      quelle,
    });
  }
  return zeilen.sort((a, b) => ART_RANG[a.art] - ART_RANG[b.art] || b.certainty - a.certainty || a.playerName.localeCompare(b.playerName, "de"));
}
