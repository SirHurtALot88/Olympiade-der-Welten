/**
 * „ZURÜCK“ SAGT, WOHIN, UND FÜHRT NIE AUS DEM SPIEL (Menü-Konzept 2.1., Scheibe 1b).
 *
 * Der Browser verrät den vorigen Eintrag nicht. Deshalb trägt jeder neue History-Eintrag zwei Angaben: die Tiefe (wie viele
 * Schritte es innerhalb des Spiels zurückgeht) und den Namen der Seite, die gerade verlassen wurde. Beide Schlüssel tragen das
 * Präfix `olySub:` und überleben so `writeFoundationUrlState(…, "replace")`.
 */
import { useEffect } from "react";

const TIEFE = "olySub:tiefe";
const HERKUNFT = "olySub:herkunft";
/** Der unterste Eintrag: Wer hier landet, würde beim nächsten Schritt das Spiel verlassen. */
const WACHE = "olySub:wache";
const BEWACHT = "olySub:bewacht";

const namen = new Map<string, string>();

const SEITEN_NAMEN: Record<string, string> = {
  homeV2: "Start",
  inboxV2: "Postfach",
  inbox: "Postfach",
  zeitung: "Arenabote",
  lineup: "Taktik",
  lineupV2: "Taktik",
  matchdayArena: "Arena",
  nachDemSpieltag: "Ergebnis",
  spielplan: "Spielplan",
  season: "Tabelle",
  seasonV2: "Tabelle",
  teams: "Kader",
  trainingCompact: "Training",
  trainingV2: "Training",
  ausruestung: "Ausrüstung",
  marketV2: "Transfermarkt",
  scoutingCenterV2: "Scouting",
  klubAkte: "Klubs",
  hq: "Office",
  finances: "Finanzen",
  prize: "Sponsoren",
  marketing: "Fans und Marketing",
  facilitiesOverviewV2: "Gebäude",
  players: "Spieler",
  ranks: "Ränge",
  ranksV2: "Ränge",
  leagueLeaders: "Bestenliste",
  bestenliste: "Bestenliste",
  seasonArchive: "Historie",
  historyV2: "Historie",
  allTimeTable: "Historie",
  recordsLegends: "Rekorde",
  erinnerungsfotos: "Erinnerungsfotos",
  weltkarte: "Weltkarte",
};

function kopf(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  const zustand = window.history.state;
  return zustand && typeof zustand === "object" ? (zustand as Record<string, unknown>) : {};
}

export function leseTiefe(): number {
  const tiefe = kopf()[TIEFE];
  return typeof tiefe === "number" ? tiefe : 0;
}

/** Eine Seite nennt, was gerade zu sehen ist („Liga 1“, Spielername). Schlüssel ist die Ansicht aus der Adresse. */
export function useSeitenName(ansicht: string, name: string | null | undefined): void {
  useEffect(() => {
    if (!name) return undefined;
    namen.set(ansicht, name);
    return () => void namen.delete(ansicht);
  }, [ansicht, name]);
}

/** „Tabelle, Liga 1“. Bei Profilen genügt der Name von Spieler oder Team. */
export function seitenBeschriftung(ansicht: string, tab: string | null | undefined): string | null {
  const name = namen.get(ansicht) ?? null;
  if (ansicht === "playerProfile") return name ?? "Spielerprofil";
  if (ansicht === "teamProfile") return name ?? "Teamprofil";
  const seite = ansicht === "homeV2" && tab === "office" ? "Office" : (SEITEN_NAMEN[ansicht] ?? null);
  return seite && name ? `${seite}, ${name}` : seite;
}

/** Angaben für den Eintrag, der gleich per `pushState` angelegt wird. */
export function naechsterEintrag(verlassen: { view: string; tab?: string | null } | null): Record<string, unknown> {
  const herkunft = verlassen ? seitenBeschriftung(verlassen.view, verlassen.tab) : null;
  return { [TIEFE]: leseTiefe() + 1, [HERKUNFT]: herkunft };
}

/** Beschriftung des Zurück-Knopfs: „Zurück: Tabelle, Liga 1“, ohne bekannte Herkunft nur „Zurück“. */
export function zurueckText(): string {
  const herkunft = kopf()[HERKUNFT];
  return typeof herkunft === "string" && herkunft ? `Zurück: ${herkunft}` : "Zurück";
}

export function istWachEintrag(): boolean {
  return kopf()[WACHE] === true;
}

/**
 * Legt unter den ersten Eintrag des Spiels eine Wache: Browser-Zurück (auch Maustaste) landet dort und wird sofort wieder
 * vorgeschickt. Erst bei der ersten Eingabe, denn Browser überspringen Einträge, die ohne Zutun des Spielers entstanden sind.
 */
export function bewacheSpielRand(): () => void {
  if (typeof window === "undefined") return () => {};
  const ereignisse = ["pointerdown", "keydown"] as const;
  const abbauen = () => ereignisse.forEach((name) => window.removeEventListener(name, stellen, true));
  function stellen() {
    abbauen();
    if (leseTiefe() > 0 || kopf()[BEWACHT]) return;
    const eintrag = kopf();
    window.history.replaceState({ ...eintrag, [WACHE]: true }, "", window.location.href);
    window.history.pushState({ ...eintrag, [BEWACHT]: true }, "", window.location.href);
  }
  const zurueckVonDerWache = () => {
    if (istWachEintrag()) window.history.go(1);
  };
  ereignisse.forEach((name) => window.addEventListener(name, stellen, true));
  window.addEventListener("popstate", zurueckVonDerWache);
  return () => {
    abbauen();
    window.removeEventListener("popstate", zurueckVonDerWache);
  };
}
