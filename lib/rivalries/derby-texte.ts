/**
 * TEXTE DER LEBENDIGEN DERBYS (28.12.): Name des Wanderpokals und der Grund eines Derbys in einem Satz. Konkret und nur, was
 * im Spielstand steht. Ohne Vorfall und ohne feste Rivalitaet gibt es keinen Satz.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import { derbyPaar, derbyPokal } from "@/lib/rivalries/derby";
import { heimatVon, sindNachbarn } from "@/lib/welt/klub-heimat";

/** Kurzform eines Heimatorts fuer Pokalnamen; Orte ohne Eintrag heissen wie auf der Karte. */
const ORT_KURZ: Record<string, string> = {
  "Die Unterstadt": "Unterstadt",
  "Stützpunkt der Marines": "Marine",
  "Lager des Widerstands": "Widerstands",
  "Thron des Nordens": "Nordthron",
  "Feld aus Staub und Stahl": "Staubfeld",
  "Das verborgene Dorf": "Dorf",
  "Kriegslager der Clans": "Clanlager",
  "Lager der Amazonen": "Amazonen",
  "Revier der Wildtooth": "Wildtooth",
  "Die Sümpfe": "Sumpf",
  "Der Hain": "Hain",
  "Das Landefeld": "Landefeld",
  "Yanyas Schwertschule": "Schwertschul",
  "Shaolin-Kloster": "Kloster",
  "Schloss Dornhag": "Dornhag",
  "Mortis Hall": "Mortis",
  "Sin City": "Sin-City",
};

function ortKurz(teamId: string): string | null {
  const ort = heimatVon(teamId);
  return ort ? (ORT_KURZ[ort.name] ?? ort.name.replaceAll(" ", "-")) : null;
}

const klubName = (gameState: GameState, teamId: string) => gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;

/** Gleicher Ort: „Kolosseum-Stadtpokal“, Nachbarn: „…-Krug“, sonst „…-Pokal“. Alle maennlich („den …“ in den Zeitungstexten). */
export function pokalName(gameState: GameState, teamA: string, teamB: string): string {
  const [a, b] = derbyPaar(teamA, teamB).split("|") as [string, string];
  const ortA = ortKurz(a);
  const ortB = ortKurz(b);
  if (!ortA || !ortB) return `Pokal ${klubName(gameState, a)} gegen ${klubName(gameState, b)}`;
  if (ortA === ortB) return `${ortA}-Stadtpokal`;
  return `${ortA}-${ortB}-${sindNachbarn(a, b) ? "Krug" : "Pokal"}`;
}

/** Warum diese beiden ein Derby sind, in einem Satz; `null`, wenn es nichts zu erzaehlen gibt. */
export function derbyGrundSatz(gameState: GameState, teamA: string, teamB: string): string | null {
  const grund = gameState.seasonState.derbyLage?.paare[derbyPaar(teamA, teamB)]?.grund;
  if (!grund) {
    const abneigung = Math.min(getTeamRelationship(teamA, teamB)?.value ?? 0, getTeamRelationship(teamB, teamA)?.value ?? 0);
    return abneigung <= -2 ? "Eine alte Feindschaft, die schon vor dem ersten Anpfiff bestand." : null;
  }
  const von = klubName(gameState, grund.vonTeamId);
  const gegen = klubName(gameState, grund.gegenTeamId);
  const ortA = heimatVon(grund.vonTeamId);
  const ortB = heimatVon(grund.gegenTeamId);
  const vorne = !sindNachbarn(grund.vonTeamId, grund.gegenTeamId) ? "" : ortA && ortA.id === ortB?.id ? `Beide aus ${ortA.name}: ` : "Nachbarduell: ";
  const saison = grund.seasonId === gameState.season.id ? "" : ` (Saison ${/(\d+)$/.exec(grund.seasonId)?.[1] ?? "?"})`;
  if (grund.art === "wortbruch") return `${vorne}Wortbruch von ${von} gegenüber ${gegen}${saison}.`;
  if (grund.art === "weggeschnappt") {
    const spieler = gameState.players.find((p) => p.id === grund.playerId)?.name ?? "denselben Spieler";
    return `${vorne}Um ${spieler} boten beide, den Zuschlag bekam ${von}${saison}.`;
  }
  const [p1, p2] = grund.punkte ?? [0, 0];
  const tag = grund.spieltag ? `Am ${grund.spieltag}. Spieltag` : "Im direkten Duell";
  const satz = p1 === p2 ? `${tag}${saison} gab es keinen Sieger: ${von} gegen ${gegen} ${p1}:${p2}.` : `${tag}${saison} ging es knapp aus: ${von} gegen ${gegen} ${p1}:${p2}.`;
  return `${vorne}${satz}`;
}

/** Was mit dem Pokal dieser Paarung los ist, in einem Satz; `null` ohne Pokal. */
export function pokalStandSatz(gameState: GameState, teamA: string, teamB: string): string | null {
  const pokal = derbyPokal(gameState, teamA, teamB);
  if (!pokal) return null;
  return pokal.halterTeamId ? `${pokal.name}: steht bei ${klubName(gameState, pokal.halterTeamId)}.` : `${pokal.name}: noch nicht vergeben, das nächste Duell entscheidet.`;
}
