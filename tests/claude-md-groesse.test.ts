import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// Wächter für den Effizienz-Umbau der CLAUDE.md (05.12.): die Wurzel wird bei jedem Auftrag komplett gelesen,
// deshalb bleibt sie klein; Fachregeln liegen in docs/regeln/*.md, Verlauf in docs/CLAUDE-ALT.md.
const WURZEL = path.resolve(__dirname, "..");
const HOECHST_ZEICHEN = 25000;
const IGNORIERT = new Set(["node_modules", ".git", ".next", ".claude", "dist", "build", "coverage", "out"]);

function alleClaudeMd(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (IGNORIERT.has(name)) continue;
    const voll = path.join(dir, name);
    let st;
    try { st = statSync(voll); } catch { continue; }
    if (st.isDirectory()) alleClaudeMd(voll, acc);
    else if (name === "CLAUDE.md") acc.push(voll);
  }
  return acc;
}

describe("CLAUDE.md Größe und Struktur", () => {
  const wurzelText = readFileSync(path.join(WURZEL, "CLAUDE.md"), "utf8");

  it("Wurzel-CLAUDE.md hat höchstens 25.000 Zeichen", () => {
    expect([...wurzelText].length).toBeLessThanOrEqual(HOECHST_ZEICHEN);
  });

  it("keine CLAUDE.md enthält einen @-Import", () => {
    const funde: string[] = [];
    for (const datei of alleClaudeMd(WURZEL)) {
      const text = readFileSync(datei, "utf8");
      // Import = Zeile bzw. Wortanfang mit @pfad (nicht in Backticks, nicht E-Mail, nicht @types/...-Paketnamen im Fließtext)
      const ohneCode = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
      for (const zeile of ohneCode.split("\n")) {
        if (/(^|\s)@[\w./~-]+\.(md|txt|json|ts|tsx|js|mjs)\b/.test(zeile) || /^\s*@[\w./~-]+\s*$/.test(zeile)) {
          funde.push(`${path.relative(WURZEL, datei)}: ${zeile.trim().slice(0, 80)}`);
        }
      }
    }
    expect(funde).toEqual([]);
  });

  it("jeder in der Wurzel verlinkte docs/regeln/*.md-Pfad existiert", () => {
    const pfade = new Set(wurzelText.match(/docs\/regeln\/[\w.-]+\.md/g) ?? []);
    expect(pfade.size).toBeGreaterThan(0);
    const fehlend = [...pfade].filter((p) => !existsSync(path.join(WURZEL, p)));
    expect(fehlend).toEqual([]);
  });

  it("das Archiv docs/CLAUDE-ALT.md existiert und die Wurzel nennt es", () => {
    expect(existsSync(path.join(WURZEL, "docs/CLAUDE-ALT.md"))).toBe(true);
    expect(wurzelText).toContain("docs/CLAUDE-ALT.md");
  });

  it("die Soll-Datei des Fingerabdrucks existiert und hat GESAMT", () => {
    const datei = path.join(WURZEL, "data/generated/wertung-fingerabdruck-soll.json");
    expect(existsSync(datei)).toBe(true);
    const soll = JSON.parse(readFileSync(datei, "utf8"));
    expect(soll.gesamt?.hash).toMatch(/^[0-9a-f]{12}$/);
    expect(soll.gesamt?.eintraege).toBeGreaterThan(0);
    expect(Object.keys(soll.schutzsummen ?? {}).length).toBeGreaterThan(0);
  });
});
