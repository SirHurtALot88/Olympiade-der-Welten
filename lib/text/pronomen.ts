/**
 * Pronomen und Anreden nach dem Geschlecht des Spielers (Chris, 07.12.: „sein/ihr korrekt nutzen, wir haben
 * weibliche Charaktere“). Quelle ist `player.gender` ("m", "f", "n"; „x“ und Unbekanntes zählt als neutral).
 *
 * Neutral (Konstrukte, Monster, Wesen ohne Geschlecht): „es“, „ihm“, „sein“ (grammatisch Neutrum), Nomen „Wesen“.
 * Reine Anzeige: die Wertung hängt an keiner dieser Funktionen.
 */
export type PronomenKey = "m" | "f" | "n";

/** Endungen der Possessivpronomen: "" (Nom. m/n), "e", "en", "em", "er", "es". */
export type PossessivEndung = "" | "e" | "en" | "em" | "er" | "es";

export type SpielerGeschlechtQuelle = string | { gender?: string | null } | null | undefined;

export interface Pronomen {
  key: PronomenKey;
  /** er / sie / es */
  er: string;
  /** ihn / sie / es */
  ihn: string;
  /** ihm / ihr / ihm */
  ihm: string;
  /** Genitiv-Pronomen: seiner / ihrer / seiner */
  seiner: string;
  /** Possessivpronomen mit Endung: sein, seine, seinen, seinem, seiner, seines / ihr, ihre, ihren, ihrem, ihrer, ihres */
  sein: (endung?: PossessivEndung) => string;
  /** Wie `er`/`ihn`/`ihm`, am Satzanfang großgeschrieben. */
  Er: string;
  Ihn: string;
  Ihm: string;
  /** Wie `sein`, großgeschrieben. */
  Sein: (endung?: PossessivEndung) => string;
  /** der / die / das */
  artikel: string;
  /** Spieler / Spielerin / Wesen */
  nomen: string;
  /** dieser / diese / dieses */
  dieser: string;
  /** Reflexive Verlaufsform für Adjektiv-Endungen: "ein"/"eine" (ein Spieler / eine Spielerin / ein Wesen) */
  einer: string;
  /** unser Bester / unsere Beste / unsere Nummer 1 */
  bester: string;
}

export function geschlechtZuPronomenKey(gender: string | null | undefined): PronomenKey {
  const g = (gender ?? "").trim().toLowerCase();
  if (g === "m" || g === "male" || g === "männlich" || g === "maennlich") return "m";
  if (g === "f" || g === "w" || g === "female" || g === "weiblich") return "f";
  return "n";
}

function kap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const TABELLE: Record<PronomenKey, Omit<Pronomen, "key" | "sein" | "Er" | "Ihn" | "Ihm" | "Sein">> = {
  m: { er: "er", ihn: "ihn", ihm: "ihm", seiner: "seiner", artikel: "der", nomen: "Spieler", dieser: "dieser", einer: "ein", bester: "unser Bester" },
  f: { er: "sie", ihn: "sie", ihm: "ihr", seiner: "ihrer", artikel: "die", nomen: "Spielerin", dieser: "diese", einer: "eine", bester: "unsere Beste" },
  n: { er: "es", ihn: "es", ihm: "ihm", seiner: "seiner", artikel: "das", nomen: "Wesen", dieser: "dieses", einer: "ein", bester: "unsere Nummer 1" },
};

export function pronomen(quelle: SpielerGeschlechtQuelle): Pronomen {
  const gender = typeof quelle === "string" ? quelle : quelle?.gender;
  const key = geschlechtZuPronomenKey(gender);
  const t = TABELLE[key];
  const stamm = key === "f" ? "ihr" : "sein";
  const sein = (endung: PossessivEndung = "") => stamm + endung;
  return {
    key,
    ...t,
    sein,
    Er: kap(t.er),
    Ihn: kap(t.ihn),
    Ihm: kap(t.ihm),
    Sein: (endung: PossessivEndung = "") => kap(sein(endung)),
  };
}
