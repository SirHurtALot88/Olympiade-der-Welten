/**
 * SPIELERPROFIL, REITER „LEISTUNG“: Anzeige-Regeln der Tabelle „Einsatz für Einsatz“ (Sortierung, Bestwerte, Hinweistexte,
 * Zeilen ohne Einsatz). React-frei, liest nur das fertige Modell aus `spielerprofil-leistung-saison.ts`; hier wird nichts gerechnet,
 * was eine Wertung wäre.
 */
import { spanneText } from "@/lib/verletzung/verletzungs-spanne";
import type { SaisonZeile } from "@/lib/foundation/spielerprofil-leistung-saison";

export type LeistungSpalte =
  | "st" | "disziplin" | "gegner" | "team"
  | "eignung" | "erw" | "pp" | "delta" | "platz" | "medaille" | "teamplatz"
  | "form" | "karte" | "zeichen" | "support"
  | "ppg" | "rang" | "hinweis";

/** Erster Klick auf eine Spalte: beste Werte oben (Rang 1 ist der beste), bei Texten und dem Spieltag aufsteigend. */
export const ERSTE_RICHTUNG: Record<LeistungSpalte, 1 | -1> = {
  st: 1, disziplin: 1, gegner: 1, team: -1,
  eignung: -1, erw: -1, pp: -1, delta: -1, platz: 1, medaille: 1, teamplatz: 1,
  form: -1, karte: -1, zeichen: -1, support: -1,
  ppg: -1, rang: 1, hinweis: 1,
};

export type SortWerte = { label: (disziplinId: string) => string };

const MEDAILLEN_RANG = { gold: 1, silber: 2, bronze: 3 } as const;

export function sortWert(z: SaisonZeile, spalte: LeistungSpalte, ctx: SortWerte & { hinweis: (z: SaisonZeile) => string | null }): number | string | null {
  switch (spalte) {
    case "st": return z.spieltag;
    case "disziplin": return z.disziplinId ? ctx.label(z.disziplinId) : null;
    case "gegner": return z.gegner[0]?.name ?? null;
    case "team": return z.team?.punkte ?? null;
    case "eignung": return z.eignung ?? (z.eignungSpanne ? Number.parseInt(z.eignungSpanne, 10) : null);
    case "erw": return z.erwartet;
    case "pp": return z.pp;
    case "delta": return z.delta;
    case "platz": return z.platz;
    case "medaille": return z.medaille ? MEDAILLEN_RANG[z.medaille] : null;
    case "teamplatz": return z.platzImTeam;
    case "form": return z.form?.nachher ?? null;
    case "karte": return z.karte?.wert ?? null;
    case "zeichen": return z.art === "gespielt" ? (z.spielerDesSpieltags ? 4 : 0) + (z.kapitaen ? 2 : 0) + (z.sperreAusgeloest ? 1 : 0) || null : null;
    case "support": return z.support ? z.support.gegeben + z.support.bekommen : null;
    case "ppg": return z.ppGesamt;
    case "rang": return z.ppRang;
    case "hinweis": return ctx.hinweis(z);
  }
}

/** Zeilen ohne Wert stehen in jeder Richtung am Ende; bei Gleichstand entscheidet der Spieltag. */
export function sortiereZeilen(
  zeilen: ReadonlyArray<SaisonZeile>,
  spalte: LeistungSpalte,
  richtung: 1 | -1,
  ctx: SortWerte & { hinweis: (z: SaisonZeile) => string | null },
): SaisonZeile[] {
  return [...zeilen].sort((a, b) => {
    const x = sortWert(a, spalte, ctx);
    const y = sortWert(b, spalte, ctx);
    if (x == null && y == null) return a.spieltag - b.spieltag;
    if (x == null) return 1;
    if (y == null) return -1;
    const cmp = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de") : x - y;
    return cmp !== 0 ? cmp * richtung : a.spieltag - b.spieltag;
  });
}

export type Bestwerte = { pp: number | null; delta: number | null; platz: number | null; form: number | null };

/** Bestwert je Spalte über die gespielten Zeilen (Unterstreichung). Unter zwei Einsätzen gibt es keinen. */
export function bestwerteDerSaison(zeilen: ReadonlyArray<SaisonZeile>): Bestwerte {
  const gespielt = zeilen.filter((z) => z.art === "gespielt");
  const beste = (werte: Array<number | null>, besser: (a: number, b: number) => number) => {
    const da = werte.filter((w): w is number => w != null);
    // Nicht `reduce(Math.max)`: reduce reicht Index und Feld mit, das ergäbe NaN.
    return da.length >= 2 ? da.reduce((a, b) => besser(a, b)) : null;
  };
  return {
    pp: beste(gespielt.map((z) => z.pp), Math.max),
    delta: beste(gespielt.map((z) => (z.delta != null && z.delta > 0 ? z.delta : null)), Math.max),
    platz: beste(gespielt.map((z) => z.platz), Math.min),
    form: beste(gespielt.map((z) => z.form?.nachher ?? null), Math.max),
  };
}

export type HinweisTon = "rot" | "gold" | "leise";
export type Hinweis = { text: string; ton: HinweisTon };

const spieltage = (n: number) => `${n} ${n === 1 ? "Spieltag" : "Spieltage"}`;

/** Alle Hinweise einer Zeile, der wichtigste zuerst (die Spalte zeigt den ersten, der Hover alle). */
export function zeilenHinweise(z: SaisonZeile, heute: boolean): Hinweis[] {
  const aus: Hinweis[] = [];
  if (z.art === "gespielt") {
    if (z.verletzung) aus.push({ text: `${z.verletzung.diagnose ?? "Verletzung"} · fällt ${z.verletzung.spanne ? spanneText(z.verletzung.spanne) : spieltage(z.verletzung.spieltage)} aus`, ton: "rot" });
    if (z.sperreAusgeloest) aus.push({ text: z.sperreAusgeloest === "rot" ? "Rote Karte · Sperre" : "5. gelbe Karte · Sperre", ton: "rot" });
    if (z.groessteUeberraschung) aus.push({ text: "größte Überraschung der Saison", ton: "gold" });
    if (z.form?.bremse) {
      aus.push({ text: z.form.bremse.art === "erschoepfung" ? "erschöpft, Form gebremst" : "Verletzung bremst die Form", ton: "leise" });
    }
    return aus;
  }
  const nr = z.kaderRaenge?.find((r) => r.disziplinId === z.disziplinId)?.rang ?? null;
  if (z.disziplinId && (z.art === "heute" || z.art === "kommt")) {
    const rang = nr != null ? `Nr. ${nr} im Kader` : null;
    if (heute && z.art === "heute") aus.push({ text: ["heute", z.aufgestellt ? "aufgestellt" : "vorgesehen", rang].filter(Boolean).join(" · "), ton: "gold" });
    else aus.push({ text: [z.aufgestellt ? "aufgestellt" : null, rang].filter(Boolean).join(" · "), ton: "leise" });
  }
  return aus.filter((h) => h.text);
}

/** Breite Zeile eines Spieltags ohne Einsatz (mit und ohne Vorhersage). `verletzung` = die Verletzung, die diesen Spieltag deckt. */
export function ausfallText(
  z: SaisonZeile,
  label: (disziplinId: string) => string,
  verletzung: { diagnose?: string | null; schwere?: string | null; disziplinId?: string | null; verursacherName?: string | null } | null,
  offen: boolean,
): string {
  const beide = z.disziplinen.map(label).join(" und ");
  const raenge = (z.kaderRaenge ?? [])
    .map((r, i) => `Nr. ${r.rang}${i === 0 ? " im Kader" : ""} in ${label(r.disziplinId)}${r.plaetze != null ? ` (${r.plaetze} Plätze)` : ""}`)
    .join(", ");
  switch (z.art) {
    case "verletzt": {
      const woher = [verletzung?.disziplinId ? `aus ${label(verletzung.disziplinId)}` : null, verletzung?.verursacherName ? `durch ${verletzung.verursacherName}` : null].filter(Boolean).join(" ");
      const was = verletzung?.diagnose ? `${verletzung.diagnose}${verletzung.schwere ? ` (${verletzung.schwere})` : ""}${woher ? ` ${woher}` : ""}` : null;
      return [offen ? "Fällt verletzt aus" : "Verletzt gefehlt", was].filter(Boolean).join(": ") + (beide ? ` · ${beide} ${offen ? "ohne Einsatz" : "verpasst"}` : "");
    }
    case "gesperrt":
      return `Gesperrt${beide ? ` · ${beide} ${offen ? "ohne Einsatz" : "verpasst"}` : ""}`;
    case "ohne_verein":
      return "Ohne Verein an diesem Spieltag";
    case "nicht_aufgestellt":
      return `Nicht aufgestellt${beide ? ` · kein Einsatz in ${beide}` : ""}`;
    default:
      if (z.aufgestellt === false) return `Laut Aufstellung ohne Einsatz${raenge ? `: ${raenge}` : ""}`;
      if (z.kaderRaenge) return `Voraussichtlich ohne Einsatz${raenge ? `: ${raenge}` : ""}`;
      return `Noch offen${beide ? ` · ${beide}` : ""}`;
  }
}

/** Deckt eine Verletzung diesen Spieltag (nach dem Eintritt, für die Dauer des Ausfalls)? */
export function verletzungFuerSpieltag<V extends { seasonId: string; matchdayId: string; matchdaysMissed: number }>(
  verletzungen: ReadonlyArray<V> | null | undefined,
  saisonId: string,
  spieltag: number,
  nummer: (matchdayId: string) => number,
): V | null {
  return (
    (verletzungen ?? []).find((v) => v.seasonId === saisonId && spieltag > nummer(v.matchdayId) && spieltag <= nummer(v.matchdayId) + v.matchdaysMissed) ?? null
  );
}
