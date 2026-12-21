/**
 * REGEL VORSTAND_REGLER (21.12., Doku `docs/regeln/vorstand-regler.md`, Kern `lib/finance/vorstand-budgetfreigabe.ts`, `lib/finance/vorstand-budget-aktionen.ts`).
 *
 * Anlass, Chris 21.12.: (1) Im Draft wurde doppelt gekürzt (Rücklage-Ziel und dann noch einmal × Freigabe 90 %). Solange der Startdraft läuft, gibt der Vorstand 100 % frei;
 * danach gilt die Vertrauensstufe wie bisher. (2) Umschichten Transfer ↔ Gehalt: 2 C Transfer = 1 C Jahresgehalt (statt 1:1), Anzeige in Gehalt je Saison, ein Bestätigungsknopf
 * („Budget angleichen“) bucht, der Schieber allein nichts; Gehalt → Transfer geht jederzeit, nicht nur im Transferfenster. Gilt für Mensch und KI gleich (`setzeUmschichtung`).
 *
 * NUR NEUE SPIELE (Muster `draftGehaltRahmen`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_VORSTAND_REGLER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `vorstandReglerAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandRegler = "alt" | "neu";

export type VorstandReglerWechsel = RegelWechsel<VorstandRegler>;

/** `ursprung: "neu"` = das Spiel wurde als Vorstand-Regler-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VorstandReglerStempel = RegelStempel<VorstandRegler> & { ursprung?: "neu" };

export const VORSTAND_REGLER_VORGABE: VorstandRegler = "neu";

const kern = definiereRegelStempel<VorstandRegler>({
  feld: "vorstandRegler",
  envName: "OLY_VORSTAND_REGLER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_REGLER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandReglerSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vorstandRegler?: VorstandReglerStempel | null } | null };

/** Wurde dieses Spiel als Vorstand-Regler-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVorstandReglerSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vorstandRegler?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Vorstand-Regler-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VorstandRegler {
  return istVorstandReglerSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vorstandReglerStempelNachLaden(gameState: Quelle, schalter?: VorstandRegler): VorstandReglerStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VorstandRegler> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VorstandReglerStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vorstandRegler;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vorstandRegler: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vorstandRegler`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVorstandRegler<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vorstandReglerStempelNachLaden(gameState as Quelle), istVorstandReglerSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVorstandReglerNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vorstandRegler) && !istVorstandReglerSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vorstandReglerFuer(gameState: Quelle, matchdayId?: string | null): VorstandRegler {
  const stempel = gameState?.seasonState?.vorstandRegler;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VORSTAND_REGLER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vorstandReglerNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VORSTAND_REGLER"] ?? process.env["OLY_VORSTAND_REGLER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Vorstand-Regler-Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vorstandReglerAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vorstandReglerNotbremse()) return false;
  return vorstandReglerFuer(gameState, matchdayId) === "neu";
}
