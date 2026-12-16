import { describe, expect, it } from "vitest";
import { agentTokenAusKopf, agentZugangErlaubt } from "./zugang";

describe("Agent-Token Zugang", () => {
  it("liest nur Bearer mit Kennung", () => {
    expect(agentTokenAusKopf("Bearer lecagent_abc-DEF_1")).toBe("lecagent_abc-DEF_1");
    expect(agentTokenAusKopf("Bearer anderes")).toBeNull();
    expect(agentTokenAusKopf(null)).toBeNull();
  });
  it("erlaubt nur Lesen unter /api, nie Anmeldung und Verwaltung", () => {
    expect(agentZugangErlaubt("GET", "/api/ebay/angebote-abgleich")).toBe(true);
    expect(agentZugangErlaubt("HEAD", "/api/stand")).toBe(true);
    expect(agentZugangErlaubt("POST", "/api/stand")).toBe(false);
    expect(agentZugangErlaubt("DELETE", "/api/stand")).toBe(false);
    expect(agentZugangErlaubt("GET", "/sortiment")).toBe(false);
    expect(agentZugangErlaubt("GET", "/api/agent-token")).toBe(false);
    expect(agentZugangErlaubt("GET", "/api/widget-schluessel")).toBe(false);
    expect(agentZugangErlaubt("GET", "/api/auth/login")).toBe(false);
  });
});
