/**
 * ANGEBOTE ZWISCHEN TEAMS, LESEN (20.12., Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`). Nur Typen und reine Lesefunktionen ohne schwere
 * Abhaengigkeiten: Postfach, Profil und Liste duerfen dieses Modul im Browser laden. Gerechnet und gebucht wird in `angebot-vorgang.ts`.
 */
import type { AngebotStatus, AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";

export type { AngebotStatus, AngebotVorgangRecord };

/** Quelle der Postfach-Meldungen zu Angeboten. */
export const ANGEBOT_QUELLE = "angebot_vorgang";

/** Offene Vorgaenge: noch nicht entschieden oder noch nicht ausgefuehrt; sie halten Geld im Budget des Kaeufers fest. */
const LEBENDIG: ReadonlySet<AngebotStatus> = new Set(["offen", "gegenforderung", "angenommen"]);

export function angebotLebt(angebot: Pick<AngebotVorgangRecord, "status">): boolean {
  return LEBENDIG.has(angebot.status);
}

export function angeboteDerSaison(gameState: Pick<GameState, "seasonState" | "season">): AngebotVorgangRecord[] {
  return (gameState.seasonState.angebote ?? []).filter((eintrag) => eintrag.seasonId === gameState.season.id);
}

/** Alle Angebote, die ein Team gemacht hat (lebendig zuerst, dann die jüngsten erledigten). */
export function angeboteVonKaeufer(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): AngebotVorgangRecord[] {
  return sortiere(angeboteDerSaison(gameState).filter((eintrag) => eintrag.kaeuferTeamId === teamId));
}

/** Alle Angebote, die an ein Team gegangen sind. */
export function angeboteAnVerkaeufer(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): AngebotVorgangRecord[] {
  return sortiere(angeboteDerSaison(gameState).filter((eintrag) => eintrag.verkaeuferTeamId === teamId));
}

function sortiere(liste: AngebotVorgangRecord[]): AngebotVorgangRecord[] {
  return liste
    .map((eintrag, index) => ({ eintrag, index }))
    .sort((a, b) => Number(angebotLebt(b.eintrag)) - Number(angebotLebt(a.eintrag)) || b.index - a.index)
    .map((zeile) => zeile.eintrag);
}

/** Das Geld, das ein Team fuer lebendige Angebote im Budget festhaelt. */
export function angebotReserviert(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): number {
  return angeboteDerSaison(gameState)
    .filter((eintrag) => eintrag.kaeuferTeamId === teamId && angebotLebt(eintrag))
    .reduce((summe, eintrag) => summe + Math.max(0, eintrag.reserviert ?? 0), 0);
}

export const ANGEBOT_STATUS_TEXT: Record<AngebotStatus, string> = {
  offen: "wartet auf Antwort",
  gegenforderung: "Gegenforderung",
  angenommen: "angenommen, läuft im Fenster",
  abgelehnt: "abgelehnt",
  verfallen: "verfallen",
  ausgefuehrt: "ausgeführt",
  gescheitert: "gescheitert",
  zurueckgenommen: "zurückgenommen",
};

/** Ein Satz je Grund-Code (Absage, Verfall, Scheitern). */
export function angebotGrundText(grund: string | null | undefined): string {
  const code = (grund ?? "").trim();
  if (!code) return "";
  if (code === "nicht_zu_haben") return "Das Team gibt ihn nicht her";
  if (code === "kader_am_minimum") return "Das Team hat nur den Mindestkader und gibt keinen Spieler ab";
  if (code === "zu_niedrig") return "Das Angebot liegt zu weit unter dem, was das Team verlangt";
  if (code === "vertrag_endet") return "Der Vertrag läuft aus, der Spieler ist bald ablösefrei";
  if (code === "keine_antwort") return "Es kam keine Antwort bis zum Spieltagsabschluss";
  if (code === "spieler_nicht_mehr_im_kader") return "Der Spieler ist inzwischen nicht mehr bei diesem Team";
  if (code === "budget_reicht_nicht") return "Das Budget reicht nicht (abzüglich anderer Vormerkungen)";
  if (code === "vorstand_transferbudget_nicht_freigegeben" || code === "vorstand_budget") return "Der Vorstand gibt dafür nicht genug Transferbudget frei";
  if (code === "vorstand_gehalt") return "Der Vorstand gibt dafür nicht genug Gehaltsbudget frei";
  if (code === "insufficient_cash") return "Die Kasse reicht nicht";
  if (code === "ueberboten") return "Ein anderes Team hat für ihn mehr geboten";
  if (code === "verletzt") return "Der Spieler ist verletzt";
  if (code === "kader_voll") return "Der Kader ist voll";
  if (code === "kauf_nicht_moeglich") return "Der Kauf ging nicht";
  if (code === "verkauf_nicht_moeglich") return "Der Verkauf ging nicht";
  return code;
}

export function angebotRolle(angebot: AngebotVorgangRecord, teamId: string): "kaeufer" | "verkaeufer" | null {
  if (angebot.kaeuferTeamId === teamId) return "kaeufer";
  if (angebot.verkaeuferTeamId === teamId) return "verkaeufer";
  return null;
}
