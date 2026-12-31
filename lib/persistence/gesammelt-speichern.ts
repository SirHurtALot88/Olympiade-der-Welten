/**
 * Gesammelt speichern (22.12.): Laeuft ein ganzes Transferfenster, schreibt jede einzelne Buchung sonst den kompletten Spielstand auf die Platte. In der Messung an einem
 * Fenster mit 172 Kaeufen war das mehr als die Haelfte der Zeit. Innerhalb von `gesammeltSpeichern` bleibt der Stand im Speicher und wird EINMAL am Ende geschrieben.
 *
 * NUR fuer synchrone Ablaeufe: ohne `await` kann in diesem Prozess nichts dazwischen lesen oder schreiben. Die Persistenzdienste aus `createPersistenceService` lesen und
 * schreiben diesen einen Stand waehrenddessen hier, auch die, die sich ein Buchungsweg selbst anlegt. Bricht der Prozess mittendrin ab, ist vom Block nichts geschrieben.
 * Wirft der Ablauf, gilt `spielstand-schutz.ts`: bei `scharf` wird nichts geschrieben, sonst wie bisher der halbe Stand (bei `beobachten` mit Vermerk).
 *
 * `nurImSpeicher` (23.12.) ist die asynchrone Fassung fuers Vorrechnen: der Puffer haengt am Aufrufkontext (AsyncLocalStorage), nur dieser Ablauf sieht ihn, alle anderen
 * Anfragen lesen weiter die Datenbank. Geschrieben wird nichts; der Aufrufer entscheidet, was mit dem Stand passiert.
 */
import { AsyncLocalStorage } from "node:async_hooks";

import type { GameState } from "@/lib/data/olyDataTypes";
import { mitChronikNachtrag, saisonChronikAktiv } from "@/lib/persistence/saison-chronik";
import { KoopSchreibkonfliktError } from "@/lib/persistence/koop-schreibkonflikt";
import { angleichenWieBeimSchreiben, createSaveRepository } from "@/lib/persistence/save-repository";
import { meldeSpielstandSchutz, spielstandSchutzStufe } from "@/lib/persistence/spielstand-schutz";
import type { PersistedSaveGame } from "@/lib/persistence/types";

type Puffer = { saveId: string; save: PersistedSaveGame; geaendert: boolean; geschlossen?: boolean; buendel?: { basis: string; seit: number } };

let puffer: Puffer | null = null;
const kontextPuffer = new AsyncLocalStorage<Puffer>();

const aktuellerPuffer = () => kontextPuffer.getStore() ?? puffer;

/** Laeuft dieser Aufruf gerade nur im Speicher (Vorrechnen)? Dann darf nichts Eigenes im Hintergrund angestossen werden. */
export function istNurImSpeicher(): boolean {
  const puffer = kontextPuffer.getStore();
  return puffer != null && !puffer.buendel;
}

/** Für Zeitgeber, die aus einem Ablauf heraus angelegt werden: ohne dessen Puffer, sonst hielten sie den Spielstand im Speicher fest. */
export function ausserhalbDesPuffers<T>(ablauf: () => T): T {
  return kontextPuffer.exit(ablauf);
}

/** Sammelt dieser Ablauf gerade seine Schreibvorgaenge bis zur naechsten Atempause (`gebuendeltSpeichern`)? */
export function istGebuendelt(): boolean {
  return kontextPuffer.getStore()?.buendel != null;
}

/** Der gesammelte Stand dieser Kennung, oder null: dann gilt die Datenbank. */
export function gesammelterStand(saveId: string): PersistedSaveGame | null {
  const aktiv = aktuellerPuffer();
  return aktiv?.saveId === saveId ? aktiv.save : null;
}

/** Ein Schreibvorgang waehrend des Sammelns: nur merken. */
export function sammleStand(saveId: string, gameState: GameState, status?: PersistedSaveGame["status"], setztZurueck?: boolean): PersistedSaveGame | null {
  const aktiv = aktuellerPuffer();
  if (kontextPuffer.getStore() && !aktiv?.buendel && (aktiv?.saveId !== saveId || aktiv.geschlossen)) {
    // Aus einem Vorrechnen darf nie etwas in die Datenbank durchrutschen (anderer Spielstand oder ein Nachzuegler nach dem Ende).
    throw new Error(`vorrechnen_darf_nicht_schreiben:${saveId}`);
  }
  if (aktiv?.saveId !== saveId || aktiv.geschlossen) return null;
  // Dieselben Angleichungen wie beim echten Schreiben: sonst rechnet die naechste Buchung mit anderen Werten (z. B. Vorstandsvertrauen) als ohne Sammeln.
  const angeglichen = angleichenWieBeimSchreiben(gameState, saveId);
  aktiv.save = {
    ...aktiv.save,
    status: status ?? aktiv.save.status,
    updatedAt: new Date().toISOString(),
    // Zurueckgenommene Buchungen (geplatzter Transfer) sind keine Geschichte: kein Vergleich.
    gameState: saisonChronikAktiv() && !setztZurueck ? mitChronikNachtrag(aktiv.save.gameState, angeglichen) : angeglichen,
  };
  aktiv.geaendert = true;
  return aktiv.save;
}

/** `beiAbbruch: "verwerfen"`: wirft der Ablauf, wird unabhaengig von der Schutzstufe nichts geschrieben (ganz oder gar nicht). */
export function gesammeltSpeichern<T>(saveId: string, ablauf: () => T, optionen: { beiAbbruch?: "verwerfen" } = {}): T {
  if (aktuellerPuffer()) return ablauf();
  const repository = createSaveRepository();
  const save = repository.getSaveById(saveId);
  if (!save) return ablauf();
  const eigener: Puffer = { saveId, save, geaendert: false };
  const gelesen = save.gameState.saveVersion ?? 0;
  const schreibe = () => repository.saveGameState({ saveId, status: eigener.save.status, gameState: eigener.save.gameState, erwarteteVersion: gelesen });
  let ergebnis: T;
  puffer = eigener;
  try {
    ergebnis = ablauf();
  } catch (error) {
    puffer = null;
    if (eigener.geaendert && darfHalbenStandSchreiben(saveId, error) && optionen.beiAbbruch !== "verwerfen") schreibe();
    throw error;
  }
  puffer = null;
  if (eigener.geaendert) schreibe();
  return ergebnis;
}

function darfHalbenStandSchreiben(saveId: string, error: unknown): boolean {
  const stufe = spielstandSchutzStufe();
  if (stufe === "aus") return true;
  meldeSpielstandSchutz({ art: "abbruch", saveId, grund: (error instanceof Error ? error.message : String(error)).slice(0, 300) });
  return stufe !== "scharf";
}

/**
 * Fuehrt `ablauf` auf einer Kopie im Speicher aus und gibt den entstandenen Stand zurueck (`null`, wenn es den Spielstand nicht gibt).
 * `vorgabe`: mit diesem Stand rechnen statt aus der Datenbank zu lesen (Rechen-Thread, der den Stand des Server-Prozesses bekommt).
 */
export async function nurImSpeicher<T>(
  saveId: string,
  ablauf: () => Promise<T>,
  vorgabe?: PersistedSaveGame,
): Promise<{ ergebnis: T; stand: PersistedSaveGame; geaendert: boolean } | null> {
  const save = vorgabe ?? createSaveRepository().getSaveById(saveId);
  if (!save) return null;
  const eigener: Puffer = { saveId, save, geaendert: false };
  try {
    const ergebnis = await kontextPuffer.run(eigener, ablauf);
    return { ergebnis, stand: eigener.save, geaendert: eigener.geaendert };
  } finally {
    eigener.geschlossen = true;
  }
}

/** So lange rechnet ein gebuendelter Ablauf hoechstens, bevor er schreibt und andere drankommen laesst (dazu der Schritt, der gerade laeuft). */
export const BUENDEL_MS = 700;

/** Was sich bei jedem Schreiben aendert (ohne `updatedAt`: das bewegt auch ein blosses Aktivsetzen). */
function kennung(saveId: string): string {
  const meta = createSaveRepository().getSaveVersionMetadata(saveId);
  return `${meta?.saveVersion}|${meta?.contentSignature}`;
}

/** Schreibt das Gesammelte. Hat inzwischen ein anderer Weg gespeichert, wird NICHT ueberschrieben, sondern abgebrochen. */
function schreibeBuendel(puffer: Puffer) {
  if (!puffer.geaendert) return;
  const [version] = puffer.buendel!.basis.split("|");
  const jetzt = kennung(puffer.saveId);
  if (jetzt !== puffer.buendel!.basis) {
    throw new KoopSchreibkonfliktError({ saveId: puffer.saveId, geleseneVersion: Number(version), gespeicherteVersion: Number(jetzt.split("|")[0]) });
  }
  createSaveRepository().saveGameState({ saveId: puffer.saveId, status: puffer.save.status, gameState: puffer.save.gameState, erwarteteVersion: Number(version) });
  puffer.geaendert = false;
  puffer.buendel!.basis = kennung(puffer.saveId);
}

/**
 * GEBUENDELT SPEICHERN (28.12., KI-Einkaufsrunde zur Saisonmitte): Schreibvorgaenge von `ablauf` bleiben im Speicher und gehen erst an seiner
 * naechsten Atempause (`gebuendelteAtempause`) in EINEM Zug in die Datenbank, fruehestens nach `BUENDEL_MS`. Alle anderen Anfragen lesen und
 * schreiben wie immer. Zwischen zwei Atempausen darf `ablauf` die Kontrolle nicht abgeben (keine echte Ein-/Ausgabe); taete er es doch und
 * jemand speichert dazwischen, bricht das naechste Schreiben ab, statt dessen Stand zu ueberschreiben. Ein Neustart verliert nur das Ungeschriebene.
 */
export async function gebuendeltSpeichern<T>(saveId: string, ablauf: () => Promise<T>): Promise<T> {
  if (aktuellerPuffer()) return ablauf();
  const basis = kennung(saveId);
  const save = createSaveRepository().getSaveById(saveId);
  if (!save) return ablauf();
  const eigener: Puffer = { saveId, save, geaendert: false, buendel: { basis, seit: Date.now() } };
  try {
    const ergebnis = await kontextPuffer.run(eigener, ablauf);
    schreibeBuendel(eigener);
    return ergebnis;
  } finally {
    eigener.geschlossen = true;
  }
}

/**
 * Atempause eines Ablaufs, an einer Stelle, an der sein Stand in sich stimmig ist. Gebuendelt: nur nach `BUENDEL_MS`, dann schreiben, `pause`,
 * und auf dem weiterrechnen, was inzwischen in der Datenbank steht. Ohne Buendel: immer nur `pause`.
 */
export async function gebuendelteAtempause(pause: () => Promise<unknown>): Promise<void> {
  const puffer = kontextPuffer.getStore();
  if (!puffer?.buendel) {
    await pause();
    return;
  }
  if (Date.now() - puffer.buendel.seit < BUENDEL_MS) return;
  schreibeBuendel(puffer);
  await pause();
  const jetzt = kennung(puffer.saveId);
  if (jetzt !== puffer.buendel.basis) {
    puffer.save = createSaveRepository().getSaveById(puffer.saveId) ?? puffer.save;
    puffer.buendel.basis = jetzt;
  }
  puffer.buendel.seit = Date.now();
}

// Auf `globalThis` wie die Schreibsperre: `server.ts` und die Next-Routen laden Module getrennt.
const geteilt = globalThis as typeof globalThis & { __olyAllesOderNichts?: Map<string, Promise<unknown>> };
const warteschlange = (geteilt.__olyAllesOderNichts ??= new Map<string, Promise<unknown>>());

/** Rechnet gerade ein „alles oder nichts“-Ablauf auf diesem Stand? Ein Schreiben dazwischen braeche ihn ab. */
export function allesOderNichtsLaeuft(saveId: string): boolean {
  return warteschlange.has(saveId);
}

/**
 * ALLES ODER NICHTS (23.12., Saisonwechsel): `ablauf` rechnet im Speicher, geschrieben wird EINMAL am Ende. Bricht der Server mittendrin ab oder wirft der Ablauf,
 * ist nichts geschrieben, derselbe Klick rechnet alles neu und nichts passiert doppelt. Ein zweiter Aufruf fuer denselben Spielstand (Doppelklick) wartet, bis der
 * erste fertig ist, und liest dann dessen Ergebnis. Hat inzwischen ein anderer Weg den Spielstand geschrieben, wird nicht ueberschrieben, sondern abgebrochen.
 * Kennt die Datenbank den Spielstand nicht (Test-Persistenz), laeuft `ablauf` direkt.
 */
export function allesOderNichts<T>(saveId: string, ablauf: () => Promise<T>): Promise<T> {
  if (aktuellerPuffer()) return ablauf();
  const lauf = async (): Promise<T> => {
    const vorher = createSaveRepository().getSaveVersionMetadata(saveId);
    const gerechnet = await nurImSpeicher(saveId, ablauf);
    if (!gerechnet) return ablauf();
    if (gerechnet.geaendert) {
      const repository = createSaveRepository();
      const jetzt = repository.getSaveVersionMetadata(saveId);
      if (jetzt?.saveVersion !== vorher?.saveVersion || jetzt?.contentSignature !== vorher?.contentSignature) {
        throw new KoopSchreibkonfliktError({ saveId, geleseneVersion: vorher?.saveVersion ?? 0, gespeicherteVersion: jetzt?.saveVersion ?? 0 });
      }
      // Ohne `status`: der gilt aus der Datenbank (wie beim Uebernehmen einer Vorbuchung).
      repository.saveGameState({ saveId, gameState: gerechnet.stand.gameState, erwarteteVersion: vorher?.saveVersion });
    }
    return gerechnet.ergebnis;
  };
  const dran = (warteschlange.get(saveId) ?? Promise.resolve()).then(lauf, lauf);
  const ruhe = dran.catch(() => undefined);
  warteschlange.set(saveId, ruhe);
  void ruhe.then(() => {
    if (warteschlange.get(saveId) === ruhe) warteschlange.delete(saveId);
  });
  return dran;
}
