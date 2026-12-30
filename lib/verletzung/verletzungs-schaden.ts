/**
 * FOLGESCHADEN EINER VERLETZUNG (V4, 30.12., Stempel `verletzungsSchaden`): Ob und wie viel eine Einsatzverletzung an Attributen kostet. Rein und saatfest.
 * Zahlen in `verletzungs-tabelle.ts`; die Buchung je Spieltag steht in `verletzungs-schaden-spieltag.ts`.
 */
import type { PlayerGeneratorAttributeName, VerletzungsSchadenRecord } from "@/lib/data/olyDataTypes";
import { saatAus, zufall } from "@/lib/schatten/schatten-kern";
import { ARTEN, type VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import { ERHOLUNG_ANTEIL, SCHADEN_STREUUNG, SCHWERE, ZWEITATTRIBUT_ANTEIL, type VerletzungsSchwere } from "@/lib/verletzung/verletzungs-tabelle";

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type SchadensWurf = { ziel: Werte; zurueckAnteil: number; dauer: number };

const rund = (w: number) => Math.round(w * 100) / 100;

/**
 * Wuerfelt den Schaden. `wert` liefert den Attributwert ohne jeden Abzug. `null` = diese Verletzung kostet nichts (leicht, Art unbekannt oder Glueck gehabt).
 * Keine Deckel: der Zufallsfaktor ist log-normal mit Mittel 1; nur unter 1 faellt kein Attribut (Abzug-Konto).
 */
export function wuerfleVerletzungsSchaden(input: {
  saat: string;
  schwere: VerletzungsSchwere;
  art: string | null | undefined;
  wert: (attribut: PlayerGeneratorAttributeName) => number | null;
}): SchadensWurf | null {
  const zeile = SCHWERE[input.schwere];
  const art = input.art ? ARTEN[input.art as VerletzungsArt] : undefined;
  if (!zeile || !art || zeile.pSchaden <= 0) return null;
  const wurf = zufall(saatAus(`${input.saat}:folgeschaden`));
  if (wurf() >= zeile.pSchaden) return null;
  const normal = Math.sqrt(-2 * Math.log(1 - wurf())) * Math.cos(2 * Math.PI * wurf());
  const streuung = Math.exp(SCHADEN_STREUUNG * normal - (SCHADEN_STREUUNG * SCHADEN_STREUUNG) / 2);
  const zurueckAnteil = rund(ERHOLUNG_ANTEIL.von + wurf() * (ERHOLUNG_ANTEIL.bis - ERHOLUNG_ANTEIL.von));
  const ziel: Werte = {};
  for (const [attribut, gewicht] of [[art.primaer, 1], [art.zweit, ZWEITATTRIBUT_ANTEIL]] as const) {
    const wert = input.wert(attribut);
    const punkte = wert == null ? 0 : rund(wert * zeile.anteilPrimaer * gewicht * streuung);
    if (punkte > 0) ziel[attribut] = punkte;
  }
  return Object.keys(ziel).length ? { ziel, zurueckAnteil, dauer: zeile.erholungSpieltage } : null;
}

/** Abzug, der nach `schritt` von `dauer` Erholungs-Spieltagen noch steht. */
export function restAbzug(eintrag: Pick<VerletzungsSchadenRecord, "verlust" | "zurueckAnteil" | "dauer">, schritt: number): Werte {
  const erholt = eintrag.zurueckAnteil * Math.min(1, schritt / Math.max(1, eintrag.dauer));
  return Object.fromEntries(Object.entries(eintrag.verlust).map(([a, p]) => [a, rund((p ?? 0) * (1 - erholt))])) as Werte;
}
