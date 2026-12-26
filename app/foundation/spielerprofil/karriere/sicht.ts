/**
 * Was dieser Betrachter sehen darf (Scouting-Regeln wie im übrigen Profil): Stärke, Alter und Gehalt fallen bei Fremden weg, der
 * Marktwert steht als Spanne. Sortieren, Bestwert und Verlauf rechnen nur mit dem Sichtbaren (bei Spannen die Untergrenze).
 */
import type { KarriereZeile } from "@/lib/foundation/spielerprofil-karriere-typen";
import type { Spanne } from "@/lib/scouting/scout-spanne";

export type SichtZeile = KarriereZeile & {
  mwText: string | null;
  mwSpanne: boolean;
  staerkeVerdeckt: boolean;
  gehaltVerdeckt: boolean;
  /** Scouting-Spiel, fremder Spieler: die Stärke von HEUTE als dieselbe Spanne wie im Überblick; frühere Saisons haben keine. */
  staerkeSpanne: Spanne | null;
};

export type Sichtregeln = {
  staerkeVerdeckt: boolean;
  alterVerdeckt: boolean;
  /** Wie im Reiter Vertrag: ohne volle Aufdeckung ist das Gehalt eines Fremden unbekannt. */
  gehaltVerdeckt: boolean;
  marktwertSpanne: (wert: number | null, laeuft: boolean) => { von: number; bis: number; exakt: boolean } | null;
  /** Die Stärke-Spanne des Profils (`data.scoutSpannen.staerke`), falls es eine gibt. */
  staerkeSpanne?: Spanne | null;
};

const c = (x: number, stellen = 1) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: stellen });

export function sichtZeilen(zeilen: ReadonlyArray<KarriereZeile>, regeln: Sichtregeln): SichtZeile[] {
  return zeilen.map((z) => {
    const spanne = z.marktwert == null ? null : regeln.marktwertSpanne(z.marktwert, z.laeuft);
    const alsSpanne = Boolean(spanne && !spanne.exakt);
    const marktwert = z.marktwert == null ? null : alsSpanne ? spanne!.von : z.marktwert;
    const mwText =
      marktwert == null
        ? null
        : alsSpanne
          ? `${c(spanne!.von)} bis ${c(spanne!.bis)} C`
          : `${marktwert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;
    return {
      ...z,
      alter: regeln.alterVerdeckt ? null : z.alter,
      staerke: regeln.staerkeVerdeckt ? null : z.staerke,
      staerkeStufe: regeln.staerkeVerdeckt ? null : z.staerkeStufe,
      staerkeRoh: regeln.staerkeVerdeckt ? null : z.staerkeRoh,
      staerkeVerdeckt: regeln.staerkeVerdeckt,
      staerkeSpanne: regeln.staerkeVerdeckt && z.laeuft && !z.teilzeile ? (regeln.staerkeSpanne ?? null) : null,
      gehalt: regeln.gehaltVerdeckt ? null : z.gehalt,
      gehaltVerdeckt: regeln.gehaltVerdeckt,
      marktwert,
      mwText,
      mwSpanne: alsSpanne,
    };
  });
}
