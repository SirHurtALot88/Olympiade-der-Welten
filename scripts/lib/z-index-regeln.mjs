// STAPELSKALA-WAECHTER (19.12.): zaehlt je Datei die nackten z-index-Zahlen ueber ZAHL_AB (CSS `z-index: 60`, TSX `zIndex: 60`).
// Erlaubt sind var(--z-...) aus app/z-skala.css und kleine Zahlen bis 10 (ordnen nur innerhalb einer Kachel).
// Die Altlasten (Anzahl je Datei) stehen in scripts/z-index-altlasten.json; eine Datei darf ihre Zahl nie ueberschreiten,
// neue Dateien beginnen bei 0. Abbau: Wert durch var(--z-...) ersetzen und `node scripts/pruefe-z-index.mjs --schreiben`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export const ZAHL_AB = 11;
const WURZELN = ["app", "components", "lib"];
const AUSNAHMEN = /(^|\/)(node_modules|\.next)(\/|$)|(^|\/)z-skala\.css$|\.test\.|\.stories\./;
const CSS_MUSTER = /z-index\s*:\s*(\d+)\b/g;
const TSX_MUSTER = /\bzIndex\s*:\s*(\d+)\b/g;

function dateien(wurzel, aus = []) {
  let eintraege;
  try {
    eintraege = readdirSync(wurzel);
  } catch {
    return aus;
  }
  for (const e of eintraege) {
    const p = path.join(wurzel, e);
    const rel = p.split(path.sep).join("/");
    if (AUSNAHMEN.test(rel)) continue;
    const s = statSync(p);
    if (s.isDirectory()) dateien(p, aus);
    else if (/\.(css|tsx|ts)$/.test(e)) aus.push(rel);
  }
  return aus;
}

/** { "app/foo.css": 3, ... } nur Dateien mit mindestens einem nackten Wert >= ZAHL_AB. */
export function zaehleNackteZIndex(wurzelOrdner = ".") {
  const ergebnis = {};
  for (const w of WURZELN) {
    for (const datei of dateien(path.join(wurzelOrdner, w))) {
      const text = readFileSync(datei, "utf8");
      const muster = /\.css$/.test(datei) ? CSS_MUSTER : TSX_MUSTER;
      let n = 0;
      for (const m of text.matchAll(muster)) if (Number(m[1]) >= ZAHL_AB) n += 1;
      if (n > 0) ergebnis[path.relative(wurzelOrdner, datei).split(path.sep).join("/")] = n;
    }
  }
  return Object.fromEntries(Object.entries(ergebnis).sort(([a], [b]) => a.localeCompare(b)));
}

/** Dateien, die mehr nackte Werte haben als erlaubt. */
export function ueberschreitungen(ist, altlasten) {
  return Object.entries(ist)
    .filter(([datei, n]) => n > (altlasten[datei] ?? 0))
    .map(([datei, n]) => ({ datei, ist: n, erlaubt: altlasten[datei] ?? 0 }));
}
