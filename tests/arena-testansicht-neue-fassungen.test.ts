/** Die Testansicht zeigt nur die neuen Fassungen (Chris, 30.12.), auch bei einem Spielstand mit alten Stempeln. */
import { describe, expect, it } from "vitest";

import { mitNeuenFormaten } from "@/lib/resolve/arena-testansicht-formate";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

describe("Testansicht: neue Fassungen", () => {
  it("Takeshi Pool, Gelaende-Staffel und Gewichtheben als Schicht", () => {
    const alt = {
      season: { id: "season-1", matchdayIds: ["md-1"] },
      matchdayState: { matchdayId: "md-1" },
      seasonState: {
        seasonId: "season-1",
        matchdayResults: [],
        formatVarianten: { seasonId: "season-1", quelle: "standard", disziplinen: [], ziehung: {}, wertung: {}, standardAb: null },
      },
    };
    const u = arenaFormatByDisciplineId(mitNeuenFormaten(alt as never), "md-1", "alle") as Record<string, unknown>;
    expect(u.takeshiPool).toBe("pool");
    expect(u.takeshiKurs).toBe("weit");
    expect(u.staffelStrecke).toBe("gelaende");
    expect(u.gewichthebenFormat).toBe("schicht");
  });
});
