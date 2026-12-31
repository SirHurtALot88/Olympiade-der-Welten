import { afterEach, describe, expect, it, vi } from "vitest";

import { leseArenaDisziplin, merkeArenaDisziplin } from "@/lib/foundation/arena-gemerkte-disziplin";

afterEach(() => vi.unstubAllGlobals());

describe("arena merkt sich die gezeigte Disziplin", () => {
  it("gilt nur fuer denselben Spieltag und uebersteht ein Neuladen", () => {
    const werte = new Map<string, string>();
    vi.stubGlobal("window", { sessionStorage: { getItem: (k: string) => werte.get(k) ?? null, setItem: (k: string, v: string) => void werte.set(k, v) } });

    merkeArenaDisziplin("save|season-1|md-1", "takeshi");
    expect(leseArenaDisziplin("save|season-1|md-1")).toBe("takeshi");
    expect(leseArenaDisziplin("save|season-2|md-1")).toBeNull();
  });

  it("ohne Browser-Speicher bleibt alles beim Alten", () => {
    merkeArenaDisziplin("a", "b");
    expect(leseArenaDisziplin("a")).toBeNull();
  });
});
