/**
 * REGEL VORSTAND GEHALT NACH EINNAHMEN (21.12.; Doku `docs/regeln/vorstand-gehalt-basis.md`).
 *
 * Chris 21.12.: Der Vorstand gab im Mehrsaisons-Test zu viel Gehalt frei (Liga 1, Saison 3: 138 Gehalt bei 124 Einnahmen; Sponsor plus TV-Geld nur 65). Ursache: die Basis des Gehaltstopfs
 * war max(erwarteter Sponsor, Zielgehalt), das Zielgehalt kommt aus der schon gezahlten Gehaltssumme (ein Kreis), TV-Geld, Tickets und Marketing zaehlten nicht. Mit `neu` rechnet
 * `lib/finance/gehalt-nach-einnahmen.ts` die Basis aus den nachhaltigen Einnahmen (Ligageld, Sponsor-Garantie, Tickets, Marketing, Medaillen); das Zielgehalt darf sie nur um
 * eine kleine Toleranz heben, und der Rahmen "Stars" ist eine harte Sperre auf 110 % der Einnahmen (80 Einnahmen: hoechstens 88 Gehalt).
 *
 * NUR NEUE SPIELE (wie Ligageld und eigene Sponsoren): nur der Weg "neues Spiel" (`stempleVorstandGehaltBasisNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den
 * Wert fort und schalten NIE von `alt` auf `neu`. Rueckweg `OLY_VORSTAND_GEHALT_BASIS=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.vorstandGehaltBasis`); jede Rechenstelle fragt `vorstandGehaltBasisAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandGehaltBasis = "alt" | "neu";

export type VorstandGehaltBasisWechsel = RegelWechsel<VorstandGehaltBasis>;

/** `ursprung: "neu"` = das Spiel wurde als Gehalt-nach-Einnahmen-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VorstandGehaltBasisStempel = RegelStempel<VorstandGehaltBasis> & {
  ursprung?: "neu";
  /** DYNAMISCHE GEHALTSQUOTE (21.12., `lib/finance/vorstand-quote-dynamisch.ts`): nur Spiele, die damit angelegt wurden; sie wandert mit jedem Stempel in die naechste Saison. */
  quote?: "dynamisch";
};

export const VORSTAND_GEHALT_BASIS_VORGABE: VorstandGehaltBasis = "neu";

const kern = definiereRegelStempel<VorstandGehaltBasis>({
  feld: "vorstandGehaltBasis",
  envName: "OLY_VORSTAND_GEHALT_BASIS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_GEHALT_BASIS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandGehaltBasisSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vorstandGehaltBasis?: VorstandGehaltBasisStempel | null } | null };

/** Wurde dieses Spiel als Gehalt-nach-Einnahmen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVorstandGehaltBasisSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vorstandGehaltBasis?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Gehalt-nach-Einnahmen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VorstandGehaltBasis {
  return istVorstandGehaltBasisSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vorstandGehaltBasisStempelNachLaden(gameState: Quelle, schalter?: VorstandGehaltBasis): VorstandGehaltBasisStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

/** Traegt dieses Spiel die Marke der dynamischen Gehaltsquote? (Marke, nicht Schalter: ein Spiel ohne Marke bleibt bei der festen Quote.) */
function traegtQuoteMarke(gameState: Quelle): boolean {
  return gameState?.seasonState?.vorstandGehaltBasis?.quote === "dynamisch";
}

/** Schalter `OLY_VORSTAND_QUOTE`: `alt` legt NEUE Spiele ohne die dynamische Quote an (Rueckweg), alles andere mit. */
export function vorstandQuoteSchalterDynamisch(): boolean {
  const roh = (process.env["OLY_VORSTAND_QUOTE"] ?? "").trim().toLowerCase();
  return !(roh === "alt" || roh === "aus" || roh === "alt-sofort" || roh === "aus-sofort");
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VorstandGehaltBasis> | null, ursprungNeu: boolean, quoteMarke = false): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VorstandGehaltBasisStempel = ursprungNeu ? { ...stempel, ursprung: "neu", ...(quoteMarke ? { quote: "dynamisch" as const } : {}) } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vorstandGehaltBasis;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vorstandGehaltBasis: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vorstandGehaltBasis`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVorstandGehaltBasis<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vorstandGehaltBasisStempelNachLaden(gameState as Quelle), istVorstandGehaltBasisSpiel(gameState as Quelle), traegtQuoteMarke(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVorstandGehaltBasisNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vorstandGehaltBasis) && !istVorstandGehaltBasisSpiel(gameState as Quelle);
  const neuesSpiel = !schonAlt && kern.schalter() === "neu";
  // Marke bleibt, wenn der Stand sie schon traegt; ein frisches Spiel bekommt sie nur mit dem Schalter (Rueckweg `OLY_VORSTAND_QUOTE=alt`).
  const quoteMarke = neuesSpiel && (traegtQuoteMarke(gameState as Quelle) || vorstandQuoteSchalterDynamisch());
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), neuesSpiel, quoteMarke);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vorstandGehaltBasisFuer(gameState: Quelle, matchdayId?: string | null): VorstandGehaltBasis {
  const stempel = gameState?.seasonState?.vorstandGehaltBasis;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VORSTAND_GEHALT_BASIS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vorstandGehaltBasisNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VORSTAND_GEHALT_BASIS"] ?? process.env["OLY_VORSTAND_GEHALT_BASIS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Gehalt-nach-Einnahmen? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vorstandGehaltBasisAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vorstandGehaltBasisNotbremse()) return false;
  return vorstandGehaltBasisFuer(gameState, matchdayId) === "neu";
}

/** NOTBREMSE `OLY_VORSTAND_QUOTE=alt-sofort`: die dynamische Quote ruht sofort fuer jeden Spielstand (feste Quote nach Vertrauen). */
export function vorstandQuoteNotbremse(): boolean {
  const roh = (process.env["OLY_VORSTAND_QUOTE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die dynamische Gehaltsquote? EINE Frage fuer alle Rechenstellen: Gehalt-nach-Einnahmen aktiv UND das Spiel traegt die Marke UND keine Notbremse. */
export function vorstandQuoteDynamischAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vorstandQuoteNotbremse()) return false;
  return vorstandGehaltBasisAktivFuer(gameState, matchdayId) && traegtQuoteMarke(gameState);
}
