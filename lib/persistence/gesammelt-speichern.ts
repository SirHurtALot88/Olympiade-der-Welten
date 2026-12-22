/**
 * Gesammelt speichern (22.12.): Laeuft ein ganzes Transferfenster, schreibt jede einzelne Buchung sonst den kompletten Spielstand auf die Platte. In der Messung an einem
 * Fenster mit 172 Kaeufen war das mehr als die Haelfte der Zeit. Innerhalb von `gesammeltSpeichern` bleibt der Stand im Speicher und wird EINMAL am Ende geschrieben.
 *
 * NUR fuer synchrone Ablaeufe: ohne `await` kann in diesem Prozess nichts dazwischen lesen oder schreiben. Die Persistenzdienste aus `createPersistenceService` lesen und
 * schreiben diesen einen Stand waehrenddessen hier, auch die, die sich ein Buchungsweg selbst anlegt. Bricht der Prozess mittendrin ab, ist vom Block nichts geschrieben.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { angleichenWieBeimSchreiben, createSaveRepository } from "@/lib/persistence/save-repository";
import type { PersistedSaveGame } from "@/lib/persistence/types";

type Puffer = { saveId: string; save: PersistedSaveGame; geaendert: boolean };

let puffer: Puffer | null = null;

/** Der gesammelte Stand dieser Kennung, oder null: dann gilt die Datenbank. */
export function gesammelterStand(saveId: string): PersistedSaveGame | null {
  return puffer?.saveId === saveId ? puffer.save : null;
}

/** Ein Schreibvorgang waehrend des Sammelns: nur merken. */
export function sammleStand(saveId: string, gameState: GameState, status?: PersistedSaveGame["status"]): PersistedSaveGame | null {
  if (puffer?.saveId !== saveId) return null;
  // Dieselben Angleichungen wie beim echten Schreiben: sonst rechnet die naechste Buchung mit anderen Werten (z. B. Vorstandsvertrauen) als ohne Sammeln.
  puffer.save = { ...puffer.save, status: status ?? puffer.save.status, updatedAt: new Date().toISOString(), gameState: angleichenWieBeimSchreiben(gameState, saveId) };
  puffer.geaendert = true;
  return puffer.save;
}

export function gesammeltSpeichern<T>(saveId: string, ablauf: () => T): T {
  if (puffer) return ablauf();
  const repository = createSaveRepository();
  const save = repository.getSaveById(saveId);
  if (!save) return ablauf();
  const eigener: Puffer = { saveId, save, geaendert: false };
  puffer = eigener;
  try {
    return ablauf();
  } finally {
    puffer = null;
    // Auch nach einem Fehler: was bis dahin gebucht war, stand frueher ebenfalls schon auf der Platte.
    if (eigener.geaendert) repository.saveGameState({ saveId, status: eigener.save.status, gameState: eigener.save.gameState });
  }
}
