/**
 * WIRKUNG DER TRAININGSGEBÄUDE AUF DEN EIGENEN KADER (24.12., Gesamtpaket Wirtschaft und Gebäude, Scheibe 5). Reine Anzeige, nichts hier schreibt in den Spielstand.
 *
 * Chris, 24.12.: die Karte zeigt, was die nächste Stufe dem eigenen Kader bei der aktuellen Trainingsauswahl in Attributpunkten bringt, und wie viel ein
 * Spezialgebäude je betroffenem Spieler mehr bringt als das allgemeine Trainingszentrum.
 *
 * Gezeigt = gebucht: gerechnet wird mit `prognostiziereSaisonEntwicklung` (dieselbe Rechnung wie die Buchung je Spieltag), ganze Saison, Trainingsziel und
 * Intensität wie heute eingestellt, Erschöpfung 0. Geändert wird nur `seasonState.teamFacilities` des Teams in einer Kopie.
 * Ein anderes Trainingsgebäude, das schon bezahlt im Bau ist, zählt als fertig: es wirkt fast die ganze Saison mit (Stapelbremse).
 *
 * „Punkte“ = Summe der zwölf Attribute je Spieler und Saison.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player, PlayerTrainingsZiel, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import { leseGebaeudeBau } from "@/lib/facilities/facility-bauzeit";
import { SPECIALIST_WING_VARIANTS, type SpecialistWingVariant } from "@/lib/facilities/facility-catalog";
import { getFacilityLevel, getTeamFacilityState, normalizeSpecialistVariant } from "@/lib/facilities/facility-effects";
import { chooseSpecialistWingVariantForTeam } from "@/lib/facilities/specialist-wing-variant-choice";
import { GEBAEUDE_WERTE } from "@/lib/resolve/gebaeude-werte";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeTrainingsZiel, routeFuerProfil, trainingsProfilFuerZiel } from "@/lib/training/spieltag-training";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { wachstumsFaktorenFuer } from "@/lib/training/wachstums-formel-tag";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export const TRAININGSGEBAEUDE = ["training_center", "academy", "specialist_wing"] as const;
export type TrainingsgebaeudeId = (typeof TRAININGSGEBAEUDE)[number];

export function istTrainingsgebaeude(id: string): id is TrainingsgebaeudeId {
  return (TRAININGSGEBAEUDE as readonly string[]).includes(id);
}

/** Ab diesem Zuwachs zählt ein Spieler als betroffen (darunter rundet die Anzeige auf +0,0). */
const SPUERBAR = 0.05;

export type GebaeudeWirkungSpieler = { playerId: string; name: string; punkte: number };
export type GebaeudeWirkungOhne = { playerId: string; name: string; grund: string };

export type GebaeudeWirkung = {
  facilityId: TrainingsgebaeudeId;
  /** Nur Spezialtrakt: die gerechnete Richtung. */
  variante: SpecialistWingVariant | null;
  /** Verglichen wird Stufe `von` gegen Stufe `bis`: die nächste Stufe; auf der höchsten Stufe die jetzige gegen „ohne Gebäude“. */
  von: number;
  bis: number;
  kaderGroesse: number;
  /** Summe der Punkte je Saison, die `bis` gegenüber `von` dem ganzen Kader bringt. */
  kaderPunkte: number;
  /** Schnitt je betroffenem Spieler. */
  jeBetroffenem: number;
  betroffene: GebaeudeWirkungSpieler[];
  ohne: GebaeudeWirkungOhne[];
  /**
   * Spezialgebäude gegen Trainingszentrum, für DIESELBEN betroffenen Spieler, gleiche Stufe `bis`, jedes Gebäude allein gerechnet (gegen „keins der drei“).
   * `null` beim Trainingszentrum oder ohne betroffene Spieler.
   */
  vergleich: { stufe: number; spezialJe: number; zentrumJe: number } | null;
  /** Ein anderes Trainingsgebäude steht schon (oder ist im Bau): dann ist `betroffene` nicht „allein gebaut“. */
  nebenAnderen: boolean;
  /** Ein anderes Trainingsgebäude steht schon und die Stapelbremse greift: dann zählt von den schwächeren nur dieser Anteil in Prozent. */
  stapelAnteilPct: number | null;
};

export type GebaeudeWirkungAntwort = { kaderLeer: true } | ({ kaderLeer: false } & GebaeudeWirkung);

const r2 = (x: number) => Math.round(x * 100) / 100;
const summe = (werte: number[]) => werte.reduce((a, b) => a + b, 0);
const mittel = (werte: number[]) => (werte.length ? summe(werte) / werte.length : 0);

function modusVon(player: Player): PlayerTrainingMode {
  return player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";
}

/**
 * Kopie des Spielstands, in der dem Team die angegebenen Gebäude hingestellt sind (Zustand 100). `stufe: 0` = abgerissen.
 * `nur` leert zuerst alle drei Trainingsgebäude samt Sponsor-Leihen darauf (für die „jedes allein“-Rechnung).
 */
function mitGebaeuden(
  gameState: GameState,
  teamId: string,
  bau: Partial<Record<TrainingsgebaeudeId, number>>,
  variante: SpecialistWingVariant,
  nur = false,
): GameState {
  const bisher = gameState.seasonState.teamFacilities?.[teamId]?.facilities ?? {};
  const facilities: Record<string, unknown> = { ...bisher };
  if (nur) for (const id of TRAININGSGEBAEUDE) delete facilities[id];
  for (const [id, level] of Object.entries(bau) as Array<[TrainingsgebaeudeId, number]>) {
    facilities[id] =
      level > 0
        ? { ...(bisher as Record<string, object>)[id], level, enabled: true, conditionPct: 100, disabledReason: undefined, ...(id === "specialist_wing" ? { activeVariant: variante } : {}) }
        : { level: 0, enabled: false, conditionPct: 100 };
  }
  const leihen = gameState.seasonState.sponsorLeihgabenByTeamId?.[teamId];
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      teamFacilities: { ...gameState.seasonState.teamFacilities, [teamId]: { facilities: facilities as TeamFacilityCollection["facilities"] } },
      ...(nur && leihen
        ? { sponsorLeihgabenByTeamId: { ...gameState.seasonState.sponsorLeihgabenByTeamId, [teamId]: leihen.filter((l) => !istTrainingsgebaeude(l.facilityId)) } }
        : {}),
    },
  };
}

export function berechneGebaeudeWirkung(input: {
  gameState: GameState;
  teamId: string;
  facilityId: TrainingsgebaeudeId;
  /** Gewählte Richtung des noch nicht gebauten Spezialtrakts; bei gebautem zählt die gebaute. */
  variante?: SpecialistWingVariant | null;
}): GebaeudeWirkungAntwort {
  const { gameState, teamId, facilityId } = input;
  const spielerById = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => spielerById.get(r.playerId))
    .filter((p): p is Player => Boolean(p))
    .map((p) => ({ ...p, fatigue: 0 }));
  if (kader.length === 0) return { kaderLeer: true };

  const sammlung = getTeamFacilityState(gameState, teamId);
  const stufe = getFacilityLevel(sammlung, facilityId);
  const voll = stufe >= 5;
  const von = voll ? 0 : stufe;
  const bis = voll ? stufe : stufe + 1;

  const gebauteVariante = getFacilityLevel(sammlung, "specialist_wing") > 0 ? sammlung.facilities.specialist_wing?.activeVariant : null;
  const variante = normalizeSpecialistVariant(gebauteVariante ?? input.variante ?? chooseSpecialistWingVariantForTeam(gameState, teamId));

  const imBau: Partial<Record<TrainingsgebaeudeId, number>> = {};
  for (const id of TRAININGSGEBAEUDE) {
    const bau = id === facilityId ? null : leseGebaeudeBau(gameState, teamId, id);
    if (bau) imBau[id] = bau.zielStufe;
  }
  const jetzt = mitGebaeuden(gameState, teamId, { ...imBau, ...(voll ? { [facilityId]: 0 } : {}) }, variante);
  const danach = mitGebaeuden(gameState, teamId, { ...imBau, ...(voll ? {} : { [facilityId]: bis }) }, variante);

  const zielKontext = baueTrainingsZielKontext(gameState);
  const ziele = new Map<string, { ziel: PlayerTrainingsZiel; quelle: "manager" | "ki" } | null>(
    kader.map((p) => [p.id, bestimmeTrainingsZiel(zielKontext, p)] as const),
  );
  const netto = (welt: GameState, player: Player) => {
    const ziel = ziele.get(player.id);
    return prognostiziereSaisonEntwicklung({ gameState: welt, player, ziel: ziel?.ziel ?? null, quelle: ziel?.quelle ?? "ki", modus: modusVon(player), abSaisonstart: true });
  };

  const betroffene: GebaeudeWirkungSpieler[] = [];
  const ohne: GebaeudeWirkungOhne[] = [];
  let kaderPunkte = 0;
  const achse = SPECIALIST_WING_VARIANTS[variante].focusAxis.toUpperCase();
  const akademieNachAlter = sammlung.gebaeudeWerte?.akademieNachAlter === true;
  for (const player of kader) {
    const vorher = netto(jetzt, player);
    const nachher = netto(danach, player);
    const plus = vorher && nachher ? nachher.nettoSumme - vorher.nettoSumme : 0;
    kaderPunkte += plus;
    if (plus > SPUERBAR) {
      betroffene.push({ playerId: player.id, name: player.name, punkte: r2(plus) });
      continue;
    }
    ohne.push({ playerId: player.id, name: player.name, grund: grundOhneWirkung(player, nachher?.spieltageTrainiert ?? 0, nachher?.spieltageVerletzt ?? 0) });
  }

  function grundOhneWirkung(player: Player, trainiert: number, verletzt: number): string {
    if (trainiert === 0 && verletzt > 0) return "verletzt";
    const alter = alterVonSpieler(gameState, player.id);
    if (facilityId === "academy" && akademieNachAlter && alter != null && alter > GEBAEUDE_WERTE.akademieAlterBis) return `älter als ${GEBAEUDE_WERTE.akademieAlterBis}`;
    const ziel = ziele.get(player.id)?.ziel;
    if (!ziel) return "kein Trainingsziel";
    if (facilityId === "specialist_wing" && routeFuerProfil(trainingsProfilFuerZiel(ziel, matrixStandFuer(gameState))) !== achse) return "anderes Trainingsziel";
    const faktoren = wachstumsFaktorenFuer(gameState, player);
    if (faktoren && faktoren.potenzial <= 0.02) return "Potenzial erreicht";
    if (faktoren && faktoren.alter <= 0.05) return "zu alt";
    if (facilityId === "academy" && !akademieNachAlter) return "nur für F-E-D-Spieler";
    return "wächst kaum noch";
  }

  betroffene.sort((a, b) => b.punkte - a.punkte || a.name.localeCompare(b.name, "de"));
  ohne.sort((a, b) => a.grund.localeCompare(b.grund, "de") || a.name.localeCompare(b.name, "de"));

  let vergleich: GebaeudeWirkung["vergleich"] = null;
  if (facilityId !== "training_center" && betroffene.length > 0) {
    const basis = mitGebaeuden(gameState, teamId, {}, variante, true);
    const allein = mitGebaeuden(gameState, teamId, { [facilityId]: bis }, variante, true);
    const zentrum = mitGebaeuden(gameState, teamId, { training_center: bis }, variante, true);
    const spezial: number[] = [];
    const allgemein: number[] = [];
    for (const eintrag of betroffene) {
      const player = kader.find((p) => p.id === eintrag.playerId)!;
      const null0 = netto(basis, player)?.nettoSumme ?? 0;
      spezial.push((netto(allein, player)?.nettoSumme ?? 0) - null0);
      allgemein.push((netto(zentrum, player)?.nettoSumme ?? 0) - null0);
    }
    vergleich = { stufe: bis, spezialJe: r2(mittel(spezial)), zentrumJe: r2(mittel(allgemein)) };
  }

  const andere = TRAININGSGEBAEUDE.filter((id) => id !== facilityId && ((imBau[id] ?? 0) > 0 || getFacilityLevel(sammlung, id) > 0));
  return {
    kaderLeer: false,
    facilityId,
    variante: facilityId === "specialist_wing" ? variante : null,
    von,
    bis,
    kaderGroesse: kader.length,
    kaderPunkte: r2(kaderPunkte),
    jeBetroffenem: r2(mittel(betroffene.map((b) => b.punkte))),
    betroffene,
    ohne,
    vergleich,
    nebenAnderen: andere.length > 0,
    stapelAnteilPct: sammlung.gebaeudeWerte && andere.length > 0 ? Math.round(GEBAEUDE_WERTE.stapelAnteil * 100) : null,
  };
}
