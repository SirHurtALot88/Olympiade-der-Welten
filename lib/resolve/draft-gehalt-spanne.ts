/**
 * REGEL DRAFT_GEHALT_SPANNE (23.12., Doku `docs/regeln/scouting-rest-duell.md` Abschnitt 3).
 *
 * Anlass, Chris 23.12.: „hatten wir nicht gesagt, auch beim Draft, dass zumindest Gehalt und Marktwert ein bisschen verschleiert sind? Jetzt vielleicht
 * nicht so krass wie im normalen Spiel, aber da haben wir es ja auch verschleiert.“ Die Ablöse stand im Startdraft schon als Spanne, das Gehalt exakt
 * und verriet damit Marktwert und Stärke.
 *
 * `neu`: solange der Startdraft offen ist, zeigen Spieler ohne Verein ihr Gehalt als Spanne (schmaler als im laufenden Spiel); nach dem Pick genau.
 * Reine Anzeige: Sperren und Buchung rechnen mit dem echten Gehalt. Die Anzeige steht in `lib/draft/draft-gehalt-anzeige.ts`.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_DRAFT_GEHALT_SPANNE=alt`. Abfrage nur `draftGehaltSpanneAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftGehaltSpanne = "alt" | "neu";

export type DraftGehaltSpanneWechsel = RegelWechsel<DraftGehaltSpanne>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type DraftGehaltSpanneStempel = RegelStempel<DraftGehaltSpanne> & { ursprung?: "neu" };

export const DRAFT_GEHALT_SPANNE_VORGABE: DraftGehaltSpanne = "neu";

const kern = definiereRegelStempel<DraftGehaltSpanne>({
  feld: "draftGehaltSpanne",
  envName: "OLY_DRAFT_GEHALT_SPANNE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_GEHALT_SPANNE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftGehaltSpanneSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftGehaltSpanne?: DraftGehaltSpanneStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istDraftGehaltSpanneSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.draftGehaltSpanne?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): DraftGehaltSpanne {
  return istDraftGehaltSpanneSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function draftGehaltSpanneStempelNachLaden(gameState: Quelle, schalter?: DraftGehaltSpanne): DraftGehaltSpanneStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DraftGehaltSpanne> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DraftGehaltSpanneStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftGehaltSpanne;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftGehaltSpanne: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.draftGehaltSpanne`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleDraftGehaltSpanne<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, draftGehaltSpanneStempelNachLaden(gameState as Quelle), istDraftGehaltSpanneSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleDraftGehaltSpanneNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.draftGehaltSpanne) && !istDraftGehaltSpanneSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function draftGehaltSpanneFuer(gameState: Quelle, matchdayId?: string | null): DraftGehaltSpanne {
  const stempel = gameState?.seasonState?.draftGehaltSpanne;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt diese Regel? Ohne Spielstand immer nein. */
export function draftGehaltSpanneAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  return draftGehaltSpanneFuer(gameState, matchdayId) === "neu";
}
