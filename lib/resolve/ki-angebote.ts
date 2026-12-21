/**
 * REGEL KI_ANGEBOTE (21.12., Doku `docs/regeln/ki-angebote.md`, Modul `lib/ai/ki-angebote.ts`).
 *
 * Anlass, Chris 21.12.: Spieler sollen direkt von Team zu Team wechseln. Im Ein-Saison-Test (Messweg) liefen alle KI-Wechsel ueber den freien Markt (Team gibt ab, ein anderes kauft dort),
 * der Verhandlungszaehler stand bei 0: die Gebote der KI-Teams (`seasonState.kiGebote`, KB1a/KB1b) wurden gerechnet, aber nie gebucht (V3 des Angebots-Vorgangs fehlte).
 *
 *   "neu"  im Fenster-Abschluss legt jedes KI-Team aus seinen Geboten echte Angebote an (Vorgang `seasonState.angebote`, anbieterart "ki"); die Verkaeufer-KI antwortet, Menschen im Postfach;
 *          eine Gegenforderung beantwortet die KI als Kaeufer selbst (annehmen bis zur eigenen Zahlungsbereitschaft); ausgefuehrt im offenen Fenster wie jedes Angebot
 *   "alt"  die Gebote bleiben ein Stand ohne Buchung (wie vor dem 21.12.), eine Gegenforderung an einen KI-Kaeufer verfaellt
 *
 * NUR NEUE SPIELE (Messregel: Wirkung auf Kassen, Kader und Umschlag ist nur im Rechenmodell geschaetzt): nur der Weg „neues Spiel“ (`stempleKiAngeboteNeuesSpiel`) stempelt `neu`; Laden,
 * Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`. Rueckweg `OLY_KI_ANGEBOTE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`
 * (sofort fuer jeden Spielstand). Wirkt nur zusammen mit `angebotVorgang` und `kaeuferGebot`. Abfrage nur `kiAngeboteAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiAngebote = "alt" | "neu";

export type KiAngeboteWechsel = RegelWechsel<KiAngebote>;

/** `ursprung: "neu"` = das Spiel wurde als KI-Angebote-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiAngeboteStempel = RegelStempel<KiAngebote> & { ursprung?: "neu" };

export const KI_ANGEBOTE_VORGABE: KiAngebote = "neu";

const kern = definiereRegelStempel<KiAngebote>({
  feld: "kiAngebote",
  envName: "OLY_KI_ANGEBOTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_ANGEBOTE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiAngeboteSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiAngebote?: KiAngeboteStempel | null } | null };

/** Wurde dieses Spiel als KI-Angebote-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiAngeboteSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiAngebote?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als KI-Angebote-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiAngebote {
  return istKiAngeboteSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiAngeboteStempelNachLaden(gameState: Quelle, schalter?: KiAngebote): KiAngeboteStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiAngebote> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiAngeboteStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiAngebote;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiAngebote: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiAngebote`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiAngebote<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiAngeboteStempelNachLaden(gameState as Quelle), istKiAngeboteSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiAngeboteNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiAngebote) && !istKiAngeboteSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiAngeboteFuer(gameState: Quelle, matchdayId?: string | null): KiAngebote {
  const stempel = gameState?.seasonState?.kiAngebote;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_ANGEBOTE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiAngeboteNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_ANGEBOTE"] ?? process.env["OLY_KI_ANGEBOTE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die KI-Angebote? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiAngeboteAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiAngeboteNotbremse()) return false;
  return kiAngeboteFuer(gameState, matchdayId) === "neu";
}
