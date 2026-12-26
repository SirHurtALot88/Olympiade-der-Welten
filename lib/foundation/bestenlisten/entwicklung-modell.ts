/**
 * BESTENLISTE, ENTWICKLUNG (Chris, 26.12.): „dafür müsste es ne top liste geben wo man auch aufgedeckt sieht welche die top 20 und bottom 20
 * player sind (liga 1+2)“.
 *
 * Eine Zahl für beide Listen: der GEBUCHTE Zuwachs dieser Saison, also Attributwerte heute minus Saisonstart
 * (`seasonTrainingAccumulator.startAttribute`), ohne Prognose. Angezeigt als Schnitt je Attribut. Reine Anzeige.
 *
 * Fremde Attributbögen fehlen im Browser. Deshalb rechnet der Server je Spieler nur die Summe über alle zwölf aus und gibt nur diese mit
 * (`seasonState.foundationSaisonZuwachs`, nie zurückgeschrieben); die einzelnen Werte bleiben verdeckt.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { getLeagueOf } from "@/lib/season/league-split";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";

export const ENTWICKLUNG_PLAETZE = 20;

export type SaisonZuwachsProjektion = { saisonId: string; summen: Record<string, number> };

/** Summe der Veränderung über alle zwölf Attribute seit Saisonstart; `null` ohne Startwert oder Attributbogen. */
function summeSeitSaisonstart(gameState: GameState, player: Player): number | null {
  const akku = player.seasonTrainingAccumulator;
  if (!akku || akku.seasonId !== gameState.season.id || !akku.startAttribute) return null;
  let summe = 0;
  for (const attribut of PROGRESSION_ATTRIBUTE_ORDER) {
    const start = akku.startAttribute[attribut];
    const heute = player.attributeSheetStats?.[attribut];
    if (typeof start !== "number" || typeof heute !== "number" || !Number.isFinite(heute - start)) return null;
    // Je Attribut auf zwei Stellen wie im Spielerprofil (`baueSaisonFortschritt`), damit beide dieselbe Summe zeigen.
    summe += Math.round((heute - start) * 100) / 100;
  }
  return Math.round(summe * 100) / 100;
}

/** Fehlt der Bogen schon (Spielstand ist bereits kompakt), bleibt der mitgebrachte Eintrag derselben Saison. */
export function projiziereSaisonZuwachs(gameState: GameState): SaisonZuwachsProjektion {
  const saisonId = gameState.season?.id ?? gameState.seasonState?.seasonId ?? "";
  const mitgebracht = gameState.seasonState?.foundationSaisonZuwachs;
  const bisher = mitgebracht?.saisonId === saisonId ? mitgebracht.summen : null;
  const summen: Record<string, number> = {};
  for (const player of gameState.players ?? []) {
    const summe = summeSeitSaisonstart(gameState, player) ?? bisher?.[player.id];
    if (summe != null) summen[player.id] = summe;
  }
  return { saisonId, summen };
}

export type EntwicklungsZeile = {
  /** Platz unter allen Gewerteten der Auswahl, 1 = größter Zuwachs. */
  rang: number;
  playerId: string;
  name: string;
  klasse: string;
  portraitSrc: string | null;
  initials: string;
  teamId: string;
  liga: 1 | 2 | null;
  summe: number;
  schnitt: number;
};

export type EntwicklungsListen = {
  auf: EntwicklungsZeile[];
  ab: EntwicklungsZeile[];
  /** Spieler mit Kaderplatz in der Auswahl, die einen Saisonstart-Wert haben. */
  gewertet: number;
};

/** Alle Kaderspieler der Ligen 1 und 2 (ohne Ligen: alle Kaderspieler), nach Zuwachs absteigend. */
export function baueEntwicklungsRangliste(gameState: GameState): Array<Omit<EntwicklungsZeile, "rang">> {
  const { summen } = projiziereSaisonZuwachs(gameState);
  const zweiLigen = Object.keys(gameState.seasonState.leagueByTeamId ?? {}).length > 0;
  const spieler = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  const zeilen: Array<Omit<EntwicklungsZeile, "rang">> = [];
  for (const eintrag of gameState.rosters ?? []) {
    const player = spieler.get(eintrag.playerId);
    const summe = summen[eintrag.playerId];
    if (!player || summe == null) continue;
    const tier = getLeagueOf(gameState, eintrag.teamId);
    if (zweiLigen && !tier) continue;
    zeilen.push({
      playerId: player.id,
      name: player.name,
      klasse: player.className ?? "",
      portraitSrc: getPlayerPortraitMediaModel(player).thumbSrc,
      initials: getPlayerPortraitInitials(player.name),
      teamId: eintrag.teamId,
      liga: tier === "liga1" ? 1 : tier === "liga2" ? 2 : null,
      summe,
      schnitt: summe / PROGRESSION_ATTRIBUTE_ORDER.length,
    });
  }
  return zeilen.sort((a, b) => b.summe - a.summe || a.name.localeCompare(b.name, "de"));
}

export function entwicklungsListen(rangliste: ReadonlyArray<Omit<EntwicklungsZeile, "rang">>, liga: 1 | 2 | null): EntwicklungsListen {
  const feld = (liga == null ? rangliste : rangliste.filter((z) => z.liga === liga)).map((z, i) => ({ ...z, rang: i + 1 }));
  return {
    auf: feld.slice(0, ENTWICKLUNG_PLAETZE),
    ab: feld.slice(-ENTWICKLUNG_PLAETZE).reverse(),
    gewertet: feld.length,
  };
}
