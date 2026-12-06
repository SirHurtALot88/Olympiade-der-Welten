/**
 * HOCKEY-ROLLEN „bringt / kostet“ IN DER EINSATZLISTE (06.12., Backlog „Hockey-Rollen bringt/kostet fehlt“,
 * Konzept docs/design/rollen-wirkung-hockey-28-11.md Abschnitt 3.2, Bau docs/design/hockey-rollen-06-12.md).
 *
 * Reine ANZEIGE, beruehrt die Wertung nicht. Die Wirkung einer Hockey-Rolle steckt im Arena-Motor
 * (`arena-engine/31-07-hockey-rollen.js`, Tabelle `FELDSPIEL_ROLLEN.hockey`) und ist dort Verhalten, keine Zahl, die TypeScript
 * abfragen koennte. Darum gibt es hier KEINE erfundenen Prozentwerte, sondern eine qualitative Angabe, die an der Motor-Tabelle
 * haengt:
 *   - `HOCKEY_ROLLEN_TAFEL` spiegelt je Slot Fokus, Marke, Primaer- und Nebenweg der Motor-Tabelle. Ein Test
 *     (`tests/hockey-rollen-anzeige.test.ts`) liest `feldspielRollen()` aus dem Node-Motor und vergleicht Zeichen fuer Zeichen:
 *     aendert der Motor eine Rolle, wird die Anzeige rot, bevor sie luegt.
 *   - Die Saetze je Fokus beschreiben Verhalten, das im Motor steht (Kommentar `31-07`: Defensive zwischen Puck und eigenem Tor,
 *     schiesst nur frei, Point an der blauen Linie; Scorer vorn und frueher am Schuss; Playmaker sucht den Pass).
 *   - GEZEIGT = GEBUCHT: die Anzeige erscheint nur, wenn der Motor die Rollen fuer diesen Spieltag wirklich rechnet, also
 *     `hockeyFormatFuer(gameState, matchdayId) === "rollen"` (dieselbe Funktion, die den Kader-Umschlag fuellt). Unter "neu"/"alt"
 *     (laufender Spielstand vor dem Saisonwechsel, Rueckweg) spielen alle Slots gleich, dann zeigt die Einsatzliste nichts.
 */
import { hockeyFormatFuer } from "@/lib/resolve/hockey-rollen";
import { resolveSlotRoleShortId } from "@/lib/lineups/matchday-slot-roles";

export type HockeyRollenFokus = "abschluss" | "aufbau" | "abwehr" | "tor";

export type HockeyRollenEintrag = {
  fokus: HockeyRollenFokus;
  /** Zeichen an der Figur und im Boxscore: O Scorer, P Playmaker, D Defensive, T Torwart. */
  marke: "O" | "P" | "D" | "T";
  /** Teilwerte des Motors, die diese Rolle als Primaer-/Nebenweg liest (Namen wie in der Motor-Tabelle). */
  primaer: string;
  neben: string;
};

/** Spiegel von `FELDSPIEL_ROLLEN.hockey` (arena-engine/31-05-basketball-puste-defense.js). Der Test haelt beide gleich. */
export const HOCKEY_ROLLEN_TAFEL: Readonly<Record<string, HockeyRollenEintrag>> = {
  slotfinisher: { fokus: "abschluss", marke: "O", primaer: "ABSCHLUSS+SCHUSS_NAH", neben: "SCHUSS_FERN" },
  powerforward: { fokus: "abschluss", marke: "O", primaer: "SCHUSS_NAH+ZWEITCHANCE", neben: "ABSCHLUSS" },
  playmaker: { fokus: "aufbau", marke: "P", primaer: "AUFBAU", neben: "TECHNIK" },
  transition: { fokus: "aufbau", marke: "P", primaer: "LAUFTEMPO+AUFBAU", neben: "AUSDAUER" },
  defensivewall: { fokus: "abwehr", marke: "D", primaer: "KOERPER", neben: "ABWEHR" },
  goaltender: { fokus: "tor", marke: "T", primaer: "PARADE", neben: "EIGNUNG" },
};

export type HockeyRollenAnzeige = {
  slotId: string;
  fokus: HockeyRollenFokus;
  marke: HockeyRollenEintrag["marke"];
  name: string;
  /** Was die Rolle der Mannschaft bringt (Verhalten im Motor). */
  bringt: string[];
  /** Was sie kostet (was sie dafuer nicht tut). */
  kostet: string[];
  /** Zusatzzeile nur bei zwei Spielern je Seite (kein Torwart, ein Offensiver und ein Defensiver). */
  zweiGegenZwei: string | null;
};

const TEXTE: Record<HockeyRollenFokus, { name: string; bringt: string[]; kostet: string[] }> = {
  abschluss: {
    name: "Scorer",
    bringt: ["Steht vorn und schießt früh.", "Tore und Nahschüsse zählen für ihn voll."],
    kostet: ["Keine Abwehrarbeit: kaum Blocks, Checks und verhinderte Tore."],
  },
  aufbau: {
    name: "Playmaker",
    bringt: ["Sucht den Pass und legt Tore auf.", "Erwartete Vorlagen zählen auch ohne Treffer des Mitspielers."],
    kostet: ["Schießt seltener selbst."],
  },
  abwehr: {
    name: "Defensive",
    bringt: [
      "Bleibt zwischen Puck und eigenem Tor, hilft am Puckführer.",
      "Blocks, Checks und verhinderte Tore zählen, auch wenn der Schuss fällt.",
    ],
    kostet: ["Schießt nur frei und geht mit eigener Scheibe nur bis zur blauen Linie: wenige eigene Tore."],
  },
  tor: {
    name: "Torwart",
    bringt: ["Hält den Kasten: Paraden und verhinderte Gegentore bilden seinen Wert."],
    kostet: ["Spielt nicht im Feld: keine eigenen Tore, Pässe oder Checks."],
  },
};

const ZWEI_GEGEN_ZWEI =
  "Zwei je Seite: kein Torwart, genau ein Offensiver und ein Defensiver. Haben beide denselben Fokus, spielt der mit der höheren Abwehr-Güte defensiv. Der Defensive ist letzter Mann vor dem leeren Tor: seine verhinderten Tore zählen mehr.";

/** Die Angabe fuer einen Slot oder `null`, wenn der Motor an diesem Spieltag keine Hockey-Rollen rechnet. */
export function hockeyRollenAnzeigeFuer(
  gameState: Parameters<typeof hockeyFormatFuer>[0],
  matchdayId: string | null | undefined,
  slotIndex: number,
  slotCount: number,
): HockeyRollenAnzeige | null {
  if (hockeyFormatFuer(gameState, matchdayId) !== "rollen") return null;
  const slotId = resolveSlotRoleShortId("hockey", null, slotIndex, slotCount);
  // Der Motor setzt eine unbekannte Slot-Kennung auf den Scorer (hkRollenVergeben); die Anzeige tut dasselbe.
  const eintrag = (slotId && HOCKEY_ROLLEN_TAFEL[slotId]) || HOCKEY_ROLLEN_TAFEL.slotfinisher;
  const text = TEXTE[eintrag.fokus];
  return {
    slotId: slotId ?? "slotfinisher",
    fokus: eintrag.fokus,
    marke: eintrag.marke,
    name: text.name,
    bringt: text.bringt,
    kostet: text.kostet,
    zweiGegenZwei: slotCount === 2 ? ZWEI_GEGEN_ZWEI : null,
  };
}
