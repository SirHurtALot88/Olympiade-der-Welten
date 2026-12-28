import { describe, expect, it } from "vitest";

import { merkeLaufendenArenaVorabruf, uebernimmLaufendenArenaVorabruf } from "@/lib/foundation/matchday-arena-session-cache";

describe("Arena: laufenden Vorabruf übernehmen", () => {
  it("gibt den Abruf genau einmal her, spätere Nachfragen holen frisch", async () => {
    merkeLaufendenArenaVorabruf("/a", Promise.resolve({ nr: 1 }));
    await expect(uebernimmLaufendenArenaVorabruf("/a")).resolves.toEqual({ nr: 1 });
    expect(uebernimmLaufendenArenaVorabruf("/a")).toBeNull();
  });

  it("vergisst einen beendeten Abruf von selbst", async () => {
    const antwort = Promise.resolve(null);
    merkeLaufendenArenaVorabruf("/b", antwort);
    await antwort;
    await Promise.resolve();
    expect(uebernimmLaufendenArenaVorabruf("/b")).toBeNull();
  });
});
