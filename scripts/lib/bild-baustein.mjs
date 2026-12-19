// Bild-Baustein-Wächter (19.12., Fehlerklasse 5 "fehlende Bilder und Logos"): findet im QUELLTEXT rohe `<img>` für Spieler-Porträts und
// Team-Logos. Ein rohes <img> hat keinen Ersatz (leere Fläche, Chris: "Logo fehlt") und rechnet seine Adresse oft selbst.
// Erlaubt sind nur: `OptimizedMediaImage` (app/foundation/OptimizedMediaImage.tsx), `GrossesPortraet` (große Porträts, 1024er → 400er → Kürzel)
// und `PlayerPortrait` (foundation-page-module-helpers). Altlasten stehen mit Anzahl je Datei in scripts/bild-baustein-altlasten.json.
// Dazu: die Rechenstellen `getTeamLogoModel`, `getTeamLogoBrowserUrl`, `getPlayerPortraitBrowserUrl` und `getPlayerPortraitMediaModel`
// gibt es nur in lib/data/mediaAssets.ts (eine zweite Kopie ließ die 8 neuen Teams ohne Wappen, 19.12.).
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

export const WURZELN = ["app", "components"];
const AUSNAHMEN = /(\/|^)(debug|legacy-resolve-lab|mockups)(\/|$)|\.test\.|\.stories\./;
// Quelle sieht nach Spielerbild oder Teamlogo aus.
const BILD_QUELLE = /portrait|portraet|logo|wappen|crest|\/portraits|\/team-logos|thumbSrc|previewSrc/i;
const RECHENSTELLEN = ["getTeamLogoModel", "getTeamLogoBrowserUrl", "getPlayerPortraitBrowserUrl", "getPlayerPortraitMediaModel"];
export const RECHENSTELLEN_DATEI = "lib/data/mediaAssets.ts";

function dateien(wurzel, aus = []) {
  for (const e of readdirSync(wurzel)) {
    const p = path.join(wurzel, e);
    const s = statSync(p);
    if (s.isDirectory()) {
      if (e === "node_modules") continue;
      dateien(p, aus);
    } else if (/\.tsx?$/.test(e) && !AUSNAHMEN.test(p.split(path.sep).join("/"))) aus.push(p);
  }
  return aus;
}

const attr = (n, name) => n.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name);

/** Ein onError, das nur das Bild versteckt (`style.visibility = "hidden"`), ist kein Ersatz: es hinterlässt eine leere Fläche. */
function hatEchtenErsatz(n) {
  const f = attr(n, "onError");
  if (!f) return false;
  const t = f.initializer?.getText() ?? "";
  return /\bset[A-Z]\w*\(|\bfallback|\bersatz/i.test(t) && !/visibility\s*=\s*["']hidden["']/.test(t);
}

// Nächste umgebende Funktion (Komponente, Hilfsfunktion, Callback) des Knotens.
function enger(n) {
  let erste = null;
  for (let p = n.parent; p; p = p.parent) {
    if (ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isArrowFunction(p)) {
      erste ??= p;
      // Kleine Callbacks (map-Pfeil) überspringen: wir wollen die Komponente, nicht die Zeile.
      if (ts.isArrowFunction(p) && p.getText().length < 600) continue;
      return p;
    }
  }
  return erste;
}

/** Rohe <img> mit Porträt-/Logo-Quelle ohne echten Ersatz. */
export function pruefeBilder(datei, quelle) {
  const sf = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true, datei.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const funde = [];
  const besuche = (n) => {
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText() === "img") {
      const src = attr(n, "src");
      const text = src?.initializer?.getText() ?? "";
      // Steht in src nur eine Variable (`src={src}`), zählt der umgebende Baustein: sein Text spricht von Porträt/Logo.
      const umfeld = BILD_QUELLE.test(text) ? "" : (enger(n)?.getText() ?? "");
      if ((BILD_QUELLE.test(text) || (/^\{\s*[\w.]+\s*\}$/.test(text) && BILD_QUELLE.test(umfeld))) && !hatEchtenErsatz(n)) {
        funde.push({ datei, zeile: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1, quelle: text.replace(/\s+/g, " ").slice(0, 60) });
      }
    }
    ts.forEachChild(n, besuche);
  };
  besuche(sf);
  return funde;
}

/** Zweite Kopien der zentralen Rechenstellen (Funktionsdeklaration oder `const name =` außerhalb von mediaAssets.ts). */
export function pruefeKopien(datei, quelle) {
  if (datei.split(path.sep).join("/") === RECHENSTELLEN_DATEI) return [];
  const sf = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true, datei.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const funde = [];
  const besuche = (n) => {
    const name =
      ts.isFunctionDeclaration(n) && n.name ? n.name.getText() : ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)) ? n.name.getText() : null;
    if (name && RECHENSTELLEN.includes(name)) funde.push({ datei, zeile: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1, name });
    ts.forEachChild(n, besuche);
  };
  besuche(sf);
  return funde;
}

export function pruefeAlles(wurzelDir = process.cwd()) {
  const bilder = [];
  const kopien = [];
  for (const w of WURZELN) {
    for (const p of dateien(path.join(wurzelDir, w))) {
      const rel = path.relative(wurzelDir, p).split(path.sep).join("/");
      const quelle = readFileSync(p, "utf8");
      bilder.push(...pruefeBilder(rel, quelle));
      kopien.push(...pruefeKopien(rel, quelle));
    }
  }
  // lib/ nur für die Kopien-Prüfung (die Rechenstellen liegen dort).
  for (const p of dateien(path.join(wurzelDir, "lib"))) {
    const rel = path.relative(wurzelDir, p).split(path.sep).join("/");
    kopien.push(...pruefeKopien(rel, readFileSync(p, "utf8")));
  }
  return { bilder, kopien };
}

export function zaehleJeDatei(funde) {
  const z = {};
  for (const f of funde) z[f.datei] = (z[f.datei] ?? 0) + 1;
  return z;
}
