/**
 * VORRECHNEN DER BUCHUNG (23.12.): Waehrend der Spieler die Disziplin anschaut, rechnet der Server die Buchung schon einmal, aber NUR im Speicher
 * (`nurImSpeicher`). Geschrieben wird erst, wenn die Buehne wirklich bucht. Damit ist vorher nichts sichtbar: nicht in Tabelle, Postfach oder Kopfzeile,
 * nicht nach dem Neuladen und nicht fuer Mitspieler.
 *
 * Uebernommen wird das Vorgerechnete nur, wenn (1) derselbe Auftrag kommt (Disziplin, Schalter, gezeigte Vorschau) und (2) sich am Spielstand seit dem
 * Vorrechnen nichts geaendert hat. Sonst rechnet die Buchung wie bisher neu. Geht der Prozess verloren, fehlt nur die Abkuerzung.
 *
 * Schalter: `OLY_BUCHUNG_VORRECHNEN=aus` stellt es ab. Bei knappem Speicher (weniger als `OLY_BUCHUNG_VORRECHNEN_MIN_FREI_MB`, Standard 700 MB,
 * frei auf dem Rechner oder im Heap) faellt das Vorrechnen einfach aus. Gemessen haelt ein Eintrag rund 20 MB (schlimmstenfalls ein ganzer
 * Spielstand, rund 200 MB); hoechstens zwei, nach 15 Minuten verworfen.
 */
import { createHash } from "node:crypto";
import { getHeapStatistics } from "node:v8";

import { beschleunigeArenaVorlaufPerQuickSim } from "@/lib/battle/arena-vorlauf-service";
import { readArenaVorlaufRecord } from "@/lib/foundation/matchday-resolve-snapshot";
import { spieltagBuendeln } from "@/lib/persistence/spieltag-buendeln";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { bestaetigeAbschlussVoraus, rechneAbschlussVoraus } from "@/lib/season/abschluss-nebenlauf";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import {
  runLocalMatchdayAutoRun,
  type MatchdayAutoRunParams,
  type MatchdayAutoRunResult,
} from "@/lib/season/matchday-auto-run-service";

type Vorbuchung = { auftrag: string; basis: string; stand: PersistedSaveGame; ergebnis: MatchdayAutoRunResult };

/** Hoechstens ein Vorgerechnetes je Spielstand; der Stand ist gross (35 MB), der Server hat wenig Speicher, deshalb nur zwei gleichzeitig. */
const MAX_SPIELSTAENDE = 2;
const HALTBAR_MS = 15 * 60_000;
const MIN_FREI_MB_STANDARD = 700;
const vorbuchungen = new Map<string, Vorbuchung>();
const laufend = new Map<string, { auftrag: string; zusage: Promise<boolean> }>();

const verfall = new Map<string, NodeJS.Timeout>();

/** Wird nie gebucht (Fenster zu), soll der Stand nicht liegen bleiben. Der Zeitgeber hält ihn nicht selbst fest (sonst bliebe auch ein gebuchter liegen). */
function planeVerfall(saveId: string) {
  clearTimeout(verfall.get(saveId));
  const uhr = setTimeout(() => vorbuchungen.delete(saveId), HALTBAR_MS);
  uhr.unref();
  verfall.set(saveId, uhr);
}

function auftragsSchluessel(params: MatchdayAutoRunParams): string {
  const o = params.options ?? {};
  return createHash("sha256")
    .update(
      JSON.stringify([
        params.saveId,
        params.seasonId,
        params.matchdayId,
        o.commitThroughSide ?? "d2",
        o.advanceAfterCashApply ?? true,
        o.stopOnTie ?? true,
        o.includeWarningLineups ?? false,
        o.overwriteExistingLineups ?? false,
        o.submittedPreview ?? null,
      ]),
    )
    .digest("hex");
}

function standKennung(saveId: string): string | null {
  const meta = createSaveRepository().getSaveVersionMetadata(saveId);
  return meta ? `${meta.saveVersion}|${meta.updatedAt}|${meta.contentSignature}` : null;
}

/** Schalter an und genug Speicher? `os.freemem()` meldet unter Linux den verfuegbaren Speicher (`MemAvailable`). */
function vorrechnenErlaubt(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.OLY_BUCHUNG_VORRECHNEN?.trim().toLowerCase() === "aus") return false;
  const gesetzt = Number(env.OLY_BUCHUNG_VORRECHNEN_MIN_FREI_MB?.trim() || Number.NaN);
  const minFreiMb = Number.isFinite(gesetzt) && gesetzt >= 0 ? gesetzt : MIN_FREI_MB_STANDARD;
  const freiImRechnerMb = freierSpeicherMb(minFreiMb);
  const heap = getHeapStatistics();
  return Math.min(freiImRechnerMb, (heap.heap_size_limit - heap.used_heap_size) / (1024 * 1024)) >= minFreiMb;
}

/** Darf vorgerechnet werden? Nur eine einzelne Disziplin ohne Spieltagswechsel, so wie die Arena bucht. */
function vorrechenbar(params: MatchdayAutoRunParams): boolean {
  return params.execute === true && params.options?.advanceAfterCashApply === false;
}

/** Rechnet der Arena-Vorlauf noch, waere das Vorrechnen vergeblich und wuerde nur den Server beschaeftigen (die echte Buchung wartet dann mit). */
function vorlaufLaeuftNoch(params: MatchdayAutoRunParams): boolean {
  const gameState = createPersistenceService().getSaveById(params.saveId)?.gameState;
  if (!gameState) return true;
  const scope = { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId };
  return readArenaVorlaufRecord(gameState, scope)?.status === "in_progress";
}

/** Rechnet die Buchung vor. `true` = liegt bereit. Schreibt nie. */
export function rechneBuchungVor(params: MatchdayAutoRunParams): Promise<boolean> {
  if (!vorrechenbar(params) || !vorrechnenErlaubt()) return Promise.resolve(false);
  const auftrag = auftragsSchluessel(params);
  const schonDa = vorbuchungen.get(params.saveId);
  if (schonDa && schonDa.auftrag === auftrag && schonDa.basis === standKennung(params.saveId)) return Promise.resolve(true);
  const laeuft = laufend.get(params.saveId);
  if (laeuft) return laeuft.auftrag === auftrag ? laeuft.zusage : Promise.resolve(false);

  const zusage = (async () => {
    const basis = standKennung(params.saveId);
    if (!basis || vorlaufLaeuftNoch(params)) return false;
    const lauf = await nurImSpeicher(params.saveId, () =>
      // `hintergrund`: ist der Arena-Vorlauf noch nicht fertig, endet der Lauf blockiert und wird verworfen.
      runLocalMatchdayAutoRun({ ...params, options: { ...params.options, arenaModus: "hintergrund" } }, createPersistenceService()),
    );
    // Nur eine vollstaendig gebuchte Disziplin wird aufgehoben; alles andere klaert die echte Buchung wie bisher.
    if (!lauf || !lauf.ergebnis.ok || !lauf.ergebnis.summary.standingsApplyAllowed || !lauf.geaendert) return false;
    vorbuchungen.delete(params.saveId);
    while (vorbuchungen.size >= MAX_SPIELSTAENDE) vorbuchungen.delete(vorbuchungen.keys().next().value!);
    const eintrag: Vorbuchung = { auftrag, basis, stand: lauf.stand, ergebnis: lauf.ergebnis };
    vorbuchungen.set(params.saveId, eintrag);
    planeVerfall(params.saveId);
    return true;
  })()
    .catch((error) => {
      console.warn(`[vorbuchung] ${params.saveId}/${params.matchdayId}: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    })
    .finally(() => laufend.delete(params.saveId));
  laufend.set(params.saveId, { auftrag, zusage });
  return zusage;
}

const marke = (v: Vorbuchung) => `${v.auftrag}|${v.basis}`;

/**
 * Nach `rechneBuchungVor` beim Zuschauen: ist es die letzte Disziplin, rechnet der Nebenlauf auf diesem Stand schon den Spieltagsabschluss.
 * Kehrt sofort zurück; scheitert etwas, rechnet der Abschluss wie bisher nach der Buchung.
 */
export function rechneAbschlussZurVorbuchung(params: MatchdayAutoRunParams): void {
  if ((params.options?.commitThroughSide ?? "d2") !== "d2") return;
  const vorbuchung = vorbuchungen.get(params.saveId);
  if (!vorbuchung || vorbuchung.auftrag !== auftragsSchluessel(params)) return;
  const spiel = { saveId: params.saveId, seasonId: params.seasonId };
  void rechneAbschlussVoraus(spiel, vorbuchung.stand, marke(vorbuchung), () => vorbuchungen.get(params.saveId) === vorbuchung).catch((error) => {
    console.warn(`[abschluss-nebenlauf] Vorausrechnen uebersprungen: ${error instanceof Error ? error.message : String(error)}`);
  });
}

/**
 * DIREKTES BUCHEN MIT EINEM SCHREIBVORGANG (24.12., Quick-Sim oder ohne Zuschauen): Bisher schrieb die Buchung den ganzen Spielstand viermal
 * (KI-Aufstellungen, Ergebnis, Tabelle, dazu der Arena-Vorlauf). Jetzt rechnet sie wie das Vorrechnen im Speicher und schreibt einmal; damit
 * gibt es auch keinen halb gebuchten Stand mehr, wenn dazwischen etwas abbricht. `null` = bitte wie bisher buchen (nichts geschrieben).
 * Schalter `OLY_SPIELTAG_BUENDELN=aus`.
 */
export async function bucheGebuendelt(params: MatchdayAutoRunParams): Promise<MatchdayAutoRunResult | null> {
  if (!vorrechenbar(params) || !spieltagBuendeln()) return null;
  if (params.options?.arenaModus === "quick-sim") {
    // Die Arena-Rechnung wie bisher (schreibt ihren Vorlauf selbst); erst die Buchung danach wird gesammelt.
    const scope = { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId };
    await beschleunigeArenaVorlaufPerQuickSim(scope, {}, createPersistenceService());
  }
  if (!(await rechneBuchungVor(params))) return null;
  return uebernimmVorbuchung(params);
}

/** Schreibt das Vorgerechnete, falls es noch genau passt. `null` = bitte normal buchen. */
export async function uebernimmVorbuchung(params: MatchdayAutoRunParams): Promise<MatchdayAutoRunResult | null> {
  if (!vorrechenbar(params)) return null;
  const auftrag = auftragsSchluessel(params);
  const laeuft = laufend.get(params.saveId);
  if (laeuft?.auftrag === auftrag) await laeuft.zusage;
  const vorbuchung = vorbuchungen.get(params.saveId);
  if (!vorbuchung) return null;
  vorbuchungen.delete(params.saveId);
  // Pruefen und Schreiben ohne `await` dazwischen: in diesem Prozess kann sich nichts dazwischenschieben.
  if (vorbuchung.auftrag !== auftrag || vorbuchung.basis !== standKennung(params.saveId)) return null;
  // Ohne `status`: der gilt aus der Datenbank (ein Aktivieren/Archivieren dazwischen aendert zudem die Kennung oben).
  createSaveRepository().saveGameState({ saveId: params.saveId, gameState: vorbuchung.stand.gameState });
  bestaetigeAbschlussVoraus(params.saveId, marke(vorbuchung));
  return vorbuchung.ergebnis;
}
