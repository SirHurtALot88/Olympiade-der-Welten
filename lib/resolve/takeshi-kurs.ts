/**
 * TAKESHI-KURS JE SAISON (29.11., docs/design/spieldauer-runde2-29-11.md).
 *
 * Chris 29.11. („bau das, alles mit deinen Empfehlungen“, Vorschlag 5.11 aus docs/design/spieldauer-angleichen-29-11.md): Takeshi soll
 * mindestens 3 Minuten dauern, auch im Vierer-Pod -- aber nicht als Zeitlupe (Anzeige-Bremse 3,3), sondern mit einem LAENGEREN PARCOURS
 * bei normalem Tempo (Bremse zurueck auf 2).
 *
 * ZWEI REGELN (Motor `TK_KURS_KONSTANTE` in public/mockups/battle-mode.engine.js):
 *   lang  die Strecke ist 1,7-mal so lang und traegt 24 statt 14 Fallen, in derselben Dichte je Meter. Die Figuren laufen in Pixeln so
 *         schnell wie vorher, auf einer eigenen, laengeren Route durch Midoriyama. Oertliche Streckenanteile (Rempel-Fenster vor der
 *         Falle, Gedraenge-Radius, Rempel-Reichweite) sind durch den Faktor geteilt; die Puste reicht wie bisher fuer das ganze Rennen;
 *         jede Falle zaehlt 14/24 Burgpunkte-Anteil, damit die Werte auf der alten Skala bleiben und der Zielbonus sein Gewicht behaelt.
 *         Die Wertung aendert sich damit (mehr Fallen, laengeres Rennen), deshalb steht die Regel im Spielstand.
 *   alt   der Kurs bis zum 29.11. (14 Fallen, alte Route; bit-gleich, Fingerabdruck `TAKESHI-KURS-ALT`).
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.takeshiKurs`, je Saison), gesetzt beim Anlegen eines Spiels und beim
 * Saisonwechsel (Lade-Migration und Buchung, `stempleTakeshiKurs`). Host, Chromium-Runner und Node-Motor lesen `takeshiKursFuer()` und
 * reichen sie im Kader-Umschlag als `formatByDisciplineId.takeshiKurs` an den Motor; derselbe Wert steht im Eingabe-Hash des Vorlaufs
 * und waehlt die PP-/E1-Anker (Variante "kursAlt").
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (die begonnene Saison laeuft den alten Kurs
 * zu Ende). SCHALTER `OLY_TAKESHI_KURS` (Server; im Browser `NEXT_PUBLIC_OLY_TAKESHI_KURS`):
 *   nicht gesetzt | "lang" | "neu" | "an"   langer Kurs fuer neue Saisons (Standard)
 *   "alt" | "aus" | "0" | "false"           neue Saisons wieder mit dem alten Kurs; gestempelte Saisons behalten ihre Regel
 *   "aus-sofort"                            Notbremse: jeder Rechenweg rechnet sofort mit dem alten Kurs (auch die laufende Saison)
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type TakeshiKurs = "alt" | "lang" | "weit";

export type TakeshiKursStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  regel: TakeshiKurs;
};

export const TAKESHI_KURS_VORGABE: TakeshiKurs = "weit";

/** Die Disziplin, deren Kurs die Regel bestimmt. */
export const TAKESHI_KURS_DISZIPLIN = "takeshis-castle";

/**
 * Die Motor-Konstanten der beiden Regeln (Spiegel von `TK_KURS_KONSTANTE` in battle-mode.engine.js; ein Waechter-Test vergleicht
 * beide). `faktor` = Streckenlaenge gegen den alten Kurs, `fallen` = Zahl der Fallen, `nervenNorm` = Anteil der Nervenkosten je Sturz
 * (auf 24 Fallen faellt man oefter; mit 0,75 scheidet wie auf dem alten Kurs rund ein Viertel aus).
 */
export const TAKESHI_KURS_PARAMETER: Readonly<Record<TakeshiKurs, { faktor: number; fallen: number; nervenNorm: number }>> = {
  alt: { faktor: 1, fallen: 14, nervenNorm: 1 },
  lang: { faktor: 1.7, fallen: 24, nervenNorm: 0.75 },
  weit: { faktor: 3.8, fallen: 64, nervenNorm: 0.44 },
};

export type TakeshiKursSchalter = TakeshiKurs | "aus-sofort";

function leseSchalter(wert: string | undefined): TakeshiKursSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  if (w === "lang") return "lang";
  return "weit";
}

/** Was der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function takeshiKursSchalter(): TakeshiKursSchalter {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_TAKESHI_KURS) ?? leseSchalter(process.env.OLY_TAKESHI_KURS) ?? TAKESHI_KURS_VORGABE
  );
}

type RegelQuelle =
  | {
      seasonState?:
        | (Pick<SeasonState, "seasonId" | "matchdayResults"> & { takeshiKurs?: TakeshiKursStempel | null })
        | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): TakeshiKursStempel | null {
  const stempel = gameState?.seasonState?.takeshiKurs;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || (stempel.regel !== "alt" && stempel.regel !== "lang" && stempel.regel !== "weit")) return null;
  return stempel;
}

/**
 * Der Stempel, den der Spielstand traegt: ein gueltiger Stempel bleibt; sonst neue Saison (nichts gewertet) -> die Regel des
 * Schalters; eine schon begonnene Saison ohne Stempel (Spielstand von vor dem 29.11.) laeuft den alten Kurs zu Ende.
 * Rein; `null` ohne bekannte Saison.
 */
export function takeshiKursStempelNachLaden(
  gameState: RegelQuelle,
  schalter: TakeshiKursSchalter = takeshiKursSchalter(),
): TakeshiKursStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(gameState);
  if (vorhanden) return vorhanden;
  const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (gebucht || schalter === "alt" || schalter === "aus-sofort") return { seasonId, regel: "alt" };
  return { seasonId, regel: schalter };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): setzt `seasonState.takeshiKurs`.
 * Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleTakeshiKurs<
  T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null },
>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = takeshiKursStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { takeshiKurs?: TakeshiKursStempel | null }).takeshiKurs;
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, takeshiKurs: neu } };
}

/**
 * DIE REGEL DER LAUFENDEN SAISON -- die einzige Abfrage fuer Motor-Umschlag, Eingabe-Hash, PP-/E1-Anker und Anzeige. Notbremse
 * `aus-sofort`: immer "alt". Ohne Stempel (Rechentests, Spielstand vor der Lade-Migration) dieselbe Regel, die die Lade-Migration
 * setzen wuerde.
 */
// `matchdayId` steht in der Signatur wie bei den Spieltags-Stempeln (gleiche Aufrufstellen); die Regel gilt je Saison.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function takeshiKursFuer(gameState: RegelQuelle, _matchdayId?: string | null): TakeshiKurs {
  const schalter = takeshiKursSchalter();
  if (schalter === "aus-sofort") return "alt";
  const stempel = gueltigerStempel(gameState) ?? takeshiKursStempelNachLaden(gameState, schalter);
  return stempel?.regel ?? (schalter === "alt" ? "alt" : schalter);
}

/**
 * Anker-Variante der PP-/E1-Anker fuer einen Spieltag dieser Disziplin: "kursAlt" fuer Takeshi auf dem alten Kurs, "kursLang" auf dem
 * Kurs vom 29.11. (1,7, 24 Fallen); der Kurs weit (Standard seit 30.11.) liest die Anker ohne Suffix.
 */
export function takeshiKursAnkerVariante(
  gameState: RegelQuelle,
  disciplineId: string | null | undefined,
): "kursAlt" | "kursLang" | undefined {
  if (disciplineId !== TAKESHI_KURS_DISZIPLIN) return undefined;
  const regel = takeshiKursFuer(gameState);
  return regel === "alt" ? "kursAlt" : regel === "lang" ? "kursLang" : undefined;
}
