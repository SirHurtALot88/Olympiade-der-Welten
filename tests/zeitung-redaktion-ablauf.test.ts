/**
 * Der Ablauf gegen eine nachgemachte API: einmal je Meldung bezahlt, nach einem Fehler nichts belegt, ohne Schluessel kein Aufruf.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setzeClaudeDraftFetch } from "@/lib/draft/claude-draft";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getDatabase } from "@/lib/persistence/sqlite";
import { schreibeAusgabe } from "@/lib/zeitung/redaktion";
import type { Ausgabe, Meldung } from "@/lib/zeitung/typen";

vi.mock("@/lib/zeitung/lage", () => ({
  zeitungsLigen: () => ({ haupt: 1, beide: false }),
  ladeSaison: (gameState: GameState) => ({ gameState, klubs: new Map(), andere: new Map(), spieler: () => null }),
}));

const meldung: Meldung = { z: "Z01", platz: "B", rubrik: "Sport", klubs: [], spieler: [], titel: ["Vorlage"], text: [["Text"]], fakten: [{ feld: "Baustein", wert: "Z01" }] };
const gameState = { season: { id: "s1" }, players: [], seasonState: {} } as unknown as GameState;
const ausgabe = { saison: 1, spieltag: 3, meldungen: [meldung], verfuegbar: [3] } as unknown as Ausgabe;

let aufrufe = 0;
const antworte = (status: number) =>
  setzeClaudeDraftFetch(async () => {
    aufrufe += 1;
    const body = { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ meldungen: [{ id: "m1", titel: "Neu", absaetze: ["Frisch."] }] }) }], usage: { input_tokens: 10, output_tokens: 5 } };
    return { ok: status === 200, status, text: async () => JSON.stringify(body) };
  });

beforeEach(() => {
  aufrufe = 0;
  vi.stubEnv("OLY_ZEITUNG_CLAUDE", "an");
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  vi.stubEnv("OLY_CLAUDE_KEY", "");
  vi.stubEnv("OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI", `/tmp/oly-zeitung-verbrauch-${process.pid}.json`);
  getDatabase().prepare("INSERT OR IGNORE INTO saves (save_id, name, status, created_at, updated_at) VALUES (?, 'x', 'active', 'x', 'x')").run("probe");
});
afterEach(() => {
  setzeClaudeDraftFetch(null);
  vi.unstubAllEnvs();
});

describe("Redaktion: Ablauf", () => {
  it("fragt ohne Schlüssel nie", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    antworte(200);
    expect(await schreibeAusgabe(gameState, "probe", ausgabe)).toBeNull();
    expect(aufrufe).toBe(0);
  });

  it("bezahlt jede Meldung nur einmal", async () => {
    antworte(200);
    expect((await schreibeAusgabe(gameState, "probe", ausgabe))?.uebernommen).toBe(1);
    expect(await schreibeAusgabe(gameState, "probe", ausgabe)).toBeNull();
    expect(aufrufe).toBe(1);
  });

  it("belegt nach einem Fehler nichts und macht danach Pause", async () => {
    antworte(429);
    const andere = { ...ausgabe, spieltag: 4 };
    expect((await schreibeAusgabe(gameState, "probe", andere))?.fehler).toBe("HTTP 429");
    expect(getDatabase().prepare("SELECT COUNT(*) AS n FROM zeitung_texte WHERE nr = 4").get()).toEqual({ n: 0 });
    expect(await schreibeAusgabe(gameState, "probe", andere)).toBeNull();
    expect(aufrufe).toBe(1);
  });
});
