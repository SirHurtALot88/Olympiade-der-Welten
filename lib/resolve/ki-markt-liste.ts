/**
 * REGEL KI_MARKT_LISTE (22.12., Doku `docs/regeln/ki-markt-liste.md`).
 *
 * Chris 22.12.: „alle KI-Teams, um es kurz zu machen, sollen diese Liste nutzen, um zu signalisieren, ich möchte einen Spieler loswerden. Hat jemand Interesse?“
 *
 *   "neu"  alle 200 Klubs listen mit Grund und (teils) Preisvorstellung; beim Angebot wägt der Klub Verlust und Ersatz gegen den Nutzen ab
 *   "alt"  wie vorher (nur Überzählige und letztes Vertragsjahr unserer 40 Klubs)
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_KI_MARKT_LISTE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiMarktListeAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiMarktListe = "alt" | "neu";

export type KiMarktListeWechsel = RegelWechsel<KiMarktListe>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit KI-Marktliste angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiMarktListeStempel = RegelStempel<KiMarktListe> & { ursprung?: "neu" };

export const KI_MARKT_LISTE_VORGABE: KiMarktListe = "neu";

const kern = definiereRegelStempel<KiMarktListe>({
  feld: "kiMarktListe",
  envName: "OLY_KI_MARKT_LISTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_MARKT_LISTE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiMarktListeSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiMarktListe?: KiMarktListeStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit KI-Marktliste angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiMarktListeSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiMarktListe?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit KI-Marktliste angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiMarktListe {
  return istKiMarktListeSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiMarktListeStempelNachLaden(gameState: Quelle, schalter?: KiMarktListe): KiMarktListeStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiMarktListe> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiMarktListeStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiMarktListe;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiMarktListe: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiMarktListe`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiMarktListe<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiMarktListeStempelNachLaden(gameState as Quelle), istKiMarktListeSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiMarktListeNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiMarktListe) && !istKiMarktListeSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiMarktListeFuer(gameState: Quelle, matchdayId?: string | null): KiMarktListe {
  const stempel = gameState?.seasonState?.kiMarktListe;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_MARKT_LISTE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiMarktListeNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_MARKT_LISTE"] ?? process.env["OLY_KI_MARKT_LISTE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Nutzen alle KI-Klubs die Transferliste nach der neuen Regel? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiMarktListeAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiMarktListeNotbremse()) return false;
  return kiMarktListeFuer(gameState, matchdayId) === "neu";
}
