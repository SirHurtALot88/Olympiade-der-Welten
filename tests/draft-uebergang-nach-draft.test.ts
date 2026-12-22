/**
 * Drei Funde nach dem Auto-Draft (22.12.): „Zum Transfermarkt“ blieb auf „Draft wird geladen“, die Kopfzeile zeigte bis zum Neuladen
 * alten Cash und „kein Kader“.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { brauchtNachfrage } from "@/app/foundation/draft-modern/draft-daten";
import { ohneUeberlappung } from "@/lib/foundation/ohne-ueberlappung";

/** Wie `loadSave`: nur die Antwort der zuletzt losgeschickten Anfrage zaehlt. */
function ladenWieLoadSave(dauerMs: number) {
  let nummer = 0;
  const angekommen: number[] = [];
  const lade = async () => {
    const meine = ++nummer;
    await new Promise((r) => setTimeout(r, dauerMs));
    if (meine === nummer) angekommen.push(meine);
  };
  return { lade, angekommen };
}

describe("Kopfzeile nach dem Draft: der Poller ueberholt sich nicht selbst", () => {
  it("laeuft das Laden laenger als der Takt, kommt mit festem Takt nie eine Antwort an", async () => {
    vi.useFakeTimers();
    const { lade, angekommen } = ladenWieLoadSave(8000);
    const id = setInterval(() => void lade(), 5000);
    await vi.advanceTimersByTimeAsync(60_000);
    clearInterval(id);
    expect(angekommen).toHaveLength(0);
    vi.useRealTimers();
  });

  it("ohne Ueberlappung kommt jede Antwort an", async () => {
    vi.useFakeTimers();
    const { lade, angekommen } = ladenWieLoadSave(8000);
    const id = setInterval(ohneUeberlappung(lade), 5000);
    await vi.advanceTimersByTimeAsync(60_000);
    clearInterval(id);
    expect(angekommen.length).toBeGreaterThanOrEqual(5);
    vi.useRealTimers();
  });

  it("ein Fehlschlag sperrt den Takt nicht fuer immer", async () => {
    const warnung = vi.spyOn(console, "warn").mockImplementation(() => {});
    let aufrufe = 0;
    const takt = ohneUeberlappung(async () => {
      aufrufe += 1;
      throw new Error("netz");
    });
    takt();
    await new Promise((r) => setTimeout(r, 0));
    takt();
    expect(aufrufe).toBe(2);
    warnung.mockRestore();
  });

  it("beide Liga-Poller der Shell laufen ueber den Takt ohne Ueberlappung", () => {
    const quelle = readFileSync("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx", "utf8");
    expect(quelle).toContain("ohneUeberlappung(pollLeagueSetupStatus)");
    expect(quelle).toContain("ohneUeberlappung(pollArenaMatchdayResolveStatus)");
  });
});

describe("Draft-Seite bleibt nicht auf „Draft wird geladen“", () => {
  it("fragt nach, solange noch keine erste Antwort da ist", () => {
    expect(brauchtNachfrage({ geladen: false, status: null, taktet: false })).toBe(true);
  });

  it("fragt nach fertigem Draft und bei „kein Draft“ nicht mehr", () => {
    expect(brauchtNachfrage({ geladen: true, status: "fertig", taktet: false })).toBe(false);
    expect(brauchtNachfrage({ geladen: true, status: null, taktet: false })).toBe(false);
    expect(brauchtNachfrage({ geladen: true, status: "laeuft", taktet: false })).toBe(true);
    expect(brauchtNachfrage({ geladen: true, status: "laeuft", taktet: true })).toBe(false);
  });

  it("die Shell baut die Draft-Seite beim Ansichtswechsel nicht neu auf", () => {
    expect(readFileSync("app/foundation/shell/FoundationShell.tsx", "utf8")).toContain("key={inhaltSchluessel ?? activeView}");
    expect(readFileSync("app/foundation/FoundationShellRouterBody.tsx", "utf8")).toContain('inhaltSchluessel={ligaDraftTor.aktiv ? "liga-draft" : null}');
  });
});
