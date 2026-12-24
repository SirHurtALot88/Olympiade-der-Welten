/**
 * GEHALTSNACHLASS (Chris 24.12.): „die abschläge für passende gehälter sind zu gering … beim FM [hole ich] mehr raus, wenn n spieler bock hat
 * zu mir zu kommen“. Doku `docs/regeln/gehalts-nachlass.md`, Stempel `gehaltsNachlass` (`lib/resolve/gehalts-nachlass.ts`).
 *
 * EINE Rechenstelle, rein: wie viel Anteil seiner Forderung gibt ein Spieler DIESEM Klub nach? Drei Zutaten (Fit, Stammplatz, Ruf), gedämpft durch
 * Gier. Verhandlung (Mensch), KI-Kauf, KI-Draft und KI-Verlängerung lesen dieselbe Funktion.
 */

export const GEHALTS_NACHLASS = {
  /** Fit zum Kader: ab `FIT_AB` zählt er, ab `FIT_VOLL` voll. Gemessen an Chris' Stand (24.12.): Median 4, P75 11, P90 16, P99 27. */
  FIT_AB: 6,
  FIT_VOLL: 24,
  FIT_MAX: 0.13,
  /** Stammplatz: Anteil der Mitspieler, die schwächer sind als er. */
  STAMM_AB: 0.45,
  STAMM_VOLL: 0.85,
  STAMM_MAX: 0.07,
  /** Unter so vielen Mitspielern zählt der Stammplatz anteilig (in einem leeren Kader ist jeder „Stammspieler“). */
  STAMM_KADER_VOLL: 8,
  /** Ruf des Klubs (Sponsor-Ruf 0 bis 100). Median auf Chris' Stand rund 58. */
  RUF_AB: 50,
  RUF_VOLL: 75,
  RUF_MAX: 0.05,
  /** Obergrenze des Nachlasses und fester Boden: niemand unterschreibt durch diese Regel unter 75 % seiner Forderung. */
  MAX: 0.25,
  BODEN: 0.75,
  /** So weit unter der Zusage-Schwelle bricht er das Gespräch erst ab. */
  ABSTAND_ABBRUCH: 0.08,
  /** Gier dämpft, Treue verstärkt (kleinster Gier-Faktor zählt). */
  GIER: { mercenary: 0.35, egomaniac: 0.6, diva: 0.7 } as Record<string, number>,
  TREUE: 1.2,
  /** Ab diesem Nachlass zeigt das Fenster ihn an. */
  ANZEIGE_AB: 0.03,
  STUFE_UNBEDINGT: 0.18,
  STUFE_GERN: 0.1,
} as const;

export type GehaltsNachlassGrundKey = "fit" | "stammplatz" | "ruf" | "gier" | "treue";

export type GehaltsNachlass = {
  /** Anteil der Forderung, den er nachgibt (0 bis 0,25). */
  anteil: number;
  stufe: "unbedingt" | "gern" | "etwas" | "kaum" | "nichts";
  gruende: Array<{ key: GehaltsNachlassGrundKey; text: string }>;
};

export type GehaltsNachlassEingabe = {
  teamFit: number | null | undefined;
  /** Seine Stärke und die Stärke aller anderen Spieler im Kader (ohne ihn selbst). */
  spielerStaerke: number | null | undefined;
  mitspielerStaerken: readonly number[];
  /** Sponsor-Ruf des Klubs 0 bis 100 oder `null`. */
  ruf: number | null | undefined;
  /** Alle Trait-Namen des Spielers. */
  traits: readonly string[];
  /** Ein geplatztes Gespräch mit diesem Klub: dann gibt er nichts nach. */
  angefressen?: boolean;
  /** Verlängerung: „bleiben“ statt „kommen“. */
  verlaengerung?: boolean;
};

const anteilZwischen = (wert: number, ab: number, voll: number) => Math.min(1, Math.max(0, (wert - ab) / (voll - ab)));
const rund4 = (x: number) => Math.round(x * 10000) / 10000;
const normTrait = (t: string) => t.toLowerCase().replace(/[^a-z]/g, "");

export function gehaltsNachlass(e: GehaltsNachlassEingabe): GehaltsNachlass {
  const nichts: GehaltsNachlass = { anteil: 0, stufe: "nichts", gruende: [] };
  const fit = typeof e.teamFit === "number" && Number.isFinite(e.teamFit) ? e.teamFit : 0;
  // Wer nicht zum Kader passt, will nicht „unbedingt“ her, egal wie gross der Klub ist.
  if (e.angefressen || fit < 0) return nichts;

  const gruende: GehaltsNachlass["gruende"] = [];
  const fitAnteil = anteilZwischen(fit, GEHALTS_NACHLASS.FIT_AB, GEHALTS_NACHLASS.FIT_VOLL) * GEHALTS_NACHLASS.FIT_MAX;
  if (fitAnteil >= 0.01) gruende.push({ key: "fit", text: `passt zum Kader (Fit ${Math.round(fit)})` });

  let stammAnteil = 0;
  const mit = e.mitspielerStaerken.filter((w) => Number.isFinite(w));
  if (typeof e.spielerStaerke === "number" && mit.length > 0) {
    const ueberholt = mit.filter((w) => (e.spielerStaerke as number) > w).length / mit.length;
    stammAnteil =
      anteilZwischen(ueberholt, GEHALTS_NACHLASS.STAMM_AB, GEHALTS_NACHLASS.STAMM_VOLL) *
      GEHALTS_NACHLASS.STAMM_MAX *
      Math.min(1, mit.length / GEHALTS_NACHLASS.STAMM_KADER_VOLL);
  }
  if (stammAnteil >= 0.01) gruende.push({ key: "stammplatz", text: "wäre Stammspieler" });

  const rufAnteil = typeof e.ruf === "number" && Number.isFinite(e.ruf) ? anteilZwischen(e.ruf, GEHALTS_NACHLASS.RUF_AB, GEHALTS_NACHLASS.RUF_VOLL) * GEHALTS_NACHLASS.RUF_MAX : 0;
  if (rufAnteil >= 0.01) gruende.push({ key: "ruf", text: "der Klub hat einen guten Ruf" });

  let anteil = fitAnteil + stammAnteil + rufAnteil;
  const traits = e.traits.map(normTrait);
  const gier = Math.min(1, ...traits.map((t) => GEHALTS_NACHLASS.GIER[t] ?? 1));
  if (gier < 1 && anteil > 0) {
    anteil *= gier;
    gruende.push({ key: "gier", text: traits.includes("mercenary") ? "Söldner: gibt kaum nach" : "denkt an sein Konto: gibt weniger nach" });
  } else if (traits.includes("loyal") && anteil > 0) {
    anteil *= GEHALTS_NACHLASS.TREUE;
    gruende.push({ key: "treue", text: e.verlaengerung ? "hängt an eurem Klub" : "ist treu, wenn er sich wohlfühlt" });
  }
  anteil = rund4(Math.min(GEHALTS_NACHLASS.MAX, Math.max(0, anteil)));
  if (anteil < GEHALTS_NACHLASS.ANZEIGE_AB && gier >= 1) return { anteil, stufe: "nichts", gruende: [] };

  const stufe =
    anteil >= GEHALTS_NACHLASS.STUFE_UNBEDINGT ? "unbedingt" : anteil >= GEHALTS_NACHLASS.STUFE_GERN ? "gern" : anteil >= GEHALTS_NACHLASS.ANZEIGE_AB ? "etwas" : "kaum";
  return { anteil, stufe, gruende };
}

/** Die Überschrift im Verhandlungsfenster, ohne Zahlen. */
export function gehaltsNachlassTitel(n: GehaltsNachlass, verlaengerung: boolean): string {
  if (n.stufe === "unbedingt") return verlaengerung ? "Will unbedingt bleiben" : "Will unbedingt zu uns";
  if (n.stufe === "gern") return verlaengerung ? "Bleibt gern" : "Kommt gern zu uns";
  if (n.stufe === "etwas") return "Gibt beim Gehalt etwas nach";
  return "Gibt beim Gehalt kaum nach";
}
