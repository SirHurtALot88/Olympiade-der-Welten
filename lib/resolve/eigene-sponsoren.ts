/**
 * REGEL EIGENE SPONSOREN (21.12., Doku `docs/regeln/ligageld.md`, Abschnitt "Eigene Sponsoren", Konzept `transferwelt/sponsoren-neu-fable-20-12.md` Abschnitt 3 und 7, Schritt S5).
 *
 * Befund im Mehrsaisons-Test am echten neuen Spiel (21.12.): Die Sponsoren brachten je Klub nur 3,2 C (Liga 1) und 2,3 C (Liga 2) statt der geplanten rund 18 C. Ursache: der
 * "eigene" Topf wird am Stichtag aus Kosten minus uebrige Einnahmen gerechnet (`berechneTopf`: T = F x (Gehaelter + Unterhalt + Zinsen - Plan-Einnahmen)). Mit den neuen Lohnklassen
 * und dem Gehaltsmarkt hat ein frisch gedrafteter Kader von zehn Spielern aber nur etwa 32 C Gehalt (spaeter, nach den Kaeufen, 85 C): der Topf wurde mit 131 C fuer 32 Klubs
 * eingefroren, nach Farb-Toepfen, Treuebonus und Ziel-Reserve blieb ein negativer Hauptsponsor-Topf. Die Sponsoren folgten also dem Gehalt der ersten Stunde, genau die Kopplung
 * "Geld folgt dem Gehalt", die das Ligageld abschaffen soll (Konzept: "eigene Sponsoren haengen an der Marke, nicht an den Gehaeltern").
 *
 * Mit `neu` ist der Topf FEST: `EIGENE_SPONSOREN_JE_KLUB` (54 C je Klub bei Faktor 1, die Eichung des Ligageldes: 36 Ligageld + 18 eigene, "Weltgeld bleibt gleich") x Klubzahl x
 * Welt-Faktor. Kader-Ersatz, Betriebsteil, Bremse, Uebertrag und Liga-Wert-Korrektur entfallen. Verteilung auf die Klubs, Vertragsarten, Sterne, Farb-Partner und Ziel bleiben unveraendert.
 * Gilt nur zusammen mit dem Ligageld (sonst ist der Topf der ganze alte Topf).
 *
 * NUR NEUE SPIELE (wie Ligageld und Lohnklassen): nur der Weg "neues Spiel" (`stempleEigeneSponsorenNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert
 * fort und schalten NIE von `alt` auf `neu`. Rueckweg `OLY_EIGENE_SPONSOREN=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.eigeneSponsoren`); jede Rechenstelle fragt `eigeneSponsorenAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type EigeneSponsoren = "alt" | "neu";

export type EigeneSponsorenWechsel = RegelWechsel<EigeneSponsoren>;

/** `ursprung: "neu"` = das Spiel wurde als Eigene-Sponsoren-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type EigeneSponsorenStempel = RegelStempel<EigeneSponsoren> & { ursprung?: "neu" };

export const EIGENE_SPONSOREN_VORGABE: EigeneSponsoren = "neu";

const kern = definiereRegelStempel<EigeneSponsoren>({
  feld: "eigeneSponsoren",
  envName: "OLY_EIGENE_SPONSOREN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: EIGENE_SPONSOREN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const eigeneSponsorenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { eigeneSponsoren?: EigeneSponsorenStempel | null } | null };

/** Wurde dieses Spiel als Eigene-Sponsoren-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istEigeneSponsorenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.eigeneSponsoren?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Eigene-Sponsoren-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): EigeneSponsoren {
  return istEigeneSponsorenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function eigeneSponsorenStempelNachLaden(gameState: Quelle, schalter?: EigeneSponsoren): EigeneSponsorenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<EigeneSponsoren> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: EigeneSponsorenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).eigeneSponsoren;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, eigeneSponsoren: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.eigeneSponsoren`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleEigeneSponsoren<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, eigeneSponsorenStempelNachLaden(gameState as Quelle), istEigeneSponsorenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleEigeneSponsorenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.eigeneSponsoren) && !istEigeneSponsorenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function eigeneSponsorenFuer(gameState: Quelle, matchdayId?: string | null): EigeneSponsoren {
  const stempel = gameState?.seasonState?.eigeneSponsoren;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_EIGENE_SPONSOREN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function eigeneSponsorenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_EIGENE_SPONSOREN"] ?? process.env["OLY_EIGENE_SPONSOREN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Eigene-Sponsoren? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function eigeneSponsorenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || eigeneSponsorenNotbremse()) return false;
  return eigeneSponsorenFuer(gameState, matchdayId) === "neu";
}
