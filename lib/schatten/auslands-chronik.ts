/**
 * CHRONIK DER AUSLANDSKLUBS (2.1.27): schreibt rund um die beiden Fenster der Auslandswelt (Saisonmitte, Saisonende) mit, wer wohin gewechselt ist
 * (mit Ablöse), und beim Saisonende die Finanzen jedes Klubs. REINE MITSCHRIFT: kein Wert, keine Reihenfolge, kein Zufall ändert sich, keine
 * Rechenstelle liest sie. Wechsel mit unseren Teams stehen weiter nur in `transferHistory` (nichts doppelt).
 */
import schattenTeamsJson from "@/data/source/schatten-teams.json";
import type { GameState } from "@/lib/data/olyDataTypes";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

import { mitMitschrift, type Buchung } from "./kontobuch";
import type { AuslandsChronik, SchattenTeamStamm, SchattenWeltDaten } from "./schatten-typen";

const SCHATTEN_STAMM = (schattenTeamsJson as unknown as { teams: SchattenTeamStamm[] }).teams;

/** So viele Saisons bleiben stehen (wie `verlauf` der Welt); ältere fallen weg, damit der Spielstand klein bleibt. */
export const CHRONIK_SAISONS = 5;
export const CHRONIK_FELDER = 5;

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Die Wechsel zwischen zwei Ständen der Welt: Klubwechsel, Zugang aus dem freien Pool, Abgang in den Pool. */
export function auslandsWechselZwischen(input: {
  vorher: GameState;
  nachher: GameState;
  saison: number;
  wann: 0 | 1;
  buchungen: readonly Buchung[];
}): AuslandsChronik["wechsel"] {
  const { vorher, nachher, saison, wann, buchungen } = input;
  const alt = vorher.schattenWelt;
  const neu = nachher.schattenWelt;
  if (!alt || !neu) return [];
  const klubVon = (welt: SchattenWeltDaten) => new Map(welt.teams.flatMap((t) => t.spieler.map((v) => [v.p, t.id] as const)));
  const a = klubVon(alt);
  const b = klubVon(neu);
  // Wer bei uns war oder ist, gehört in die `transferHistory`.
  const unsere = new Set([...vorher.rosters, ...nachher.rosters].map((r) => r.playerId));
  const index = new Map(SCHATTEN_STAMM.map((s, i) => [s.id, i] as const));
  const mw = new Map(nachher.players.map((p) => [p.id, p.marketValue] as const));
  const abloese = new Map<string, number>();
  for (const x of buchungen) {
    if (x.art !== "abloese_erhalten" || !x.gruppe) continue;
    const spieler = x.gruppe.slice(x.gruppe.lastIndexOf(":") + 1);
    abloese.set(`${spieler}|${x.klub}`, x.betrag);
  }
  const out: AuslandsChronik["wechsel"] = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const von = a.get(id);
    const an = b.get(id);
    if (von === an || unsere.has(id)) continue;
    out.push([saison, wann, id, von ? (index.get(von) ?? -1) : -1, an ? (index.get(an) ?? -1) : -1, r1(von ? (abloese.get(`${id}|${von}`) ?? 0) : 0), r1(mw.get(id) ?? 0)]);
  }
  return out;
}

function saisonZeile(nachher: GameState, buchungen: readonly Buchung[]): number[] {
  const mw = new Map(nachher.players.map((p) => [p.id, p.marketValue] as const));
  const ein = new Map<string, number>();
  const gehalt = new Map<string, number>();
  for (const x of buchungen) {
    if (x.art === "einnahmen") ein.set(x.klub, (ein.get(x.klub) ?? 0) + x.betrag);
    if (x.art === "gehalt") gehalt.set(x.klub, (gehalt.get(x.klub) ?? 0) - x.betrag);
  }
  const klubs = new Map(nachher.schattenWelt?.teams.map((t) => [t.id, t] as const));
  return SCHATTEN_STAMM.flatMap((s) => {
    const t = klubs.get(s.id);
    if (!t) return [0, 0, 0, 0, 0];
    return [
      r1(t.spieler.reduce((sum, v) => sum + (mw.get(v.p) ?? 0), 0)),
      r1(t.spieler.reduce((sum, v) => sum + v.g, 0)),
      r1(t.kasse),
      r1(ein.get(s.id) ?? 0),
      r1(gehalt.get(s.id) ?? 0),
    ];
  });
}

/** Führt ein Fenster (`mitte`) oder den Jahresabschluss (`ende`) aus und hängt die Mitschrift an die Welt. */
export function mitAuslandsChronik(vorher: GameState, wann: "mitte" | "ende", fn: () => GameState): GameState {
  const saison = parseSeasonNumber(vorher.season.id);
  const { ergebnis: nachher, buchungen } = mitMitschrift(saison, fn);
  const welt = nachher.schattenWelt;
  if (!welt || !vorher.schattenWelt || welt === vorher.schattenWelt) return nachher;
  // Der Jahresabschluss zählt nur, wenn er wirklich gerechnet hat (nie zweimal je Saison).
  const abgeschlossen = wann === "ende" && welt.letzterAbschluss > vorher.schattenWelt.letzterAbschluss;
  if (wann === "ende" && !abgeschlossen) return nachher;
  const alt = welt.chronik ?? { seit: saison, saisons: [], wechsel: [] };
  const wechsel = [...alt.wechsel, ...auslandsWechselZwischen({ vorher, nachher, saison, wann: wann === "mitte" ? 0 : 1, buchungen })];
  const saisons = abgeschlossen ? [...alt.saisons.filter((z) => z.saison !== saison), { saison, w: saisonZeile(nachher, buchungen) }] : alt.saisons;
  const ab = saison - CHRONIK_SAISONS + 1;
  const chronik: AuslandsChronik = { seit: Math.max(alt.seit, ab), saisons: saisons.filter((z) => z.saison >= ab), wechsel: wechsel.filter((w) => w[0] >= ab) };
  return { ...nachher, schattenWelt: { ...welt, chronik } };
}
