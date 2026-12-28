/**
 * MARKTRUNDEN (27.12., Stempel `kiFensterPlan`, Doku `docs/regeln/ki-marktrunden.md`): der Preis, den ein KI-Klub bei einem anderen KI-Klub am Tisch
 * hört. Dieselben Rechenstellen wie die Antwort des Verkäufers (`antwortDerVerkaeuferKi`), keine zweite Preisrechnung: wer damit rechnet, bietet
 * nicht auf Spieler, die er nie bekäme.
 */
import { verhandlungsStandFuer } from "@/lib/market/angebot-verhandlung";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import type { KvCache } from "@/lib/ai/kaeufer-verfuegbarkeit";
import type { GameState } from "@/lib/data/olyDataTypes";
import { listenAnnahmeAb, listenVerkaufFrei } from "@/lib/market/ki-markt-annahme";
import { ausgeschriebenerPreis } from "@/lib/market/transferliste-markt";
import { kiOhneTauschAktivFuer } from "@/lib/resolve/ki-ohne-tausch";
import { verhandlungGeduldAktivFuer } from "@/lib/resolve/verhandlung-geduld";
import { verhandlungInteressenAktivFuer } from "@/lib/resolve/verhandlung-interessen";
import { verhandlungSpielraumAktivFuer } from "@/lib/resolve/verhandlung-spielraum";
import { verkaeuferWichtigkeitAktivFuer } from "@/lib/resolve/verkaeufer-wichtigkeit";

/** `null` = der Verkäufer gibt ihn diesem Klub zurzeit nicht (Sperre, Mindestkader, Vertrag, Liste voll abgegeben). */
export function tischPreisFuer(
  gameState: GameState,
  geschaeft: { kaeuferTeamId: string; verkaeuferTeamId: string; playerId: string; mitTausch: boolean; saveId: string | null; cache: KvCache },
): number | null {
  const { kaeuferTeamId, verkaeuferTeamId, playerId, saveId, cache } = geschaeft;
  if (verhandlungsStandFuer(gameState, kaeuferTeamId, verkaeuferTeamId).sperreRest > 0) return null;
  if (!listenVerkaufFrei(gameState, verkaeuferTeamId, playerId)) return null;
  const interessen = verhandlungGeduldAktivFuer(gameState) && verhandlungSpielraumAktivFuer(gameState) && verhandlungInteressenAktivFuer(gameState);
  const preis = verkaeuferPreis(
    gameState,
    verkaeuferTeamId,
    playerId,
    saveId,
    cache,
    interessen ? { kaeuferTeamId } : null,
    geschaeft.mitTausch && !kiOhneTauschAktivFuer(gameState),
    verkaeuferWichtigkeitAktivFuer(gameState),
    kaeuferTeamId,
  );
  const schild = ausgeschriebenerPreis(gameState, verkaeuferTeamId, playerId);
  // Wer ausschreibt, sagt auch bei seinem Schild Ja, selbst wenn er den Spieler sonst teurer oder gar nicht hergäbe.
  if (schild != null) {
    const ab = listenAnnahmeAb(gameState, verkaeuferTeamId, playerId, schild);
    return preis.ok ? Math.min(preis.richtpreis, ab) : ab;
  }
  return preis.ok ? preis.richtpreis : null;
}
