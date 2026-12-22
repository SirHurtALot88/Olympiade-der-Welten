import { describe, expect, it } from "vitest";

import { ladeServerSchalter, serverSchalterAusCompose, uebernimmServerSchalter } from "../scripts/server-schalter";

const COMPOSE = ["      OLY_A: ${OLY_A:-neu}", "      OLY_LEER: ${OLY_LEER:-}", "      # OLY_B: ${OLY_B:-neu}", "      OLY_KI_DRAFT_CLAUDE: ${OLY_KI_DRAFT_CLAUDE:-neu}", "      OLY_C: \"${OLY_C:-an}\"", ""].join("\n");

describe("Server-Schalter im Messweg", () => {
  it("liest nur Schalter mit Standardwert, ohne Kommentare und ohne Claude im Draft", () => {
    expect(serverSchalterAusCompose(COMPOSE)).toEqual({ OLY_A: "neu", OLY_C: "an" });
  });

  it("füllt fehlende Schalter und meldet bewusste Abweichungen", () => {
    const env = { OLY_A: "alt", OLY_C: "" } as unknown as NodeJS.ProcessEnv;
    expect(uebernimmServerSchalter(env, { OLY_A: "neu", OLY_C: "an" })).toEqual([{ name: "OLY_A", server: "neu", lauf: "alt" }]);
    expect(env.OLY_A).toBe("alt");
    expect(env.OLY_C).toBe("an");
  });

  it("findet in der echten Server-Konfiguration die drei Gehaltsregeln, die im Code aus sind", () => {
    expect(ladeServerSchalter()).toMatchObject({ OLY_GEHALTSMODELL: "lage", OLY_GEHALTS_MARKT: "neu", OLY_VERTRAGSLOSE_ANGEBOT: "neu" });
  });
});
