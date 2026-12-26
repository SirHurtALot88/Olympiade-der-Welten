/**
 * REGEL SAISON_KALENDER (26.12., Gesamtkonzept Etappe 1, Paket P2; Kalender selbst in `lib/season/saison-kalender.ts`).
 *
 * Chris (26.12.): „Ein Kalender in Wochen statt Tag für Tag? Ja, in Wochen“, „Preseason, Winterpause und Postseason mit je drei
 * Wochen? Ja, je drei Wochen“, „Soll Etappe 1 schon in deinem jetzigen Spiel gelten? Nein, nur in neuen Spielen“.
 *
 * EIN GEMEINSAMER STEMPEL für die ganze Etappe 1: jedes Paket (Halte, Karten, Arenabote, Truhen, Bildschirme) fragt diesen.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `platzLeistung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und
 * Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_SAISON_KALENDER=alt` (ab dem nächsten gewerteten Spieltag).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SaisonKalenderRegel = "alt" | "neu";

export type SaisonKalenderWechsel = RegelWechsel<SaisonKalenderRegel>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type SaisonKalenderStempel = RegelStempel<SaisonKalenderRegel> & { ursprung?: "neu" };

export const SAISON_KALENDER_VORGABE: SaisonKalenderRegel = "neu";

const kern = definiereRegelStempel<SaisonKalenderRegel>({
  feld: "saisonKalender",
  envName: "OLY_SAISON_KALENDER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SAISON_KALENDER_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const saisonKalenderSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { saisonKalender?: SaisonKalenderStempel | null } | null };

function istKalenderSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.saisonKalender?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SaisonKalenderRegel {
  return istKalenderSpiel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SaisonKalenderRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SaisonKalenderStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).saisonKalender;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, saisonKalender: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stempleSaisonKalender<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istKalenderSpiel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSaisonKalenderNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.saisonKalender) && !istKalenderSpiel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function saisonKalenderFuer(gameState: Quelle, matchdayId?: string | null): SaisonKalenderRegel {
  const stempel = gameState?.seasonState?.saisonKalender;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
