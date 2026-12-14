#!/usr/bin/env node
// Auftrags-Baukasten (Chris, 12.12.): druckt einen fertigen Agenten-Auftrag aus Bereich, Grundregeln, Steckbrief und Aufgabe.
//   node scripts/agent-auftrag.mjs <bereich> "<aufgabe>" [--konzept] [--modell sonnet|opus|fable] [--grund "<warum>"]
// Standardmodell ist sonnet (Umsetzung immer Sonnet). Bei opus/fable ist --grund Pflicht und erscheint als Zeile "Modell-Grund: ...".
// --konzept setzt die Zeile "Lies zuerst docs/design/spiel-bibel.md" (Pflicht für Konzept-, Design- und Disziplin-Aufträge).
// Bereiche = Dateien in docs/bereiche/ (ohne README). Doku: docs/bereiche/README.md, Regeln: docs/regeln/arbeitsweise.md.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const GRUNDREGELN_DATEI = "docs/regeln/agent-grundregeln.md";
export const BIBEL_PFAD = "docs/design/spiel-bibel.md";
export const MODELLE = ["sonnet", "opus", "fable"];

export function bereiche(wurzel = WURZEL) {
  const dir = path.join(wurzel, "docs", "bereiche");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => n.endsWith(".md") && n !== "README.md")
    .map((n) => n.slice(0, -3))
    .sort();
}

function lies(wurzel, rel) {
  const voll = path.join(wurzel, rel);
  if (!existsSync(voll)) throw new Error(`Datei fehlt: ${rel}`);
  return readFileSync(voll, "utf8").trim();
}

/** Baut den Auftragstext. Wirft einen Error mit lesbarer Meldung bei falschen Angaben. */
export function baueAuftrag({ bereich, aufgabe, konzept = false, modell = "sonnet", grund = "", wurzel = WURZEL }) {
  const alle = bereiche(wurzel);
  const b = String(bereich || "").trim();
  if (!b) throw new Error(`Bereich fehlt. Möglich: ${alle.join(", ")}`);
  if (!alle.includes(b)) throw new Error(`Unbekannter Bereich "${b}". Möglich: ${alle.join(", ")}`);
  const a = String(aufgabe || "").trim();
  if (!a) throw new Error("Aufgabe fehlt (zweites Argument, in Anführungszeichen).");
  const m = String(modell || "sonnet").trim().toLowerCase();
  if (!MODELLE.includes(m)) throw new Error(`Unbekanntes Modell "${modell}". Möglich: ${MODELLE.join(", ")}`);
  const g = String(grund || "").trim();
  if (m !== "sonnet" && !g) {
    throw new Error(`Für ${m} ist --grund "<warum>" Pflicht (Regel-Wächter: Opus/Fable nur mit Modell-Grund-Zeile; Umsetzung immer Sonnet).`);
  }

  const kopf = [`Bereich: ${b}`];
  if (konzept) kopf.push(`Lies zuerst ${BIBEL_PFAD} (nur Inhaltsverzeichnis; danach nur die Themen-Datei unter docs/design/spiel-bibel/, die zum Auftrag passt, nie die ganze Bibel)`);
  if (m !== "sonnet") kopf.push(`Modell-Grund: ${g}`);

  return [
    kopf.join("\n"),
    "",
    "## Grundregeln",
    "",
    lies(wurzel, GRUNDREGELN_DATEI),
    "",
    `## Steckbrief des Bereichs (docs/bereiche/${b}.md)`,
    "",
    lies(wurzel, `docs/bereiche/${b}.md`),
    "",
    "## Aufgabe",
    "",
    a,
    "",
  ].join("\n");
}

export function liesArgumente(argv) {
  const pos = [];
  const opt = { konzept: false, modell: "sonnet", grund: "" };
  for (let i = 0; i < argv.length; i += 1) {
    const x = argv[i];
    if (x === "--konzept") opt.konzept = true;
    else if (x === "--modell") opt.modell = argv[++i] ?? "";
    else if (x === "--grund") opt.grund = argv[++i] ?? "";
    else if (x.startsWith("--")) throw new Error(`Unbekannter Schalter ${x}`);
    else pos.push(x);
  }
  return { bereich: pos[0], aufgabe: pos[1], ...opt };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 0 || args.includes("--hilfe") || args.includes("--help")) {
      console.log(`Aufruf: node scripts/agent-auftrag.mjs <bereich> "<aufgabe>" [--konzept] [--modell sonnet|opus|fable] [--grund "<warum>"]\nBereiche: ${bereiche().join(", ")}`);
      process.exit(0);
    }
    process.stdout.write(baueAuftrag(liesArgumente(args)));
  } catch (e) {
    console.error(`agent-auftrag: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
