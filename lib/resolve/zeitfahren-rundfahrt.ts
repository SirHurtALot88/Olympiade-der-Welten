/**
 * ZEITFAHREN-RUNDFAHRT (14.12., Scheibe R1, docs/design/zeitfahren-rundfahrt-14-12.md).
 *
 * Chris 14.12., woertlich (Auszug): „Zeitfahren kann erste, zweite oder dritte sein. [...] Zeitfahren selber muss keine Rundfahrt sein. [...] Es gibt einen
 * Start und ein Ziel.“ -- „Es kann Rundkurse geben, es muss nicht.“ -- Kapitaen bestimmt das Spiel selbst, keine Bonussekunden.
 * Festes Gesetz: die Disziplin hat IMMER drei Etappen, genau EINE davon ist ein Zeitfahren, zwei sind keins (Feld-Etappen).
 *
 * WAS DIESE SCHEIBE KANN: je Spiel einen Satz aus drei Etappen ziehen (Art, Streckentyp, Gebiet), die Etappen nacheinander fahren (der Motor
 * baut nach jedem Ziel das naechste Rennen, kein Sprung zur naechsten Disziplin) und die Zeiten summieren; die Wertung (`bahnRangliste`, 80/20)
 * laeuft auf der Gesamtzeit. Feld-Etappen laufen in R1 noch im heutigen Intervallstart; Massenstart, Windschatten und Fahrertypen kommen mit R5 bis R7.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.zeitfahrenRundfahrt`, Wechselliste), gesetzt beim Anlegen eines Spiels und beim
 * Saisonwechsel; die Lade-Migration holt alte Staende nach. Der SATZ steht nicht im Spielstand, er wird je Spiel aus (Saison, Spieltag) gezogen
 * (`zeitfahrenRundfahrtSatzFuer`, rein, wie die Format-Ziehung) und reist im Kader-Umschlag `formatByDisciplineId.zeitfahrenRundfahrt` und im
 * Eingabe-Hash. Host, Chromium-Runner und Node-Motor lesen dieselbe Funktion.
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`). Der Stempel BLEIBT AUS, bis die
 * Abnahme steht (R8).
 *
 * SCHALTER `OLY_ZEITFAHREN_RUNDFAHRT` (Server; im Browser `NEXT_PUBLIC_OLY_ZEITFAHREN_RUNDFAHRT`):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   keine Rundfahrt, das einzelne Zeitfahren wie heute (Standard)
 *   "rundfahrt" | "an" | "neu"                       neue Saisons als Rundfahrt (ab dem naechsten gewerteten Spieltag bzw. Saisonwechsel)
 *   "aus-sofort"                                     NOTBREMSE: jeder Rechenweg rechnet sofort wieder das einzelne Zeitfahren (auch gestempelte Spiele)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ziehe } from "@/lib/resolve/format-varianten";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ZeitfahrenRundfahrt = "aus" | "rundfahrt";

export type ZeitfahrenRundfahrtWechsel = RegelWechsel<ZeitfahrenRundfahrt>;

export type ZeitfahrenRundfahrtStempel = RegelStempel<ZeitfahrenRundfahrt>;

export const ZEITFAHREN_RUNDFAHRT_VORGABE: ZeitfahrenRundfahrt = "aus";

const kern = definiereRegelStempel<ZeitfahrenRundfahrt>({
  feld: "zeitfahrenRundfahrt",
  envName: "OLY_ZEITFAHREN_RUNDFAHRT",
  altWert: "aus",
  neuWert: "rundfahrt",
  vorgabe: ZEITFAHREN_RUNDFAHRT_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zeitfahrenRundfahrtSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function zeitfahrenRundfahrtStempelNachLaden(gameState: RegelStempelQuelle, schalter: ZeitfahrenRundfahrt = zeitfahrenRundfahrtSchalter()): ZeitfahrenRundfahrtStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.zeitfahrenRundfahrt`. Rein und idempotent. */
export function stempleZeitfahrenRundfahrt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/**
 * NOTBREMSE `OLY_ZEITFAHREN_RUNDFAHRT=aus-sofort`: die einzige Stelle, die den Prozess fragt (wie `zeitfahrenTypNotbremse`). Wirkt sofort fuer jeden
 * Spielstand; der Stempel bleibt gespeichert.
 */
export function zeitfahrenRundfahrtNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZEITFAHREN_RUNDFAHRT"] ?? process.env["OLY_ZEITFAHREN_RUNDFAHRT"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function zeitfahrenRundfahrtFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ZeitfahrenRundfahrt {
  if (zeitfahrenRundfahrtNotbremse()) return "aus";
  return kern.fuer(gameState, matchdayId);
}

// ------------------------------------------------------------------------------------------------ Satz

export type RundfahrtEtappenArt = "zeitfahren" | "feld";
export type RundfahrtTyp = "klassisch" | "flach" | "bergig" | "kopfstein" | "dirt";
export type RundfahrtGebiet = "hoellenschlund" | "frostpass" | "wuestenpfad" | "moorwald";

/**
 * WERTUNGSMODUS DER RUNDFAHRT (R5, Chris 14.12./15.12.): "team" = Gesamtzeit mit Peloton (im Feld zusammen ins Ziel heisst gleiche Zeit), "solo" = Punkte je Etappe nach Platz
 * (Platz 1 = 12 Punkte bis Platz 12 = 1 Punkt, Summe der drei Etappen). Der Modus wird je Spiel aus dem Seed gezogen (50 zu 50) und steht in jeder der drei Etappen gleich,
 * damit der Kader-Umschlag und der Eingabe-Hash ihn tragen, ohne ein weiteres Feld.
 */
export type RundfahrtModus = "solo" | "team";

export type RundfahrtEtappe = { art: RundfahrtEtappenArt; typ: RundfahrtTyp; gebiet: RundfahrtGebiet; modus: RundfahrtModus };

/** Ein Satz hat immer genau drei Etappen, genau eine davon ein Zeitfahren (Chris, 14.12.). */
export type RundfahrtSatz = { id: string; etappen: [RundfahrtEtappe, RundfahrtEtappe, RundfahrtEtappe] };

export const RUNDFAHRT_ETAPPEN = 3;
export const RUNDFAHRT_GEBIETE: readonly RundfahrtGebiet[] = ["hoellenschlund", "frostpass", "wuestenpfad", "moorwald"];

/**
 * Die drei Satz-Arten aus dem Konzept (Abschnitt 3.1): Streckentyp des Zeitfahrens und die zwei Feld-Etappen in ihrer Reihenfolge.
 * Wo das Zeitfahren liegt (Etappe 1, 2 oder 3), zieht der Seed; die Feld-Etappen behalten ihre Reihenfolge.
 */
export const RUNDFAHRT_SAETZE: ReadonlyArray<{ id: string; zeitfahren: RundfahrtTyp; feld: readonly [RundfahrtTyp, RundfahrtTyp] }> = [
  { id: "klassiker", zeitfahren: "flach", feld: ["kopfstein", "flach"] },
  { id: "bergtour", zeitfahren: "flach", feld: ["kopfstein", "bergig"] },
  { id: "dreckstour", zeitfahren: "klassisch", feld: ["dirt", "bergig"] },
];

/**
 * DIE ZIEHUNG EINES SPIELS (rein, deterministisch): Satz-Art, Platz des Zeitfahrens (1 bis 3) und drei verschiedene Gebiete.
 * Gleiche Saison und gleicher Spieltag ergeben immer denselben Satz; ein gebuchtes Spiel behaelt ihn.
 */
export function zieheRundfahrtSatz(seasonId: string, matchdayId: string): RundfahrtSatz {
  const wahl = RUNDFAHRT_SAETZE[ziehe(`rundfahrt-satz|${seasonId}|${matchdayId}`, RUNDFAHRT_SAETZE.length)]!;
  const platz = ziehe(`rundfahrt-platz|${seasonId}|${matchdayId}`, RUNDFAHRT_ETAPPEN);
  // Drei der vier Gebiete, keins doppelt: Fisher-Yates ueber die vier, die ersten drei zaehlen.
  const gebiete = [...RUNDFAHRT_GEBIETE];
  for (let i = gebiete.length - 1; i > 0; i -= 1) {
    const j = ziehe(`rundfahrt-gebiet|${seasonId}|${matchdayId}|${i}`, i + 1);
    [gebiete[i], gebiete[j]] = [gebiete[j]!, gebiete[i]!];
  }
  const modus: RundfahrtModus = ziehe(`rundfahrt-modus|${seasonId}|${matchdayId}`, 2) === 0 ? "solo" : "team";
  let feldIdx = 0;
  const etappen = [0, 1, 2].map((i): RundfahrtEtappe =>
    i === platz
      ? { art: "zeitfahren", typ: wahl.zeitfahren, gebiet: gebiete[i]!, modus }
      : { art: "feld", typ: wahl.feld[feldIdx++]!, gebiet: gebiete[i]!, modus },
  ) as RundfahrtSatz["etappen"];
  return { id: wahl.id, etappen };
}

type SatzQuelle = RegelStempelQuelle & { matchdayState?: { matchdayId?: string | null } | null };

/** ZEITFAHREN: der Satz dieses Spiels, oder `null` (Stempel steht auf aus, Notbremse, keine Saison). EINE Quelle fuer Umschlag, Hash und Anzeige. */
export function zeitfahrenRundfahrtSatzFuer(gameState: SatzQuelle, matchdayId?: string | null): RundfahrtSatz | null {
  if (zeitfahrenRundfahrtFuer(gameState, matchdayId) !== "rundfahrt") return null;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  const md = matchdayId ?? gameState?.matchdayState?.matchdayId ?? null;
  if (!seasonId || !md) return null;
  return zieheRundfahrtSatz(seasonId, md);
}

/** Der Umschlag-Teil: `{ zeitfahrenRundfahrt: [drei Etappen] }` nur in einer Rundfahrt -- ein Umschlag ohne Rundfahrt bleibt byte-gleich. */
export function zeitfahrenRundfahrtUmschlag(gameState: SatzQuelle, matchdayId?: string | null): { zeitfahrenRundfahrt?: RundfahrtEtappe[] } {
  const satz = zeitfahrenRundfahrtSatzFuer(gameState, matchdayId);
  return satz ? { zeitfahrenRundfahrt: satz.etappen.map((e) => ({ ...e })) } : {};
}
