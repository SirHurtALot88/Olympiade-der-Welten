/**
 * EIN „WEITER“ JE SEITE (Chris, 02.01.). Der nächste Schritt steht genau einmal, oben rechts. Eine Seite meldet ihn über
 * `<SeitenWeiter />`; ein eigener Knopf „Weiter“ im Inhalt lässt diesen Test rot werden.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WURZEL = path.join(process.cwd(), "app/foundation");

/** Die Arena-Bildschirme gehören zur Abstimmung mit dem HUD (eigene Vollfläche, ohne Kopfzeile). */
const ARENA = ["battle-arena", "discipline-stage"];

/** Dialoge und Vollbild-Ebenen, die die Kopfzeile verdecken: dort ist ihr Knopf der einzige sichtbare. Nur mit Grund ergänzen. */
const ERLAUBT: Record<string, string> = {
  "cockpit-v2/FoundationCockpitPanel.tsx": "Technische Ansicht Cockpit, nicht im Menü; eigener Saisonwechsel-Assistent",
  "draft-modern/DraftHinweis.tsx": "Dialog vor dem Draft",
  "draft-modern/DraftAnsichten.tsx": "Dialog „Weiter draften“ (zurück, nicht vorwärts)",
  "tutorial/TutorialOverlay.tsx": "Schritte der Tour",
  "saison-woche/postseason/GrosserAbend.tsx": "Vollbild „Der große Abend“",
  "season-v2/PlayoffSpieltag.tsx": "Vollbild Playoff",
  "verhandlung/AngebotsTisch.tsx": "Dialog Angebotstisch",
};

function dateien(ordner: string): string[] {
  return readdirSync(ordner).flatMap((name) => {
    const pfad = path.join(ordner, name);
    if (statSync(pfad).isDirectory()) return ARENA.includes(name) ? [] : dateien(pfad);
    return name.endsWith(".tsx") ? [pfad] : [];
  });
}

/** Knopf, dessen Aufschrift oder Kennung „Weiter“ als nächsten Schritt sagt (Blättern „weiter ›“ zählt nicht). */
export function weiterKnoepfe(quelle: string): string[] {
  const knoepfe = quelle.match(/<button\b(?:[^>]|=>)*>[\s\S]*?<\/button>/g) ?? [];
  return knoepfe.filter((k) => /(?<![a-zäöü-])Weiter(?![a-zäöü]| weg)/.test(k.replace(/title="[^"]*"/g, "")) || /data-testid="[^"]*-weiter"/.test(k.replace(/data-testid="spieler-weiter"/, "")));
}

describe("ein „Weiter“ je Seite", () => {
  it("erkennt einen zweiten Knopf", () => {
    expect(weiterKnoepfe(`<button type="button" onClick={() => los()}>Weiter zum Draft</button>`)).toHaveLength(1);
    expect(weiterKnoepfe(`<button onClick={x} data-testid="draft-weiter">{label}</button>`)).toHaveLength(1);
    expect(weiterKnoepfe(`<button onClick={x}>weiter ›</button>`)).toHaveLength(0);
  });

  it("keine Seite baut ihren eigenen", () => {
    const funde = dateien(WURZEL)
      .map((pfad) => ({ datei: path.relative(WURZEL, pfad).replaceAll("\\", "/"), knoepfe: weiterKnoepfe(readFileSync(pfad, "utf8")) }))
      .filter((f) => f.knoepfe.length > 0 && !ERLAUBT[f.datei] && f.datei !== "shell/FoundationTaktgeber.tsx");
    expect(funde.map((f) => `${f.datei}: ${f.knoepfe[0]!.slice(0, 160)}`)).toEqual([]);
  });

  it("die Kopfzeile hat keine zweite Hauptaktion daneben", () => {
    expect(readFileSync(path.join(WURZEL, "FoundationShellRouterBody.tsx"), "utf8")).not.toContain("foundation-screen-action-button");
  });
});
