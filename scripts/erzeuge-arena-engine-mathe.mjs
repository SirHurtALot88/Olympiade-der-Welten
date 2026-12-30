#!/usr/bin/env node
/**
 * Erzeugt das Engine-Modul `arena-engine/00-04-kern-mathe.js` aus den Mathe-Nachbildungen unter `lib/battle/`
 * (sin/cos/pow wie im Node-Motor, der Rest fdlibm wie Node 22). So rechnen Browser (jede Version) und Node gleich.
 *
 *   node scripts/erzeuge-arena-engine-mathe.mjs            Modul schreiben (danach engine-zusammensetzen.mjs)
 *   node scripts/erzeuge-arena-engine-mathe.mjs --pruefen  Exit 1, wenn das Modul nicht zu den Quellen passt
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ziel = path.join(wurzel, "arena-engine", "00-04-kern-mathe.js");

/** Quelltext ohne Import/Export und ohne Kommentarzeilen. */
function rumpf(datei) {
  return readFileSync(path.join(wurzel, "lib", "battle", datei), "utf8")
    .split("\n// Einbau in den vm-Kontext")[0]
    .replace(/^import [\s\S]*?;\n/gm, "")
    .replace(/^export /gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((zeile) => zeile.trim() && !zeile.trim().startsWith("//"))
    .join("\n");
}

const inhalt = `  // ====================================================================================
  // DETERMINISTISCHE MATHE (29.12.) -- ERZEUGT von scripts/erzeuge-arena-engine-mathe.mjs, nicht von Hand aendern.
  // Browser-Versionen runden atan2, exp, log, sin, pow ... im letzten Bit verschieden; ein TDM-Gefecht ging dadurch beim
  // Zuschauen anders aus als gebucht. Die Engine rechnet deshalb ueberall mit denselben Fassungen (\`const Math\` im IIFE-Kopf).
  // sin/cos/pow: glibc (LGPL 2.1, IBM/FSF/ARM), Rest: fdlibm (Sun Microsystems). Quellen und Lizenz: lib/battle/.
  // ====================================================================================
  function olyMatheErzeugen(G){
    const chr=(()=>{
${rumpf("arena-node-chromium-mathe-tabellen.mjs")}
${rumpf("arena-node-chromium-mathe.mjs")}
      return {sin:(x)=>chromiumSin(Number(x)), cos:(x)=>chromiumCos(Number(x)), pow:(x,y)=>chromiumPow(Number(x),Number(y))};
    })();
    const fd=(()=>{
${rumpf("arena-mathe-fdlibm.mjs")}
      return {atan, atan2, asin, acos, exp, log, log2, expm1, tanh, tan, hypot};
    })();
    const M={};
    for(const k of Object.getOwnPropertyNames(G))M[k]=G[k];
    Object.assign(M,fd,chr);
    M.random=()=>G.random();
    return M;
  }
`;

if (process.argv.includes("--pruefen")) {
  if (readFileSync(ziel, "utf8") !== inhalt) {
    console.error("arena-engine/00-04-kern-mathe.js ist veraltet: node scripts/erzeuge-arena-engine-mathe.mjs ausfuehren.");
    process.exit(1);
  }
} else writeFileSync(ziel, inhalt);
