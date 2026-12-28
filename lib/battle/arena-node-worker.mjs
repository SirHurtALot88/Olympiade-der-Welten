// @ts-check
/**
 * WORKER-THREAD-EINSTIEG fuer `arena-node-runner.ts` (Quick-Sim, 27.10.).
 *
 * Warum ein eigener Thread: die Motor-Einstiege (`spieleFeldspiel()` usw.) rechnen SYNCHRON —
 * ein Basketball-Duell gut eine Sekunde, ein ganzer Spieltag bis in den zweistelligen
 * Sekundenbereich. Im Hauptthread des Servers (`tsx server.ts`, Next.js + Socket.IO in EINEM
 * Prozess) wuerde das die Ereignisschleife fuer alle Spieler einfrieren. Im Worker blockiert nur
 * der Worker; und ein haengender Lauf laesst sich von aussen hart beenden (`worker.terminate()`),
 * was bei synchronem Code im Hauptthread unmoeglich waere.
 *
 * Protokoll: `workerData = { mockupVerzeichnis, auftrag }`, Antwort genau EINE Nachricht
 * `{ ok: true, ergebnisse, dauerMs }` oder `{ ok: false, fehler }`. Danach endet der Worker.
 */
import { setPriority } from "node:os";
import { parentPort, workerData } from "node:worker_threads";

import { ladeMotorSkripte, simuliereBahnPods, simuliereBattlefieldPods, simuliereDuelle, simuliereMiniDmPods } from "./arena-node-motor.mjs";

/** Auftrags-Art -> Motor-Funktion -- genauso erweitert wie `MOTOR_EINSTIEG_JE_CHASSIS` oben. */
const SIMULATOR_JE_ART = Object.freeze({
  miniDm: simuliereMiniDmPods,
  bahnPod: simuliereBahnPods,
  battlefieldPod: simuliereBattlefieldPods,
});

/**
 * VORRANG FUER DIE SEITEN (28.12.): nur wenn beide Ligen gleichzeitig rechnen (`OLY_ARENA_NODE_TIER_PARALLEL=an`), tritt der Rechen-Thread
 * zurueck. Seriell NICHT: gemessen wurde die Rechnung dann bis zu dreimal so langsam. Unter Linux wirkt `setPriority(0, …)` nur auf den
 * aufrufenden Thread; sonst traefe es den ganzen Prozess. `OLY_ARENA_NODE_NICE=0` schaltet ab.
 */
function tritZurueck() {
  if (process.platform !== "linux") return;
  if (!["an", "1", "true"].includes(process.env.OLY_ARENA_NODE_TIER_PARALLEL?.trim().toLowerCase() ?? "")) return;
  const roh = process.env.OLY_ARENA_NODE_NICE?.trim();
  const wert = roh ? Number(roh) : 10;
  if (!Number.isInteger(wert) || wert <= 0 || wert > 19) return;
  try {
    setPriority(0, wert);
  } catch {
    // Nicht erlaubt (oder schon tiefer): dann ohne Vorrang.
  }
}

async function main() {
  if (!parentPort) throw new Error("arena-node-worker: nur als Worker-Thread lauffaehig.");
  tritZurueck();
  const start = performance.now();
  try {
    const { mockupVerzeichnis, auftrag } = workerData;
    const skripte = ladeMotorSkripte(mockupVerzeichnis);
    const simulator = SIMULATOR_JE_ART[auftrag.art] ?? simuliereDuelle;
    const ergebnisse = await simulator(skripte, auftrag);
    parentPort.postMessage({ ok: true, ergebnisse, dauerMs: performance.now() - start });
  } catch (error) {
    parentPort.postMessage({
      ok: false,
      fehler: error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error),
    });
  }
}

void main();
