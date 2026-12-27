/**
 * DER UMWORBENE SPIELER REAGIERT (K3 Teil b, in K4 nachgezogen, Konzept 4.8, Stempel `kiBeobachter`): lässt ein Klub nach einer Absage
 * nicht locker, sagt der Spieler sichtbar, wie er das Tauziehen sieht. Je Spieler einmal in der Saison, mit kleiner Wirkung auf die Moral.
 *
 * Grundlage sind nur sein Charakter und ob er zu diesem Klub gehen würde (dieselbe Frage wie im Spielergespräch), kein Würfel.
 */
import type { Player } from "@/lib/data/olyDataTypes";

export type UmworbenArt = "will_weg" | "hoert_zu" | "merkt_wert" | "bleibt_treu" | "kalt";

export type UmworbenReaktion = { art: UmworbenArt; punkte: number; satz: string };

/** Startwerte (ungemessen). */
export const UMWORBEN_PUNKTE: Record<UmworbenArt, number> = { will_weg: -3, hoert_zu: -1, merkt_wert: -1, bleibt_treu: 2, kalt: 1 };

const ZIEHT_ES_WEG = ["Ambitious", "Mercenary", "Diva", "Egomaniac"];
const SIEHT_SEINEN_WERT = ["Mercenary", "Diva", "Egomaniac"];

export function umworbenReaktion(eingabe: {
  spieler: Pick<Player, "name" | "traitsPositive" | "traitsNegative"> & { gender?: string | null };
  klub: string;
  /** Würde er zu diesem Klub wechseln? */
  willGehen: boolean;
}): UmworbenReaktion {
  const { spieler, klub, willGehen } = eingabe;
  const zuege = new Set([...(spieler.traitsPositive ?? []), ...(spieler.traitsNegative ?? [])]);
  const name = spieler.name;
  const er = /^[fw]/i.test(spieler.gender ?? "") ? "sie" : "er";
  const baue = (art: UmworbenArt, satz: string): UmworbenReaktion => ({ art, punkte: UMWORBEN_PUNKTE[art], satz });
  if (zuege.has("Loyal")) return baue("bleibt_treu", `${name} bleibt dir treu und findet gut, dass du abgesagt hast.`);
  if (willGehen && ZIEHT_ES_WEG.some((z) => zuege.has(z))) return baue("will_weg", `${name} will zu ${klub} und lässt dich das spüren.`);
  if (willGehen) return baue("hoert_zu", `${name} hört sich an, was ${klub} zu sagen hat.`);
  if (SIEHT_SEINEN_WERT.some((z) => zuege.has(z))) return baue("merkt_wert", `${name} merkt, was ${er} wert ist.`);
  return baue("kalt", `${name} lässt ${klub} kalt abblitzen.`);
}
