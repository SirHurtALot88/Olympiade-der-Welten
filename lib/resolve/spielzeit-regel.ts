/**
 * SPIELZEIT-REGEL JE SAISON (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md).
 *
 * Chris 30.11.: „Ein Match dauert 3-5 Minuten, Ziel etwa 4 ... Mach mal 4 statt 6 Minuten, sonst sind die Viertel im Basketball auch
 * super lang und man spult doch vor.“ Vier Disziplinen lagen darueber (Messung `docs/design/spieldauer-alle-formate-30-11.md`, k=6):
 * Hockey 484 s, Basketball 358 s, Gewichtheben (Hantel) 442 s, Spurt-Hatz 804 s. Gekuerzt wird der INHALT, nie ueber einen
 * schnelleren Abspielfaktor:
 *   hockey        drei Drittel zu 40 statt 80 Sim-s (01.12., docs/design/hockey-kuerzer-01-12.md): mit dem Paket der Regel (Zweikampf-Schaerfe,
 *                 Spielerwert-Gewichte, Torwart-Basis je Feldgroesse) haelt rho je Spiel 0,81-0,83; nur im Feldspiel der Regel "rollen".
 *   basketball    vier Viertel zu 60 statt 90 Sim-s.
 *   gewichtheben  zwei statt drei Versuche je Uebung (Eroeffnung und Entscheidungsversuch); die Schicht rechnet unberuehrt.
 *   spurt         nur im Format Hatz: eine Zwischenwelle, die alle bis auf vier ausscheidet, dann die Finalwelle der Vier.
 *
 * ZWEI REGELN (Motor `SPIELZEIT_KONSTANTE` in public/mockups/battle-mode.engine.js):
 *   kurz   die gekuerzten Zeiten oben (Standard fuer neue Saisons).
 *   alt    wie bis zum 30.11. (bit-gleich, Fingerabdruck `SPIELZEIT-ALT`).
 *
 * EIN STEMPEL fuer alle vier Disziplinen im Spielstand (`seasonState.spielzeitRegel`, `{ seasonId, regel }`), gesetzt beim Anlegen eines
 * Spiels und beim Saisonwechsel (Lade-Migration und Buchung, `stempleSpielzeitRegel`). Host, Chromium-Runner und Node-Motor lesen
 * `spielzeitRegelFuer()` und reichen die Regel im Kader-Umschlag als `formatByDisciplineId.spielzeit` an den Motor; derselbe Wert steht im
 * Eingabe-Hash des Vorlaufs (nur der vier Disziplinen) und waehlt die PP-/E1-Anker (Variante "spielzeitAlt").
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (die begonnene Saison spielt in der alten
 * Spielzeit zu Ende, gebuchte Spieltage bleiben). SCHALTER (nur Server; im Browser mit `NEXT_PUBLIC_`-Vorsilbe):
 *   OLY_SPIELZEIT
 *     nicht gesetzt | "kurz" | "neu" | "an"      gekuerzte Spielzeit fuer neue Saisons (Standard)
 *     "alt" | "aus" | "0" | "false"              neue Saisons wieder mit der alten Spielzeit; gestempelte Saisons behalten ihre Regel
 *     "aus-sofort"                               Notbremse: jeder Rechenweg rechnet sofort alt (auch die laufende Saison)
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { hockeyRegelFuer } from "@/lib/resolve/hockey-modus";

export type SpielzeitRegel = "alt" | "kurz";
export type SpielzeitSchalter = SpielzeitRegel | "aus-sofort";

export type SpielzeitRegelStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  regel: SpielzeitRegel;
};

export const SPIELZEIT_VORGABE: SpielzeitRegel = "kurz";

/** Die Disziplinen, die die Regel betrifft (Spurt nur im Format Hatz, aber die Regel steht fuer die Disziplin im Umschlag). */
export const SPIELZEIT_DISZIPLINEN: readonly string[] = ["hockey", "basketball", "gewichtheben", "spurt"];

/** Konstanten je Regel -- Spiegel von `SPIELZEIT_KONSTANTE` im Motor (ein Waechter-Test vergleicht beide). */
export const SPIELZEIT_KONSTANTE: Readonly<
  Record<
    SpielzeitRegel,
    { hockeyDauer: number; basketballDauer: number; hebenVersuche: number; hatzZwischenwellen: number; hatzWellenDauer: number; hatzNeuordnung: number }
  >
> = {
  alt: { hockeyDauer: 80, basketballDauer: 90, hebenVersuche: 3, hatzZwischenwellen: 0, hatzWellenDauer: 12, hatzNeuordnung: 3 },
  kurz: { hockeyDauer: 40, basketballDauer: 60, hebenVersuche: 2, hatzZwischenwellen: 1, hatzWellenDauer: 11, hatzNeuordnung: 2.5 },
};

export function istSpielzeitDisziplin(d: string | null | undefined): boolean {
  return d === "hockey" || d === "basketball" || d === "gewichtheben" || d === "spurt";
}

function leseSchalter(wert: string | undefined): SpielzeitSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  return "kurz";
}

/** Was der Schalter verlangt. Browser-Variante zuerst, dann Server (die `NEXT_PUBLIC_`-Variable steht woertlich da, wegen Next.js). */
export function spielzeitSchalter(): SpielzeitSchalter {
  return leseSchalter(process.env.NEXT_PUBLIC_OLY_SPIELZEIT) ?? leseSchalter(process.env.OLY_SPIELZEIT) ?? SPIELZEIT_VORGABE;
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { spielzeitRegel?: SpielzeitRegelStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): SpielzeitRegelStempel | null {
  const stempel = gameState?.seasonState?.spielzeitRegel;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || (stempel.regel !== "alt" && stempel.regel !== "kurz")) return null;
  return stempel;
}

/**
 * Der Stempel, den der Spielstand traegt: ein gueltiger Stempel bleibt; sonst neue Saison (nichts gewertet) -> die Regel des Schalters;
 * eine schon begonnene Saison ohne Stempel (Spielstand von vor dem 30.11.) spielt in der alten Spielzeit zu Ende. Rein; `null` ohne Saison.
 */
export function spielzeitStempelNachLaden(gameState: RegelQuelle, schalter: SpielzeitSchalter = spielzeitSchalter()): SpielzeitRegelStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(gameState);
  if (vorhanden) return vorhanden;
  const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (gebucht || schalter !== "kurz") return { seasonId, regel: "alt" };
  return { seasonId, regel: "kurz" };
}

type StempelbarerSpielstand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts). Rein und idempotent; gibt dasselbe Objekt
 * zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleSpielzeitRegel<T extends StempelbarerSpielstand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = spielzeitStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { spielzeitRegel?: SpielzeitRegelStempel | null }).spielzeitRegel;
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, spielzeitRegel: neu } };
}

/**
 * DIE SPIELZEIT-REGEL DER LAUFENDEN SAISON -- die einzige Abfrage fuer Motor-Umschlag, Eingabe-Hash, PP-/E1-Anker und Anzeige.
 * Notbremse `aus-sofort`: immer "alt". Ohne Stempel (Rechentests, Spielstand vor der Lade-Migration) dieselbe Regel, die die Lade-Migration
 * setzen wuerde. `matchdayId` steht in der Signatur wie bei den Spieltags-Stempeln; die Regel gilt je Saison.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function spielzeitRegelFuer(gameState: RegelQuelle, _matchdayId?: string | null): SpielzeitRegel {
  const schalter = spielzeitSchalter();
  if (schalter === "aus-sofort") return "alt";
  const gueltig = gueltigerStempel(gameState);
  if (gueltig) return gueltig.regel;
  // Nur Battle-Spielstaende tragen den Stempel; ohne Stempel darf die Ableitung dort nicht an den gebuchten Spieltagen haengen (sonst kippte
  // die Regel mitten im Spieltag und mit ihr der Arena-Eingabe-Hash, tests/arena-fluss-training-buchungsweg.test.ts). Ausserhalb von Battle
  // gilt allein der Schalter.
  const scenario = (gameState as { scenarioMeta?: { gameMode?: string | null } | null } | null | undefined)?.scenarioMeta;
  if (scenario?.gameMode !== "battle") return schalter === "kurz" ? "kurz" : "alt";
  return spielzeitStempelNachLaden(gameState, schalter)?.regel ?? (schalter === "kurz" ? "kurz" : "alt");
}

/** Umschlag-Teil fuer eine Disziplin (`{ spielzeit: "kurz" }`); `undefined` fuer jede andere Disziplin. */
export function spielzeitUmschlag(
  gameState: RegelQuelle,
  matchdayId: string | null | undefined,
  disziplin: string | null | undefined,
): { spielzeit: SpielzeitRegel } | undefined {
  if (!istSpielzeitDisziplin(disziplin)) return undefined;
  return { spielzeit: spielzeitRegelFuer(gameState, matchdayId) };
}

/** Umschlag-Teil fuer den Host "alle". */
export function spielzeitUmschlagAlle(gameState: RegelQuelle, matchdayId: string | null | undefined): { spielzeit: SpielzeitRegel } {
  return { spielzeit: spielzeitRegelFuer(gameState, matchdayId) };
}

/**
 * Anker-Variante der PP-/E1-Anker fuer einen Spieltag dieser Disziplin: "spielzeitAlt" fuer die alte Spielzeit (Basketball, Gewichtheben,
 * Hockey; Spurt-Hatz wertet nach Rang und braucht keine eigenen Anker). HOCKEY (01.12., docs/design/hockey-kuerzer-01-12.md): nur das
 * Feldspiel der Regel "rollen" haengt an der Spielzeit (Drittel 40 Sim-s und das Paket der Regel "kurz"); Torwart-alt, Rollen-alt und der
 * Shootout spielen in jeder Spielzeit wie bisher und behalten ihre eigenen Anker.
 */
export function spielzeitAnkerVariante(
  gameState: RegelQuelle,
  disciplineId: string | null | undefined,
  matchdayId?: string | null,
): "spielzeitAlt" | undefined {
  if (disciplineId === "hockey") {
    if (hockeyRegelFuer(gameState as Parameters<typeof hockeyRegelFuer>[0], matchdayId) !== "rollen") return undefined;
    return spielzeitRegelFuer(gameState, matchdayId) === "alt" ? "spielzeitAlt" : undefined;
  }
  if (disciplineId !== "basketball" && disciplineId !== "gewichtheben") return undefined;
  return spielzeitRegelFuer(gameState) === "alt" ? "spielzeitAlt" : undefined;
}
