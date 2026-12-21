// Übersichtsbild aller Leiden-Icons (16/20/24/48 px, Tabellenzeile, heller Grund, Hover-Text).
// Aufruf: node --experimental-strip-types scripts/leiden-icons-uebersicht.mjs <ausgabe.png>
// Braucht Playwright (global oder im Projekt). Liest dieselben Daten wie die App (lib/leiden).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = createRequire("/opt/node22/lib/node_modules/")("playwright")); }
const wurzel = path.resolve(import.meta.dirname, "..");
const { LEIDEN_ICONS } = await import(pathToFileURL(path.join(wurzel, "lib/leiden/leiden-icons.ts")).href);
const { LEIDEN, LEIDEN_BEREICH } = await import(pathToFileURL(path.join(wurzel, "lib/leiden/leiden-anzeige.ts")).href);
// Achsenfarben: gleiche Werte wie ACHSEN_FARBE_HEX in lib/market/disziplin-reihenfolge.ts
const FARBE = { pow: "#e8695c", spe: "#5fcf8f", men: "#62a6ec", soc: "#f0c35a" };
const teile = (id) => LEIDEN_ICONS[id].map((t) => t.t === "pfad" ? `<path d="${t.d}"/>` : `<circle cx="${t.cx}" cy="${t.cy}" r="${t.r}"${t.strich ? ` stroke-dasharray="${t.strich}"` : ""}/>`).join("");
const svg = (id, px, c) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${teile(id)}</svg>`;
const zeilen = LEIDEN.map((l) => {
  const c = FARBE[l.bereich];
  return `<div class="z"><div class="n">${l.name}<br><small>${LEIDEN_BEREICH[l.bereich].name}</small></div>${[16, 20, 24, 48].map((px) => `<div class="s">${svg(l.id, px, c)}<small>${px}</small></div>`).join("")}<div class="tr">${svg(l.id, 16, c)} <span>Spielername</span> ${svg(l.id, 20, c)}</div><div class="hell">${svg(l.id, 16, c)}${svg(l.id, 20, c)}${svg(l.id, 48, c)}</div><div class="h">${l.hover}</div></div>`;
}).join("");
const html = `<html><body style="margin:0;background:#0f1520;color:#cfd8e6;font-family:sans-serif"><style>.z{display:flex;align-items:center;gap:20px;padding:12px 24px;border-bottom:1px solid #243044}.n{width:170px;font-size:16px}.s{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:44px}small{color:#7d8aa0;font-size:11px}.tr{font-size:14px;display:flex;gap:6px;align-items:center;background:#18202e;padding:6px 10px;border-radius:6px}.h{width:380px;font-size:12px;color:#9fb0c8;line-height:1.35}.hell{display:flex;align-items:center;gap:12px;background:#e9edf3;padding:8px 12px;border-radius:8px}</style>${zeilen}</body></html>`;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1250, height: 90 * LEIDEN.length } });
await pg.setContent(html); await pg.screenshot({ path: process.argv[2] ?? "leiden-icons-uebersicht.png", fullPage: true }); await b.close();
