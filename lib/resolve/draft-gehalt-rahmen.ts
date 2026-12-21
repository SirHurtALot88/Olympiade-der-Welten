/**
 * REGEL DRAFT_GEHALT_RAHMEN (21.12., Doku `docs/regeln/draft-gehalt-rahmen.md`, Kern `lib/finance/vorstand-budgetfreigabe.ts`, `kaufRahmen().grenzeFuer`).
 *
 * Anlass, Chris 21.12.: Der Startdraft beachtete den Gehaltsrahmen des Vorstands nicht, nur Ablöse und Kasse; die Teams starteten bei 140 bis 224 % der festen Einnahmen (Liga 2 am meisten).
 * Ursache: die quotenfreie Kaderpflicht-Freigabe rechnet die fehlenden Plätze zum Gehalt des Marktmedians (Platzpreis), solange der Kader unter dem Pflichtkader ist, und im Startdraft
 * beginnen alle bei 0. Der Auffüll-Deckel (Stempel `vorstandGehaltBasis`) greift erst ab dem Pflichtkader. Mit dieser Regel gilt er im laufenden Startdraft auch darunter:
 * Gehalt (schon gezahlt plus Ausgaben des Drafts) bleibt unter der harten Sperre (110 % der festen Einnahmen), solange der Pflichtkader dafür billig genug zu füllen ist.
 * Der Pflichtkader bleibt füllbar (Auffangnetz des Builders, `topf_ueberzogen`); der Rahmen ist kein harter Deckel für Notfälle.
 *
 * NUR NEUE SPIELE (Muster `lohnUnten`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_DRAFT_GEHALT_RAHMEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `draftGehaltRahmenAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftGehaltRahmen = "alt" | "neu";

export type DraftGehaltRahmenWechsel = RegelWechsel<DraftGehaltRahmen>;

/** `ursprung: "neu"` = das Spiel wurde als Draft-Gehalt-Rahmen-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type DraftGehaltRahmenStempel = RegelStempel<DraftGehaltRahmen> & { ursprung?: "neu" };

export const DRAFT_GEHALT_RAHMEN_VORGABE: DraftGehaltRahmen = "neu";

const kern = definiereRegelStempel<DraftGehaltRahmen>({
  feld: "draftGehaltRahmen",
  envName: "OLY_DRAFT_GEHALT_RAHMEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_GEHALT_RAHMEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftGehaltRahmenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftGehaltRahmen?: DraftGehaltRahmenStempel | null } | null };

/** Wurde dieses Spiel als Draft-Gehalt-Rahmen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istDraftGehaltRahmenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.draftGehaltRahmen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Draft-Gehalt-Rahmen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): DraftGehaltRahmen {
  return istDraftGehaltRahmenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function draftGehaltRahmenStempelNachLaden(gameState: Quelle, schalter?: DraftGehaltRahmen): DraftGehaltRahmenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DraftGehaltRahmen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DraftGehaltRahmenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftGehaltRahmen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftGehaltRahmen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.draftGehaltRahmen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleDraftGehaltRahmen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, draftGehaltRahmenStempelNachLaden(gameState as Quelle), istDraftGehaltRahmenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleDraftGehaltRahmenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.draftGehaltRahmen) && !istDraftGehaltRahmenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function draftGehaltRahmenFuer(gameState: Quelle, matchdayId?: string | null): DraftGehaltRahmen {
  const stempel = gameState?.seasonState?.draftGehaltRahmen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_DRAFT_GEHALT_RAHMEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function draftGehaltRahmenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_DRAFT_GEHALT_RAHMEN"] ?? process.env["OLY_DRAFT_GEHALT_RAHMEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Draft-Gehalt-Rahmen? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function draftGehaltRahmenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || draftGehaltRahmenNotbremse()) return false;
  return draftGehaltRahmenFuer(gameState, matchdayId) === "neu";
}
