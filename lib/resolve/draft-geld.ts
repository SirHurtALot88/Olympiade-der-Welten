/**
 * REGEL DRAFT_GELD (21.12., Doku `docs/regeln/draft-geld.md`, Chris 21.12.: „Unsere Liga bekommt mehr Draft-/Startgeld, Liga 1 und besonders Liga 2“).
 *
 * Anlass: Nach dem Startdraft liegen unsere besten Spieler weit hinter dem Ausland (von den 30 Staerksten der Welt nur 1 bei uns, Ausland zu uns 2,1 / 1,65 / 1,3 / 1,1 statt Ziel 1,6 / 1,3 / 0,85 / 0,65),
 * unsere Liga 2 hat nur 11,9 Spieler statt 14 (15 von 20 Klubs unter 12). Der Gehaltsrahmen des Startdrafts (Stempel `draftGehaltRahmen`, harte Sperre 110 % der FESTEN Einnahmen) haelt unsere Klubs billig, waehrend
 * die reichen Auslandsgebiete (TV-Geld bis 3,3-fach) die Stars bezahlen. Mit dieser Regel rechnet der Vorstand im LAUFENDEN Startdraft mit mehr festen Einnahmen: Liga 1 mal `DRAFT_GELD.liga1`, Liga 2 mal
 * `DRAFT_GELD.liga2` (Basis, harte Sperre und Auffuell-Deckel wachsen mit). Kein Deckel, kein zusaetzliches Geld in der Kasse: nur der Spielraum des Drafts wird groesser; nach dem Draft (`ligaDraft.status` „fertig“)
 * gilt wieder die normale Rechnung, ein Klub ueber seiner Basis kauft dann nicht mehr zu, bis Vertraege auslaufen (kein Verkaufszwang).
 *
 * NUR NEUE SPIELE (Muster `lohnUnten`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_DRAFT_GELD=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `draftGeldAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftGeld = "alt" | "neu";

export type DraftGeldWechsel = RegelWechsel<DraftGeld>;

/** `ursprung: "neu"` = das Spiel wurde als Draft-Geld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type DraftGeldStempel = RegelStempel<DraftGeld> & { ursprung?: "neu" };

export const DRAFT_GELD_VORGABE: DraftGeld = "neu";

const kern = definiereRegelStempel<DraftGeld>({
  feld: "draftGeld",
  envName: "OLY_DRAFT_GELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_GELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftGeldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftGeld?: DraftGeldStempel | null } | null };

/** Wurde dieses Spiel als Draft-Geld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istDraftGeldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.draftGeld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Draft-Geld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): DraftGeld {
  return istDraftGeldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function draftGeldStempelNachLaden(gameState: Quelle, schalter?: DraftGeld): DraftGeldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DraftGeld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DraftGeldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftGeld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftGeld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.draftGeld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleDraftGeld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, draftGeldStempelNachLaden(gameState as Quelle), istDraftGeldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleDraftGeldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.draftGeld) && !istDraftGeldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function draftGeldFuer(gameState: Quelle, matchdayId?: string | null): DraftGeld {
  const stempel = gameState?.seasonState?.draftGeld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_DRAFT_GELD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function draftGeldNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_DRAFT_GELD"] ?? process.env["OLY_DRAFT_GELD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function draftGeldAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || draftGeldNotbremse()) return false;
  return draftGeldFuer(gameState, matchdayId) === "neu";
}

/**
 * FAKTOR auf die festen Einnahmen eines Klubs unserer Liga im Startdraft (Eichung am echten Startdraft mit 40 Teams, `scripts/schatten/messe-draft-unsere-liga.ts`, Doku `docs/regeln/draft-geld.md`).
 * Liga 2 mehr als Liga 1: sie hat wenig feste Einnahmen (Ligageld halb so hoch) und blieb unter dem Pflichtkader. Veraenderlich nur fuer Messlaeufe.
 */
export const DRAFT_GELD = { liga1: 1.6, liga2: 2.1 };

/** Der Faktor einer Liga (`liga2` = Liga 2, sonst Liga 1). Rein. */
export function draftGeldFaktor(liga: "liga1" | "liga2" | null | undefined): number {
  return liga === "liga2" ? DRAFT_GELD.liga2 : DRAFT_GELD.liga1;
}
