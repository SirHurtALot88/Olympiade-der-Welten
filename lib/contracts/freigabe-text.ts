/**
 * Rückfrage vor „Freigeben“ (Rundgang 3, W2): sie nennt den Betrag, der gebucht wird, und den Grund.
 * Vorher stand immer „geht ablösefrei“, beim ersten Draft-Vertrag flossen aber trotzdem Credits (Regel von Chris).
 * Der Betrag kommt aus derselben Vorschau, die auch gebucht wird (`exitValue`), nie aus einer zweiten Rechnung.
 */
import { formatLocalePoints } from "@/lib/foundation/tabs/home-v2-ui-helpers";

export function freigabeRueckfrage(input: {
  name: string;
  /** „Er“ / „Sie“ / „Es“ (Satzanfang). */
  er: string;
  /** „sein“ / „ihr“. */
  sein: string;
  betrag: number | null | undefined;
  /** Neue Geld-Regel (Vertragsende sonst ablösefrei): dann ist ein Betrag die Ausnahme erster Draft-Vertrag. */
  geldKreislaufNeu: boolean;
}): string {
  const frage = `${input.name} freigeben?`;
  const betrag = input.betrag ?? 0;
  if (betrag <= 0.004) return `${frage} ${input.er} geht ablösefrei, ${input.sein} Vertrag endet. Ihr bekommt kein Geld dafür.`;
  const zahl = `${formatLocalePoints(betrag, 2)} C`;
  const grund = input.geldKreislaufNeu
    ? `Es ist ${input.sein} erster Vertrag aus dem Draft, deshalb bekommt ihr trotz Vertragsende`
    : `Ihr bekommt dafür`;
  return `${frage} ${input.sein.charAt(0).toUpperCase()}${input.sein.slice(1)} Vertrag endet. ${grund} ${zahl} Ablöse.`;
}
