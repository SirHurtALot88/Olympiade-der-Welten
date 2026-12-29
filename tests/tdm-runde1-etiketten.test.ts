/**
 * TDM RUNDE 1 (18.12.): Die Testansicht der Battle Arena zeigte im HUD "Best of 3" / "Serie", obwohl der Motor das Respawn-Gefecht spielt.
 * Ursache: das HUD las die Stempel des geladenen Spielstands (alt), der Motor die neuen (`mitNeuenFormaten`). Beide lesen jetzt dieselbe Kopie.
 */
import { describe, expect, it } from "vitest";
import { mitNeuenFormaten } from "@/lib/resolve/arena-testansicht-formate";
import { kampfLeichtAktivFuer } from "@/lib/resolve/kampf-leicht";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { tdmSerieFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const altesSpiel = () =>
  ({
    scenarioMeta: { gameMode: "season" },
    season: { id: "S3" },
    seasonState: {
      seasonId: "S3",
      tdmFormat: { seasonId: "S3", wechsel: [{ ab: null, format: "alt" }] },
      kampfRegel: { seasonId: "S3", regel: "alt" },
    },
  }) as never;

describe("Testansicht-HUD: Format aus den neuen Stempeln", () => {
  it("der alte Spielstand zeigt ohne Kopie die Serie, mit der Kopie Respawn", () => {
    const alt = altesSpiel();
    expect(tdmSerieFuer(alt, "tdm", null)).not.toBe("respawn");
    const neu = mitNeuenFormaten(alt);
    expect(tdmSerieFuer(neu, "tdm", null)).toBe("respawn");
    const anzeige = formatAnzeigeFuer(neu, "tdm", null, "Battle Arena · Test");
    expect(anzeige?.formatId).toBe("respawn");
    expect(anzeige?.marke).not.toMatch(/Best of 3|Serie/i);
  });

  it("Testansicht rechnet das TDM mit der leichten Kampf-Regel wie der Server-Standard (Halt, Rückzug, Puste)", () => {
    const alt = altesSpiel();
    expect(kampfLeichtAktivFuer(alt, null)).toBe(false);
    expect(kampfLeichtAktivFuer(mitNeuenFormaten(alt), null)).toBe(true);
  });

  it("der Host gibt dem Test-HUD die Kopie, im Spieltag den Spielstand", () => {
    const host = readFileSync(join(process.cwd(), "app/foundation/battle-arena/FoundationBattleArenaHost.tsx"), "utf8");
    expect(host).toMatch(/hudGameStateTest = useMemo\(\(\) => \(spieltag == null \? mitNeuenFormaten\(gameState\) : gameState\)/);
    expect(host).toMatch(/container=\{testContainer\}\s*gameState=\{hudGameStateTest\}/);
  });

  it("Kampf-HUD: kein Dauer-Erklaersatz im Kopf, keine untere Impact-Leiste, Endbild zaehlt die echten Figuren", () => {
    const hud = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
    expect(hud).toMatch(/\{stand\.showcase \|\| kampfAn \? null : \(\s*<span className="satz"/);
    expect(hud).toMatch(/!istPod && !kampfAn && alle\.length/);
    expect(hud).toMatch(/anzahlGespielt \? `\$\{anzahlGespielt\} gegen \$\{anzahlGespielt\}`/);
  });
});
