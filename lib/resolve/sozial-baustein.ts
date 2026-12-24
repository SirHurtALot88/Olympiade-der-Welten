/**
 * REGEL SOZIAL_BAUSTEIN (23.12., docs/regeln/sozial-baustein.md): Freund und Rivale wirken in der Disziplin, entstehen dort und sind zu sehen.
 *
 * Chris 23.12. (Sprachnachricht): „Funktioniert das, dass die Freunde schuetzen und Feinde vielleicht eher angreifen?“
 *
 * WAS DER STEMPEL SCHALTET (nur die NEUEN Wirkungen; TDM-Zielwahl und Rundfahrt-Mitgehen haengen wie vorher allein an `spielerBeziehungenRegel`):
 *   Zeitfahren: Rivalen rempeln eher, Freunde seltener; Freunde schieben an und ziehen eher hoch.
 *   Takeshi's Castle: Helfen (Raeuberleiter, Zufluestern, Bluff) eher unter Freunden, Schubsen/Seil kappen eher gegen Rivalen; die Ereignisse werden als Begegnungen gebucht.
 *   Gewichtheben, Breaking, Mini-DM, Staffel (23.12., Aufgabe 2.9): je ein kleiner Posten auf eine Entscheidung bei echter Naehe, s. docs/regeln/sozial-baustein.md.
 * Motor: `arena-engine/20-05-kern-sozial-baustein.js`, Umschlag `formatByDisciplineId.sozialBaustein="neu"`.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `kapitaenVerletzt`). Rueckweg `OLY_SOZIAL_BAUSTEIN=alt` (ab dem naechsten gewerteten Spieltag),
 * Notbremse `alt-sofort`. Abfrage nur `sozialBausteinFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SozialBaustein = "alt" | "neu";

export type SozialBausteinWechsel = RegelWechsel<SozialBaustein>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type SozialBausteinStempel = RegelStempel<SozialBaustein> & { ursprung?: "neu" };

export const SOZIAL_BAUSTEIN_VORGABE: SozialBaustein = "neu";

const kern = definiereRegelStempel<SozialBaustein>({
  feld: "sozialBaustein",
  envName: "OLY_SOZIAL_BAUSTEIN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SOZIAL_BAUSTEIN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sozialBausteinSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sozialBaustein?: SozialBausteinStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sozialBaustein?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SozialBaustein {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SozialBaustein> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SozialBausteinStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.sozialBaustein;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sozialBaustein: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSozialBaustein<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSozialBausteinNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.sozialBaustein) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** NOTBREMSE: "alt-sofort" bzw. "aus-sofort" schaltet die neuen Wirkungen sofort ab, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_SOZIAL_BAUSTEIN ?? process.env.OLY_SOZIAL_BAUSTEIN ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function sozialBausteinFuer(gameState: Quelle, matchdayId?: string | null): SozialBaustein {
  if (notbremse()) return "alt";
  const stempel = gameState?.seasonState?.sozialBaustein;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Disziplinen, deren Kader-Umschlag den Stempel traegt (TDM braucht ihn nicht: dort wirkt wie vorher allein `spielerBeziehungenRegel`). */
export const SOZIAL_BAUSTEIN_DISZIPLINEN: ReadonlySet<string> = new Set(["time-trial", "takeshis-castle", "gewichtheben", "breaking", "mini-dm", "staffel", "alle"]);

/** Kader-Umschlag: nur die neue Regel reist mit; ohne Feld rechnet der Motor wie vorher (Umschlag byte-gleich). */
export function sozialBausteinUmschlag(gameState: Quelle, disziplin: string | null | undefined, matchdayId?: string | null): { sozialBaustein?: "neu" } {
  return disziplin && SOZIAL_BAUSTEIN_DISZIPLINEN.has(disziplin) && sozialBausteinFuer(gameState, matchdayId) === "neu" ? { sozialBaustein: "neu" } : {};
}
