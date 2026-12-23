/**
 * ZERLEGUNG DES WETTKAMPFWERTS JE EINSATZ (Reiter „Leistung“, 22.12.): kompakte Speicherform und Lesen. Die Werte selbst stammen aus der
 * „Warum“-Zerlegung (`ergebnis-teile.ts` / `ergebnis-teile-arena.ts`), also aus den Stellen, die Form, Karte und Kapitän rechnen; hier
 * wird nichts nachgerechnet. Reine Anzeige, nie Teil der Wertung.
 */
import type { EinsatzWertTeile } from "@/lib/data/olyDataTypes";

/** Was die Warum-Zerlegung je Spieler liefert (ungerundet). */
export type EinsatzWertRoh = {
  quelle: "arena" | "pps";
  eignung: number;
  /** Wert im Wettkampf; bei "pps" ersetzt ihn der (debuff-skalierte) `finalPlayerScore` der Zeile. */
  wert: number;
  form: number;
  karte: number;
  kapitaen: number;
  verletzung: number;
  rolle: number;
};

/** Die gespielten Formkarten einer Team-Seite, wie `calculateFormModifierForSide` sie gerechnet hat. */
export type EinsatzKartenSeite = {
  karten: ReadonlyArray<{ wert: number; farbe: string | null }>;
  disziplinFarbe: string | null;
  /** Nur bei scharfer Farbregel: wer Farbträger war. */
  jeSpieler: Record<string, { istTraeger?: boolean }> | null;
};

const r1 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 10) / 10;

export function packeEinsatzWertTeile(
  roh: EinsatzWertRoh,
  input: { playerId: string; basisDerZeile: number; finalPlayerScore: number; formVorher: number | null | undefined; karten?: EinsatzKartenSeite | null },
): EinsatzWertTeile {
  const eignung = r1(roh.eignung);
  const wert = r1(roh.quelle === "pps" ? input.finalPlayerScore : roh.wert);
  const form = r1(roh.form);
  const karte = r1(roh.karte);
  const kapitaen = r1(roh.kapitaen);
  const verletzung = r1(roh.verletzung);
  const rolle = r1(roh.rolle);
  // Kartenwert = Summe der gespielten Karten; Farbe = die der größten Karte; Farbbonus = greift bei genau diesem Spieler.
  const karten = input.karten?.karten ?? [];
  const groesste = karten.length > 0 ? karten.reduce((a, b) => (Math.abs(b.wert) > Math.abs(a.wert) ? b : a)) : null;
  const farbbonus = input.karten?.jeSpieler
    ? Boolean(input.karten.jeSpieler[input.playerId]?.istTraeger)
    : karten.some((k) => k.farbe != null && k.farbe === input.karten?.disziplinFarbe);
  return {
    ...(eignung !== r1(input.basisDerZeile) ? { e: eignung } : {}),
    w: wert,
    ...(form !== 0 ? { f: form } : {}),
    ...(input.formVorher != null && Number.isFinite(input.formVorher) ? { fv: r1(input.formVorher) } : {}),
    ...(karte !== 0 ? { k: karte } : {}),
    ...(groesste ? { kw: r1(karten.reduce((summe, k) => summe + k.wert, 0)), ...(groesste.farbe ? { kf: groesste.farbe } : {}), ...(farbbonus ? { kb: 1 as const } : {}) } : {}),
    ...(kapitaen !== 0 ? { c: kapitaen } : {}),
    ...(verletzung !== 0 ? { v: verletzung } : {}),
    ...(rolle !== 0 ? { r: rolle } : {}),
  };
}

export type EinsatzZerlegung = {
  eignung: number;
  form: number;
  formVorher: number | null;
  formkarte: number;
  kartenwert: number | null;
  kartenfarbe: string | null;
  farbbonus: boolean;
  kapitaen: number;
  /** Abzug wegen Verletzung in dieser Disziplin (≤ 0). */
  verletzung: number;
  /** Rollenpassung des Platzes. */
  rolle: number;
  /** Alles, was sich nicht einzeln benennen lässt (Moral, Mutator, Erschöpfung, Ausrüstung, Rundung): Eignung + Teile + Rest = Wert. */
  rest: number;
  wert: number;
};

/** `null`, wenn die Zeile keine Zerlegung trägt (älterer Einsatz): die Anzeige zeigt dann „–“. */
export function leseEinsatzWertTeile(zeile: { baseValue: number; wertTeile?: EinsatzWertTeile | null }): EinsatzZerlegung | null {
  const t = zeile.wertTeile;
  if (!t) return null;
  const eignung = r1(t.e ?? zeile.baseValue);
  const form = t.f ?? 0;
  const formkarte = t.k ?? 0;
  const kapitaen = t.c ?? 0;
  const verletzung = t.v ?? 0;
  const rolle = t.r ?? 0;
  return {
    eignung,
    form,
    formVorher: t.fv ?? null,
    formkarte,
    kartenwert: t.kw ?? null,
    kartenfarbe: t.kf ?? null,
    farbbonus: t.kb === 1,
    kapitaen,
    verletzung,
    rolle,
    rest: r1(t.w - eignung - form - formkarte - kapitaen - verletzung - rolle),
    wert: t.w,
  };
}
