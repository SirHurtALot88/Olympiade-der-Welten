/**
 * SPIELPLAN-SEITE (29.11.) — Struktur- und Vertragswächter der neu gebauten Seite (`app/foundation/spielplan-modern`).
 * Löst die Wächter der alten Diszis-Seite ab (nl-diszis-Klassen, W4-Feinschliff; siehe tests/ranks-spielplan-velo-look.test.ts) und hält ihre
 * Absichten auf der neuen Seite fest: Technik-Details nur einmal in einem Kasten, ein Hinweis statt vielfachem „ausstehend“, Original gegen
 * Reihenfolge erklärt. Dazu die Entscheidungen Chris 24.11. (6a): nur das Ergebnis zeigen, der Rohwert nur im Hover; Marken „Team-Score“ /
 * „Solo-Duelle“ aus der einen Quelle; alle Tabellen sortierbar; Schriften nur über die Tokens; das aktive Team kommt aus dem Manager.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const ORDNER = "app/foundation/spielplan-modern";
const DATEIEN = ["SpielplanModern.tsx", "SpielplanSaison.tsx", "SpielplanKalender.tsx", "SpielplanDisziplinen.tsx", "spielplan-teile.tsx"];
const TSX = Object.fromEntries(DATEIEN.map((d) => [d, lies(`${ORDNER}/${d}`)])) as Record<string, string>;
const ALLE = Object.values(TSX).join("\n");
const CSS = lies(`${ORDNER}/spielplan-modern.css`);
const MODELL = lies("lib/foundation/spielplan-modell.ts");
const ROUTER = lies("app/foundation/FoundationShellRouterBody.tsx");
const SCOPE = lies("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx");

describe("Die alte Diszis-Seite ist aus dem Pfad", () => {
  it("die drei alten Dateien sind weg, der Router lädt SpielplanModern", () => {
    for (const alt of ["FoundationDiszisHost.tsx", "FoundationDiszisNewLook.tsx", "FoundationDiszisPanel.tsx"]) {
      expect(existsSync(join(process.cwd(), "app/foundation/ranks-v2", alt))).toBe(false);
    }
    expect(ROUTER).toContain('import("@/app/foundation/spielplan-modern/SpielplanModern")');
    expect(ROUTER).toContain('activeView === "diszis"');
    expect(ROUTER).not.toContain("FoundationDiszisHost");
    expect(ROUTER).not.toContain("FoundationDiszisNewLook");
    expect(SCOPE).not.toContain("FoundationDiszisHostProps");
  });
  it("kein alter Neuer-Look-Baustein, kein nl-diszis in der neuen Seite (nicht mischen)", () => {
    expect(ALLE).not.toContain("components/foundation/new-look");
    expect(ALLE).not.toMatch(/nl-diszis|NlTable|NlCard/);
  });
});

describe("Jede im Markup benutzte Klasse spl-* ist im eigenen Stil definiert", () => {
  const tokens = new Set<string>();
  for (const m of ALLE.matchAll(/spl-[a-z0-9-]+/g)) tokens.add(m[0]);
  it("die Extraktion findet die Kernklassen (sonst prüft der Test nichts)", () => {
    for (const kern of ["spl-pan", "spl-leiste", "spl-stk", "spl-du", "spl-pd", "spl-blick", "spl-kal", "spl-tbl", "spl-tag"]) expect([...tokens]).toContain(kern);
  });
  it.each([...tokens].sort())("%s ist in spielplan-modern.css definiert", (klasse) => {
    expect(CSS).toMatch(new RegExp(`\\.${klasse}[\\s.,:{[>)#]`));
  });
});

describe("Stil: Schrift nur über die Tokens, alles unter der Wurzelklasse", () => {
  it("keine eigene Schrift: nur --schrift-haus und --schrift-zahl", () => {
    expect(CSS).toContain("var(--schrift-haus");
    expect(CSS).toContain("var(--schrift-zahl");
    const familien = [...CSS.matchAll(/font-family:\s*([^;]+);/g)].map((m) => m[1]!);
    for (const f of familien) expect(f).toMatch(/var\(--/);
    expect(CSS).not.toMatch(/Georgia|system-ui|Roboto|Helvetica|@font-face/);
    // der Kurz-Font-Befehl `font: <gewicht> <größe>/<zeilenhöhe> var(...)` nennt ebenfalls nur Variablen
    for (const m of CSS.matchAll(/font:\s*[^;]*;/g)) expect(m[0]).toMatch(/var\(--|inherit/);
  });
  it("die Wurzel trägt bc und spl, die Größen hängen an einer Einheit", () => {
    expect(TSX["SpielplanModern.tsx"]).toContain('className="bc spl"');
    expect(CSS).toContain("--spu: clamp(");
  });
  it("RaniraSeason für Namen und Überschriften, Barlow Condensed für Zahlen: Namen laufen über --spl-haus", () => {
    expect(CSS).toMatch(/\.spl-du \.tm2 b \{[^}]*var\(--spl-haus\)/);
    expect(CSS).toMatch(/\.spl-pk h2 \{[^}]*var\(--spl-haus\)/);
  });
});

describe("Ergebnis: nur E1 groß, der Rohwert nur im Hover (Chris 24.11. Nr. 11)", () => {
  const saison = TSX["SpielplanSaison.tsx"]!;
  it("rohText steht nur in Hover-Attributen (data-bc-tip), nie im sichtbaren Text", () => {
    const treffer = [...ALLE.matchAll(/rohText\(/g)].length;
    expect(treffer).toBeGreaterThan(0);
    // jede Verwendung in den Ansichten ist ein Tooltip-Text oder fließt in `tipp`
    expect(saison).toMatch(/const roh = rohText\(e\?\.roh\)/);
    expect(saison).toMatch(/data-bc-tip=\{tipp\}/);
    expect(saison).toMatch(/data-bc-tip=\{rohText\(seite\.roh\)/);
    expect(saison).not.toMatch(/<small[^>]*>\{roh/);
  });
  it("der große Wert ist das E1-Ergebnis", () => {
    expect(saison).toContain("e1Text(e.e1)");
    expect(saison).toContain("E1");
  });
});

describe("Wertungsmodus: Marken aus der einen Quelle, je Disziplin und Spieltag sichtbar (Chris 28.11.)", () => {
  it("die Marken kommen aus WERTUNGS_MODUS_MARKE, nie als eigener Text; das Modell fragt wertungsModusFuer", () => {
    expect(MODELL).toContain("WERTUNGS_MODUS_MARKE");
    expect(MODELL).toContain("wertungsModusFuer");
    expect(MODELL).toContain("wertungsModusAnzeige");
    expect(TSX["spielplan-teile.tsx"]).toContain("slot.modusMarke");
    // keine zweite, selbst geschriebene Beschriftung im sichtbaren Markup
    expect(ALLE).not.toMatch(/>\s*Team-Score\s*</);
    expect(ALLE).not.toMatch(/>\s*Solo-Duelle\s*</);
  });
  it("Leiste, Spieltag-Kopf und Tabelle zeigen den Modus", () => {
    expect(TSX["SpielplanSaison.tsx"]).toContain("<ModusMarke");
    expect(TSX["SpielplanDisziplinen.tsx"]).toContain("WERTUNGS_MODUS_MARKE");
    expect(TSX["SpielplanDisziplinen.tsx"]).toContain('key: "wertung"');
  });
});

describe("Tabellen sind sortierbar, Rang 1 ist der beste", () => {
  it("die Disziplinen-Tabelle sortiert jede Spalte über die gemeinsame Sortierung", () => {
    const d = TSX["SpielplanDisziplinen.tsx"]!;
    expect(d).toContain("useTabellenSortierung");
    const spalten = [...d.matchAll(/\{ key: "([a-z0-9]+)", kopf:/g)].map((m) => m[1]!);
    expect(spalten.length).toBeGreaterThanOrEqual(15);
    for (const s of spalten) expect(d).toMatch(new RegExp(`\\b${s}: \\{ wert:`));
    // Rang: aufsteigend (1 zuerst), Medaillen-Kurs ebenso
    expect(d).toMatch(/rang: \{ wert: \(z\) => z\.rang, standard: "auf" \}/);
    expect(d).toMatch(/medaille: \{ wert: \(z\) => z\.medaille, standard: "auf" \}/);
  });
  it("der Kalender sortiert seine Teamspalte (Platz, Team, Punkte)", () => {
    const k = TSX["SpielplanKalender.tsx"]!;
    expect(k).toContain("useTabellenSortierung");
    expect(k).toContain("spielplan-kal-sort-${k}");
    for (const s of ["platz", "team", "punkte"]) expect(k).toContain(`"${s}"`);
  });
});

describe("Mehrspieler: das aktive Team kommt aus dem Manager, nie aus einer festen Annahme", () => {
  it("Props reichen activeManagerTeamId durch; keine festen Namen im Code", () => {
    expect(SCOPE).toMatch(/spielplanModernProps = \{[\s\S]*?ownTeamId: activeManagerTeamId \?\? selectedTeamId \?\? null/);
    for (const verboten of ["user_local", "ramona_local", '"Chris"', '"Franky"', "teams[0]"]) expect(ALLE + MODELL).not.toContain(verboten);
    expect(TSX["SpielplanModern.tsx"]).toContain("ownTeamId: ownTeamIdProp");
  });
  it("fremde Teams: Ticket nur als Auslastung, Top-Spieler über die Nebel-Stufen", () => {
    expect(MODELL).toContain("fremde Teams nur die Auslastung");
    expect(MODELL).toContain("sichtWert");
    expect(MODELL).toMatch(/if \(eigen\) return \{ art: "einnahme"/);
  });
});

describe("W4-Absichten der alten Seite, auf die neue umgestellt", () => {
  const disz = TSX["SpielplanDisziplinen.tsx"]!;
  it("Technik-Angaben (Quelle, Seed, Spielstand-ID) stehen nicht in der Spieleransicht (Sichtprüfung 07.12., Fund 4)", () => {
    expect(disz).not.toContain("<b>Technik:</b>");
    expect(disz).not.toContain("modell.technik");
  });
  it("kein 40-faches „ausstehend“: die Mutator-Zelle erklärt es einmal im Hover", () => {
    expect(disz).toContain("Treffer stehen nach dem Ergebnis fest");
    expect(disz).not.toContain("ausstehend");
  });
  it("die Nummernspalten erklären Original gegen Reihenfolge", () => {
    expect(disz).toContain("Position in der offiziellen Matrix");
    expect(disz).toContain("Erstes Vorkommen im Spielplan dieser Saison");
  });
});

describe("Mockup-Funktionen sind da (Abgleich 29.11.)", () => {
  it("drei Ansichten, Leiste der Spieltage, Filter Liga, Blick, Disziplin, Achse", () => {
    const m = TSX["SpielplanModern.tsx"]!;
    for (const a of ['"saison"', '"kalender"', '"disziplinen"']) expect(m).toContain(a);
    expect(TSX["SpielplanSaison.tsx"]).toContain("spl-leiste");
    expect(m).toContain("spielplan-liga-");
    expect(m).toContain("Blick auf");
    expect(TSX["SpielplanDisziplinen.tsx"]).toContain("spielplan-achse-");
  });
  it("URL-Schalter beim Öffnen: ansicht, st, liga, blick, d, achse", () => {
    const m = TSX["SpielplanModern.tsx"]!;
    for (const q of ['q.get("ansicht")', 'q.get("st")', 'q.get("liga")', 'q.get("blick")', 'q.get("d")', 'q.get("achse")']) expect(m).toContain(q);
  });
  it("Medaillen-Kurs, Ticket-Einnahme und Vierergruppen sind im Modell", () => {
    expect(MODELL).toContain("medaillenKurs");
    expect(MODELL).toContain("ticketFuer");
    expect(MODELL).toContain("miniDmPods");
  });
});

describe("Aufräumen (Chris 16.12.): jede Paarung nur einmal, Erklärungen im Hover, eine Haupt-Schaltfläche, eine Kopfzeile", () => {
  const saison = TSX["SpielplanSaison.tsx"]!;
  const modern = TSX["SpielplanModern.tsx"]!;
  it("zwei Duell-Disziplinen teilen sich EINE Paarungsliste (eine Zeile je Paarung, je Disziplin eine Spalte)", () => {
    expect(saison).toContain("<DuellListe");
    expect(saison).toContain("const gemeinsam = tag.slots.every((s) => !s.pod)");
    expect(saison).toContain("spl-dkopf kombi");
  });
  it("Erklärzeilen sind kein offener Text mehr: Hover am Info-Zeichen, kein „Kaderstärke-Rang“ unter den Zahlen", () => {
    expect(saison).toContain("spl-info");
    expect(saison).not.toMatch(/<small>Kaderstärke-Rang/);
    expect(saison).not.toMatch(/<small className="u">/);
  });
  it("keine zweite Haupt-Schaltfläche in der Blick-Tafel (die Taktik-Schaltfläche sitzt oben in der Seitenleiste)", () => {
    expect(saison).not.toContain("spielplan-einsatzliste");
    expect(saison).not.toMatch(/spl-knopf haupt/);
  });
  it("Liga, Blick auf und Disziplin sitzen in der Kopfzeile, nicht in einer eigenen Leiste darunter", () => {
    expect(modern).toContain("{filter}\n      <div className=\"spl-kpis\">");
    expect(modern).not.toContain('className="spl-pan spl-fbar"');
  });
  it("Namen werden am Rand nicht abgeschnitten (kursive Schrift braucht Luft, „Royal Court“)", () => {
    expect(CSS).toMatch(/\.spl-du \.tm2 b \{[^}]*padding: 0\.1em 0\.3em/);
  });
});
