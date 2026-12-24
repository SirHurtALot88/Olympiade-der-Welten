/**
 * Das Kauffenster zum Saisonstart rechnet im Nebenprozess und im Rueckfall (Server-Prozess, zu wenig Speicher) auf demselben
 * Stand: auch im Rueckfall ist die eingefrorene Gehaltsquote eingetragen, der Transfertopf ist derselbe.
 */
import { beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { fuehreKiPreseasonLaufAus } from "@/lib/ai/ai-preseason-background-service";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";

let saveId: string;
let teamId: string;

const lade = () => createPersistenceService().getSaveById(saveId)!.gameState;
const topf = (gameState: GameState) => berechneVorstandBudgetStand(gameState, teamId).investition.gesamt;

beforeAll(() => {
  resetDatabaseForTests();
  const persistence = createPersistenceService();
  saveId = persistence.bootstrapSingleplayerSave().save.saveId;
  const gs = lade();
  teamId = gs.teams[0]!.teamId;
  // So wie nach „Neue Saison starten": Saison 2 mit der Marke der dynamischen Quote, aber noch ohne eingefrorene Quote. Das Team
  // hat ein grosses Polster, damit die Quote den Transfertopf sichtbar verschiebt. Der Liga-Draft-Stand laesst den Lauf nach dem
  // Laden sofort zurueckkehren (kein echtes Kaufen noetig).
  persistence.saveSingleplayerState(saveId, chooseSponsorOfferForAiTeams(ensureSeasonSponsorOffers({
    ...gs,
    season: { ...gs.season, id: "season-2", name: "Season 2" },
    teams: gs.teams.map((team) => (team.teamId === teamId ? { ...team, cash: 200 } : team)),
    seasonState: {
      ...gs.seasonState,
      seasonId: "season-2",
      vorstandQuote: undefined,
      vorstandGehaltBasis: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", quote: "dynamisch" },
      ligaDraft: { saisonId: "season-2", status: "laeuft" },
    },
  } as unknown as GameState)));
}, 60_000);

describe("Saisonstart: Rueckfall und Nebenprozess", () => {
  it("rechnen mit derselben Gehaltsquote und demselben Transfertopf", async () => {
    const geschrieben = lade();
    expect(geschrieben.seasonState.vorstandQuote?.[teamId]).toBeUndefined();
    const ohneQuote = topf(geschrieben);

    const gesehen: GameState[] = [];
    const persistence = createPersistenceService();
    const antwort = await fuehreKiPreseasonLaufAus({
      saveId,
      seasonId: "season-2",
      scope: { room: null, participant: null, activeOwnerId: "user_local" },
      persistence: {
        ...persistence,
        getSaveById: (id: string) => {
          const save = persistence.getSaveById(id);
          if (save) gesehen.push(save.gameState);
          return save;
        },
      },
    });
    expect(antwort.body.reason).toBe("liga_draft_laeuft");
    const rueckfall = gesehen[0]!;

    // Der Nebenprozess: ein frischer Prozess, also immer aus der Datenbank.
    invalidateSaveSessionCache(saveId);
    const nebenprozess = lade();

    expect(rueckfall.seasonState.vorstandQuote?.[teamId]?.punkte).toBe(nebenprozess.seasonState.vorstandQuote?.[teamId]?.punkte);
    expect(topf(rueckfall)).toBe(topf(nebenprozess));
    expect(topf(rueckfall)).not.toBe(ohneQuote);
  }, 60_000);
});
