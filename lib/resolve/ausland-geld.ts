/**
 * REGEL AUSLAND-GELD = DIESELBEN GELDREGELN WIE UNSERE LIGA (21.12.; Doku `docs/regeln/schatten-welt.md`, Abschnitt „Ausland-Geld“; Review `gehalt-analyse/gesamtreview-21-12.md`, Luecke 3).
 *
 * Chris 21.12.: Das Ausland bekommt keine Sonderregel. Bisher waren die Einnahmen eines Auslandsklubs an die Gehaelter seiner Liga gekoppelt (Topf = Summe der Ligagehaelter + 18 %),
 * Geld bremste dort nie. Mit `neu` gilt wie bei uns: FESTES TV-Geld (Ligageld) je Auslandsliga als Vielfaches unseres Ligagelds nach Reichtum (Aurelien/Solmara hoeher, Brumeval/Vesperia
 * niedriger), Sponsoren und Fans normal (nicht nach Reichtum skaliert), und der Gehaltsrahmen ist 100 % der festen Einnahmen (TV-Geld + eigene Sponsoren), nicht mehr 88 bis 97 % aller
 * Einnahmen. Fans/Marketing sind Puffer und zaehlen nicht zum Rahmen. Wirkt nur mit Welt `ligageld` und Stempel `auslandBuchung` = neu.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleAuslandGeldNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_AUSLAND_GELD=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.auslandGeld`); jede Rechenstelle fragt `auslandGeldAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandGeld = "alt" | "neu";

export type AuslandGeldWechsel = RegelWechsel<AuslandGeld>;

/** `ursprung: "neu"` = das Spiel wurde als Ausland-Geld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandGeldStempel = RegelStempel<AuslandGeld> & { ursprung?: "neu" };

export const AUSLAND_GELD_VORGABE: AuslandGeld = "neu";

const kern = definiereRegelStempel<AuslandGeld>({
  feld: "auslandGeld",
  envName: "OLY_AUSLAND_GELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_GELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandGeldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandGeld?: AuslandGeldStempel | null } | null };

/** Wurde dieses Spiel als Ausland-Geld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandGeldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandGeld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ausland-Geld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandGeld {
  return istAuslandGeldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandGeldStempelNachLaden(gameState: Quelle, schalter?: AuslandGeld): AuslandGeldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandGeld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandGeldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandGeld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandGeld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandGeld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandGeld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandGeldStempelNachLaden(gameState as Quelle), istAuslandGeldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandGeldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandGeld) && !istAuslandGeldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandGeldFuer(gameState: Quelle, matchdayId?: string | null): AuslandGeld {
  const stempel = gameState?.seasonState?.auslandGeld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_GELD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandGeldNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_GELD"] ?? process.env["OLY_AUSLAND_GELD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten im Ausland dieselben Geldregeln wie bei uns? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandGeldAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandGeldNotbremse()) return false;
  return auslandGeldFuer(gameState, matchdayId) === "neu";
}
