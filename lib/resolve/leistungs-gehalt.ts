/**
 * REGEL LEISTUNGS-GEHALT (28.12., Vertragspoker Schritt 1; Doku `docs/regeln/forderung-aufschlag.md`, Rechnung `lib/contracts/leistungs-gehalt.ts`).
 *
 * `neu`: Leistungstraeger (Punkte und Saisonrang der abgelaufenen Saison) verlangen bis +30 %, alle anderen entsprechend weniger (Gehaltssumme der Welt gleich);
 * die Spielerakte nennt den Charakter. Gilt fuer Menschen, KI-Klubs und Ausland.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleLeistungsGehaltNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort
 * und schalten NIE von `alt` auf `neu`. Rueckweg `OLY_LEISTUNGS_GEHALT=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.leistungsGehaltRegel`); jede Rechenstelle fragt `leistungsGehaltAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LeistungsGehalt = "alt" | "neu";

export type LeistungsGehaltWechsel = RegelWechsel<LeistungsGehalt>;

/** `ursprung: "neu"` = das Spiel wurde als Leistungsgehalt-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LeistungsGehaltStempel = RegelStempel<LeistungsGehalt> & { ursprung?: "neu" };

export const LEISTUNGS_GEHALT_VORGABE: LeistungsGehalt = "neu";

const kern = definiereRegelStempel<LeistungsGehalt>({
  feld: "leistungsGehaltRegel",
  envName: "OLY_LEISTUNGS_GEHALT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LEISTUNGS_GEHALT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const leistungsGehaltRegelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { leistungsGehaltRegel?: LeistungsGehaltStempel | null } | null };

/** Wurde dieses Spiel als Leistungsgehalt-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLeistungsGehaltSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.leistungsGehaltRegel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Leistungsgehalt-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): LeistungsGehalt {
  return istLeistungsGehaltSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function leistungsGehaltRegelStempelNachLaden(gameState: Quelle, schalter?: LeistungsGehalt): LeistungsGehaltStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<LeistungsGehalt> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LeistungsGehaltStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).leistungsGehaltRegel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, leistungsGehaltRegel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.leistungsGehaltRegel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLeistungsGehalt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, leistungsGehaltRegelStempelNachLaden(gameState as Quelle), istLeistungsGehaltSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLeistungsGehaltNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.leistungsGehaltRegel) && !istLeistungsGehaltSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function leistungsGehaltFuer(gameState: Quelle, matchdayId?: string | null): LeistungsGehalt {
  const stempel = gameState?.seasonState?.leistungsGehaltRegel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_LEISTUNGS_GEHALT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function leistungsGehaltNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_LEISTUNGS_GEHALT"] ?? process.env["OLY_LEISTUNGS_GEHALT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Verlangen Leistungstraeger mehr (und zeigt die Akte den Charakter)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function leistungsGehaltAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || leistungsGehaltNotbremse()) return false;
  return leistungsGehaltFuer(gameState, matchdayId) === "neu";
}
