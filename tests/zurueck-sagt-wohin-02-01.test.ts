import { afterEach, describe, expect, it } from "vitest";

import { canFoundationNavigateBack, writeFoundationUrlState } from "@/lib/foundation/foundation-navigation-history";
import { zurueckText } from "@/lib/foundation/zurueck-ziel";

/** Menü-Konzept 2.1., Scheibe 1b: „Zurück“ sagt, wohin es geht, und führt nie aus dem Spiel. */

type Eintrag = { state: unknown; url: string };

/** Kleine Nachbildung der Browser-History samt Adresse, genug für push/replace/zurück. */
function browser(start: string) {
  const stapel: Eintrag[] = [{ state: null, url: `http://x${start}` }];
  let i = 0;
  const location = {
    get href() {
      return stapel[i].url;
    },
  };
  const history = {
    get state() {
      return stapel[i].state;
    },
    pushState(state: unknown, _t: string, url: string) {
      stapel.splice(i + 1);
      stapel.push({ state: structuredClone(state), url: new URL(url, location.href).href });
      i += 1;
    },
    replaceState(state: unknown, _t: string, url: string) {
      stapel[i] = { state: structuredClone(state), url: new URL(url, location.href).href };
    },
  };
  (globalThis as { window?: unknown }).window = { history, location, scrollX: 0, scrollY: 0, localStorage: { getItem: () => null } };
  return {
    zurueck() {
      i -= 1;
    },
    view: () => new URL(location.href).searchParams.get("view"),
    anzahl: () => stapel.length,
  };
}

describe("Zurück sagt wohin und bleibt im Spiel", () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("zählt nur Schritte im Spiel, nicht die Browser-History davor, und nennt die Herkunft", () => {
    const b = browser("/foundation?view=seasonV2");
    writeFoundationUrlState({ view: "seasonV2" }, "replace");
    expect(canFoundationNavigateBack()).toBe(false);
    expect(zurueckText()).toBe("Zurück");

    writeFoundationUrlState({ view: "teamProfile", team: "G-G" }, "push");
    expect(canFoundationNavigateBack()).toBe(true);
    expect(zurueckText()).toBe("Zurück: Tabelle");

    // Ersetzen (Reiterwechsel) behält Tiefe und Herkunft.
    writeFoundationUrlState({ view: "teamProfile", team: "G-G", tab: "x" }, "replace");
    expect(zurueckText()).toBe("Zurück: Tabelle");

    b.zurueck();
    expect(canFoundationNavigateBack()).toBe(false);
  });
});
