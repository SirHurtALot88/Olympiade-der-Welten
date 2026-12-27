import type { FinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import type { KontoauszugArt, KontoauszugZeile } from "@/lib/finance/kontoauszug";

/**
 * GELDFLUSS (Chris, 20.12.): zwei Balken im selben Maßstab, woher das Geld der Saison kommt und wohin es geht,
 * dazu die Lücke (oder der Überschuss) und die Kasse. Reine Anzeige: liest dieselben GuV-Posten wie der Reiter GuV
 * (`finanzen.guvPosten`, nur gezählte Posten) und dieselbe Kasse wie der Kassenverlauf (`kasse`, `prognoseEnde`).
 * Keine eigene Rechnung an den Zahlen, nur Gruppieren, Sortieren und Maßstab.
 *
 * INVESTITIONEN (Chris, 24.12.: „wo sind die gebäude (invest?)“): Bauten, Ablösen, Handgelder und Verkaufserlöse stehen nicht in der GuV. Sie kommen
 * aus dem Kontoauszug der Saison (plus zugesagte Käufe und Verkäufe aus der Prognose) und stehen getrennt vom laufenden Geschäft. Laufende Posten,
 * die die GuV nicht führt (Behandlung von Leiden, Scouting-Aufträge, Boni, Raten), stehen als eigene Balkenstücke dabei. Die Kassenzeile geht auf:
 * Saisonstart + laufendes Geschäft + Investitionen (+ Kredite) = Saisonende; was nirgends zugeordnet ist, steht als „Sonstiges“ sichtbar da.
 */
export type GeldflussPosten = {
  key: string;
  label: string;
  /** Immer positiv; die Seite (Einnahme/Ausgabe) steht in der Liste. */
  betrag: number;
  note: string | null;
  /** Aufteilung eines Postens (Tickets: Spiele und Dauerkarten). */
  teile?: Array<{ label: string; betrag: number }>;
};

export type GeldflussZeile = { text: string; betrag: number };

export type GeldflussInvestition = {
  key: "gebaeude" | "arena" | "abloesen" | "handgeld" | "verkauf";
  label: string;
  /** Mit Vorzeichen: minus = ausgegeben, plus = eingenommen. */
  betrag: number;
  zeilen: GeldflussZeile[];
};

export type GeldflussKasse = {
  start: number;
  laufend: number;
  investitionen: number;
  kredite: number;
  sonstiges: number;
  ende: number;
};

export type GeldflussModell = {
  investitionen: GeldflussInvestition[];
  /** `null` ohne Kassenverlauf (z. B. Teilmodell im Test). */
  kasse: GeldflussKasse | null;
  einnahmen: GeldflussPosten[];
  ausgaben: GeldflussPosten[];
  summeEin: number;
  summeAus: number;
  /** Ausgaben minus Einnahmen: größer 0 heißt es fehlen so viel, kleiner 0 ist Überschuss. */
  luecke: number;
  kasseHeute: number;
  kasseEnde: number;
  saisonendeGebucht: boolean;
  /** Ende der Achse in C (Vielfaches von `schritt`). */
  achseMax: number;
  /** Abstand der Hilfslinien in C. */
  schritt: number;
};

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Schöner Linienabstand: 1, 2, 5 mal Zehnerpotenz, so dass etwa vier bis sechs Linien entstehen. */
export function geldflussSchritt(maximum: number): number {
  const roh = Math.max(maximum, 1) / 4;
  const zehner = 10 ** Math.floor(Math.log10(roh));
  for (const f of [1, 2, 5, 10]) if (f * zehner >= roh) return f * zehner;
  return 10 * zehner;
}

/** Laufende Kontoauszug-Arten, die die GuV nicht führt. */
const LAUFEND_AUSSER_GUV: Array<{ key: string; label: string; arten: KontoauszugArt[] }> = [
  { key: "leiden_behandlung", label: "Behandlung von Leiden", arten: ["leiden_behandlung_spieltag"] },
  { key: "zinsen", label: "Zinsen auf die Kasse", arten: ["strafzins_spieltag", "guthabenzins_spieltag"] },
  { key: "scouting_auftraege", label: "Scouting-Aufträge", arten: ["scouting_auftrag_spieltag"] },
  { key: "einsatz_boni", label: "Einsatz-Boni", arten: ["einsatz_bonus", "einsatz_praemie", "gehalt_zuschuss"] },
  { key: "abfindungsraten", label: "Raten für aufgelöste Verträge", arten: ["abfindung_rate_spieltag"] },
  { key: "klubgeschaefte", label: "Klubgespräche und Leihen", arten: ["klubgespraech_geld", "leihe_geld", "freundschaftsspiel"] },
  { key: "vorstand_praemien", label: "Sieg- und Treueprämien", arten: ["vorstand_praemien"] },
  { key: "notfall_kasse", label: "Notfall-Kasse", arten: ["notfall_kasse"] },
];
const KREDIT_ARTEN: KontoauszugArt[] = ["kredit_aufnahme", "kredit_vergabe", "kredit_abloesung", "kredit_rate_saisonende", "kredit_tilgung_spieltag", "kredit_eingang_spieltag"];
const TRANSFER_ARTEN: KontoauszugArt[] = ["kaderaufbau", "transfer_kauf", "transfer_verkauf", "abloese_rate", "weiterverkauf_anteil", "vertragsende_abloese"];
const INVEST_LABEL: Record<GeldflussInvestition["key"], string> = {
  gebaeude: "Gebäude",
  arena: "Arena-Ausbau",
  abloesen: "Ablösen und Kaderaufbau",
  handgeld: "Handgelder",
  verkauf: "Verkaufserlöse",
};

function investSchluessel(art: KontoauszugArt, betrag: number): GeldflussInvestition["key"] | null {
  if (art === "gebaeude_bau" || art === "gebaeude_rueckbau" || art === "gebaeude_wartung") return "gebaeude";
  if (art === "arena_ausbau") return "arena";
  if (art === "handgeld") return "handgeld";
  if (TRANSFER_ARTEN.includes(art)) return betrag > 0 ? "verkauf" : "abloesen";
  return null;
}

type Quelle = Pick<FinanzSeiteModell, "finanzen" | "kasse" | "prognoseEnde" | "saisonendeGebucht"> & Partial<Pick<FinanzSeiteModell, "verlauf">>;

export function buildGeldflussModell(m: Quelle): GeldflussModell | null {
  const zeilen: KontoauszugZeile[] = (m.verlauf ?? []).flatMap((p) => p.zeilen);
  const vorschau = (m.verlauf ?? []).flatMap((p) => p.prognosePosten ?? []);
  const vorschauVon = (key: string) => vorschau.filter((p) => p.key === key).reduce((s, p) => s + p.betrag, 0);
  const extra = LAUFEND_AUSSER_GUV.map((g) => {
    let amount = zeilen.filter((z) => g.arten.includes(z.art)).reduce((s, z) => s + z.betrag, 0);
    let note = "bisher gebucht";
    // Raten und Boni kennt die Prognose für die ganze Saison.
    const ganz = g.key === "abfindungsraten" || g.key === "einsatz_boni" ? vorschauVon(g.key) : 0;
    if (ganz !== 0) {
      amount = g.key === "einsatz_boni" ? amount + ganz : ganz;
      note = g.key === "einsatz_boni" ? "gebucht plus offene (höchstens)" : "ganze Saison";
    }
    return { key: g.key, label: g.label, amount, note, counted: true };
  });
  const guv = (m.finanzen?.guvPosten ?? []).filter((p) => p.counted && Math.abs(p.amount) > 0.004);
  if (guv.length === 0) return null;
  const roh = [...guv, ...extra.filter((p) => Math.abs(p.amount) > 0.004)];
  const zu = (p: (typeof roh)[number]): GeldflussPosten => ({
    key: p.key,
    label: p.label,
    betrag: Math.abs(p.amount),
    note: p.note ?? null,
    ...("teile" in p && p.teile ? { teile: p.teile.map((t) => ({ label: t.label, betrag: t.amount })) } : {}),
  });
  const nachGroesse = (a: GeldflussPosten, b: GeldflussPosten) => b.betrag - a.betrag;
  const einnahmen = roh.filter((p) => p.amount > 0).map(zu).sort(nachGroesse);
  const ausgaben = roh.filter((p) => p.amount < 0).map(zu).sort(nachGroesse);
  const summeEin = einnahmen.reduce((s, p) => s + p.betrag, 0);
  const summeAus = ausgaben.reduce((s, p) => s + p.betrag, 0);
  const luecke = summeAus - summeEin;
  const jeInvest = new Map<GeldflussInvestition["key"], GeldflussZeile[]>();
  const lege = (key: GeldflussInvestition["key"], z: GeldflussZeile) => (jeInvest.get(key) ?? jeInvest.set(key, []).get(key)!).push(z);
  for (const z of zeilen) {
    const key = investSchluessel(z.art, z.betrag);
    if (key && Math.abs(z.betrag) > 0.004) lege(key, { text: z.text, betrag: z.betrag });
  }
  // Zugesagt, aber noch nicht gebucht (steht schon in der Prognose).
  for (const p of vorschau) {
    if (p.key === "vormerk_kauf" || p.key === "vormerk_verkauf" || p.key === "abloese_raten") {
      lege(p.betrag > 0 ? "verkauf" : "abloesen", { text: `${p.label} (noch nicht gebucht)`, betrag: p.betrag });
    }
  }
  const investitionen = (Object.keys(INVEST_LABEL) as GeldflussInvestition["key"][])
    .filter((key) => jeInvest.has(key))
    .map((key) => {
      const liste = [...jeInvest.get(key)!].sort((a, b) => Math.abs(b.betrag) - Math.abs(a.betrag));
      return { key, label: INVEST_LABEL[key], betrag: r1(liste.reduce((s, z) => s + z.betrag, 0)), zeilen: liste };
    });

  let kasse: GeldflussKasse | null = null;
  const anfang = m.verlauf?.[0];
  if (anfang) {
    const startkasse = zeilen.filter((z) => z.art === "startkasse").reduce((s, z) => s + z.betrag, 0);
    const start = r1(anfang.kasse - anfang.bewegung + startkasse);
    const ende = r1(m.prognoseEnde);
    const laufend = r1(summeEin - summeAus);
    const invest = r1(investitionen.reduce((s, x) => s + x.betrag, 0));
    const kredite = r1(
      zeilen.filter((z) => KREDIT_ARTEN.includes(z.art)).reduce((s, z) => s + z.betrag, 0) + vorschauVon("kredittilgung") + vorschauVon("vorschuss_raten"),
    );
    kasse = { start, laufend, investitionen: invest, kredite, sonstiges: r1(ende - start - laufend - invest - kredite), ende };
  }
  // Maßstab für ALLE Balken: der längste, den die Grafik zeigt (Einnahmen plus Lücke ist so lang wie die Ausgaben).
  const laengster = Math.max(summeEin, summeAus, m.kasse, m.prognoseEnde, 1);
  const schritt = geldflussSchritt(laengster * 1.06);
  const achseMax = Math.ceil((laengster * 1.06) / schritt) * schritt;
  return {
    investitionen,
    kasse,
    einnahmen,
    ausgaben,
    summeEin: r1(summeEin),
    summeAus: r1(summeAus),
    luecke: r1(luecke),
    kasseHeute: r1(m.kasse),
    kasseEnde: r1(m.prognoseEnde),
    saisonendeGebucht: m.saisonendeGebucht,
    achseMax,
    schritt,
  };
}
