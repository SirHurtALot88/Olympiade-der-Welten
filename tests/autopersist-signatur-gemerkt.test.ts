import { describe, expect, it, vi } from "vitest";

import { buildAutoPersistContentSignature, merkeAutoPersistSignatur } from "@/lib/foundation/tabs/use-foundation-persist";
import type { GameState } from "@/lib/data/olyDataTypes";

const stand = { saveVersion: 3, teams: [{ teamId: "A", cash: 1 }], seasonState: { seasonSnapshots: [1] } } as unknown as GameState;

describe("gemerkte Autosave-Unterschrift (TEMPO 31.12.)", () => {
  it("liefert denselben Text wie die sofort gerechnete Unterschrift", () => {
    expect(merkeAutoPersistSignatur(stand).text()).toBe(buildAutoPersistContentSignature(stand));
  });

  it("rechnet beim Merken nichts und beim Vergleichen nur einmal", () => {
    const stringify = vi.spyOn(JSON, "stringify");
    const gemerkt = merkeAutoPersistSignatur(stand);
    expect(stringify).not.toHaveBeenCalled();
    gemerkt.text();
    gemerkt.text();
    expect(stringify).toHaveBeenCalledTimes(1);
    stringify.mockRestore();
  });
});
