/**
 * ZEITFAHREN-STRECKE JE SAISON (28.11., docs/design/zeitfahren-laenger-28-11.md).
 *
 * Chris 27.11., woertlich: „beim time trial koennten die strecken noch was laenger werden und die zeitabstaende wo die spieler starten
 * damit man mehr fokus auf einzelne hat“.
 *
 * ZWEI REGELN (Motor `ZF_STRECKE_KONSTANTE` in public/mockups/battle-mode.engine.js):
 *   lang  die Strecke ist um 40 % laenger (dasselbe Hoehenprofil, jede Zone mitgestreckt) und die Fahrer starten im Abstand 3,0 Sim-s statt
 *         0,8 (bis 29.11.: 2,6; geaendert, bevor ein Spielstand den Stempel trug) -- auf der Kamera meist nur ein, hoechstens zwei Fahrer. Die Mechanik rechnet je Meter wie vorher (Antritt, Puste), die
 *         Wertung (Punktesumme aus Rang und relativer Marge) haengt nicht an der Laufzeit-Skala; der Startabstand bewegt nur die
 *         Tick-Quantisierung am Startgatter. Deshalb ist es trotzdem eine Wertungsaenderung und steht im Spielstand.
 *   alt   Strecke und Startabstand bis zum 28.11. (bit-gleich, Fingerabdruck `ZEITFAHREN-STRECKE-ALT`).
 *   dicht (14.12., Chris: die Laeufer sollen sich oefter einholen, mehr Interaktion) dieselbe lange Strecke, aber Startabstand 2,75 statt 3,0
 *         Sim-s. Die Staffelung ist der Hebel fuer die Naehe: 2,75 s liefert im Mittel etwa einen sichtbaren Kontakt je Rennen (Rempler,
 *         Abprall, Hilfe), 3,0 s kaum einen (0,2). Die Kontakt-Regel (Naehe 2 m) bleibt. Wertungsaenderung: nur mit Stempel, bit-gleich ist
 *         `lang` (Fingerabdruck `ZEITFAHREN-STRECKE-LANG`). Docs: docs/design/zeitfahren-startabstand-14-12.md.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.zeitfahrenStrecke`, je Saison), gesetzt beim Anlegen eines Spiels und
 * beim Saisonwechsel (Lade-Migration und Buchung, `stempleZeitfahrenStrecke`). Host, Chromium-Runner und Node-Motor lesen
 * `zeitfahrenStreckeFuer()` und reichen sie im Kader-Umschlag als `formatByDisciplineId.zeitfahrenStrecke` an den Motor; derselbe Wert
 * steht im Eingabe-Hash des Vorlaufs und waehlt die PP-/E1-Anker (Variante "streckeAlt").
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (die begonnene Saison faehrt die alte
 * Strecke zu Ende). SCHALTER `OLY_ZEITFAHREN_STRECKE` (Server; im Browser `NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE`):
 *   nicht gesetzt | "dicht" | "neu" | "an"  lange Strecke mit Startabstand 2,75 s fuer neue Saisons (Standard seit 14.12.)
 *   "lang"                                  lange Strecke mit Startabstand 3,0 s (Stand 29.11. bis 14.12.) fuer neue Saisons
 *   "alt" | "aus" | "0" | "false"           neue Saisons wieder mit der alten Strecke; gestempelte Saisons behalten ihre Regel
 *   "aus-sofort"                            Notbremse: jeder Rechenweg rechnet sofort mit der alten Strecke (auch die laufende Saison)
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type ZeitfahrenStrecke = "alt" | "lang" | "dicht";

export type ZeitfahrenStreckeStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  regel: ZeitfahrenStrecke;
};

export const ZEITFAHREN_STRECKE_VORGABE: ZeitfahrenStrecke = "dicht";

/** Die Disziplin, deren Strecke die Regel bestimmt. */
export const ZEITFAHREN_STRECKE_DISZIPLIN = "time-trial";

/**
 * Die Motor-Konstanten der beiden Regeln (Spiegel von `ZF_STRECKE_KONSTANTE` in battle-mode.engine.js; ein Waechter-Test vergleicht
 * beide). `faktor` = Streckenlaenge gegen die alte Strecke, `startAbstand` = Sim-Sekunden zwischen zwei Starts.
 */
export const ZEITFAHREN_STRECKE_PARAMETER: Readonly<Record<ZeitfahrenStrecke, { faktor: number; startAbstand: number }>> = {
  alt: { faktor: 1, startAbstand: 0.8 },
  lang: { faktor: 1.4, startAbstand: 3.0 },
  dicht: { faktor: 1.4, startAbstand: 2.75 },
};

export type ZeitfahrenStreckeSchalter = ZeitfahrenStrecke | "aus-sofort";

function leseSchalter(wert: string | undefined): ZeitfahrenStreckeSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  if (w === "lang") return "lang";
  return "dicht";
}

/** Was der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function zeitfahrenStreckeSchalter(): ZeitfahrenStreckeSchalter {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE) ?? leseSchalter(process.env.OLY_ZEITFAHREN_STRECKE) ?? ZEITFAHREN_STRECKE_VORGABE
  );
}

type RegelQuelle =
  | {
      seasonState?:
        | (Pick<SeasonState, "seasonId" | "matchdayResults"> & { zeitfahrenStrecke?: ZeitfahrenStreckeStempel | null })
        | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): ZeitfahrenStreckeStempel | null {
  const stempel = gameState?.seasonState?.zeitfahrenStrecke;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || (stempel.regel !== "alt" && stempel.regel !== "lang" && stempel.regel !== "dicht")) return null;
  return stempel;
}

/**
 * Der Stempel, den der Spielstand traegt: ein gueltiger Stempel bleibt; sonst neue Saison (nichts gewertet) -> die Regel des
 * Schalters; eine schon begonnene Saison ohne Stempel (Spielstand von vor dem 28.11.) faehrt die alte Strecke zu Ende.
 * Rein; `null` ohne bekannte Saison.
 */
export function zeitfahrenStreckeStempelNachLaden(
  gameState: RegelQuelle,
  schalter: ZeitfahrenStreckeSchalter = zeitfahrenStreckeSchalter(),
): ZeitfahrenStreckeStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(gameState);
  if (vorhanden) return vorhanden;
  const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (gebucht || schalter === "alt" || schalter === "aus-sofort") return { seasonId, regel: "alt" };
  return { seasonId, regel: schalter };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): setzt `seasonState.zeitfahrenStrecke`.
 * Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleZeitfahrenStrecke<
  T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null },
>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = zeitfahrenStreckeStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { zeitfahrenStrecke?: ZeitfahrenStreckeStempel | null }).zeitfahrenStrecke;
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, zeitfahrenStrecke: neu } };
}

/**
 * DIE REGEL DER LAUFENDEN SAISON -- die einzige Abfrage fuer Motor-Umschlag, Eingabe-Hash, PP-/E1-Anker und Anzeige. Notbremse
 * `aus-sofort`: immer "alt". Ohne Stempel (Rechentests, Spielstand vor der Lade-Migration) dieselbe Regel, die die Lade-Migration
 * setzen wuerde.
 */
// `matchdayId` steht in der Signatur wie bei den Spieltags-Stempeln (gleiche Aufrufstellen); die Regel gilt je Saison.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function zeitfahrenStreckeFuer(gameState: RegelQuelle, _matchdayId?: string | null): ZeitfahrenStrecke {
  const schalter = zeitfahrenStreckeSchalter();
  if (schalter === "aus-sofort") return "alt";
  const stempel = gueltigerStempel(gameState) ?? zeitfahrenStreckeStempelNachLaden(gameState, schalter);
  return stempel?.regel ?? (schalter === "alt" ? "alt" : schalter);
}

/** Anker-Variante der PP-/E1-Anker fuer einen Spieltag dieser Disziplin: "streckeAlt" fuer das Zeitfahren auf der alten Strecke. */
export function zeitfahrenStreckeAnkerVariante(
  gameState: RegelQuelle,
  disciplineId: string | null | undefined,
): "streckeAlt" | undefined {
  if (disciplineId !== ZEITFAHREN_STRECKE_DISZIPLIN) return undefined;
  return zeitfahrenStreckeFuer(gameState) === "alt" ? "streckeAlt" : undefined;
}
