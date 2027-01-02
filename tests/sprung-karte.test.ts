import { describe, expect, it, vi } from "vitest";

import { sprungEigenschaften } from "@/components/foundation/broadcast";
import { SPRUNG_EREIGNIS, stellenSelektor } from "@/lib/foundation/sprung";

describe("Sprung-Karte", () => {
  it("ohne Ziel bleibt das Element, wie es ist", () => {
    expect(sprungEigenschaften(null, "x")).toEqual({});
  });

  it("ein Klick ruft genau das Ziel und hält die Zeile darum heraus", () => {
    const rufe: unknown[] = [];
    vi.stubGlobal("window", { dispatchEvent: (e: CustomEvent) => (e.type === SPRUNG_EREIGNIS ? rufe.push(e.detail) : null) });
    const ziel = { art: "profil", playerId: "p1", reiter: "performance", bereich: "pow" } as const;
    const stopp = vi.fn();
    sprungEigenschaften(ziel, "Power").onClick!({ preventDefault: () => {}, stopPropagation: stopp } as never);
    vi.unstubAllGlobals();
    expect(rufe).toEqual([ziel]);
    expect(stopp).toHaveBeenCalled();
  });

  it("unbekannte Stellen gelten als Attribut, ohne Selektor-Einschleusung", () => {
    expect(stellenSelektor("will")).toBe('[data-attribut="will"]');
    expect(stellenSelektor('a"] *')).toBe('[data-attribut="a"]');
    expect(stellenSelektor("marktwert")).toContain("spielerprofil-marktwert");
  });
});
