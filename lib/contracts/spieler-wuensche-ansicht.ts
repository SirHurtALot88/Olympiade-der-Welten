/** Die Wünsche, wie der Tisch sie zeigt (29.12.): Texte und Zahlen, keine Schwellen. Server-seitig; der Browser importiert nur die Typen. */
import { wunschGrund, wunschHaken, wunschTitel, type WunschKey } from "@/lib/contracts/spieler-wuensche";
import type { WunschErgebnis } from "@/lib/contracts/spieler-wuensche-typen";
import { inGeschlecht } from "@/lib/contracts/spieler-tisch-texte";
import type { KaderRolle } from "@/lib/data/olyDataTypes";
import type { PronomenKey } from "@/lib/text/pronomen";

export type TischWunschZeile = {
  key: WunschKey;
  titel: string;
  haken: string;
  grund: string;
  erfuellt: boolean;
  /** Prozent, die er bringt (erfüllt) bzw. höchstens bringen kann (offen). 0 = steckt schon im Preis. */
  prozent: number;
  saisons: number | null;
  rolle: KaderRolle | null;
};

export type TischWuensche = {
  /** Forderung ohne „Will bleiben“ und Wünsche, der Abzug dafür und für die Wünsche, und was herauskommt. */
  ohne: number;
  bleibeBetrag: number;
  wunschBetrag: number;
  ergebnis: number;
  bleibeProzent: number;
  wunschProzent: number;
  untergrenze: boolean;
  bleibeTitel: string;
  /** Warum er (nicht) so sehr bleiben will. */
  bleibeHinweis: string;
  liste: TischWunschZeile[];
};

const BLEIBT_NICHT: Record<NonNullable<WunschErgebnis["bleibtNichtWeil"]>, string> = {
  unzufrieden: "Er ist unzufrieden. Dafür gibt er nichts her.",
  angefressen: "Er hat nicht vergessen, was war.",
  passt_nicht: "Er fühlt sich in diesem Team nicht zu Hause.",
  kein_grund: "Es hält ihn nichts Besonderes hier.",
};

export function tischWuensche(w: WunschErgebnis, p: { alter: number | null; traits: readonly string[]; geschlecht: PronomenKey }): TischWuensche {
  const t = (satz: string) => inGeschlecht(satz, p.geschlecht);
  const ihn = p.geschlecht === "f" ? "sie" : p.geschlecht === "n" ? "es" : "ihn";
  const summe = w.liste.filter((z) => z.erfuellt).reduce((s, z) => s + z.anteil, 0);
  return {
    ohne: w.ohne,
    bleibeBetrag: w.bleibeBetrag,
    wunschBetrag: Math.max(0, w.ohne - w.bleibeBetrag - w.ergebnis),
    ergebnis: w.ergebnis,
    bleibeProzent: Math.round(w.bleibeAnteil * 100),
    wunschProzent: Math.round(w.wunschAnteil * 100),
    untergrenze: w.untergrenze,
    bleibeTitel: w.bleibeTitel ?? "Will unbedingt bleiben",
    bleibeHinweis: t(w.bleibtNichtWeil ? BLEIBT_NICHT[w.bleibtNichtWeil] : w.bleibeGruende.join(", ")),
    liste: w.liste.map((z) => ({
      key: z.key,
      titel: wunschTitel(z),
      haken: wunschHaken(z, ihn),
      grund: t(wunschGrund(z, p)),
      erfuellt: z.erfuellt,
      prozent: Math.round((z.erfuellt && summe > 0 ? (z.anteil / summe) * w.wunschAnteil : z.anteil) * 100),
      saisons: z.saisons ?? null,
      rolle: z.rolle ?? null,
    })),
  };
}
