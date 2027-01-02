/**
 * Navigation der App (Review 13.12.2026, von Chris abgenommen): sechs Bereiche in der Leiste, Einstellungen klein unten.
 * Was früher eigene Reiter waren (Dashboard, Gefragt und fehlt, Forecast, Steuer, Tests), ist jetzt Unter-Tab eines Bereichs.
 * Reine Daten und Funktionen, damit Seitenleiste, Handy-Leiste und Unter-Tabs dieselbe Zuordnung lesen.
 */

export type BereichKey = "heute" | "sortiment" | "einstellen" | "bestellungen" | "einkauf" | "anzeigen" | "finanzen" | "einstellungen";

export interface UnterTab {
  label: string;
  href: string;
  /** Weitere Pfade, die diesen Tab aktiv machen (z. B. Detailseiten). */
  auch?: string[];
  /** Gruppe in der Unter-Tab-Leiste (z. B. „Aufgaben“, „Auswertung“); Tabs ohne Gruppe stehen vorn. */
  gruppe?: string;
}

export interface Bereich {
  key: BereichKey;
  label: string;
  href: string;
  /** Pfad-Anfänge, die zu diesem Bereich gehören. */
  pfade: string[];
  tabs?: UnterTab[];
}

export const BEREICHE: Bereich[] = [
  // Heute ist die Startseite; das frühere Dashboard (Läuft gut / schlecht / Muss weg) steht dort als ein Block.
  { key: "heute", label: "Heute", href: "/", pfade: ["/heute"] },
  {
    key: "sortiment",
    label: "Sortiment",
    href: "/sortiment",
    pfade: ["/sortiment"],
    tabs: [
      { label: "Übersicht", href: "/sortiment" },
      { label: "Preisrunde", href: "/sortiment/preisrunde", gruppe: "Aufgaben" },
      { label: "eBay-Abgleich", href: "/sortiment/ebay-abgleich", gruppe: "Aufgaben" },
      { label: "Abverkauf", href: "/sortiment/abverkauf", gruppe: "Aufgaben" },
      { label: "Verkaufsquote", href: "/sortiment/verkaufsquote", gruppe: "Auswertung" },
      { label: "Sonstige Artikel", href: "/sortiment/sonstiges", gruppe: "Auswertung" },
      { label: "Marktwert-Spannen", href: "/sortiment/spannen", gruppe: "Auswertung" },
      { label: "Ladenhüter nach Tagen", href: "/sortiment/ladenhueter", gruppe: "Auswertung" },
    ],
  },
  {
    key: "einstellen",
    label: "Einstellen",
    href: "/einstellen",
    pfade: ["/einstellen"],
    tabs: [
      { label: "Yu-Gi-Oh!", href: "/einstellen" },
      { label: "Magic", href: "/einstellen/magic" },
    ],
  },
  { key: "bestellungen", label: "Bestellungen", href: "/bestellungen", pfade: ["/bestellungen"] },
  {
    key: "einkauf",
    label: "Einkauf",
    href: "/einkauf",
    pfade: ["/einkauf"],
    tabs: [
      { label: "Radar", href: "/einkauf" },
      { label: "Gefragt und fehlt", href: "/einkauf/gefragt" },
      { label: "Set-Auswertung", href: "/einkauf/sets" },
    ],
  },
  {
    key: "anzeigen",
    label: "Anzeigen",
    href: "/anzeigen",
    pfade: ["/anzeigen"],
    tabs: [
      { label: "Sätze", href: "/anzeigen" },
      { label: "Wochen", href: "/anzeigen/wochen" },
      { label: "Ladenhüter-Werbung", href: "/anzeigen/ladenhueter-werbung" },
    ],
  },
  {
    key: "finanzen",
    label: "Finanzen",
    href: "/cockpit",
    pfade: ["/cockpit", "/forecast", "/steuer", "/verkaeufe"],
    tabs: [
      { label: "Übersicht", href: "/cockpit" },
      { label: "Forecast", href: "/forecast" },
      { label: "Steuer", href: "/steuer" },
      { label: "eBay Verkäufe", href: "/verkaeufe" },
    ],
  },
];

/** Einstellungen stehen nicht in der Leiste, sondern als Link unten; Tests liegen dort unter „Werkzeuge“. */
export const EINSTELLUNGEN: Bereich = {
  key: "einstellungen",
  label: "Einstellungen",
  href: "/einstellungen",
  pfade: ["/einstellungen", "/tests"],
  tabs: [
    { label: "Kostensätze", href: "/einstellungen" },
    { label: "Zugänge", href: "/einstellungen/zugaenge" },
    { label: "Porto und Einkauf", href: "/einstellungen/porto" },
    { label: "Meldungen", href: "/einstellungen/meldungen" },
    { label: "Datenstand", href: "/einstellungen/daten" },
    { label: "Protokoll", href: "/einstellungen/protokoll" },
    { label: "Werkzeuge", href: "/tests" },
  ],
};

const passt = (pfad: string, anfang: string) => pfad === anfang || pfad.startsWith(`${anfang}/`);

/** Der Bereich zu einer Route; unbekannte Pfade (und „/“) gehören zu Heute. */
export function bereichFuerPfad(pfad: string): Bereich {
  for (const b of [...BEREICHE, EINSTELLUNGEN]) if (b.pfade.some((p) => passt(pfad, p))) return b;
  return BEREICHE[0];
}

/** Der aktive Unter-Tab: der längste passende Pfad gewinnt (/einkauf/gefragt vor /einkauf). */
export function unterTabFuerPfad(pfad: string): UnterTab | null {
  const tabs = bereichFuerPfad(pfad).tabs ?? [];
  let best: UnterTab | null = null;
  let len = -1;
  for (const t of tabs) {
    for (const p of [t.href, ...(t.auch ?? [])]) {
      if (passt(pfad, p) && p.length > len) {
        best = t;
        len = p.length;
      }
    }
  }
  return best;
}

export interface SeitenTreffer {
  label: string;
  /** Bereich, in dem die Seite steht (leer bei Bereichsseiten ohne Unter-Tabs). */
  bereich: string;
  href: string;
}

/** Alle Seiten der App als flache Liste (Bereiche ohne Tabs, sonst deren Unter-Tabs), für die Suche in der Leiste. */
export function alleSeiten(): SeitenTreffer[] {
  const out: SeitenTreffer[] = [];
  for (const b of [...BEREICHE, EINSTELLUNGEN]) {
    if (b.tabs && b.tabs.length > 0) for (const t of b.tabs) out.push({ label: t.label, bereich: b.label, href: t.href });
    else out.push({ label: b.label, bereich: "", href: b.href });
  }
  return out;
}

const klein = (s: string) => s.toLocaleLowerCase("de-DE");

/** Seiten, bei denen jedes Suchwort im Namen oder im Bereich vorkommt. */
export function seitenSuche(q: string, limit = 5): SeitenTreffer[] {
  const woerter = klein(q).split(/\s+/).filter(Boolean);
  if (woerter.length === 0) return [];
  return alleSeiten()
    .filter((s) => woerter.every((w) => klein(`${s.label} ${s.bereich}`).includes(w)))
    .slice(0, limit);
}
