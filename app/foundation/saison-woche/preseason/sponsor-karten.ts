/**
 * Die drei Sponsorkarten der Preseason aus derselben Rechnung wie die Sponsorenseite: mit Sternen (`baueSterneUebersicht`),
 * sonst aus dem Topf (`baueSponsorUebersicht`). „fest“ ist die Garantie, „bis zu“ der höchste Aufschlag.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import type { SponsorVertragsart } from "@/lib/sponsors/sponsor-topf-typen";
import { SPONSOR_TYP_LABEL } from "@/lib/sponsors/sponsor-typen-modell";
import { kiTopfWahl } from "@/lib/sponsors/sponsor-topf-wahl";
import { baueSponsorUebersicht } from "@/lib/sponsors/sponsor-uebersicht";

export const TAGS: Record<SponsorVertragsart, string> = { fest: "Sicher", leistung: "Ausgewogen", praemie: "Riskant" };

export type SponsorKarte = {
  offerId: string;
  name: string;
  parentId: string | null;
  sterne: number | null;
  /** Regel `sponsorTypen`: der Charakter des Angebots („Werbepartner“ …). */
  typ?: string | null;
  vorschlag: SponsorVertragsart;
  arten: Array<{ art: SponsorVertragsart; fest: number; mehr: number }>;
  ziel: string | null;
};

export function sponsorKarten(gameState: GameState, teamId: string): { karten: SponsorKarte[]; tipp: { offerId: string; art: SponsorVertragsart } | null } {
  const sterne = baueSterneUebersicht(gameState, teamId);
  if (sterne) {
    const karten = sterne.angebote.slice(0, 3).map((a) => ({
      offerId: a.offerId,
      name: a.markeName,
      parentId: a.parentId,
      sterne: a.profil.sterne,
      typ: a.profil.typ ? SPONSOR_TYP_LABEL[a.profil.typ] : null,
      vorschlag: a.vorschlagArt,
      // „Höchstens“ wie auf der Sponsorenseite: Höchstbetrag der Art plus voller Zielbonus.
      arten: a.arten
        .filter((x) => x.verfuegbar)
        .map((x) => ({ art: x.art, fest: x.garantie + a.treueJahr1, mehr: Math.max(0, x.maximum - x.garantie + (a.ziel?.zielMax ?? 0)) })),
      ziel: a.ziel?.aufgabe ?? null,
    }));
    const tipp = sterne.kiWahl ? { offerId: sterne.kiWahl.offerId, art: sterne.kiWahl.vertragsart } : null;
    return { karten: karten.filter((k) => k.arten.length), tipp };
  }
  const topf = baueSponsorUebersicht(gameState, teamId);
  const karten = (topf?.angebote ?? []).slice(0, 3).map((a) => ({
    offerId: a.offerId,
    name: a.markeName,
    parentId: a.sponsorParentBrandId,
    sterne: null,
    vorschlag: a.arten.find((x) => x.vertragsart === "leistung")?.vertragsart ?? a.arten[0]!.vertragsart,
    arten: a.arten.map((x) => ({ art: x.vertragsart, fest: a.grundbetragRichtwert.saison, mehr: Math.max(0, x.spannweite.besterRang) })),
    ziel: null,
  }));
  const beste = [...(topf?.angebote ?? [])].sort((a, b) => b.passung.wert - a.passung.wert)[0];
  return { karten, tipp: beste ? { offerId: beste.offerId, art: kiTopfWahl(gameState, teamId).vertragsart } : null };
}
