/** MARKETING-QUITTUNG im Postfach: je Aktion viele Fassungen (`aktions-texte-daten.ts`), die ungelesene zuerst. Nur Text. */
import { AKTIONS_TEXTE } from "@/lib/marketing/aktions-texte-daten";
import { fuelleText, waehleText, type TextGedaechtnis } from "@/lib/text/textbausteine";
import type { MarketingAktionId } from "@/lib/marketing/marketing-aktionen-buch";

export type AktionsText = { id: string; aktion: MarketingAktionId; text: string };

export function aktionsText(aktion: MarketingAktionId, werte: Record<string, string | null | undefined>, g: TextGedaechtnis, saat: string): { id: string; text: string } | null {
  const t = waehleText(AKTIONS_TEXTE.filter((x) => x.aktion === aktion && fuelleText(x.text, werte) !== null), g, saat);
  return t ? { id: t.id, text: fuelleText(t.text, werte)! } : null;
}
