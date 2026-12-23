/**
 * REGEL KLUB_VERHAELTNIS (23.12., Konzept „Verhältnis zwischen Spielern und Klubs“, Claude Doc 729aa884; Doku `docs/regeln/klub-verhaeltnis.md`).
 *
 * Anlass, Chris 23.12.: „ja finde ich gut mit dem system bau das auf jeden fall ein“. Jeder Spieler merkt sich, wie es ihm bei einem Klub ergangen ist und wie man sich
 * getrennt hat (Wert -100 bis +100). Diese Regel schaltet das BUCHEN; eine Wirkung auf Gehalt oder Wechselwille gibt es noch nicht (Scheibe K4).
 *
 *   "neu"  Buchung am Saisonende, Abschiede und Moral-Gedächtnis in `seasonState.klubBuch`
 *   "alt"  keine Buchung; die Anzeige liest dann nur den Rückblick aus der Vorgeschichte (laufende Spielstände)
 *
 * NUR NEUE SPIELE (Regel-Stempel-Muster wie `karriereEnde`): nur der Weg „neues Spiel“ stempelt `neu`; Laden und Saisonwechsel führen den Wert fort und schalten NIE von
 * `alt` auf `neu`. Der Stempel steht im Spielstand (`seasonState.klubVerhaeltnis`), `klubVerhaeltnisAktivFuer` ist die einzige Abfrage.
 *
 * SCHALTER `OLY_KLUB_VERHAELTNIS` (Server):
 *   nicht gesetzt | "neu" | "an"            neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"           Rückweg: nichts wird gebucht und die Klubs-Anzeige verschwindet
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubVerhaeltnisRegel = "alt" | "neu";

export type KlubVerhaeltnisRegelWechsel = RegelWechsel<KlubVerhaeltnisRegel>;

/** `ursprung: "neu"` = das Spiel wurde mit der Regel angelegt. `aus` = Server-Schalter steht auf alt (Anzeige blendet sich aus). */
export type KlubVerhaeltnisStempel = RegelStempel<KlubVerhaeltnisRegel> & { ursprung?: "neu"; aus?: boolean };

export const KLUB_VERHAELTNIS_VORGABE: KlubVerhaeltnisRegel = "neu";

const kern = definiereRegelStempel<KlubVerhaeltnisRegel>({
  feld: "klubVerhaeltnis",
  envName: "OLY_KLUB_VERHAELTNIS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_VERHAELTNIS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const klubVerhaeltnisSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubVerhaeltnis?: KlubVerhaeltnisStempel | null } | null };

/** Steht der Server-Schalter ausdrücklich auf alt? Nur dann wird auch die Anzeige ausgeblendet. */
function schalterAus(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLUB_VERHAELTNIS"] ?? process.env["OLY_KLUB_VERHAELTNIS"] ?? "").trim();
  return roh !== "" && kern.schalter() === "alt";
}

function istKlubSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klubVerhaeltnis?.ursprung === "neu";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlubVerhaeltnisRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const aus = schalterAus();
  const neu: KlubVerhaeltnisStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}), ...(aus ? { aus: true } : {}) };
  if (!aus) delete neu.aus;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klubVerhaeltnis;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubVerhaeltnis: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergänzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubVerhaeltnis<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const spiel = istKlubSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, spiel ? kern.schalter() : "alt"), spiel);
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlubVerhaeltnisNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klubVerhaeltnis) && !istKlubSpiel(gameState as Quelle);
  const wert = schonAlt ? "alt" : kern.schalter();
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, wert), !schonAlt && wert === "neu");
}

/** Gilt das Buchen in diesem Spielstand? */
export function klubVerhaeltnisAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  const stempel = gameState.seasonState?.klubVerhaeltnis;
  if (!stempel?.wechsel?.length) return false;
  const saisonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? null;
  // Zwischen zwei Saisons trägt der Stempel noch die alte Saison: ein mit der Regel angelegtes Spiel bleibt gebucht.
  if (stempel.seasonId !== saisonId) return stempel.ursprung === "neu" && !stempel.aus && stempel.wechsel.at(-1)?.format === "neu";
  return kern.fuer(gameState, matchdayId) === "neu" && !stempel.aus;
}

/** Ist die Klubs-Anzeige ausgeblendet (Server-Rückweg)? */
export function klubVerhaeltnisAusgeblendet(gameState: Quelle | null | undefined): boolean {
  return gameState?.seasonState?.klubVerhaeltnis?.aus === true;
}
