/**
 * FORMAT-VARIANTEN JE SPIEL (29.11., Bau docs/design/format-varianten-bau-29-11.md, Katalog
 * docs/design/format-varianten-katalog-29-11.md).
 *
 * Chris, 29.11. (endgueltig): das Format einer Disziplin wird JE SPIEL zufaellig gezogen, nicht je Saison fuer die ganze Liga.
 * Die Ziehung passiert ZU SAISONBEGINN (deterministisch aus Saison-Id + Spieltag + Disziplin), damit der Spielplan sie von
 * Anfang an zeigt. Jede Disziplin kommt je Saison zweimal dran, jedes Spiel wird einzeln gezogen. Alle freigegebenen Formate
 * einer Disziplin sind GLEICH WAHRSCHEINLICH (Standard + eine Variante = 50/50; Spurt Huerdenlauf/Hatz/HYROX je ein Drittel).
 *
 * EIN STEMPEL FUER ALLE DISZIPLINEN: `seasonState.formatVarianten` (Typ `FormatVariantenStempel`). Eine Abfrage:
 * `formatVarianteFuer(gameState, disziplinId, matchdayId)` -- das gezogene Format dieses Spiels, oder der Standard der
 * Disziplin, wenn der Stempel dieses Spiel nicht regiert (laufende Saison beim Einfuehren, Schalter aus, Notbremse, Disziplin
 * nicht freigegeben). Die disziplineigenen Abfragen (`hockeyModusFuer`, `breakingFormatFuer`, Spurt ueber den Kader-Umschlag)
 * lesen sie und legen nur ihre eigenen Rueckwege darueber; die Anzeige liest `formatAnzeigeFuer`
 * (lib/resolve/format-varianten-anzeige.ts), die dieselben Abfragen nimmt (gezeigt = gebucht).
 *
 * AB WANN (Stempelmuster): ein NEUES Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel -- eine schon
 * begonnene Saison ohne Stempel bekommt `quelle: "standard"` und rechnet mit den bisherigen Wegen zu Ende (Hockey nach seinem
 * Saisonplan `seasonState.hockeyModus`, Breaking nach `seasonState.breakingFormat`, Spurt per Hash im Motor -- alles
 * byte-gleich zu vorher, der Kader-Umschlag bekommt kein neues Feld).
 *
 * SCHALTER `OLY_FORMAT_VARIANTEN` (Server; im Browser `NEXT_PUBLIC_OLY_FORMAT_VARIANTEN`):
 *   nicht gesetzt | "an"                       Ziehung je Spiel (Standard seit 29.11.)
 *   "aus" | "0" | "false" | "standard"         Rueckweg: neue Saisons nur Standard; eine gezogene Saison bleibt, wie sie ist
 *   "aus-sofort"                               Notbremse: ab dem naechsten gewerteten Spieltag ueberall Standard;
 *                                              gebuchte Spieltage behalten ihr Format (gezeigt = gebucht)
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser). Importiert keine andere Stempel-Datei (kein Zyklus):
 * hockey-modus.ts, breaking-format.ts und wertungs-modus.ts lesen DIESE Datei.
 */
import { tauziehenAktivFuer, tauziehenInDerZiehung } from "@/lib/resolve/tauziehen";
import type { SeasonState } from "@/lib/data/olyDataTypes";
import { tdmFormatIdFuer } from "@/lib/resolve/tdm-format";

/** Wertungsmodus, als Text gespiegelt (wertungs-modus.ts importiert diese Datei, nicht umgekehrt). */
export type FormatWertungsModus = "team" | "solo";

export type FormatEintrag = {
  /** Kennung im Stempel und im Kader-Umschlag. */
  id: string;
  /** Die Marke hinter dem Disziplinnamen: „Spurt · Hatz“. Eine Quelle fuer Spielplan, Einsatzliste, Arena-Kopf, Endstand. */
  name: string;
  /** Welche Wertungsmodi das Format kennt. Erlaubt es den Saison-Modus nicht, gilt Team-Score (`formatWertungsModus`). */
  modi: readonly FormatWertungsModus[];
  /** Eine Zeile fuer Tooltips: was in diesem Format passiert. */
  kurz: string;
  /** Kurzform fuer enge Stellen (Einsatzliste-Reiter), sonst `name`. */
  kurzName?: string;
  /**
   * ALTFASSUNG (Chris, 30.12.: "NUR die aus den neuesten mockups"): wird nicht mehr gezogen, und ungespielte Spieltage eines
   * laufenden Stempels wechseln beim Laden auf eine gezogene Fassung. Gebuchte Spieltage behalten sie (Wiedergabe).
   * Rueckweg: `OLY_GEWICHTHEBEN_HANTEL=an` (s. `stillgelegteFormateErlaubt`).
   */
  stillgelegt?: boolean;
};

export type FormatDisziplin = {
  /** Das Standardformat (immer `formate[0]`). */
  standard: string;
  formate: readonly FormatEintrag[];
  /** Nur freigegebene Disziplinen nehmen an der Ziehung teil (Abnahme im Motor + Anzeige mit Sichtpruefung bestanden). */
  freigegeben: boolean;
  /**
   * Wie das gezogene Format den Motor erreicht -- nur zur Doku/Anschluss-Anleitung: Hockey `formatByDisciplineId.hockeyModus`,
   * Breaking `formatByDisciplineId.breaking`, Spurt `formatByDisciplineId.spurtFormat`.
   */
  umschlag: string;
  /**
   * Saison-Modus fuer Formate mit MEHR Modi als der Standard (Hockey-Shootout): mit dieser Wahrscheinlichkeit Solo-Duelle,
   * sonst Team-Score. Gezogen einmal je Saison (der Modus bleibt je Saison, Chris 29.11.).
   */
  soloAnteil?: number;
  /**
   * Disziplinen, deren Format NICHT je Spiel gezogen wird, sondern ein eigener Regel-Stempel regiert (TDM: `seasonState.tdmFormat`,
   * Hauptformat Respawn, Chris 13.12.): `formatVarianteFuer` fragt dann diese Funktion statt der Ziehung.
   */
  stempelFormat?: (gameState: StempelQuelle, matchdayId: string | null | undefined) => string;
};

/**
 * DIE REGISTRY -- an EINER Stelle. Reihenfolge der Formate: Standard zuerst. Neue Formate werden hier angehaengt und erst
 * nach bestandener Abnahme freigegeben (Anschluss-Anleitung in docs/design/format-varianten-bau-29-11.md Abschnitt 6).
 */
export const FORMAT_VARIANTEN: Readonly<Record<string, FormatDisziplin>> = {
  spurt: {
    standard: "klassisch",
    freigegeben: true,
    umschlag: "formatByDisciplineId.spurtFormat",
    formate: [
      { id: "klassisch", name: "Hürdenlauf", modi: ["team", "solo"], kurz: "Ein Lauf über die Hürdenbahn, alle zugleich." },
      { id: "hatz", name: "Hatz", modi: ["team", "solo"], kurz: "Wellen-Ausscheidung: wer hinten liegt, fliegt raus." },
      { id: "hyrox", name: "HYROX", modi: ["team", "solo"], kurz: "Laufen und Stationen in der Halle." },
    ],
  },
  hockey: {
    standard: "feld",
    freigegeben: true,
    umschlag: "formatByDisciplineId.hockeyModus",
    soloAnteil: 1 / 3,
    formate: [
      { id: "feld", name: "Feldspiel", modi: ["team"], kurz: "Eishockey-Spiel, Team gegen Team." },
      { id: "shootout", name: "Shootout", modi: ["team", "solo"], kurz: "Jeder Schütze 20 s allein gegen den Torwart." },
    ],
  },
  breaking: {
    standard: "tagteam",
    freigegeben: true,
    umschlag: "formatByDisciplineId.breaking",
    formate: [
      { id: "tagteam", name: "Tag-Team", modi: ["team"], kurz: "Je Team einer im Ring, Wechsel nach jedem Gang, jeder kommt dran." },
      { id: "gauntlet", name: "Gauntlet", modi: ["team"], kurz: "K.o.-Kette: der Sieger bleibt stehen, der nächste kommt." },
    ],
  },
  // BASKETBALL DREIER-SHOOTOUT (29.11., docs/design/basketball-dreier-bau-29-11.md, Abnahme rho 0,92-0,95, Pp 5,3/10,4):
  // Umschlag `formatByDisciplineId.basketballFormat = "dreier"` (nur im Dreier), Solo ueber `wertungsModus.basketball`.
  basketball: {
    standard: "spiel",
    freigegeben: true,
    umschlag: "formatByDisciplineId.basketballFormat",
    soloAnteil: 1 / 3,
    formate: [
      { id: "spiel", name: "Mannschaftsspiel", kurzName: "Spiel", modi: ["team"], kurz: "Mannschaftsspiel mit einer Anzeigetafel." },
      {
        id: "dreier", name: "Dreier-Shootout", kurzName: "Dreier", modi: ["team", "solo"],
        kurz: "Eins gegen eins, 30 Sekunden je Duell: fünf Ständer an der Dreierlinie, Moneyball und 3-Punkte-Bälle.",
      },
    ],
  },
  // FOOTBALL GOAL-LINE-STAND (30.11., docs/design/football-goalline-bau-30-11.md, rho je Spiel 0,84-0,87, Pp 7,9/13,5):
  // Umschlag `formatByDisciplineId.footballFormat = "goalline"` (nur im Goal-Line-Stand), Solo ueber `wertungsModus.football`.
  football: {
    standard: "spiel",
    freigegeben: true,
    umschlag: "formatByDisciplineId.footballFormat",
    soloAnteil: 1 / 3,
    formate: [
      { id: "spiel", name: "Mannschaftsspiel", kurzName: "Spiel", modi: ["team"], kurz: "Football-Spiel mit einer Anzeigetafel." },
      {
        id: "goalline", name: "Goal-Line-Stand", kurzName: "Goal-Line", modi: ["team", "solo"],
        kurz: "Zehn Serien zu vier Versuchen an der Torlinie (1 bis 5 Yards): blocken, verteidigen, laufen; es zählen die Touchdowns.",
      },
    ],
  },
  // TDM (13.12., P7, docs/design/tdm-benchmark-bau-13-12.md): Hauptformat „Respawn“ (4:00, Rueckkehr nach 5 s, letzte 30 s ohne Rueckkehr; Chris 13.12.), dazu das
  // heutige Best of 3 als „Serie“ (Rueckweg). KEINE Ziehung je Spiel (`freigegeben: false`): das Format regiert der Stempel `seasonState.tdmFormat`
  // (lib/resolve/tdm-format.ts, Rueckweg `OLY_TDM_FORMAT=alt`); `formatVarianteFuer` liest ihn ueber `stempelFormat`. „Last Team Standing“ hoechstens spaeter.
  // Umschlag `formatByDisciplineId.tdmFormat = "serie"` (nur der Rueckweg reist mit).
  tdm: {
    standard: "respawn",
    freigegeben: false,
    umschlag: "formatByDisciplineId.tdmFormat",
    stempelFormat: (gameState, matchdayId) => tdmFormatIdFuer(gameState as never, matchdayId),
    formate: [
      { id: "respawn", name: "Respawn", modi: ["team"], kurz: "Vier Minuten: wer fällt, kommt nach 5 Sekunden am eigenen Tor zurück; in den letzten 30 Sekunden ohne Rückkehr." },
      { id: "serie", name: "Best of 3", kurzName: "Serie", modi: ["team"], kurz: "Drei bis sieben Gefechte ohne Rückkehr, gewertet nach gewonnenen Gefechten." },
    ],
  },
  // NOCH NICHT FREIGEGEBEN: Platz in der Registry, keine Ziehung, kein Umschlag (Anschluss-Anleitung in der Bau-Doku).
  // GEWICHTHEBEN „DIE SCHICHT“ (29.11., docs/design/gewichtheben-schicht-bau-29-11.md, rho gegen reine Eignung 0,81-0,91, Pp 8,9/9,5):
  // Umschlag `formatByDisciplineId.gewichthebenFormat = "schicht"` (nur in der Schicht). Beide Formate kennen Team und Solo, der Modus
  // kommt aus dem Saison-Stempel `wertungsModi` (Gewichtheben heute Solo: Team reist ausdruecklich als `wertungsModus.gewichtheben`).
  gewichtheben: {
    standard: "hantel",
    freigegeben: true,
    umschlag: "formatByDisciplineId.gewichthebenFormat",
    formate: [
      { id: "hantel", name: "Hantel-Duell", kurzName: "Hantel", modi: ["solo", "team"], kurz: "Zweikampf an der Hantel.", stillgelegt: true },
      {
        id: "schicht", name: "Die Schicht", kurzName: "Schicht", modi: ["team", "solo"],
        kurz: "Sandsack-Schicht: alle gleichzeitig an drei Stationen, 150 Sekunden; es zählt das Silo-kg.",
      },
      {
        id: "seil", name: "Tauziehen", modi: ["team"],
        kurz: "Drei Züge am Seil: erst alle, dann ein Einzelduell, dann die Entscheidung; wer zwei Züge holt, gewinnt.",
      },
    ],
  },
  // ZEITFAHREN-STRECKENTYP (14.12., docs/design/zeitfahren-streckentypen-14-12.md): je Spiel gezogen wie jedes Format. "klassisch" ist die
  // Strecke bis 14.12. (bit-gleich); die vier Typen setzen Gelaendezonen und Belag der Strecke (Motor: arena-engine/61-11). Umschlag
  // `formatByDisciplineId.zeitfahrenTyp` nur fuer einen der vier Typen. Rueckweg `OLY_ZEITFAHREN_TYP=alt`, Notbremse `=aus-sofort`.
  "time-trial": {
    standard: "klassisch",
    freigegeben: true,
    umschlag: "formatByDisciplineId.zeitfahrenTyp",
    formate: [
      { id: "klassisch", name: "Klassik", modi: ["team", "solo"], kurz: "Gemischte Strecke: zwei Hügel und drei technische Kurven." },
      { id: "flach", name: "Flach", modi: ["team", "solo"], kurz: "Weite Ebene ohne Hügel: Tempo, Ausdauer und saubere Linie in den langen Bögen." },
      { id: "bergig", name: "Bergig", modi: ["team", "solo"], kurz: "Drei Anstiege mit Abfahrten: Ausdauer und Kraft entscheiden am Berg." },
      { id: "kopfstein", name: "Kopfstein", modi: ["team", "solo"], kurz: "Zwei Abschnitte Knochenpflaster rütteln durch: Fahrsicherheit und Reserve zählen." },
      { id: "dirt", name: "Dirt", modi: ["team", "solo"], kurz: "Zwei Abschnitte lockerer Aschepfad: Gespür für den Grip, und er zehrt an der Puste." },
    ],
  },
};

/** Die Disziplinen, die heute an der Ziehung teilnehmen. */
export function freigegebeneFormatDisziplinen(): string[] {
  return Object.entries(FORMAT_VARIANTEN)
    .filter(([, e]) => e.freigegeben && e.formate.length > 1)
    .map(([id]) => id);
}

export function formatEintrag(disziplinId: string | null | undefined, formatId: string | null | undefined): FormatEintrag | null {
  const d = disziplinId ? FORMAT_VARIANTEN[disziplinId] : undefined;
  return (d && formatId && d.formate.find((f) => f.id === formatId)) || null;
}

export function standardFormat(disziplinId: string | null | undefined): string | null {
  return (disziplinId && FORMAT_VARIANTEN[disziplinId]?.standard) || null;
}

// ------------------------------------------------------------------------------------------------ Ziehung

/** FNV-1a 32 Bit plus Murmur3-Finalizer (fmix32): die unteren Bits von FNV-1a allein sind schlecht gemischt (Paritaet). */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Gleichverteilt in [0, n) aus den OBEREN Bits (kein `% n`, s. CLAUDE.md zur Formkarten-Stichprobe von vier). */
export function ziehe(text: string, n: number): number {
  return Math.min(n - 1, Math.floor((hash32(text) / 4294967296) * n));
}

/** Notfall-Schalter (nur Server): stillgelegte Altfassungen nehmen wieder an der Ziehung teil. */
export function stillgelegteFormateErlaubt(): boolean {
  const w = String(typeof process !== "undefined" ? process.env.OLY_GEWICHTHEBEN_HANTEL ?? "" : "").trim().toLowerCase();
  return w === "an" || w === "1" || w === "true" || w === "ja" || w === "on";
}

/** Die Formate, die heute gezogen werden. */
export function ziehbareFormate(disziplinId: string | null | undefined): readonly FormatEintrag[] {
  const alle = (disziplinId ? FORMAT_VARIANTEN[disziplinId]?.formate : null) ?? [];
  return stillgelegteFormateErlaubt() ? alle : alle.filter((f) => !f.stillgelegt);
}

/** DIE ZIEHUNG EINES SPIELS: alle ziehbaren Formate der Disziplin gleich wahrscheinlich. Rein und deterministisch. */
export function zieheFormat(seasonId: string, matchdayId: string, disziplinId: string, mitTauziehen = false): string {
  // „Tauziehen“ (30.12.) nimmt nur in neuen Spielen teil; sonst bleibt die Ziehung unveraendert.
  const formate = ziehbareFormate(disziplinId).filter((f) => mitTauziehen || f.id !== "seil");
  if (formate.length === 0) return "";
  return formate[ziehe(`format|${seasonId}|${matchdayId}|${disziplinId}`, formate.length)]!.id;
}

/** Saison-Modus fuer Formate mit mehr Modi als der Standard (Hockey-Shootout): einmal je Saison gezogen. */
export function zieheFormatWertung(seasonId: string, disziplinId: string): FormatWertungsModus {
  const anteil = FORMAT_VARIANTEN[disziplinId]?.soloAnteil ?? 0;
  if (!(anteil > 0)) return "team";
  return hash32(`format-wertung|${seasonId}|${disziplinId}`) / 4294967296 < anteil ? "solo" : "team";
}

// ------------------------------------------------------------------------------------------------ Schalter

export type FormatVariantenSchalter = { art: "an" | "aus"; sofort: boolean };

function leseSchalter(wert: string | undefined): FormatVariantenSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "standard-sofort" || w === "alt-sofort") return { art: "aus", sofort: true };
  if (w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off" || w === "alt" || w === "standard") {
    return { art: "aus", sofort: false };
  }
  return { art: "an", sofort: false };
}

/** Was der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function formatVariantenSchalter(): FormatVariantenSchalter {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN) ??
    leseSchalter(process.env.OLY_FORMAT_VARIANTEN) ?? { art: "an", sofort: false }
  );
}

/**
 * Disziplin-eigene Rueckwege, die eine Variante schon bei der Ziehung ausschliessen: `OLY_HOCKEY_MODUS=feld` (bzw. aus/alt)
 * heisst „neue Saisons nie Shootout“ -- dann zieht Hockey nur das Feldspiel. Hier gespiegelt statt importiert (kein Zyklus mit
 * hockey-modus.ts); dieselben Woerter wie dort.
 */
function variantenGesperrt(disziplinId: string): boolean {
  const lies = (w: string | undefined) => (w ?? "").trim().toLowerCase();
  // ZEITFAHREN-STRECKENTYP (14.12.): `OLY_ZEITFAHREN_TYP=alt` (bzw. aus/0/false/klassisch) heisst „neue Saisons nur die Klassik-Strecke“.
  if (disziplinId === "time-trial") {
    const t = lies(process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_TYP) || lies(process.env.OLY_ZEITFAHREN_TYP);
    return ["klassisch", "alt", "aus", "0", "false", "nein", "off", "aus-sofort", "alt-sofort", "klassisch-sofort"].includes(t);
  }
  if (disziplinId !== "hockey") return false;
  const w = lies(process.env.NEXT_PUBLIC_OLY_HOCKEY_MODUS) || lies(process.env.OLY_HOCKEY_MODUS);
  return ["feld", "spiel", "aus", "alt", "0", "false", "nein", "off", "aus-sofort", "feld-sofort", "spiel-sofort", "alt-sofort"].includes(w);
}

// ------------------------------------------------------------------------------------------------ Stempel

export type FormatVariantenStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** "spiel" = je Spiel gezogen; "standard" = der Stempel regiert nicht (laufende Saison beim Einfuehren, Schalter aus). */
  quelle: "spiel" | "standard";
  /** Die Disziplinen, die zu Saisonbeginn an der Ziehung teilnahmen (spaeter freigegebene warten auf die naechste Saison). */
  disziplinen: string[];
  /** Je Spieltag je Disziplin das gezogene Format (nur die Spiele des Spielplans; fehlt eins, wird es gleich nachgezogen). */
  ziehung: Record<string, Record<string, string>>;
  /** Saison-Modus fuer Formate mit mehr Modi als der Standard ({ hockey: "solo" }): gilt fuer alle Shootouts der Saison. */
  wertung: Record<string, FormatWertungsModus>;
  /** NOTBREMSE: ab diesem Spieltag (einschliesslich) gilt ueberall der Standard; `null` = keine. */
  standardAb: string | null;
};

type StempelQuelle =
  | {
      seasonState?:
        | (Partial<Pick<SeasonState, "seasonId" | "matchdayResults" | "disciplineSchedule">> & {
            formatVarianten?: FormatVariantenStempel | null;
          })
        | null;
      season?: { id?: string; matchdayIds?: readonly string[] } | null;
      matchdayState?: { matchdayId?: string | null } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: StempelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: StempelQuelle): FormatVariantenStempel | null {
  const s = gameState?.seasonState?.formatVarianten;
  const seasonId = saisonIdVon(gameState);
  if (!s || !seasonId || s.seasonId !== seasonId || (s.quelle !== "spiel" && s.quelle !== "standard")) return null;
  return s;
}

/** Die Spiele der Saison laut Spielplan: Spieltag -> Disziplinen. Ohne Spielplan alle Spieltage fuer jede Disziplin. */
function spieleDerSaison(gameState: StempelQuelle, seasonId: string, disziplinen: readonly string[]): Array<[string, string]> {
  const rows = (gameState?.seasonState?.disciplineSchedule ?? []).filter((r) => r.seasonId === seasonId);
  const aus: Array<[string, string]> = [];
  if (rows.length) {
    for (const r of rows) {
      for (const slot of [r.discipline1, r.discipline2]) {
        const d = slot?.disciplineId;
        if (d && disziplinen.includes(d)) aus.push([r.matchdayId, d]);
      }
    }
    return aus;
  }
  for (const md of gameState?.season?.matchdayIds ?? []) for (const d of disziplinen) aus.push([md, d]);
  return aus;
}

/** Die Ziehung einer ganzen Saison (rein): je Spiel des Spielplans das Format, dazu der Saison-Modus der Varianten. */
export function zieheSaison(
  gameState: StempelQuelle,
  seasonId: string,
): Pick<FormatVariantenStempel, "disziplinen" | "ziehung" | "wertung"> {
  const disziplinen = freigegebeneFormatDisziplinen();
  const ziehung: Record<string, Record<string, string>> = {};
  for (const [md, d] of spieleDerSaison(gameState, seasonId, disziplinen)) {
    (ziehung[md] ??= {})[d] = variantenGesperrt(d) ? FORMAT_VARIANTEN[d]!.standard : zieheFormat(seasonId, md, d, tauziehenInDerZiehung(gameState as never));
  }
  const wertung: Record<string, FormatWertungsModus> = {};
  for (const d of disziplinen) if (FORMAT_VARIANTEN[d]?.soloAnteil) wertung[d] = zieheFormatWertung(seasonId, d);
  return { disziplinen, ziehung, wertung };
}

/**
 * Der Stempel, den der Spielstand nach dem Laden bzw. Buchen traegt. Rein; `null` ohne bekannte Saison.
 *   - gueltiger Stempel: bleibt; nur die Notbremse setzt `standardAb` auf den naechsten ungewerteten Spieltag
 *   - kein Stempel, nichts gewertet (neues Spiel / Saisonwechsel): Ziehung je Spiel (Schalter aus: "standard")
 *   - kein Stempel, aber schon gewertet (laufender Spielstand von vor dem 29.11.): "standard" fuer die ganze Saison
 *   - stillgelegte Altfassung an einem UNGESPIELTEN Spieltag: dieser Spieltag wird neu gezogen (gebuchte bleiben)
 */
export function formatVariantenStempelNachLaden(
  gameState: StempelQuelle,
  schalter: FormatVariantenSchalter = formatVariantenSchalter(),
): FormatVariantenStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const gebucht = new Set(
    (gameState?.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId),
  );
  const vorhanden = gueltigerStempel(gameState);
  if (!vorhanden) {
    if (gebucht.size > 0 || schalter.art === "aus") {
      return { seasonId, quelle: "standard", disziplinen: [], ziehung: {}, wertung: {}, standardAb: null };
    }
    return { seasonId, quelle: "spiel", ...zieheSaison(gameState, seasonId), standardAb: null };
  }
  const bereinigt = ohneStillgelegte(vorhanden, gebucht);
  if (!schalter.sofort || bereinigt.quelle !== "spiel" || bereinigt.standardAb) return bereinigt;
  const ids = gameState?.season?.matchdayIds ?? [];
  const naechster = ids.find((id) => !gebucht.has(id)) ?? null;
  if (!naechster) return bereinigt;
  return { ...bereinigt, standardAb: naechster };
}

/** Ersetzt stillgelegte Altfassungen an ungespielten Spieltagen; ohne Treffer dasselbe Objekt. */
function ohneStillgelegte(stempel: FormatVariantenStempel, gebucht: ReadonlySet<string>): FormatVariantenStempel {
  let ziehung: FormatVariantenStempel["ziehung"] | null = null;
  for (const [md, zeile] of Object.entries(stempel.ziehung ?? {})) {
    if (gebucht.has(md)) continue;
    for (const [d, f] of Object.entries(zeile)) {
      if (!formatEintrag(d, f)?.stillgelegt || ziehbareFormate(d).some((x) => x.id === f)) continue;
      ziehung ??= { ...stempel.ziehung };
      ziehung[md] = { ...ziehung[md], [d]: zieheFormat(stempel.seasonId, md, d) };
    }
  }
  return ziehung ? { ...stempel, ziehung } : stempel;
}

/**
 * LADE-MIGRATION und BUCHUNG (save-repository.ts, legacy-matchday-result-apply-service.ts): setzt bzw. ergaenzt
 * `seasonState.formatVarianten`. Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert.
 * Nur Battle-Spielstaende (der Manager-Modus kennt die Arena nicht).
 */
export function stempleFormatVarianten<
  T extends { seasonState?: unknown; season?: unknown; scenarioMeta?: { gameMode?: string | null } | null },
>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = formatVariantenStempelNachLaden(gameState as StempelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { formatVarianten?: FormatVariantenStempel | null }).formatVarianten;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...(gameState.seasonState as object), formatVarianten: neu } };
}

/** Der wirksame Stempel (vorhanden oder der, den die Migration setzen wuerde). */
function stempelVon(gameState: StempelQuelle): FormatVariantenStempel | null {
  if (gameState?.scenarioMeta?.gameMode !== "battle") return null;
  return gueltigerStempel(gameState) ?? formatVariantenStempelNachLaden(gameState);
}

/** Ohne Spieltag: der aktuelle Spieltag des Spielstands (Einsatzliste, Arena ohne eigene Angabe). */
function spieltagVon(gameState: StempelQuelle, matchdayId: string | null | undefined): string | null {
  return matchdayId ?? gameState?.matchdayState?.matchdayId ?? null;
}

/**
 * Regiert der Stempel dieses Spiel? Nur in einer gezogenen Saison (`quelle: "spiel"`), fuer eine Disziplin, die zu
 * Saisonbeginn freigegeben war, und vor der Notbremse.
 */
export function formatVariantenRegieren(
  gameState: StempelQuelle,
  disziplinId: string | null | undefined,
  matchdayId?: string | null,
): boolean {
  if (!disziplinId) return false;
  const s = stempelVon(gameState);
  if (!s || s.quelle !== "spiel" || !s.disziplinen.includes(disziplinId)) return false;
  if (s.standardAb) {
    const ids = gameState?.season?.matchdayIds ?? [];
    const md = spieltagVon(gameState, matchdayId);
    const ab = ids.indexOf(s.standardAb);
    const hier = md ? ids.indexOf(md) : -1;
    // Unbekannter Spieltag nach der Notbremse: der zuletzt gueltige Zustand (Standard).
    if (ab >= 0 && (hier < 0 || hier >= ab)) return false;
  }
  return true;
}

/** Ob die Saison des Spielstands je Spiel zieht (fuer Anzeigen, die „diese Saison mit Format-Varianten“ sagen). */
export function formatVariantenSaison(gameState: StempelQuelle): boolean {
  return stempelVon(gameState)?.quelle === "spiel";
}

/**
 * DAS FORMAT EINES SPIELS -- die einzige Abfrage. Regiert der Stempel: das gezogene Format (fehlt die Zeile, wird mit
 * derselben Regel nachgezogen); sonst der Standard der Disziplin. `null` fuer Disziplinen ohne Registry-Eintrag.
 * Ohne `matchdayId` gilt der aktuelle Spieltag des Spielstands.
 */
export function formatVarianteFuer(
  gameState: StempelQuelle,
  disziplinId: string | null | undefined,
  matchdayId?: string | null,
): string | null {
  const standard = standardFormat(disziplinId);
  if (!standard || !disziplinId) return null;
  const md = spieltagVon(gameState, matchdayId);
  // Disziplin mit eigenem Format-Stempel (TDM): nicht gezogen, sondern vom Regel-Stempel bestimmt; IMMER dessen Antwort, auch
  // ausserhalb des Battle-Modus (Hash und Anker rechnen ueber `tdmFormatIdFuer`, die Abfrage darf nicht davon abweichen).
  const eigener = FORMAT_VARIANTEN[disziplinId]?.stempelFormat;
  if (eigener) return eigener(gameState, md);
  if (!md || !formatVariantenRegieren(gameState, disziplinId, md)) return standard;
  const s = stempelVon(gameState)!;
  const f = s.ziehung?.[md]?.[disziplinId] ?? zieheFormat(s.seasonId, md, disziplinId, tauziehenInDerZiehung(gameState as never));
  if (f === "seil" && !tauziehenAktivFuer(gameState as never, md)) return "schicht";
  return formatEintrag(disziplinId, f) ? f : standard;
}

/** Saison-Modus eines Formats mit mehr Modi als der Standard (Hockey-Shootout), aus dem Stempel; ohne Stempel Team-Score. */
export function formatSaisonWertung(gameState: StempelQuelle, disziplinId: string): FormatWertungsModus {
  const w = stempelVon(gameState)?.wertung?.[disziplinId];
  return w === "solo" ? "solo" : "team";
}

/**
 * ZUSAMMENSPIEL MIT DEM WERTUNGSMODUS (eine Stelle): der Saison-Modus bleibt je Saison; erlaubt das gezogene Format ihn
 * nicht, gilt Team-Score fuer dieses Spiel.
 */
export function formatErlaubtModus(
  disziplinId: string | null | undefined,
  formatId: string | null | undefined,
  modus: FormatWertungsModus,
): FormatWertungsModus {
  const f = formatEintrag(disziplinId, formatId);
  if (!f) return modus;
  return f.modi.includes(modus) ? modus : "team";
}

export type SpurtFormat = "klassisch" | "hatz" | "hyrox";

/**
 * SPURT IM KADER-UMSCHLAG: `{ spurtFormat }` in jeder Saison mit Ziehung, an der Spurt teilnimmt -- IMMER, auch fuer den
 * Huerdenlauf und nach der Notbremse (dann der Huerdenlauf), sonst zoege der Motor per Hash aus der Saat. In einer Saison ohne
 * Ziehung fehlt der Schluessel: der Motor zieht wie seit 16.11. per Hash, Umschlag und Eingabe-Hash bleiben byte-gleich.
 */
export function spurtFormatUmschlag(gameState: StempelQuelle, matchdayId?: string | null): { spurtFormat?: SpurtFormat } {
  const s = stempelVon(gameState);
  if (!s || s.quelle !== "spiel" || !s.disziplinen.includes("spurt")) return {};
  const f = formatVarianteFuer(gameState, "spurt", matchdayId);
  return f === "klassisch" || f === "hatz" || f === "hyrox" ? { spurtFormat: f } : {};
}

/** BASKETBALL: "dreier", wenn dieses Spiel als Dreier-Shootout gezogen ist (und der Stempel es regiert), sonst `null`. */
export function basketballFormatVarianteFuer(gameState: StempelQuelle, matchdayId?: string | null): "dreier" | null {
  return formatVariantenRegieren(gameState, "basketball", matchdayId) && formatVarianteFuer(gameState, "basketball", matchdayId) === "dreier"
    ? "dreier"
    : null;
}

/** Der Umschlag-Teil: `{ basketballFormat: "dreier" }` nur im Dreier-Shootout -- ein Standard-Umschlag bleibt byte-gleich. */
export function basketballFormatUmschlag(gameState: StempelQuelle, matchdayId?: string | null): { basketballFormat?: "dreier" } {
  return basketballFormatVarianteFuer(gameState, matchdayId) ? { basketballFormat: "dreier" } : {};
}

/** FOOTBALL: "goalline", wenn dieses Spiel als Goal-Line-Stand gezogen ist (und der Stempel es regiert), sonst `null`. */
export function footballFormatVarianteFuer(gameState: StempelQuelle, matchdayId?: string | null): "goalline" | null {
  return formatVariantenRegieren(gameState, "football", matchdayId) && formatVarianteFuer(gameState, "football", matchdayId) === "goalline"
    ? "goalline"
    : null;
}

/** Der Umschlag-Teil: `{ footballFormat: "goalline" }` nur im Goal-Line-Stand -- ein Standard-Umschlag bleibt byte-gleich. */
export function footballFormatUmschlag(gameState: StempelQuelle, matchdayId?: string | null): { footballFormat?: "goalline" } {
  return footballFormatVarianteFuer(gameState, matchdayId) ? { footballFormat: "goalline" } : {};
}

/** GEWICHTHEBEN: "schicht" bzw. "seil", wenn dieses Spiel so gezogen ist (und der Stempel es regiert), sonst `null` (Hantel). */
export function gewichthebenFormatVarianteFuer(gameState: StempelQuelle, matchdayId?: string | null): "schicht" | "seil" | null {
  if (!formatVariantenRegieren(gameState, "gewichtheben", matchdayId)) return null;
  const f = formatVarianteFuer(gameState, "gewichtheben", matchdayId);
  return f === "schicht" || f === "seil" ? f : null;
}

/** Der Umschlag-Teil: `{ gewichthebenFormat }` nur in Schicht und Tauziehen -- ein Hantel-Umschlag bleibt byte-gleich. */
export function gewichthebenFormatUmschlag(gameState: StempelQuelle, matchdayId?: string | null): { gewichthebenFormat?: "schicht" | "seil" } {
  const f = gewichthebenFormatVarianteFuer(gameState, matchdayId);
  return f ? { gewichthebenFormat: f } : {};
}

export type ZeitfahrenTyp = "flach" | "bergig" | "kopfstein" | "dirt";

const ZEITFAHREN_TYPEN: readonly string[] = ["flach", "bergig", "kopfstein", "dirt"];

/** NOTBREMSE `OLY_ZEITFAHREN_TYP=aus-sofort` (oder `alt-sofort`): der Umschlag meldet sofort die Klassik-Strecke (auch fuer schon gezogene Spiele). */
export function zeitfahrenTypNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZEITFAHREN_TYP"] ?? process.env["OLY_ZEITFAHREN_TYP"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort" || roh === "klassisch-sofort";
}

/** ZEITFAHREN: der gezogene Streckentyp dieses Spiels, oder `null` (Klassik, Stempel regiert nicht, Notbremse). EINE Quelle fuer Umschlag, Hash und Anzeige. */
export function zeitfahrenTypVarianteFuer(gameState: StempelQuelle, matchdayId?: string | null): ZeitfahrenTyp | null {
  if (zeitfahrenTypNotbremse()) return null;
  if (!formatVariantenRegieren(gameState, "time-trial", matchdayId)) return null;
  const f = formatVarianteFuer(gameState, "time-trial", matchdayId);
  return f && ZEITFAHREN_TYPEN.includes(f) ? (f as ZeitfahrenTyp) : null;
}

/** Der Umschlag-Teil: `{ zeitfahrenTyp }` nur in einem der vier Typen -- ein Klassik-Umschlag bleibt byte-gleich. */
export function zeitfahrenTypUmschlag(gameState: StempelQuelle, matchdayId?: string | null): { zeitfahrenTyp?: ZeitfahrenTyp } {
  const t = zeitfahrenTypVarianteFuer(gameState, matchdayId);
  return t ? { zeitfahrenTyp: t } : {};
}
