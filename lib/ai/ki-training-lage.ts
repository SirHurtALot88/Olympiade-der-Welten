/**
 * KI-TRAINING NACH LAGE (27.12., Paket K5, Regel `kiTrainingLage`, Doku `docs/regeln/ki-training-lage.md`).
 *
 * Die vorhandene Pruefung je Spieltag (`ai-training-mode-reevaluation-service.ts`) waehlt leicht/mittel/hart je Spieler. Hier kommt obendrauf:
 * vor wichtigen Spielen leicht, vor klaren Duellen haerter, und der Manager-Charakter. Training eines Spieltags ermuedet fuer den NAECHSTEN,
 * deshalb zaehlen der anstehende und der folgende Spieltag.
 *
 * Die Lage geht vor Charakter; hoechstens eine Stufe Abweichung je Spieler; nicht jeder Manager folgt jeder Lage (`kiManagerGuete`);
 * Zufall nur geseedet (Spielstand, Saison, Klub, Spieltag, Spieler). Angehoben wird nur, wer frisch ist und dem nichts entgegensteht.
 * Gelesen wird nur, was ein Manager sieht (`baueKartenLage`).
 */
import { duellAbstand, KI_DUELL_WERTE } from "@/lib/ai/spieltags-lage";
import { planeKartenStufen, seededKarten, type KartenLageSpiel, type KartenStufe } from "@/lib/ai/ai-form-card-key-games";
import { baueKartenLage } from "@/lib/ai/ai-form-card-lage";
import type { AiPlayerTrainingLoadPlan } from "@/lib/ai/ai-player-training-load-service";
import { kiManagerGuete } from "@/lib/ai/ki-kraefte-schonen";
import { kiStufenProfilFuer } from "@/lib/ai/ki-stufe-werte";
import { nachwuchsTalentIds } from "@/lib/ai/ki-nachwuchs";
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { pflegeFall } from "@/lib/morale/wechsel-pflege";
import { kiTrainingLageAktivFuer } from "@/lib/resolve/ki-training-lage";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";

/**
 * Stellschrauben. Startwerte, keine Deckel.
 * @stellschraube
 */
export const KI_TRAINING_WERTE = {
  /** Wahrscheinlichkeit, der Lage zu folgen: `folgtBasis + folgtJeGuete * kiManagerGuete`, geklemmt. */
  folgtBasis: 0.4,
  folgtJeGuete: 0.4,
  folgtMin: 0.45,
  folgtMax: 0.9,
  /** Stammkraefte (bis zu diesem Kaderrang) werden fuer wichtige Spiele geschont bzw. vom Draufgaenger leichter trainiert. */
  stammRang: 6,
  /** Nur bis zu dieser Erschoepfung und diesem Verletzungsrisiko (Prozent) wird angehoben. */
  anhebenBisFatigue: 30,
  anhebenBisRisiko: 18,
  /** Ab diesem Alter bringt Haerter kaum etwas. */
  anhebenBisAlter: 29,
  /** Draufgaenger/Hitzkopf trainieren Stammkraefte leichter (sie pushen im Spiel): Wahrscheinlichkeit je Spieler. */
  leichtNeigung: { draufgaenger: 0.6, hitzkopf: 0.3, taktiker: 0, ruhig: 0 } as Record<ManagerCharakter, number>,
  /** Mit Reha-Zentrum ab Stufe 2 bzw. in einer Aufbauphase braucht es das weniger. */
  leichtNeigungMitReha: 0.5,
  leichtNeigungImAufbau: 0.3,
  leichtNeigungBeiHartWunsch: 0.5,
  /** Vorsichtige Manager heben auch in der Aufbauphase nicht jeden an. */
  anhebenNeigung: { draufgaenger: 1, hitzkopf: 1, taktiker: 0.9, ruhig: 0.6 } as Record<ManagerCharakter, number>,
  /** Darunter gilt ein Spieler mit Wunsch „hart“ als unzufrieden genug: er bekommt, was er will. */
  unzufriedenUnter: 45,
} as const;

/** `schonen` = wichtiges Spiel steht an; `aufbauen` = klare Duelle voraus, Zeit fuer hartes Training. */
export type TrainingsLage = "schonen" | "normal" | "aufbauen";

export type KiTrainingsKlubLage = { lage: TrainingsLage; charakter: ManagerCharakter };

type SpielBild = { stufe: KartenStufe; offen: number; seiten: number };

function bildVon(spiel: KartenLageSpiel, stufe: KartenStufe): SpielBild {
  const raenge = spiel.seiten.flatMap((seite) => {
    const gegner = seite.gegnerRaenge?.length ? seite.gegnerRaenge : seite.gegnerRang != null ? [seite.gegnerRang] : [];
    return seite.eigenRang == null || gegner.length === 0 ? [] : [duellAbstand(seite.eigenRang, gegner)];
  });
  return { stufe, offen: raenge.filter((abstand) => Math.abs(abstand) <= KI_DUELL_WERTE.offenBis).length, seiten: raenge.length };
}

/** Die Lage aus anstehendem (`heute`), folgendem (`danach`) und, fuer den weitblickenden Taktiker, uebernaechstem Spieltag. */
export function trainingsLageAus(heute: SpielBild, danach: SpielBild | null, spaeter: SpielBild | null, charakter: ManagerCharakter): TrainingsLage {
  if (!danach) return "normal";
  // Das Training von heute ermuedet fuer den NAECHSTEN Spieltag: dort zaehlt, ob es wichtig wird.
  if (danach.stufe === "schluessel") return "schonen";
  if (charakter === "taktiker" && spaeter?.stufe === "schluessel") return "schonen";
  if (danach.seiten > 1 && danach.offen === danach.seiten) return "schonen";
  if (danach.seiten > 0 && danach.offen === 0 && heute.offen <= 1) return "aufbauen";
  return "normal";
}

/** Die Lage eines Klubs am anstehenden Spieltag; `null` ohne Regel oder ohne Duell-Spielplan. */
export function kiTrainingsKlubLageFuer(gameState: GameState, teamId: string, saveId: string): KiTrainingsKlubLage | null {
  const matchdayId = gameState.matchdayState.matchdayId;
  if (!kiTrainingLageAktivFuer(gameState, matchdayId)) return null;
  const karten = baueKartenLage({
    gameState,
    teamId,
    save: { id: saveId },
    season: gameState.season,
    matchdayId,
    seasonDisciplineSchedule: (gameState.seasonState.disciplineSchedule ?? []).filter((e) => e.seasonId === gameState.season.id),
  });
  if (!karten) return null;
  const stufen = planeKartenStufen(karten);
  const index = karten.spiele.findIndex((spiel) => spiel.matchdayId === matchdayId);
  if (index < 0) return null;
  const bild = (i: number) => (karten.spiele[i] ? bildVon(karten.spiele[i]!, stufen[i]?.stufe ?? "normal") : null);
  const charakter = managerCharakterFuer(gameState, teamId);
  const folgt = kiStufenProfilFuer(gameState, teamId)?.trainingFolgt ?? Math.max(
    KI_TRAINING_WERTE.folgtMin,
    Math.min(KI_TRAINING_WERTE.folgtMax, KI_TRAINING_WERTE.folgtBasis + KI_TRAINING_WERTE.folgtJeGuete * kiManagerGuete(gameState, teamId)),
  );
  const wurf = seededKarten(`trainingslage|${saveId}|${gameState.season.id}|${teamId}|${matchdayId}`);
  const lage = wurf < folgt ? trainingsLageAus(bild(index)!, bild(index + 1), bild(index + 2), charakter) : "normal";
  return { lage, charakter };
}

const STUFEN: readonly PlayerTrainingMode[] = ["leicht", "mittel", "hart"];

export type TrainingsLageSpieler = {
  rosterRank: number;
  talent: boolean;
  fatigue: number;
  hartRisiko: number;
  alter: number | null;
  moral: number | null;
  halten: boolean;
  needsLineupRest: boolean;
  wunsch: PlayerTrainingMode | null;
  rehaStufe: number;
};

/** Die Stufe eines Spielers nach Lage und Charakter (rein). `wurf` 0 bis 1, fest je Spieler und Spieltag. */
export function waehleStufeNachLage(
  klub: KiTrainingsKlubLage,
  modus: PlayerTrainingMode,
  s: TrainingsLageSpieler,
  wurf: number,
): { modus: PlayerTrainingMode; grund: string | null } {
  const W = KI_TRAINING_WERTE;
  const stufe = STUFEN.indexOf(modus);
  const frisch = !s.needsLineupRest && s.fatigue < W.anhebenBisFatigue && s.hartRisiko < W.anhebenBisRisiko;
  // Wer hart will und unzufrieden ist, bekommt es, solange er frisch ist: dann gibt auch ein vorsichtiger Manager nach. Vor einem wichtigen
  // Spiel geht die Lage vor: dann bleibt es beim bisherigen Modus, angehoben wird nicht.
  if (s.wunsch === "hart" && s.moral != null && s.moral < W.unzufriedenUnter) {
    return frisch && modus !== "hart" && klub.lage !== "schonen" ? { modus: "hart", grund: "Fordert hartes Training und ist unzufrieden" } : { modus, grund: null };
  }
  const stamm = s.rosterRank <= W.stammRang && !s.talent;
  const leichter = (grund: string) => (stufe > 0 ? { modus: STUFEN[stufe - 1]!, grund } : { modus, grund: null });
  if (stamm && klub.lage === "schonen") return leichter("Wichtiges Spiel voraus: Stammkraefte schonen");
  let neigung = stamm ? W.leichtNeigung[klub.charakter] : 0;
  if (s.rehaStufe >= 2) neigung *= W.leichtNeigungMitReha;
  if (klub.lage === "aufbauen") neigung *= W.leichtNeigungImAufbau;
  // Wer hart will, rutscht durch den Charakter nie zwei Stufen weg: hoechstens bis mittel, und seltener.
  if (s.wunsch === "hart") neigung = modus === "hart" ? neigung * W.leichtNeigungBeiHartWunsch : 0;
  if (wurf < neigung) return leichter("Manager spart im Training, er pusht lieber im Spiel");
  const darfHoch = klub.lage === "aufbauen" && frisch && !s.halten && s.wunsch !== "leicht" && (s.alter == null || s.alter <= W.anhebenBisAlter);
  // Zweiter, unabhaengiger Anteil desselben Wurfs: erst die Spar-Neigung, dann die Lust anzuheben.
  if (darfHoch && stufe < 2 && (wurf * 7) % 1 < W.anhebenNeigung[klub.charakter]) {
    return { modus: STUFEN[stufe + 1]!, grund: "Klare Duelle voraus: haerter trainieren" };
  }
  return { modus, grund: null };
}

/** Legt Lage und Charakter ueber die Trainingsentscheidung eines Klubs. Ohne Lage unveraendert. */
export function passePlaeneAnTrainingsLageAn(
  gameState: GameState,
  teamId: string,
  saveId: string,
  klub: KiTrainingsKlubLage | null,
  plans: AiPlayerTrainingLoadPlan[],
): AiPlayerTrainingLoadPlan[] {
  if (!klub) return plans;
  const matchdayId = gameState.matchdayState.matchdayId;
  const talente = nachwuchsTalentIds(gameState, teamId);
  const rehaStufe = getFacilityLevel(getTeamFacilityState(gameState, teamId), "recovery_center");
  const moral = new Map((gameState.playerMoraleState ?? []).filter((m) => m.teamId === teamId).map((m) => [m.playerId, m.morale]));
  return plans.map((plan) => {
    const ergebnis = waehleStufeNachLage(
      klub,
      plan.selectedMode,
      {
        rosterRank: plan.rosterRank,
        talent: talente.has(plan.playerId),
        fatigue: plan.currentFatigue,
        hartRisiko: plan.projectedInjuryRiskPercent,
        alter: alterVonSpieler(gameState, plan.playerId),
        moral: moral.get(plan.playerId) ?? null,
        halten: pflegeFall(gameState, teamId, plan.playerId) === "halten",
        needsLineupRest: plan.needsLineupRest,
        wunsch: plan.trainingDemandPreferred,
        rehaStufe,
      },
      seededKarten(`training|${saveId}|${gameState.season.id}|${teamId}|${matchdayId}|${plan.playerId}`),
    );
    return ergebnis.grund ? { ...plan, selectedMode: ergebnis.modus, reasons: [...plan.reasons, ergebnis.grund] } : plan;
  });
}
