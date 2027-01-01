/**
 * REGEL EINNAHMEN_FANS (29.12., Doku `docs/regeln/geld-rest.md`, Abschnitt "Fans und Marketing tragen mehr"): ein groesserer Teil der Einnahmen haengt am Klub selbst.
 *
 * Chris 29.12.: "wenn die Gehaelter zu hoch sind, muessten wir eher an sowas drehen wie Sponsoren, Fan- und Marketing-Einnahmen ... weil wenn wir die Quoten verbessern ueber Fans
 * und Marketing ... da hat auch die zweite Liga was davon. Und dann ist auch der Absturz vielleicht nicht so hart."
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `geldVerteilung`). Rueckweg `OLY_EINNAHMEN_FANS=alt`, Notbremse `alt-sofort`. Abfrage nur `einnahmenFansAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { lohnWachstumFaktorFuer } from "@/lib/resolve/lohn-wachstum";
import { marketingWachstumAktivFuer } from "@/lib/resolve/marketing-wachstum";
import { einnahmenFaktorFuer } from "@/lib/resolve/sponsor-regel";

export type EinnahmenFans = "alt" | "neu";

export type EinnahmenFansWechsel = RegelWechsel<EinnahmenFans>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type EinnahmenFansStempel = RegelStempel<EinnahmenFans> & { ursprung?: "neu" };

export const EINNAHMEN_FANS_VORGABE: EinnahmenFans = "neu";

/** DIE STELLSCHRAUBEN DIESER REGEL (alle an einer Stelle). */
export const EINNAHMEN_FANS = {
  /** Tickets, Dauerkarten und Marketing mal diesem Faktor. TV-Geld und fester Sponsor sinken in der Geldregel um dieselbe Summe. */
  ertragFaktor: 1.25, // @stellschraube wirtschaft.fanertrag
  /** Einnahmen je Klub Liga 1 zu Liga 2 (sonst `GELD_REST.schere`). Die EINE Zahl fuer die offene Frage an Chris (1,75 oder 1,5). */
  schere: 1.75, // @stellschraube wirtschaft.fanschere
  /** Vorstandspraemien je Klub, mit denen die Geldregel in SAISON 1 plant (gezahlt wurden 6,2 / 5,5, geplant waren 10 / 9,5). */
  vorstandPraemieSaison1: { 1: 6, 2: 5.5 } as Record<1 | 2, number>,
  /** Aufsteiger bekommen im ersten Jahr mindestens das TV-Geld dieses Anteils der Liga-1-Wertung (0,7 = Rang 14 von 20). */
  aufsteigerRangAnteil: 0.7,
  /** Straftopf: hoechstens so viel C je sparsamem Klub und Saison, der Rest geht zu gleichen Teilen an alle Klubs. */
  apronAusschuettungMax: 8,
} as const;

/** Liga-Faktor der Saison fuer Tickets bzw. Marketing, mit dem Aufschlag der Regel; Marketing dazu mit dem Wachstum der Regel `marketingWachstum`. Buchung, Plan und Anzeige lesen diese eine Funktion. */
export function fanEinnahmenFaktorFuer(gameState: Parameters<typeof einnahmenFaktorFuer>[0], bereich: "arena" | "marketing"): number {
  const quelle = gameState as Parameters<typeof einnahmenFansAktivFuer>[0];
  const wachstum = bereich === "marketing" && marketingWachstumAktivFuer(quelle) ? lohnWachstumFaktorFuer(quelle) : 1;
  return einnahmenFaktorFuer(gameState, bereich) * (einnahmenFansAktivFuer(quelle) ? EINNAHMEN_FANS.ertragFaktor : 1) * wachstum;
}

const kern = definiereRegelStempel<EinnahmenFans>({
  feld: "einnahmenFans",
  envName: "OLY_EINNAHMEN_FANS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: EINNAHMEN_FANS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const einnahmenFansSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { einnahmenFans?: EinnahmenFansStempel | null } | null };

/** Wurde dieses Spiel als Fan-Einnahmen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istEinnahmenFansSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.einnahmenFans?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Fan-Einnahmen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): EinnahmenFans {
  return istEinnahmenFansSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function einnahmenFansStempelNachLaden(gameState: Quelle, schalter?: EinnahmenFans): EinnahmenFansStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<EinnahmenFans> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: EinnahmenFansStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).einnahmenFans;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, einnahmenFans: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.einnahmenFans`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleEinnahmenFans<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, einnahmenFansStempelNachLaden(gameState as Quelle), istEinnahmenFansSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleEinnahmenFansNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.einnahmenFans) && !istEinnahmenFansSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function einnahmenFansFuer(gameState: Quelle, matchdayId?: string | null): EinnahmenFans {
  const stempel = gameState?.seasonState?.einnahmenFans;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_EINNAHMEN_FANS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function einnahmenFansNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_EINNAHMEN_FANS"] ?? process.env["OLY_EINNAHMEN_FANS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function einnahmenFansAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || einnahmenFansNotbremse()) return false;
  return einnahmenFansFuer(gameState, matchdayId) === "neu";
}
