/**
 * VORRECHNEN DER BUCHUNG (23.12.): Waehrend der Spieler die Disziplin anschaut, rechnet der Server die Buchung schon einmal, aber NUR im Speicher
 * (`nurImSpeicher`). Geschrieben wird erst, wenn die Buehne wirklich bucht. Damit ist vorher nichts sichtbar: nicht in Tabelle, Postfach oder Kopfzeile,
 * nicht nach dem Neuladen und nicht fuer Mitspieler.
 *
 * Uebernommen wird das Vorgerechnete nur, wenn (1) derselbe Auftrag kommt (Disziplin, Schalter, gezeigte Vorschau) und (2) sich am Spielstand seit dem
 * Vorrechnen nichts geaendert hat. Sonst rechnet die Buchung wie bisher neu. Geht der Prozess verloren, fehlt nur die Abkuerzung.
 */
import { createHash } from "node:crypto";

import { readArenaVorlaufRecord } from "@/lib/foundation/matchday-resolve-snapshot";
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
const vorbuchungen = new Map<string, Vorbuchung>();
const laufend = new Map<string, { auftrag: string; zusage: Promise<boolean> }>();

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
  if (!vorrechenbar(params)) return Promise.resolve(false);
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
    vorbuchungen.set(params.saveId, { auftrag, basis, stand: lauf.stand, ergebnis: lauf.ergebnis });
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
  return vorbuchung.ergebnis;
}
