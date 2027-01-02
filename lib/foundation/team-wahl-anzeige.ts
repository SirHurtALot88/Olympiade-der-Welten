import { startZielText, type StartZielText } from "@/lib/board/start-schritte";
import type { GameState, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { CHARAKTER_TEXT, gespraechCharakter, type GespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { teamKernVon } from "@/lib/foundation/team-kern";
import { createDefaultTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { teamKernAktivFuer } from "@/lib/resolve/team-kern";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

/**
 * TEAMWAHL (20.12., Chris): bei „Neues Spiel“ soll man sehen, auf welche Attribute ein Klub geht (Power, Speed, Mental, Social)
 * und was er will. Reine Anzeige: liest nur `team-identities.json` (ueber die Identitaeten des Spielstands) und die Strategie-Beschreibung.
 * 23.12. (Chris: „Wenn ich eins davon picke, weiß ich gar nicht, was der Vorstand von mir erwartet.“): dazu Kern-Typen und Vorstand,
 * gelesen mit denselben Funktionen wie der Schritt „Vorstand“ (`startZielText`, `gespraechCharakter`), nie eigens gerechnet.
 */
export type TeamWahlAnzeige = {
  ausrichtung?: { pow: number; spe: number; men: number; soc: number };
  schwerpunkt?: string;
  /** Die ganze Beschreibung (Klub-Steckbrief). */
  beschreibung?: string;
};

/** Was sich am Klub ändert, wenn ein Mensch ihn führt (sein eigener GM statt des KI-GM). */
export type TeamWahlMitGm = { gm: string; ausrichtung?: TeamWahlAnzeige["ausrichtung"]; vorstand: TeamWahlVorstand };

/** Spielertypen, die den Klub ausmachen (`team-kern`), in der Schreibweise des Spielerbestands. */
export type TeamWahlKern = { haupt: string[]; zweit: string[] };

export type TeamWahlVorstand = {
  /** Die festen Ziele der Regel `startZiele`; fehlt bei ausgeschalteter Regel (dann steht nichts Erfundenes da). */
  ziel?: StartZielText;
  charakter: GespraechCharakter;
  charakterName: string;
  charakterSatz: string;
  finanzwert: number;
  ambition: number;
};

/** Die Beschreibungen stehen teils ohne Umlaute im Code (die KI sucht darin Stichwoerter): nur fuer die Anzeige zurueckschreiben. */
const UMSCHRIFT: ReadonlyArray<readonly [string, string]> = [
  ["Daemonen", "Dämonen"],
  ["Duestere", "Düstere"],
  ["mentalitaet", "mentalität"],
  ["Gehaelter", "Gehälter"],
  ["Groessere", "Größere"],
  ["dentitaet", "dentität"],
  ["jaegern", "jägern"],
  ["kaempfer", "kämpfer"],
  ["Praesenz", "Präsenz"],
  ["Soeldner", "Söldner"],
  ["Unterschaetzen", "Unterschätzen"],
  ["Verfuehrung", "Verführung"],
  ["drueckt", "drückt"],
  ["maennlich", "männlich"],
  ["praezise", "präzise"],
  ["zaehl", "zähl"],
  ["schwacherem", "schwächerem"],
];

export function mitUmlauten(text: string): string {
  return UMSCHRIFT.reduce((t, [alt, neu]) => t.replaceAll(alt, neu), text);
}

/** Erster Satz einer Beschreibung, hoechstens `max` Zeichen. */
export function ersterSatz(text: string, max = 150): string {
  const satz = text.trim().split(/(?<=[.!?])\s+/)[0] ?? "";
  return satz.length <= max ? satz : `${satz.slice(0, max - 1).trimEnd()}…`;
}

export function teamWahlAnzeige(team: Team, identitaeten: ReadonlyArray<TeamIdentity> | undefined): TeamWahlAnzeige {
  const identitaet = identitaeten?.find((i) => i.teamId === team.teamId) ?? null;
  const aus: TeamWahlAnzeige = {};
  if (identitaet) aus.ausrichtung = { pow: identitaet.pow, spe: identitaet.spe, men: identitaet.men, soc: identitaet.soc };
  const zusammenfassung = createDefaultTeamStrategyProfile(team, identitaet).strategySummary;
  // Ohne eigene Beschreibung steht dort nur der Platzhalter „Default strategy profile …“: den zeigen wir nicht.
  if (zusammenfassung && !/^Default strategy profile/i.test(zusammenfassung)) {
    const text = mitUmlauten(zusammenfassung.trim());
    aus.schwerpunkt = ersterSatz(text);
    aus.beschreibung = text;
  }
  return aus;
}

/** Kern-Typen des Klubs, nur solange die Regel `teamKern` in diesem Spiel gilt. */
export function teamWahlKern(gameState: GameState, teamId: string): TeamWahlKern | undefined {
  const kern = teamKernAktivFuer(gameState) ? teamKernVon(teamId) : null;
  if (!kern) return undefined;
  return {
    haupt: [...new Set([...(kern.unter ?? []), ...(kern.rassen ?? []), ...(kern.eigen ?? []).map(traitAnzeige)])],
    zweit: [...new Set([...(kern.zweit?.unter ?? []), ...(kern.zweit?.rassen ?? [])])],
  };
}

const normiere = (v: number | undefined) => (typeof v !== "number" || !Number.isFinite(v) ? 5 : v > 10 ? v / 10 : v);

/**
 * Was der Vorstand erwartet. `wieGeladen` ist derselbe Stand mit den Normalisierungen des Ladens (General Manager in den Identitaeten):
 * der Schritt „Vorstand“ liest Charakter, Finanzwert und Ambition aus dem geladenen Spielstand, nicht aus dem rohen Anlege-Stand.
 */
export function teamWahlVorstand(gameState: GameState, wieGeladen: GameState, teamId: string): TeamWahlVorstand {
  const { charakter } = gespraechCharakter(wieGeladen, teamId);
  const identitaet = wieGeladen.teamIdentities?.find((i) => i.teamId === teamId);
  return {
    ziel: startZielText(gameState, teamId) ?? undefined,
    charakter,
    charakterName: CHARAKTER_TEXT[charakter].name,
    charakterSatz: CHARAKTER_TEXT[charakter].satz,
    finanzwert: normiere(identitaet?.finances),
    ambition: normiere(identitaet?.ambition),
  };
}
