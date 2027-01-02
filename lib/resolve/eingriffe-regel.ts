/**
 * REGEL EINGRIFFE_REGEL (30.12., Zurufe im Time Trial; docs/regeln/eingriffe-zurufe.md). Chris 30.12.: "1 ok" auf "Darf ich Zurufe wie ,Angriff!\' oder ,Bleib im Feld!\' bauen?".
 *
 * WAS DER STEMPEL SCHALTET: Zurufe und Team-Haltung in der Zeitfahr-Rundfahrt (Manager live, sonst der Co-Trainer). Motor: `arena-engine/61-12b-zeitfahren-zurufe.js`,
 * Umschlag `formatByDisciplineId.eingriffe="neu"`, die gerufenen Befehle als `zurufe` (lib/resolve/eingriffe-zurufe.ts).
 *
 * NUR NEUE SPIELE (Muster `ursprung`). Rueckweg `OLY_EINGRIFFE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `eingriffeRegelFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { zurufWirkungFuer } from "@/lib/resolve/zuruf-wirkung";
import { zurufSchutzFuer } from "@/lib/resolve/zuruf-schutz";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type EingriffeRegel = "alt" | "neu";

export type EingriffeRegelWechsel = RegelWechsel<EingriffeRegel>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type EingriffeRegelStempel = RegelStempel<EingriffeRegel> & { ursprung?: "neu" };

export const EINGRIFFE_REGEL_VORGABE: EingriffeRegel = "neu";

const kern = definiereRegelStempel<EingriffeRegel>({
  feld: "eingriffeRegel",
  envName: "OLY_EINGRIFFE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: EINGRIFFE_REGEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const eingriffeRegelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { eingriffeRegel?: EingriffeRegelStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.eingriffeRegel?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): EingriffeRegel {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<EingriffeRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: EingriffeRegelStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.eingriffeRegel;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, eingriffeRegel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleEingriffeRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleEingriffeRegelNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.eingriffeRegel) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** NOTBREMSE: "alt-sofort" bzw. "aus-sofort" schaltet die neuen Wirkungen sofort ab, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_EINGRIFFE ?? process.env.OLY_EINGRIFFE ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function eingriffeRegelFuer(gameState: Quelle, matchdayId?: string | null): EingriffeRegel {
  if (notbremse()) return "alt";
  const stempel = gameState?.seasonState?.eingriffeRegel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Disziplinen, deren Kader-Umschlag den Stempel traegt. */
export const EINGRIFFE_DISZIPLINEN: ReadonlySet<string> = new Set(["time-trial", "alle"]);

/** Kader-Umschlag: nur die neuen Regeln reisen mit (`formatByDisciplineId.eingriffe = "neu"`, dazu `zurufWirkung` und, nur zusammen mit dieser, `zurufSchutz`, lib/resolve/zuruf-schutz.ts); ohne Feld rechnet der Motor wie vorher (Umschlag byte-gleich). */
export function eingriffeUmschlag(gameState: Quelle, disziplin: string | null | undefined, matchdayId?: string | null): { eingriffe?: "neu"; zurufWirkung?: "neu"; zurufSchutz?: "neu" } {
  if (!disziplin || !EINGRIFFE_DISZIPLINEN.has(disziplin) || eingriffeRegelFuer(gameState, matchdayId) !== "neu") return {};
  if (zurufWirkungFuer(gameState, matchdayId) !== "neu") return { eingriffe: "neu" };
  return zurufSchutzFuer(gameState, matchdayId) === "neu" ? { eingriffe: "neu", zurufWirkung: "neu", zurufSchutz: "neu" } : { eingriffe: "neu", zurufWirkung: "neu" };
}
