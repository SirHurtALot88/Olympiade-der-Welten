/**
 * DIE WELTKARTE (23.12., Chris: „bau die karte ruhig auch ins spiel als navigationspunkt ein interaktiv“).
 *
 * Orte, Gebiete, Lage und Texte stehen in EINER Datendatei, `data/welt/weltkarte.json` (Koordinaten in einer Karte von
 * 2400 × 1600, Kartengrund `public/welt/kartengrund.webp`). Wer einen Namen oder eine Lage ändern will, ändert nur dort.
 * Ein Ort zeigt das Zeichen seines Typs; trägt er `bild` (Pfad unter `public/`), zeigt die Karte stattdessen das Bild.
 * Reine Anzeige: kein Stempel, keine Wertung.
 */
import daten from "@/data/welt/weltkarte.json";

export const KARTE_BREITE = 2400;
export const KARTE_HOEHE = 1600;
export const KARTENGRUND = "/welt/kartengrund.webp";

export const ORT_TYPEN = {
  hof: "Königshof",
  stadt: "Stadt",
  festung: "Festung",
  heilig: "Kloster oder Tempel",
  dorf: "Dorf oder Viertel",
  lager: "Lager oder Revier",
  ruine: "Ruine oder Schlachtfeld",
  tor: "Tor oder Schlund",
  hafen: "Hafen",
  berg: "Berg",
  tief: "Unter Wasser",
  insel: "Insel",
  rand: "Rand der Welt",
  traum: "Kein fester Ort",
} as const;

export type OrtTyp = keyof typeof ORT_TYPEN;

type Gemeinsam = {
  id: string;
  name: string;
  x: number;
  y: number;
  satz: string;
  volk: string[];
  namen: string[];
  ausland?: boolean;
};

export type Gebiet = Gemeinsam & {
  art: "gebiet";
  /** Schriftgröße des Gebietsnamens in Karteneinheiten und seine Drehung in Grad. */
  schrift: number;
  drehung: number;
  wasser?: boolean;
  /** Helle Schrift auf dunklem Grund (Dämonenreich) bzw. am Rand der Welt. */
  stil?: "dunkel" | "rand";
};

export type Ort = Gemeinsam & {
  art: "ort";
  typ: OrtTyp;
  /** Name des Gebiets, in dem der Ort liegt (bei der Traumwelt „ohne festen Ort“, kein Gebiet). */
  gebiet: string;
  /** 1 = immer beschriftet, 2 = erst beim Hineinzoomen oder Zeigen. */
  rang: number;
  schildX?: number;
  schildY?: number;
  anker?: "start" | "middle" | "end";
  /** Gilden, Orden und Clans mit Sitz hier. */
  sitz?: string[];
  /** Eigenes Ortszeichen als Bilddatei (ersetzt das gezeichnete Zeichen des Typs). */
  bild?: string;
};

export type KartenEintrag = Gebiet | Ort;

export const GEBIETE: Gebiet[] = (daten.gebiete as unknown as Omit<Gebiet, "art">[]).map((g) => ({ ...g, art: "gebiet" }));
export const ORTE: Ort[] = (daten.orte as unknown as Omit<Ort, "art">[]).map((o) => ({ ...o, art: "ort" }));
export const EINTRAEGE: KartenEintrag[] = [...GEBIETE, ...ORTE];
export const EINTRAG_NACH_ID = new Map(EINTRAEGE.map((e) => [e.id, e]));

export const KARTEN_FILTER = [
  { id: "alle", label: "Alles", passt: () => true },
  { id: "hof", label: "Königshöfe", passt: (e: KartenEintrag) => e.art === "ort" && e.typ === "hof" },
  { id: "stadt", label: "Städte und Dörfer", passt: (e: KartenEintrag) => e.art === "ort" && ["stadt", "dorf", "hafen"].includes(e.typ) },
  { id: "gilde", label: "Gilden und Orden", passt: (e: KartenEintrag) => e.art === "ort" && (e.sitz?.length ?? 0) > 0 },
  {
    id: "wasser",
    label: "Wasser",
    passt: (e: KartenEintrag) => (e.art === "gebiet" ? Boolean(e.wasser) : ["tief", "hafen", "insel"].includes(e.typ)),
  },
  { id: "ausland", label: "Ausland", passt: (e: KartenEintrag) => Boolean(e.ausland) },
] as const;

export type KartenFilterId = (typeof KARTEN_FILTER)[number]["id"];

/** Welche Einträge hebt die Auswahl hervor? Ein gewähltes Volk geht vor dem Filter. `null` = nichts abdunkeln. */
export function kartenTreffer(filter: KartenFilterId, volk: string | null): Set<string> | null {
  if (volk) return new Set(EINTRAEGE.filter((e) => e.volk.includes(volk)).map((e) => e.id));
  const f = KARTEN_FILTER.find((x) => x.id === filter);
  if (!f || f.id === "alle") return null;
  return new Set(EINTRAEGE.filter(f.passt).map((e) => e.id));
}

/** Die Völker mit ihrer Spielerzahl im Spielstand, häufigste zuerst. */
export function voelkerZahlen(spieler: ReadonlyArray<{ race?: string | null }>): Array<{ volk: string; zahl: number }> {
  const zahl = new Map<string, number>();
  for (const s of spieler) {
    const volk = s.race?.trim();
    if (volk) zahl.set(volk, (zahl.get(volk) ?? 0) + 1);
  }
  return [...zahl].map(([volk, n]) => ({ volk, zahl: n })).sort((a, b) => b.zahl - a.zahl || a.volk.localeCompare(b.volk, "de"));
}

/** Name → Spieler-ID, damit „bekannte Namen“ ins Profil führen, sofern es die Figur im Spielstand gibt. */
export function spielerNachName(spieler: ReadonlyArray<{ id: string; name: string }>): Map<string, string> {
  const nach = new Map<string, string>();
  for (const s of spieler) {
    const name = s.name.trim().toLowerCase();
    if (name && !nach.has(name)) nach.set(name, s.id);
  }
  return nach;
}
