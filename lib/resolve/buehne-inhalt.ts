/**
 * BUEHNE MEHR INHALT JE SAISON (29.11., docs/design/buehne-mehr-inhalt-29-11.md).
 *
 * Chris 29.11. („bau das, alles mit deinen Empfehlungen“): Showcase, Wettessen und Speed-Schach sind vom INHALT her zu kurz (60-62 s bei
 * Tempo 1x, Band 180-360 s). Mehr Inhalt statt Dehnung -- je Disziplin derselbe Block dreimal:
 *   showcase       drei Auftrittsrunden zu je 5 Durchgaengen, gewertet als Summe.
 *   wettessen      drei Gaenge (Vorspeise, Hauptgang, Nachtisch) zu je 10 Minuten, gewertet als Summe.
 *   speed-schach   drei Partien je Brett zu je 10 Zuegen; das Brett gewinnt, wer mehr Partiepunkte hat, Gleichstand = Remis.
 *
 * ZWEI REGELN je Disziplin (Motor `BUEHNE_INHALT_BLOECKE` in public/mockups/battle-mode.engine.js):
 *   neu   drei Bloecke (Standard fuer neue Saisons).
 *   alt   ein Block wie bis zum 29.11. (bit-gleich, Fingerabdruck `BUEHNE-INHALT-ALT`).
 *
 * JE DISZIPLIN EIN EIGENER STEMPEL im Spielstand (`seasonState.showcaseFormat`, `seasonState.wettessenFormat`,
 * `seasonState.speedSchachFormat`, je `{ seasonId, regel }`), gesetzt beim Anlegen eines Spiels und beim Saisonwechsel (Lade-Migration
 * und Buchung, `stempleShowcaseFormat` / `stempleWettessenFormat` / `stempleSpeedSchachFormat`). Host, Chromium-Runner und Node-Motor
 * lesen `buehneInhaltFuer()` und reichen die Regel im Kader-Umschlag als `formatByDisciplineId.showcase` / `.wettessen` /
 * `.speedSchach` an den Motor; derselbe Wert steht im Eingabe-Hash des Vorlaufs und waehlt die PP-/E1-Anker (Variante "inhaltAlt").
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (die begonnene Saison spielt im alten Format
 * zu Ende). SCHALTER je Disziplin (Server; im Browser mit `NEXT_PUBLIC_`-Vorsilbe):
 *   OLY_SHOWCASE_FORMAT, OLY_WETTESSEN_FORMAT, OLY_SPEED_SCHACH_FORMAT
 *     nicht gesetzt | "neu" | "an"            drei Bloecke fuer neue Saisons (Standard)
 *     "alt" | "aus" | "0" | "false"           neue Saisons wieder mit einem Block; gestempelte Saisons behalten ihre Regel
 *     "aus-sofort"                            Notbremse: jeder Rechenweg rechnet sofort mit einem Block (auch die laufende Saison)
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type BuehneInhaltRegel = "alt" | "neu";
export type BuehneInhaltDisziplin = "showcase" | "wettessen" | "speed-schach";
export type BuehneInhaltSchalter = BuehneInhaltRegel | "aus-sofort";

export type BuehneInhaltStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  regel: BuehneInhaltRegel;
};

export const BUEHNE_INHALT_VORGABE: BuehneInhaltRegel = "neu";

export const BUEHNE_INHALT_DISZIPLINEN: readonly BuehneInhaltDisziplin[] = ["showcase", "wettessen", "speed-schach"];

/** Feld im Spielstand je Disziplin. */
export const BUEHNE_INHALT_STEMPEL_FELD = {
  showcase: "showcaseFormat",
  wettessen: "wettessenFormat",
  "speed-schach": "speedSchachFormat",
} as const satisfies Record<BuehneInhaltDisziplin, keyof SeasonState>;

/** Schluessel im Kader-Umschlag (`formatByDisciplineId`) je Disziplin -- Spiegel von `BUEHNE_INHALT_UMSCHLAG` im Motor. */
export const BUEHNE_INHALT_UMSCHLAG = {
  showcase: "showcase",
  wettessen: "wettessen",
  "speed-schach": "speedSchach",
} as const satisfies Record<BuehneInhaltDisziplin, string>;

/**
 * Bloecke je Regel und Laenge eines Blocks je Disziplin (Spiegel von `BUEHNE_INHALT_BLOECKE` und `rundenN` im Motor; ein Waechter-Test
 * vergleicht beide).
 */
export const BUEHNE_INHALT_BLOECKE: Readonly<Record<BuehneInhaltRegel, number>> = { alt: 1, neu: 3 };
export const BUEHNE_INHALT_BLOCK_LAENGE: Readonly<Record<BuehneInhaltDisziplin, number>> = { showcase: 5, wettessen: 10, "speed-schach": 10 };

export function istBuehneInhaltDisziplin(d: string | null | undefined): d is BuehneInhaltDisziplin {
  return d === "showcase" || d === "wettessen" || d === "speed-schach";
}

function leseSchalter(wert: string | undefined): BuehneInhaltSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  return "neu";
}

/**
 * Was der Schalter der Disziplin verlangt. Browser-Variante zuerst, dann Server. Die `NEXT_PUBLIC_`-Variablen stehen ausgeschrieben da,
 * weil Next.js nur woertliche Zugriffe in den Browser-Build einsetzt.
 */
export function buehneInhaltSchalter(d: BuehneInhaltDisziplin): BuehneInhaltSchalter {
  const roh =
    d === "showcase"
      ? leseSchalter(process.env.NEXT_PUBLIC_OLY_SHOWCASE_FORMAT) ?? leseSchalter(process.env.OLY_SHOWCASE_FORMAT)
      : d === "wettessen"
        ? leseSchalter(process.env.NEXT_PUBLIC_OLY_WETTESSEN_FORMAT) ?? leseSchalter(process.env.OLY_WETTESSEN_FORMAT)
        : leseSchalter(process.env.NEXT_PUBLIC_OLY_SPEED_SCHACH_FORMAT) ?? leseSchalter(process.env.OLY_SPEED_SCHACH_FORMAT);
  return roh ?? BUEHNE_INHALT_VORGABE;
}

type StempelFelder = Partial<Record<(typeof BUEHNE_INHALT_STEMPEL_FELD)[BuehneInhaltDisziplin], BuehneInhaltStempel | null>>;

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & StempelFelder) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle, d: BuehneInhaltDisziplin): BuehneInhaltStempel | null {
  const stempel = gameState?.seasonState?.[BUEHNE_INHALT_STEMPEL_FELD[d]];
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || (stempel.regel !== "alt" && stempel.regel !== "neu")) return null;
  return stempel;
}

/**
 * Der Stempel, den der Spielstand traegt: ein gueltiger Stempel bleibt; sonst neue Saison (nichts gewertet) -> die Regel des Schalters;
 * eine schon begonnene Saison ohne Stempel (Spielstand von vor dem 29.11.) spielt im alten Format zu Ende. Rein; `null` ohne Saison.
 */
export function buehneInhaltStempelNachLaden(
  gameState: RegelQuelle,
  d: BuehneInhaltDisziplin,
  schalter: BuehneInhaltSchalter = buehneInhaltSchalter(d),
): BuehneInhaltStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(gameState, d);
  if (vorhanden) return vorhanden;
  const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (gebucht || schalter !== "neu") return { seasonId, regel: "alt" };
  return { seasonId, regel: "neu" };
}

type StempelbarerSpielstand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

function stemple<T extends StempelbarerSpielstand>(gameState: T, d: BuehneInhaltDisziplin): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = buehneInhaltStempelNachLaden(gameState as RegelQuelle, d);
  if (!neu) return gameState;
  const feld = BUEHNE_INHALT_STEMPEL_FELD[d];
  const alt = (gameState.seasonState as StempelFelder)[feld];
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, [feld]: neu } };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): je Disziplin ein Stempel. Rein und
 * idempotent; geben dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleShowcaseFormat<T extends StempelbarerSpielstand>(gameState: T): T {
  return stemple(gameState, "showcase");
}
export function stempleWettessenFormat<T extends StempelbarerSpielstand>(gameState: T): T {
  return stemple(gameState, "wettessen");
}
export function stempleSpeedSchachFormat<T extends StempelbarerSpielstand>(gameState: T): T {
  return stemple(gameState, "speed-schach");
}

/**
 * DIE REGEL DER LAUFENDEN SAISON fuer eine Disziplin -- die einzige Abfrage fuer Motor-Umschlag, Eingabe-Hash, PP-/E1-Anker und Anzeige.
 * Notbremse `aus-sofort`: immer "alt". Ohne Stempel (Rechentests, Spielstand vor der Lade-Migration) dieselbe Regel, die die
 * Lade-Migration setzen wuerde. `matchdayId` steht in der Signatur wie bei den Spieltags-Stempeln; die Regel gilt je Saison.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function buehneInhaltFuer(gameState: RegelQuelle, d: BuehneInhaltDisziplin, _matchdayId?: string | null): BuehneInhaltRegel {
  const schalter = buehneInhaltSchalter(d);
  if (schalter === "aus-sofort") return "alt";
  const gueltig = gueltigerStempel(gameState, d);
  if (gueltig) return gueltig.regel;
  // Nur Battle-Spielstaende tragen den Stempel (`stemple` schreibt ausserhalb nie). Ohne Stempel darf die Ableitung dort nicht an den
  // gebuchten Spieltagen haengen, sonst kippte die Regel mitten im Spieltag (D1 gebucht -> "alt") und mit ihr der Arena-Eingabe-Hash
  // fuer D2 (tests/arena-fluss-training-buchungsweg.test.ts). Ausserhalb von Battle gilt deshalb allein der Schalter.
  const scenario = (gameState as { scenarioMeta?: { gameMode?: string | null } | null } | null | undefined)?.scenarioMeta;
  if (scenario?.gameMode !== "battle") return schalter === "neu" ? "neu" : "alt";
  const stempel = buehneInhaltStempelNachLaden(gameState, d, schalter);
  return stempel?.regel ?? (schalter === "neu" ? "neu" : "alt");
}
export const showcaseFormatFuer = (g: RegelQuelle, matchdayId?: string | null) => buehneInhaltFuer(g, "showcase", matchdayId);
export const wettessenFormatFuer = (g: RegelQuelle, matchdayId?: string | null) => buehneInhaltFuer(g, "wettessen", matchdayId);
export const speedSchachFormatFuer = (g: RegelQuelle, matchdayId?: string | null) => buehneInhaltFuer(g, "speed-schach", matchdayId);

/** Der Umschlag-Teil fuer eine Disziplin (`{ showcase: "neu" }` usw.); `undefined` fuer jede andere Disziplin. */
export function buehneInhaltUmschlag(
  gameState: RegelQuelle,
  matchdayId: string | null | undefined,
  disziplin: string | null | undefined,
): Partial<Record<(typeof BUEHNE_INHALT_UMSCHLAG)[BuehneInhaltDisziplin], BuehneInhaltRegel>> | undefined {
  if (!istBuehneInhaltDisziplin(disziplin)) return undefined;
  return { [BUEHNE_INHALT_UMSCHLAG[disziplin]]: buehneInhaltFuer(gameState, disziplin, matchdayId) };
}

/** Alle drei Umschlag-Teile (Host "alle"). */
export function buehneInhaltUmschlagAlle(
  gameState: RegelQuelle,
  matchdayId: string | null | undefined,
): Record<(typeof BUEHNE_INHALT_UMSCHLAG)[BuehneInhaltDisziplin], BuehneInhaltRegel> {
  return {
    showcase: buehneInhaltFuer(gameState, "showcase", matchdayId),
    wettessen: buehneInhaltFuer(gameState, "wettessen", matchdayId),
    speedSchach: buehneInhaltFuer(gameState, "speed-schach", matchdayId),
  };
}

/** Anker-Variante der PP-/E1-Anker fuer einen Spieltag dieser Disziplin: "inhaltAlt" fuer den Einzelblock. */
export function buehneInhaltAnkerVariante(gameState: RegelQuelle, disciplineId: string | null | undefined): "inhaltAlt" | undefined {
  if (!istBuehneInhaltDisziplin(disciplineId)) return undefined;
  return buehneInhaltFuer(gameState, disciplineId) === "alt" ? "inhaltAlt" : undefined;
}
