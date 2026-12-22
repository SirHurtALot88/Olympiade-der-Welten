/**
 * KI-TALENT-EINSATZ (22.12., Stempel `kiTalentEinsatz`, Doku `docs/regeln/ki-talent-einsatz.md`): wann ein KI-Klub einem jungen Talent den Platz eines Staerkeren gibt.
 *
 * Laeuft NACH der normalen Zuteilung (die stellt rein nach Staerke auf) und tauscht einzelne Plaetze: hoechstens einer je Disziplin und Spieltag.
 *
 * WIE OFT: je Talent und Saison 3 bis 6 Einsaetze (auf 20 Spieltage, nach Entwicklungsneigung des Klubs), ehrgeizige und abstiegsbedrohte Klubs einen weniger.
 * Ein Talent ist "faellig", solange es hinter diesem Plan liegt. Kein Deckel: stellt die KI es nach Staerke ohnehin auf, spielt es oefter.
 *
 * WAS ES KOSTEN DARF (Anteil der Eignung des Ersetzten): klein ohne Anlass, mehr wenn der Stammspieler muede oder angeschlagen ist, wenn das Duell nach Schaetzung klar ist
 * oder die Saison entschieden ist. Je weiter das Talent hinter dem Plan liegt, desto mehr (weiche Bremse, keine Schwelle).
 *
 * WISSEN: eigene Spieler genau, den Gegner nur als Spanne der eigenen Scouting-Stufe (`gegnerSpanne`, dieselbe wie auf der Seite eines Menschen).
 * Rein, ohne node:-Importe.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { nachwuchsSchutzIds, nachwuchsWunschVon } from "@/lib/ai/ki-nachwuchs";
import { getFatiguePerformanceMultiplier } from "@/lib/fatigue/fatigue-calibration";
import { gegnerSpanne } from "@/lib/lineups/gegner-schaetzung";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { kiTalentEinsatzAktivFuer } from "@/lib/resolve/ki-talent-einsatz";
import { getEffectiveScoutingLevel } from "@/lib/scouting/facility-scout-pipeline-service";
import { getLeagueOf, ligaGroesseFuer } from "@/lib/season/league-split";
import { bestimmeZone } from "@/lib/season/saisonstand-modern-logik";
import { getOpponentOf } from "@/lib/season/season-fixture-schedule";
import { isViererPodDiscipline } from "@/lib/season/season-discipline-schedule";

/** @stellschraube Einsaetze der KI-Talente. */
export const KI_TALENT_EINSATZ = {
  /** Einsaetze je Talent und Saison bei 20 Spieltagen: Grundwert + Entwicklungsneigung (0 bis 1) x Spanne. */
  zielGrund: 3,
  zielNeigung: 3,
  /** So viele Einsaetze weniger plant ein ehrgeiziger bzw. abstiegsbedrohter Klub. */
  zielDruck: 1,
  spieltageBezug: 20,
  /** Erlaubter Verlust an Eignung (Anteil des Ersetzten). */
  verlustKlein: 0.12,
  verlustStammMuede: 0.3,
  verlustDuellKlar: 0.35,
  verlustSaisonEntschieden: 0.35,
  /** Je fehlendem Einsatz hinter dem Plan so viel mehr. */
  verlustJeRueckstand: 0.15,
  /** Ehrgeizige und abstiegsbedrohte Klubs nehmen nur diesen Teil des Verlusts hin. */
  druckFaktor: 0.6,
  /** Ab dieser Ambition gilt ein Klub als ehrgeizig. */
  ambitionEhrgeizig: 8,
  /** Stammspieler ab dieser Erschoepfung bzw. diesem Verletzungsrisiko ist "muede oder angeschlagen". */
  stammMuedeAb: 30,
  stammRisikoAb: 8,
  /** Ein Talent spielt nur frisch genug. */
  talentMuedeBis: 40,
  talentRisikoBis: 12,
  /** So viele Punkte (Eignung) muss der eigene Schnitt ueber oder unter der Spanne des Gegners liegen. */
  duellAbstand: 3,
  /** Ab diesem Anteil der Saison und ab diesem Spieltag (Tabelle aussagekraeftig). */
  entschiedenAbAnteil: 0.75,
  tabelleAbSpieltag: 4,
} as const;

export type TalentSeite = "d1" | "d2";

export type TalentKandidat = {
  playerId: string;
  /** Disziplin-Eignung auf dieser Seite (roh). */
  score: number;
  hatScore: boolean;
  fatigue: number;
  injuryRiskPercent: number;
  /** Nach Verletzung wieder dabei, aber noch nicht gesund. */
  angeschlagen: boolean;
};

export type TalentSeiteEingabe = {
  side: TalentSeite;
  disciplineId: string;
  slotCount: number;
  weight: number;
  /** Von der Zuteilung Gewaehlte. */
  gewaehlt: readonly string[];
};

export type TalentTausch = { side: TalentSeite; raus: string; rein: string; verlust: number; lage: TalentLage[] };

export type TalentLage = "klein" | "stamm_muede" | "duell_klar" | "saison_entschieden";

type KlubLage = { ziel: number; druck: boolean; entschieden: boolean };

/** Bisherige Einsaetze der Saison aus dem Trainingsverlauf (dieselbe Quelle wie die Entfaltung), ohne den laufenden Spieltag. */
export function einsaetzeBisher(player: Player | undefined, seasonId: string, matchdayId: string): number {
  const akku = player?.seasonTrainingAccumulator;
  if (!akku || akku.seasonId !== seasonId) return 0;
  let n = 0;
  for (const e of akku.verlauf ?? []) {
    if (e.s !== "t" || e.o || e.m === matchdayId) continue;
    if (e.y && Object.keys(e.y).length > 0) n += 1;
  }
  return n;
}

function klubLage(gameState: GameState, teamId: string, neigung: number, spieltag: number, spieltage: number): KlubLage {
  const k = KI_TALENT_EINSATZ;
  const ambition = gameState.teamIdentities?.find((i) => i.teamId === teamId)?.ambition ?? 0;
  const tier = getLeagueOf(gameState, teamId);
  const rank = gameState.seasonState.standings?.[teamId]?.rank ?? null;
  const groesse = ligaGroesseFuer(gameState);
  const mitPlayoff = aufstiegPlayoffFuer(gameState as never) === "neu";
  const zoneVon = (r: number) => bestimmeZone(tier, r, groesse, mitPlayoff);
  const tabelleZaehlt = rank != null && spieltag >= k.tabelleAbSpieltag;
  const zone = tabelleZaehlt ? zoneVon(rank) : null;
  const bedroht = tier === "liga1" && (zone === "abstieg" || zone === "playoff");
  const druck = ambition >= k.ambitionEhrgeizig || bedroht;
  // Entschieden: spaete Saison und weder oben noch nah an einer Zone.
  const entschieden =
    tabelleZaehlt &&
    spieltag > spieltage * k.entschiedenAbAnteil &&
    !(tier === "liga1" && rank <= 3) &&
    [rank - 2, rank, rank + 2].every((r) => r < 1 || zoneVon(r) === null || zoneVon(r) === "titel");
  const jeSaison = k.zielGrund + k.zielNeigung * neigung - (druck ? k.zielDruck : 0);
  return { ziel: (jeSaison * spieltage) / k.spieltageBezug, druck, entschieden };
}

/** Spanne des Gegner-Schnitts, wie ein Mensch an der Stelle dieses Klubs sie saehe (Prognose: die besten `slotCount` gesunden Spieler). */
function gegnerSchnittSpanne(gameState: GameState, teamId: string, matchdayId: string, disciplineId: string, slotCount: number): { min: number; max: number } | null {
  if (slotCount <= 0 || isViererPodDiscipline(disciplineId)) return null;
  const gegnerId = getOpponentOf(gameState, teamId, matchdayId);
  if (!gegnerId) return null;
  const kaderIds = new Set(gameState.rosters.filter((r) => r.teamId === gegnerId).map((r) => r.playerId));
  const kader = gameState.players.filter((p) => kaderIds.has(p.id));
  const beste = kader
    .filter((p) => !istVerletzt(gameState, p.id, gegnerId))
    .map((p) => p.disciplineRatings?.[disciplineId])
    .filter((w): w is number => typeof w === "number" && Number.isFinite(w))
    .sort((a, b) => b - a)
    .slice(0, slotCount);
  if (beste.length === 0) return null;
  const stufe = Math.round(kader.reduce((s, p) => s + getEffectiveScoutingLevel(gameState, teamId, p.id), 0) / kader.length);
  return gegnerSpanne({ wahr: beste.reduce((s, w) => s + w, 0) / beste.length, stufe, schluessel: `${teamId}|${gegnerId}|${disciplineId}|schnitt` });
}

/**
 * Die Tausche eines Spieltags; leer ohne Regel, fuer Menschen-Teams und ohne Talente. Rein: liest nur, aendert nichts.
 */
export function planeTalentEinsaetze(input: {
  gameState: GameState;
  teamId: string;
  matchdayId: string;
  seiten: readonly TalentSeiteEingabe[];
  /** Kandidat eines Spielers auf einer Seite (nur Kaderspieler). */
  kandidat: (playerId: string, side: TalentSeite) => TalentKandidat | null;
  /** Muss der Spieler ruhen oder ist er verletzt? */
  mussRuhen: (playerId: string) => boolean;
}): TalentTausch[] {
  const { gameState, teamId, matchdayId } = input;
  if (!kiTalentEinsatzAktivFuer(gameState, matchdayId)) return [];
  const wunsch = nachwuchsWunschVon(gameState, teamId, matchdayId);
  if (!wunsch) return [];
  const talentIds = [...nachwuchsSchutzIds(gameState, teamId)];
  if (talentIds.length === 0) return [];
  const k = KI_TALENT_EINSATZ;
  const spieltageIds = gameState.season?.matchdayIds ?? [];
  const spieltage = spieltageIds.length || k.spieltageBezug;
  const spieltag = Math.max(1, spieltageIds.indexOf(matchdayId) + 1);
  const lage = klubLage(gameState, teamId, wunsch.neigung, spieltag, spieltage);
  const seasonId = gameState.season.id;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));

  const talente = new Set(talentIds);
  const eingesetzt = new Set(input.seiten.flatMap((s) => [...s.gewaehlt]));
  // Wer am weitesten hinter dem Plan liegt, zuerst.
  const faellig = talentIds
    .filter((id) => !eingesetzt.has(id) && !input.mussRuhen(id))
    .map((id) => ({ id, rueckstand: (lage.ziel * spieltag) / spieltage - einsaetzeBisher(spieler.get(id), seasonId, matchdayId) }))
    .filter((t) => t.rueckstand > 0)
    .sort((a, b) => b.rueckstand - a.rueckstand || a.id.localeCompare(b.id));
  if (faellig.length === 0) return [];

  const wirksam = (c: TalentKandidat) => c.score * getFatiguePerformanceMultiplier(c.fatigue);
  const spannen = new Map(
    input.seiten.map((s) => [s.side, gegnerSchnittSpanne(gameState, teamId, matchdayId, s.disciplineId, s.slotCount)] as const),
  );
  // Schnitt der rohen Eignung (dieselbe Groesse wie die Gegner-Spanne).
  const schnitt = (ids: readonly string[], disciplineId: string) => {
    const werte = ids.map((id) => spieler.get(id)?.disciplineRatings?.[disciplineId]).filter((w): w is number => typeof w === "number");
    return werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null;
  };

  const tausche: TalentTausch[] = [];
  const belegteSeiten = new Set<TalentSeite>();
  for (const talent of faellig) {
    let beste: (TalentTausch & { kosten: number }) | null = null;
    for (const seite of input.seiten) {
      if (belegteSeiten.has(seite.side)) continue;
      const neu = input.kandidat(talent.id, seite.side);
      if (!neu || !neu.hatScore || neu.fatigue > k.talentMuedeBis || neu.injuryRiskPercent >= k.talentRisikoBis) continue;
      const spanne = spannen.get(seite.side) ?? null;
      for (const raus of seite.gewaehlt) {
        if (talente.has(raus)) continue;
        const stamm = input.kandidat(raus, seite.side);
        if (!stamm || !stamm.hatScore || !(wirksam(stamm) > 0)) continue;
        const verlust = Math.max(0, (wirksam(stamm) - wirksam(neu)) / wirksam(stamm));
        const lagen: TalentLage[] = [];
        let erlaubt: number = k.verlustKlein;
        if (stamm.fatigue >= k.stammMuedeAb || stamm.injuryRiskPercent >= k.stammRisikoAb || stamm.angeschlagen) {
          lagen.push("stamm_muede");
          erlaubt = Math.max(erlaubt, k.verlustStammMuede);
        }
        if (spanne) {
          const vorher = schnitt(seite.gewaehlt, seite.disciplineId);
          const nachher = schnitt(seite.gewaehlt.map((id) => (id === raus ? talent.id : id)), seite.disciplineId);
          // Klar vorn auch mit Talent, oder klar hinten auch ohne: am Ausgang aendert der Platz wenig.
          if ((nachher != null && nachher >= spanne.max + k.duellAbstand) || (vorher != null && vorher <= spanne.min - k.duellAbstand)) {
            lagen.push("duell_klar");
            erlaubt = Math.max(erlaubt, k.verlustDuellKlar);
          }
        }
        if (lage.entschieden) {
          lagen.push("saison_entschieden");
          erlaubt = Math.max(erlaubt, k.verlustSaisonEntschieden);
        }
        erlaubt += k.verlustJeRueckstand * talent.rueckstand;
        if (lage.druck) erlaubt *= k.druckFaktor;
        if (verlust > erlaubt) continue;
        // Billigster Platz: kleiner Verlust, in der weniger wichtigen Disziplin.
        const kosten = verlust * seite.weight;
        if (!beste || kosten < beste.kosten || (kosten === beste.kosten && raus.localeCompare(beste.raus) < 0)) {
          beste = { side: seite.side, raus, rein: talent.id, verlust, lage: lagen.length ? lagen : ["klein"], kosten };
        }
      }
    }
    if (!beste) continue;
    tausche.push({ side: beste.side, raus: beste.raus, rein: beste.rein, verlust: beste.verlust, lage: beste.lage });
    belegteSeiten.add(beste.side);
    eingesetzt.add(talent.id);
  }
  return tausche;
}
