// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
import { describe, expect, it } from "vitest";

/**
 * Rauchtest der Game-Ranking-Seite (18.12.2026): lädt index.html mit daten.json in jsdom, klickt durch alle Reiter
 * und prüft, dass nichts wirft und jeder Reiter Inhalt zeigt. Netz ist gemockt, Steam-Bilder werden nicht geladen.
 */
const ordner = join(__dirname, "../../../public/game-ranking");
const html = readFileSync(join(ordner, "index.html"), "utf8");
const daten = readFileSync(join(ordner, "daten.json"), "utf8");

/* Fenster bleiben offen: nach window.close() laufen Seiten-Timer weiter und werfen ungefangene Fehler ins Vitest. */
async function starte() {
  const fehler: string[] = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => fehler.push(String(e?.message ?? e)));
  const dom = new JSDOM(html, {
    url: "http://localhost/index.html",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      const win = w as unknown as Record<string, unknown>;
      win.fetch = async (u: string) => ({ ok: String(u).includes("daten.json"), status: 200, json: async () => JSON.parse(daten) });
      win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      win.scrollTo = () => undefined;
      (w.Element.prototype as unknown as Record<string, unknown>).scrollIntoView = () => undefined;
    },
  });
  for (let i = 0; i < 40 && !dom.window.document.querySelector("#tabs button"); i++) await new Promise((r) => setTimeout(r, 50));
  return { dom, fehler };
}

describe("Game-Ranking-Seite im DOM", () => {
  it("startet und zeigt in jedem Reiter Inhalt", async () => {
    const { dom, fehler } = await starte();
    const doc = dom.window.document;
    const tabs = [...doc.querySelectorAll<HTMLButtonElement>("#tabs button")].map((b) => b.dataset.v!);
    expect(tabs).toEqual(expect.arrayContaining(["ranking", "empf", "forecast", "next", "profil", "koop", "steam", "kalib", "neu"]));
    for (const k of tabs) {
      doc.querySelector<HTMLButtonElement>(`#tab-${k}`)!.click();
      await new Promise((r) => setTimeout(r, 30));
      const text = doc.querySelector("#main")!.textContent ?? "";
      expect(text.length, `Reiter ${k} ist leer`).toBeGreaterThan(40);
      expect(text, `Reiter ${k} meldet einen Fehler`).not.toContain("konnte nicht angezeigt werden");
    }
    expect(fehler).toEqual([]);
  }, 30000);

  it("untere Handy-Leiste führt zu den Hauptreitern und öffnet Mehr", async () => {
    const { dom } = await starte();
    const doc = dom.window.document;
    const haupt = [...doc.querySelectorAll<HTMLButtonElement>("#bnav > button")];
    expect(haupt.length).toBe(5);
    doc.querySelector<HTMLButtonElement>('#bnav [data-act="mehr"]')!.click();
    expect(doc.querySelectorAll("#bnav .bmehr button").length).toBeGreaterThan(2);
  }, 30000);
});
