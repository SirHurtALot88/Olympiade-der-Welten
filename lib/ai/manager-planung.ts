/**
 * WIE PLANT DIESER MANAGER? (27.12., Paket K2, Doku `docs/regeln/klub-plan.md`). Die Ergänzung zu `manager-charakter.ts`: aus Charakter und Güte wird ein
 * stimmiger Plan. Chris, 27.12.: ein Draufgänger „baut vielleicht wirklich ein höheres Reha-Zentrum, damit ich öfter pushen kann“, mit breiterer Bank.
 *
 * Zwei Werte je Manager, beide aus `kiManagerGuete`: WEITBLICK (wie weit er vorausplant) und SORGFALT (wie oft er die beste Lösung übersieht).
 * An genau diesen zwei Werten drehen später die Schwierigkeitsstufen. Feste Zahlen sind Startwerte, keine Deckel.
 */
import { KI_KRAEFTE, kiManagerGuete } from "@/lib/ai/ki-kraefte-schonen";
import { kiStufenProfilFuer } from "@/lib/ai/ki-stufe-werte";
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import { MANAGER_GESCHMACK_WERTE, managerGeschmackFuer } from "@/lib/ai/manager-geschmack";
import type { GameState, KlubPlanBauFokus } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";

export type ManagerPlanungsStil = {
  /** Aufteilung des freien Geldes (Summe 1). */
  anteile: { verlaengern: number; kaufen: number; bauen: number };
  /** Puffer in der Kasse als Anteil eines Jahresgehalts des Kaders (Sparer-GMs halten stattdessen ihre volle GM-Rücklage). */
  pufferAnteil: number;
  /** So viele Spieler mehr oder weniger als das Kaderziel. */
  kaderPlus: number;
  /** Höchstpreis eines Wunsches als Vielfaches seiner Preisschätzung. */
  preisFaktor: number;
  bauFokus: KlubPlanBauFokus;
};

/**
 * So viele Plätze der Wunschliste gehören den besten bezahlbaren Spielern, auch ohne Lücke (Koordinator 27.12.): star-orientierte GMs zwei bis drei,
 * normale einer, Sparer keiner, Talentsucher einer, und zwar ein junger mit viel Potenzial.
 */
const STAR_PLAETZE: Readonly<Record<string, number>> = { star_chaser: 3, elite_curator: 2, risk_gambler: 2, rivalry_hawk: 2, bargain_hunter: 0 };

export const PLANUNGS_STIL: Readonly<Record<ManagerCharakter, ManagerPlanungsStil>> = {
  // Er pusht gern und weiß das: breite Bank, Reha-Zentrum, dafür weniger auf der hohen Kante.
  draufgaenger: { anteile: { verlaengern: 0.15, kaufen: 0.6, bauen: 0.25 }, pufferAnteil: 0.05, kaderPlus: 2, preisFaktor: 1.2, bauFokus: "reha" },
  // Vorsichtig: hält, was er hat, und hält den größten Puffer.
  ruhig: { anteile: { verlaengern: 0.3, kaufen: 0.45, bauen: 0.25 }, pufferAnteil: 0.2, kaderPlus: 0, preisFaktor: 1.05, bauFokus: "training" },
  // Fuchs: zahlt nicht drauf, wartet auf Vertragsenden und schaut genauer hin.
  taktiker: { anteile: { verlaengern: 0.25, kaufen: 0.5, bauen: 0.25 }, pufferAnteil: 0.12, kaderPlus: 0, preisFaktor: 1.0, bauFokus: "scouting" },
  // Hitzkopf: will die Rivalen sofort schlagen, volle Ränge.
  hitzkopf: { anteile: { verlaengern: 0.15, kaufen: 0.65, bauen: 0.2 }, pufferAnteil: 0.08, kaderPlus: 1, preisFaktor: 1.15, bauFokus: "arena" },
};

export type ManagerPlanung = ManagerPlanungsStil & {
  charakter: ManagerCharakter;
  /** 0 bis 1. Niedrig: er sieht nur, was heute geht. */
  weitblick: number;
  /** 0 bis 1. Niedrig: er übersieht öfter die beste Lösung. */
  sorgfalt: number;
  /** Reservierte Wunschplätze für die besten bezahlbaren Spieler. */
  starPlaetze: number;
  /** Der Star-Platz geht an einen jungen Spieler mit viel Potenzial. */
  starJung: boolean;
};

const klemme = (wert: number) => Math.max(0, Math.min(1, wert));

export function managerPlanungFuer(gameState: GameState, teamId: string): ManagerPlanung {
  const charakter = managerCharakterFuer(gameState, teamId);
  const stufe = klemme((kiManagerGuete(gameState, teamId) - KI_KRAEFTE.gueteMin) / (KI_KRAEFTE.gueteMax - KI_KRAEFTE.gueteMin));
  const neigung = charakter === "taktiker" ? 0.1 : charakter === "draufgaenger" || charakter === "hitzkopf" ? -0.1 : 0;
  const stil = PLANUNGS_STIL[charakter];
  // Manager-Karussell: innerhalb desselben Charakters unterscheiden sich GMs bei Kadergröße und Preisklasse.
  const geschmack = managerGeschmackFuer(gameState, teamId);
  const archetyp = getTeamGeneralManager(gameState, teamId)?.profile?.archetype ?? "";
  const stufenProfil = kiStufenProfilFuer(gameState, teamId);
  return {
    ...stil,
    starPlaetze: STAR_PLAETZE[archetyp] ?? 1,
    starJung: archetyp === "talent_builder",
    kaderPlus: stil.kaderPlus + (geschmack ? Math.round(geschmack.kader * geschmack.staerke) : 0),
    preisFaktor: stil.preisFaktor * (1 + (geschmack ? MANAGER_GESCHMACK_WERTE.preisSpanne * geschmack.preis * geschmack.staerke : 0)),
    charakter,
    weitblick: stufenProfil?.weitblick ?? klemme(0.35 + 0.6 * stufe + neigung),
    sorgfalt: stufenProfil?.sorgfalt ?? klemme(0.6 + 0.35 * stufe),
  };
}
