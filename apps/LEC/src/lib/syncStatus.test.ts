import { describe, expect, it } from "vitest";
import { getSyncStatus, runTracked } from "./syncStatus";

describe("runTracked", () => {
  it("merkt Beginn, Ende und Kurzsatz und startet nicht doppelt", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const first = runTracked("t1", async () => { await gate; return 3; }, (n) => `${n} Stück`);
    expect(getSyncStatus("t1").running).toBe(true);
    expect(await runTracked("t1", async () => 9)).toBeNull();
    release();
    expect(await first).toBe(3);
    const s = getSyncStatus("t1");
    expect(s).toMatchObject({ running: false, lastError: null, lastDetail: "3 Stück" });
    expect(s.lastFinishedAt).not.toBeNull();
  });
  it("merkt den Fehler und reicht ihn weiter", async () => {
    await expect(runTracked("t2", async () => { throw new Error("kaputt"); })).rejects.toThrow("kaputt");
    expect(getSyncStatus("t2")).toMatchObject({ running: false, lastError: "kaputt" });
  });
});
