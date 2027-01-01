/**
 * POTENZIALSCHADEN JE SPIELTAG (01.01., Stempel `potenzialSchaden`). EINE Buchung nach dem vollstaendig gewerteten Spieltag, nach Leiden und
 * Folgeschaden: Was schwere Verletzungen und schwere bzw. chronische Leiden kosten, sinkt auch beim Potenzial (Schaetzung, wahrer Wert und die
 * Obergrenze des betroffenen Attributs). Rein, saatfest, idempotent. Gilt die Regel nicht, wird alles zurueckgegeben.
 *
 *   Verletzung: schwer und sehr schwer, sobald die Erholung abgeschlossen ist; abgezogen wird genau der bleibende Verlust.
 *   Leiden:     Stufe 3 oder chronisch, die Haelfte des Abzugs; nach der Heilung bleibt ein Fuenftel davon.
 *   Selten:     wer eine sehr schwere Verletzung oder ein schweres Leiden hinter sich bringt, waechst daran mental.
 */
import type { GameState, Player, PlayerGeneratorAttributeName, PlayerPotentialRecord, PotenzialSchadenZeile } from "@/lib/data/olyDataTypes";
import { leidenDef } from "@/lib/leiden/leiden-anzeige";
import { leidenRef } from "@/lib/leiden/leiden-wirkung";
import { unbelasteterWert } from "@/lib/leiden/attribut-abzug";
import { getPotentialBand } from "@/lib/progression/player-potential-service";
import { gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { potenzialSchadenAktivFuer } from "@/lib/resolve/potenzial-schaden";
import { saatAus, zufall } from "@/lib/schatten/schatten-kern";
import { reconcilePlayerPotentialRecordsForGameState } from "@/lib/scouting/player-potential-ceiling-service";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { restAbzug } from "@/lib/verletzung/verletzungs-schaden";
import { ARTEN, type VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";

export const POTENZIAL_SCHADEN_ZAHLEN = {
  /** Anteil des Leiden-Abzugs, der beim Potenzial zaehlt, solange das Leiden da ist. */
  leidenAnteil: 0.5,
  /** Davon bleibt nach der Heilung. */
  leidenBleibt: 0.2,
  /** Chance, an einer ueberstandenen sehr schweren Verletzung bzw. einem schweren Leiden mental zu wachsen. */
  gewachsenChance: 0.08,
  /** Punkte auf die Obergrenze von Wille und Entschlossenheit. */
  gewachsenPunkte: 6,
} as const;

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;
export type PotenzialSchadenScope = { saveId: string; seasonId: string; matchdayId: string };

const rund = (w: number) => Math.round(w * 100) / 100;
const mal = (w: Werte, f: number): Werte => Object.fromEntries(Object.entries(w).map(([a, p]) => [a, rund((p ?? 0) * f)])) as Werte;

/** Wie viele Potenzialpunkte (alte Skala) `werte` Attributpunkte ausmachen; negative Werte = Zugewinn (negatives Ergebnis). */
export function potenzialPunkte(gameState: GameState, player: Player, werte: Werte): number {
  const basis = { ...(player.attributeSheetStats as unknown as Record<string, number>) };
  for (const a of Object.keys(basis) as PlayerGeneratorAttributeName[]) basis[a] = unbelasteterWert(player, a) ?? basis[a]!;
  const ohne = { ...basis };
  for (const [a, p] of Object.entries(werte)) if (typeof ohne[a] === "number") ohne[a] -= p ?? 0;
  const auf = (w: Record<string, number>) => gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(w as never));
  return rund(auf(basis) - auf(ohne));
}

/** Schreibt `punkte`/`werte` auf Potenzial und Obergrenzen (Vorzeichen: positiv = abziehen). Liefert die wirklich gebuchten Werte. */
function wende(record: PlayerPotentialRecord, player: Player, werte: Werte, punkte: number): { record: PlayerPotentialRecord; werte: Werte } {
  const decken = record.hiddenAttributeCeiling ? { ...record.hiddenAttributeCeiling } : undefined;
  const gebucht: Werte = {};
  for (const [a, p] of Object.entries(werte) as [PlayerGeneratorAttributeName, number][]) {
    const decke = decken?.[a];
    if (!decken || decke == null) continue;
    // Eine Obergrenze rutscht nie unter den heutigen Wert (sonst hoebe der Abgleich sie wieder an).
    const heute = (player.attributeSheetStats as unknown as Record<string, number>)[a] ?? 0;
    const ab = p > 0 ? Math.min(p, Math.max(0, decke - heute)) : p;
    decken[a] = rund(decke - ab);
    gebucht[a] = rund(ab);
  }
  const score = record.hiddenPotentialScore == null ? undefined : rund(record.hiddenPotentialScore - punkte);
  return {
    record: {
      ...record,
      ...(score == null ? {} : { hiddenPotentialScore: score, potentialBand: getPotentialBand(score) }),
      ...(record.wahresPotenzial == null ? {} : { wahresPotenzial: rund(record.wahresPotenzial - punkte) }),
      ...(decken ? { hiddenAttributeCeiling: decken } : {}),
    },
    werte: gebucht,
  };
}

/** Mental gewachsen? Fest je Spielstand und Fall. */
function waechstDaran(saveId: string, ref: string): boolean {
  return zufall(saatAus(`${saveId}:${ref}:gewachsen`))() < POTENZIAL_SCHADEN_ZAHLEN.gewachsenChance;
}

function bucheSpieler(gameState: GameState, player: Player, start: PlayerPotentialRecord, scope: PotenzialSchadenScope) {
  let record = start;
  let spieler = player;
  const zeilen = [...(record.potenzialSchaeden ?? [])];
  const seit = { seasonId: scope.seasonId, matchdayId: scope.matchdayId };
  const kennt = (ref: string) => zeilen.some((z) => z.ref === ref);
  const neu = (ref: string, quelle: PotenzialSchadenZeile["quelle"], anlass: string, werte: Werte) => {
    const punkte = potenzialPunkte(gameState, spieler, werte);
    if (punkte === 0) return;
    const angewandt = wende(record, spieler, werte, punkte);
    record = angewandt.record;
    zeilen.push({ ref, quelle, seit, anlass, werte: angewandt.werte, punkte });
  };
  const gewachsen = (ref: string, anlass: string) => {
    const g = `gewachsen:${ref}`;
    const p = -POTENZIAL_SCHADEN_ZAHLEN.gewachsenPunkte;
    if (!kennt(g) && waechstDaran(scope.saveId, ref)) neu(g, "gewachsen", anlass, { will: p, determination: p });
  };

  // Schwere Verletzungen: erst wenn feststeht, was bleibt.
  const schaeden = spieler.verletzungsSchaeden?.map((s) => {
    if (!s.fertig || s.schwere === "mittel" || s.imPotenzial) return s;
    const ref = `verletzung:${s.id}`;
    const bleibt = restAbzug(s, s.dauer);
    const anlass = s.diagnose ?? ARTEN[s.art as VerletzungsArt]?.name ?? "Verletzung";
    neu(ref, "verletzung", anlass, bleibt);
    if (s.schwere === "sehr_schwer") gewachsen(ref, anlass);
    return { ...s, imPotenzial: bleibt };
  });
  if (schaeden?.some((s, i) => s !== spieler.verletzungsSchaeden![i])) spieler = { ...spieler, verletzungsSchaeden: schaeden };

  // Leiden: neue schwere oder chronische druecken, geheilte geben das meiste zurueck.
  const offen = new Set<string>();
  for (const l of spieler.leiden ?? []) {
    const ref = `${leidenRef(l)}:${l.seit.seasonId}:${l.seit.matchdayId}`;
    offen.add(ref);
    if (kennt(ref) || (l.start < 3 && l.dauer != null)) continue;
    const abzug = (spieler.attributAbzuege ?? []).find((z) => z.quelle === "leiden" && z.ref === leidenRef(l))?.werte;
    if (abzug) neu(ref, "leiden", leidenDef(l.id).name, mal(abzug, POTENZIAL_SCHADEN_ZAHLEN.leidenAnteil));
  }
  for (const [i, z] of [...zeilen].entries()) {
    if (z.quelle !== "leiden" || z.geheilt || offen.has(z.ref)) continue;
    const zurueck = 1 - POTENZIAL_SCHADEN_ZAHLEN.leidenBleibt;
    const punkte = rund(z.punkte * zurueck);
    const angewandt = wende(record, spieler, mal(z.werte, -zurueck), -punkte);
    record = angewandt.record;
    const werte = Object.fromEntries(Object.entries(z.werte).map(([a, p]) => [a, rund((p ?? 0) + (angewandt.werte[a as PlayerGeneratorAttributeName] ?? 0))])) as Werte;
    zeilen[i] = { ...z, werte, punkte: rund(z.punkte - punkte), geheilt: true };
    gewachsen(z.ref, z.anlass);
  }

  if (record === start && spieler === player && zeilen.every((z, i) => z === start.potenzialSchaeden?.[i])) return null;
  return { spieler, record: { ...record, potenzialSchaeden: zeilen } };
}

/** Alles zurueckgeben (Rueckweg). Ohne Zeilen derselbe Spielstand. */
export function entfernePotenzialSchaeden(gameState: GameState): GameState {
  if (!gameState.playerPotential?.some((r) => r.potenzialSchaeden)) return gameState;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const betroffen = new Set<string>();
  const playerPotential = gameState.playerPotential.map((start) => {
    if (!start.potenzialSchaeden) return start;
    const spieler = spielerVon.get(start.playerId);
    let record = start;
    if (spieler) for (const z of start.potenzialSchaeden) record = wende(record, spieler, mal(z.werte, -1), -z.punkte).record;
    betroffen.add(start.playerId);
    const zurueck = { ...record };
    delete zurueck.potenzialSchaeden;
    return zurueck;
  });
  const players = gameState.players.map((p) =>
    p.verletzungsSchaeden?.some((s) => s.imPotenzial) ? { ...p, verletzungsSchaeden: p.verletzungsSchaeden.map(({ imPotenzial: _weg, ...s }) => s) } : p,
  );
  return mitSternen({ ...gameState, players, playerPotential }, betroffen);
}

/** Sterne je Bereich folgen den Obergrenzen. */
function mitSternen(gameState: GameState, playerIds: Set<string>): GameState {
  return { ...gameState, playerPotential: reconcilePlayerPotentialRecordsForGameState({ gameState, playerIds: [...playerIds] }) };
}

export function buchePotenzialSchadenNachSpieltag(gameState: GameState, scope: PotenzialSchadenScope): GameState {
  if (!potenzialSchadenAktivFuer(gameState, scope.matchdayId)) return entfernePotenzialSchaeden(gameState);
  const records = new Map((gameState.playerPotential ?? []).map((r) => [r.playerId, r] as const));
  const neueRecords = new Map<string, PlayerPotentialRecord>();
  const players = gameState.players.map((player) => {
    const record = records.get(player.id);
    if (!record || (!player.verletzungsSchaeden && !player.leiden && !record.potenzialSchaeden)) return player;
    const gebucht = bucheSpieler(gameState, player, record, scope);
    if (!gebucht) return player;
    neueRecords.set(player.id, gebucht.record);
    return gebucht.spieler;
  });
  if (!neueRecords.size) return gameState;
  const playerPotential = gameState.playerPotential!.map((r) => neueRecords.get(r.playerId) ?? r);
  return mitSternen({ ...gameState, players, playerPotential }, new Set(neueRecords.keys()));
}
