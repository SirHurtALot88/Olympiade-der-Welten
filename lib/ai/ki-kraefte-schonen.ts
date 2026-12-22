/**
 * KI-KRÄFTE SCHONEN BEIM PLATZ-VERTEILEN (Chris 22.12.: „ich würde amber nicht auf dem -20 ausdauer slot lassen sondern sie zu dem -10,7 schieben und die paar
 * punkte weniger in kauf nehmen … KI soll nicht perfekt handeln aber ne möglichkeit soll es sein“; „da kann die KI ja auch mit dem erschöpfungs forecast
 * arbeiten“). Regel `lib/resolve/ki-kraefte.ts`, Doku `docs/regeln/wertung-spieler.md, Abschnitt „KI teilt Kräfte ein“`.
 *
 * Bisher kostete eine Last die KI nur `0,25 × Last` (ein Stärkepunkt nur für 4 Ausdauer), für jeden Spieler gleich. Jetzt kommt je Spieler dazu, was diese
 * Last an Verletzungsrisiko bringt: die Erschöpfungs-Vorschau der nächsten Spieltage, um den Unterschied dieses Platzes verschoben. Ein frischer Spieler
 * kostet dadurch nichts extra, ein müder viel, die schwere Arbeit wandert zu den Frischen. Reine Funktionen, keine Server-Importe.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { projiziereEinsatzErschoepfung } from "@/lib/fatigue/belastung-regel";
import { getInjuryRiskPercent } from "@/lib/fatigue/fatigue-calibration";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { seededFormJitter } from "@/lib/lineups/legacy-lineup-modifiers";
import { berechneBelastungsForecast } from "@/lib/training/belastungs-forecast";

/** Stellschrauben. */
export const KI_KRAEFTE = {
  /** So viele Stärkepunkte ist dem KI-Manager ein Prozentpunkt Verletzungsrisiko wert (Vorschau-Spieltage gewichtet summiert). */
  punkteJeRisikoProzent: 1.0,
  /** So viele Spieltage schaut die Erschöpfungs-Vorschau voraus. */
  vorschauSpieltage: 3,
  /** Spätere Spieltage der Vorschau zählen je Schritt um diesen Faktor weniger. */
  spaeterZaehlt: 0.7,
  /** Am letzten Spieltag bleibt dieser Anteil (dann zählt die Stärke mehr). */
  saisonSockel: 0.3,
  /** Manager: Güte = guete0 − jeRisikofreude × Risikofreude (1 bis 10), plus fester Saat-Ausschlag je Team und Saison. */
  guete0: 1.34,
  jeRisikofreude: 0.07,
  gueteAusschlag: 0.25,
  gueteMin: 0.25,
  gueteMax: 1.35,
  /** Wer nach dem Umstellen höchstens so müde aus dem Spieltag geht, wird nicht gegen die Bank ersetzt. */
  umstellenReichtBis: 55,
} as const;

function klemme(wert: number, min: number, max: number) {
  return Math.max(min, Math.min(max, wert));
}

export type KiRisikoKostenEingabe = {
  /** Heutige Erschöpfung. */
  heute: number;
  /** Aktive Erholung je Einsatz (0, wenn keine). */
  aktiveErholung: number;
  /** Erschöpfungs-Vorschau (Werte nach den nächsten Spieltagen, normaler Platz); leer = nur der heutige Spieltag. */
  vorschau: readonly number[];
  /** 1-basierter Spieltag und Spieltage der Saison. */
  spieltag: number;
  spieltageGesamt: number;
  /** Seitengewicht der Disziplin (1 = neutral, größer = wichtiger). */
  wichtigkeit: number;
  managerGuete: number;
};

/** Was die Last eines Platzes einen Spieler an Stärkepunkten „kostet“, zusätzlich zum festen Grundgewicht. Reine Funktion. */
export function kiRisikoKosten(input: KiRisikoKostenEingabe): (last: number) => number {
  const gesamt = Math.max(2, input.spieltageGesamt);
  const rest = klemme((gesamt - input.spieltag) / (gesamt - 1), 0, 1);
  const saison = KI_KRAEFTE.saisonSockel + (1 - KI_KRAEFTE.saisonSockel) * Math.sqrt(rest);
  const je = (KI_KRAEFTE.punkteJeRisikoProzent * input.managerGuete * saison) / klemme(input.wichtigkeit, 0.8, 1.25);
  return (last) => {
    const heuteNachPlatz = projiziereEinsatzErschoepfung({ aktuelleFatigue: input.heute, last, aktiveErholung: input.aktiveErholung });
    // Die Vorschau rechnet mit einem normalen Platz; dieser Platz verschiebt sie um den Unterschied (die Erschöpfung bleibt liegen).
    const verschiebung = heuteNachPlatz - (input.vorschau[0] ?? heuteNachPlatz);
    const werte = input.vorschau.length ? input.vorschau.map((wert) => wert + verschiebung) : [heuteNachPlatz];
    return je * werte.reduce((summe, wert, h) => summe + getInjuryRiskPercent(wert) * KI_KRAEFTE.spaeterZaehlt ** h, 0);
  };
}

/** Wie gut teilt dieser Manager Kräfte ein? Aus seiner Risikofreude plus ein fester Ausschlag je Team und Saison (Neuladen ändert nichts). */
export function kiManagerGuete(gameState: GameState, teamId: string): number {
  const risikofreude = getTeamGeneralManager(gameState, teamId)?.profile.bias.riskTolerance ?? 5;
  const saat = seededFormJitter(`kikraefte|${teamId}|${gameState.season?.id ?? ""}`, KI_KRAEFTE.gueteAusschlag);
  return klemme(KI_KRAEFTE.guete0 - KI_KRAEFTE.jeRisikofreude * risikofreude + saat, KI_KRAEFTE.gueteMin, KI_KRAEFTE.gueteMax);
}

/** Die Erschöpfungs-Vorschau (Training) der nächsten Spieltage, wenn der Spieler weiter eingesetzt wird. */
export function kiErschoepfungsVorschau(gameState: GameState, playerId: string): number[] {
  const vorschau = berechneBelastungsForecast({ gameState, playerId, spieltage: KI_KRAEFTE.vorschauSpieltage });
  if (!vorschau) return [];
  const modus = gameState.players.find((spieler) => spieler.id === playerId)?.trainingMode ?? "mittel";
  return vorschau.stufen[modus].punkte.filter((punkt) => !punkt.ausfall).map((punkt) => punkt.wert);
}
