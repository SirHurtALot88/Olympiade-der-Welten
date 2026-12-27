/**
 * „DIE KI SOLL DAS MACHEN“ (Postseason Woche 3, 27.12.): einmalig entscheidet die KI ueber die offenen Vertraege eines Menschen-Teams.
 *
 * KEINE EIGENE RECHNUNG: bewertet wird wie fuer ein Team mit uebergebenem Bereich „Kaeufe, Verkaeufe und Vertraege“
 * (`bewerteVertraegeFuerKi`), gebucht ueber denselben Weg wie „Zusagen“ und „Ziehen lassen“. Die Delegation selbst bleibt, wie sie ist.
 * Unter die Mindestkadergroesse laesst die KI niemanden gehen.
 */
import {
  applyContractRenewalAction,
  bewerteVertraegeFuerKi,
  previewContractRenewalAction,
  type ContractRenewalPreviewRow,
} from "@/lib/contracts/contract-renewal-service";
import { darfVertragsentscheidungTrotzPhase } from "@/lib/contracts/vertragsentscheidung";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { abschiedsDaten } from "@/lib/foundation/saison-woche/postseason-modell";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

export type KiVertragsErgebnis = { verlaengert: string[]; gegangen: string[]; offen: string[] };

/** Der Spielstand, wie ihn die KI bewertet: derselbe, nur mit uebergebenem Vertragsbereich. Wird nie gespeichert. */
function alsUebergeben(save: PersistedSaveGame, teamId: string): PersistedSaveGame {
  const { gameState } = save;
  const einstellungen = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const eigene = einstellungen[teamId]!;
  const delegation = { ...(eigene.delegation ?? { stufe: "voll_selbst" as const }) };
  delegation.bereiche = { ...delegation.bereiche, transfers: "ki" };
  return {
    ...save,
    gameState: {
      ...gameState,
      seasonState: { ...gameState.seasonState, teamControlSettings: { ...einstellungen, [teamId]: { ...eigene, delegation } } },
    },
  };
}

export function kiUebernimmtVertraege(input: { saveId: string; teamId: string; persistence: PersistenceService }): KiVertragsErgebnis {
  const { saveId, teamId, persistence } = input;
  const ergebnis: KiVertragsErgebnis = { verlaengert: [], gegangen: [], offen: [] };
  const start = persistence.getSaveById(saveId);
  if (!start) return ergebnis;
  const offene = abschiedsDaten(start.gameState, teamId).vertraege.filter((v) => v.stand === "offen");
  const bewertung = new Map<string, ContractRenewalPreviewRow>(
    bewerteVertraegeFuerKi(
      alsUebergeben(start, teamId),
      start.gameState.rosters.filter((r) => r.teamId === teamId && offene.some((v) => v.playerId === r.playerId)),
    ).map((zeile) => [zeile.playerId, zeile]),
  );
  const willBleiben = (playerId: string) => {
    const zeile = bewertung.get(playerId);
    return zeile?.recommendedAction === "renew" && zeile.canRenewEffective !== false;
  };
  // Erst halten, wen die KI will: dann ist klar, ob fuer den Rest noch Platz unter der Mindestgroesse ist.
  for (const karte of [...offene].sort((a, b) => Number(willBleiben(b.playerId)) - Number(willBleiben(a.playerId)))) {
    const save = persistence.getSaveById(saveId)!;
    const eintrag = save.gameState.rosters.find((r) => r.teamId === teamId && r.playerId === karte.playerId);
    if (!eintrag) continue;
    if (!evaluateGamePhaseAction(save.gameState, "renew_contract").allowed && !darfVertragsentscheidungTrotzPhase(eintrag, save.gameState)) {
      ergebnis.offen.push(karte.name);
      continue;
    }
    const { kader } = abschiedsDaten(save.gameState, teamId);
    const mussBleiben = kader.sicher + kader.offen <= kader.minimum;
    const zeile = bewertung.get(karte.playerId);
    const buche = (action: "renew" | "release") => {
      const anfrage = {
        save,
        teamId,
        playerId: karte.playerId,
        action,
        ...(action === "renew" && zeile ? { contractLength: zeile.recommendedLength, contractShape: zeile.recommendedContractShape } : {}),
      };
      const vorschau = previewContractRenewalAction(anfrage);
      if (!vorschau.ok) return false;
      const gebucht = applyContractRenewalAction({
        ...anfrage,
        confirmToken: vorschau.confirmToken,
        persistence,
        source: action === "renew" ? "ai_contract_renewal" : "ai_player_release",
      });
      return "applied" in gebucht && Boolean(gebucht.applied);
    };
    if ((willBleiben(karte.playerId) || mussBleiben) && buche("renew")) ergebnis.verlaengert.push(karte.name);
    else if (!mussBleiben && buche("release")) ergebnis.gegangen.push(karte.name);
    else ergebnis.offen.push(karte.name);
  }
  return ergebnis;
}
