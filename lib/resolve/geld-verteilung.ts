/**
 * REGEL GELD_VERTEILUNG (22.12., Doku `docs/regeln/geld-verteilung.md`): Ligageld fairer zwischen Liga 1 und Liga 2, TV-Geld Aurelien etwas niedriger, Gebäude der KI als Luxus.
 *
 * Anlass, Chris 22.12.: „bei den 2 schwachen Ligen die Schere ändern ... 2:1,5“, „wenn TV-Geld für Aurelien generell zu hoch ist ... nochmal 0,1 runter“, „Gebäude sind ja ... so eine Art Luxusgut.
 * Wenn man sein Team versorgt hat, dann kann man das auch machen.“
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `gehaltPuffer`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_GELD_VERTEILUNG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `geldVerteilungAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GeldVerteilung = "alt" | "neu";

export type GeldVerteilungWechsel = RegelWechsel<GeldVerteilung>;

/** `ursprung: "neu"` = das Spiel wurde als Geld-Verteilungs-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type GeldVerteilungStempel = RegelStempel<GeldVerteilung> & { ursprung?: "neu" };

export const GELD_VERTEILUNG_VORGABE: GeldVerteilung = "neu";

/** DIE STELLSCHRAUBEN DIESER REGEL (alle an einer Stelle). */
export const GELD_VERTEILUNG = {
  /**
   * Feste Einnahmen (TV-Geld + eigene Sponsoren) Liga 2 im Verhaeltnis zu Liga 1 (0,5 = 2:1). Die Gesamtsumme je Land bleibt gleich, es wird nur anders verteilt.
   * `OLY` (unsere Liga) 2:1,25, von Chris am 22.12. bestaetigt (Weitergabe des Koordinators). Brumeval und Vesperia 2:1,5 (Chris), Aurelien und Solmara bleiben bei 2:1.
   */
  liga2Anteil: { OLY: 0.625, AUR: 0.5, SOL: 0.5, BRU: 0.75, VES: 0.75 } as Record<"OLY" | "AUR" | "SOL" | "BRU" | "VES", number>, // @stellschraube welt.ligaschere
  /** TV-Vielfaches Aurelien mit der Regel (sonst `AUSLAND_TV_GEBIET.AUR` = 3,3). */
  tvAurelien: 3.2,
  /** KI-Gebaeude als Luxus (`lib/ai/ki-gebaeude-luxus.ts`): so viel bleibt liegen, bevor gebaut wird. */
  bau: {
    /** Kleiner Geldpuffer, den jeder Klub zuerst zur Seite legt (C) ... */
    pufferMin: 25, // @stellschraube bau.puffer
    /** ... mindestens dieser Anteil der Gehaltssumme des Jahres (und nie unter der Ruecklage nach Finanzwert). */
    pufferGehaltAnteil: 0.5,
    /** Ruecklage fuer Verlaengerungen: dieser Anteil der Gehaelter der Vertraege, die am Saisonende auslaufen. */
    verlaengerungAnteil: 0.25,
    /** Unter diesem Kader (mindestens das Team-Minimum) wird gar nicht gebaut. */
    mindestKader: 12,
  },
  /** Ausbaustufe der Auslandsklubs (`lib/schatten/auslands-ausbau.ts`): Geldsenke ohne Wirkung auf Spieler. */
  ausland: {
    /** Vorbild sind unsere Gebaeude ohne Einnahmen; Kosten, Unterhalt und Pflege kommen aus dem Katalog. */
    gebaeude: ["training_center", "recovery_center", "academy", "scouting_office", "analytics_room", "specialist_wing"],
    /** Anteil des Baugelds, der je Saison verbaut wird (wie bei uns die Haelfte des Ueberschusses). */
    jahresAnteil: 0.5, // @stellschraube bau.ausland
  },
} as const;

const kern = definiereRegelStempel<GeldVerteilung>({
  feld: "geldVerteilung",
  envName: "OLY_GELD_VERTEILUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GELD_VERTEILUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const geldVerteilungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { geldVerteilung?: GeldVerteilungStempel | null } | null };

/** Wurde dieses Spiel als Geld-Verteilungs-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istGeldVerteilungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.geldVerteilung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Geld-Verteilungs-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): GeldVerteilung {
  return istGeldVerteilungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function geldVerteilungStempelNachLaden(gameState: Quelle, schalter?: GeldVerteilung): GeldVerteilungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<GeldVerteilung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: GeldVerteilungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).geldVerteilung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, geldVerteilung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.geldVerteilung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleGeldVerteilung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, geldVerteilungStempelNachLaden(gameState as Quelle), istGeldVerteilungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGeldVerteilungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.geldVerteilung) && !istGeldVerteilungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function geldVerteilungFuer(gameState: Quelle, matchdayId?: string | null): GeldVerteilung {
  const stempel = gameState?.seasonState?.geldVerteilung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_GELD_VERTEILUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function geldVerteilungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GELD_VERTEILUNG"] ?? process.env["OLY_GELD_VERTEILUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function geldVerteilungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || geldVerteilungNotbremse()) return false;
  return geldVerteilungFuer(gameState, matchdayId) === "neu";
}
