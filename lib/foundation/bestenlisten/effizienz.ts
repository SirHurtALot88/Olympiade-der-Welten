/**
 * PLAYER POINTS JE MARKTWERT UND JE GEHALT (Chris, 30.12.): DIE Rechenstelle. Bestenliste, Saisonstand und Arenabote lesen nur hier, damit
 * ueberall dieselbe Zahl steht. Reine Anzeige, keine Wertung.
 *
 * Zaehler sind die gebuchten Player Points der laufenden Saison (Summe, nicht Schnitt: ein einzelner guter Tag bringt so kaum jemanden nach vorn),
 * Nenner der Marktwert bzw. das Saisongehalt heute. Marktwert statt gezahlter Abloese: am Stand vom 30.12. liegen beide fast gleich
 * (Median 0,99), den Marktwert hat aber jeder Spieler, und er lief dort nicht mit der Leistung davon.
 *
 * NEBEL: bei fremden Spielern nur aus der sichtbaren Spanne (Marktwert-Spanne, Gehalt in Vierer-Stufen wie in der Liste „Spieler“), nie aus dem
 * wahren Wert. Darum eine Spanne, bei Gehalt unter 4 C nur „ab …“.
 */
import { gehaltStufe, stufeFuerBetrachter } from "@/app/foundation/spieler-modern/spieler-modell";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getRosterEntryDisplaySalary } from "@/lib/foundation/tabs/season-stand-render-helpers";
import { marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";

/** Preis, wie der Betrachter ihn sieht; `von === bis` = genau. */
export type EffizienzPreis = { von: number; bis: number };

/** Player Points je 1 C; `bis === null` = nach oben offen („ab“). */
export type EffizienzWert = { von: number; bis: number | null };

export type PpEffizienz = { jeMarktwert: EffizienzWert | null; jeGehalt: EffizienzWert | null };

/** Ab so vielen Einsaetzen steht die Zahl: ein Viertel der gespielten Spieltage, aufgerundet. */
export function effizienzMindestEinsaetze(gespielteSpieltage: number): number {
  return Math.max(1, Math.ceil(gespielteSpieltage / 4));
}

export function ppJePreis(pp: number, preis: EffizienzPreis | null): EffizienzWert | null {
  if (!preis || !Number.isFinite(pp) || !(preis.bis > 0)) return null;
  return { von: pp / preis.bis, bis: preis.von > 0 ? pp / preis.von : null };
}

/** Reihenfolge: die Untergrenze, also das, was der Spieler sicher bringt. Die Mitte wuerde breite Spannen (wenig bekannt) nach oben spuelen. */
export function effizienzSortWert(w: EffizienzWert | null): number | null {
  return w?.von ?? null;
}

const mitStellen = (x: number, stellen: number) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

/**
 * Genau bekannt „0,92“ (`genauStellen`, beim Marktwert zwei, sonst steht fast ueberall 0,9), verschleiert „1,8–2,6“ oder „ab 3,1“, ohne Zahl „–“.
 * Beim Gehalt `genauStellen = 1` mitgeben (Zahlen um 5 bis 15).
 */
export function effizienzText(w: EffizienzWert | null, genauStellen = 2): string {
  if (!w) return "–";
  if (w.bis == null) return `ab ${mitStellen(w.von, 1)}`;
  if (w.von === w.bis) return mitStellen(w.von, genauStellen);
  const [von, bis] = [mitStellen(w.von, 1), mitStellen(w.bis, 1)];
  return von === bis ? von : `${von}–${bis}`;
}

/**
 * Rechner fuer einen Spielstand aus Sicht von `viewerTeamId`. `(spielerId, pp)` liefert beide Zahlen; die Mindest-Einsaetze prueft der Aufrufer
 * mit `effizienzMindestEinsaetze` (dann `null` statt der Zahl zeigen).
 */
export function ppEffizienzRechner(gameState: GameState, viewerTeamId: string | null) {
  const spieler = new Map<string, Player>(gameState.players.map((p) => [p.id, p] as const));
  const vertrag = new Map(gameState.rosters.map((r) => [r.playerId, r] as const));
  const verdeckt = scoutSpannenAktivFuer(gameState);

  const gehaltVon = (player: Player): EffizienzPreis | null => {
    const eintrag = vertrag.get(player.id);
    if (!eintrag) return null;
    const gehalt = getRosterEntryDisplaySalary(eintrag, player);
    if (typeof gehalt !== "number" || !Number.isFinite(gehalt)) return null;
    const eigen = eintrag.teamId === viewerTeamId;
    const stufe = !verdeckt ? 2 : stufeFuerBetrachter(gameState, viewerTeamId, player.id, eigen);
    if (stufe >= 2) return { von: gehalt, bis: gehalt };
    const unten = gehaltStufe(gehalt, stufe).sort ?? 0;
    return { von: unten, bis: unten + 4 };
  };

  return (spielerId: string, pp: number): PpEffizienz => {
    const player = spieler.get(spielerId);
    if (!player) return { jeMarktwert: null, jeGehalt: null };
    return { jeMarktwert: ppJePreis(pp, marktwertSichtVon(gameState, viewerTeamId, player)), jeGehalt: ppJePreis(pp, gehaltVon(player)) };
  };
}
