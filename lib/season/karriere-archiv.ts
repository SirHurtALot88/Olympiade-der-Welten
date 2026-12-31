/**
 * KARRIERE-ARCHIV JE SAISON (22.12., Karriereseite, `docs/design/karriereseite-22-12.md`).
 *
 * WARUM: Der Saisonschnappschuss hält Spieler im Ausland bisher nur mit ihrer Stärke (`ovrLigaOhneEinsatz`), die Auslandswertung
 * (`schattenWelt.wertung`) wird mit dem ersten Spieltag der neuen Saison überschrieben, und die Einzelzeilen mit dem Spieltag
 * einer Medaille fallen beim Verdichten weg (`rueckblick-kompakt.ts`). Ohne diesen Zusatz wüsste eine spätere Karriereseite nicht,
 * in welcher Welt ein Spieler war, was er dort gemacht hat und wann er auf dem Podest stand.
 *
 * KLEIN GEHALTEN: je Eintrag ein kurzes Feld (gemessen rund 240 KB je Saison (gepackt 70 KB) bei 2.200 Auslandsspielern samt Ausfällen, wenige KB für Bank und Podest).
 * Nur geschrieben, nie in eine Wertung gelesen. Ein eigenes Feld am Schnappschuss, darum übersteht es das Verdichten.
 * Saisons vor dieser Änderung haben es nicht: dort steht auf der Karriereseite „–“.
 */
import type { DisciplineResultRecord, GameState, KarriereArchiv } from "@/lib/data/olyDataTypes";
import type { SeasonPlayerPointLedgerEntry } from "@/lib/foundation/season-points-ledger";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { mittelDerZwoelfAttribute } from "@/lib/resolve/staerke-anker";
import { schattenPlaetze } from "@/lib/schatten/schatten-wertung-spielstand";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

export const KARRIERE_ARCHIV_VERSION = 1 as const;

const zweiStellen = (x: number) => Math.round(x * 100) / 100;
const zahlOderNull = (x: number | null | undefined) => (typeof x === "number" && Number.isFinite(x) ? zweiStellen(x) : null);

/** Echter Schnitt der zwölf Attribute am Saisonende (daraus zeigt die Karriere die Stärke). Unsere eingesetzten Spieler haben ihn in der Entwicklung. */
const schnittVon = (player: GameState["players"][number] | undefined) => zahlOderNull(player ? mittelDerZwoelfAttribute(player) : null);

/**
 * SPIELER DES SPIELS (wie der Stern am Spielende): wer in einem Duell (eine Disziplin an einem Spieltag, beide Teams; beim
 * Mini-DM die Vierergruppe) die meisten PP holt. Gleichstand zählt für alle. Ohne bekannten Gegner wird nichts geraten.
 */
export function spielBesteEintraege<T extends Pick<SeasonPlayerPointLedgerEntry, "matchdayResultId" | "disciplineId" | "teamId" | "points">>(
  ledger: ReadonlyArray<T>,
  ergebnisse: ReadonlyArray<Pick<DisciplineResultRecord, "matchdayResultId" | "disciplineId" | "teamId" | "opponentTeamId" | "miniDmPod">>,
): T[] {
  const duellVon = new Map<string, string>();
  for (const e of ergebnisse) {
    const duell = e.miniDmPod?.podId ?? (e.opponentTeamId ? [e.teamId, e.opponentTeamId].sort().join("+") : null);
    if (duell) duellVon.set(`${e.matchdayResultId}|${e.disciplineId}|${e.teamId}`, `${e.matchdayResultId}|${e.disciplineId}|${duell}`);
  }
  const beste = new Map<string, { pp: number; eintraege: T[] }>();
  for (const eintrag of ledger) {
    const duell = duellVon.get(`${eintrag.matchdayResultId}|${eintrag.disciplineId}|${eintrag.teamId}`);
    const pp = zweiStellen(eintrag.points);
    if (!duell || !(pp > 0)) continue;
    const bisher = beste.get(duell);
    if (!bisher || pp > bisher.pp) beste.set(duell, { pp, eintraege: [eintrag] });
    else if (pp === bisher.pp) bisher.eintraege.push(eintrag);
  }
  return [...beste.values()].flatMap((b) => b.eintraege);
}

/**
 * Wo standen die Auslandsspieler dieser Saison? Nur, solange die Welt noch zu dieser Saison gehört: Nach dem Jahresabschluss
 * (`letzterAbschluss`) sind die Klubkader schon die der nächsten Saison, dann wird nichts geraten.
 */
function auslandZeilen(gameState: GameState, seasonId: string): KarriereArchiv["ausland"] {
  const welt = gameState.schattenWelt;
  if (!welt || gameState.season.id !== seasonId) return [];
  const saison = parseSeasonNumber(seasonId);
  if (welt.letzterAbschluss >= saison) return [];
  const wertung = welt.wertung && welt.wertung.saison === saison ? welt.wertung : null;
  const plaetze = wertung ? schattenPlaetze(gameState) : null;
  const platzVon = new Map(SCHATTEN_STAMM.map((s, i) => [s.id, plaetze?.[i] || null] as const));
  const ppVon = new Map((wertung?.spieler ?? []).map((z) => [z[0], z] as const));
  const marktwertVon = new Map(gameState.players.map((p) => [p.id, p.marketValue] as const));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const zeilen: KarriereArchiv["ausland"] = [];
  const erfasst = new Set<string>();
  const zeile = (playerId: string, klubId: string | null, gehalt: number | null) => {
    const pp = ppVon.get(playerId);
    erfasst.add(playerId);
    zeilen.push([
      playerId,
      klubId,
      klubId ? platzVon.get(klubId) ?? null : null,
      // Ohne Wertung ist die Punktzahl unbekannt, mit Wertung ist „nicht gespielt“ eine echte Null.
      wertung ? pp?.[1] ?? 0 : null,
      wertung ? pp?.[2] ?? 0 : null,
      zahlOderNull(gehalt),
      zahlOderNull(marktwertVon.get(playerId)),
      schnittVon(spielerVon.get(playerId)),
    ]);
  };
  for (const team of welt.teams) for (const vertrag of team.spieler) zeile(vertrag.p, team.id, vertrag.g);
  // Wer in dieser Saison im Ausland gespielt hat und inzwischen zurückgeholt wurde: der Klub steht in der Transfer-Historie.
  for (const playerId of ppVon.keys()) {
    if (erfasst.has(playerId)) continue;
    const zurueck = gameState.transferHistory.find(
      (t) => t.playerId === playerId && t.seasonId === seasonId && istAuslandKlubId(t.fromTeamId),
    );
    zeile(playerId, zurueck?.fromTeamId ?? null, null);
  }
  return zeilen;
}

export function baueKarriereArchiv(input: {
  gameState: GameState;
  seasonId: string;
  ledger: ReadonlyArray<SeasonPlayerPointLedgerEntry>;
  /** Spieler mit eigener Zeile im Schnappschuss (die brauchen keinen Bank-Eintrag). */
  mitEinsatz: ReadonlySet<string>;
}): KarriereArchiv {
  const { gameState, seasonId } = input;
  const spieltagNr = new Map((gameState.season.matchdayIds ?? []).map((id, i) => [id, i + 1] as const));
  const podeste: KarriereArchiv["podeste"] = [];
  for (const eintrag of input.ledger) {
    const rang = eintrag.rankInDiscipline;
    const tag = eintrag.matchdayId ? spieltagNr.get(eintrag.matchdayId) : undefined;
    if (eintrag.seasonId !== seasonId || !tag || !(rang >= 1 && rang <= 3)) continue;
    podeste.push([eintrag.playerId, tag, eintrag.disciplineId, rang]);
  }
  const spielBeste: KarriereArchiv["spielBeste"] = spielBesteEintraege(
    input.ledger.filter((e) => e.seasonId === seasonId),
    gameState.seasonState.disciplineResults ?? [],
  ).flatMap((e) => {
    const tag = e.matchdayId ? spieltagNr.get(e.matchdayId) : undefined;
    return tag ? [[e.playerId, tag, e.disciplineId] as [string, number, string]] : [];
  });
  const laufend = gameState.season.id === seasonId;
  const bank: KarriereArchiv["bank"] = laufend
    ? gameState.rosters
        .filter((r) => !input.mitEinsatz.has(r.playerId))
        .map((r) => {
          const player = gameState.players.find((p) => p.id === r.playerId);
          return [r.playerId, r.teamId, zahlOderNull(r.salary), zahlOderNull(player?.marketValue), schnittVon(player)];
        })
    : [];
  const wertung = gameState.schattenWelt?.wertung;
  const ausfaelle: KarriereArchiv["ausfaelle"] =
    laufend && wertung && wertung.saison === parseSeasonNumber(seasonId)
      ? (wertung.verletzungen ?? []).map((v) => [v[0], v[1], v[2], v[3] ?? null])
      : [];
  // Echter Marktwert (nur Marktwert-Modell): nur Kader und eingesetzte Spieler, nicht die Tausenden im Ausland (Spielstandgröße).
  const marktwerte: Record<string, number> = {};
  if (laufend && marktwertModellAktivFuer(gameState)) {
    const gesucht = new Set([...gameState.rosters.map((r) => r.playerId), ...input.mitEinsatz]);
    for (const player of gameState.players) {
      if (!gesucht.has(player.id)) continue;
      const wert = zahlOderNull(marktwertFuer(gameState, player));
      if (wert != null) marktwerte[player.id] = wert;
    }
  }
  return {
    version: KARRIERE_ARCHIV_VERSION,
    ausland: auslandZeilen(gameState, seasonId),
    ausfaelle,
    bank,
    podeste,
    spielBeste,
    ...(Object.keys(marktwerte).length > 0 ? { marktwerte } : {}),
  };
}

/**
 * Ein neu gebauter Schnappschuss derselben Saison darf nichts verlieren, was nur im Moment des Saisonendes zu wissen war: Ist die
 * Welt inzwischen weiter, bleibt der alte Teil stehen.
 */
export function uebernimmKarriereArchiv(alt: KarriereArchiv | null | undefined, neu: KarriereArchiv | null | undefined): KarriereArchiv | undefined {
  if (!alt) return neu ?? undefined;
  if (!neu) return alt;
  return {
    version: KARRIERE_ARCHIV_VERSION,
    ausland: neu.ausland.length > 0 ? neu.ausland : alt.ausland,
    ausfaelle: neu.ausfaelle.length > 0 ? neu.ausfaelle : alt.ausfaelle,
    bank: neu.bank.length > 0 ? neu.bank : alt.bank,
    podeste: neu.podeste.length > 0 ? neu.podeste : alt.podeste,
    spielBeste: neu.spielBeste.length > 0 ? neu.spielBeste : alt.spielBeste,
    ...(neu.marktwerte || alt.marktwerte ? { marktwerte: neu.marktwerte ?? alt.marktwerte } : {}),
  };
}
