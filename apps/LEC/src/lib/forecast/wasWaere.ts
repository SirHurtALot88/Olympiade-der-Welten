/**
 * Plan des Kastens „Hochrechnung“: Monatsende und Folgemonate. Reine Funktionen; ändert nichts am Forecast-Modell.
 * Die Was-wäre-wenn-Rechnung der Spielwiese steht in `spielwiese.ts`.
 */
import { monatsende, planAusVerlauf, saisonIndex, spanneFolgemonat } from "./hochrechnung";

export function monatPlus(monat: string, n: number): string {
  const [y, m] = monat.split("-").map(Number);
  const nr = y * 12 + m - 1 + n;
  return `${Math.floor(nr / 12)}-${String((nr % 12) + 1).padStart(2, "0")}`;
}

export interface FolgeMonat {
  monat: string;
  plan: number;
  tief: number;
  hoch: number;
}

/** Monatsende des laufenden Monats und Plan der nächsten Monate; die Schätzung dient dabei als Ist des laufenden Monats. */
export function hochrechnung(daten: { heuteMonat: string; tag: number; tageImMonat: number; istBisHeute: number; monate: { monat: string; u: number }[] }, anzahl = 6) {
  const saison = saisonIndex(daten.monate);
  const verlauf = daten.monate.map((x) => x.u);
  const plan = planAusVerlauf(verlauf, { saison, zielMonat: daten.heuteMonat });
  const ende = monatsende({ istBisHeute: daten.istBisHeute, tag: daten.tag, tageImMonat: daten.tageImMonat, plan });
  verlauf.push(ende.mitte);
  const folge: FolgeMonat[] = [];
  for (let h = 1; h <= anzahl; h++) {
    const monat = monatPlus(daten.heuteMonat, h);
    const p = planAusVerlauf(verlauf, { saison, zielMonat: monat });
    const [unten, oben] = spanneFolgemonat(h);
    folge.push({ monat, plan: p, tief: p * (1 + unten), hoch: p * (1 + oben) });
    verlauf.push(p);
  }
  const rest = (plan * Math.max(0, daten.tageImMonat - daten.tag)) / daten.tageImMonat;
  return { plan, ende, tempo: daten.istBisHeute / Math.max(1, daten.tag), rest, folge };
}
