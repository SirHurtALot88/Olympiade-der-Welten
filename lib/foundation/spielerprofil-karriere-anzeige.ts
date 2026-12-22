/**
 * KARRIERESEITE (22.12.): die reinen Rechnungen der Anzeige (Summen, Schnitte, Bestwerte, Farbstufen). Ohne React und ohne
 * GameState, damit sie prüfbar sind (`tests/spielerprofil-karriere.test.ts`).
 * GRUNDSATZ: Unbekanntes zählt nie als 0. Eine Summe über Saisons mit Lücken ist eine Teilsumme und wird als solche markiert.
 */
import { stufe7AusAnteil, stufeFuer, type StufenErgebnis } from "@/lib/foundation/stufen-farbe";
import type { KarriereDisziplin, KarriereZeile } from "@/lib/foundation/spielerprofil-karriere-typen";

/** `wert` ist `null`, wenn keine Saison den Wert kennt; `fehlt` zählt die Saisons, die ihn haben sollten, aber nicht gespeichert haben. */
export type Teilsumme = { wert: number | null; fehlt: number };

/** `nurLiga`: Werte, die es nur bei uns gibt (Plätze, Bereiche, Karten): eine Auslandssaison fehlt dort nicht. */
export function summe(zeilen: ReadonlyArray<KarriereZeile>, wertVon: (z: KarriereZeile) => number | null | undefined, nurLiga = false): Teilsumme {
  let wert: number | null = null;
  let fehlt = 0;
  let ausgelassen = 0;
  for (const z of zeilen) {
    const x = wertVon(z);
    if (x != null) wert = (wert ?? 0) + x;
    else if (nurLiga && z.ort === "ausland") ausgelassen += 1;
    else fehlt += 1;
  }
  // Eine bekannte 0 neben unbekannten Saisons sagt nichts über die Laufbahn: das bleibt „–“, nicht „0+“.
  return { wert: wert == null || (wert === 0 && fehlt + ausgelassen > 0) ? null : Math.round(wert * 100) / 100, fehlt };
}

/** Schnitt je Saison über die abgeschlossenen Saisons mit bekanntem Wert (zwei Zeilen derselben Saison zählen als eine Saison). */
export function schnittJeSaison(zeilen: ReadonlyArray<KarriereZeile>, wertVon: (z: KarriereZeile) => number | null | undefined, art: "summe" | "mittel" = "summe"): number | null {
  const je = new Map<number, number[]>();
  for (const z of zeilen) {
    if (z.laeuft) continue;
    const x = wertVon(z);
    if (x == null) continue;
    je.set(z.saisonNr, [...(je.get(z.saisonNr) ?? []), x]);
  }
  if (je.size === 0) return null;
  const werte = [...je.values()].map((w) => w.reduce((s, x) => s + x, 0) / (art === "mittel" ? w.length : 1));
  return werte.reduce((s, x) => s + x, 0) / werte.length;
}

export const ppJeEinsatz = (pp: number | null, einsaetze: number | null): number | null => (pp == null || !einsaetze ? null : pp / einsaetze);

/**
 * Bestwert der Laufbahn je Spalte: nur abgeschlossene Saisons, mindestens zwei bekannte Werte. Zähler mit Bestwert 0 werden
 * nicht unterstrichen (null Medaillen sind keine Bestleistung).
 */
export function bestwert(zeilen: ReadonlyArray<KarriereZeile>, wertVon: (z: KarriereZeile) => number | null | undefined, richtung: 1 | -1): number | null {
  if (zeilen.length <= 2) return null;
  const werte = zeilen.filter((z) => !z.laeuft).map(wertVon).filter((x): x is number => x != null);
  if (werte.length < 2) return null;
  const best = richtung > 0 ? Math.max(...werte) : Math.min(...werte);
  return richtung > 0 && best === 0 ? null : best;
}

const reihen = new Map<number, number[]>();
const reihe = (n: number) => {
  let r = reihen.get(n);
  if (!r) {
    r = Array.from({ length: n }, (_, i) => i + 1);
    reihen.set(n, r);
  }
  return r;
};

/** Farbstufe eines Platzes (1 = bester) unter `von` Spielern: dieselbe Regel wie überall (`stufeFuer`). */
export function platzStufe(rang: number | null | undefined, von: number | null | undefined): StufenErgebnis | null {
  if (rang == null || !von || von < 1) return null;
  return stufeFuer({ wert: rang, skala: "absolut", feld: reihe(Math.round(von)), wenigerIstBesser: true });
}

/** Stufe 1 bis 7 eines Platzes, für Balkenfarben. */
export const platzStufe7 = (rang: number | null, von: number | null): number | null =>
  rang == null || !von ? null : stufe7AusAnteil((rang - 1) / von);

/** Disziplinen über mehrere Zeilen zusammengezählt. Ein Zähler ist `null`, wenn ihn keine Saison kennt; `lueckenhaft`, wenn manche ihn nicht kennen. */
export type DisziplinSumme = {
  id: string;
  starts: number | null;
  pp: number | null;
  gold: number | null;
  silber: number | null;
  bronze: number | null;
  podium: number;
  top10: number | null;
  top25: number | null;
  top50: number | null;
  sds: number | null;
  /** Mittlerer Platz über die Saisons, die Platzsummen kennen. */
  schnittPlatz: number | null;
  bester: number | null;
  lueckenhaft: boolean;
};

const addiere = (a: number | null, b: number | null): number | null => (b == null ? a : (a ?? 0) + b);

export function disziplinSummen(zeilen: ReadonlyArray<KarriereZeile>): DisziplinSumme[] {
  const je = new Map<string, DisziplinSumme & { rangSumme: number; rangStarts: number }>();
  for (const z of zeilen) {
    for (const d of z.disziplinen) {
      const s = je.get(d.id) ?? { id: d.id, starts: null, pp: null, gold: null, silber: null, bronze: null, podium: 0, top10: null, top25: null, top50: null, sds: null, schnittPlatz: null, bester: null, lueckenhaft: false, rangSumme: 0, rangStarts: 0 };
      je.set(d.id, s);
      for (const feld of ["starts", "pp", "gold", "silber", "bronze", "top10", "top25", "top50", "sds"] as const) {
        s[feld] = addiere(s[feld], d[feld]);
        if (d[feld] == null) s.lueckenhaft = true;
      }
      s.podium += d.podium;
      if (d.rangSumme != null && d.starts) {
        s.rangSumme += d.rangSumme;
        s.rangStarts += d.starts;
      }
      if (d.bestRang != null) s.bester = s.bester == null ? d.bestRang : Math.min(s.bester, d.bestRang);
    }
  }
  return [...je.values()].map(({ rangSumme, rangStarts, ...s }) => ({
    ...s,
    pp: s.pp == null ? null : Math.round(s.pp * 10) / 10,
    schnittPlatz: rangStarts > 0 && rangSumme > 0 ? rangSumme / rangStarts : null,
  }));
}

export type Platzfeld = "gold" | "silber" | "bronze" | "top10" | "top25" | "top50" | "sds";

const PASST: Record<Platzfeld, (platz: number) => boolean> = {
  gold: (p) => p === 1,
  silber: (p) => p === 2,
  bronze: (p) => p === 3,
  top10: (p) => p <= 10,
  top25: (p) => p <= 25,
  top50: (p) => p <= 50,
  sds: (p) => p === 1,
};
const BENOETIGT: Record<Platzfeld, number> = { gold: 1, silber: 2, bronze: 3, top10: 10, top25: 25, top50: 50, sds: 1 };

/**
 * Die Spieltage hinter einem Zähler einer Disziplin in einer Saison, nur wenn sie vollständig bekannt sind (sonst leer:
 * dann nennt der Hover nur die Anzahl, statt eine halbe Liste als ganze auszugeben).
 */
export function spieltageHinter(d: KarriereDisziplin, feld: Platzfeld): number[] {
  const anzahl = d[feld];
  if (anzahl == null || anzahl === 0 || (feld !== "sds" && d.tageBis < BENOETIGT[feld])) return [];
  if (feld === "sds") return d.sdsTage.length === anzahl ? d.sdsTage : [];
  const tage = d.tage.filter((t) => PASST[feld](t.platz)).map((t) => t.spieltag);
  return tage.length === anzahl ? tage : [];
}
