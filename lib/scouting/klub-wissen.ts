/**
 * WAS WEISS KLUB X UEBER SPIELER Y (Chris 22.12., Stempel `kiKlubWissen`, Doku `docs/regeln/ki-klub-wissen.md`).
 *
 * „KI darf nur das sehen was ein Spieler auch sehen darf“: die EINE Stelle, an der ein KI-Klub Marktwert und Wunschpreis eines fremden Spielers erfaehrt.
 *  - Marktwert: dieselbe Spanne, die ein Mensch an der Stelle dieses Klubs saehe (`marktwertAnzeigeVon` mit seiner Wissensstufe). Der Klub SCHAETZT darin: an einer
 *    festen Stelle je Klub und Spieler (kein neuer Wurf je Blick), mit mehr Scouting wird die Spanne und damit der Fehler kleiner. Er ist vorsichtig: je breiter die
 *    Spanne, desto mehr zieht er von seiner Schaetzung ab, sonst gewaenne immer der, der sich am staerksten verschaetzt.
 *  - Wunschpreis: wie beim Menschen erst voll gescoutet genau (`richtpreis-nebel`), sonst rechnet er ihn aus seiner Schaetzung. Genau erfaehrt er ihn mit der Gegenforderung.
 *  - Eigene Spieler kennt er genau.
 *
 * Disziplinen, Potenzial und Achsen sieht die KI ueber `ki-nebel.ts`; `staerke` und `potenzial` hier reichen dieselbe Sicht an Stellen
 * weiter, die nur eine Zahl zum Sortieren brauchen (Mindestkader, Notkader, Vereinslose, Entwicklungsplaetze). Auslandsklubs als Fragende sind noch nicht angeschlossen (sie haben keinen Scouting-Speicher).
 */
import { baueKiSichtKontext, kiSichtAufSpieler, kiWissensStufe } from "@/lib/ai/ki-nebel";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { kiKlubWissenAktivFuer } from "@/lib/resolve/ki-klub-wissen";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { marktwertNebelAktivFuer } from "@/lib/resolve/marktwert-nebel";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { altersZufall } from "@/lib/training/entwicklung-alter";

export const KLUB_WISSEN = {
  /** Wo in der Spanne (0 = unterer Rand, 1 = oberer Rand) die Schaetzungen der Klubs liegen. */
  lageMin: 0.35,
  lageMax: 0.65,
  /** VORSICHT: Abschlag auf die Schaetzung je relativer Halbbreite der Spanne (0 = keiner). */
  vorsicht: 0.1,
  /** EROEFFNUNG: so viel tiefer (je relativer Halbbreite) macht er das erste Gebot; die Gegenforderung verraet ihm den echten Preis, bis zu seiner Grenze geht er mit. */
  eroeffnungVorsicht: 0.2,
  /**
   * AUFSCHLAG im Wettbieten: so viel vom Abstand zwischen Wunschpreis und eigener Grenze legt er drauf. Gleich bei jedem Wissensstand (keine Strafe fuers
   * Nichtwissen, die Fehler macht die Schaetzung). Ohne diese Bremse (1) zahlten die Klubs im Mittel 8 % mehr, je mehr sie scouten (Messung 22.12.).
   */
  aufschlagAnteil: 0.4,
} as const;

export type KlubWissenParameter = { lageMin: number; lageMax: number; vorsicht: number; eroeffnungVorsicht: number; aufschlagAnteil: number };

export type KlubSpielerWissen = {
  /** Die Spanne, die ein Mensch an der Stelle dieses Klubs saehe. */
  von: number;
  bis: number;
  /** Was der Klub fuer den Marktwert haelt. */
  marktwert: number;
  /** Faktor auf den echten Wunschpreis, solange der Verkaeufer nicht geantwortet hat (voll gescoutet oder eigener Spieler: 1). */
  wunschFaktor: number;
  /** Faktor auf das erste Gebot (1 = er kennt den Preis). */
  eroeffnungFaktor: number;
  /** NACHBESSERN: so viel (relativ zu seiner Grenze) legt er hoechstens nach, wenn ihm die Forderung zeigt, dass er zu niedrig lag; 0 = er kannte den Preis. */
  lernSpielraum: number;
};

export type KlubWissen = {
  klubId: string;
  aufschlagAnteil: number;
  spieler(spieler: Player): KlubSpielerWissen;
  /** Stärke zum Vergleichen: Schnitt der Disziplinwerte, wie der Klub sie sieht (eigene Spieler echt, also untereinander vergleichbar). */
  staerke(spieler: Player): number;
  /** Potenzial, wie der Klub es sieht (`null` ohne Angabe). */
  potenzial(spieler: Player, wahresPotenzial: number | null): number | null;
};

/**
 * Der Wissensstand eines Klubs, einmal je Rechnung gebaut. `null` = der Klub rechnet mit den echten Werten (Regel aus, kein Marktwert-Nebel oder Nebel abgestellt).
 * `parameter` nur fuer Messung und Tests.
 */
export function klubWissenFuer(gameState: GameState, klubId: string, parameter: KlubWissenParameter = KLUB_WISSEN): KlubWissen | null {
  if (!kiKlubWissenAktivFuer(gameState) || !marktwertModellAktivFuer(gameState as never) || !marktwertNebelAktivFuer(gameState as never)) return null;
  const sicht = baueKiSichtKontext(gameState, klubId);
  if (!sicht) return null;
  return {
    klubId,
    aufschlagAnteil: parameter.aufschlagAnteil,
    staerke(spieler) {
      const werte = Object.values(kiSichtAufSpieler(sicht, spieler, null).disciplineRatings).filter((w) => Number.isFinite(w));
      return werte.length > 0 ? werte.reduce((summe, w) => summe + w, 0) / werte.length : 0;
    },
    potenzial(spieler, wahresPotenzial) {
      return kiSichtAufSpieler(sicht, spieler, wahresPotenzial).potential;
    },
    spieler(spieler) {
      const wahr = marktwertFuer(gameState, spieler);
      if (sicht.eigeneIds.has(spieler.id) || !(wahr > 0)) return { von: wahr, bis: wahr, marktwert: wahr, wunschFaktor: 1, eroeffnungFaktor: 1, lernSpielraum: 0 };
      const stufe = kiWissensStufe(sicht, spieler.id);
      const { von, bis } = marktwertAnzeigeVon(wahr, mitSpannenSaat(gameState, spieler.id), { exakt: false, stufe, alter: alterVonSpieler(gameState as never, spieler.id) });
      const lage = parameter.lageMin + (parameter.lageMax - parameter.lageMin) * altersZufall(mitSpannenSaat(gameState, `${klubId}|${spieler.id}`), "klub", "wissen");
      const halbbreite = von + bis > 0 ? (bis - von) / (bis + von) : 0;
      const marktwert = Math.round(Math.max(von, (von + lage * (bis - von)) * (1 - parameter.vorsicht * halbbreite)) * 100) / 100;
      const sicherheit = Math.max(sicht.sicherheitJeSpieler.get(spieler.id) ?? 0, sicht.potenzialSicherheit.get(spieler.id) ?? 0);
      const genau = stufe >= 5 || sicherheit >= 100;
      return {
        von,
        bis,
        marktwert,
        wunschFaktor: genau ? 1 : marktwert / wahr,
        eroeffnungFaktor: genau ? 1 : 1 - parameter.eroeffnungVorsicht * halbbreite,
        lernSpielraum: genau ? 0 : halbbreite,
      };
    },
  };
}
