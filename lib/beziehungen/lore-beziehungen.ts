/**
 * LORE-BEZIEHUNGEN (23.12.): Startbeziehungen aus den Spielergeschichten (`data/source/spieler-lore-beziehungen.json`): erst Chris'
 * Paare (ohne `quelle`), dann die Lieferungen (`quelle`).
 * Jede Stufe hat eine NARBE, damit die Vorgeschichte nicht beim Verblassen zum Saisonwechsel verschwindet. Gerichtet: eine Seite
 * kann fehlen (einseitiges Vorbild, einseitige Rache). Höchstens 8 je Spieler: die stärksten zuerst, Vorhandenes bleibt immer.
 * Wann gebucht wird, entscheidet `lib/resolve/lore-beziehungen-regel.ts`.
 */
import quelle from "@/data/source/spieler-lore-beziehungen.json";
import {
  BEZIEHUNG_MAX_JE_SPIELER,
  bucheBeziehung,
  eintragVon,
  leereSpielerBeziehungen,
  type BeziehungsStufe,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";

export type LoreStufe = Exclude<BeziehungsStufe, "fremd">;

export const LORE_STUFE_WERTE: Record<LoreStufe, { laufend: number; narbe: number }> = {
  bund: { laufend: 25, narbe: 40 },
  freund: { laufend: 25, narbe: 20 },
  bekannter: { laufend: 10, narbe: 10 },
  reibung: { laufend: -10, narbe: -10 },
  rivale: { laufend: -25, narbe: -20 },
  erzfeind: { laufend: -25, narbe: -40 },
};

export type LorePaar = { a: string; b: string; aZuB: LoreStufe | null; bZuA: LoreStufe | null; anlass: string; quelle?: string };

/** Chris' eigene Paare tragen keine `quelle`. */
export const LORE_QUELLE_CHRIS = "chris";
const quelleVon = (p: LorePaar) => p.quelle ?? LORE_QUELLE_CHRIS;

/** Alle Quellen in Vorrang-Reihenfolge (Chris zuerst, dann die Lieferungen). */
export function loreQuellen(): string[] {
  return [...new Set([LORE_QUELLE_CHRIS, ...loreBeziehungPaare().map(quelleVon)])];
}

export function loreBeziehungPaare(): LorePaar[] {
  return (quelle as { paare: LorePaar[] }).paare;
}

export function loreAnlass(a: string, b: string): string | null {
  return loreBeziehungPaare().find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a))?.anlass ?? null;
}

/**
 * Trägt die Lore-Beziehungen in einen Stand ein. Rein und idempotent: ein vorhandener Eintrag wird NIE verändert, eine volle Zeile
 * (8) bleibt wie sie ist. Deshalb gefahrlos auch in einem laufenden Spiel. `quellen` beschraenkt auf noch nicht gebuchte Lieferungen.
 */
export function ergaenzeLoreBeziehungen(
  stand: SpielerBeziehungenStand | null | undefined,
  spielerIds?: ReadonlySet<string> | null,
  paare: LorePaar[] = loreBeziehungPaare(),
  quellen: readonly string[] = loreQuellen(),
): SpielerBeziehungenStand {
  const gerichtet = paare
    .filter((p) => quellen.includes(quelleVon(p)))
    .flatMap((p) => {
      const rang = quellen.indexOf(quelleVon(p));
      return [
        ...(p.aZuB ? [{ von: p.a, zu: p.b, stufe: p.aZuB, rang }] : []),
        ...(p.bZuA ? [{ von: p.b, zu: p.a, stufe: p.bZuA, rang }] : []),
      ];
    });
  const staerke = (s: LoreStufe) => Math.abs(LORE_STUFE_WERTE[s].laufend + LORE_STUFE_WERTE[s].narbe);
  // Erst nach Quelle (Chris vor Lieferungen), dann die staerksten; stabil: bei Gleichstand gilt die Reihenfolge der Datei.
  gerichtet.sort((x, y) => x.rang - y.rang || staerke(y.stufe) - staerke(x.stufe));
  let neu = stand ?? leereSpielerBeziehungen();
  for (const { von, zu, stufe } of gerichtet) {
    if (spielerIds && (!spielerIds.has(von) || !spielerIds.has(zu))) continue;
    if (eintragVon(neu, von, zu)) continue;
    if (Object.keys(neu.von[von] ?? {}).length >= BEZIEHUNG_MAX_JE_SPIELER) continue;
    neu = bucheBeziehung(neu, von, zu, { ...LORE_STUFE_WERTE[stufe], begegnet: false });
  }
  return neu;
}
