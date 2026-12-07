/**
 * TUTORIAL: STAND JE MANAGER (Konzept `docs/design/tutorial-konzept-07-12.md`, Chris 07.12.: „fuer tutorial empfehlungen uebernehmen“).
 *
 * Der Fortschritt haengt am BESITZER (`ownerId`), nicht am Team und nicht am Browser: Chris, Franky und Ramona haben je einen
 * eigenen Eintrag in `seasonState.tutorialStand[ownerId]`; wer zwei Teams fuehrt, sieht die Tour trotzdem nur einmal. Geschrieben
 * wird ausschliesslich ueber `POST /api/team-settings/tutorial` hinter `authorizeServerRoomWrite`. Das Tutorial ist keine Spielregel
 * und aendert keine Rechnung: kein Regel-Stempel, nur der Server-Schalter `OLY_TUTORIAL=aus` (Notbremse, das Overlay laedt dann nicht).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { feierBesitzerFuerTeam } from "@/lib/feier/feier-gesehen";

export type TutorialErsteSaison = "offen" | "laeuft" | "spaeter" | "fertig" | "nie";

export type TutorialStand = {
  ersteSaison: TutorialErsteSaison;
  /** Letzter Schritt der Erste-Saison-Tour (Schritt-ID, nicht Nummer: uebersteht umsortierte Touren). */
  ersteSaisonSchritt: string | null;
  /** Schritt-IDs der Erste-Saison-Tour, die schon gezeigt oder auf „Spaeter“ gestellt wurden. */
  erledigt: string[];
  /** Seiten, deren Seiten-Tour der Manager schon gesehen hat. */
  gesehen: string[];
  /** „Touren beim ersten Besuch zeigen“. */
  seitenTouren: boolean;
};

export const TUTORIAL_ERSTE_SAISON_WERTE: readonly TutorialErsteSaison[] = ["offen", "laeuft", "spaeter", "fertig", "nie"];
const MAX_LISTE = 120;
const MAX_ID_LAENGE = 64;

export function leererTutorialStand(): TutorialStand {
  return { ersteSaison: "offen", ersteSaisonSchritt: null, erledigt: [], gesehen: [], seitenTouren: true };
}

function bereinigeListe(roh: unknown): string[] {
  if (!Array.isArray(roh)) return [];
  const aus: string[] = [];
  for (const eintrag of roh) {
    if (typeof eintrag !== "string") continue;
    const id = eintrag.trim();
    if (!id || id.length > MAX_ID_LAENGE || aus.includes(id)) continue;
    aus.push(id);
    if (aus.length >= MAX_LISTE) break;
  }
  return aus;
}

/** Macht aus beliebiger Eingabe (Spielstand, Request) einen gueltigen Stand. Unbekannte Werte fallen auf die Voreinstellung. */
export function normalisiereTutorialStand(roh: unknown): TutorialStand {
  const leer = leererTutorialStand();
  if (roh == null || typeof roh !== "object") return leer;
  const r = roh as Partial<Record<keyof TutorialStand, unknown>>;
  const ersteSaison = TUTORIAL_ERSTE_SAISON_WERTE.includes(r.ersteSaison as TutorialErsteSaison) ? (r.ersteSaison as TutorialErsteSaison) : leer.ersteSaison;
  const schritt = typeof r.ersteSaisonSchritt === "string" && r.ersteSaisonSchritt.length <= MAX_ID_LAENGE ? r.ersteSaisonSchritt : null;
  return {
    ersteSaison,
    ersteSaisonSchritt: schritt,
    erledigt: bereinigeListe(r.erledigt),
    gesehen: bereinigeListe(r.gesehen),
    seitenTouren: typeof r.seitenTouren === "boolean" ? r.seitenTouren : leer.seitenTouren,
  };
}

export function tutorialStandFuer(gameState: GameState, ownerId: string | null | undefined): TutorialStand {
  if (!ownerId) return leererTutorialStand();
  return normalisiereTutorialStand(gameState.seasonState.tutorialStand?.[ownerId]);
}

export function sindTutorialStaendeGleich(a: TutorialStand, b: TutorialStand): boolean {
  return (
    a.ersteSaison === b.ersteSaison &&
    a.ersteSaisonSchritt === b.ersteSaisonSchritt &&
    a.seitenTouren === b.seitenTouren &&
    a.erledigt.length === b.erledigt.length &&
    a.erledigt.every((id, i) => id === b.erledigt[i]) &&
    a.gesehen.length === b.gesehen.length &&
    a.gesehen.every((id, i) => id === b.gesehen[i])
  );
}

/** Schreibt den Stand eines Besitzers. Aendert sich nichts, kommt derselbe Spielstand zurueck (idempotent). Fremde Eintraege bleiben unberuehrt. */
export function setzeTutorialStand(gameState: GameState, ownerId: string, stand: TutorialStand): GameState {
  const neu = normalisiereTutorialStand(stand);
  const vorhanden = gameState.seasonState.tutorialStand?.[ownerId];
  if (vorhanden && sindTutorialStaendeGleich(normalisiereTutorialStand(vorhanden), neu)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      tutorialStand: { ...(gameState.seasonState.tutorialStand ?? {}), [ownerId]: neu },
    },
  };
}

/** Der Besitzer, unter dem der Stand liegt: nur fuer menschliche Teams (ein KI-Team hat keine Tour). Nie `teams[0]`, nie ein fester Name. */
export function tutorialBesitzerFuerTeam(gameState: GameState, teamId: string | null | undefined): string | null {
  return feierBesitzerFuerTeam(gameState, teamId);
}

/** Notbremse: `OLY_TUTORIAL=aus` (oder `aus-sofort`, `0`, `off`) laedt das Overlay nicht und verweigert Schreibzugriffe. Nur Server. */
export function tutorialServerAktiv(env: Record<string, string | undefined> = typeof process !== "undefined" && process.env ? process.env : {}): boolean {
  const roh = (env.OLY_TUTORIAL ?? "").trim().toLowerCase();
  return !(roh === "aus" || roh === "aus-sofort" || roh === "0" || roh === "off" || roh === "false");
}

/**
 * „Neues Spiel“ fuer das Start-Fenster (Empfehlung 3): Saison 1, noch kein Spieltag gewertet und der Liga-Draft noch nicht begonnen
 * (kein Pick im Verlauf). Laufende Spielstaende, auch ein Spiel mitten im Aufbau, bekommen kein Start-Fenster, nur die Seiten-Touren
 * beim ersten Besuch und das „?“; die Erste-Saison-Tour laesst sich dort aus dem „?“ von Hand starten.
 */
export function istNeuesSpiel(gameState: GameState): boolean {
  if (gameState.season.id !== "season-1") return false;
  if ((gameState.seasonState.ligaDraft?.verlauf?.length ?? 0) > 0) return false;
  return !(gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === gameState.season.id);
}
