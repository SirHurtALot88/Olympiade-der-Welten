/**
 * WOCHEN OHNE SPIEL UND „NEUE SAISON“ IM MESSLAUF (29.12., `docs/regeln/messweg-saisonlauf.md`). Der Testlauf klickt dieselben Knoepfe wie die
 * App: er ruft die Route-Handler selbst auf (`POST /api/kalender/fertig`, `/api/season/transition`, `/api/season/preseason-workflow`), mit allem,
 * was daran haengt (Marktrunden, KI-Leihen, Klub-Wochen, Winterpause, Postseason, Assistentin). Hier ist nichts nachgebaut.
 * Nur Messung: kein Spielverhalten.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

type Antwort = { status: number; daten: Record<string, unknown> };

export type WochenLog = {
  /** `preseason-2`, `winterpause-1`, … in der Reihenfolge, in der sie geschlossen wurden. */
  wochen: string[];
  marktRunden: number;
};

const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function poste(handler: (request: Request) => Promise<Response>, pfad: string, body: Record<string, unknown>): Promise<Antwort> {
  const antwort = await handler(new Request(`http://messlauf${pfad}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  return { status: antwort.status, daten: (await antwort.json().catch(() => ({}))) as Record<string, unknown> };
}

/** Wartet, bis kein KI-Kauflauf der laufenden Saison mehr rechnet (er startet losgeloest, wie in der App). */
export async function warteAufKiKauflauf(persistence: PersistenceService, saveId: string): Promise<void> {
  // Der Anstoss in Preseason Woche 2 liegt in `setImmediate`, der Lauf-Datensatz folgt erst danach.
  await warte(250);
  for (let i = 0; i < 3600; i += 1) {
    const g = persistence.getSaveById(saveId)!.gameState;
    const laeufe = Object.values(g.seasonState.aiPreseasonAutomationRuns ?? {}) as Array<{ seasonId?: string; status?: string }>;
    if (!laeufe.some((l) => l.seasonId === g.season.id && l.status === "running")) return;
    await warte(1000);
  }
  throw new Error("KI-Kauflauf haengt seit einer Stunde.");
}

/** Das Team, mit dem der Messlauf „Fertig“ meldet: das (einzige) Menschen-Team, an die KI delegiert. */
function meldeTeam(g: GameState): string {
  const einstellungen = (g.seasonState.teamControlSettings ?? {}) as Record<string, { controlMode?: string }>;
  const team = g.teams.find((t) => einstellungen[t.teamId]?.controlMode === "manual") ?? g.teams.find((t) => t.humanControlled);
  if (!team) throw new Error("Kein Menschen-Team: ohne eines meldet niemand „Fertig“, die Wochen ohne Spiel blieben offen.");
  return team.teamId;
}

/**
 * Klickt „Fertig“, bis eine Spieltag-Woche dran ist oder alle Wochen der Saison zu sind. Ohne Saisonkalender (alte Staende) passiert nichts.
 * `nachWoche` laeuft nach jeder geschlossenen Woche (Zaehler, Kontrollpunkte).
 */
export async function klickeWochen(input: {
  persistence: PersistenceService;
  saveId: string;
  log: WochenLog;
  nachWoche?: (woche: { art: string; imBlock: number }) => void;
}): Promise<void> {
  const { persistence, saveId, log } = input;
  const { kalenderFuer, istHaltWoche } = await import("@/lib/season/saison-kalender");
  const { marktRundeVon } = await import("@/lib/season/markt-runden-stand");
  const { POST } = await import("@/app/api/kalender/fertig/route");

  for (let i = 0; i < 60; i += 1) {
    const g = persistence.getSaveById(saveId)!.gameState;
    const kalender = kalenderFuer(g);
    if (!kalender || kalender.abgeschlossen || !istHaltWoche(kalender.aktuell)) return;
    const woche = kalender.aktuell;
    const runde = marktRundeVon(g);
    const antwort = await poste(POST, "/api/kalender/fertig", { saveId, teamId: meldeTeam(g), wocheNr: woche.nr, runde, source: "sqlite" });
    await warteAufKiKauflauf(persistence, saveId);
    if (antwort.daten.ok !== true) {
      // Wie im Browser: die Seite laedt neu und klickt noch einmal (nachgeholter Schritt, laufender Kauflauf).
      if (antwort.daten.reason === "laeuft_schon" || antwort.daten.reason === "woche_vorbei") continue;
      throw new Error(`„Fertig“ in Woche ${woche.nr} (${woche.art} ${woche.imBlock}) abgelehnt: ${JSON.stringify(antwort.daten)}`);
    }
    if (runde != null) log.marktRunden += 1;
    if (antwort.daten.weiter === true) {
      log.wochen.push(`${woche.art}-${woche.imBlock}`);
      console.log(`Woche ohne Spiel zu: ${woche.art} ${woche.imBlock}`);
      input.nachWoche?.(woche);
    }
  }
  throw new Error("Die Wochen ohne Spiel gehen nach 60 Klicks nicht weiter.");
}

/**
 * „Saison N beginnen“ wie `app/foundation/saison-woche/postseason/NeueSaison.tsx`: Fenster zum Saisonwechsel oeffnen, dann `next_season_setup`.
 * Die Route stoesst den KI-Saisonstart-Kauflauf selbst an. Gibt den Lauf-Datensatz der neuen Saison zurueck.
 */
export async function beginneNeueSaison(persistence: PersistenceService, saveId: string, vorSetup?: () => void): Promise<Record<string, unknown>> {
  const { transferWechselAktiv } = await import("@/lib/market/transfer-wechsel-fenster");
  const transition = await import("@/app/api/season/transition/route");
  const preseason = await import("@/app/api/season/preseason-workflow/route");
  const { advanceSeasonTransitionToWechselFenster } = await import("@/lib/season/season-transition-service");

  let g = persistence.getSaveById(saveId)!.gameState;
  if (transferWechselAktiv(g) && g.gamePhase !== "next_season_ready") {
    if (g.gamePhase === "season_completed" || g.gamePhase === "season_review") {
      await poste(transition.POST, "/api/season/transition", { saveId, action: "open_transfer_window", dryRun: false });
    }
    // Die Route rechnet das in einem Kindprozess (`scripts/saisonwechsel-lauf.ts`); hier direkt dieselbe Funktion.
    const ergebnis = await advanceSeasonTransitionToWechselFenster(persistence.getSaveById(saveId)!, persistence);
    if (!ergebnis.applied) throw new Error(`Fenster zum Saisonwechsel: ${ergebnis.blockingReasons.join(", ")}`);
  }
  // Die alte Saison ist jetzt vollstaendig, auch die Wechsel des Fensters.
  vorSetup?.();
  const vorschau = await poste(preseason.POST, "/api/season/preseason-workflow", { saveId, dryRun: true });
  const schritte = (vorschau.daten.summary as { steps?: Array<{ stepId: string; confirmToken?: string | null }> } | null)?.steps;
  const antwort = await poste(preseason.POST, "/api/season/preseason-workflow", {
    saveId,
    dryRun: false,
    stepId: "next_season_setup",
    confirmToken: schritte?.find((s) => s.stepId === "next_season_setup")?.confirmToken ?? null,
  });
  if (antwort.daten.success !== true) throw new Error(`Neue Saison: ${JSON.stringify(antwort.daten.blockingReasons ?? antwort.daten.error ?? antwort.daten)}`);
  await warteAufKiKauflauf(persistence, saveId);
  g = persistence.getSaveById(saveId)!.gameState;
  return (g.seasonState.aiPreseasonAutomationRuns?.[g.season.id] ?? { status: "kein Lauf" }) as unknown as Record<string, unknown>;
}
