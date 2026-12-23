/**
 * REGEL KAPITAEN_VERLETZT (22.12., docs/design/kapitaen-konzept-07-12.md, „Verletzung“).
 *
 * Konzept: ein verletzter Kapitän steht nicht auf dem Platz, seine Form-Wirkungen (Spielplan, Nervenstärke) entfallen, der Vize übernimmt.
 * Gebaut war: ohne fitten Vize behält er die Binde und wirkt wie „auf der Bank“ zur Hälfte weiter. Mit `neu` entfallen die Form-Wirkungen.
 * Wirkung: `lib/morale/kapitaens-form.ts` (nur der Formkanal; Moral, Vorstand, Marketing bleiben).
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `kaeuferEinstieg`). Rueckweg `OLY_KAPITAEN_VERLETZT=alt` (ab dem naechsten gewerteten Spieltag),
 * Notbremse `alt-sofort`. Abfrage nur `kapitaenVerletztFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KapitaenVerletzt = "alt" | "neu";

export type KapitaenVerletztWechsel = RegelWechsel<KapitaenVerletzt>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type KapitaenVerletztStempel = RegelStempel<KapitaenVerletzt> & { ursprung?: "neu" };

export const KAPITAEN_VERLETZT_VORGABE: KapitaenVerletzt = "neu";

const kern = definiereRegelStempel<KapitaenVerletzt>({
  feld: "kapitaenVerletzt",
  envName: "OLY_KAPITAEN_VERLETZT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAPITAEN_VERLETZT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kapitaenVerletztSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kapitaenVerletzt?: KapitaenVerletztStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kapitaenVerletzt?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KapitaenVerletzt {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KapitaenVerletzt> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KapitaenVerletztStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.kapitaenVerletzt;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kapitaenVerletzt: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKapitaenVerletzt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKapitaenVerletztNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.kapitaenVerletzt) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function kapitaenVerletztFuer(gameState: Quelle, matchdayId?: string | null): KapitaenVerletzt {
  const stempel = gameState?.seasonState?.kapitaenVerletzt;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
