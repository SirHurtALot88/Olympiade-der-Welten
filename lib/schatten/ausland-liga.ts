/**
 * AUF- UND ABSTIEG IM AUSLAND (29.12., Stempel `auslandAufAbstieg`, Doku `docs/regeln/schatten-welt.md`).
 *
 * Wo ein Klub HEUTE spielt, steht in `welt.teams[].liga`; `welt.aufAbstieg` haelt je Saisonende fest, wer gewechselt hat. Der Stamm
 * (`SCHATTEN_STAMM`) kennt nur die Liga beim Spielstart, deshalb lesen alle Rechen- und Anzeigestellen ueber `stammDerWelt`.
 * Ohne Wechsel ist das Ergebnis der Stamm selbst.
 */
import { losePlayoffDisziplinen, playoffPlaetze, playoffSiegChance, PLAYOFF_DUELLE, PLAYOFF_MIN_LIGA, PLAYOFF_SIEGE, PLAYOFF_SPIELE_MAX } from "@/lib/season/aufstieg-playoff";
import { RELEGATION_COUNT } from "@/lib/season/league-split";
import type { KontinentId, SchattenTeamStamm, SchattenWeltDaten } from "./schatten-typen";

/** Wer am Ende der Saison `saison` die Liga gewechselt hat (Klub-Kennungen). */
export type AuslandAufAbJahr = { saison: number; auf: string[]; ab: string[] };

type Welt = Pick<SchattenWeltDaten, "aufAbstieg"> | null | undefined;

const gemerkt = new WeakMap<AuslandAufAbJahr[], Map<string, readonly SchattenTeamStamm[]>>();

/** Liga (1 oder 2), in der der Klub in der Saison `saison` spielt bzw. gespielt hat; ohne `saison` die heutige. */
export function ligaDesKlubs(welt: Welt, klub: Pick<SchattenTeamStamm, "id" | "ligaStufe">, saison?: number): 1 | 2 {
  let liga = klub.ligaStufe;
  // Ein Wechsel am Ende von Saison N gilt ab Saison N + 1.
  for (const jahr of welt?.aufAbstieg ?? []) {
    if (saison !== undefined && jahr.saison >= saison) continue;
    if (jahr.auf.includes(klub.id)) liga = 1;
    else if (jahr.ab.includes(klub.id)) liga = 2;
  }
  return liga;
}

/** Der Stamm mit der Liga der Saison `saison` (ohne Angabe: die heutige). Gleiche Reihenfolge wie `stamm`. */
export function stammDerWelt(stamm: readonly SchattenTeamStamm[], welt: Welt, saison?: number): readonly SchattenTeamStamm[] {
  const jahre = welt?.aufAbstieg;
  if (!jahre?.length) return stamm;
  let jeSaison = gemerkt.get(jahre);
  if (!jeSaison) gemerkt.set(jahre, (jeSaison = new Map()));
  const schluessel = `${saison ?? "heute"}:${stamm.length}`;
  let sicht = jeSaison.get(schluessel);
  if (!sicht) {
    sicht = stamm.map((s) => {
      const liga = ligaDesKlubs(welt, s, saison);
      return liga === s.ligaStufe ? s : { ...s, ligaStufe: liga, ligaName: stamm.find((x) => x.kontinent === s.kontinent && x.ligaStufe === liga)?.ligaName ?? s.ligaName };
    });
    jeSaison.set(schluessel, sicht);
  }
  return sicht;
}

/**
 * WER WECHSELT, nach denselben Regeln wie bei uns: mit Playoff je zwei feste Auf- und Absteiger plus zwei Duelle (Liga 1 Platz N-3 und N-2
 * gegen Liga 2 Platz 4 und 3, Best of 3 in ausgelosten Disziplinen), ohne Playoff je drei. Rein und deterministisch.
 */
export function bestimmeAuslandAufAbstieg(input: {
  /** Stamm mit der Liga der abgelaufenen Saison. */
  stamm: ReadonlyArray<Pick<SchattenTeamStamm, "id" | "kontinent" | "ligaStufe">>;
  /** Platz je Klub in seiner Liga (1 = Meister); Gebiete mit fehlenden Plaetzen wechseln nicht. */
  plaetze: ReadonlyMap<string, number>;
  playoff: boolean;
  seasonId: string;
  staerke: (klubId: string, disziplinId: string) => number;
}): { auf: string[]; ab: string[] } {
  const auf: string[] = [];
  const ab: string[] = [];
  const gebiete = [...new Set(input.stamm.map((s) => s.kontinent))] as KontinentId[];
  for (const k of gebiete) {
    const liga = (stufe: 1 | 2) =>
      input.stamm
        .filter((s) => s.kontinent === k && s.ligaStufe === stufe && input.plaetze.has(s.id))
        .sort((a, b) => input.plaetze.get(a.id)! - input.plaetze.get(b.id)! || (a.id < b.id ? -1 : 1))
        .map((s) => s.id);
    const eins = liga(1);
    const zwei = liga(2);
    if (!input.playoff || eins.length < PLAYOFF_MIN_LIGA || zwei.length < PLAYOFF_MIN_LIGA) {
      const zahl = Math.min(RELEGATION_COUNT, eins.length, zwei.length);
      if (zahl === 0) continue;
      auf.push(...zwei.slice(0, zahl));
      ab.push(...eins.slice(eins.length - zahl));
      continue;
    }
    const p = playoffPlaetze(eins.length);
    auf.push(...zwei.slice(0, p.liga2AufstiegBis));
    ab.push(...eins.slice(p.liga1AbstiegVon - 1));
    const los = losePlayoffDisziplinen(`${input.seasonId}:${k}`, PLAYOFF_DUELLE * PLAYOFF_SPIELE_MAX);
    for (let i = 0; i < PLAYOFF_DUELLE; i += 1) {
      const oben = eins[p.liga1PlayoffVon - 1 + i]!;
      const unten = zwei[p.liga2PlayoffBis - 1 - i]!;
      let siegeOben = 0;
      let siegeUnten = 0;
      for (let s = 0; s < PLAYOFF_SPIELE_MAX && siegeOben < PLAYOFF_SIEGE && siegeUnten < PLAYOFF_SIEGE; s += 1) {
        const disziplin = los[i * PLAYOFF_SPIELE_MAX + s]!;
        const wurf = zahlAus(`${input.seasonId}|ausland-playoff|${oben}|${unten}|${s}`);
        if (wurf < playoffSiegChance(input.staerke(oben, disziplin), input.staerke(unten, disziplin))) siegeOben += 1;
        else siegeUnten += 1;
      }
      if (siegeUnten > siegeOben) {
        auf.push(unten);
        ab.push(oben);
      }
    }
  }
  return { auf, ab };
}

/** Eine feste Zahl in [0, 1) aus einem Text (kein Math.random). */
function zahlAus(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
