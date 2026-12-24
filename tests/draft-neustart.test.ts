import { describe, expect, it, vi } from "vitest";

import {
  draftAntwortFehler,
  fehlerText,
  SERVER_WEG,
  SERVER_WEG_PAUSEN_MS,
  wiederholeWennServerWeg,
} from "@/app/foundation/draft-modern/draft-format";
import { torProbePauseMs } from "@/app/foundation/draft-modern/draft-tor";

/**
 * 24.12.: Chris' „Draft spielen“ fiel in den Neustart beim Ausrollen. Die Seite zeigte nur `draft_aktion_fehlgeschlagen`,
 * und nach dem Neuladen gab die Draft-Probe nach drei Versuchen auf („Liga wird erstellt“).
 */
describe("Draft-Start während eines Server-Neustarts", () => {
  it("nennt den echten Grund statt eines Sammelcodes", () => {
    expect(draftAntwortFehler(502, undefined)).toBe(SERVER_WEG);
    expect(draftAntwortFehler(503, null)).toBe(SERVER_WEG);
    expect(draftAntwortFehler(500, undefined)).toBe("server_fehler_500");
    expect(draftAntwortFehler(409, "draft_wartet_auf_start")).toBe("draft_wartet_auf_start");
    expect(fehlerText(SERVER_WEG)).toContain("Neustart");
  });

  it("sendet erneut, bis der Server wieder antwortet", async () => {
    const senden = vi
      .fn<() => Promise<{ success: boolean; error?: string }>>()
      .mockResolvedValueOnce({ success: false, error: SERVER_WEG })
      .mockResolvedValueOnce({ success: false, error: SERVER_WEG })
      .mockResolvedValue({ success: true });
    const beimWarten = vi.fn();
    const antwort = await wiederholeWennServerWeg(senden, { warte: async () => undefined, beimWarten });
    expect(antwort.success).toBe(true);
    expect(senden).toHaveBeenCalledTimes(3);
    expect(beimWarten).toHaveBeenCalledTimes(2);
  });

  it("wiederholt eine Absage des Servers nicht und gibt nach gut einer Minute auf", async () => {
    const abgelehnt = vi.fn(async () => ({ success: false, error: "nicht_am_zug" }));
    await wiederholeWennServerWeg(abgelehnt, { warte: async () => undefined });
    expect(abgelehnt).toHaveBeenCalledTimes(1);

    const weg = vi.fn(async () => ({ success: false, error: SERVER_WEG }));
    const antwort = await wiederholeWennServerWeg(weg, { warte: async () => undefined });
    expect(antwort.error).toBe(SERVER_WEG);
    expect(weg).toHaveBeenCalledTimes(SERVER_WEG_PAUSEN_MS.length + 1);
    expect(SERVER_WEG_PAUSEN_MS.reduce((summe, ms) => summe + ms, 0)).toBeGreaterThanOrEqual(60_000);
  });

  it("fragt nach dem Draft ohne Ende weiter, nur seltener", () => {
    expect(torProbePauseMs(0)).toBe(2500);
    expect(torProbePauseMs(3)).toBe(5000);
    expect(torProbePauseMs(500)).toBe(5000);
  });
});
