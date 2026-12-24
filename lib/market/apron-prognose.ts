/**
 * APRON-PROGNOSE IM STARTDRAFT (Chris 24.12.: „es müsste beim picken anhand der bisherigen picks und restcash der teams nen groben forecast geben
 * wo 1. und 2. apron liegen könnten in der liga“). NUR ANZEIGE: die Abrechnung, die Kaufsperre und die KI rechnen unverändert.
 *
 * Die echten Linien sind Median der Liga mal Faktor und stehen erst nach dem Draft fest; mitten im Draft sind die Kader halb leer. Geschätzt wird
 * darum je Klub das Gehalt am Draftende: heutiges Gehalt + offene Plätze x Gehalt eines Picks, der sich aus der Restkasse je Platz ergibt.
 * Restkasse = Startkasse minus die Ablösen seiner Picks: beides ist öffentlich (Nebel-Kasse: das Startbudget bleibt sichtbar, Transfersummen
 * auch), darum rechnen Server und Browser dieselbe Zahl und nichts Verdecktes fliesst ein.
 * Kein durchgespielter Draft, nur eine Schleife über die Klubs (läuft bei jedem Pick mit).
 *
 * EICHUNG (24.12.): zwei zu Ende gerechnete Drafts (40 Klubs), Median-Gehalt der Liga an zehn Zwischenständen: mittlerer Fehler 3 %,
 * größter 8 %. Gehalt je Pick = max(1,2 ; 0,024 x (Ablöse-Geld je offenem Platz) ^ 1,7), 35 C bleiben in der Kasse.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { apronLinienFaktoren, getTeamApronSalaryBase, resolveApronTeamScope } from "@/lib/season/apron-service";

export const PROGNOSE_KASSE_RUHT = 35;
export const PROGNOSE_GEHALT_FAKTOR = 0.024;
export const PROGNOSE_GEHALT_EXPONENT = 1.7;
export const PROGNOSE_GEHALT_BODEN = 1.2;
/** Halbe Spanne: fester Rest plus Anteil, der mit den offenen Plätzen der Liga schrumpft. */
export const PROGNOSE_SPANNE_REST = 0.03;
export const PROGNOSE_SPANNE_OFFEN = 0.07;

export type ApronPrognose = {
  /** Erwarteter Median der Gehaltssummen der Liga am Draftende. */
  median: number;
  line1: number;
  line2: number;
  line1Von: number;
  line1Bis: number;
  line2Von: number;
  line2Bis: number;
  /** Anteil der noch offenen Kaderplätze der Liga (1 = vor dem ersten Pick). */
  offenAnteil: number;
};

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Gehaltssumme eines Klubs am Draftende. Rein. */
export function gehaltAmDraftEnde(input: { gehalt: number; offen: number; kasse: number }): number {
  if (!(input.offen > 0)) return input.gehalt;
  const jePlatz = Math.max(0, input.kasse - PROGNOSE_KASSE_RUHT) / input.offen;
  return input.gehalt + input.offen * Math.max(PROGNOSE_GEHALT_BODEN, PROGNOSE_GEHALT_FAKTOR * jePlatz ** PROGNOSE_GEHALT_EXPONENT);
}

function median(werte: number[]): number {
  const s = [...werte].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Prognose für die Liga von `teamId`; `null` ohne laufenden Startdraft. */
export function apronPrognoseFuer(gameState: GameState, teamId: string): ApronPrognose | null {
  const draft = gameState.seasonState.ligaDraft;
  if (!draft?.regeln || draft.status === "fertig") return null;
  const ids = resolveApronTeamScope(gameState, teamId) ?? gameState.teams.map((t) => t.teamId);
  const maxKader = draft.regeln.maxPicksJeTeam;
  const kader = new Map<string, number>();
  for (const r of gameState.rosters) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);
  const abloesen = new Map<string, number>();
  for (const e of draft.verlauf) if (e.art === "pick") abloesen.set(e.teamId, (abloesen.get(e.teamId) ?? 0) + (e.abloese ?? 0));
  let offenSumme = 0;
  const enden = ids.map((id) => {
    const offen = draft.teams[id]?.status === "fertig" ? 0 : Math.max(0, maxKader - (kader.get(id) ?? 0));
    offenSumme += offen;
    return gehaltAmDraftEnde({ gehalt: getTeamApronSalaryBase(gameState, id), offen, kasse: (draft.teams[id]?.startKasse ?? 0) - (abloesen.get(id) ?? 0) });
  });
  const mitte = median(enden);
  if (!(mitte > 0)) return null;
  const faktoren = apronLinienFaktoren(gameState);
  const offenAnteil = Math.min(1, offenSumme / Math.max(1, ids.length * maxKader));
  const halbe = PROGNOSE_SPANNE_REST + PROGNOSE_SPANNE_OFFEN * offenAnteil;
  const line1 = r1(mitte * faktoren.line1);
  const line2 = r1(mitte * faktoren.line2);
  return {
    median: r1(mitte),
    line1,
    line2,
    line1Von: Math.round(line1 * (1 - halbe)),
    line1Bis: Math.round(line1 * (1 + halbe)),
    line2Von: Math.round(line2 * (1 - halbe)),
    line2Bis: Math.round(line2 * (1 + halbe)),
    offenAnteil,
  };
}
