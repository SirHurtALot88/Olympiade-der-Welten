import { describe, expect, it } from "vitest";

import { MUTATOR_FORM_JE_TREFFER } from "@/lib/battle/battle-mutator-organisch";
import { mutatorTexte } from "@/lib/battle/mutator-texte";
import { getLegacyMutatorSourceSummary } from "@/lib/lineups/legacy-lineup-modifiers";
import { isBattleModeSave } from "@/lib/season/game-mode";

const alle = (t: ReturnType<typeof mutatorTexte>) => Object.values(t).join(" | ");

describe("Mutator-Texte je Spielmodus (O47)", () => {
  it("Battle: Form, nie Score oder Bonus-PP, mit der echten Hoehe", () => {
    const t = mutatorTexte(true);
    expect(t.hinweis).toContain("Form");
    expect(t.hinweis).toContain(String(MUTATOR_FORM_JE_TREFFER).replace(".", ","));
    expect(alle(t)).not.toMatch(/Bonus-Score|Bonus-PP|Bonus-PP \(0,3er\)/);
    expect(alle(t)).toContain("keine Punkte");
  });

  it("Manager: Score und PP wie gerechnet (+6, max +12, +0,3)", () => {
    const t = mutatorTexte(false);
    expect(t.hinweis).toContain("Bonus-Score");
    expect(t.hinweis).toContain("+6");
    expect(t.hinweis).toContain("+12");
    expect(t.hinweis).toContain("+0,3");
    expect(t.spalteTitel).toContain("0,3er");
  });

  it("Modus kommt aus dem Spielstand", () => {
    expect(isBattleModeSave({ scenarioMeta: { gameMode: "battle" } } as never)).toBe(true);
    expect(isBattleModeSave({ scenarioMeta: {} } as never)).toBe(false);
  });

  it("Quellenzeile nennt Form statt Score/PP im Battle-Modus", () => {
    expect(getLegacyMutatorSourceSummary().sourceLabel).toContain("+3,5 Form");
  });
});
