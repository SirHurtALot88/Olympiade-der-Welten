// Stimmen-Dienst (lib/kommentar-stimme): Kostenbremse, Speicher, Tonhoehe. Kein Aufruf an Fish.
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pruefeSatz, setzeDienstZurueckFuerTests, sprich, stimmeStand, type Satz } from "@/lib/kommentar-stimme/dienst";
import { leseWav, schreibeWav, tonhoeheHz } from "@/lib/kommentar-stimme/wav";

const sinus = (hz: number, rate = 24000) =>
  schreibeWav({ rate, samples: Int16Array.from({ length: rate }, (_, i) => Math.round(9000 * Math.sin((2 * Math.PI * hz * i) / rate))) });

let ordner: string;
const env = (mehr: Record<string, string> = {}) => ({ OLY_KOMMENTAR_STIMME: "an", FISH_API_KEY: "test", ...mehr }) as unknown as NodeJS.ProcessEnv;
const fish = (...tone: Buffer[]) => {
  let i = 0;
  return vi.fn(async () => new Response(new Uint8Array(tone[Math.min(i++, tone.length - 1)]!), { status: 200 }));
};
const satz = (text: string, sprecher: Satz["sprecher"] = "gorrak"): Satz => ({ sprecher, stimmung: "neutral", text });

beforeEach(() => {
  ordner = mkdtempSync(path.join(tmpdir(), "stimme-"));
  setzeDienstZurueckFuerTests();
});
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

describe("Stimmen-Dienst", () => {
  it("ist ohne Schalter oder ohne Schluessel aus und ruft nichts auf", async () => {
    const holen = fish(sinus(150));
    for (const e of [{ FISH_API_KEY: "x" }, { OLY_KOMMENTAR_STIMME: "an" }]) {
      expect(await sprich(satz("Hallo"), { env: e as unknown as NodeJS.ProcessEnv, ordner, holen })).toEqual({ ok: false, grund: "aus" });
    }
    expect(holen).not.toHaveBeenCalled();
  });

  it("bezahlt denselben Satz einmal, auch gleichzeitig, mit festem Modell", async () => {
    const holen = fish(sinus(200));
    const opt = { env: env(), ordner, holen };
    const [a, b] = await Promise.all([sprich(satz("Was für ein Treffer!"), opt), sprich(satz("Was für ein Treffer!"), opt)]);
    const c = await sprich(satz("Was für ein Treffer!"), opt);
    expect([a.ok, b.ok, c.ok && c.ausSpeicher]).toEqual([true, true, true]);
    expect(holen).toHaveBeenCalledTimes(1);
    const init = (holen.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).model).toBe("s3-pro");
    expect(stimmeStand(opt).heuteSaetze).toBe(1);
  });

  it("haelt Tages- und Wochengrenze ein", async () => {
    const holen = fish(sinus(200));
    const tag = (n: number) => Date.UTC(2027, 0, n, 12);
    // 100 Bytes = 0,0015 $; Tag reicht fuer einen Satz, die Woche fuer zwei.
    const e = env({ OLY_KOMMENTAR_STIMME_TAG_USD: "0.002", OLY_KOMMENTAR_STIMME_WOCHE_USD: "0.0035" });
    const lauf = (buchstabe: string, n: number) => sprich(satz(buchstabe.repeat(100)), { env: e, ordner, holen, jetzt: () => tag(n) });
    expect((await lauf("a", 1)).ok).toBe(true);
    expect(await lauf("b", 1)).toEqual({ ok: false, grund: "grenze" });
    expect((await lauf("c", 2)).ok).toBe(true);
    expect(await lauf("d", 3)).toEqual({ ok: false, grund: "grenze" });
    expect((await lauf("e", 9)).ok).toBe(true);
    expect(holen).toHaveBeenCalledTimes(3);
  });

  it("erzeugt eine gekippte Vex genau einmal neu", async () => {
    const holen = fish(sinus(400), sinus(160));
    expect((await sprich(satz("Na sowas.", "vex"), { env: env(), ordner, holen })).ok).toBe(true);
    expect(holen).toHaveBeenCalledTimes(2);
  });

  it("laesst den Satz sonst weg und bezahlt ihn kein drittes Mal", async () => {
    const holen = fish(sinus(400));
    const opt = { env: env(), ordner, holen };
    expect(await sprich(satz("Na sowas.", "vex"), opt)).toEqual({ ok: false, grund: "tonhoehe" });
    expect(await sprich(satz("Na sowas.", "vex"), opt)).toEqual({ ok: false, grund: "tonhoehe" });
    expect(holen).toHaveBeenCalledTimes(2);
  });

  it("erstattet bei Ablehnung und macht Pause", async () => {
    const holen = vi.fn(async () => new Response("nein", { status: 402 }));
    const opt = { env: env(), ordner, holen };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await sprich(satz("Eins"), opt)).toEqual({ ok: false, grund: "fehler" });
    expect(await sprich(satz("Zwei"), opt)).toEqual({ ok: false, grund: "fehler" });
    expect(holen).toHaveBeenCalledTimes(1);
    expect(stimmeStand(opt).heuteUsd).toBe(0);
    expect(readdirSync(ordner).filter((n) => n.endsWith(".wav"))).toEqual([]);
  });

  it("fordert nach Abbruch nichts mehr an", async () => {
    const holen = fish(sinus(200));
    const abbruch = new AbortController();
    abbruch.abort();
    expect(await sprich(satz("Zu spät"), { env: env(), ordner, holen, signal: abbruch.signal })).toEqual({ ok: false, grund: "abgebrochen" });
    expect(holen).not.toHaveBeenCalled();
  });

  it("nimmt nur saubere, kurze Saetze bekannter Sprecher", () => {
    expect(pruefeSatz({ sprecher: "vex", text: " (excited) Tor! " })).toEqual({ sprecher: "vex", stimmung: "neutral", text: "excited Tor!" });
    expect(pruefeSatz({ sprecher: "silas", text: "Hallo" })).toBeNull();
    expect(pruefeSatz({ sprecher: "toString", text: "Hallo" })).toBeNull();
    expect(pruefeSatz({ sprecher: "vex", text: "a".repeat(221) })).toBeNull();
    expect(pruefeSatz({ sprecher: "vex", stimmung: "schrill", text: "Hallo" })).toBeNull();
  });

  it("misst die Tonhoehe", () => {
    for (const hz of [110, 200, 380]) expect(Math.abs(tonhoeheHz(leseWav(sinus(hz))!) - hz)).toBeLessThan(hz * 0.04);
  });
});
