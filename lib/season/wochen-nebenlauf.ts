/**
 * DAS ENDE EINER WOCHE OHNE SPIEL IM NEBENLAUF (27.12.). Winterpause und Postseason 1–2 rechnen 30 bis 210 Sekunden am Stück; im
 * Server-Prozess beantwortete der Server solange niemandem. Deshalb rechnet ein eigener Prozess (`scripts/wochen-lauf.ts`,
 * dieselbe Funktion `rechneWoche`), die Route wartet darauf.
 *
 *  - SPERRE: solange er rechnet, schreibt der Server diesen Spielstand nicht (`lib/persistence/schreibsperre.ts`).
 *  - REIHE: rechnet schon etwas anderes Großes, wartet die Woche (`rechen-reihe.ts`); die Sperre gilt dabei schon.
 *  - ALLES ODER NICHTS: der Lauf schreibt einmal am Ende.
 *  - RUECKWEG: `OLY_WOCHEN_NEBENLAUF=aus`, außerhalb von `NODE_ENV=production` nur mit `=an`. Aus, unter 1300 MB frei oder Kind
 *    gescheitert, ohne geschrieben zu haben: der bisherige Weg im Server-Prozess.
 */
import { allesOderNichtsLaeuft } from "@/lib/persistence/gesammelt-speichern";
import { entsperreSpielstand, schreibsperreGrund, sperreSpielstand } from "@/lib/persistence/schreibsperre";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import type { PersistenceService } from "@/lib/persistence/types";
import { starteRechenKind, type KindErgebnis } from "@/lib/season/rechen-kind";
import type { KalenderWoche } from "@/lib/season/saison-kalender";
import { schliesseAbendWocheAb, schliesseAufstiegsWocheAb } from "@/lib/season/saisonende-wirkungen";
import { fuehreWinterpausenWocheAus } from "@/lib/season/winterpause-wirkung";

export const WOCHEN_LAUF_MELDUNG = "Die Klubs verhandeln gerade. Bitte warte, bis die Woche fertig ist.";
export const WOCHEN_ERGEBNIS_KENNUNG = "WOCHEN_ERGEBNIS ";
/** Wie beim Kauflauf zum Saisonstart. */
const MIN_FREI_MB_STANDARD = 1300;
/** Ein hängendes Kind hielte die Sperre für immer. */
const ZEITGRENZE_MS = 15 * 60_000;

export type Woche = Pick<KalenderWoche, "art" | "imBlock">;
export type WochenErgebnis = KindErgebnis & { meldungen?: string[] };
type Starter = (input: { saveId: string; woche: Woche }) => Promise<WochenErgebnis>;

/** Hat diese Woche eine lange Rechnung? */
export function istRechenWoche(woche: Woche): boolean {
  return woche.art === "winterpause" || (woche.art === "postseason" && woche.imBlock <= 2);
}

/** Die Rechnung selbst, im Server wie im Kind dieselbe. */
export async function rechneWoche(saveId: string, persistence: PersistenceService, woche: Woche): Promise<string[]> {
  if (woche.art === "winterpause") {
    fuehreWinterpausenWocheAus({ saveId, persistence, woche: woche.imBlock as 1 | 2 | 3 });
    return [];
  }
  return woche.imBlock === 1 ? schliesseAufstiegsWocheAb(saveId, persistence) : schliesseAbendWocheAb(saveId, persistence);
}

export function wochenNebenlaufAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_WOCHEN_NEBENLAUF?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

function speicherHindernis(): string | null {
  const noetig = Number(process.env.OLY_WOCHEN_NEBENLAUF_MIN_FREI_MB?.trim() || MIN_FREI_MB_STANDARD);
  const frei = freierSpeicherMb(noetig);
  return frei >= noetig ? null : `zu wenig Speicher frei (${frei} von ${noetig} MB)`;
}

const starteProzess: Starter = ({ saveId, woche }) =>
  starteRechenKind<WochenErgebnis>({
    skript: "wochen-lauf",
    argumente: [saveId, woche.art, String(woche.imBlock)],
    heapMb: 2048,
    ergebnisKennung: WOCHEN_ERGEBNIS_KENNUNG,
    zeitgrenzeMs: ZEITGRENZE_MS,
    hindernis: speicherHindernis,
    zeile: (text) => console.info(text),
  });

/** Was sich bei jedem Schreiben des Spielstands ändert (ohne `updatedAt`: das bewegt auch ein bloßes Aktivsetzen). */
function standKennung(saveId: string): string {
  const meta = createSaveRepository().getSaveVersionMetadata(saveId);
  return `${meta?.saveVersion}|${meta?.contentSignature}`;
}

/**
 * Rechnet die Woche im Nebenprozess und gibt die Meldungen zurück. `null`: nichts geschrieben, der Aufrufer nimmt den bisherigen
 * Weg. Hat das Kind geschrieben und scheitert erst danach, wird NICHT noch einmal gerechnet.
 */
export async function rechneWocheImNebenlauf(input: { saveId: string; woche: Woche; starter?: Starter }): Promise<string[] | null> {
  const { saveId, woche } = input;
  if (!input.starter && !wochenNebenlaufAktiv()) return null;
  // Ein anderer Lauf hält den Stand schon: dessen Sperre nicht überschreiben oder aufheben.
  if (schreibsperreGrund(saveId) || allesOderNichtsLaeuft(saveId)) return null;
  const vorher = standKennung(saveId);
  let ergebnis: WochenErgebnis;
  sperreSpielstand(saveId, WOCHEN_LAUF_MELDUNG);
  try {
    ergebnis = await (input.starter ?? starteProzess)({ saveId, woche });
  } catch (error) {
    ergebnis = { ok: false, fehler: error instanceof Error ? error.message : String(error) };
  } finally {
    entsperreSpielstand(saveId);
  }
  if (ergebnis.ok) return ergebnis.meldungen ?? [];
  const geschrieben = standKennung(saveId) !== vorher;
  console.warn(`[wochen-nebenlauf] ${saveId}: ${ergebnis.fehler}; ${geschrieben ? "Stand ist schon geschrieben, kein zweiter Lauf" : "bisheriger Weg"}`);
  return geschrieben ? [] : null;
}
