/**
 * REGEL POD_KAMPFART (02.01.). Chris: „D-P 0 Pkt? Warum?“. Die Arena zeigte Battlefield und Mini-Deathmatch mit der Kampfart der neuen
 * Figuren (`kampfart-nachtrag.ts`), die Buchung rechnete ohne: im Bild gewann ein anderes Team als in der Tabelle.
 * "neu": auch die Buchung bekommt den Umschlag (lib/battle/pod-format-umschlag.ts). "alt": die Buchung bleibt ohne, und die Arena
 * laesst die Kampfart dort ebenfalls weg (`podKampfartWeglassen`), damit ein schon gebuchter Spieltag so aussieht, wie er gebucht ist.
 * Ein laufender Spielstand wechselt ab dem naechsten noch nicht gebuchten Spieltag. Doku: docs/regeln/gezeigt-gebucht.md.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.podKampfart`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_POD_KAMPFART` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type PodKampfart = "alt" | "neu";

export type PodKampfartWechsel = RegelWechsel<PodKampfart>;

export type PodKampfartStempel = RegelStempel<PodKampfart>;

export const POD_KAMPFART_VORGABE: PodKampfart = "neu";

const kern = definiereRegelStempel<PodKampfart>({
  feld: "podKampfart",
  envName: "OLY_POD_KAMPFART",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: POD_KAMPFART_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const podKampfartSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function podKampfartStempelNachLaden(gameState: RegelStempelQuelle, schalter: PodKampfart = podKampfartSchalter()): PodKampfartStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.podKampfart`. Rein und idempotent. */
export function stemplePodKampfart<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function podKampfartFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): PodKampfart {
  return kern.fuer(gameState, matchdayId);
}

const KAMPF_GRUPPEN: ReadonlySet<string> = new Set(["battlefield", "mini-dm"]);
const KAMPFART_EINZELN: ReadonlySet<string> = new Set(["tdm", "i-spy"]);

/**
 * NUR ANZEIGE: gehoert die Kampfart an diesem Spieltag NICHT in den Umschlag, weil Battlefield bzw. Mini-DM ohne sie gebucht wurde?
 * Der Umschlag "alle" traegt beide Disziplinen des Tages; steht daneben TDM oder I-Spy (mit Kampfart gebucht), bleibt sie drin.
 */
export function podKampfartWeglassen(gameState: RegelStempelQuelle, disziplin: string | null | undefined, matchdayId?: string | null): boolean {
  if (disziplin !== "alle" && !KAMPF_GRUPPEN.has(disziplin ?? "")) return false;
  if (podKampfartFuer(gameState, matchdayId) === "neu") return false;
  if (disziplin !== "alle") return true;
  const plan = (gameState?.seasonState as Partial<Pick<SeasonState, "disciplineSchedule">> | null | undefined)?.disciplineSchedule;
  const tag = plan?.find((t) => t.matchdayId === matchdayId);
  const heute = [tag?.discipline1?.disciplineId, tag?.discipline2?.disciplineId].filter((d): d is string => Boolean(d));
  return heute.some((d) => KAMPF_GRUPPEN.has(d)) && !heute.some((d) => KAMPFART_EINZELN.has(d));
}
