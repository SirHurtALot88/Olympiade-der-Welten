/**
 * Ein Platz für alle großen Rechnungen (`lib/season/rechen-reihe.ts`): zwei Spielstände oder zwei Menschen im Raum starten nie zwei
 * Rechen-Prozesse zugleich, der zweite wartet. Der Prozess ist eine Attrappe, die mitzählt.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kinder = vi.hoisted(() => ({ zugleich: 0, hoechstens: 0, gestartet: [] as string[], stuerzt: false }));
const speicher = vi.hoisted(() => ({ freiMb: 4000 }));

vi.mock("node:child_process", async (original) => {
  const { EventEmitter } = await import("node:events");
  const { PassThrough } = await import("node:stream");
  const spawn = (_programm: string, argumente: string[]) => {
    const kind = Object.assign(new EventEmitter(), { pid: undefined, stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), kill: () => true });
    kinder.gestartet.push(argumente.find((a) => a.startsWith("stand-"))!);
    kinder.zugleich += 1;
    kinder.hoechstens = Math.max(kinder.hoechstens, kinder.zugleich);
    setTimeout(() => {
      kinder.zugleich -= 1;
      const kennung = argumente.some((a) => a.includes("wochen-lauf")) ? "WOCHEN_ERGEBNIS " : "WECHSEL_ERGEBNIS ";
      if (!kinder.stuerzt) kind.stdout.write(`${kennung}{"ok":true,"fehler":null}\n`);
      setImmediate(() => kind.emit("close", kinder.stuerzt ? 134 : 0));
    }, 60);
    return kind;
  };
  const echt = await original<typeof import("node:child_process")>();
  return { ...echt, default: { ...echt, spawn }, spawn };
});
vi.mock("@/lib/persistence/speicher-frei-geben", () => ({ freierSpeicherMb: () => speicher.freiMb }));

const { schreibsperreGrund } = await import("@/lib/persistence/schreibsperre");
const { starteRechenKind } = await import("@/lib/season/rechen-kind");
const { nimmRechenPlatz, nimmRechenPlatzSofort, rechenPlatzBesetzt } = await import("@/lib/season/rechen-reihe");
const { rechneWocheImNebenlauf } = await import("@/lib/season/wochen-nebenlauf");

const woche = { art: "winterpause", imBlock: 1 } as const;
const wechsel = (saveId: string) =>
  starteRechenKind({ skript: "saisonwechsel-lauf", argumente: [saveId], heapMb: 100, ergebnisKennung: "WECHSEL_ERGEBNIS ", zeile: () => undefined });

describe("eine Reihe für alle großen Rechnungen", () => {
  beforeEach(() => {
    Object.assign(kinder, { zugleich: 0, hoechstens: 0, gestartet: [], stuerzt: false });
    speicher.freiMb = 4000;
    vi.stubEnv("OLY_WOCHEN_NEBENLAUF", "an");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    expect(rechenPlatzBesetzt()).toBe(false);
  });

  it("zwei Winterwochen und ein Saisonwechsel aus drei Spielständen laufen nacheinander, in der Reihenfolge der Klicks", async () => {
    const antworten = await Promise.all([
      rechneWocheImNebenlauf({ saveId: "stand-1", woche }),
      wechsel("stand-2"),
      rechneWocheImNebenlauf({ saveId: "stand-3", woche }),
    ]);
    expect(antworten).toEqual([[], { ok: true, fehler: null }, []]);
    expect(kinder.gestartet).toEqual(["stand-1", "stand-2", "stand-3"]);
    expect(kinder.hoechstens).toBe(1);
  });

  it("sperrt den Spielstand schon, während er in der Reihe wartet", async () => {
    const frei = nimmRechenPlatzSofort()!;
    const lauf = rechneWocheImNebenlauf({ saveId: "stand-1", woche });
    await new Promise((r) => setTimeout(r, 20));
    expect(kinder.gestartet).toEqual([]);
    expect(schreibsperreGrund("stand-1")).not.toBeNull();
    frei();
    expect(await lauf).toEqual([]);
    expect(schreibsperreGrund("stand-1")).toBeNull();
  });

  it("misst den freien Speicher erst, wenn er dran ist", async () => {
    const frei = nimmRechenPlatzSofort()!;
    speicher.freiMb = 200;
    const reicht = rechneWocheImNebenlauf({ saveId: "stand-1", woche });
    await new Promise((r) => setTimeout(r, 20));
    speicher.freiMb = 4000;
    frei();
    expect(await reicht).toEqual([]);
    speicher.freiMb = 200;
    expect(await rechneWocheImNebenlauf({ saveId: "stand-2", woche })).toBeNull();
    expect(kinder.gestartet).toEqual(["stand-1"]);
  });

  it("gibt den Platz auch nach einem Absturz weiter", async () => {
    kinder.stuerzt = true;
    const antworten = await Promise.all([wechsel("stand-1"), wechsel("stand-2")]);
    expect(antworten.map((a) => a.ok)).toEqual([false, false]);
    expect(kinder.gestartet).toEqual(["stand-1", "stand-2"]);
  });

  it("bittet nur den um den Platz, der weichen kann, und doppeltes Freigeben schadet nicht", async () => {
    const weicht = vi.fn();
    const frei = nimmRechenPlatzSofort(weicht)!;
    expect(nimmRechenPlatzSofort()).toBeNull();
    expect(weicht).not.toHaveBeenCalled();
    const zweiter = nimmRechenPlatz();
    const dritter = nimmRechenPlatz();
    expect(weicht).toHaveBeenCalled();
    frei();
    frei();
    const freiZwei = await zweiter;
    let dran = false;
    void dritter.then(() => (dran = true));
    await new Promise((r) => setTimeout(r, 400));
    expect(dran).toBe(false);
    freiZwei();
    (await dritter)();
  });
});
