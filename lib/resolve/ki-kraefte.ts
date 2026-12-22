/**
 * REGEL KI_KRAEFTE (22.12., Doku `docs/regeln/wertung-spieler.md, Abschnitt „KI teilt Kräfte ein“`, Zahlen `lib/ai/ki-kraefte-schonen.ts`).
 *
 * Chris 22.12.: „setzt KI immer auf stärke oder versuchen die auch load management zu betreiben? … KI soll nicht perfekt handeln aber ne möglichkeit soll es sein“.
 *
 *   "neu"  die KI (und delegierte Teams) gibt beim Verteilen auf die Plätze für einen sparsameren Platz eher ein paar Punkte her: je müder der Spieler nach der Erschöpfungs-Vorschau,
 *          je länger die Saison und je sorgfältiger ihr Manager. Und: erst umstellen, dann ersetzen.
 *   "alt"  wie bisher: festes Gewicht 0,25 (ein Stärkepunkt nur für 4 Ausdauer), Tausch gegen die Bank ohne vorheriges Umstellen.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleKiKraefteNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KI_KRAEFTE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiKraefteAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiKraefte = "alt" | "neu";

export type KiKraefteWechsel = RegelWechsel<KiKraefte>;

/** `ursprung: "neu"` = das Spiel wurde als KI-Kraefte-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiKraefteStempel = RegelStempel<KiKraefte> & { ursprung?: "neu" };

export const KI_KRAEFTE_VORGABE: KiKraefte = "neu";

const kern = definiereRegelStempel<KiKraefte>({
  feld: "kiKraefte",
  envName: "OLY_KI_KRAEFTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_KRAEFTE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiKraefteSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiKraefte?: KiKraefteStempel | null } | null };

/** Wurde dieses Spiel als KI-Kraefte-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiKraefteSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiKraefte?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als KI-Kraefte-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiKraefte {
  return istKiKraefteSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiKraefteStempelNachLaden(gameState: Quelle, schalter?: KiKraefte): KiKraefteStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiKraefte> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiKraefteStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiKraefte;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiKraefte: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiKraefte`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiKraefte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiKraefteStempelNachLaden(gameState as Quelle), istKiKraefteSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiKraefteNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiKraefte) && !istKiKraefteSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiKraefteFuer(gameState: Quelle, matchdayId?: string | null): KiKraefte {
  const stempel = gameState?.seasonState?.kiKraefte;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_KRAEFTE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiKraefteNotbremse(): boolean {
  const roh = (process.env["OLY_KI_KRAEFTE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Kraefte-Einteilung der KI? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiKraefteAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiKraefteNotbremse()) return false;
  return kiKraefteFuer(gameState, matchdayId) === "neu";
}
