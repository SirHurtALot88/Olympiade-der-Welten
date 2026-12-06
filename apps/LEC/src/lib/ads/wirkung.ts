/**
 * Wirkung der Satz-Vorschläge in Euro (Mehrwert /anzeigen): Satzänderung in Punkten × Anzeigenumsatz des Angebots, auf 30 Tage umgerechnet
 * (aus dem neuesten Bericht). Negativ = weniger Anzeigengebühr. Dazu der umsatzgewichtete Durchschnittssatz vor und nach der Übernahme
 * (Ziel Chris 05.12.: ein bis zwei Punkte weniger).
 */

export interface WirkungInput {
  rate: number;
  newRate: number;
  action: "+1" | "-1" | "halten" | "warten";
  /** Anzeigenumsatz je 30 Tage; null = kein Bericht für das Angebot. */
  adRevenue30: number | null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Gebührenänderung je 30 Tage in Euro für ein Angebot (negativ = spart); null ohne Änderung oder ohne Umsatzzahl. */
export function wirkungJe30Tage(i: WirkungInput): number | null {
  if ((i.action !== "+1" && i.action !== "-1") || i.adRevenue30 === null) return null;
  return r2(((i.newRate - i.rate) / 100) * i.adRevenue30);
}

export interface WirkungSumme {
  /** Änderung der Anzeigengebühr je 30 Tage durch alle Vorschläge (negativ = spart). */
  gebuehrDelta: number;
  /** Umsatzgewichteter Durchschnittssatz in Prozent, heute und nach Übernahme aller Vorschläge; null ohne Umsatzzahlen. */
  schnittJetzt: number | null;
  schnittDanach: number | null;
  /** Angebote mit Vorschlag und Umsatzzahl / alle Angebote mit Vorschlag. */
  mitZahl: number;
  mitVorschlag: number;
}

export function wirkungSumme(rows: WirkungInput[]): WirkungSumme {
  let delta = 0;
  let revSum = 0;
  let jetzt = 0;
  let danach = 0;
  let mitZahl = 0;
  const vorschlag = rows.filter((r) => r.action === "+1" || r.action === "-1");
  for (const r of vorschlag) {
    const w = wirkungJe30Tage(r);
    if (w !== null) {
      delta += w;
      mitZahl += 1;
    }
  }
  for (const r of rows) {
    if (r.adRevenue30 === null || !(r.adRevenue30 > 0)) continue;
    revSum += r.adRevenue30;
    jetzt += r.rate * r.adRevenue30;
    danach += (r.action === "+1" || r.action === "-1" ? r.newRate : r.rate) * r.adRevenue30;
  }
  return {
    gebuehrDelta: r2(delta),
    schnittJetzt: revSum > 0 ? Math.round((jetzt / revSum) * 100) / 100 : null,
    schnittDanach: revSum > 0 ? Math.round((danach / revSum) * 100) / 100 : null,
    mitZahl,
    mitVorschlag: vorschlag.length,
  };
}
