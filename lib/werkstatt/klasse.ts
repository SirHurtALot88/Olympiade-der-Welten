import { klassenAusgleichSchalter } from "@/lib/resolve/klassen-ausgleich";
import { calculateDynamicClassName, normalizeProgressionClassName } from "@/lib/training/class-progression-config";
import { klasseBleibtNah, klasseFuerNeueFigur } from "@/lib/training/klassen-balance";
import type { WerkstattWerte } from "@/lib/werkstatt/typen";

/**
 * Die Klasse wird nie vergeben (Chris, 26.12.): sie ergibt sich aus den zwölf Werten, mit derselben Rechnung wie im Spiel (Klassen-Ausgleich:
 * beste Klasse, bei engem Rennen die schwächer besetzte). `bisher`: ein vorhandener Spieler behält seine Klasse, solange sie nah an der besten bleibt.
 */
export const klasseAusWerten = (werte: Pick<WerkstattWerte, "attributes">, bisher?: string | null): string => {
  if (klassenAusgleichSchalter() === "alt") return calculateDynamicClassName({ ...werte.attributes });
  const alt = normalizeProgressionClassName(bisher);
  return alt && klasseBleibtNah(werte.attributes, alt) ? alt : klasseFuerNeueFigur(werte.attributes);
};
