/**
 * WACHSTUMSKURVE (22.12., Stempel `wachstumsBremse`, Doku `docs/regeln/wachstums-bremse.md`). Rein, ohne Spielstand.
 * Chris 22.12.: "max target 5 staerke pro season fuer ausnahmetalente 4 sind stark 3 sind gut aber hinten raus muesste es auch mal wieder runter gehen" und
 * "dass der schnitt der reinen attribute nicht 80 irgendwann uebersteigt". Mass ist der Schnitt der zwoelf Attribute.
 *
 * Die Zielhoehe haengt am Grundschnitt aus der Datenbank und an der Talentart, ueber `weichAb` wird sie weich und erreicht `ende` nie. Der Zuwachs je Saison ist
 * `k` x Luecke zur Zielhoehe, weich begrenzt durch das Tempo. Daraus entsteht nur der BEGINN der weichen Saisonbremse: kein Deckel, viel Training kommt darueber.
 * Der Altersabbau bleibt der von "neu8".
 */
export const WACHSTUMS_KURVE = {
  k: 0.24,
  /** Zielhoehe = Grundschnitt x `faktor` x Talent + `aufstieg` x (`aufstiegBis` - Grundschnitt) fuer schwache Grundwerte. */
  ziel: { faktor: 1.12, aufstieg: 0.4, aufstiegBis: 60, weichAb: 78, ende: 80 },
  /** Hoechstes Tempo (Schnitt je Saison) und sein Anteil nach Alter [bis Alter, Anteil]; ab 30 kein Ziel-Zuwachs. */
  tempo: 5,
  tempoAlter: [[23, 1], [26, 0.8], [29, 0.6], [Infinity, 0]] as ReadonlyArray<readonly [number, number]>,
  /** Talentart: [Faktor auf die Zielhoehe, Faktor auf das Tempo]. */
  talent: { wunder: [1.02, 1.2], blitz: [1.01, 1.1], schnell: [1, 1.05], normal: [1, 1], langsam: [0.99, 0.85], stockend: [0.97, 0.7] } as Record<string, readonly [number, number]>,
  /** Weiche Saisonbremse um den Ziel-Zuwachs: frei bis `frei` x Ziel, dann ausgleitend auf `ende` x Ziel; darueber bleibt `rest` vom ungebremsten Zuwachs (kein Deckel). */
  bremse: { frei: 0.3, ende: 1.1, rest: 0.03, mindest: 0.1 },
};

const talentVon = (talent: string | null | undefined): readonly [number, number] => WACHSTUMS_KURVE.talent[talent ?? "normal"] ?? WACHSTUMS_KURVE.talent.normal!;

/** Die Hoehe, auf die ein Spieler bei guter Foerderung zulaeuft (Schnitt der zwoelf Attribute, immer unter `ende`). */
export function zielSchnitt(grund: number, talent?: string | null): number {
  const { faktor, aufstieg, aufstiegBis, weichAb, ende } = WACHSTUMS_KURVE.ziel;
  const roh = grund * faktor * talentVon(talent)[0] + aufstieg * Math.max(0, aufstiegBis - grund);
  return roh <= weichAb ? roh : weichAb + (ende - weichAb) * (1 - Math.exp(-(roh - weichAb) / (ende - weichAb)));
}

/** Ziel-Zuwachs des Schnitts in einer Saison (0 ab der Zielhoehe und ab 30 Jahren). */
export function zielZuwachs(schnitt: number, alter: number, grund: number, talent?: string | null): number {
  const anteil = (WACHSTUMS_KURVE.tempoAlter.find(([bis]) => alter <= bis) ?? WACHSTUMS_KURVE.tempoAlter.at(-1)!)[1];
  const x = WACHSTUMS_KURVE.k * Math.max(0, zielSchnitt(grund, talent) - schnitt);
  const t = WACHSTUMS_KURVE.tempo * anteil * talentVon(talent)[1];
  return x <= 0 || t <= 0 ? 0 : Math.pow(Math.pow(x, -4) + Math.pow(t, -4), -0.25);
}

/** Ziel-Zuwachs als Netto der zwoelf Attribute je Saison in der alten Skala (mindestens `mindest`); `skala` = Streckungsfaktor der Attribute. */
export function zielNetto(zuwachs: number, skala: number): number {
  return Math.max(WACHSTUMS_KURVE.bremse.mindest, (12 * zuwachs) / skala);
}

/** Tagesfaktor der Bremse aus dem bisherigen Netto der Saison (1 bis `frei` x Ziel). */
export function kurvenFaktor(nettoBisher: number, ziel: number): number {
  const { frei, ende, rest } = WACHSTUMS_KURVE.bremse;
  const s = frei * ziel;
  return nettoBisher <= s ? 1 : Math.max(rest, 1 - (nettoBisher - s) / ((ende - frei) * ziel));
}

/** Saisonsumme nach der Bremse, wenn ungebremst `netto` herauskaeme (dieselbe Kurve wie der Tagesfaktor, geschlossen gerechnet). */
export function kurvenWeich(netto: number, ziel: number): number {
  const { frei, ende, rest } = WACHSTUMS_KURVE.bremse;
  const s = frei * ziel;
  if (netto <= s) return netto;
  const t = (ende - frei) * ziel;
  const x = netto - s;
  const knick = -t * Math.log(rest);
  return x <= knick ? s + t * (1 - Math.exp(-x / t)) : s + t * (1 - rest) + rest * (x - knick);
}
