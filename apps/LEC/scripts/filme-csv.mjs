#!/usr/bin/env node
/**
 * Game Ranking, Reiter „Filme“: macht aus Chris' beiden IMDb-Exporten (Bewertungen und Watchlist) die kompakte Liste
 * public/game-ranking/filme.json. Aufruf: node scripts/filme-csv.mjs <bewertungen.csv> <watchlist.csv>
 * Wer in der Bewertungsdatei steht oder in der Watchlist eine eigene Note hat, gilt als gesehen. Episoden fallen weg.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const kopf = rows.shift().map((h) => h.replace(/^\uFEFF/, ""));
  return rows.map((r) => Object.fromEntries(kopf.map((h, i) => [h, r[i] ?? ""])));
}

const SERIE = new Set(["Fernsehserie", "Miniserie"]);
const num = (s) => (s === "" || s == null || Number.isNaN(Number(s)) ? null : Number(s));

export function baue(bewertungen, watchlist) {
  const out = new Map();
  const nimm = (r, watch) => {
    if (r["Title Type"] === "Fernsehepisode") return;
    const id = r.Const;
    if (!/^tt\d+$/.test(id)) return;
    const alt = out.get(id);
    const note = num(r["Your Rating"]);
    /* 30./31.12.2023 ist ein Sammel-Nachtrag aus einer früheren privaten Datenbank (Chris 28.12.): dort gilt das Erscheinungsjahr als Schaujahr, nur das Jahr */
    const roh = /^\d{4}-\d{2}-\d{2}$/.test(r["Date Rated"]) ? r["Date Rated"] : null;
    const jahr = num(r.Year);
    const dg = note != null && roh ? (roh === "2023-12-30" || roh === "2023-12-31" ? (jahr ? String(jahr) : null) : roh) : alt?.dg;
    out.set(id, {
      id,
      t: r.Title,
      y: num(r.Year),
      typ: SERIE.has(r["Title Type"]) ? "s" : "f",
      g: r.Genres ? r.Genres.split(",").map((x) => x.trim()).filter(Boolean) : [],
      r: note ?? alt?.r ?? null,
      ri: num(r["IMDb Rating"]),
      v: num(r["Num Votes"]),
      d: r.Directors || "",
      min: num(r["Runtime (mins)"]),
      ...(dg ? { dg } : {}),
      ...(watch || alt?.w ? { w: 1 } : {}),
    });
  };
  bewertungen.forEach((r) => nimm(r, false));
  watchlist.forEach((r) => nimm(r, true));
  return [...out.values()].sort((a, b) => a.t.localeCompare(b.t, "de"));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [b, w] = process.argv.slice(2);
  if (!b || !w) { console.error("Aufruf: node scripts/filme-csv.mjs <bewertungen.csv> <watchlist.csv>"); process.exit(1); }
  const liste = baue(parseCsv(readFileSync(b, "utf8")), parseCsv(readFileSync(w, "utf8")));
  const ziel = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "game-ranking", "filme.json");
  writeFileSync(ziel, JSON.stringify({ stand: new Date().toISOString().slice(0, 10), filme: liste }));
  console.log(`${liste.length} Titel, ${liste.filter((x) => x.r != null).length} bewertet, ${liste.filter((x) => x.r == null && x.w).length} offen auf der Watchlist`);
}
