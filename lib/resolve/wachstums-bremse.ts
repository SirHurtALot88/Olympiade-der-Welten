/**
 * REGEL WACHSTUMS_BREMSE (22.12., Doku `docs/regeln/wachstums-bremse.md`, Zahlen `WACHSTUMS_KURVE` in `lib/training/wachstums-kurve.ts`).
 *
 * Anlass, Chris 22.12.: „Spielerwachstum staerker bremsen, ja.“ Messlauf 7: ein Viertel der Spieler legt je Saison mehr als 30 Attributpunkte zu (die Juengsten im Schnitt +36 bis +41).
 *
 *   "neu"  Die weiche Saisonbremse kommt aus der Wachstumskurve (Ziel-Zuwachs je Alter, Grundschnitt und Talent; Schnitt der Attribute laeuft unter 80 aus),
 *          fuer Kader und Spieler ohne Kader gleich; Wiedergeborene starten bei 58 bis 63 % ihres Grundschnitts aus der Datenbank (`KARRIERE_ZAHLEN.wachstumsBremse`). Kein Deckel.
 *   "alt"  Bremse und Wiedergeburt wie in "neu8"
 *
 * Der Wiedergeburts-Start ist EINZELN umstellbar (er aendert einen Wert von Chris vom 21.12.): `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel
 * (Start wieder 62 bis 80 % vom Potenzial, die Bremse bleibt). Wie oben: nur beim Stempeln gelesen, nie von `alt` zurueck.
 *
 * NUR NEUE SPIELE und nur mit `entwicklungsRegel` "neu8" (Messregel: die Wirkung ist nur im Rechenmodell geschaetzt): nur der Weg „neues Spiel“ (`stempleWachstumsBremseNeuesSpiel`) stempelt `neu`;
 * Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`. Rueckweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `wachstumsBremseAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { attributSkalaFaktorFuer, schnittAufEchteSkala, schnittAufSpielSkala } from "@/lib/resolve/attribut-skala";
import { WACHSTUMS_QUELLEN, haerteWirkung, reinerSchnitt, wachstumsZiel, type WachstumsZiel } from "@/lib/training/wachstums-kurve";
import { trainingsHaerteAktivFuer } from "@/lib/resolve/trainings-haerte";
import { wachstumsFormelAktivFuer } from "@/lib/resolve/wachstums-formel";
import { WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { einsatzQuote } from "@/lib/training/entwicklung-alter";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WachstumsBremse = "alt" | "neu";

export type WachstumsBremseWechsel = RegelWechsel<WachstumsBremse>;

/** `ursprung: "neu"` = das Spiel wurde als Wachstumsbremse-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type WachstumsBremseStempel = RegelStempel<WachstumsBremse> & { ursprung?: "neu"; wiedergeburt?: "alt" };

export const WACHSTUMS_BREMSE_VORGABE: WachstumsBremse = "neu";

const kern = definiereRegelStempel<WachstumsBremse>({
  feld: "wachstumsBremse",
  envName: "OLY_WACHSTUMS_BREMSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WACHSTUMS_BREMSE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const wachstumsBremseSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { wachstumsBremse?: WachstumsBremseStempel | null } | null };

/** Wurde dieses Spiel als Wachstumsbremse-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istBremseSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.wachstumsBremse?.ursprung === "neu";
}

/** Verlangt der Server den alten Wiedergeburts-Start? Nur beim STEMPELN gelesen. */
function wiedergeburtAltVerlangt(): boolean {
  return ["alt", "aus"].includes((process.env["OLY_WIEDERGEBURT_START"] ?? "").trim().toLowerCase());
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Wachstumsbremse-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): WachstumsBremse {
  return istBremseSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function wachstumsBremseStempelNachLaden(gameState: Quelle, schalter?: WachstumsBremse): WachstumsBremseStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<WachstumsBremse> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const alt = (gameState.seasonState as unknown as { wachstumsBremse?: WachstumsBremseStempel | null }).wachstumsBremse;
  const wiedergeburtAlt = alt?.wiedergeburt === "alt" || (ursprungNeu && wiedergeburtAltVerlangt());
  const neu: WachstumsBremseStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}), ...(wiedergeburtAlt ? { wiedergeburt: "alt" as const } : {}) };
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wachstumsBremse: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.wachstumsBremse`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleWachstumsBremse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, wachstumsBremseStempelNachLaden(gameState as Quelle), istBremseSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleWachstumsBremseNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.wachstumsBremse) && !istBremseSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function wachstumsBremseFuer(gameState: Quelle, matchdayId?: string | null): WachstumsBremse {
  const stempel = gameState?.seasonState?.wachstumsBremse;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_WACHSTUMS_BREMSE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function wachstumsBremseNotbremse(): boolean {
  const roh = (process.env["OLY_WACHSTUMS_BREMSE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Wachstumsbremse? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function wachstumsBremseAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || wachstumsBremseNotbremse()) return false;
  // Nur mit der Entwicklung "neu8" (die Zahlen sind auf ihren Altersabbau und die Entfaltung geeicht).
  if (entwicklungAlterStufeFuer(gameState as unknown as Parameters<typeof entwicklungAlterStufeFuer>[0]) !== "neu8") return false;
  return wachstumsBremseFuer(gameState, matchdayId) === "neu";
}

type BremsSpieler = { playerId: string; alter: number; saisonStart: Partial<Record<string, number>>; quote?: number; haerte?: { modus: "leicht" | "mittel" | "hart"; muede: boolean } };
type BremsQuelle = Quelle & Pick<GameState, "playerBaselines" | "playerLifecycle" | "playerPotential" | "players">;

/** Einsatzquote eines Kaderspielers aus dem Trainingsverlauf der Saison (zu Saisonbeginn das Liga-Mittel). */
function kaderQuote(gameState: BremsQuelle, playerId: string): number {
  const akku = gameState.players?.find((p) => p.id === playerId)?.seasonTrainingAccumulator;
  const verlauf = akku && akku.seasonId === gameState.season?.id ? (akku.verlauf ?? []).filter((e) => e.s === "t" && !e.o) : [];
  return einsatzQuote(verlauf.filter((e) => e.y && Object.keys(e.y).length > 0).length, verlauf.length);
}

/** Grundschnitt der zwoelf Attribute aus der Datenbank (`playerBaselines`, ungestreckt); `null` ohne vollen Bogen. */
export function grundSchnittFuer(gameState: BremsQuelle, playerId: string): number | null {
  const grund = gameState.playerBaselines?.find((b) => b.playerId === playerId)?.attributes;
  return grund ? reinerSchnitt(grund as never) : null;
}

/** Anteil und Tempo der Saison aus der Wachstumskurve; `undefined` ohne Regel oder Grundwerte (dann gilt die neu8-Bremse). */
export function wachstumsZielFuer(gameState: BremsQuelle | null | undefined, spieler: BremsSpieler, matchdayId?: string | null): WachstumsZiel | undefined {
  if (!wachstumsBremseAktivFuer(gameState, matchdayId)) return undefined;
  const nurTempo = wachstumsFormelAktivFuer(gameState!, matchdayId ?? null) ? WACHSTUMS_FORMEL.tempoStaerke : undefined;
  const grund = grundSchnittFuer(gameState!, spieler.playerId) ?? (nurTempo != null ? 0 : null);
  if (grund == null) return undefined;
  const quote = spieler.quote ?? kaderQuote(gameState!, spieler.playerId);
  return wachstumsZiel({
    // Kurve, Grundwerte und Grenze 80 rechnen in echten Werten (Datenbank-Skala); gestreckte Attribute werden vorher zurueckgerechnet.
    schnitt: schnittAufEchteSkala(gameState as never, reinerSchnitt(spieler.saisonStart as never)),
    alter: spieler.alter,
    grund,
    talent: gameState!.playerLifecycle?.find((l) => l.playerId === spieler.playerId)?.entwicklung,
    potenzial: gameState!.playerPotential?.find((r) => r.playerId === spieler.playerId)?.hiddenPotentialScore,
    quote,
    haerte: spieler.haerte && trainingsHaerteAktivFuer(gameState, matchdayId) ? haerteWirkung({ ...spieler.haerte, quote }) : undefined,
    skala: attributSkalaFaktorFuer(gameState as never),
    aufSpielSkala: (echt) => schnittAufSpielSkala(gameState as never, echt),
    nurTempo,
  });
}

/** Gilt der Wiedergeburts-Start der Wachstumsbremse (58 bis 63 % des Grundschnitts)? Nur mit ihr und solange der Stempel nicht `wiedergeburt: "alt"` traegt. */
export function wiedergeburtsStartNeuAktivFuer(gameState: Quelle | null | undefined): boolean {
  return wachstumsBremseAktivFuer(gameState) && gameState?.seasonState?.wachstumsBremse?.wiedergeburt !== "alt";
}

/** Gewicht einer Zuwachsquelle im Kader (`WACHSTUMS_QUELLEN`): 1 ohne Regel. */
export function wachstumsQuelleFuer(gameState: Quelle | null | undefined, quelle: "training" | "leistung", matchdayId?: string | null): number {
  return wachstumsBremseAktivFuer(gameState, matchdayId) ? WACHSTUMS_QUELLEN[quelle] : 1;
}
