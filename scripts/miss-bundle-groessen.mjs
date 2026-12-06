#!/usr/bin/env node
// Misst je App-Seite die "First Load JS" aus dem Produktions-Build (.next), weil Next 16 keine
// Groessentabelle mehr ausgibt. Je Seite: Wurzel-Dateien (rootMainFiles) + alle Chunks, die die
// Client-Referenz-Liste der Seite (page_client-reference-manifest.js) nennt. Gemessen roh und gzip.
// Aufruf: node scripts/miss-bundle-groessen.mjs [--json]   (nach `npm run build`)
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const dist = path.resolve(".next");
const appDir = path.join(dist, "server", "app");
const root = JSON.parse(fs.readFileSync(path.join(dist, "build-manifest.json"), "utf8")).rootMainFiles;
const cache = new Map();
function groesse(datei) {
  if (!cache.has(datei)) {
    const buf = fs.readFileSync(path.join(dist, datei));
    cache.set(datei, { roh: buf.length, gz: zlib.gzipSync(buf).length });
  }
  return cache.get(datei);
}
function manifeste(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) manifeste(p, out);
    else if (e.name === "page_client-reference-manifest.js") out.push(p);
  }
  return out;
}
const zeilen = [];
for (const m of manifeste(appDir)) {
  const src = fs.readFileSync(m, "utf8");
  const json = src.slice(src.indexOf("]=") + 2).replace(/;?\s*$/, "");
  const man = JSON.parse(json);
  const dateien = new Set(root);
  for (const l of Object.values(man.entryJSFiles ?? {})) for (const f of l) dateien.add(f);
  for (const mod of Object.values(man.clientModules ?? {})) {
    for (const c of mod.chunks ?? []) {
      if (typeof c === "string" && c.endsWith(".js")) dateien.add(c.replace(/^\/?_next\//, "").replace(/\?.*$/, ""));
    }
  }
  let roh = 0;
  let gz = 0;
  const einzel = [];
  for (const f of dateien) {
    if (!fs.existsSync(path.join(dist, f))) continue;
    const g = groesse(f);
    roh += g.roh;
    gz += g.gz;
    einzel.push({ datei: f, ...g });
  }
  einzel.sort((a, b) => b.roh - a.roh);
  const route = path.relative(appDir, path.dirname(m)).replace(/\\/g, "/");
  zeilen.push({ route: "/" + route, roh, gz, brocken: einzel.slice(0, 3) });
}
zeilen.sort((a, b) => b.roh - a.roh);
if (process.argv.includes("--json")) {
  console.log(JSON.stringify(zeilen, null, 1));
} else {
  console.log("| Seite | First Load JS roh (KB) | gzip (KB) | größte Brocken (roh KB) |\n|---|---|---|---|");
  for (const z of zeilen) {
    const b = z.brocken.map((x) => `${path.basename(x.datei)} ${(x.roh / 1024).toFixed(0)}`).join(", ");
    console.log(`| ${z.route} | ${(z.roh / 1024).toFixed(0)} | ${(z.gz / 1024).toFixed(0)} | ${b} |`);
  }
}
