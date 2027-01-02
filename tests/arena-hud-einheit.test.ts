import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { hudWertungsMass } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { findeVerschiebungen } from "../scripts/lib/arena-hud-positionen.mjs";

// EIN HUD FÜR ALLE 20 DISZIPLINEN (02.01., docs/design/arena-hud-gleich-02-01.md). Schlägt an, wenn eine Disziplin wieder vom gemeinsamen
// HUD abweicht. Eine gewollte Abweichung gehört mit Begründung in die Liste unten.
const lies = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const hud = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
const css = lies("app/foundation/battle-arena/arena-hud-erlebnis.css");
const profile = lies("arena-engine/71-01-ui-hud-system.js");

const DISZIPLINEN = [
  "basketball", "hockey", "football", "tennis", "tdm", "battlefield", "mini-dm", "fechten", "breaking", "gewichtheben",
  "showcase", "wettessen", "speed-schach", "eiskunstlauf", "i-spy", "time-trial", "spurt", "staffel", "climbing", "takeshis-castle",
] as const;

// Gewollte Sonderwege in der Kopfleiste bzw. den Karten. Neue Einträge nur mit Grund.
const ERLAUBTE_DISZIPLIN_KLASSEN = ["zf", "mauersturm", "kampf", "pod", "ohne-karten", "hudklein", "sp-verdeckt", "hoverfrei"];

describe("ein HUD für alle 20 Disziplinen", () => {
  it("jede Disziplin ist im HUD des Motors angemeldet", () => {
    for (const d of DISZIPLINEN) expect(profile, d).toMatch(new RegExp(`(^|[\\s,{])"?${d}"?\\s*:`, "m"));
  });

  it("jede Disziplin hat Wertungsmaß-Zeichen und -Wort, allein und in der Gruppe", () => {
    for (const d of DISZIPLINEN)
      for (const pod of [false, true]) {
        const mass = hudWertungsMass(d, null, 5, pod);
        expect(mass.zeichen, d).toBeTruthy();
        expect(mass.marke, d).toBeTruthy();
      }
  });

  it("der Erklärsatz im Wertungsmaß-Band fehlt nur beim Showcase (Hover)", () => {
    expect(hud).toContain("{stand.showcase ? null : (");
    expect(hud).not.toContain("stand.showcase || kampfAn");
  });

  it("die Zeitfahr-Zeile trägt dieselbe Marke und keine eigene Breite", () => {
    expect(hud).toMatch(/className=\{`zfzeile \$\{mass\.art\}`\}/);
    expect(hud).toMatch(/<span className="mk">\s*<i>\{mass\.zeichen\}<\/i>\s*\{mass\.marke\}\s*<\/span>/);
    expect(css).toContain(".zfzeile .mk");
    expect(css).not.toMatch(/\.sb\.zf\s*\{[^}]*\bwidth\s*:/);
  });

  it("keine neue Disziplin-Klasse am HUD-Rahmen", () => {
    const rahmen = hud.split("\n").find((z) => z.includes('data-testid="arena-hud-erlebnis"'))!;
    const klassen = [...rahmen.matchAll(/"([a-z][a-z-]*)"\s*:\s*""/g)].map((m) => m[1]!);
    expect(klassen.filter((k) => !ERLAUBTE_DISZIPLIN_KLASSEN.includes(k))).toEqual([]);
  });

  it("Mini-DM: Endbildschirm, Spielerwerte und Vierer-Teamzeile wie die anderen Gruppen", () => {
    expect(profile).toContain("if(mdffaEndstandGezeigt){ basis.done=true; basis.laeuft=false; }");
    expect(lies("arena-engine/90-03-sonden-export-bootstrap.js")).toContain('if(disc==="mini-dm")return mdffaEndstandGezeigt');
    expect(hud).toContain("const teams = stand.pod?.teams ?? null;");
  });

  it("nach dem Spielende steht nur ein „Weiter“: oben rechts, kein zweiter darunter", () => {
    const stage = lies("app/foundation/discipline-stage/DisciplineStageArena.tsx");
    expect(stage).toContain("ohneKnopf={knopfStehtOben}");
    expect(stage).toContain("if (knopfStehtOben) return null;");
    expect(stage).toContain("!knopfStehtOben && battleModusArena && weiterKnopfEingabe?.mitspieler");
  });

  it("vor dem Anpfiff steht „Taktik öffnen“ nicht neben dem gleichen Knopf im Kopf", () => {
    const stage = lies("app/foundation/discipline-stage/DisciplineStageArena.tsx");
    expect(stage).toContain(") : offenesTeamId ? null : (");
    expect(stage).toContain("{onOpenLineup && !offenesTeamId ? (");
  });

  it("die Positionsprüfung wird bei einem verrutschten Knopf rot", () => {
    const zeile = (d: string, x: number) => ({ d, name: "b-lauf-1920", fest: { play: [x, 11, 92, 34] } });
    expect(findeVerschiebungen([zeile("hockey", 500), zeile("tennis", 501), zeile("tdm", 500)])).toEqual([]);
    expect(findeVerschiebungen([zeile("hockey", 500), zeile("tennis", 500), zeile("tdm", 540)])).toMatchObject([{ element: "Pause/Start", disziplin: "tdm" }]);
  });

  it("Bedienleiste und Regieleiste sind fest verankert", () => {
    expect(css).toContain(".oly-arena-buehne-leiste .oly-arena-buehne-bedien[data-belegt]{flex:0 1 1040px}");
    expect(css).toContain(".oly-arena-buehne-leiste .oly-arena-buehne-titel{flex:0 0 640px");
  });
});
