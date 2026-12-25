/**
 * SAISONSTART-WAHLEN (25.12., Chris: „dauerkarten muss im flow gewählt werden“, „markenbotschafter auch“; `docs/regeln/start-ziele.md`).
 *
 * Zwei Schritte des geführten Ablaufs, jede Saison vor Spieltag 1: Dauerkarten (nach dem Sponsor, vor den Transfers) und Markenbotschafter
 * (nach den Transfers, wenn der Kader steht). Nur für ein selbst geführtes Menschen-Team; KI-Klubs und delegierte Bereiche wählen wie bisher
 * von selbst. Rein, ohne Schreibwege: Ablauf, Seiten und Arena fragen dieselben Funktionen. Die Regeln, was ohne Wahl gilt, sind unverändert.
 */
import { gespielteSpieltage } from "@/lib/contracts/verlaengerung-in-saison";
import type { GameState } from "@/lib/data/olyDataTypes";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { dauerkartenFuer, dauerkartenRegelStufe, holeArenaStand } from "@/lib/arena/arena-stand";
import { DAUERKARTEN_LABEL } from "@/lib/arena/arena-modell";
import type { DauerkartenStufe } from "@/lib/arena/arena-typen";
import { activeTeamTransfersFinalized } from "@/lib/foundation/form-card-flow";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { besteSechs, gewaehltesAushaengeschild, kiAushaengeschild } from "@/lib/marketing/marketing-kontext";
import { werbeklauselAktiv } from "@/lib/marketing/marketing-regel";
import { marketingBotschafterKandidaten } from "@/lib/marketing/marketing-team";

export type SaisonstartWahl = "dauerkarten" | "botschafter";
/** "entfaellt": fuer dieses Team gibt es den Schritt jetzt nicht (Regel aus, delegiert, noch nicht dran, Saison laeuft). */
export type SaisonstartStand = "offen" | "erledigt" | "entfaellt";

export const SAISONSTART_SCHRITT_ID: Record<SaisonstartWahl, string> = {
  dauerkarten: "saisonstart_dauerkarten",
  botschafter: "saisonstart_botschafter",
};

/** Vor Spieltag 1, Startdraft (falls es einen gibt) vorbei, und der Mensch fuehrt diesen Bereich selbst. */
function menschIstDran(gameState: GameState, teamId: string | null | undefined, bereich: "gebaeude" | "sponsor"): teamId is string {
  if (!teamId || !gameState.teams.some((team) => team.teamId === teamId)) return false;
  if (gespielteSpieltage(gameState) > 0) return false;
  if ((gameState.seasonState.spieltagFinanzen ?? []).some((z) => z.seasonId === gameState.season.id && z.teamId === teamId)) return false;
  const draft = gameState.seasonState.ligaDraft;
  if (draft && draft.saisonId === gameState.season.id && draft.status !== "fertig") return false;
  if (!draft && gameState.season.id === "season-1" && gameState.seasonState.leagueSetupStatus === "in_progress") return false;
  const einstellung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return einstellung?.controlMode === "manual" && !isBereichDelegiert(einstellung, bereich);
}

export function saisonstartStand(gameState: GameState, teamId: string | null | undefined, art: SaisonstartWahl): SaisonstartStand {
  if (art === "dauerkarten") {
    if (!arenaAktiv(gameState) || !menschIstDran(gameState, teamId, "gebaeude")) return "entfaellt";
    const stand = holeArenaStand(gameState, teamId);
    return stand.dauerkarten?.seasonId === stand.seasonId ? "erledigt" : "offen";
  }
  if (!werbeklauselAktiv(gameState) || !menschIstDran(gameState, teamId, "sponsor")) return "entfaellt";
  // Erst wenn der Kader steht: sonst waehlt man jemanden, der gleich verkauft wird.
  if (!activeTeamTransfersFinalized(gameState, teamId) || besteSechs(gameState, teamId).length === 0) return "entfaellt";
  return gewaehltesAushaengeschild(gameState, teamId)?.gesperrt ? "erledigt" : "offen";
}

/** Die erste offene Wahl eines Teams, sonst `null`. */
export function offeneSaisonstartWahl(gameState: GameState, teamId: string | null | undefined): SaisonstartWahl | null {
  return (["dauerkarten", "botschafter"] as const).find((art) => saisonstartStand(gameState, teamId, art) === "offen") ?? null;
}

const prozent = (anteil: number) => `${Math.round(anteil * 100)} %`;
const c2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;

export type SaisonstartEmpfehlung = { kurz: string; grund: string } & (
  | { art: "dauerkarten"; stufe: DauerkartenStufe }
  | { art: "botschafter"; playerId: string }
);

export function saisonstartEmpfehlung(gameState: GameState, teamId: string, art: SaisonstartWahl): SaisonstartEmpfehlung | null {
  if (art === "dauerkarten") {
    const { stufe, auslastung, kasseKnapp } = dauerkartenRegelStufe(gameState, teamId);
    const lage =
      auslastung < 0.7
        ? "klar unter 75 %, der Rabatt kostet dich also nichts"
        : auslastung > 0.8
          ? "über 75 %, an der Tageskasse bringen die Plätze mehr"
          : "nah an der Schwelle von 75 %, die Mitte ist am sichersten";
    return {
      art,
      stufe,
      kurz: `${DAUERKARTEN_LABEL[stufe]} (+${c2(dauerkartenFuer(gameState, teamId, stufe).geld)} sofort)`,
      grund: `Erwartet sind rund ${prozent(auslastung)} Auslastung, ${lage}${kasseKnapp ? "; weil die Kasse knapp ist, eine Stufe mehr" : ""}.`,
    };
  }
  const playerId = kiAushaengeschild(gameState, teamId);
  const name = besteSechs(gameState, teamId).find((k) => k.player.id === playerId)?.player.name;
  if (!playerId || !name) return null;
  const zusatz = marketingBotschafterKandidaten(gameState, teamId).find((k) => k.playerId === playerId)?.zusatz ?? 0;
  return {
    art,
    playerId,
    kurz: name,
    grund: `Von deinen sechs Besten bringt ${name} als Gesicht am meisten dazu: ${zusatz >= 0 ? "+" : "−"}${c2(Math.abs(zusatz))} für dein Team in dieser Saison.`,
  };
}
