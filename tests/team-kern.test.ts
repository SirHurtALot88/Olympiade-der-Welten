import { describe, expect, it } from "vitest";

import { kernPassung, signaturWert, SIGNATUR } from "@/lib/ai/organic-squad/team-kern-draft";
import { KERN_FIT, kernStufe, TEAM_KERN } from "@/lib/foundation/team-kern";
import { calculateTransfermarktFit } from "@/lib/market/transfermarkt-fit";
import type { Player } from "@/lib/data/olyDataTypes";

const spieler = (teile: Partial<Player>): Player =>
  ({ id: "p-test", race: "Human", subclasses: [], traitsPositive: [], traitsNegative: [], alignment: "Neutral", ...teile }) as unknown as Player;

describe("Kern-Typ je Team", () => {
  it("kennt Kern, Nebenart und Fueller bei der Pirate Crew", () => {
    expect(kernStufe("P-C", { subclasses: ["Pirate"] })).toBe("kern");
    expect(kernStufe("P-C", { subclasses: ["Swashbuckler"] })).toBe("neben");
    expect(kernStufe("P-C", { subclasses: ["Wayfarer"] })).toBe("fueller");
    expect(kernStufe("P-C", { subclasses: ["Wayfarer"] }, "junge piratin mit dreispitz")).toBe("kern");
    expect(kernStufe("P-C", { subclasses: ["Bot"] }, "steht in einem raumschiff")).toBe("keine");
  });

  it("zieht den Kern nach oben und begrenzt Nebenarten", () => {
    const pirat = kernPassung("P-C", spieler({ subclasses: ["Pirate"] }), 6)!;
    const fechter = kernPassung("P-C", spieler({ subclasses: ["Swashbuckler"] }), 6)!;
    const wanderer = kernPassung("P-C", spieler({ subclasses: ["Wayfarer"] }), 6)!;
    expect(pirat).toBeGreaterThan(fechter);
    expect(fechter).toBeGreaterThan(wanderer);
    expect(kernPassung("V-V", spieler({ subclasses: ["Viking"] }), -4)).toBe(4);
    expect(kernPassung("unbekannt", spieler({}), 3)).toBe(3);
  });

  it("gibt Zuschlag nur dem Kern und bestraft die falsche Rasse am staerksten", () => {
    expect(signaturWert("V-V", spieler({ subclasses: ["Viking"] }))).toBe(SIGNATUR.kern);
    expect(signaturWert("R-C", spieler({ race: "Construct", subclasses: ["Guardian", "Druid"] }))).toBe(SIGNATUR.falscheRasse);
    expect(signaturWert("unbekannt", spieler({}))).toBeUndefined();
  });

  it("zeigt den Superfit nur auf Wunsch als 10", () => {
    const pirat = spieler({ subclasses: ["Pirate"] });
    const ohne = calculateTransfermarktFit(pirat, [], { teamId: "P-C" });
    const mit = calculateTransfermarktFit(pirat, [], { teamId: "P-C", superfit: true });
    expect(mit.fitSubclasses).toBe(KERN_FIT);
    expect(ohne.fitSubclasses).toBeLessThan(KERN_FIT);
  });

  it("nennt je Team hoechstens zwei Kern-Unterklassen", () => {
    for (const [teamId, kern] of Object.entries(TEAM_KERN)) expect(kern.unter?.length ?? 0, teamId).toBeLessThanOrEqual(2);
    expect(Object.keys(TEAM_KERN)).toHaveLength(40);
  });
});
