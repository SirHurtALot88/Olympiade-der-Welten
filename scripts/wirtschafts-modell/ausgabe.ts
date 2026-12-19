/**
 * Ausgabe des Wirtschafts-Modells: CSV und eine xlsx je Lauf (Blaetter: Parameter, Liga je Saison, Team je Saison, Transfers, Entwicklung).
 * Kein Spielcode, nur Werkzeug (`docs/design/wirtschafts-modell-19-12.md`).
 */
import fs from "node:fs";
import path from "node:path";

import type { Kennzahlen, ModellParameter, Welt } from "./kern";
import { schreibeXlsx, zeilenAusObjekten, type Blatt } from "./xlsx";

export function csv(zeilen: Array<Record<string, unknown>>): string {
  if (zeilen.length === 0) return "";
  const kopf = Object.keys(zeilen[0]!);
  const wert = (v: unknown) => (v == null ? "" : typeof v === "string" && /[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : String(v));
  return [kopf.join(","), ...zeilen.map((z) => kopf.map((k) => wert(z[k])).join(","))].join("\n") + "\n";
}

/** Verschachtelte Kennzahlen zu einer flachen Zeile (angebote.start.n usw.). */
export function flach(obj: Record<string, unknown>, vorne = ""): Record<string, unknown> {
  const aus: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const name = vorne ? `${vorne}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) Object.assign(aus, flach(v as Record<string, unknown>, name));
    else aus[name] = v;
  }
  return aus;
}

export function laufBlaetter(w: Welt, k: Kennzahlen[], p: ModellParameter): Blatt[] {
  const par = Object.entries(p).map(([n, v]) => [n, Array.isArray(v) ? v.join(", ") : v === null ? "gewuerfelt" : (v as string | number | boolean)] as [string, string | number | boolean]);
  const liga = zeilenAusObjekten(k.map((x) => flach(x as unknown as Record<string, unknown>)));
  const team = zeilenAusObjekten(w.saisonZeilen as unknown as Array<Record<string, unknown>>);
  const tr = zeilenAusObjekten(w.transfers as unknown as Array<Record<string, unknown>>);
  const ent = zeilenAusObjekten(w.entwicklung as unknown as Array<Record<string, unknown>>);
  return [
    { name: "Parameter", kopf: ["Parameter", "Wert"], zeilen: par },
    { name: "Liga je Saison", ...liga },
    { name: "Team je Saison", ...team },
    { name: "Transfers", ...tr },
    { name: "Entwicklung", ...ent },
  ];
}

export function schreibeLauf(ordner: string, w: Welt, k: Kennzahlen[], p: ModellParameter, mitXlsx = true) {
  fs.mkdirSync(ordner, { recursive: true });
  fs.writeFileSync(path.join(ordner, "teams-saisons.csv"), csv(w.saisonZeilen as unknown as Array<Record<string, unknown>>));
  fs.writeFileSync(path.join(ordner, "transfers.csv"), csv(w.transfers as unknown as Array<Record<string, unknown>>));
  fs.writeFileSync(path.join(ordner, "entwicklung.csv"), csv(w.entwicklung as unknown as Array<Record<string, unknown>>));
  fs.writeFileSync(path.join(ordner, "kennzahlen.json"), JSON.stringify({ parameter: p, kennzahlen: k }, null, 2));
  if (mitXlsx) schreibeXlsx(path.join(ordner, "modell.xlsx"), laufBlaetter(w, k, p));
}
