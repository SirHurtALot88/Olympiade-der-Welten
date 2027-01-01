// Schnittstelle der Live-Stimmen in der Engine (arena-engine/70-05): fordert nichts ohne Nutzen an.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

const quelle = readFileSync(path.join(process.cwd(), "arena-engine/70-05-kommentar-stimme.js"), "utf8");
const block = quelle.split("// <stimme>")[1]!.split("// </stimme>")[0]!.replace(/^.*\n/, "");

type Lage = { komSchalter: boolean; stumm: boolean; schnelldurchAktiv: boolean; bkMuted: boolean; bkVolume: number; kommentar: number };
function bauen(mehr: Partial<Lage> = {}, fetchImpl = vi.fn(async () => new Response(null, { status: 204, headers: { "X-Stimme-Grund": "grenze" } }))) {
  const l: Lage = { komSchalter: true, stumm: false, schnelldurchAktiv: false, bkMuted: false, bkVolume: 0.6, kommentar: 1, ...mehr };
  const api = new Function(
    "komSchalter", "stumm", "schnelldurchAktiv", "instanzGestoppt", "bkMuted", "bkVolume", "tonKanal", "fetch",
    `${block}\nreturn {stimmeHolen,stimmeVorausladen,stimmeAbbrechen};`,
  )(l.komSchalter, l.stumm, l.schnelldurchAktiv, false, l.bkMuted, l.bkVolume, { kommentar: l.kommentar }, fetchImpl) as {
    stimmeHolen(s: unknown): Promise<unknown>;
    stimmeVorausladen(s: unknown[], t: number): number;
    stimmeAbbrechen(): void;
  };
  return { api, fetchImpl };
}
const satz = (abS: number, text = `Satz ${abS}`) => ({ sprecher: "gorrak", text, abS });

describe("Live-Stimmen in der Arena", () => {
  it("fordert bei Kommentar aus, stumm, Regler 0 und Schnellsimulation nichts an", async () => {
    for (const lage of [{ komSchalter: false }, { bkMuted: true }, { bkVolume: 0 }, { kommentar: 0 }, { stumm: true }, { schnelldurchAktiv: true }]) {
      const { api, fetchImpl } = bauen(lage);
      expect(await api.stimmeHolen(satz(1))).toBeNull();
      expect(api.stimmeVorausladen([satz(1)], 0)).toBe(0);
      expect(fetchImpl).not.toHaveBeenCalled();
    }
  });

  it("laedt nur 30 Sekunden voraus", () => {
    const { api, fetchImpl } = bauen();
    expect(api.stimmeVorausladen([satz(5), satz(30), satz(90)], 0)).toBe(2);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("fragt nach erreichter Grenze nicht weiter", async () => {
    const { api, fetchImpl } = bauen();
    expect(await api.stimmeHolen(satz(1))).toBeNull();
    expect(await api.stimmeHolen(satz(2))).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
