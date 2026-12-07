/**
 * REGEL TRANSFER_BILANZ (07.12.): der Vorstand bewertet die Neuzugaenge der Saison zur Halbzeit (nach Spieltag 10) und am
 * Saisonende (nach Spieltag 20) und gibt seinem Vertrauen dafuer eine kleine Wirkung.
 *
 * ANLASS, Chris am 07.12.: „kennst du das spiel football executive 27? [...] nach der Saisonhaelfte wenn ein neuer transfer im
 * team is dieser quasi bewertet wird und gezeigt wird [...] ne bewertung vom vorstand vom Transfer quasi“. Freigabe 07.12.:
 * „bau das, 1 ja 2 ja schon buchen 3 ja 4 ja 5 ja“. Doku: docs/design/transfer-bilanz-bau-07-12.md.
 *
 * WAS DER STEMPEL SCHALTET: nur die WIRKUNG AUFS VERTRAUEN (Halbzeit ±0,15, Saisonsumme ±0,30). Die Bilanz selbst (Rechnung,
 * Ablage im Spielstand, Anzeige, Meldung) laeuft unabhaengig davon, damit ein laufender Spielstand sie schon in der laufenden
 * Saison SEHEN kann. Ausser bei der Notbremse: `aus-sofort` rechnet, bucht und zeigt nichts mehr.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.transferBilanzRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel: ab Saison 1 (die Wirkung bleibt in Saison 1 trotzdem 0, der Draft
 * zaehlt nur fuer die Anzeige). Laufender Spielstand: ERST AB DEM NAECHSTEN SAISONWECHSEL (`neuErstAbSaisonwechsel`).
 *
 * SCHALTER `OLY_TRANSFER_BILANZ` (nur Server, compose + `deploy/hetzner/.env`):
 *   nicht gesetzt | "neu" | "an"      Wirkung aufs Vertrauen (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag KEINE Wirkung mehr (Bilanz bleibt als Anzeige; eine schon gebuchte
 *                                   Halbzeit-Wirkung faellt dann mit dem Ende-Urteil ohne Wirkung wieder weg)
 *   "aus-sofort"                      NOTBREMSE: keine Bilanz, keine Buchung, keine Anzeige, ab dem naechsten Buchen
 * Jeder Rechenweg fragt `transferBilanzWirktFuer(gameState, matchdayId)`, nie die Variable.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TransferBilanzRegel = "alt" | "neu";

export type TransferBilanzRegelWechsel = RegelWechsel<TransferBilanzRegel>;

export type TransferBilanzRegelStempel = RegelStempel<TransferBilanzRegel>;

export const TRANSFER_BILANZ_REGEL_VORGABE: TransferBilanzRegel = "neu";

const kern = definiereRegelStempel<TransferBilanzRegel>({
  feld: "transferBilanzRegel",
  envName: "OLY_TRANSFER_BILANZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRANSFER_BILANZ_REGEL_VORGABE,
  neuErstAbSaisonwechsel: true,
  // Die Bilanz liest nur Ergebnisse und Kader: sie gilt in jedem Spielmodus.
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const transferBilanzRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function transferBilanzRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: TransferBilanzRegel = transferBilanzRegelSchalter()): TransferBilanzRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.transferBilanzRegel`. Rein und idempotent. */
export function stempleTransferBilanzRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function transferBilanzRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TransferBilanzRegel {
  return kern.fuer(gameState, matchdayId);
}

/**
 * NOTBREMSE `OLY_TRANSFER_BILANZ=aus-sofort`: wie `OLY_PP_TAGESANKER=aus-sofort` die einzige Stelle, die den Prozess fragt
 * (Kommentar der Vorlage: Notbremse, kein Normalbetrieb). Wirkt ab dem naechsten Buchen; gebuchte Bilanzen bleiben im Spielstand.
 */
export function transferBilanzNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_TRANSFER_BILANZ"] ?? process.env["OLY_TRANSFER_BILANZ"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Wird die Bilanz gerechnet, abgelegt und gezeigt? Ja, ausser bei der Notbremse. */
export function transferBilanzLaeuft(gameState?: RegelStempelQuelle): boolean {
  void gameState; // die Frage haengt heute nur an der Notbremse; der Spielstand steht fuer kuenftige Stempel schon im Aufruf
  return !transferBilanzNotbremse();
}

function saisonNummer(gameState: RegelStempelQuelle): number | null {
  const id = gameState?.season?.id ?? gameState?.seasonState?.seasonId ?? "";
  const n = Number(/season-(\d+)/i.exec(id)?.[1]);
  return Number.isFinite(n) ? n : null;
}

/**
 * Wirkt die Bilanz dieser Saison aufs Vertrauen? Stempel „neu" UND keine Notbremse UND nicht Saison 1 (Chris 07.12., Punkt 4:
 * der Draft zaehlt als Transferphase „anzeigen ja, Vertrauen nein“). Die Antwort kommt aus dem Spielstand.
 */
export function transferBilanzWirktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (transferBilanzNotbremse()) return false;
  if ((saisonNummer(gameState) ?? 1) <= 1) return false;
  return transferBilanzRegelFuer(gameState, matchdayId) === "neu";
}
