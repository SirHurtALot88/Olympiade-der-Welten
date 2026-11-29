/**
 * KAMPF-REGEL TDM / MINI-DM JE SAISON (28.11., docs/design/kampf-tdm-minidm-28-11.md).
 *
 * Chris 26.11., woertlich: „Team DM kaempft noch nicht richtig genauso wie mini dm -- die spieler sollen sich wie beim basketball
 * dynamisch bewegen und wirklich DIREKT angreifen und kaempfen -- ihre supportive stats die mit rein fliessen sollen dafuer sorgen
 * dass sie mehr oder weniger intelligent ihre gegner waehlen genauso wie ihre persoenlichkeit“.
 *
 * ZWEI REGELN (Motor `KZW_KONSTANTE` in public/mockups/battle-mode.engine.js, beide Gefechte TDM und Mini-DM-FFA):
 *   neu  Ort im Protokoll, Laufwege mit Flanke und Abstand, Zielwahl als Abwaegung aus Naehe, Bindung, Klugheit (unterstuetzende
 *        Attribute der Matrix: TDM Intelligence/Awareness, Mini-DM Dexterity/Will) und Persoenlichkeit; Schwachstelle nur auf
 *        wirklich Angeschlagene in der Naehe. Wertung, Kanaele und Rundenpunkte unveraendert.
 *   alt  das Gefecht bis zum 28.11. (Ziel gleichverteilt unter allen lebenden Gegnern, Figuren stehen).
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.kampfRegel`, je Saison), gesetzt beim Anlegen eines Spiels und beim
 * Saisonwechsel (Lade-Migration und Buchung, `stempleKampfRegel`). Host, Chromium-Runner und Node-Motor lesen `kampfRegelFuer()` und
 * reichen sie im Kader-Umschlag als `formatByDisciplineId.kampf` (TDM) bzw. als Event-Option `kampf` (Mini-DM-Pod) an den Motor;
 * derselbe Wert steht im Eingabe-Hash des Vorlaufs und waehlt die PP-/E1-Anker (Variante "kampfAlt").
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (die begonnene Saison rechnet mit der
 * alten Regel zu Ende). SCHALTER `OLY_KAMPF_REGEL` (Server; im Browser `NEXT_PUBLIC_OLY_KAMPF_REGEL`):
 *   nicht gesetzt | "neu" | "an"      neue Regel fuer neue Saisons (Standard)
 *   "alt" | "aus" | "0" | "false"     neue Saisons wieder mit der alten Regel; gestempelte Saisons behalten ihre Regel
 *   "aus-sofort"                      Notbremse: jeder Rechenweg rechnet sofort mit der alten Regel (auch die laufende Saison)
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type KampfRegel = "alt" | "neu";

export type KampfRegelStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  regel: KampfRegel;
};

export const KAMPF_REGEL_VORGABE: KampfRegel = "neu";

/** Die Disziplinen, deren Gefecht die Regel bestimmt. */
export const KAMPF_REGEL_DISZIPLINEN: ReadonlySet<string> = new Set(["tdm", "mini-dm"]);

export type KampfRegelSchalter = KampfRegel | "aus-sofort";

function leseSchalter(wert: string | undefined): KampfRegelSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  return "neu";
}

/** Was der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function kampfRegelSchalter(): KampfRegelSchalter {
  return leseSchalter(process.env.NEXT_PUBLIC_OLY_KAMPF_REGEL) ?? leseSchalter(process.env.OLY_KAMPF_REGEL) ?? KAMPF_REGEL_VORGABE;
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { kampfRegel?: KampfRegelStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): KampfRegelStempel | null {
  const stempel = gameState?.seasonState?.kampfRegel;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || (stempel.regel !== "alt" && stempel.regel !== "neu")) return null;
  return stempel;
}

/**
 * Der Stempel, den der Spielstand traegt: ein gueltiger Stempel bleibt; sonst neue Saison (nichts gewertet) -> die Regel des
 * Schalters; eine schon begonnene Saison ohne Stempel (Spielstand von vor dem 28.11.) rechnet mit der alten Regel zu Ende.
 * Rein; `null` ohne bekannte Saison.
 */
export function kampfRegelStempelNachLaden(gameState: RegelQuelle, schalter: KampfRegelSchalter = kampfRegelSchalter()): KampfRegelStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(gameState);
  if (vorhanden) return vorhanden;
  const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (gebucht || schalter !== "neu") return { seasonId, regel: "alt" };
  return { seasonId, regel: "neu" };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): setzt `seasonState.kampfRegel`.
 * Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleKampfRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = kampfRegelStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { kampfRegel?: KampfRegelStempel | null }).kampfRegel;
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kampfRegel: neu } };
}

/**
 * DIE REGEL DER LAUFENDEN SAISON -- die einzige Abfrage fuer Motor-Umschlag, Mini-DM-Event-Option, Eingabe-Hash, PP-/E1-Anker und
 * Anzeige. Notbremse `aus-sofort`: immer "alt". Ohne Stempel (Rechentests, Spielstand vor der Lade-Migration) dieselbe Regel, die die
 * Lade-Migration setzen wuerde.
 */
// `matchdayId` steht in der Signatur wie bei den Spieltags-Stempeln (gleiche Aufrufstellen); die Regel gilt je Saison.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function kampfRegelFuer(gameState: RegelQuelle, _matchdayId?: string | null): KampfRegel {
  const schalter = kampfRegelSchalter();
  if (schalter === "aus-sofort") return "alt";
  const stempel = gueltigerStempel(gameState) ?? kampfRegelStempelNachLaden(gameState, schalter);
  return stempel?.regel ?? (schalter === "neu" ? "neu" : "alt");
}

/** Anker-Variante der PP-/E1-Anker fuer einen Spieltag dieser Disziplin: "kampfAlt" fuer TDM/Mini-DM mit der alten Regel, sonst keine. */
export function kampfAnkerVariante(gameState: RegelQuelle, disciplineId: string | null | undefined): "kampfAlt" | undefined {
  if (!disciplineId || !KAMPF_REGEL_DISZIPLINEN.has(disciplineId)) return undefined;
  return kampfRegelFuer(gameState) === "alt" ? "kampfAlt" : undefined;
}
