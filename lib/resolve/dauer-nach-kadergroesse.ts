/**
 * DAUER NACH KADERGROESSE (30.11., docs/design/dauer-nach-kadergroesse-30-11.md).
 *
 * Chris 30.11.: jede Disziplin dauert beim VOLLEN Kader (6) 3 bis 5 Minuten (Ziel um 4), bei natuerlicher Abspielgeschwindigkeit -- also mehr
 * INHALT statt Zeitlupe (Runden, Partien, Programme). Mit weniger Spielern ist ein Spiel entsprechend kuerzer und wird NICHT gestreckt:
 * die Blockzahl ist fuer jedes k die des vollen Kaders. Tabelle im Motor: `DAUER_BLOECKE`
 * (public/mockups/battle-mode.engine.js), hier gespiegelt; ein Waechter-Test vergleicht beide.
 *
 * VIER STUFEN: "neu2" (Vorgabe seit 01.12.) = "neu" plus TDM als Best of 3 Gefechte (docs/design/dauer-tdm-minidm-01-12.md), I-Spy (zwei Hallen) und Breaking (Tag-Team: mehr Umlaeufe
 * bei weiter steigender Eskalation, Gauntlet: zwei Ketten, docs/design/dauer-breaking-ispy-01-12.md); "neu" = der Stand vom 30.11. (fuenf Buehnen-Disziplinen; Saisons, die so
 * gestempelt sind, behalten ihn: gebuchte Spieltage bleiben unveraendert, Fingerabdruck `DAUER-NEU`/`TDM-EINZEL`); "alt" = Stand vor dem 30.11. (bit-gleich, `DAUER-ALT`).
 * Ein Spielstand, der schon "neu" gestempelt ist, behaelt es bis zum naechsten Saisonwechsel (gebuchte Spieltage bleiben); danach "neu2".
 * EIN STEMPEL im Spielstand (`seasonState.dauerRegel`, `{ seasonId, regel }`), gesetzt beim Anlegen eines Spiels und beim Saisonwechsel
 * (`stempleDauerRegel`). Neues Spiel ab Saison 1, laufender Spielstand ab dem NAECHSTEN Saisonwechsel, gebuchte Spieltage behalten ihre
 * Regel. Host, Chromium-Runner und Node-Motor lesen `dauerRegelFuer()` und reichen sie im Kader-Umschlag als `formatByDisciplineId.dauer`.
 *
 * SCHALTER (nur Server; im Browser `NEXT_PUBLIC_OLY_DAUER_REGEL`):
 *   OLY_DAUER_REGEL nicht gesetzt | "neu2" | "an"  neue Saisons mit Bloecken nach k inkl. Breaking und I-Spy (Vorgabe)
 *   "neu"                                          neue Saisons mit dem Stand vom 30.11. (fuenf Disziplinen)
 *   "alt" | "aus" | "0" | "false"                  neue Saisons wie vor dem 30.11.
 *   "aus-sofort"                                   Notbremse: jeder Rechenweg rechnet sofort "alt"
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import { ispyRuheAktivFuer } from "@/lib/resolve/ispy-ruhe";
import { ISPY_GEMEINSAM_AB_JE_SEITE, ispyGemeinsamAktivFuer } from "@/lib/resolve/ispy-gemeinsam";
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { buehneInhaltFuer, istBuehneInhaltDisziplin } from "@/lib/resolve/buehne-inhalt";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { tdmFaelltFuer } from "@/lib/resolve/tdm-faellt";
import { tdmFormatIdFuer } from "@/lib/resolve/tdm-format";
import dauerWertFaktorJson from "@/data/generated/dauer-wert-faktor.json";

export type DauerRegel = "alt" | "neu" | "neu2";
export type DauerSchalter = DauerRegel | "aus-sofort";
export type DauerStempel = { seasonId: string; regel: DauerRegel };

/** Die Disziplinen, die ihre Blockzahl nach k richten (Spiegel von `DAUER_BLOECKE` im Motor). */
export const DAUER_DISZIPLINEN = ["showcase", "speed-schach", "eiskunstlauf", "fechten", "tennis"] as const;
/** Dazu kommen unter der Regel "neu2" (01.12.) I-Spy (zwei Hallen) und Breaking (Tag-Team bzw. Gauntlet): eigene Kennung, weil sie nicht ueber Bloecke nach k laufen. */
export const DAUER_DISZIPLINEN_NEU2 = [...DAUER_DISZIPLINEN, "i-spy", "breaking"] as const;
export type DauerDisziplin = (typeof DAUER_DISZIPLINEN_NEU2)[number];

/**
 * [Bloecke] bzw. [Bloecke, Durchgaenge je Block] -- fuer JEDE Kadergroesse dieselbe Zahl (Chris 30.11.: das Band gilt beim vollen Kader; mit
 * weniger Spielern ist ein Spiel entsprechend kuerzer und wird nicht gestreckt).
 */
export const DAUER_BLOECKE: Readonly<Record<(typeof DAUER_DISZIPLINEN)[number], readonly number[]>> = {
  showcase: [4],
  "speed-schach": [3],
  eiskunstlauf: [3],
  fechten: [2],
  tennis: [3, 4],
};

/** Regel "neu2" (01.12.): dieselbe Tabelle plus I-Spy mit zwei Hallen zu je 20 Zuegen (Spiegel von `DAUER_BLOECKE_NEU2` im Motor). Breaking hat keine Bloecke (s. Motor `DAUER_BREAKING_*`). */
export const DAUER_BLOECKE_NEU2: Readonly<Record<string, readonly number[]>> = { ...DAUER_BLOECKE, "i-spy": [2, 22] };

/** Gehoert die Disziplin zu irgendeiner Dauer-Regel (fuenf vom 30.11. oder I-Spy/Breaking vom 01.12.)? Fuer Umschlag, Hash und Anker. */
export function istDauerDisziplin(d: string | null | undefined): d is DauerDisziplin {
  return !!d && (DAUER_DISZIPLINEN_NEU2 as readonly string[]).includes(d);
}

/** Wirkt die Regel auf diese Disziplin? "neu" auf die fuenf vom 30.11., "neu2" auf alle sieben, "alt" auf keine. */
export function dauerBetrifft(regel: DauerRegel, d: string | null | undefined): boolean {
  if (!d || regel === "alt") return false;
  if ((DAUER_DISZIPLINEN as readonly string[]).includes(d)) return true;
  return regel === "neu2" && (d === "i-spy" || d === "breaking");
}

/**
 * Die Disziplinen, die erst ab der Stufe "neu2" (01.12.) eine neue Dauer haben. TDM: Serie aus drei bis fuenf Gefechten (Motor `TDM_SERIE`); Mini-DM: lange
 * Rollenrunden (rund 20 Takte, natuerliches Tempo) und ein Finale der besten zwei Teams (Motor `ffaLang`, docs/design/dauer-minidm-01-12.md). Beide nur zusammen
 * mit der neuen Kampf-Regel (die alte Zielwahl rechnet ein Gefecht bzw. kurze Runden). Weitere Disziplinen der Stufe "neu2" tragen sich hier ein.
 */
export const DAUER_NEU2_DISZIPLINEN = ["tdm", "mini-dm"] as const;
export type DauerNeu2Disziplin = (typeof DAUER_NEU2_DISZIPLINEN)[number];
export function istDauerNeu2Disziplin(d: string | null | undefined): d is DauerNeu2Disziplin {
  return !!d && (DAUER_NEU2_DISZIPLINEN as readonly string[]).includes(d);
}
/** Eine Disziplin, an der die Dauer-Regel im Umschlag mitreist (Stufe "neu" oder "neu2"). */
export function hatDauerRegel(d: string | null | undefined): boolean {
  return istDauerDisziplin(d) || istDauerNeu2Disziplin(d);
}

/**
 * Vorgabe ohne Schalter: "neu2" (Chris 30.11./01.12.: 3 bis 5 Minuten, Ziel 4). Die PP-/E1-Anker lesen dazu die gemessenen Wert-Faktoren
 * (`dauerWertFaktor`, data/generated/dauer-wert-faktor.json, Skript scripts/miss-dauer-wert-faktor.mjs).
 */
export const DAUER_REGEL_VORGABE: DauerRegel = "neu2";

function leseSchalter(wert: string | undefined): DauerSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  if (w === "neu") return "neu";
  return "neu2";
}

export function dauerSchalter(): DauerSchalter {
  return leseSchalter(process.env.NEXT_PUBLIC_OLY_DAUER_REGEL) ?? leseSchalter(process.env.OLY_DAUER_REGEL) ?? DAUER_REGEL_VORGABE;
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { dauerRegel?: DauerStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

const saisonIdVon = (g: RegelQuelle): string | null => g?.seasonState?.seasonId ?? g?.season?.id ?? null;

function gueltigerStempel(g: RegelQuelle): DauerStempel | null {
  const s = g?.seasonState?.dauerRegel;
  const id = saisonIdVon(g);
  if (!s || !id || s.seasonId !== id || (s.regel !== "alt" && s.regel !== "neu" && s.regel !== "neu2")) return null;
  return s;
}

/**
 * Stempel nach dem Laden: ein gueltiger bleibt; neue Saison (nichts gewertet) -> Regel des Schalters; begonnene Saison ohne Stempel -> "alt".
 * ERWEITERUNG 01.12. ("neu" -> "neu2"): eine Saison, die mit "neu" gestempelt wurde, behaelt "neu", sobald ein Spieltag gebucht ist (gebuchte Spieltage
 * bleiben unveraendert, die Erweiterung greift ab dem naechsten Saisonwechsel); ohne gebuchten Spieltag zieht sie auf "neu2" nach.
 */
export function dauerStempelNachLaden(g: RegelQuelle, schalter: DauerSchalter = dauerSchalter()): DauerStempel | null {
  const seasonId = saisonIdVon(g);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(g);
  const gebucht = (g?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (vorhanden) {
    if (vorhanden.regel === "neu" && !gebucht && schalter === "neu2") return { seasonId, regel: "neu2" };
    return vorhanden;
  }
  return { seasonId, regel: gebucht || schalter === "alt" || schalter === "aus-sofort" ? "alt" : schalter };
}

type Stempelbar = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

/** LADE-MIGRATION und Buchung: rein, idempotent, nur Battle-Spielstaende. */
export function stempleDauerRegel<T extends Stempelbar>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = dauerStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { dauerRegel?: DauerStempel | null }).dauerRegel;
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, dauerRegel: neu } };
}

/** Die Regel der laufenden Saison -- die einzige Abfrage fuer Umschlag, Eingabe-Hash, Anker und Anzeige. Notbremse: immer "alt". */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function dauerRegelFuer(gameState: RegelQuelle, _matchdayId?: string | null): DauerRegel {
  const schalter = dauerSchalter();
  if (schalter === "aus-sofort") return "alt";
  const gueltig = gueltigerStempel(gameState);
  if (gueltig) return gueltig.regel;
  if (gameState?.scenarioMeta?.gameMode !== "battle") return schalter;
  return dauerStempelNachLaden(gameState, schalter)?.regel ?? schalter;
}

/** Bloecke (und ggf. Durchgaenge je Block) einer Disziplin nach der Regel; `null` bei "alt" oder fremder Disziplin. */
export function dauerBloeckeFuer(regel: DauerRegel, d: string): readonly number[] | null {
  if (regel === "alt") return null;
  return (regel === "neu2" ? DAUER_BLOECKE_NEU2 : (DAUER_BLOECKE as Readonly<Record<string, readonly number[]>>))[d] ?? null;
}

/**
 * Wirkt die Dauer-Regel an diesem Spieltag fuer diese Disziplin? Regel "neu" UND (bei Showcase/Speed-Schach) nicht der aeltere Stempel
 * `buehneInhalt` auf "alt" (ein Block gewinnt, wie im Motor).
 */
export function dauerWirksam(
  gameState: Parameters<typeof dauerRegelFuer>[0] & Parameters<typeof buehneInhaltFuer>[0] & Parameters<typeof kampfRegelFuer>[0],
  d: string | null | undefined,
  matchdayId?: string | null,
): boolean {
  const regel = dauerRegelFuer(gameState, matchdayId);
  if (regel === "alt") return false;
  // TDM-Serie und Mini-DM-Finale: nur in der Stufe "neu2" und mit der neuen Kampf-Regel (die alte Zielwahl rechnet ein Gefecht bzw. kurze Runden, wie der Motor
  // `tdmSerieAktiv` und `mdffaDauerNeu2`).
  if (istDauerNeu2Disziplin(d)) return regel === "neu2" && kampfRegelFuer(gameState, matchdayId) === "neu";
  if (!istDauerDisziplin(d)) return false;
  if (!dauerBetrifft(dauerRegelFuer(gameState, matchdayId), d)) return false;
  return !(istBuehneInhaltDisziplin(d) && buehneInhaltFuer(gameState, d, matchdayId) === "alt");
}

/** Gemessene Verhaeltnisse (Regel "neu" gegen "alt") der Roh-Werte je Disziplin und k: p50, p99,5 (Anker der PP-Kurve) und Marge (E1). */
export type DauerWertFaktor = {
  p50: number;
  p995: number;
  marge: number;
  /** Quantile p1..p99,5 der Roh-Werte unter der alten (`qAlt`) und der neuen Blockzahl (`qNeu`): Grundlage der Quantil-Abbildung. */
  qAlt?: readonly number[];
  qNeu?: readonly number[];
};
const FAKTOREN = (dauerWertFaktorJson as { faktoren: Record<string, Record<string, DauerWertFaktor>> }).faktoren;

/**
 * Schluessel der Faktoren-Tabelle: Disziplin, bei Breaking dazu das Format (Tag-Team = "breaking", Gauntlet = "breaking-gauntlet": eigene Referenz, eigene Anker).
 * "alt" gilt hier fuer den Stand der Referenz (bei I-Spy/Breaking: die Regel "neu" vom 30.11.), "neu" fuer die Regel "neu2".
 * TENNIS-NEU2 (07.12., docs/design/tennis-rho-sym-07-12.md): unter "neu2" staucht der Motor den Wurf je Ballwechsel (`wurfStreuung`), unter "neu" nicht.
 * Die Roh-Verteilung unterscheidet sich, deshalb traegt "neu2" einen eigenen Faktor ("tennis-neu2": "alt" gegen "neu2"); "tennis" bleibt "alt" gegen "neu".
 */
export const DAUER_FAKTOR_SCHLUESSEL = [...DAUER_DISZIPLINEN, "i-spy", "i-spy-ruhe", "breaking", "breaking-gauntlet", "tennis-neu2", "tdm-respawn", "tdm-respawn-faellt"] as const;

/** Die Faktoren, mit denen die Anker der alten Blockzahl auf die Blockzahl nach k skaliert werden; `null` = nichts zu skalieren. */
export function dauerWertFaktor(d: string, k: number | null | undefined): DauerWertFaktor | null {
  if (!(DAUER_FAKTOR_SCHLUESSEL as readonly string[]).includes(d) && !hatDauerRegel(d)) return null;
  const kk = Math.max(2, Math.min(6, Math.round(k ?? 6) || 6));
  return FAKTOREN[d]?.[String(kk)] ?? null;
}

/**
 * Wirksamer Faktor eines Spieltags (`null`, wo die Regel die Disziplin nicht betrifft). E1-Margen skalieren nur dort, wo die Marge in Punkten steht
 * (Showcase, Eiskunstlauf, I-Spy) bzw. in Lebenden ueber zwei Runden (Breaking, beide Formate: der Seitenstand ist die Summe zweier Kaempfe, die Marge waechst).
 */
export function dauerWertFaktorFuer(
  gameState: Parameters<typeof dauerWirksam>[0],
  d: string | null | undefined,
  k: number | null | undefined,
  matchdayId?: string | null,
): DauerWertFaktor | null {
  // TDM-FORMAT RESPAWN (13.12., lib/resolve/tdm-format.ts): eigene Quantil-Abbildung (`faktoren["tdm-respawn"]`), unabhaengig von der Dauer-Regel (die Serie gibt es dort nicht).
  if (d === "tdm" && tdmFormatIdFuer(gameState, matchdayId) === "respawn") {
    // TDM FAELLT SCHNELLER (30.12.): andere Verteilung der Beitraege, eigene Abbildung.
    const fr = dauerWertFaktor(tdmFaelltFuer(gameState, matchdayId) === "neu" ? "tdm-respawn-faellt" : "tdm-respawn", k);
    return fr ? { ...fr, marge: 1 } : null;
  }
  // ISPY_RUHE (27.12., lib/resolve/ispy-ruhe.ts): die ruhige Schatzsuche bucht viel kleinere Roh-Summen, eigene Quantil-Abbildung.
  if (d === "i-spy" && ispyRuheAktivFuer(gameState as Parameters<typeof ispyRuheAktivFuer>[0], matchdayId)) {
    // Gemeinsame Raetsel verteilen anders viele Punkte (ein Raum statt zwei), deshalb eine eigene Abbildung.
    const gemeinsam = ispyGemeinsamAktivFuer(gameState as Parameters<typeof ispyGemeinsamAktivFuer>[0], matchdayId)
      && (k == null || k >= ISPY_GEMEINSAM_AB_JE_SEITE);
    return dauerWertFaktor(gemeinsam ? "i-spy-gemeinsam" : "i-spy-ruhe", k);
  }
  if (!d || !dauerWirksam(gameState, d, matchdayId)) return null;
  const schluessel = d === "breaking" && breakingFormatFuer(gameState as Parameters<typeof breakingFormatFuer>[0], matchdayId) === "gauntlet" ? "breaking-gauntlet"
    : d === "tennis" && dauerRegelFuer(gameState, matchdayId) === "neu2" ? "tennis-neu2" : d;
  const f = dauerWertFaktor(schluessel, k);
  if (!f) return null;
  return schluessel === "showcase" || schluessel === "eiskunstlauf" || schluessel === "i-spy" || schluessel === "breaking" || schluessel === "breaking-gauntlet" ? f : { ...f, marge: 1 };
}

/** Stueckweise lineare Abbildung `von` -> `nach` (beide aufsteigend); ausserhalb linear mit der Steigung des Randstuecks, nie unter 0. */
function abbilden(wert: number, von: readonly number[], nach: readonly number[]): number {
  const xs: number[] = [];
  const ys: number[] = [];
  von.forEach((x, i) => {
    if (xs.length === 0 || x > xs[xs.length - 1]!) {
      xs.push(x);
      ys.push(nach[i]!);
    }
  });
  if (xs.length < 2) return wert;
  const steigung = (a: number, b: number) => (ys[b]! - ys[a]!) / (xs[b]! - xs[a]!);
  let i = xs.findIndex((x) => wert <= x);
  if (i === -1) i = xs.length - 1;
  else if (i === 0) i = 1;
  const a = i - 1;
  const y = ys[a]! + steigung(a, i) * (wert - xs[a]!);
  return Math.max(0, y);
}

/** Ein Roh-Wert der neuen Blockzahl als Wert der Skala, auf der die PP-Referenz und die C2-Anker gezogen sind (gleiche Lage in der Verteilung). */
export function dauerWertAufAlt(f: DauerWertFaktor, wert: number): number {
  return f.qAlt && f.qNeu ? abbilden(wert, f.qNeu, f.qAlt) : wert / f.p50;
}

/** Umkehrung (fuer die HUD-Quantile der Referenz): ein Wert der alten Skala als Wert der neuen Blockzahl. */
export function dauerWertAufNeu(f: DauerWertFaktor, wertAlt: number): number {
  return f.qAlt && f.qNeu ? abbilden(wertAlt, f.qAlt, f.qNeu) : wertAlt * f.p50;
}

/**
 * E1-Anker-Variante (01.12.): ein TDM-Spieltag mit der Best-of-3-Serie rechnet mit den Margen der Serie (Differenz gewonnener Gefechte, Anker
 * `duellSerie`), ein Mini-DM-Spieltag mit langen Runden und Finale mit den Spannen mit Finale (Anker `podSerie`); alle anderen Spieltage behalten ihre Anker.
 * Gezeigt = gebucht, wie die Regel des Spieltags.
 */
export function dauerAnkerVariante(
  gameState: Parameters<typeof dauerWirksam>[0],
  d: string | null | undefined,
  matchdayId?: string | null,
): "serie" | undefined {
  if (d === "tdm" && tdmFormatIdFuer(gameState, matchdayId) === "respawn") return undefined;   // Respawn hat eigene Anker (`tdmAnkerRespawn`), nie die der Serie
  return (d === "tdm" || d === "mini-dm") && dauerWirksam(gameState, d, matchdayId) ? "serie" : undefined;
}

/**
 * Spielt dieser Spieltag die TDM-Serie (Best of 3)? Fuer die Texte (`wertungsModusAnzeige`): `undefined` bei jeder anderen Disziplin,
 * sonst dieselbe Antwort, die die Buchung (`dauerAnkerVariante`/`dauerWirksam`) gibt. Regel alt/neu = ein Einzelgefecht.
 */
export function tdmSerieFuer(
  gameState: Parameters<typeof dauerWirksam>[0],
  d: string | null | undefined,
  matchdayId?: string | null,
): boolean | "respawn" | undefined {
  if (d === "tdm" && tdmFormatIdFuer(gameState, matchdayId) === "respawn") return "respawn";
  return d === "tdm" ? dauerAnkerVariante(gameState, d, matchdayId) === "serie" : undefined;
}

/** E1-Anker-Variante des Formats Respawn (13.12.): `"respawn"` fuer einen TDM-Spieltag in diesem Format, sonst `undefined` (dann gelten die uebrigen Regeln der Anker-Wahl). */
export function tdmAnkerRespawn(gameState: Parameters<typeof dauerWirksam>[0], d: string | null | undefined, matchdayId?: string | null): "respawn" | "respawnFaellt" | undefined {
  if (d !== "tdm" || tdmFormatIdFuer(gameState, matchdayId) !== "respawn") return undefined;
  return tdmFaelltFuer(gameState, matchdayId) === "neu" ? "respawnFaellt" : "respawn";
}
