import { afterEach, describe, expect, it } from "vitest";
import { laufBeginnt, laufEndet, speicherBlick, speicherJobs, speicherVerlauf, speicherVerlaufLeeren } from "./verlauf";

const MB = 1_048_576;
const t0 = Date.parse("2026-12-28T10:00:00Z");

describe("Speicher-Verlauf je Lauf", () => {
  afterEach(() => speicherVerlaufLeeren());

  it("merkt Spitze, Anstieg, Dauer und gleichzeitige Läufe", () => {
    laufBeginnt("a", 500 * MB, t0);
    speicherBlick(520 * MB, 100 * MB, t0 + 5000);
    laufBeginnt("b", 520 * MB, t0 + 6000);
    speicherBlick(700 * MB, 200 * MB, t0 + 10_000);
    laufEndet("b", t0 + 12_000);
    laufEndet("a", t0 + 20_000);
    speicherBlick(800 * MB, 100 * MB, t0 + 25_000);
    const [b, a] = [speicherJobs().find((j) => j.name === "b")!, speicherJobs().find((j) => j.name === "a")!];
    expect(a).toMatchObject({ laeufe: 1, spitzeMb: 700, anstiegMb: 200, gleichzeitig: ["b"], letzteDauerS: 20 });
    expect(b).toMatchObject({ laeufe: 1, spitzeMb: 700, anstiegMb: 180, gleichzeitig: ["a"], letzteDauerS: 6 });
    // Nach dem Ende zählt ein späterer Anstieg nicht mehr zum Lauf.
    expect(a.spitzeMb).toBe(700);
  });

  it("schreibt je Minute höchsten und niedrigsten RSS und die aktiven Läufe", () => {
    laufBeginnt("x", 400 * MB, t0);
    speicherBlick(400 * MB, 50 * MB, t0 + 1000);
    speicherBlick(600 * MB, 80 * MB, t0 + 30_000);
    laufEndet("x", t0 + 40_000);
    speicherBlick(450 * MB, 60 * MB, t0 + 61_000);
    expect(speicherVerlauf()).toEqual([{ t: "2026-12-28T10:00", rssMaxMb: 600, rssMinMb: 400, heapMb: 80, laeufe: ["x"] }]);
  });
});
