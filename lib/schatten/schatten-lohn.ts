/**
 * LOHNKLASSEN fuer die Auslandswelt (Schritt 4, 20.12., Stempel `lohnKlassen`): fuehrt eine Arbeit des Kerns (`schatten-kern.ts`, `auslands-kern.ts`) mit der Lohnkurve dieses Spielstands aus.
 * Mit alten Lohnklassen ist die Kurve `null` und alles bleibt wie bisher. Synchron und verschachtelbar (siehe `mitLohnKurve`).
 *
 * LOHN JE LAND (22.12., Stempel `auslandLohn`): reicht zusaetzlich unsere normale Gehaltsforderung und die Wunschlaufzeit jedes Spielers herein.
 */
import { auslandAufAbstiegAktivFuer } from "@/lib/resolve/ausland-auf-abstieg";
import { kaufMitAbfindungFuer } from "@/lib/resolve/kauf-mit-abfindung";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { abfindungAnteilFuer } from "@/lib/resolve/vertrag-aufloesen";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { hatKlaresPotenzial } from "@/lib/contracts/laufzeit-plan-spielstand";
import { geldGebietWirktFuer, lohnGebietWirktFuer, lohnKlassenRelativFuer } from "@/lib/contracts/gehaltskurve";
import { handgeldKlasseFuer, HANDGELD_ANTEIL as HANDGELD_ANTEIL_KLASSE } from "@/lib/contracts/handgeld";
import { marktwertPerzentilListe } from "@/lib/contracts/handgeld-spielstand";
import { alterVerlaufFuer, laufzeitFensterFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { deckleAlterPreis } from "@/lib/contracts/alter-laufzeit";
import { leistungsGehaltFaktorFuer } from "@/lib/contracts/leistungs-gehalt";
import { normaleForderungNachKennung } from "@/lib/contracts/normale-forderung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildPlayerContractPreference } from "@/lib/market/contract-negotiation-preview";
import { auslandGehaltWeltAktivFuer } from "@/lib/resolve/ausland-gehalt-welt";
import { auslandKaderAktivFuer } from "@/lib/resolve/ausland-kader";
import { auslandVolleKaderAktivFuer } from "@/lib/resolve/ausland-volle-kader";
import { auslandBesteFreieAktivFuer } from "@/lib/resolve/ausland-beste-freie";
import { kaderNachBedarfAktivFuer } from "@/lib/resolve/kader-nach-bedarf";
import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { auslandGeldAktivFuer } from "@/lib/resolve/ausland-geld";
import { laufzeitPlanAktivFuer } from "@/lib/resolve/laufzeit-plan";
import { auslandLohnAktivFuer } from "@/lib/resolve/ausland-lohn";
import { gehaltPufferAktivFuer } from "@/lib/resolve/gehalt-puffer";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { handgeldAktivFuer } from "@/lib/resolve/handgeld-regel";
import { mitLohnKurve, mitAuslandSchutz, mitSchattenLaufzeitPlan, type LandLohn } from "./schatten-kern";
import { auslandSchutzFuer } from "@/lib/resolve/ausland-schutz";
import { lohnWachstumStufenFuer } from "@/lib/resolve/lohn-wachstum";
import { HANDGELD_ANTEIL } from "./schatten-parameter";

/** Bis zu diesem Marktwert zaehlt ein Spieler als Fuellspieler fuer das uebliche Verhaeltnis Forderung zu Marktwert. */
const FUELL_BIS_MW = 20;

const handgeldKlasseAnteil = (perzentil: number): number => HANDGELD_ANTEIL_KLASSE[handgeldKlasseFuer(perzentil)];

/** GEHALT_PUFFER gilt im Ausland wie bei unseren KI-Klubs erst ab Saison 2 (Saison 1 ist die Erstverteilung). */
function auslandPufferFuer(gameState: Pick<GameState, "seasonState" | "season">): boolean {
  const saisonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? "";
  return Number(/(\d+)$/.exec(saisonId)?.[1] ?? 1) >= 2 && gehaltPufferAktivFuer(gameState);
}

function landLohnAus(gameState: GameState): LandLohn {
  const normale = normaleForderungNachKennung(gameState);
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const laufzeiten = new Map<string, number | null>();
  let jeMw: number | null = null;
  const handgeldAnteil = new Map<string, number | null>();
  const mitHandgeld = handgeldAktivFuer(gameState);
  // ALTER UND LAUFZEIT (Stempel `alterLaufzeitRegel`): auch das Ausland zahlt den Schnitt ueber die Jahre seines Vertrags; wer nachlaesst, unterschreibt hoechstens 2.
  const wunschVon = (id: string): number | null => {
    let wert = laufzeiten.get(id);
    if (wert === undefined) {
      const spieler = spielerVon.get(id);
      const wunsch = laufzeitFensterFuer(gameState, spieler)?.wunsch ?? (spieler ? buildPlayerContractPreference(spieler)?.idealLength : null);
      wert = wunsch != null && wunsch > 0 ? Math.min(5, Math.max(1, Math.round(wunsch))) : null;
      if (wert != null && alterVerlaufFuer(gameState, spieler)?.laesstNach) wert = Math.min(wert, 2);
      laufzeiten.set(id, wert);
    }
    return wert;
  };
  const forderung = (id: string) => {
    const verlauf = alterVerlaufFuer(gameState, spielerVon.get(id));
    const preis = verlauf ? deckleAlterPreis(verlauf.preis, leistungsGehaltFaktorFuer(gameState, id)) : undefined;
    return preis ? Math.round(normale(id) * preis[(wunschVon(id) ?? 1) - 1]! * 100) / 100 : normale(id);
  };
  return {
    forderung,
    handgeld: (id, jahresgehalt) => {
      let anteil = handgeldAnteil.get(id);
      if (anteil === undefined) {
        const spieler = spielerVon.get(id);
        anteil = mitHandgeld && spieler ? handgeldKlasseAnteil(marktwertPerzentilListe(gameState, spieler)) : null;
        handgeldAnteil.set(id, anteil);
      }
      return (anteil ?? HANDGELD_ANTEIL) * jahresgehalt;
    },
    loyal: (id) => {
      const spieler = spielerVon.get(id);
      return [...(spieler?.traitsPositive ?? []), ...(spieler?.traitsNegative ?? [])].some((t) => t.trim().toLowerCase() === "loyal");
    },
    get fuellJeMw() {
      if (jeMw === null) {
        const werte: number[] = [];
        for (const spieler of gameState.players) {
          const mw = spieler.marketValue ?? 0;
          if (!(mw > 0) || mw > FUELL_BIS_MW) continue;
          const f = forderung(spieler.id);
          if (f > 0) werte.push(f / mw);
        }
        werte.sort((a, b) => a - b);
        jeMw = werte[Math.floor(werte.length / 2)] ?? 0;
      }
      return jeMw;
    },
    wunschLaufzeit: wunschVon,
  };
}

/** KAUF_MIT_ABFINDUNG: was eine Aufloesung in diesem Spielstand kostet; `null` = die Kaufpruefung rechnet sie nicht mit (alt). */
function kaufAbfindungFuer(gameState: GameState): { anteil: number; saison: number } | null {
  if (kaufMitAbfindungFuer(gameState) !== "neu" || geldKreislaufFuer(gameState) !== "neu") return null;
  return { anteil: abfindungAnteilFuer(gameState), saison: parseSeasonNumber(gameState.season.id) };
}

export function mitLohnKlassen<T>(gameState: GameState, arbeit: () => T): T {
  // LAUFZEIT-PLAN (Stempel `laufzeitPlan`): das Ausland waehlt Laufzeiten nach denselben Regeln wie unsere KI-Klubs.
  let spieler: Map<string, GameState["players"][number]> | null = null;
  const info = laufzeitPlanAktivFuer(gameState)
    ? (id: string) => {
        spieler ??= new Map(gameState.players.map((p) => [p.id, p] as const));
        const player = spieler.get(id);
        return { alter: alterVonSpieler(gameState, id), klaresPotenzial: player ? hatKlaresPotenzial(gameState, player) : false, laesstNach: alterVerlaufFuer(gameState, player)?.laesstNach };
      }
    : null;
  return mitSchattenLaufzeitPlan(info, () => mitAuslandSchutz(auslandSchutzFuer(gameState) === "neu", () =>
    mitLohnKurve(lohnKlassenRelativFuer(gameState), arbeit, auslandGehaltWeltAktivFuer(gameState), auslandGeldAktivFuer(gameState), lohnGebietWirktFuer(gameState), geldGebietWirktFuer(gameState), auslandKaderAktivFuer(gameState), auslandPufferFuer(gameState), kaderSicherungAktivFuer(gameState), geldVerteilungAktivFuer(gameState), auslandMarktAktivFuer(gameState), auslandLohnAktivFuer(gameState) ? landLohnAus(gameState) : null, kaderNachBedarfAktivFuer(gameState), auslandVolleKaderAktivFuer(gameState), auslandBesteFreieAktivFuer(gameState), lohnWachstumStufenFuer(gameState), kaufAbfindungFuer(gameState), auslandAufAbstiegAktivFuer(gameState)),
  ));
}
