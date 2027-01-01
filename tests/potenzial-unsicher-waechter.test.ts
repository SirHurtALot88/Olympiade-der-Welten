import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

// Waechter „Unsicheres Potenzial" (29.12.): den wahren Wert darf nur die gebuchte Wachstumsrechnung sehen. Anzeige, KI und Preise lesen
// `hiddenPotentialScore` (die Schaetzung). Wird dieser Test rot: nicht die Liste erweitern, sondern die Schaetzung lesen.
const WURZEL = path.resolve(__dirname, "..");
const NAMEN = ["wahresPotenzial", "potenzialFall", "potenzialVerteilung", "wahreSicht", "mitWahremPotenzial"] as const;

type Erlaubnis = { namen: ReadonlyArray<(typeof NAMEN)[number]>; nurLokalerName?: true };

const ERLAUBT: Record<string, Erlaubnis> = {
  // Die Regel selbst: Ziehung, Sicht und Buchungsklammer.
  "lib/resolve/potenzial-unsicher.ts": { namen: NAMEN },
  // Reine Rechnung: Ziehung und Verlauf je Fall.
  "lib/progression/potenzial-unsicher-modell.ts": { namen: ["potenzialFall"] },
  // Typen.
  "lib/data/olyDataTypes.ts": { namen: ["wahresPotenzial", "potenzialFall", "potenzialVerteilung"] },
  // Saisonwechsel schreibt den verschobenen Wert; die Modell-Migration behaelt ihn.
  "lib/progression/player-potential-service.ts": { namen: ["wahresPotenzial", "potenzialFall", "potenzialVerteilung"] },
  // Potenzialschaden (01.01.): senkt den wahren Wert um dieselben Punkte wie die Schaetzung, zeigt ihn nie.
  "lib/progression/potenzial-schaden-spieltag.ts": { namen: ["wahresPotenzial"] },
  // Wiedergeburt: wirft die alten Werte weg.
  "lib/alter/karriere-ende.ts": { namen: ["wahresPotenzial", "potenzialFall", "potenzialVerteilung"] },
  // Gebuchtes Wachstum: Training je Spieltag, Saisonende, Spieler ohne Kader.
  "lib/training/matchday-training-accumulator.ts": { namen: ["mitWahremPotenzial"] },
  "lib/progression/season-end-xp-apply-service.ts": { namen: ["wahreSicht"] },
  "lib/schatten/welt-entwicklung-rechnung.ts": { namen: ["wahreSicht"] },
  "lib/schatten/schatten-spielstand.ts": { namen: ["wahreSicht"] },
  // Alter Parametername: hier heisst `wahresPotenzial` der Wert VOR dem Nebel (die Schaetzung). Feldzugriff bleibt verboten.
  "lib/ai/ki-nebel.ts": { namen: ["wahresPotenzial"], nurLokalerName: true },
  "lib/ai/organic-squad/draft-adapter.ts": { namen: ["wahresPotenzial"], nurLokalerName: true },
  "lib/scouting/klub-wissen.ts": { namen: ["wahresPotenzial"], nurLokalerName: true },
};

function verstoesse(datei: string, text: string): string[] {
  if (!NAMEN.some((n) => text.includes(n))) return [];
  const erlaubnis = ERLAUBT[datei];
  const funde = new Set<string>();
  const quelle = ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true, datei.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const besuche = (k: ts.Node) => {
    if ((ts.isIdentifier(k) || ts.isStringLiteralLike(k)) && (NAMEN as readonly string[]).includes(k.text)) {
      const eltern = k.parent;
      const feldzugriff =
        (ts.isPropertyAccessExpression(eltern) && eltern.name === k) ||
        ts.isElementAccessExpression(eltern) ||
        ts.isBindingElement(eltern);
      const name = k.text as (typeof NAMEN)[number];
      if (!erlaubnis?.namen.includes(name) || (erlaubnis.nurLokalerName && feldzugriff)) {
        funde.add(`${datei}:${quelle.getLineAndCharacterOfPosition(k.getStart()).line + 1} ${name}`);
      }
    }
    ts.forEachChild(k, besuche);
  };
  besuche(quelle);
  return [...funde];
}

function quelldateien(verzeichnis: string): string[] {
  return readdirSync(path.join(WURZEL, verzeichnis), { withFileTypes: true }).flatMap((e) => {
    const rel = `${verzeichnis}/${e.name}`;
    if (e.isDirectory()) return e.name === "node_modules" ? [] : quelldateien(rel);
    return /\.(tsx?|jsx?|mjs)$/.test(e.name) ? [rel] : [];
  });
}

describe("potenzial-unsicher: Waechter „nur das Wachstum sieht den wahren Wert“", () => {
  it("lib/, app/, components/: keine Fundstelle ausserhalb der Erlaubnisliste", () => {
    const funde = ["lib", "app", "components"].flatMap(quelldateien).flatMap((d) => verstoesse(d, readFileSync(path.join(WURZEL, d), "utf8")));
    expect(funde).toEqual([]);
  });

  it("die Erlaubnisliste ist nicht veraltet", () => {
    for (const [datei, { namen }] of Object.entries(ERLAUBT)) {
      const text = readFileSync(path.join(WURZEL, datei), "utf8");
      expect(namen.some((n) => new RegExp(`\\b${n}\\b`).test(text)), datei).toBe(true);
    }
  });

  it("wird rot, wenn Anzeige, KI oder Preis den wahren Wert lesen", () => {
    expect(verstoesse("components/akte.tsx", "const a = <b>{record.wahresPotenzial}</b>;")).toHaveLength(1);
    expect(verstoesse("lib/marktwert/preis.ts", "const { potenzialFall } = record;")).toHaveLength(1);
    expect(verstoesse("lib/ai/neu.ts", "const v = record.potenzialVerteilung;")).toHaveLength(1);
    expect(verstoesse("lib/ai/neu.ts", 'import { wahreSicht } from "@/lib/resolve/potenzial-unsicher";')).toHaveLength(1);
    expect(verstoesse("lib/ai/ki-nebel.ts", "const x = record.wahresPotenzial;")).toHaveLength(1);
    expect(verstoesse("lib/ai/ki-nebel.ts", 'const x = record["wahresPotenzial"];')).toHaveLength(1);
    expect(verstoesse("lib/scouting/klub-wissen.ts", "const { wahresPotenzial } = record;")).toHaveLength(1);
    expect(verstoesse("lib/ai/neu.ts", "// wahresPotenzial nur im Kommentar\nconst x = 1;")).toEqual([]);
  });
});
