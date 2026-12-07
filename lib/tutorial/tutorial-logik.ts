/**
 * TUTORIAL: REINE LOGIK (ohne React, ohne Browser). Alles, was entscheidet, WELCHER Schritt WANN dran ist, steht hier und ist getestet;
 * das Overlay (`app/foundation/tutorial/`) zeichnet nur.
 *
 * Grundsaetze (Konzept Abschnitt 4):
 *  - Ein Schritt ist nur aktiv, wenn seine Seite offen ist. Die Tour liest den Spielstand und schreibt nur `tutorialStand`.
 *  - Pflicht-Schritte gelten als erledigt, wenn der Spielstand es sagt (`pflichtErledigt`), nicht wenn geklickt wurde.
 *  - Ist der Bereich eines Schritts an die KI abgegeben (`bereichDelegiert`), laesst die Tour ihn aus und zaehlt ihn nicht mit.
 *  - Die Tour haelt nie den Spieltag auf und ersetzt den Taktgeber nicht.
 */
import type { DelegationBereich, GameState } from "@/lib/data/olyDataTypes";
import {
  ERSTE_SAISON_TOUR,
  HILFE_SCHRITT,
  HILFE_SCHRITT_ID,
  SEITEN_MIT_TOUR,
  schrittFuerId,
  seitenTourSchritte,
  type PflichtId,
  type TutorialSchritt,
  type TutorialSeite,
} from "@/lib/tutorial/touren";
import { leererTutorialStand, type TutorialStand } from "@/lib/tutorial/tutorial-stand";

export type TutorialLaufModus = "erste" | "seite";

export type TutorialLaufArt = TutorialLaufModus | null;

/** Was der Aufrufer ueber den Spielstand weiss. Alles Funktionen, damit die Logik ohne GameState testbar bleibt. */
export type TutorialSpielstandSicht = {
  bereichDelegiert: (bereich: DelegationBereich) => boolean;
  pflichtErledigt: (id: PflichtId) => boolean;
};

/** Die Seite, auf der der Spieler gerade ist (`null` = keine Tour-Seite). Reine Zuordnung, getestet. */
export function seiteFuerAnsicht(ansicht: string | null | undefined, homeTab?: string | null): TutorialSeite | null {
  switch (ansicht) {
    case "homeV2":
      return homeTab === "office" ? "office" : "start";
    case "marketV2":
      return "markt";
    case "trainingV2":
    case "facilitiesOverviewV2":
      return "gebaeude";
    case "trainingCompact":
      return "training";
    case "lineup":
    case "lineupV2":
      return "einsatz";
    case "matchdayArena":
      return "arena";
    case "nachDemSpieltag":
      return "nach";
    case "seasonV2":
      return "saison";
    case "prize":
      return "sponsor";
    default:
      return null;
  }
}

/** Die Ansicht, die eine Seiten-Tour im Menue oeffnen kann (nur Seiten, die man frei anklicken kann; Office, Budget und Draft haengen am Ablauf). */
export const TUTORIAL_SEITE_ANSICHT: Partial<Record<TutorialSeite, string>> = {
  markt: "marketV2",
  gebaeude: "trainingV2",
  training: "trainingCompact",
  einsatz: "lineup",
  arena: "matchdayArena",
  nach: "nachDemSpieltag",
  saison: "seasonV2",
  sponsor: "prize",
};

export function istSchrittAnwendbar(schritt: TutorialSchritt, sicht: TutorialSpielstandSicht): boolean {
  if (schritt.bereich && sicht.bereichDelegiert(schritt.bereich)) return false;
  return true;
}

/** Alle Schritte der Erste-Saison-Tour, die fuer diesen Manager ueberhaupt vorkommen (Delegation beachtet), in Tour-Reihenfolge. */
export function anwendbareSchritte(sicht: TutorialSpielstandSicht): TutorialSchritt[] {
  return ERSTE_SAISON_TOUR.filter((s) => istSchrittAnwendbar(s, sicht));
}

const KEINE_IDS: ReadonlySet<string> = new Set();

function istAbgehakt(schritt: TutorialSchritt, stand: TutorialStand, sicht: TutorialSpielstandSicht, ausgelassen: ReadonlySet<string> = KEINE_IDS): boolean {
  if (stand.erledigt.includes(schritt.id) || ausgelassen.has(schritt.id)) return true;
  return Boolean(schritt.pflichtId && sicht.pflichtErledigt(schritt.pflichtId));
}

/** „4 von 15“: Position im Ablauf dieses Managers (delegierte Bereiche zaehlen nicht mit). */
export function schrittZaehlung(stand: TutorialStand, sicht: TutorialSpielstandSicht, aktuellId: string): { nr: number; gesamt: number } {
  const liste = anwendbareSchritte(sicht);
  const gesamt = liste.length;
  if (aktuellId === HILFE_SCHRITT_ID) return { nr: gesamt, gesamt };
  const index = liste.findIndex((s) => s.id === aktuellId);
  if (index >= 0) return { nr: index + 1, gesamt };
  return { nr: Math.min(gesamt, liste.filter((s) => istAbgehakt(s, stand, sicht)).length + 1), gesamt };
}

/** Sind alle Schritte der Erste-Saison-Tour abgehakt (erledigt, auf „Spaeter“ gestellt, vom Spielstand erfuellt oder delegiert)? */
export function ersteTourErschoepft(stand: TutorialStand, sicht: TutorialSpielstandSicht): boolean {
  return anwendbareSchritte(sicht).every((s) => istAbgehakt(s, stand, sicht));
}

/** Die offenen Schritte der Erste-Saison-Tour fuer eine Seite, in Reihenfolge; ist sonst nichts mehr offen, folgt der Hilfe-Schritt. */
export function ersteTourSchritteFuerSeite(
  seite: TutorialSeite,
  stand: TutorialStand,
  sicht: TutorialSpielstandSicht,
  /** Schritte, die in dieser Sitzung ausgelassen wurden (Ziel fehlte): zaehlen nicht als offen, stehen aber nicht im Stand. */
  ausgelassen: ReadonlySet<string> = KEINE_IDS,
): TutorialSchritt[] {
  const offen = anwendbareSchritte(sicht).filter((s) => s.seiten?.includes(seite) && !istAbgehakt(s, stand, sicht, ausgelassen));
  const rest = anwendbareSchritte(sicht).some((s) => !istAbgehakt(s, stand, sicht, ausgelassen) && !offen.includes(s));
  if (!rest && !stand.erledigt.includes(HILFE_SCHRITT_ID)) return [...offen, HILFE_SCHRITT];
  return offen;
}

/** Die Schritte einer Seiten-Tour. Automatisch (erster Besuch) beachtet sie Delegation und erfuellte Pflichten, von Hand aus dem Menue alles. */
export function seitenTourFuerSeite(seite: TutorialSeite, sicht: TutorialSpielstandSicht, opts: { vonHand: boolean }): TutorialSchritt[] {
  const alle = seitenTourSchritte(seite);
  if (opts.vonHand) return alle;
  return alle.filter((s) => istSchrittAnwendbar(s, sicht) && !(s.pflichtId && sicht.pflichtErledigt(s.pflichtId)));
}

export type TutorialLaufWahl = { modus: TutorialLaufModus; seite: TutorialSeite; schritte: TutorialSchritt[] };

/**
 * Welche Tour laeuft von selbst, wenn diese Seite aufgeht?
 *  - Erste-Saison-Tour laeuft: ihre offenen Schritte dieser Seite.
 *  - sonst, wenn Seiten-Touren an sind und der Manager nicht „nie“ gewaehlt hat: die Seiten-Tour beim ersten Besuch.
 * `fensterOffen` (Start-/Abschluss-Fenster) und ein Server mit `OLY_TUTORIAL=aus` ergeben nie eine Tour.
 */
export function waehleAutoLauf(input: {
  seite: TutorialSeite | null;
  stand: TutorialStand;
  sicht: TutorialSpielstandSicht;
  aktiv: boolean;
  fensterOffen: boolean;
  /** In dieser Sitzung ausgelassene oder pausierte Schritte bzw. Seiten (kein Neustart-Kreis). */
  ausgelassen?: ReadonlySet<string>;
  pausiert?: ReadonlySet<string>;
}): TutorialLaufWahl | null {
  const { seite, stand, sicht, aktiv, fensterOffen } = input;
  const ausgelassen = input.ausgelassen ?? KEINE_IDS;
  if (!aktiv || fensterOffen || !seite || input.pausiert?.has(seite)) return null;
  if (stand.ersteSaison === "laeuft") {
    const schritte = ersteTourSchritteFuerSeite(seite, stand, sicht, ausgelassen).filter((s) => !ausgelassen.has(s.id));
    return schritte.length > 0 ? { modus: "erste", seite, schritte } : null;
  }
  if (stand.ersteSaison === "nie" || !stand.seitenTouren || stand.gesehen.includes(seite)) return null;
  const schritte = seitenTourFuerSeite(seite, sicht, { vonHand: false }).filter((s) => !ausgelassen.has(s.id));
  return schritte.length > 0 ? { modus: "seite", seite, schritte } : null;
}

/** Start-Fenster nur bei einem neuen Spiel, solange der Manager noch nicht entschieden hat (Empfehlung 3). */
export function startFensterFaellig(input: { stand: TutorialStand; neuesSpiel: boolean; aktiv: boolean; schreibbar: boolean }): boolean {
  return input.aktiv && input.schreibbar && input.neuesSpiel && input.stand.ersteSaison === "offen";
}

// ---------------------------------------------------------------- Uebergaenge des Stands (rein, jeweils ein neuer Stand)

export function standErsteTourStarten(stand: TutorialStand): TutorialStand {
  return { ...stand, ersteSaison: "laeuft", ersteSaisonSchritt: null, erledigt: [] };
}

export function standErsteTourZurueckstellen(stand: TutorialStand): TutorialStand {
  return stand.ersteSaison === "laeuft" || stand.ersteSaison === "offen" ? { ...stand, ersteSaison: "spaeter" } : stand;
}

export function standErsteTourFortsetzen(stand: TutorialStand): TutorialStand {
  return { ...stand, ersteSaison: "laeuft" };
}

export function standNie(stand: TutorialStand): TutorialStand {
  return { ...stand, ersteSaison: "nie", seitenTouren: false };
}

export function standErsteTourFertig(stand: TutorialStand): TutorialStand {
  return { ...stand, ersteSaison: "fertig" };
}

export function standSchrittErledigt(stand: TutorialStand, id: string): TutorialStand {
  const erledigt = stand.erledigt.includes(id) ? stand.erledigt : [...stand.erledigt, id];
  return { ...stand, erledigt, ersteSaisonSchritt: id };
}

export function standSeiteGesehen(stand: TutorialStand, seite: TutorialSeite): TutorialStand {
  return stand.gesehen.includes(seite) ? stand : { ...stand, gesehen: [...stand.gesehen, seite] };
}

export function standSeitenTourenUmschalten(stand: TutorialStand, an: boolean): TutorialStand {
  return { ...stand, seitenTouren: an, ersteSaison: an && stand.ersteSaison === "nie" ? "offen" : stand.ersteSaison };
}

/** „Alle Touren zuruecksetzen“: alles wieder offen, Seiten-Touren an. */
export function standZuruecksetzen(): TutorialStand {
  return leererTutorialStand();
}

// ---------------------------------------------------------------- Menue

export type TutorialMenueZeile = { seite: TutorialSeite; gesehen: boolean; schritte: number; ansicht: string | null };

/** Die Seiten-Touren fuer das „?“-Menue und die Zahl der noch nicht gesehenen. */
export function tutorialMenueZeilen(stand: TutorialStand, sicht: TutorialSpielstandSicht): TutorialMenueZeile[] {
  return SEITEN_MIT_TOUR.filter((seite) => seite !== "draft-hinweis" && seite !== "start")
    .map((seite) => ({
      seite,
      gesehen: stand.gesehen.includes(seite),
      schritte: seitenTourFuerSeite(seite, sicht, { vonHand: false }).length,
      ansicht: TUTORIAL_SEITE_ANSICHT[seite] ?? null,
    }))
    .filter((zeile) => zeile.schritte > 0);
}

export function zahlUngeseheneTouren(stand: TutorialStand, sicht: TutorialSpielstandSicht): number {
  return tutorialMenueZeilen(stand, sicht).filter((z) => !z.gesehen).length;
}

/** Was steht ganz oben im Menue? Der Text haengt am Stand der Erste-Saison-Tour. */
export function tutorialHauptEintrag(stand: TutorialStand, sicht: TutorialSpielstandSicht): { text: string; detail: string; art: "fortsetzen" | "starten" | "neu" } {
  const { gesamt } = schrittZaehlung(stand, sicht, "");
  const erledigt = anwendbareSchritte(sicht).filter((s) => istAbgehakt(s, stand, sicht)).length;
  if (stand.ersteSaison === "laeuft" || stand.ersteSaison === "spaeter") {
    return { text: "Erste-Saison-Tour fortsetzen", detail: `Schritt ${Math.min(gesamt, erledigt + 1)} von ${gesamt}`, art: "fortsetzen" };
  }
  if (stand.ersteSaison === "fertig" || stand.ersteSaison === "nie") {
    return { text: "Erste-Saison-Tour von vorn", detail: `${gesamt} Schritte`, art: "neu" };
  }
  return { text: "Erste-Saison-Tour starten", detail: `${gesamt} Schritte`, art: "starten" };
}

// ---------------------------------------------------------------- Sicht auf den Spielstand

/** Wo haengt das Team im Taktgeber? Nur gelesen, nie geschrieben. */
export type TutorialFlowSicht = { completedSteps: readonly string[]; currentStepId: string | null };

/**
 * Wann sagt der Spielstand, dass ein Pflicht-Schritt erledigt ist? Budget: gestempelte Vereinbarung. Pick: das eigene Team hat im
 * Liga-Draft gepickt. Aufstellung, Bestaetigung, Arena und Sponsor: die Schritte des Taktgebers (`game-flow-controller.ts`).
 */
export function baueSpielstandSicht(input: {
  gameState: GameState;
  teamId: string | null;
  flow: TutorialFlowSicht | null;
  bereichDelegiert: (bereich: DelegationBereich) => boolean;
  budgetUnterschrieben: boolean;
}): TutorialSpielstandSicht {
  const { gameState, teamId, flow, bereichDelegiert, budgetUnterschrieben } = input;
  const erledigteFlowSchritte = new Set(flow?.completedSteps ?? []);
  return {
    bereichDelegiert,
    pflichtErledigt: (id) => {
      switch (id) {
        case "budget-unterschrieben":
          return budgetUnterschrieben;
        case "draft-pick":
          return Boolean(teamId) && (gameState.seasonState.ligaDraft?.verlauf ?? []).some((eintrag) => eintrag.art === "pick" && eintrag.teamId === teamId);
        case "einsatz-gesetzt":
          return erledigteFlowSchritte.has("set_lineup");
        case "einsatz-bestaetigt":
          return erledigteFlowSchritte.has("confirm_lineup");
        case "arena-gespielt":
          return erledigteFlowSchritte.has("run_reveal") || erledigteFlowSchritte.has("open_arena");
        case "sponsor-gewaehlt":
          return erledigteFlowSchritte.has("choose_sponsor");
        default:
          return false;
      }
    },
  };
}

export function ankerSelektor(anker: string): string {
  return `[data-tutorial~="${anker.replace(/"/g, "")}"]`;
}

export { schrittFuerId };
