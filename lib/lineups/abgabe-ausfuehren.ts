/**
 * DIE ABGABE SELBST (aus `app/api/lineups/legacy/route.ts`): Aufstellung sperren, KI-Aufstellungen stellen, Ansage schließen, Vertrauen
 * einmal nachziehen. EINE Funktion für die Route und das Vorrechnen beim Bestätigen (`lib/battle/arena-abgabe-vorrechnen.ts`): das
 * Vorrechnen rechnet so auf genau dem Stand, der nach dem Klick gespeichert wird.
 */
import { applyAiLegacyLineupBatchLocally, ergaenzeDelegierteFormkarten } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { mittelRundeOffen } from "@/lib/ai/ki-mittelrunde";
import { schliesseAnsage } from "@/lib/ansage/ansage";
import { schliesseHerausforderung } from "@/lib/herausforderung/herausforderung";
import { gleicheVorstandsVertrauenAb, vertrauenErstAmEnde } from "@/lib/board/vertrauen-abgleich";
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { saveLocalLegacyLineupDraft } from "@/lib/lineups/legacy-lineup-local-service";
import type { LegacyLineupEntryInput, LegacyLineupKeyParams } from "@/lib/lineups/legacy-lineup-types";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { spieltagBuendeln } from "@/lib/persistence/spieltag-buendeln";

/**
 * Sobald der Spieler seine Aufstellung abgibt, geben die KI-Teams ihre auch ab.
 * Das muss VOR der Arena passieren: Die Buehne ist nicht mehr nur Vorschau, sie
 * zeigt genau das, was am Ende jeder Disziplin gebucht wird — und dafuer muessen
 * die Gegner-Aufstellungen feststehen. Frueher entstanden sie erst beim Abschluss,
 * die Vorschau eines frischen Spieltags rechnete also gegen ein halb leeres Feld.
 * Ein Fehlschlag darf das Speichern der eigenen Aufstellung nicht kippen — die
 * fehlenden KI-Aufstellungen holt der Ergebnis-Commit dann wie bisher nach.
 */
function stelleKiAufstellungen(params: LegacyLineupKeyParams, standVorAbgabe: GameState) {
  try {
    // `overwriteExisting: false` laesst bereits vorhandene Aufstellungen unangetastet; der Aufruf ist damit idempotent und bei
    // vollstaendigem Feld praktisch kostenlos. Waehrend die KI zur Saisonmitte noch handelt, keine KI-Aufstellungen aus halbem Kader
    // (der Fensterlauf holt sie nach).
    if (!mittelRundeOffen(standVorAbgabe)) applyAiLegacyLineupBatchLocally({
      saveId: params.saveId,
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      dryRun: false,
      // `true` wie frueher der zweite Client-Batch nach dem Speichern (entfaellt seit 21.11.):
      // auch KI-Teams mit Vorschau-Status "warning" bekommen ihre Aufstellung sofort.
      includeWarningTeams: true,
      overwriteExisting: false,
    });
  } catch {
    // bewusst geschluckt, siehe oben
  }
}

function schliesseAnsageNachAbgabe(params: LegacyLineupKeyParams) {
  try {
    const persistence = createPersistenceService();
    const stand = persistence.getSaveById(params.saveId)?.gameState;
    if (!stand) return;
    const geschlossen = schliesseHerausforderung(schliesseAnsage(stand, params.teamId, params.matchdayId), params.teamId, params.matchdayId);
    if (geschlossen !== stand) persistence.saveSingleplayerState(params.saveId, geschlossen);
  } catch {
    // Kippt das Speichern nicht: die Arena schließt die Ansage beim Öffnen wie bisher selbst.
  }
}

export function fuehreAbgabeAus(input: {
  params: LegacyLineupKeyParams;
  entries: LegacyLineupEntryInput[];
  modifiers?: LineupDraftModifiers;
  arenaDirekt: boolean;
  standVorher: GameState;
  playoff: boolean;
}) {
  const { params, entries, standVorher, playoff, arenaDirekt } = input;
  let rechnetVoraus = false;
  const abgeben = () => {
    // Delegierte „Taktik und Formkarten“: fehlende Karten VOR dem Sperren nachlegen. Ein Fehlschlag kippt das Speichern nicht.
    let modifiers = input.modifiers;
    try {
      modifiers = ergaenzeDelegierteFormkarten({ gameState: standVorher, params, entries, modifiers }) ?? undefined;
    } catch (error) {
      console.warn("[lineups] delegierte Formkarten nicht nachgelegt", params.teamId, error);
    }
    const gespeichert = saveLocalLegacyLineupDraft(params, entries, modifiers, undefined, { lockMatchday: true });
    // Auf-/Abstiegs-Playoff: kein Liga-Spieltag, also weder KI-Aufstellungen für alle noch Vorausrechnung.
    if (gespeichert.ok && !playoff) {
      stelleKiAufstellungen(params, standVorher);
      // Sonst schrieb `POST /api/ansage` beim Öffnen der Arena den Stand ein zweites Mal, und der Browser holte alles neu.
      if (arenaDirekt) schliesseAnsageNachAbgabe(params);
      rechnetVoraus = true;
    }
    return gespeichert;
  };
  // Aufstellung, KI-Aufstellungen und Ansage rechnen das Vorstandsvertrauen EINMAL nach (am Ende) statt je Zwischenschritt.
  const abgebenGesammelt = () => {
    const gespeichert = vertrauenErstAmEnde(abgeben);
    const persistence = createPersistenceService();
    const stand = gespeichert.ok ? persistence.getSaveById(params.saveId)?.gameState : null;
    const nachgezogen = stand ? gleicheVorstandsVertrauenAb(stand) : stand;
    if (nachgezogen && nachgezogen !== stand) vertrauenErstAmEnde(() => persistence.saveSingleplayerState(params.saveId, nachgezogen));
    return gespeichert;
  };
  // Aufstellung und KI-Aufstellungen in EINEM Schreibvorgang (Tempo 24.12., `OLY_SPIELTAG_BUENDELN=aus`).
  const gespeichert = spieltagBuendeln() ? gesammeltSpeichern(params.saveId, abgebenGesammelt) : abgeben();
  return { gespeichert, rechnetVoraus };
}
