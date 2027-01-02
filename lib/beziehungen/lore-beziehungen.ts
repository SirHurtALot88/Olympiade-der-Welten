/**
 * LORE-BEZIEHUNGEN (23.12.): Startbeziehungen aus den Spielergeschichten (`data/source/spieler-lore-beziehungen.json`): erst Chris'
 * Paare (ohne `quelle`), dann die Lieferungen (`quelle`).
 * Jede Stufe hat eine NARBE, damit die Vorgeschichte nicht beim Verblassen zum Saisonwechsel verschwindet. Gerichtet: eine Seite
 * kann fehlen (einseitiges Vorbild, einseitige Rache). Höchstens 8 je Spieler: die stärksten zuerst, Vorhandenes bleibt immer.
 * Die Quelle `netz` ist das Gesamtnetz über alle Figuren (`scripts/lore-netz.mjs`, höchstens 5 eigene Gefühle je Figur mit den
 * älteren Paaren zusammen, damit 3 Plätze für das Spiel frei bleiben). Die Datei ist groß: sie bleibt auf dem Server, die Akte bekommt nur die Gründe ihres Spielers (`loreGruendeFuer`).
 * Wann gebucht wird, entscheidet `lib/resolve/lore-beziehungen-regel.ts`.
 */
import quelle from "@/data/source/spieler-lore-beziehungen.json";
import {
  BEZIEHUNG_MAX_JE_SPIELER,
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
/** Das Gesamtnetz: nur neue Spiele und `nachtragen`, nie der automatische Nachtrag in Saison 1. */
export const LORE_QUELLE_NETZ = "netz";

/** Alle Quellen in Vorrang-Reihenfolge (Chris zuerst, dann die Lieferungen). */
export function loreQuellen(): string[] {
  return [...new Set([LORE_QUELLE_CHRIS, ...loreBeziehungPaare().map(quelleVon)])];
}

export function loreBeziehungPaare(): LorePaar[] {
  return (quelle as { paare: LorePaar[] }).paare;
}

const paarSchluessel = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
let anlaesse: Map<string, string> | null = null;

export function loreAnlass(a: string, b: string): string | null {
  anlaesse ??= new Map(loreBeziehungPaare().map((p) => [paarSchluessel(p.a, p.b), p.anlass] as const));
  return anlaesse.get(paarSchluessel(a, b)) ?? null;
}

/** Die Gründe aller Paare eines Spielers, je Gegenüber. Das schickt der Server an die Akte (wenige KB statt der ganzen Datei). */
export function loreGruendeFuer(spielerId: string): Record<string, string> {
  const gruende: Record<string, string> = {};
  for (const p of loreBeziehungPaare()) {
    if (p.a === spielerId) gruende[p.b] = p.anlass;
    else if (p.b === spielerId) gruende[p.a] = p.anlass;
  }
  return gruende;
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
  // Eine Kopie in einem Zug statt `bucheBeziehung` je Eintrag: das kopiert bei tausenden Paaren jedes Mal den ganzen Stand.
  // Hier kommen nur NEUE Eintraege dazu (nie eine volle Zeile), das Ergebnis ist dasselbe wie mit `bucheBeziehung`.
  const basis = stand ?? leereSpielerBeziehungen();
  const von = { ...basis.von };
  const kopiert = new Set<string>();
  for (const { von: wer, zu, stufe } of gerichtet) {
    if (wer === zu || (spielerIds && (!spielerIds.has(wer) || !spielerIds.has(zu)))) continue;
    const zeile = von[wer];
    // Mitspieler (`gemeinsam`) zaehlen nicht zu den 8, s. `kuerzeZeile` in spieler-beziehungen.ts.
    if (zeile && (zeile[zu] || Object.values(zeile).filter((e) => !e.gemeinsam && !e.familie).length >= BEZIEHUNG_MAX_JE_SPIELER)) continue;
    if (!kopiert.has(wer)) {
      von[wer] = { ...zeile };
      kopiert.add(wer);
    }
    von[wer]![zu] = { ...LORE_STUFE_WERTE[stufe] };
  }
  return kopiert.size > 0 ? { ...basis, von } : basis;
}
