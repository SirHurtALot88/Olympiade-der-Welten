/**
 * REGEL KI_STUFEN (31.12., „KI-Schwierigkeitsgrade, neue Fassung“, Doku `docs/regeln/ki-stufen.md`).
 *
 * Eine Stufe ist nur das Können der Klubchefs: bessere oder schlechtere Entscheidungen, nie bessere Werte, mehr Geld oder mehr Wissen.
 * „Blutzoll“ ist die KI von heute und auch der Zustand ohne Feld: jeder Rechenweg bleibt dann Zeichen für Zeichen gleich.
 *
 * Die Stufe steht im Spielstand (`seasonState.kiStufen`), gewählt beim neuen Spiel; ein Wechsel wird vorgemerkt und gilt erst ab dem
 * nächsten Saisonwechsel, wenn alle menschlichen Manager zugestimmt haben. `jeTeam` mischt Stufen in einer Liga (nur Messläufe).
 * Rückweg `OLY_KI_STUFEN=aus` (nur Server): alle Klubs rechnen wie Blutzoll, die Wahl bleibt im Spielstand stehen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";

export const KI_STUFEN = ["leichenschmaus", "blutzoll", "fegefeuer"] as const;
export type KiStufe = (typeof KI_STUFEN)[number];

export const KI_STUFE_LABEL: Record<KiStufe, string> = {
  leichenschmaus: "Leichenschmaus",
  blutzoll: "Blutzoll",
  fegefeuer: "Fegefeuer",
};

export const KI_STUFE_TEXT: Record<KiStufe, string> = {
  leichenschmaus: "Die Gegner übersehen öfter ein offenes Duell, draften ohne Blick auf ihre Schwächen und verlängern spät. Gut zum Reinkommen.",
  blutzoll: "Die KI wie gewohnt: Sie hat einen Saisonplan, schont ihre Stars und macht weiter sichtbare Fehler.",
  fegefeuer: "Offene Duelle bekommst du kaum geschenkt. Die Klubs planen bis in den Sommer und binden ihre Stammspieler früher.",
};

export type KiStufenStempel = {
  stufe: KiStufe;
  /** Abweichende Stufe einzelner Klubs (Messläufe). */
  jeTeam?: Record<string, KiStufe>;
  /** Vorgemerkter Wechsel zum nächsten Saisonwechsel; gilt erst, wenn `zustimmung` alle menschlichen Manager enthält. */
  naechste?: { stufe: KiStufe; zustimmung: string[] } | null;
};

export function istKiStufe(wert: unknown): wert is KiStufe {
  return typeof wert === "string" && (KI_STUFEN as readonly string[]).includes(wert);
}

function ausgeschaltet(): boolean {
  const roh = (process.env.OLY_KI_STUFEN ?? "").trim().toLowerCase();
  return roh === "aus" || roh === "alt" || roh === "aus-sofort" || roh === "alt-sofort";
}

type Quelle = Pick<GameState, "seasonState"> & Partial<Pick<GameState, "teams">>;

/** Die Stufe des Spielstands (für die Anzeige). */
export function kiSpielStufeFuer(gameState: Quelle | null | undefined): KiStufe {
  const stufe = gameState?.seasonState?.kiStufen?.stufe;
  return !ausgeschaltet() && istKiStufe(stufe) ? stufe : "blutzoll";
}

/**
 * Die Stufe, mit der die KI für diesen Klub entscheidet (EINE Frage für alle Rechenstellen).
 * Auslandsklubs bleiben, wie sie sind. Wer als Mensch Bereiche an die KI abgibt, bekommt mindestens Blutzoll.
 */
export function kiStufeFuer(gameState: Quelle | null | undefined, teamId: string): KiStufe {
  const stempel = gameState?.seasonState?.kiStufen;
  if (!stempel || ausgeschaltet()) return "blutzoll";
  const team = gameState?.teams?.find((t) => t.teamId === teamId);
  if (!team) return "blutzoll";
  const eigene = stempel.jeTeam?.[teamId];
  const stufe = istKiStufe(eigene) ? eigene : istKiStufe(stempel.stufe) ? stempel.stufe : "blutzoll";
  if (stufe !== "leichenschmaus") return stufe;
  const modus = getTeamControlSettings(gameState as GameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai");
  return modus === "ai" ? stufe : "blutzoll";
}

/** Neues Spiel: nur eine abweichende Wahl wird gestempelt. */
export function stempleKiStufenNeuesSpiel<T extends Pick<GameState, "seasonState">>(gameState: T, stufe: KiStufe | null | undefined): T {
  if (!gameState?.seasonState || !istKiStufe(stufe) || stufe === "blutzoll") return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiStufen: { stufe } } };
}

/** Die menschlichen Manager dieses Spielstands (aus den Besitz-Angaben, nie ein fester Name). */
export function kiStufenMenschen(gameState: GameState): string[] {
  const ids = new Set<string>();
  for (const team of gameState.teams) {
    const einstellung = getTeamControlSettings(gameState, team.teamId);
    if (team.humanControlled && einstellung?.ownerId) ids.add(einstellung.ownerId);
  }
  return [...ids].sort();
}

/**
 * Ein Manager merkt eine Stufe vor bzw. stimmt ihr zu. Eine andere Wahl ersetzt den Vorschlag (nur seine Stimme zählt dann);
 * wer die heutige Stufe wählt, nimmt den Vorschlag zurück.
 */
export function merkeKiStufeVor(gameState: GameState, ownerId: string, stufe: KiStufe): GameState {
  const stempel: KiStufenStempel = gameState.seasonState.kiStufen ?? { stufe: "blutzoll" };
  const vorher = stempel.naechste;
  const naechste =
    stufe === stempel.stufe
      ? null
      : { stufe, zustimmung: [...new Set([...(vorher?.stufe === stufe ? vorher.zustimmung : []), ownerId])].sort() };
  return { ...gameState, seasonState: { ...gameState.seasonState, kiStufen: { ...stempel, naechste } } };
}

/** Der Stempel der NEUEN Saison: ein Vorschlag, dem alle zugestimmt haben, wird gültig; ein unvollständiger bleibt vorgemerkt. */
export function kiStufenNachSaisonwechsel(gameState: GameState): { kiStufen?: KiStufenStempel } {
  const stempel = gameState.seasonState.kiStufen;
  if (!stempel?.naechste) return {};
  const menschen = kiStufenMenschen(gameState);
  if (!menschen.every((id) => stempel.naechste!.zustimmung.includes(id))) return {};
  return { kiStufen: { stufe: stempel.naechste.stufe } };
}
