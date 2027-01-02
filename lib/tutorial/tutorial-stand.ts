/**
 * TUTORIAL: STAND JE MANAGER (Chris, 07.12./13.12.: Erste-Saison-Tour und Seiten-Touren, ueberspringbar, „nie wieder zeigen“).
 *
 * Der Stand haengt am Besitzer (`ownerId`), nicht am Spielstand und nicht am Team (Mehrspieler): hat Franky die Tour gesehen, kommt sie fuer Chris
 * trotzdem noch einmal. Gespeichert in `seasonState.tutorialStand[ownerId]`; geschrieben wird nur ueber `POST /api/team-settings/tutorial`
 * hinter `authorizeServerRoomWrite`. Muster: `lib/feier/feier-gesehen.ts`, `lib/foundation/inbox-gelesen.ts`.
 *
 * KEINE SPIELREGEL: Das Tutorial rechnet nichts und aendert keine Wertung. Deshalb kein Regel-Stempel; die Notbremse `OLY_TUTORIAL=aus`
 * (Server, `lib/tutorial/tutorial-schalter.ts`) laesst das Overlay nur nicht laden. Reine Funktionen, client- und serversicher.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap, getTeamOwner } from "@/lib/foundation/team-control-settings";

export type ErsteSaisonStatus = "offen" | "laeuft" | "spaeter" | "fertig" | "nie";

export type TutorialStand = {
  ersteSaison: ErsteSaisonStatus;
  /**
   * Abgeschlossene Kapitel der Erste-Saison-Tour (Kapitel-ID, nicht Nummer: uebersteht umsortierte Touren). Der Fortschritt INNERHALB eines
   * Kapitels bleibt im Browser; jeder Eintrag hier ist ein voller Schreibvorgang auf den Spielstand und wird deshalb nur je Kapitel gemacht.
   */
  kapitelFertig: string[];
  /** Gesehene Seiten-Touren (Tour-IDs). */
  gesehen: string[];
  /** „Touren beim ersten Besuch einer Seite zeigen“ (aus bei „Tutorial nie wieder zeigen“). */
  seitenTouren: boolean;
};

export type TutorialAktion =
  | { aktion: "start" }
  | { aktion: "spaeter" }
  | { aktion: "nie" }
  | { aktion: "fertig" }
  | { aktion: "kapitel_fertig"; kapitelId: string }
  | { aktion: "tour_gesehen"; tourId: string }
  | { aktion: "seitentouren"; an: boolean }
  | { aktion: "zuruecksetzen" };

export const TUTORIAL_STAND_LEER: TutorialStand = {
  ersteSaison: "offen",
  kapitelFertig: [],
  gesehen: [],
  seitenTouren: true,
};

/** Obergrenzen: mehr Kennungen gibt es in den Touren nicht; das schuetzt die Ablage vor Muell aus dem Netz. */
export const TUTORIAL_LISTE_MAX = 80;
export const TUTORIAL_ID_MAX = 80;
const ID_MUSTER = /^[a-z0-9][a-z0-9._-]*$/;

const STATUS: readonly ErsteSaisonStatus[] = ["offen", "laeuft", "spaeter", "fertig", "nie"];

export function istTutorialId(wert: unknown): wert is string {
  return typeof wert === "string" && wert.length <= TUTORIAL_ID_MAX && ID_MUSTER.test(wert);
}

function idListe(wert: unknown): string[] {
  if (!Array.isArray(wert)) return [];
  return Array.from(new Set(wert.filter(istTutorialId))).slice(-TUTORIAL_LISTE_MAX);
}

/** Macht aus allem, was in der Ablage stehen koennte, einen gueltigen Stand (fehlender Eintrag = leerer Stand). */
export function normalisiereTutorialStand(roh: unknown): TutorialStand {
  if (!roh || typeof roh !== "object") return { ...TUTORIAL_STAND_LEER };
  const r = roh as Partial<Record<keyof TutorialStand, unknown>>;
  return {
    ersteSaison: STATUS.includes(r.ersteSaison as ErsteSaisonStatus) ? (r.ersteSaison as ErsteSaisonStatus) : "offen",
    kapitelFertig: idListe(r.kapitelFertig),
    gesehen: idListe(r.gesehen),
    seitenTouren: r.seitenTouren === false ? false : true,
  };
}

export function tutorialStandFuer(gameState: GameState, ownerId: string | null | undefined): TutorialStand {
  if (!ownerId) return { ...TUTORIAL_STAND_LEER };
  return normalisiereTutorialStand(gameState.seasonState.tutorialStand?.[ownerId]);
}

/**
 * Der Besitzer, unter dem der Stand eines Teams gefuehrt wird: nur fuer MENSCHLICHE Teams (ein KI-Team hat kein Tutorial, fuer es wird nie ein
 * Eintrag geschrieben, `null`). Nie `teams[0]`, nie ein Benutzername: Besitz laut Spielstand.
 */
export function tutorialBesitzerFuerTeam(gameState: GameState, teamId: string | null | undefined): string | null {
  if (!teamId) return null;
  const settings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  if (!settings || settings.controlMode !== "manual") return null;
  return getTeamOwner(settings) ?? null;
}

function gleich(a: TutorialStand, b: TutorialStand): boolean {
  return (
    a.ersteSaison === b.ersteSaison &&
    a.seitenTouren === b.seitenTouren &&
    a.kapitelFertig.join("|") === b.kapitelFertig.join("|") &&
    a.gesehen.join("|") === b.gesehen.join("|")
  );
}

function mitAnhang(liste: string[], id: string): string[] {
  return liste.includes(id) ? liste : [...liste, id].slice(-TUTORIAL_LISTE_MAX);
}

/** Prueft eine eingehende Aktion (Body der Route). `null` = ungueltig. */
export function pruefeTutorialAktion(roh: unknown): TutorialAktion | null {
  if (!roh || typeof roh !== "object") return null;
  const r = roh as Record<string, unknown>;
  switch (r.aktion) {
    case "start":
    case "spaeter":
    case "nie":
    case "fertig":
    case "zuruecksetzen":
      return { aktion: r.aktion };
    case "kapitel_fertig":
      return istTutorialId(r.kapitelId) ? { aktion: "kapitel_fertig", kapitelId: r.kapitelId } : null;
    case "tour_gesehen":
      return istTutorialId(r.tourId) ? { aktion: "tour_gesehen", tourId: r.tourId } : null;
    case "seitentouren":
      return typeof r.an === "boolean" ? { aktion: "seitentouren", an: r.an } : null;
    default:
      return null;
  }
}

/** Reine Fortschreibung des Stands. Die Route und die Oberflaeche (sofortige Anzeige) benutzen dieselbe Rechnung. */
export function wendeTutorialAktionAn(stand: TutorialStand, aktion: TutorialAktion): TutorialStand {
  switch (aktion.aktion) {
    case "start":
      return { ...stand, ersteSaison: "laeuft", seitenTouren: true };
    case "spaeter":
      return { ...stand, ersteSaison: "spaeter" };
    case "nie":
      // „Nie“ schaltet Erste-Saison-Tour und Seiten-Touren ab; das „?“ bleibt, damit man es sich anders ueberlegen kann.
      return { ...stand, ersteSaison: "nie", seitenTouren: false };
    case "fertig":
      return { ...stand, ersteSaison: "fertig" };
    case "kapitel_fertig":
      return { ...stand, kapitelFertig: mitAnhang(stand.kapitelFertig, aktion.kapitelId) };
    case "tour_gesehen":
      return { ...stand, gesehen: mitAnhang(stand.gesehen, aktion.tourId) };
    case "seitentouren":
      return { ...stand, seitenTouren: aktion.an };
    case "zuruecksetzen":
      return { ...TUTORIAL_STAND_LEER, ersteSaison: "laeuft" };
  }
}

/** Aktionen, mit denen der Manager das Tutorial ausdruecklich wieder will. */
export function schaltetTutorialWiederEin(aktion: TutorialAktion): boolean {
  return aktion.aktion === "start" || aktion.aktion === "spaeter" || aktion.aktion === "zuruecksetzen" || (aktion.aktion === "seitentouren" && aktion.an);
}

/** Hat der Manager die Tour in irgendeinem Spielstand beendet, gilt das auch hier: nichts geht von selbst auf. */
export function mitAbschaltung(stand: TutorialStand, abgeschaltet: boolean): TutorialStand {
  return abgeschaltet ? wendeTutorialAktionAn(stand, { aktion: "nie" }) : stand;
}

/** Schreibt den Stand eines Besitzers in den Spielstand. Unveraendert = derselbe Spielstand zurueck (Idempotenz: zweimal senden ist einmal senden). */
export function setzeTutorialStand(gameState: GameState, ownerId: string, aktion: TutorialAktion): GameState {
  const alt = tutorialStandFuer(gameState, ownerId);
  const neu = wendeTutorialAktionAn(alt, aktion);
  const vorhanden = gameState.seasonState.tutorialStand?.[ownerId];
  if (vorhanden && gleich(alt, neu)) return gameState;
  if (!vorhanden && gleich(neu, TUTORIAL_STAND_LEER)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      tutorialStand: { ...(gameState.seasonState.tutorialStand ?? {}), [ownerId]: neu },
    },
  };
}

/**
 * Frischer Anfang? Das Start-Fenster kommt nur in einer ersten Saison, bevor ein Spieltag gespielt wurde. Laufende Spielstaende bekommen
 * kein Start-Fenster (Konzept, Frage 3), nur Seiten-Touren und das „?“.
 */
export function istFrischerAnfang(gameState: GameState): boolean {
  const ergebnisse = gameState.seasonState.matchdayResults ?? [];
  const ersteSaison = /(^|[^0-9])1$/.test(String(gameState.season?.id ?? "")) || (gameState.season?.year ?? 1) <= 1;
  return ersteSaison && ergebnisse.length === 0 && (gameState.season?.currentMatchday ?? 1) <= 1;
}

/**
 * Seiten-Touren poppen nur in neuen Spielen von selbst auf: Der Manager hat das Start-Fenster beantwortet oder die Erste-Saison-Tour
 * laeuft bzw. ist fertig (`ersteSaison` nicht mehr „offen“). Laufende Spielstaende bleiben bei „offen“ und bekommen Touren nur ueber das „?“
 * (PM-Entscheidung 13.12.). Der Schalter `seitenTouren` bleibt zusaetzlich die Abschaltung.
 */
export function seitenTourenAutomatisch(stand: TutorialStand): boolean {
  return stand.seitenTouren && stand.ersteSaison !== "offen" && stand.ersteSaison !== "nie";
}
