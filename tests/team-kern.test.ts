import { describe, expect, it } from "vitest";

import { kernDeckel, kernPlus, signaturWert, SIGNATUR } from "@/lib/ai/organic-squad/team-kern-draft";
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

  it("begrenzt Nebenarten und gibt nur dem Kern einen Zusatz", () => {
    const pirat = spieler({ subclasses: ["Pirate"] });
    const fechter = kernDeckel("P-C", spieler({ subclasses: ["Swashbuckler"] }), 6)!;
    const wanderer = kernDeckel("P-C", spieler({ subclasses: ["Wayfarer"] }), 6)!;
    expect(kernDeckel("P-C", pirat, 6)).toBe(6);
    expect(fechter).toBeLessThan(6);
    expect(wanderer).toBeLessThan(fechter);
    expect(kernPlus("P-C", pirat, 6)).toBe(2);
    expect(kernPlus("V-V", spieler({ subclasses: ["Viking"] }), -4)).toBe(8);
    expect(kernPlus("P-C", spieler({ subclasses: ["Wayfarer"] }), 6)).toBe(0);
    expect(kernDeckel("unbekannt", spieler({}), 3)).toBe(3);
  });

  it("gibt Zuschlag nur dem Kern und bestraft die falsche Rasse am staerksten", () => {
    expect(signaturWert("V-V", spieler({ subclasses: ["Viking"] }))).toBe(SIGNATUR.kern);
    expect(signaturWert("R-C", spieler({ race: "Construct", subclasses: ["Guardian", "Druid"] }))).toBe(SIGNATUR.falscheRasse);
    expect(signaturWert("unbekannt", spieler({}))).toBeUndefined();
  });

  it("stellt Echsen vor Trickster und laesst Menschen bei A-A schwach mitzaehlen", () => {
    const echse = spieler({ race: "Lizard" });
    const trickser = spieler({ race: "Construct", subclasses: ["Trickster"] });
    expect(kernStufe("Z-H", { race: "Lizard" })).toBe("kern");
    expect(kernStufe("Z-H", { race: "Construct", subclasses: ["Trickster"] })).toBe("zweit");
    expect(kernPlus("Z-H", echse, 4)).toBeGreaterThan(kernPlus("Z-H", trickser, 4));
    expect(signaturWert("Z-H", echse)!).toBeGreaterThan(signaturWert("Z-H", trickser)!);
    expect(kernStufe("A-A", { race: "Human" })).toBe("zweit");
    expect(kernStufe("A-A", { race: "Human", subclasses: ["Isolated"] })).toBe("kern");
  });

  it("zeigt den Superfit nur auf Wunsch als 10", () => {
    const pirat = spieler({ subclasses: ["Pirate"] });
    const ohne = calculateTransfermarktFit(pirat, [], { teamId: "P-C" });
    const mit = calculateTransfermarktFit(pirat, [], { teamId: "P-C", superfit: true });
    expect(mit.fitSubclasses).toBe(KERN_FIT);
    expect(ohne.fitSubclasses).toBeLessThan(KERN_FIT);
  });

  it("nennt je Team hoechstens zwei Kern-Unterklassen, nur die Kronenlosen mehr", () => {
    for (const [teamId, kern] of Object.entries(TEAM_KERN)) expect(kern.unter?.length ?? 0, teamId).toBeLessThanOrEqual(teamId === "C-K" ? 4 : 2);
    expect(Object.keys(TEAM_KERN)).toHaveLength(40);
  });
});
