/**
 * VERTRAGS-CHARAKTER (28.12., Vertragspoker Schritt 1): was einem Spieler beim Vertrag wichtig ist. Aus den vorhandenen Persoenlichkeitswerten errechnet,
 * nichts gespeichert. Wirkt noch nicht auf Entscheidungen (kommt mit Schritt 4). „Profi“ (der Regelfall) bekommt kein Etikett.
 */
import { berechnePersoenlichkeitsWerte, type PersoenlichkeitsSpieler } from "@/lib/persoenlichkeit/persoenlichkeit-kern";

export type VertragsCharakter = "treu" | "soeldner" | "titeljaeger" | "weltenbummler" | "profi";

export const VERTRAGS_CHARAKTER_SCHWELLEN = { treuAb: 66, soeldnerBis: 36, titeljaegerAb: 72, bummlerLoyBis: 56 } as const;

const WANDERLUST = new Set(["flexible", "fearless", "gambler", "renegade", "resourceful"]);

export function vertragsCharakterVon(spieler: PersoenlichkeitsSpieler): VertragsCharakter {
  const w = berechnePersoenlichkeitsWerte(spieler);
  const s = VERTRAGS_CHARAKTER_SCHWELLEN;
  if (w.LOY >= s.treuAb) return "treu";
  if (w.LOY <= s.soeldnerBis) return "soeldner";
  if (w.EHR >= s.titeljaegerAb) return "titeljaeger";
  const zuege = [...(spieler.traitsPositive ?? []), ...(spieler.traitsNegative ?? [])];
  if (w.LOY <= s.bummlerLoyBis && zuege.some((t) => WANDERLUST.has(t.trim().toLowerCase()))) return "weltenbummler";
  return "profi";
}

export function vertragsCharakterText(typ: VertragsCharakter, weiblich = false): { wort: string; satz: string } | null {
  const er = weiblich ? "Sie" : "Er";
  switch (typ) {
    case "treu":
      return { wort: "Treue Seele", satz: `${er} will bleiben, am liebsten lange.` };
    case "soeldner":
      return { wort: weiblich ? "Söldnerin" : "Söldner", satz: `${er} geht dahin, wo das meiste Geld liegt.` };
    case "titeljaeger":
      return { wort: weiblich ? "Titeljägerin" : "Titeljäger", satz: `${er} will ganz oben stehen.` };
    case "weltenbummler":
      return { wort: weiblich ? "Weltenbummlerin" : "Weltenbummler", satz: `${er} will neue Klubs und neue Länder sehen.` };
    default:
      return null;
  }
}
