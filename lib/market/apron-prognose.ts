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
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { draftApronAktivFuer } from "@/lib/resolve/draft-apron";
import { apronLinienFaktoren, getTeamApronSalaryBase, resolveApronTeamScope } from "@/lib/season/apron-service";

export const PROGNOSE_KASSE_RUHT = 35;
export const PROGNOSE_GEHALT_FAKTOR = 0.024;
export const PROGNOSE_GEHALT_EXPONENT = 1.7;
export const PROGNOSE_GEHALT_BODEN = 1.2;
/** Halbe Spanne: fester Rest plus Anteil, der mit den offenen Plätzen der Liga schrumpft. */
export const PROGNOSE_SPANNE_REST = 0.03;
export const PROGNOSE_SPANNE_OFFEN = 0.07;

/**
 * MIT `draftApron` (29.12.): aus den ECHTEN Gehältern hochgerechnet statt aus der Restkasse (wer spart, zählt nicht als Gehalt).
 * Anteil der End-Gehaltssumme nach k Picks, gemessen an drei Drafts mit 40 Klubs (Median je Liga, Streuung zwischen den Drafts um 0,05).
 */
export const PROGNOSE_GEHALT_ANTEIL_NACH_PICKS = [0, 0.18, 0.32, 0.41, 0.52, 0.62, 0.73, 0.8, 0.85, 0.88, 0.9, 0.92, 0.94, 0.96, 0.98, 0.99, 1];
/** Vor den ersten Picks trägt nur die Vorannahme: End-Median ≈ Median der festen Einnahmen der Liga (gemessen 0,9 bis 1,07). */
export const PROGNOSE_EINNAHMEN_FAKTOR = 0.97;
/** Ab so vielen Picks zählt nur noch die Hochrechnung aus den gebuchten Gehältern. */
export const PROGNOSE_VOLL_AB_PICKS = 8;

/** Gehaltssumme eines Klubs am Draftende aus dem, was er nach `picks` Picks wirklich zahlt. Rein. */
export function gehaltAmDraftEndeAusGehalt(input: { gehalt: number; picks: number; fertig: boolean; vorannahme: number }): number {
  if (input.fertig) return input.gehalt;
  const picks = Math.min(input.picks, PROGNOSE_GEHALT_ANTEIL_NACH_PICKS.length - 1);
  if (!(picks > 0)) return input.vorannahme;
  const gewicht = Math.min(1, picks / PROGNOSE_VOLL_AB_PICKS);
  return gewicht * (input.gehalt / PROGNOSE_GEHALT_ANTEIL_NACH_PICKS[picks]!) + (1 - gewicht) * input.vorannahme;
}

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
  const echt = draftApronAktivFuer(gameState);
  const vorannahme = echt ? PROGNOSE_EINNAHMEN_FAKTOR * median(ids.map((id) => festeEinnahmenFuer(gameState, id))) : 0;
  const enden = ids.map((id) => {
    const fertig = draft.teams[id]?.status === "fertig";
    const offen = fertig ? 0 : Math.max(0, maxKader - (kader.get(id) ?? 0));
    offenSumme += offen;
    const gehalt = getTeamApronSalaryBase(gameState, id);
    if (echt) return gehaltAmDraftEndeAusGehalt({ gehalt, picks: kader.get(id) ?? 0, fertig: offen === 0, vorannahme });
    return gehaltAmDraftEnde({ gehalt, offen, kasse: (draft.teams[id]?.startKasse ?? 0) - (abloesen.get(id) ?? 0) });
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
