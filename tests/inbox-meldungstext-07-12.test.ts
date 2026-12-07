import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { meldungstextFuerAnzeige, transferMeldungstext } from "@/lib/foundation/inbox-meldungstext";

const namen: Record<string, string> = { "player-2687-maru": "Maru Sinclair" };
const nameVon = (id: string) => namen[id];

describe("Inbox-Meldungstext (Sichtprüfung 07.12., Fund 3)", () => {
  it("neue Transfermeldung: Name, deutsche Zahlen, Einheit C", () => {
    expect(transferMeldungstext("Maru Sinclair", 23.64, 7.22)).toBe("Maru Sinclair: 23,6 C Ablöse, 7,2 C Gehalt.");
  });
  it("alte gespeicherte Meldung wird beim Anzeigen aufgelöst", () => {
    const neu = meldungstextFuerAnzeige("player-2687-maru: 23.64 Fee, 7.22 Gehalt.", nameVon);
    expect(neu).toBe("Maru Sinclair: 23,6 C Ablöse, 7,2 C Gehalt.");
    expect(neu).not.toMatch(/player-/);
  });
  it("unbekannte Id bleibt stehen, Text ohne Muster unverändert", () => {
    expect(meldungstextFuerAnzeige("player-x: 1 Fee, 2 Gehalt.", nameVon)).toContain("player-x");
    expect(meldungstextFuerAnzeige("Kein Treffer.", nameVon)).toBe("Kein Treffer.");
  });
  it("Wächter: Erzeugung schreibt keine rohe playerId in den Text, Anzeige löst auf", () => {
    const dienst = readFileSync("lib/foundation/game-inbox-service.ts", "utf8");
    expect(dienst).not.toMatch(/description: `\$\{transfer\.playerId\}/);
    const anzeige = readFileSync("app/foundation/inbox-v2/PostfachModern.tsx", "utf8");
    expect(anzeige).not.toMatch(/\{item\.description\}/);
  });
});
