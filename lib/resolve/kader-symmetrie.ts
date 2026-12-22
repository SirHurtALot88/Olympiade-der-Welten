/**
 * REGEL KADER_SYMMETRIE (22.12., Doku `docs/regeln/kader-symmetrie.md`, aufbauend auf `kader-training.ts`).
 *
 * Anlass (Messlauf 22.12., Saison 1, je Spieler nach Alter): Das Alters-Fenster des Kader-Trainings kuerzte nur Training und den POSITIVEN Teil der Leistung. Die negative Leistung
 * (Liga 1 im Mittel -12,5 je Spieler und Saison) und der uebrige Abbau (Grundabbau plus Marktwert-Druck, Liga 1 -8,7) blieben ungekuerzt. Ausland und freie Spieler tragen beides nicht.
 * Folge: Liga 1 -22,7 gegen Ausland +5,4 je Spieler und Saison, in jeder Altersgruppe 3 bis 30 Punkte darunter; das Rechenmodell hatte beides mitgefenstert und -0,5 erwartet.
 *
 *   "neu"  Das Alters-Fenster (`kaderTrainingFaktorFuer`) gilt fuer BEIDE Seiten der Leistung und fuer den uebrigen Abbau: gut spielen bringt etwas, schlecht spielen kostet etwas, beides gleich
 *          gedaempft; Altersabbau und Entfaltung bleiben wie fuer alle. Gemessen/gerechnet: Liga 1 -7,8, Liga 2 +7,9, Ausland +5,4; Weltschnitt etwa +4,9 (Korridor bis +5).
 *   "alt"  wie `kaderTraining` allein (nur der positive Teil im Fenster)
 *
 * NUR NEUE SPIELE (und nur mit aktivem `kaderTraining`): nur der Weg „neues Spiel“ (`stempleKaderSymmetrieNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und
 * schalten nie von `alt` auf `neu`. Rueckweg `OLY_KADER_SYMMETRIE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaderSymmetrieAktivFuer(gameState)`.
 * Gezeigt = gebucht: Buchung (`leistungFuerTag`, `abbauJeSpieltag`), Vorschau und Prognose lesen dieselbe Funktion (`kaderSymmetrieFaktorFuer`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { kaderTrainingAktivFuer, kaderTrainingFaktorFuer } from "@/lib/resolve/kader-training";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaderSymmetrie = "alt" | "neu";

export type KaderSymmetrieWechsel = RegelWechsel<KaderSymmetrie>;

/** `ursprung: "neu"` = das Spiel wurde als Kader-Symmetrie-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaderSymmetrieStempel = RegelStempel<KaderSymmetrie> & { ursprung?: "neu" };

export const KADER_SYMMETRIE_VORGABE: KaderSymmetrie = "neu";

const kern = definiereRegelStempel<KaderSymmetrie>({
  feld: "kaderSymmetrie",
  envName: "OLY_KADER_SYMMETRIE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KADER_SYMMETRIE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaderSymmetrieSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaderSymmetrie?: KaderSymmetrieStempel | null } | null };

function istKaderSymmetrieSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaderSymmetrie?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Kader-Symmetrie-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaderSymmetrie {
  return istKaderSymmetrieSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaderSymmetrieStempelNachLaden(gameState: Quelle, schalter?: KaderSymmetrie): KaderSymmetrieStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaderSymmetrie> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaderSymmetrieStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaderSymmetrie;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaderSymmetrie: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaderSymmetrie`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaderSymmetrie<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaderSymmetrieStempelNachLaden(gameState as Quelle), istKaderSymmetrieSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaderSymmetrieNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaderSymmetrie) && !istKaderSymmetrieSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaderSymmetrieFuer(gameState: Quelle, matchdayId?: string | null): KaderSymmetrie {
  const stempel = gameState?.seasonState?.kaderSymmetrie;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KADER_SYMMETRIE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaderSymmetrieNotbremse(): boolean {
  const roh = (process.env["OLY_KADER_SYMMETRIE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Kader-Symmetrie? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null), ohne aktives `kaderTraining` und bei Notbremse immer alt. */
export function kaderSymmetrieAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaderSymmetrieNotbremse()) return false;
  if (!kaderTrainingAktivFuer(gameState, matchdayId)) return false;
  return kaderSymmetrieFuer(gameState, matchdayId) === "neu";
}

/**
 * Faktor des Alters-Fensters fuer die NEGATIVE Leistung und den uebrigen Abbau eines Spielers: 1 ohne Regel, sonst `kaderTrainingFaktorFuer` (dasselbe Fenster wie fuer Training und positive Leistung).
 * EINE Quelle fuer Buchung, Vorschau und Prognose.
 */
export function kaderSymmetrieFaktorFuer(gameState: Parameters<typeof kaderTrainingFaktorFuer>[0], playerId: string, matchdayId?: string | null): number {
  if (!kaderSymmetrieAktivFuer(gameState, matchdayId)) return 1;
  return kaderTrainingFaktorFuer(gameState, playerId, matchdayId);
}
