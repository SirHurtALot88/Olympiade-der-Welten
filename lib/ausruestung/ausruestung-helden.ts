/**
 * TRUHEN FUER HELDENTATEN (26.12., Gesamtkonzept Etappe 1, Paket P11). Zu den Ruhm-Truhen kommt je Heldentat ein Truhen-Gutschein,
 * auf dem der Anlass steht. Nie fuer Geld, KI-Klubs gleich (sie oeffnen Gutscheine wie jeden anderen), kein Deckel.
 *
 *   Sensation (`lib/season/sensation.ts`, dieselbe Funktion wie der Arenabote): Eisentruhe je Auftritt.
 *   Derbysieg (`lib/rivalries/derby.ts`, dieselbe Erkennung wie Moral und Stimmung): Holztruhe.
 *   Gehaltenes Versprechen (M8, `lib/morale/versprechen.ts`): Holztruhe fuer Einsaetze oder Rolle, je Spieler einmal je Saison.
 *     Das zugesagte Vertragsgespraech zaehlt nicht: ein beliebiges Angebot erfuellt es, das waere eine Truhe zum Abholen.
 *     Gebucht wird erst nach der Abrechnung der Zusagen (`bucheVersprechenTruhen`, Spieltagswechsel).
 *
 * Nur in Spielen mit Saisonkalender (Stempel `saisonKalender`, nur neue Spiele). Je Spieltag und Quelle genau einmal
 * (`gebucht["<seasonId>|<matchdayId>:helden"]` bzw. `:versprechen`); Sensation und Derby bucht der Aufrufer erst, wenn BEIDE Seiten stehen.
 * Ruhrt die Wertung nicht: nur `gameState.ausruestung`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { DISZIPLIN_LABEL, TRUHEN } from "@/lib/ausruestung/ausruestung-katalog";
import { leseTeam, mitVerlauf, schreibeTeam, sichereAusruestung } from "@/lib/ausruestung/ausruestung-lager";
import { ausruestungRegelFuer } from "@/lib/ausruestung/ausruestung-regel";
import type { TruhenArt } from "@/lib/ausruestung/ausruestung-typen";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { VERSPRECHEN_NR } from "@/lib/morale/versprechen";
import { derbyAm } from "@/lib/rivalries/derby";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { sensationenAm } from "@/lib/season/sensation";

export const HELDEN_TRUHE = { sensation: "eisen", derbysieg: "holz", versprechen: "holz" } as const satisfies Record<string, TruhenArt>;

export type Heldentat = { teamId: string; art: TruhenArt; anlass: string };

/** Die Heldentaten eines gewerteten Spieltags, die Sensationen zuerst. Rein. */
export function heldentatenAm(gameState: GameState, matchdayId: string, seasonId: string = gameState.season.id): Heldentat[] {
  const taten: Heldentat[] = sensationenAm(gameState, matchdayId, seasonId).map((s) => {
    const name = gameState.players.find((p) => p.id === s.playerId)?.name ?? "Ein Spieler";
    return { teamId: s.teamId, art: HELDEN_TRUHE.sensation, anlass: `Sensation: ${name}, Platz ${s.platz} in ${DISZIPLIN_LABEL[s.disciplineId] ?? s.disciplineId}` };
  });
  for (const { teamId } of gameState.teams) {
    const derby = derbyAm(gameState, teamId, matchdayId);
    if (derby?.ausgang !== "sieg") continue;
    const rivale = gameState.teams.find((t) => t.teamId === derby.rivaleTeamId)?.name ?? derby.rivaleTeamId;
    taten.push({ teamId, art: HELDEN_TRUHE.derbysieg, anlass: `Derbysieg gegen ${rivale}` });
  }
  return taten;
}

/** Die bei diesem Spieltagswechsel als gehalten abgerechneten Versprechen (Einsaetze, Rolle), erstmals je Spieler und Saison. Rein. */
export function gehalteneVersprechenAm(gameState: GameState, matchdayId: string): Heldentat[] {
  const seasonId = gameState.season.id;
  // Die Abrechnung schreibt `geschlossenSpieltag` = gewerteter Spieltag (1-basiert) + 1.
  const geschlossen = (gameState.season.matchdayIds?.indexOf(matchdayId) ?? -1) + 2;
  const gehalten = ereignisEintraege(gameState).filter(
    (e) => e.katalogNr === VERSPRECHEN_NR && e.seasonId === seasonId && e.zusage?.status === "gehalten" && e.zusage.art !== "vertrag",
  );
  const schon = new Set(gehalten.filter((e) => (e.zusage!.geschlossenSpieltag ?? 0) < geschlossen).map((e) => `${e.teamId}|${e.zusage!.spielerId}`));
  const taten: Heldentat[] = [];
  for (const e of gehalten) {
    const schluessel = `${e.teamId}|${e.zusage!.spielerId}`;
    if (e.zusage!.geschlossenSpieltag !== geschlossen || schon.has(schluessel)) continue;
    schon.add(schluessel);
    const name = gameState.players.find((p) => p.id === e.zusage!.spielerId)?.name ?? "einen Spieler";
    taten.push({ teamId: e.teamId, art: HELDEN_TRUHE.versprechen, anlass: `Versprechen an ${name} gehalten` });
  }
  return taten;
}

/** Bucht Gutscheine samt Anlass, je `schluessel` genau einmal. Ohne Heldentat oder schon gebucht: dieselbe Referenz. */
function schreibeTaten(gameState: GameState, schluessel: string, taten: readonly Heldentat[]): GameState {
  if (taten.length === 0 || gameState.ausruestung?.gebucht[schluessel]) return gameState;
  let aktuell = sichereAusruestung(gameState);
  aktuell = { ...aktuell, ausruestung: { ...aktuell.ausruestung!, gebucht: { ...aktuell.ausruestung!.gebucht, [schluessel]: true } } };
  for (const tat of taten) {
    const eintrag = aktuell.teams.find((t) => t.teamId === tat.teamId);
    if (!eintrag) continue;
    const team = leseTeam(aktuell, tat.teamId);
    const neu = {
      ...team,
      gutscheine: { ...team.gutscheine, [tat.art]: team.gutscheine[tat.art] + 1 },
      anlaesse: [...(team.anlaesse ?? []), { art: tat.art, text: tat.anlass }],
    };
    aktuell = schreibeTeam(
      aktuell,
      tat.teamId,
      mitVerlauf(neu, aktuell.ausruestung!.spieltage, `${tat.anlass}: ${TRUHEN[tat.art].name}`, eintrag.humanControlled === true),
    );
  }
  return aktuell;
}

/** Sensationen und Derbysiege eines gebuchten Spieltags gutschreiben. Ohne Kalender oder ohne Heldentat: dieselbe Referenz. */
export function bucheHeldenTruhen(gameState: GameState, matchdayResultId: string): GameState {
  const mr = (gameState.seasonState.matchdayResults ?? []).find((r) => r.id === matchdayResultId);
  if (!mr || !kalenderFuer(gameState)) return gameState;
  return schreibeTaten(gameState, `${mr.seasonId}|${mr.matchdayId}:helden`, heldentatenAm(gameState, mr.matchdayId, mr.seasonId));
}

/** Nach der Abrechnung der Zusagen: gehaltene Versprechen gutschreiben (die KI oeffnet sie in ihrer naechsten Runde). */
export function bucheVersprechenTruhen(gameState: GameState, matchdayId: string): GameState {
  if (!kalenderFuer(gameState) || !ausruestungRegelFuer(gameState, matchdayId).besitz) return gameState;
  return schreibeTaten(gameState, `${gameState.season.id}|${matchdayId}:versprechen`, gehalteneVersprechenAm(gameState, matchdayId));
}
