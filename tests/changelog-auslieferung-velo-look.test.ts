/**
 * Changelog-Reiter im neuen Stil (Chris, 18.12.): Kacheln statt Fliesstext-Kaesten, hoechstens
 * zwei Ebenen (Abschnitt nach Gewichtung, dann Kachel), Version als Filter statt als dritter
 * Rahmen, Erklaertexte im Hover. Dazu der alte Befund 1: die Komponente holt nichts nach.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { changelogKachelTitel, sortiereNachWirkung, type ChangelogEintrag } from "@/lib/changelog/changelog";

const quelle = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

const HOST = quelle("app/foundation/changelog/FoundationChangelogHost.tsx");
const CSS = quelle("app/globals.css");

describe("Befund 1 — kein Datenweg-Bug: die Komponente selbst holt nichts nach", () => {
  it("kein fetch/axios/useEffect-Datennachladen — nur der Build-Time-JSON-Import", () => {
    expect(HOST).toContain('import changelogDatei from "@/data/changelog/CHANGELOG.json"');
    expect(HOST).not.toContain("fetch(");
    expect(HOST).not.toContain("useEffect");
  });

  it("Parsen/Gruppieren laeuft memoisiert, nicht bei jedem Render neu", () => {
    expect(HOST).toContain("useMemo(() => sortiereChangelog(parseChangelogDatei(changelogDatei)), [])");
  });
});

describe("Neuer Stil — Kacheln, zwei Ebenen, Version als Filter", () => {
  it("die Versionsuebersicht kommt aus EINER Quelle und die neueste ist vorgewaehlt", () => {
    expect(HOST).toMatch(/gruppiereChangelogNachVersion\(eintraege\)\.map/);
    expect(HOST).toContain("useState<string>(neuesteVersionSchluessel)");
  });

  it("es gibt keine dritte Rahmen-Ebene mehr (keine Tageskarten, kein Versions-Einklappen)", () => {
    expect(HOST).not.toContain("gruppiereChangelogNachDatum");
    expect(HOST).not.toContain("nl-changelog-version");
    expect(HOST).not.toContain("nl-changelog-day");
  });

  it("Erklaertexte stehen im Hover (title), nicht als Fliesstext-Absatz", () => {
    expect(HOST).not.toContain("nl-changelog-intro");
    expect(HOST).toContain("title={beschriftung.erklaerung}");
  });

  it("lange Abschnitte zeigen zuerst nur eine Handvoll Kacheln", () => {
    expect(HOST).toContain("KACHELN_ZUERST");
    expect(HOST).toContain("nl-changelog-mehr");
  });

  const klassen = [
    "nl-changelog-kachel",
    "nl-changelog-kachel-knopf",
    "nl-changelog-kachel-titel",
    "nl-changelog-sprungleiste",
    "nl-changelog-sprung-chip",
    "nl-changelog-sprung-anzahl",
    "nl-changelog-mehr",
    "nl-changelog-abschnitt-anzahl",
  ];
  it.each(klassen)("%s ist in globals.css definiert und im Markup benutzt", (klasse) => {
    expect(CSS).toMatch(new RegExp(`\\.${klasse}[\\s.,:{[>)]`));
    expect(HOST).toContain(klasse);
  });

  it("der offene Sprung-Chip nutzt --nl-accent-fill/--nl-accent-ink statt rohem Akzent als Textfarbe", () => {
    const start = CSS.indexOf(".nl-changelog-sprung-chip.is-offen");
    const block = CSS.slice(start, start + 200);
    expect(block).toContain("--nl-accent-fill");
    expect(block).toContain("--nl-accent-ink");
    expect(block).not.toMatch(/color:\s*var\(--nl-accent\)/);
  });
});

function eintrag(teil: Partial<ChangelogEintrag>): ChangelogEintrag {
  return { datum: "2026-12-18", seite: null, pr: null, text: "Text.", quelle: "gepflegt", gewicht: "grundlegend", version: "0.5", ...teil };
}

describe("Ordnung nach Wirkung und Kachel-Titel", () => {
  it("Rang 1 steht vor Rang 2, danach Eintraege ohne Rang, darin neueste zuerst", () => {
    const sortiert = sortiereNachWirkung([
      eintrag({ text: "ohne alt", datum: "2026-08-01" }),
      eintrag({ text: "rang2", rang: 2 }),
      eintrag({ text: "ohne neu", datum: "2026-12-01" }),
      eintrag({ text: "rang1", rang: 1 }),
    ]);
    expect(sortiert.map((e) => e.text)).toEqual(["rang1", "rang2", "ohne neu", "ohne alt"]);
  });

  it("der Titel ist der gepflegte Titel, sonst der erste Satz, notfalls an einer Wortgrenze gekuerzt", () => {
    expect(changelogKachelTitel({ titel: "Kurz", text: "Lang. Zweiter Satz." })).toBe("Kurz");
    expect(changelogKachelTitel({ titel: null, text: "Erster Satz. Zweiter Satz." })).toBe("Erster Satz");
    const lang = changelogKachelTitel({ titel: null, text: "Dieser erste Satz ist deutlich zu lang fuer eine Kachel-Ueberschrift und wird gekuerzt." });
    expect(lang.endsWith("…")).toBe(true);
    expect(lang.length).toBeLessThanOrEqual(57);
  });
});
