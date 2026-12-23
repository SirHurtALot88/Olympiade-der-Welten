/**
 * REGEL GEHALT_AUS_KASSE (23.12., Doku `docs/regeln/gehalt-aus-kasse.md`, Rechnung `lib/finance/gehalt-aus-kasse.ts`).
 *
 * Anlass, Chris 23.12.: „Wenn man schon einen Sponsor gepickt hat und weiß, was die Saison rauskommt, dass bis zu 50% von dem Cash-Puffer, nicht die Cash-Reserve,
 * sondern das, was man dann noch zusätzlich an Cash hat, dass man das noch zusätzlich als Gehaltsbudget nutzen darf.“
 *
 * IM CODE NUR NEUE SPIELE (Muster `ursprung`, wie `gehaltPuffer`): nur der Weg „neues Spiel“ stempelt `neu`. Die compose-Datei des Servers setzt `alle`. LAUFENDE SPIELE:
 * `OLY_GEHALT_AUS_KASSE=alle` schaltet auch alte Staende ein, sobald sie geladen werden. Der Stand merkt sich das (`seit`), die Regel bleibt an, auch wenn `alle` wieder
 * aus der `.env` faellt. Das ist gefahrlos, weil die Regel nichts speichert: sie rechnet
 * bei jeder Abfrage neu. Rueckweg `alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `gehaltAusKasseAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { jetztIso } from "@/lib/foundation/jetzt-iso";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GehaltAusKasse = "alt" | "neu";

export type GehaltAusKasseWechsel = RegelWechsel<GehaltAusKasse>;

/** `ursprung: "neu"` = das Spiel wurde mit der Regel angelegt. `seit` = Zeitpunkt des Einschaltens in einem laufenden Spiel: aeltere Vertraege senken nie das Abloesegeld. */
export type GehaltAusKasseStempel = RegelStempel<GehaltAusKasse> & { ursprung?: "neu"; seit?: string };

export const GEHALT_AUS_KASSE_VORGABE: GehaltAusKasse = "neu";

const kern = definiereRegelStempel<GehaltAusKasse>({
  feld: "gehaltAusKasse",
  envName: "OLY_GEHALT_AUS_KASSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEHALT_AUS_KASSE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltAusKasseSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { gehaltAusKasse?: GehaltAusKasseStempel | null } | null };

const rohSchalter = () => (process.env["NEXT_PUBLIC_OLY_GEHALT_AUS_KASSE"] ?? process.env["OLY_GEHALT_AUS_KASSE"] ?? "").trim().toLowerCase();

function istNeuesRegelSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.gehaltAusKasse?.ursprung === "neu";
}

/** Neu mit der Regel angelegt oder spaeter eingeschaltet (`seit`): beides steht im Spielstand. */
function istRegelSpiel(gameState: Quelle): boolean {
  return istNeuesRegelSpiel(gameState) || Boolean(gameState?.seasonState?.gehaltAusKasse?.seit);
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, ausser der Server sagt ausdruecklich `alle`. */
function wirksamerSchalter(gameState: Quelle): GehaltAusKasse {
  return istRegelSpiel(gameState) || rohSchalter() === "alle" ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gehaltAusKasseStempelNachLaden(gameState: Quelle, schalter?: GehaltAusKasse): GehaltAusKasseStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<GehaltAusKasse> | null, ursprungNeu: boolean, jetzt: string = jetztIso()): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).gehaltAusKasse as GehaltAusKasseStempel | null | undefined;
  const nachgeschaltet = !ursprungNeu && stempel.wechsel.some((w) => w.format === "neu");
  const seit = alt?.seit ?? (nachgeschaltet ? jetzt : undefined);
  const neu: GehaltAusKasseStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}), ...(seit ? { seit } : {}) };
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, gehaltAusKasse: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.gehaltAusKasse`. Rein und idempotent. */
export function stempleGehaltAusKasse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, gehaltAusKasseStempelNachLaden(gameState as Quelle), istNeuesRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL: stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGehaltAusKasseNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.gehaltAusKasse) && !istRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: was der Schalter fuer diesen Stand verlangt. */
export function gehaltAusKasseFuer(gameState: Quelle, matchdayId?: string | null): GehaltAusKasse {
  const stempel = gameState?.seasonState?.gehaltAusKasse;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt die Regel? EINE Frage fuer die Rechnung; ohne Spielstand und bei Notbremse immer alt. */
export function gehaltAusKasseAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  const roh = rohSchalter();
  if (!gameState || roh === "alt-sofort" || roh === "aus-sofort") return false;
  return gehaltAusKasseFuer(gameState, matchdayId) === "neu";
}
