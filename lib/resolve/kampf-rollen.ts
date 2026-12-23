/**
 * REGEL KAMPF_ROLLEN (23.12., Kampf-Baustein: Rollen und Abstand in Mini-DM und Battlefield, Doku `docs/regeln/abnahme-arena.md`).
 *
 * Chris, 23.12.: "nebeneinander stehen, aber nicht alle auf einem Klumpen. Wenn es Heiler oder Fernkaempfer gibt, stehen die natuerlich weiter hinten" und "wie ist es mit [...]
 * Assassinen-Types?"
 *
 *   "neu"  Nahkaempfer vorn, Fernkaempfer und Magier halten Abstand, Heiler bleiben hinten, Assassinen umgehen die Front und gehen auf die Hinterreihe; Bild und Rechnung nutzen denselben Abstand.
 *   "alt"  Mini-DM ohne Rollen (alle im Nahabstand), Battlefield ohne Reihen (jeder Gegner am selben Ort).
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`). Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KAMPF_ROLLEN=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `kampfRollenFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KampfRollen = "alt" | "neu";

export type KampfRollenWechsel = RegelWechsel<KampfRollen>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type KampfRollenStempel = RegelStempel<KampfRollen> & { ursprung?: "neu" };

export const KAMPF_ROLLEN_VORGABE: KampfRollen = "neu";

const kern = definiereRegelStempel<KampfRollen>({
  feld: "kampfRollen",
  envName: "OLY_KAMPF_ROLLEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAMPF_ROLLEN_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kampfRollenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kampfRollen?: KampfRollenStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istRollenSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.kampfRollen?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): KampfRollen => (istRollenSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kampfRollenStempelNachLaden(gameState: Quelle, schalter?: KampfRollen): KampfRollenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<KampfRollen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { kampfRollen?: KampfRollenStempel | null }).kampfRollen;
  const neu: KampfRollenStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kampfRollen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kampfRollen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKampfRollen<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return schreibe(gameState, kampfRollenStempelNachLaden(gameState as Quelle), istRollenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKampfRollenNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  const schonAlt = Boolean(gameState.seasonState.kampfRollen) && !istRollenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kampfRollenFuer(gameState: Quelle, matchdayId?: string | null): KampfRollen {
  const stempel = gameState?.seasonState?.kampfRollen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Umschlag-Feld fuer Mini-DM, Battlefield und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function kampfRollenUmschlag(gameState: Quelle, matchdayId?: string | null): { kampfRollen?: "an" } {
  return kampfRollenFuer(gameState, matchdayId) === "neu" ? { kampfRollen: "an" } : {};
}
