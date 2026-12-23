import type { GameFlowStep } from "@/lib/foundation/game-flow-controller";

/**
 * Die zwei empfohlenen Schritte nach „Transfers finalisiert" (Gebaeude, Training). Sie gehen der
 * Taktik voraus, schlagen aber nie einen frueheren Pflichtschritt (z. B. fehlendes Training).
 */
export const POST_TRANSFER_FACILITIES_STEP_ID = "facilities_after_transfers";
export const POST_TRANSFER_TRAINING_STEP_ID = "training_after_transfers";
const POST_TRANSFER_STEP_IDS = new Set<string>([POST_TRANSFER_FACILITIES_STEP_ID, POST_TRANSFER_TRAINING_STEP_ID]);

const POST_MATCHDAY_ACK_STEP_IDS = ["review_matchday_results", "open_season_standings"] as const;

/**
 * Schritte, die man durch blosses ANSCHAUEN erledigt. Sie stehen auf "ready", obwohl es nichts
 * einzustellen gibt — wer sie besucht hat, hat sie erledigt, also duerfen sie beim naechsten
 * "Weiter" aus der Auswahl fallen.
 */
const VIEW_ONLY_ACKNOWLEDGEABLE_STEP_IDS = new Set<string>([
  "season_intro",
  "review_previous_season",
  "review_last_matchday",
  "scouting_facilities",
  "review_matchday_results",
  "open_season_standings",
  "playoff_ergebnis",
  // Empfohlene Schritte nach den Transfers: Anschauen genuegt. Auch ueber die Anschau-Liste, weil die
  // Oberflaeche sie beim Finalisieren quittiert, wenn der Spielstand sie noch als erledigt fuehrt.
  POST_TRANSFER_FACILITIES_STEP_ID,
  POST_TRANSFER_TRAINING_STEP_ID,
]);

/**
 * DARF EIN DRUCK AUF "WEITER" DIESEN SCHRITT ALS GESEHEN ABHAKEN?
 *
 * GEMELDET VON CHRIS: „der season flow -> leertaste haengt bei gebaeude pruefen optional fest! wenn
 * man da drauf klickt muesste schon das naechste kommen weils ja optional ist statt stehen zu
 * bleiben."
 *
 * Die Quittierung entschied vorher allein nach einer festen ID-Liste. `matchday_facilities`
 * („Gebaeude pruefen (optional)") stand nicht darin — die Quittierung war also ein stiller No-Op,
 * waehrend `resolveGameFlowActionStep` denselben Schritt oben aktiv als Aktionsschritt VORZIEHT,
 * sobald Ergebnis und Saisonstand quittiert sind. Jeder weitere Druck landete damit wieder auf
 * demselben Schritt: die Leertaste hing fest, und „Zum naechsten Spieltag" war nicht mehr
 * erreichbar.
 *
 * Ein optionaler Schritt verlangt per Definition keine Arbeit — genau wie die Anschau-Schritte oben.
 * Deshalb entscheidet jetzt der STATUS mit, nicht nur die ID: was der Flow als optional ausweist,
 * laesst sich quittieren. Arbeits-Schritte ("ready"/"warning": Kader, Training, Aufstellung) bleiben
 * unquittierbar, sonst koennte man sie wegdruecken, ohne sie zu erledigen.
 *
 * Die Quittierung ist bewusst NICHT dauerhaft: sie lebt pro Flow-Zyklus (Saison, Spieltag, Phase,
 * Team) im Speicher und wird beim Zykluswechsel geleert. Der Schritt bleibt in `gameFlowState.steps`
 * stehen und ueber die Navigation erreichbar — er fuehrt nur nicht mehr die Weiter-Aktion.
 */
export function canAcknowledgeFlowStep(
  step: Pick<GameFlowStep, "stepId" | "status" | "nichtQuittierbar"> | null | undefined,
): boolean {
  if (!step) {
    return false;
  }
  if (step.nichtQuittierbar) {
    return false;
  }
  if (step.status === "optional") {
    return true;
  }
  return VIEW_ONLY_ACKNOWLEDGEABLE_STEP_IDS.has(step.stepId);
}

function isReadyLike(step: GameFlowStep) {
  return step.status === "ready" || step.status === "warning" || step.status === "blocked";
}

/**
 * DARF DER SPIELTAGSWECHSEL JETZT AUSGELOEST WERDEN?
 *
 * `advance_to_next_matchday` steht auf "ready", wenn ein Ergebnis vorliegt — und auf "warning",
 * wenn zusaetzlich das Board etwas meldet. Der einzige Board-"Blocker" ist
 * `board_objectives_failed` (getTeamBoardFlowSignals): die Saisonziele sind gerissen. Das ist eine
 * MITTEILUNG, kein Hindernis; gewertet ist der Spieltag in beiden Faellen gleich.
 *
 * Vorher fragten beide Aufrufer auf `status === "ready"` ab. Ein Team mit gerissenen Saisonzielen
 * bekam damit im Spieltagsergebnis KEINEN "Spieltag abschliessen"-Knopf mehr, und der globale
 * "Weiter"-Knopf schaltete nicht weiter, sondern schickte einen ins Cockpit — der Spieltag liess
 * sich aus dem normalen Spielverlauf nicht mehr abschliessen. `resolveGameFlowActionStep` selbst
 * behandelt "warning" ueber `isReadyLike` schon immer als handlungsfaehig; nur die beiden
 * Verbraucher taten es nicht.
 *
 * Beide benutzen jetzt diese Funktion, damit die Bedingung nicht wieder auseinanderlaeuft.
 */
export function canAdvanceMatchdayFromStep(step: Pick<GameFlowStep, "stepId" | "status"> | null | undefined) {
  if (!step) return false;
  return step.stepId === "advance_to_next_matchday" && (step.status === "ready" || step.status === "warning");
}

export function resolveGameFlowActionStep(
  actionableSteps: GameFlowStep[],
  fallbackStep: GameFlowStep,
  acknowledgedFlowStepIds: ReadonlySet<string>,
): GameFlowStep {
  const readyLike = actionableSteps.filter(isReadyLike);
  const optional = actionableSteps.filter((step) => step.status === "optional");

  const postMatchdayAckDone = POST_MATCHDAY_ACK_STEP_IDS.every((stepId) => acknowledgedFlowStepIds.has(stepId));
  const facilitiesOptional = optional.find((step) => step.stepId === "matchday_facilities");
  const facilitiesPending =
    facilitiesOptional != null && !acknowledgedFlowStepIds.has("matchday_facilities");

  if (postMatchdayAckDone && facilitiesPending) {
    return facilitiesOptional;
  }

  // In Schrittfolge-Reihenfolge: steht ein empfohlener Nach-Transfer-Schritt VOR jedem handlungsfaehigen
  // Pflichtschritt (Taktik, Formkarten ...), fuehrt er das „Weiter". Ein frueherer Pflichtschritt
  // (z. B. Training fehlt) bleibt vorn.
  const ersterOffener = actionableSteps.find(
    (step) =>
      (POST_TRANSFER_STEP_IDS.has(step.stepId) && step.status === "optional") ||
      (isReadyLike(step) && step.status !== "blocked" && step.stepId !== "advance_to_next_matchday"),
  );
  if (ersterOffener && POST_TRANSFER_STEP_IDS.has(ersterOffener.stepId)) {
    return ersterOffener;
  }

  const advanceStep = readyLike.find((step) => step.stepId === "advance_to_next_matchday");
  const nonAdvance = readyLike.filter((step) => step.stepId !== "advance_to_next_matchday");

  /**
   * EIN BLOCKIERTER SCHRITT DARF DEN SPIELTAGSWECHSEL NICHT VERDRAENGEN.
   *
   * `isReadyLike` fasst ready, warning UND blocked zusammen — als "steht noch offen". Fuer die
   * Reihenfolge ist das zu grob: vorher gewann JEDER Nicht-Advance-Schritt aus dieser Menge, auch
   * ein blockierter. Nach einem Spieltag ist aber regelmaessig etwas blockiert, das erst der naechste
   * Spieltag freigibt (Aufstellung, Spieltagsvorschau). Damit wurde "Zum naechsten Spieltag" nie zum
   * Aktionsschritt — und der "Spieltag abschliessen"-Knopf, der daran haengt, erschien nie. Aus dem
   * normalen Spielverlauf gab es keinen Weg mehr weiter.
   *
   * Auf einen blockierten Schritt kann man ohnehin nicht handeln. Er darf einen handlungsfaehigen
   * Wechsel deshalb nicht schlagen. Die dokumentierte Absicht ("prefers non-advance READY steps
   * before advance") bleibt unveraendert — nur "blocked" zaehlt hier nicht mehr mit.
   */
  const nonAdvanceActionable = nonAdvance.filter((step) => step.status !== "blocked");

  if (nonAdvanceActionable.length > 0) {
    return nonAdvanceActionable[0]!;
  }

  if (advanceStep) {
    return advanceStep;
  }

  if (nonAdvance.length > 0) {
    return nonAdvance[0]!;
  }

  if (optional.length > 0) {
    return optional[0]!;
  }

  return fallbackStep;
}
