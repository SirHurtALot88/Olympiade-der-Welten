/**
 * Struktur-Wächter (30.11.): Ewige Tabelle (`allTimeTable`) und Transferhistorie (`historyV2`) folgen dem Mockup
 * `public/mockups/historie-modern-18-11.html` und stehen auf den Schrift-Tokens der App; die alten
 * `.nl-alltime`-/`.nl-thist`-Blöcke sind aus `globals.css` raus (übrig bleibt nur, was die Bestenlisten nutzen).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const TRANSFERS = lies("components/foundation/historie/HistorieTransfers.tsx");
const TEAMS = lies("components/foundation/historie/HistorieTeamHistorie.tsx");
const CSS = lies("components/foundation/historie/historie-modern.css");
const GLOBAL = lies("app/globals.css");

describe("Historie-Seiten im Mockup-Stil", () => {
  it("die alten NewLook-Komponenten sind weg, die Clients reichen an die neuen Komponenten durch", () => {
    expect(existsSync(join(process.cwd(), "app/foundation/all-time-table-v2/AllTimeTableNewLook.tsx"))).toBe(false);
    expect(existsSync(join(process.cwd(), "app/foundation/transfer-history-v2/TransferHistoryV2NewLook.tsx"))).toBe(false);
    expect(lies("app/foundation/all-time-table-v2/AllTimeTableClient.tsx")).toContain("HistorieTeamHistorie");
    expect(lies("app/foundation/transfer-history-v2/TransferHistoryV2Client.tsx")).toContain("HistorieTransfers");
  });
  it("Schrift hängt an den App-Tokens, nicht an festen Familien", () => {
    expect(CSS).toMatch(/--haus:var\(--schrift-haus/);
    expect(CSS).toMatch(/--zahl:var\(--schrift-zahl/);
    expect(CSS).not.toMatch(/system-ui/);
  });
  it("Tabellen sind sortierbar (Transfers und Ewige Tabelle)", () => {
    expect(TRANSFERS).toMatch(/setSortUmgekehrt/);
    expect(TEAMS).toMatch(/setTSort/);
    expect(TEAMS).toMatch(/setSSort/);
  });
  it("die alten Stilblöcke sind aus globals.css entfernt", () => {
    expect(GLOBAL).not.toMatch(/\.nl-thist/);
    expect(GLOBAL).not.toMatch(/\.nl-alltime-(kpi|chart|liga|team-cell|table-card|live-card|season-badge|hint)/);
    expect(GLOBAL).not.toMatch(/\.is-new-look \.nl-alltime \{/);
  });
});
