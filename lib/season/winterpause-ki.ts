/**
 * „DIE KI SOLL DAS MACHEN“ (27.12., Paket P5): die KI führt EINE Winterpausen-Woche für ein Menschen-Team, mit denselben Rechnungen wie für
 * KI-Klubs. Anfragen beantworten, Gegenforderungen und Einigungen abschließen, ein Gebot abgeben, auslaufende Verträge verlängern.
 * Auch für Teams, die ihre Transfers dauerhaft an die KI gegeben haben. Der Steuermodus im Spielstand wird nie geändert: die KI-Rechnungen
 * lesen eine Sicht, in der das Team als KI erscheint (wie `ki-delegierte-transfers.ts`). Was man zurückgestellt hat, bleibt liegen.
 */
import {
  applyContractRenewalAction,
  bewerteVertraegeFuerKi,
  buildAiRenewalCashGate,
  previewContractRenewalAction,
} from "@/lib/contracts/contract-renewal-service";
import { pruefeInSaisonVerlaengerung } from "@/lib/contracts/verlaengerung-in-saison";
import { sprengtGehaltsbudget } from "@/lib/contracts/vertrags-mitte";
import { berechneKaeuferGebote, kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { kasseVorSpieltagsbuchungen } from "@/lib/finance/finanzen-je-spieltag";
import type { WinterWoche } from "@/lib/foundation/saison-woche/winterpause-brett";
import { istKleineAnfrage } from "@/lib/foundation/saison-woche/winterpause-brett";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { akzeptiereAbschluss } from "@/lib/market/abschluss-ausfuehrung";
import { angebotBestaetigungFehlt, gespraechOffen } from "@/lib/market/abschluss-bestaetigung";
import { angeboteDerSaison, angebotLebt } from "@/lib/market/angebot-lesen";
import {
  antworteAlsVerkaeufer,
  antworteAufGegenforderung,
  antwortDerVerkaeuferKi,
  legeAngebotAn,
} from "@/lib/market/angebot-vorgang";
import { kiEroeffnung } from "@/lib/market/ki-kaeufer";
import { spielerGespraechRunde } from "@/lib/market/spieler-gespraech";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

/** Bis zu diesem Vielfachen des Marktwerts nimmt die KI eine Gegenforderung auf ein eigenes Gebot an. */
export const KI_KAUFT_BIS = 1.15;

type Eingabe = { saveId: string; persistence: PersistenceService; teamId: string; woche: WinterWoche };

/** Nur zum Rechnen: das Team erscheint als KI-Klub. */
function sichtAlsKi(gameState: GameState, teamId: string): GameState {
  const settings = getTeamControlSettings(gameState, teamId);
  if (!settings) return gameState;
  return {
    ...gameState,
    teams: gameState.teams.map((t) => (t.teamId === teamId ? { ...t, humanControlled: false } : t)),
    seasonState: {
      ...gameState.seasonState,
      teamControlSettings: {
        ...gameState.seasonState.teamControlSettings,
        [teamId]: { ...settings, controlMode: "ai", aiTransferPreviewEnabled: true, aiSellPreviewEnabled: true },
      },
    },
  };
}

function aendere(eingabe: Eingabe, wandle: (stand: GameState) => GameState): void {
  const save = eingabe.persistence.getSaveById(eingabe.saveId);
  if (!save) return;
  const neu = wandle(save.gameState);
  if (neu !== save.gameState) eingabe.persistence.saveSingleplayerState(eingabe.saveId, neu, { status: save.status });
}

/** Anfragen für eigene Spieler und Gegenforderungen auf eigene Gebote. Kleine Anfragen überlässt sie der Assistentin. */
function antworte(gameState: GameState, saveId: string, teamId: string): GameState {
  let stand = gameState;
  for (const angebot of angeboteDerSaison(gameState)) {
    if (angebot.verkaeuferTeamId === teamId && angebot.status === "offen" && !istKleineAnfrage(stand, angebot)) {
      const urteil = antwortDerVerkaeuferKi(stand, angebot, saveId);
      const ergebnis = antworteAlsVerkaeufer(
        stand,
        teamId,
        angebot.id,
        urteil.status === "angenommen"
          ? { art: "annehmen" }
          : urteil.status === "gegenforderung" && urteil.gegenBetrag != null && urteil.gegenBetrag > angebot.betrag
            ? { art: "gegenfordern", betrag: urteil.gegenBetrag }
            : { art: "ablehnen" },
      );
      if (ergebnis.ok) stand = ergebnis.gameState;
    } else if (angebot.kaeuferTeamId === teamId && angebot.status === "gegenforderung") {
      const spieler = stand.players.find((p) => p.id === angebot.playerId);
      const mw = spieler ? marktwertFuer(stand, spieler) : 0;
      const zahlt = (angebot.gegenBetrag ?? Infinity) <= mw * KI_KAUFT_BIS;
      let ergebnis = antworteAufGegenforderung(stand, teamId, angebot.id, zahlt ? "annehmen" : "ablehnen");
      if (!ergebnis.ok && zahlt) ergebnis = antworteAufGegenforderung(stand, teamId, angebot.id, "ablehnen");
      if (ergebnis.ok) stand = ergebnis.gameState;
    }
  }
  return stand;
}

/** Was schon einig ist: Spielergespräch mit Standardvertrag, offene Unterschrift leisten. */
function schliesseAb(eingabe: Eingabe): void {
  const { saveId, persistence, teamId } = eingabe;
  const stand = persistence.getSaveById(saveId)?.gameState;
  if (!stand) return;
  for (const angebot of angeboteDerSaison(stand)) {
    if (angebot.status !== "angenommen") continue;
    if (angebot.kaeuferTeamId === teamId && gespraechOffen(stand, angebot)) {
      spielerGespraechRunde({ saveId, persistence, kaeuferTeamId: teamId, angebotId: angebot.id }, { art: "standard" });
    }
    const frisch = persistence.getSaveById(saveId)?.gameState ?? stand;
    const jetzt = angeboteDerSaison(frisch).find((a) => a.id === angebot.id);
    if (jetzt && angebotBestaetigungFehlt(frisch, jetzt).includes(teamId)) akzeptiereAbschluss({ persistence, saveId, teamId, art: "angebot", id: jetzt.id });
  }
}

/** Ein neues Gebot je Woche, aus derselben Kaufrechnung wie bei KI-Klubs. Nicht in Woche 3 und nicht, solange eines läuft. */
function biete(gameState: GameState, saveId: string, teamId: string, woche: WinterWoche): GameState {
  if (woche === 3 || !kaeuferGebotAktiv(gameState)) return gameState;
  if (angeboteDerSaison(gameState).some((a) => a.kaeuferTeamId === teamId && angebotLebt(a))) return gameState;
  const { gebote } = berechneKaeuferGebote(sichtAlsKi(gameState, teamId), { teamIds: [teamId], saveId });
  for (const gebot of gebote) {
    if (gebot.verfuegbarkeit === "nicht-zu-haben" || gebot.tauschAbgangPlayerId) continue;
    const ergebnis = legeAngebotAn(gameState, { kaeuferTeamId: teamId, playerId: gebot.playerId, betrag: kiEroeffnung(gebot), anbieterart: "mensch" });
    if (ergebnis.ok) return ergebnis.gameState;
  }
  return gameState;
}

/** Auslaufende Verträge wie bei KI-Klubs: nur wen die Rechnung halten will, zur Forderung aus dem Verlängerungsfenster. */
function verlaengere(eingabe: Eingabe): void {
  const { saveId, persistence, teamId } = eingabe;
  const save = persistence.getSaveById(saveId);
  if (!save) return;
  const merker = save.gameState.seasonState.winterpause;
  const liegt = new Set((merker?.seasonId === save.gameState.season.id ? (merker.teams[teamId] ?? []) : []).filter((z) => z.ruht).map((z) => z.playerId));
  const faellig: RosterEntry[] = save.gameState.rosters.filter(
    (r) => r.teamId === teamId && r.contractLength === 1 && !liegt.has(r.playerId) && pruefeInSaisonVerlaengerung(save.gameState, r, 2).length === 0,
  );
  const sicht: PersistedSaveGame = { ...save, gameState: sichtAlsKi(save.gameState, teamId) };
  for (const zeile of bewerteVertraegeFuerKi(sicht, faellig)) {
    if (zeile.recommendedAction !== "renew" || !zeile.canRenewEffective) continue;
    const jetzt = persistence.getSaveById(saveId);
    const eintrag = jetzt?.gameState.rosters.find((r) => r.teamId === teamId && r.playerId === zeile.playerId);
    if (!jetzt || !eintrag) continue;
    const laufzeit = Math.max(2, zeile.recommendedLength);
    const vorschau = previewContractRenewalAction({ save: jetzt, teamId, playerId: zeile.playerId, action: "renew", contractLength: laufzeit });
    const gehalt = vorschau.moraleAdjustedExpectedSalary;
    if (!vorschau.ok || gehalt == null || (vorschau.negotiationPreview?.verdict ?? "accept") !== "accept") continue;
    const team = jetzt.gameState.teams.find((t) => t.teamId === teamId) ?? null;
    const kasse = buildAiRenewalCashGate({
      gameState: jetzt.gameState,
      team: team ? { ...team, cash: kasseVorSpieltagsbuchungen(jetzt.gameState, teamId, team.cash) } : null,
      teamId,
      currentSalary: eintrag.salary,
      renewalSalary: gehalt,
      profile: getTeamStrategyProfile(jetzt.gameState, teamId),
    });
    if (!kasse.canRenew || sprengtGehaltsbudget(jetzt.gameState, teamId, eintrag.salary ?? 0, vorschau.inSaison?.neuesGehaltSaison ?? gehalt)) continue;
    applyContractRenewalAction({
      save: jetzt,
      teamId,
      playerId: zeile.playerId,
      action: "renew",
      confirmToken: vorschau.confirmToken,
      persistence,
      contractLength: laufzeit,
      source: "ai_contract_renewal",
    });
  }
}

/** Jeder Schritt für sich: ein Fehler darf die übrigen nicht mitreißen. */
function schritt(name: string, ablauf: () => void): void {
  try {
    ablauf();
  } catch (error) {
    console.warn(`[winterpause] KI: ${name} uebersprungen:`, error);
  }
}

export function kiMachtDieWinterWoche(eingabe: Eingabe): void {
  const { saveId, persistence, teamId, woche } = eingabe;
  schritt("Antworten", () => aendere(eingabe, (stand) => antworte(stand, saveId, teamId)));
  schritt("Abschluss", () => schliesseAb(eingabe));
  schritt("Verlängern", () => verlaengere(eingabe));
  schritt("Gebot", () => aendere(eingabe, (stand) => biete(stand, saveId, teamId, woche)));
  schritt("Geld", () => gleicheTransferGeldAbUndSpeichere({ saveId, persistence }));
}
