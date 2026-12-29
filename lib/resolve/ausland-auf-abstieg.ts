/**
 * REGEL AUSLAND_AUF_ABSTIEG (29.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt "Auf- und Abstieg im Ausland").
 *
 * Chris 29.12.: "bitte bauen dafür hat man dort 2 ligen" und "noch mal 0,05 bis 0,1 jeweils von aurelien und solmara umverteilen?"
 *
 * Zwei Dinge hinter einem Stempel: Auf- und Abstieg zwischen den beiden Ligen jedes Auslandsgebiets und 0,1 TV-Vielfaches von Aurelien
 * und Solmara an Brumeval und Vesperia. NUR NEUE SPIELE. Rueckweg `OLY_AUSLAND_AUF_ABSTIEG=alt` (ab dem naechsten Spieltag kein neuer
 * Wechsel und das alte TV-Geld; schon gewechselte Klubs bleiben in ihrer Liga). Abfrage nur `auslandAufAbstiegAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandAufAbstieg = "alt" | "neu";

export type AuslandAufAbstiegWechsel = RegelWechsel<AuslandAufAbstieg>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type AuslandAufAbstiegStempel = RegelStempel<AuslandAufAbstieg> & { ursprung?: "neu" };

const kern = definiereRegelStempel<AuslandAufAbstieg>({
  feld: "auslandAufAbstieg",
  envName: "OLY_AUSLAND_AUF_ABSTIEG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: "neu",
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandAufAbstiegSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandAufAbstieg?: AuslandAufAbstiegStempel | null } | null };
type Stempelbar = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandAufAbstieg?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandAufAbstieg {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Stempelbar>(gameState: T, stempel: RegelStempel<AuslandAufAbstieg> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandAufAbstiegStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = gameState.seasonState.auslandAufAbstieg;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandAufAbstieg: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: fuehrt den Stempel fort, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandAufAbstieg<T extends Stempelbar>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, wirksamerSchalter(gameState as Quelle)), istNeuesSpielMitRegel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`). Rein und idempotent. */
export function stempleAuslandAufAbstiegNeuesSpiel<T extends Stempelbar>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandAufAbstieg) && !istNeuesSpielMitRegel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandAufAbstiegFuer(gameState: Quelle, matchdayId?: string | null): AuslandAufAbstieg {
  const stempel = gameState?.seasonState?.auslandAufAbstieg;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

export function auslandAufAbstiegAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return Boolean(gameState) && auslandAufAbstiegFuer(gameState!, matchdayId) === "neu";
}
