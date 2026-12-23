/**
 * TAKESHI, TAFEL „AM START“ (23.12.): die Tafel zeigt das EIGENE Team der Vierergruppe (`eigeneSeite` vom Host), nicht das erste.
 * Fund: bei einem eigenen Team auf Platz 3 der Gruppe standen dort die Läufer von Team 1. Node-Motor, die Leinwand wird mitgelesen.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

type Kader = Record<string, unknown>[];

/** Vier Kader zu je sechs, Läufer „T<Team>L<Nr>“, damit jeder Text auf der Leinwand seinem Team zugeordnet werden kann. */
function vierKader(): Kader[] {
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")) as { varianten: Array<{ heim: Kader; gast: Kader }> };
  const basis = familie.varianten.flatMap((v) => [v.heim, v.gast]).slice(0, 4);
  return basis.map((k, t) => k.slice(0, 6).map((p, i) => ({ ...p, n: `T${t + 1}L${i + 1}`, id: `T${t + 1}L${i + 1}` })));
}

describe("Takeshi: Tafel „Am Start“ gehört dem eigenen Team", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  beforeAll(async () => { seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups")); }, 120_000);
  afterAll(() => seite?.schliessen?.());

  async function texteAmStart(eigeneSeite: number | null): Promise<string[]> {
    return seite.evaluate(({ teams, eigen }: { teams: Kader[]; eigen: number | null }) => {
      const A = (window as any).__arena;
      const proto = Object.getPrototypeOf(document.createElement("canvas").getContext("2d"));
      const vorher = proto.fillText;
      const namen = ["Alpha", "Bravo", "Charlie", "Delta"];
      const pod = { teams: teams.map((k, i) => ({ name: namen[i], kurz: namen[i].slice(0, 2), kader: k })), k: 6, saat: 11, aufstellung: null, eigeneSeite: eigen };
      A.bahnPodAnzeigen("takeshis-castle", null);
      A.setDisc("takeshis-castle");
      A.bahnPodAnzeigen("takeshis-castle", pod);
      const texte: string[] = [];
      proto.fillText = function (t: unknown) { texte.push(String(t)); };
      try { A.sondenLauf(1); } finally { proto.fillText = vorher; }
      A.bahnPodAnzeigen("takeshis-castle", null);
      return texte;
    }, { teams: vierKader(), eigen: eigeneSeite });
  }

  const laeuferIm = (texte: string[]) => [...new Set(texte.filter((t) => /^T\dL\d$/.test(t)))].sort();

  it("eigenes Team auf Platz 3 der Gruppe: Teamname und nur die eigenen Läufer", async () => {
    const texte = await texteAmStart(2);
    expect(texte).toContain("AM START · CHARLIE");
    expect(laeuferIm(texte)).toEqual(["T3L1", "T3L2", "T3L3", "T3L4", "T3L5", "T3L6"]);
  }, 120_000);

  it("ohne Angabe des Hosts bleibt es beim ersten Team, mit dessen Namen in der Tafel", async () => {
    const texte = await texteAmStart(null);
    expect(texte).toContain("AM START · ALPHA");
    expect(laeuferIm(texte)).toEqual(["T1L1", "T1L2", "T1L3", "T1L4", "T1L5", "T1L6"]);
  }, 120_000);
});
