/**
 * WAS DER TRANSFERTOPF FÜR ABLÖSEN FREI HAT (22.12.): aus dem Budget-Gespräch kann ein Teil des Topfs fest für Arena und Gebäude gebunden
 * sein. Kopfzeile und Kaufweg (`kaufRahmen.abloeseFrei`) zogen ihn ab, Markt und Finanzen zeigten den ganzen Topf („Transfer 12,4“ oben,
 * „73,0 frei“ darunter). Jede Anzeige, die „frei für Ablösen“ meint, liest diese Funktion. Rein, keine zweite Rechnung.
 */
import type { VorstandTopf } from "@/lib/finance/vorstand-budgetfreigabe";

export function transferFreiAufteilung(topf: Pick<VorstandTopf, "frei" | "freiAbloese">): { abloese: number; nurBau: number } {
  const abloese = topf.freiAbloese ?? topf.frei;
  const nurBau = Math.round((topf.frei - abloese) * 100) / 100;
  return { abloese, nurBau: nurBau > 0.04 ? nurBau : 0 };
}
