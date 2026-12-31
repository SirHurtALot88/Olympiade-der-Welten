/**
 * REGEL KAMPFART_NACHTRAG (30.12.). Chris: „Haben wir die neuen charaktere auch mit tags verarbeitet? ob die ranged oder melee sind
 * etc? wennn nicht noch bitte nachholen“. Die Kampfart geht in die Wertung der Kampf-Disziplinen ein, darum bekommen laufende
 * Spielstände die nachgetragenen Einträge (`data/generated/kampfrollen.json`, Schlüssel "nachtrag") erst ab dem nächsten Saisonwechsel.
 * Doku: docs/regeln/spieler-werkstatt.md, „Kampfart“.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kampfartNachtrag`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KAMPFART_NACHTRAG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { waffenKorrekturFuer } from "@/lib/resolve/waffen-korrektur";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KampfartNachtrag = "alt" | "neu";

export type KampfartNachtragWechsel = RegelWechsel<KampfartNachtrag>;

export type KampfartNachtragStempel = RegelStempel<KampfartNachtrag>;

export const KAMPFART_NACHTRAG_VORGABE: KampfartNachtrag = "neu";

const kern = definiereRegelStempel<KampfartNachtrag>({
  feld: "kampfartNachtrag",
  envName: "OLY_KAMPFART_NACHTRAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAMPFART_NACHTRAG_VORGABE,
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kampfartNachtragSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kampfartNachtragStempelNachLaden(gameState: RegelStempelQuelle, schalter: KampfartNachtrag = kampfartNachtragSchalter()): KampfartNachtragStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kampfartNachtrag`. Rein und idempotent. */
export function stempleKampfartNachtrag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kampfartNachtragFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KampfartNachtrag {
  return kern.fuer(gameState, matchdayId);
}

/** Die Disziplinen, deren Motor die Kampfart liest. */
const KAMPFART_DISZIPLINEN: ReadonlySet<string> = new Set(["tdm", "mini-dm", "battlefield", "i-spy", "alle"]);

export type KampfartUmschlag = { kampfartNachtrag?: "an"; kampfartWaffen?: "an"; kampfartEigen?: Record<string, [string, string, number, string | null]> };

const STUFE: Record<string, number> = { keine: 0, leicht: 1, mittel: 2, schwer: 3 };

/**
 * Umschlag-Teil für den Motor und den Eingabe-Hash: die neue Regel bzw. Figuren mit eigener Kampfart im Spielstand
 * (nur neue Spiele haben solche). Ohne beides bleibt der Umschlag leer und damit wie vorher.
 */
export function kampfartUmschlag(
  gameState: RegelStempelQuelle & { players?: GameState["players"] },
  disziplin: string | null | undefined,
  matchdayId?: string | null,
): KampfartUmschlag {
  if (!disziplin || !KAMPFART_DISZIPLINEN.has(disziplin)) return {};
  const eigen = (gameState.players ?? []).flatMap((p) =>
    p.kampfart ? [[p.name, [p.kampfart.rolle, p.kampfart.waffe, STUFE[p.kampfart.ruestung] ?? 0, p.kampfart.element ?? null]] as const] : [],
  );
  return {
    // Nur mit Stempel im Spielstand: ein Stand ohne Stempel bleibt Zeichen für Zeichen beim alten Umschlag.
    ...(gameState.seasonState?.kampfartNachtrag && kampfartNachtragFuer(gameState, matchdayId) === "neu" ? { kampfartNachtrag: "an" as const } : {}),
    ...(gameState.seasonState?.waffenKorrektur && waffenKorrekturFuer(gameState, matchdayId) === "neu" ? { kampfartWaffen: "an" as const } : {}),
    ...(eigen.length ? { kampfartEigen: Object.fromEntries(eigen) as KampfartUmschlag["kampfartEigen"] } : {}),
  };
}
