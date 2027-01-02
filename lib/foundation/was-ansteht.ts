/**
 * WAS ANSTEHT (Chris, 02.01.): die Zeile oben auf der Startseite nach dem Spieltag. Je Thema höchstens ein Eintrag mit Sprung dorthin.
 * Reine Anzeige aus Spielstand und Postfach; nichts wird gebucht. „Anlass für eine Ansprache“ heißt: ein eigener Spieler mit Form unter
 * `ANSPRACHE_ANLASS_FORM`, solange an diesem Spieltag noch gesprochen werden kann und niemand gesprochen wurde.
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { resolveInboxLane } from "@/lib/foundation/inbox-lanes";
import { istRoterBrief } from "@/lib/foundation/inbox-rot";
import { auslaufendeVertraege } from "@/lib/foundation/start-kalender/modell";
import { verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { anspracheOffen, anspracheVon } from "@/lib/morale/ansprache-kern";

export const ANSPRACHE_ANLASS_FORM = 40;

export type WasAnstehtZiel =
  | { art: "spieler"; playerId: string }
  | { art: "brief"; item: GameInboxItem }
  | { art: "ansicht"; ansicht: "inboxV2" | "teams" | "finances" };

export type WasAnstehtEintrag = {
  id: "verletzte" | "ansprache" | "angebote" | "vertraege" | "geld" | "post";
  titel: string;
  text: string;
  rot: boolean;
  ziel: WasAnstehtZiel;
  /** Betroffene Spieler (Bild auf der Kachel). */
  playerIds?: string[];
  /** Die Postfach-Einträge dahinter: eine Karte, die dieselben zeigt, ersetzt die Kachel. */
  itemIds?: string[];
};

const ANGEBOTS_QUELLEN = new Set(["angebot_vorgang", "auslands_angebot", "vorvertrag"]);
const GELD_QUELLEN = new Set(["kasse_minus", "saison_kredit", "facility_finance_forecast"]);
/** Das ist der nächste Schritt im Ablauf, kein Anliegen. */
const ABLAUF_QUELLEN = new Set(["lineup_drafts", "game_flow_controller", "game_phase", "room_flow_state", "season_formcards"]);

const namen = (liste: string[]) => (liste.length <= 2 ? liste.join(" und ") : `${liste[0]}, ${liste[1]} und ${liste.length - 2} mehr`);

export function baueWasAnsteht(gameState: GameState, teamId: string | null | undefined, items: readonly GameInboxItem[]): WasAnstehtEintrag[] {
  if (!teamId) return [];
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const name = (id: string) => spieler.get(id)?.name ?? id;
  const offen = items.filter((i) => i.status === "open" && (!i.teamId || i.teamId === teamId));
  const liste: WasAnstehtEintrag[] = [];

  const verletztIds = verletzteIdsVon(gameState);
  const verletzte = kader.filter((id) => verletztIds.has(id));
  if (verletzte.length > 0) {
    liste.push({
      id: "verletzte",
      titel: "Verletzt",
      text: namen(verletzte.map(name)),
      playerIds: verletzte,
      rot: false,
      ziel: verletzte.length === 1 ? { art: "spieler", playerId: verletzte[0]! } : { art: "ansicht", ansicht: "teams" },
    });
  }

  if (anspracheOffen(gameState) && !anspracheVon(gameState, teamId)) {
    const form = new Map((gameState.playerFormState ?? []).map((z) => [z.playerId, z.form] as const));
    const schwach = kader
      .filter((id) => !verletztIds.has(id) && (form.get(id) ?? 50) < ANSPRACHE_ANLASS_FORM)
      .sort((a, b) => (form.get(a) ?? 50) - (form.get(b) ?? 50));
    if (schwach.length > 0) {
      liste.push({ id: "ansprache", titel: "Ansprache", text: `${namen(schwach.map(name))}: Form im Keller`, playerIds: schwach, rot: false, ziel: { art: "spieler", playerId: schwach[0]! } });
    }
  }

  const angebote = offen.filter((i) => ANGEBOTS_QUELLEN.has(i.source) && resolveInboxLane(i) === "act");
  if (angebote.length > 0) {
    liste.push({
      id: "angebote",
      titel: "Angebote",
      text: angebote.length === 1 ? angebote[0]!.title : `${angebote.length} offen`,
      rot: angebote.some(istRoterBrief),
      itemIds: angebote.map((i) => i.itemId),
      ziel: angebote.length === 1 ? { art: "brief", item: angebote[0]! } : { art: "ansicht", ansicht: "inboxV2" },
    });
  }

  const vertraege = auslaufendeVertraege(gameState, teamId);
  if (vertraege.length > 0) {
    liste.push({ id: "vertraege", titel: "Verträge laufen aus", text: namen(vertraege), rot: false, ziel: { art: "ansicht", ansicht: "teams" } });
  }

  const geld = offen.filter((i) => GELD_QUELLEN.has(i.source) && i.severity !== "info");
  if (geld.length > 0) {
    liste.push({ id: "geld", titel: "Geld", text: geld[0]!.title, itemIds: geld.map((i) => i.itemId), rot: geld.some((i) => i.severity === "critical" || istRoterBrief(i)), ziel: { art: "ansicht", ansicht: "finances" } });
  }

  const schonGezeigt = (i: GameInboxItem) => ANGEBOTS_QUELLEN.has(i.source) || GELD_QUELLEN.has(i.source) || ABLAUF_QUELLEN.has(i.source) || i.source === "player_health_injury" || i.source === "roster_contracts";
  const post = offen.filter((i) => !schonGezeigt(i) && (istRoterBrief(i) || (resolveInboxLane(i) === "act" && i.severity !== "info")));
  if (post.length > 0) {
    const rot = post.filter(istRoterBrief);
    const erster = rot[0] ?? post[0]!;
    liste.push({
      id: "post",
      titel: "Offene Post",
      text: post.length === 1 ? erster.title : `${post.length} Briefe, zuerst „${erster.title}“`,
      rot: rot.length > 0,
      itemIds: post.map((i) => i.itemId),
      ziel: post.length === 1 ? { art: "brief", item: erster } : { art: "ansicht", ansicht: "inboxV2" },
    });
  }

  return liste;
}
