export {
  buildPlayerDrawerDataFromGameState,
  buildPlayerDrawerDataFromLegacyContext,
  type PlayerDetailDrawerData,
} from "@/lib/foundation/player-detail-drawer";

/**
 * Die Reiter des neuen Spielerprofils (18.11., „Vergleich“ seit 20.12.): je ein Bildschirm ohne Scrollen. „Bericht“ (24.12., Id `report`) ist
 * die Meinung des Scouts und steht nur bei fremden Spielern in Spielen mit Stempel `scoutKraft` (`scout-bericht-reiter.ts`).
 * Die Ids bleiben die alten, wo es sie gab (`overview`, `contract`, `career`), damit URLs weiter tragen.
 */
export type PlayerProfileTabId = "report" | "skills" | "overview" | "disciplines" | "performance" | "compare" | "development" | "contract" | "career" | "relations";

export const PLAYER_PROFILE_TABS: Array<{ id: PlayerProfileTabId; label: string }> = [
  { id: "report", label: "Bericht" },
  { id: "overview", label: "Überblick" },
  { id: "skills", label: "Skills" },
  { id: "performance", label: "Leistung" },
  { id: "development", label: "Entwicklung" },
  { id: "contract", label: "Vertrag" },
  { id: "disciplines", label: "Disziplinen" },
  { id: "compare", label: "Vergleich" },
  { id: "relations", label: "Beziehungen" },
  { id: "career", label: "Karriere" },
];

/**
 * Reiter, die im Profil gezeigt werden: „Beziehungen“ (Scheibe B3, 16.12.) nur, wenn das Spiel Beziehungen führt
 * (`seasonState.spielerBeziehungen` vorhanden, Regel an). Gilt die Persönlichkeits-Regel (`persoenlichkeitsRegel` „neu“, Chris 16.12.),
 * heißt der Reiter „Charakter“ und nimmt alles auf, was das Verhalten des Spielers prägt (neun Werte, Traits, Freunde und Rivalen); er
 * steht dann immer da. Die Id bleibt `relations`, damit URLs weitertragen. Ohne Stand bleibt die Leiste wie bisher (gezeigt = gebucht).
 */
export function sichtbareProfilReiter(fuehrtBeziehungen: boolean, charakterAn = false, berichtAn = false, skillsAn = false): Array<{ id: PlayerProfileTabId; label: string }> {
  const mitBericht = berichtAn ? PLAYER_PROFILE_TABS : PLAYER_PROFILE_TABS.filter((tab) => tab.id !== "report");
  // „Skills“ (02.01.) nur in Spielen mit Stempel `skillBaum`.
  const reiter = skillsAn ? mitBericht : mitBericht.filter((tab) => tab.id !== "skills");
  if (charakterAn) return reiter.map((tab) => (tab.id === "relations" ? { id: tab.id, label: "Charakter" } : tab));
  return fuehrtBeziehungen ? reiter : reiter.filter((tab) => tab.id !== "relations");
}

const ALTE_REITER: Record<string, PlayerProfileTabId> = {
  details: "disciplines",
  // Die Awards stehen seit 23.12. auf der Karriereseite.
  achievements: "career",
  training: "development",
};

/** Liest einen Reiter aus der URL; alte Namen (details, training, achievements) führen auf den passenden neuen. */
export function normalisierePlayerProfileTab(roh: string | null | undefined): PlayerProfileTabId {
  if (!roh) return "overview";
  if (PLAYER_PROFILE_TABS.some((tab) => tab.id === roh)) return roh as PlayerProfileTabId;
  return ALTE_REITER[roh] ?? "overview";
}
