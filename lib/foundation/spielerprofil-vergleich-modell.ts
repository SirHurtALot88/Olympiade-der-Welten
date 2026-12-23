/**
 * RECHNUNG DES REITERS „VERGLEICH“ IM SPIELERPROFIL (Mockup `public/mockups/profil-rest-22-12/vergleich.html`).
 * Kern ist der BEITRAG: um wie viele Punkte Eignung unsere Startreihe einer Disziplin besser ist, weil ein Spieler da ist
 * (Eignung minus die des Spielers, der sonst auf diesem Platz stünde; wer auf der Bank säße, hat 0).
 *
 * Alles rechnet mit Bereichen: was der Betrachter nur ungefähr weiß, geht als Spanne hinein und kommt als Spanne heraus. „Sicher vorn“
 * heißt, die Spannen überlappen nicht. REINE ANZEIGE, React-frei (Test: `tests/spielerprofil-vergleich-modell.test.ts`), nichts hier
 * schreibt in den Spielstand oder ändert eine Wertung.
 */
import { berechneStaerke, FEHLPLATZ_WERT } from "@/lib/market/transfermarkt-kaderstaerke";

/** Ein Wert, wie ihn der Betrachter kennt: genau bei `von === bis`. `null` = gar nicht bekannt. */
export type Bereich = { von: number; bis: number };

export const genau = (wert: number): Bereich => ({ von: wert, bis: wert });
export const istGenau = (b: Bereich) => b.von === b.bis;
export const mitteVon = (b: Bereich) => (b.von + b.bis) / 2;

/** Ein Spieler unseres Kaders mit seiner Eignung in einer Disziplin. */
export type KaderWert = { playerId: string; wert: number };

export type Beitrag = Bereich & {
  /** Eignung des Spielers, an dem er vorbei muss (der letzte Startplatz ohne ihn). */
  grenze: number;
  /** Wer das ist; `null`, wenn der Platz sonst leer bliebe (zählt dann wie in der Kaderstärke mit dem Fehlplatz-Wert). */
  grenzSpielerId: string | null;
};

/** Unsere Kaderwerte ohne `spielerId`, beste zuerst. */
export function andereAbsteigend(kader: readonly KaderWert[], spielerId: string): KaderWert[] {
  return kader.filter((k) => k.playerId !== spielerId).sort((a, b) => b.wert - a.wert);
}

/**
 * Beitrag zur Startreihe mit `plaetze` Plätzen. Dieselbe Formel für eigene und fremde Spieler: beim eigenen rückt ohne ihn der
 * Platz-N der übrigen nach, beim fremden verdrängt er genau diesen.
 */
export function beitragIn(wert: Bereich | null, andere: readonly KaderWert[], plaetze: number): Beitrag | null {
  if (!wert || plaetze <= 0) return null;
  const letzter = andere[plaetze - 1] ?? null;
  const grenze = letzter?.wert ?? FEHLPLATZ_WERT;
  return { von: Math.max(0, wert.von - grenze), bis: Math.max(0, wert.bis - grenze), grenze, grenzSpielerId: letzter?.playerId ?? null };
}

/** Startet er? „vielleicht“, wenn erst der obere Rand der Spanne für die Startreihe reicht. */
export function startet(beitrag: Bereich): "ja" | "vielleicht" | "nein" {
  if (Math.round(beitrag.bis) <= 0) return "nein";
  return Math.round(beitrag.von) > 0 ? "ja" : "vielleicht";
}

export type Fuehrung =
  | { art: "sicher"; index: number; vorsprung: number }
  | { art: "wohl"; index: number }
  | { art: "gleich" }
  | { art: "unbekannt" };

/**
 * Wer liegt vorn? Sicher nur, wenn die Spanne des Besten die aller anderen nicht berührt; sonst „wohl“ (höhere Mitte) oder
 * gleichauf. Eine unbekannte Seite macht den Vergleich unbekannt.
 */
export function fuehrung(werte: ReadonlyArray<Bereich | null>): Fuehrung {
  if (werte.length < 2 || werte.some((w) => w == null)) return { art: "unbekannt" };
  const bekannt = werte as ReadonlyArray<Bereich>;
  const reihe = bekannt.map((w, index) => ({ w, index })).sort((a, b) => mitteVon(b.w) - mitteVon(a.w));
  const [erster, zweiter] = [reihe[0]!, reihe[1]!];
  const vorsprung = Math.round(mitteVon(erster.w)) - Math.round(mitteVon(zweiter.w));
  const sicher = reihe.slice(1).every((r) => erster.w.von > r.w.bis);
  if (vorsprung <= 0) return { art: "gleich" };
  return sicher ? { art: "sicher", index: erster.index, vorsprung } : { art: "wohl", index: erster.index };
}

/** Summe der Beiträge; `offen` zählt Disziplinen, zu denen gar nichts bekannt ist. */
export function summeVon(werte: ReadonlyArray<Bereich | null>): { summe: Bereich; offen: number } {
  let von = 0;
  let bis = 0;
  let offen = 0;
  for (const w of werte) {
    if (!w) {
      offen += 1;
      continue;
    }
    // Wie angezeigt: jede Zeile gerundet, dann addiert, damit die Summe zur Spalte passt.
    von += Math.round(w.von);
    bis += Math.round(w.bis);
  }
  return { summe: { von, bis }, offen };
}

/** Saisons, über die eine Ablöse beim „Preis je Leistung“ verteilt wird (Vorschlag aus dem Mockup). */
export const ABLOESE_SAISONS = 3;

/** (Gehalt je Saison + ein Drittel der Ablöse) je Punkt Beitrag. `bis: null` = nach oben offen (Beitrag kann 0 sein). */
export function kostenJePunkt(gehalt: Bereich | null, abloese: Bereich | null, beitrag: Bereich): { von: number; bis: number | null } | null {
  if (!gehalt || !abloese || beitrag.bis <= 0) return null;
  const von = (gehalt.von + abloese.von / ABLOESE_SAISONS) / beitrag.bis;
  const bis = beitrag.von > 0 ? (gehalt.bis + abloese.bis / ABLOESE_SAISONS) / beitrag.von : null;
  return { von, bis };
}

/** Index des sicher besten Werts (ohne Überlappung mit den anderen), sonst `null`. Fehlende Seiten zählen nicht mit. */
export function besterIndex(werte: ReadonlyArray<Bereich | null>, richtung: "hoch" | "tief", stellen = 0): number | null {
  const bekannt = werte.map((w, index) => ({ w, index })).filter((x): x is { w: Bereich; index: number } => x.w != null);
  if (bekannt.length < 2) return null;
  const f = 10 ** stellen;
  const r = (x: number) => Math.round(x * f) / f;
  const vorne = [...bekannt].sort((a, b) => (richtung === "hoch" ? mitteVon(b.w) - mitteVon(a.w) : mitteVon(a.w) - mitteVon(b.w)))[0]!;
  const sicher = bekannt.every((x) => x.index === vorne.index || (richtung === "hoch" ? r(vorne.w.von) > r(x.w.bis) : r(vorne.w.bis) < r(x.w.von)));
  return sicher ? vorne.index : null;
}

/** Kaderstärke: je Disziplin der Schnitt der besten sechs, darüber der Schnitt aller Disziplinen (wie Transfermarkt). */
export function kaderStaerke(werteJeDisziplin: ReadonlyArray<readonly number[]>): number | null {
  if (werteJeDisziplin.length === 0) return null;
  return werteJeDisziplin.reduce((summe, werte) => summe + berechneStaerke(werte), 0) / werteJeDisziplin.length;
}

export type DisziplinLage = {
  id: string;
  plaetze: number;
  /** Unser Kader in dieser Disziplin (Verletzte zählen nicht, wie in der Kaderstärke). */
  kader: readonly KaderWert[];
};

export type KaderWirkung = {
  /** Kaderstärke heute. */
  heute: number;
  /** Eigener Spieler: Änderung ohne ihn (≤ 0). Fremder: Änderung mit ihm (≥ 0), als Spanne. */
  delta: Bereich;
  /** Wer nachrückt (eigener) bzw. wen er verdrängt (fremder), mit der Zahl der Disziplinen, häufigste zuerst. */
  andere: Array<{ playerId: string; anzahl: number }>;
};

/** „Ohne ihn“ für eigene, „mit ihm“ für fremde Spieler. */
export function kaderWirkung(lagen: readonly DisziplinLage[], spielerId: string, eigen: boolean, werte: (disziplinId: string) => Bereich | null): KaderWirkung | null {
  if (lagen.length === 0) return null;
  const heute = kaderStaerke(lagen.map((l) => l.kader.map((k) => k.wert)));
  if (heute == null) return null;
  const anderswo = lagen.map((l) => ({ lage: l, andere: andereAbsteigend(l.kader, spielerId), wert: werte(l.id) }));
  const zaehler = new Map<string, number>();
  for (const { lage, andere, wert } of anderswo) {
    const b = beitragIn(wert, andere, lage.plaetze);
    if (!b || !b.grenzSpielerId || mitteVon(b) <= 0) continue;
    zaehler.set(b.grenzSpielerId, (zaehler.get(b.grenzSpielerId) ?? 0) + 1);
  }
  let delta: Bereich;
  if (eigen) {
    const ohne = kaderStaerke(anderswo.map((x) => x.andere.map((k) => k.wert)))!;
    delta = genau(ohne - heute);
  } else {
    const mit = (rand: "von" | "bis") => kaderStaerke(anderswo.map((x) => (x.wert ? [...x.andere.map((k) => k.wert), x.wert[rand]] : x.andere.map((k) => k.wert))))!;
    delta = { von: mit("von") - heute, bis: mit("bis") - heute };
  }
  return {
    heute,
    delta,
    andere: [...zaehler.entries()].map(([playerId, anzahl]) => ({ playerId, anzahl })).sort((a, b) => b.anzahl - a.anzahl),
  };
}

/** „61–75“ (Nebel/Spanne) als Bereich; `null`, wenn der Text kein Zahlenbereich ist. */
export function bereichAusText(text: string | null | undefined): Bereich | null {
  const treffer = text?.match(/^\s*(\d+)\s*[–-]\s*(\d+)\s*$/);
  return treffer ? { von: Number(treffer[1]), bis: Number(treffer[2]) } : null;
}

export type Urteil = {
  /** Wer uns am meisten hilft; `null`, wenn keiner in eine Startreihe käme. */
  meiste: { index: number; sicher: boolean } | "gleich" | null;
  /** Wer je Punkt Beitrag am günstigsten ist. */
  guenstigste: number | null;
};

export function urteil(beitraege: ReadonlyArray<Bereich>, kosten: ReadonlyArray<{ von: number; bis: number | null } | null>): Urteil {
  let meiste: Urteil["meiste"] = null;
  if (beitraege.some((b) => b.bis > 0)) {
    const f = fuehrung(beitraege);
    meiste = f.art === "sicher" ? { index: f.index, sicher: true } : f.art === "wohl" ? { index: f.index, sicher: false } : "gleich";
  }
  const billig = kosten
    .map((k, index) => (k ? { index, mitte: k.bis == null ? Number.POSITIVE_INFINITY : (k.von + k.bis) / 2 } : null))
    .filter((x): x is { index: number; mitte: number } => x != null && Number.isFinite(x.mitte))
    .sort((a, b) => a.mitte - b.mitte)[0];
  return { meiste, guenstigste: billig?.index ?? null };
}
