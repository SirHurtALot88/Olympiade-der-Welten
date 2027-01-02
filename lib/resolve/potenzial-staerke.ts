/**
 * POTENZIAL AUF DER TRAININGSSKALA (02.01., Stempel `potenzialStaerke`, docs/regeln/wertung-spieler.md „Potenzial und Stärke: eine Skala").
 *
 * Fehler davor: das Potenzial entstand aus den Kernwerten (POW/SPE/MEN/SOC aus den Disziplin-Rängen), das Wachstum verglich es aber
 * mit dem Gesamtwert aus den zwölf Attributen (im Median 18 Punkte höher). Rund ein Drittel der Kaderspieler galt als ausgereizt.
 * Mit dem Stempel ist „heutige Stärke" überall dort, wo sie gegen das Potenzial gehalten wird, der Gesamtwert aus den Attributen.
 *
 * STEMPEL: nur neue Spiele, gesetzt beim Anlegen, bevor die Potenziale entstehen. Rückweg `OLY_POTENZIAL_STAERKE=alt` (gilt für
 * Spiele, die danach angelegt werden; ein angelegtes Spiel behält seine gespeicherten Potenziale samt Lesart).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";

type Quelle = { seasonState?: Pick<GameState["seasonState"], "potenzialStaerke" | "attributSkala"> | null };

/** Der Stempel für ein neues Spiel; `undefined` mit Rückweg. NUR SERVER. */
export function potenzialStaerkeNeuesSpiel(): "neu" | undefined {
  const wert = (process.env.OLY_POTENZIAL_STAERKE ?? "").trim().toLowerCase();
  return ["alt", "aus", "0", "false", "nein", "off", "standard"].includes(wert) ? undefined : "neu";
}

/** Stärke heute, so wie sie gegen das Potenzial gehalten wird; `null` ohne Werte. */
export function potenzialStaerkeFuer(gameState: Quelle | null | undefined, player: Pick<Player, "attributeSheetStats" | "coreStats">): number | null {
  const bogen = player.attributeSheetStats;
  if (gameState?.seasonState?.potenzialStaerke === "neu" && bogen) {
    return gesamtwertAufAlteSkala(gameState as never, gesamtwertAusAttributen(bogen as never));
  }
  return computeCurrentAbilityScore(player.coreStats);
}
