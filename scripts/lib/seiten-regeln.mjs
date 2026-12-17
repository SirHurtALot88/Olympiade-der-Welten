// Statische Seiten-Regeln (16.12., Chris): findet im QUELLTEXT der Seiten, was gegen seine UI-Regeln verstoesst, ohne Browser.
// Ergaenzt den Browser-Waechter (scripts/seiten-waechter.mjs: Scroll, Abschneiden, Ueberlappung) und teilt sich mit ihm die
// Altlastenliste scripts/seiten-waechter-altlasten.json (Abschnitt "statisch"). Regel: docs/regeln/ui-stil.md, "Statische Seiten-Regeln".
//
// Arten:
//   reiter-ebene   Eine Datei baut mehr als eine Reiterleiste (NlSubTabs oder role="tablist"): Chris erlaubt Navigation links plus EINE Reiterzeile.
//   fliesstext     Langer Erklaertext (ab FLIESSTEXT_AB Zeichen) offen im Bild statt als Hover (title=, Tooltip, Info-Fenster).
//   platzhalter    Entwickler-/Platzhaltertext fuer Spieler sichtbar ("sobald ... live ist", TODO, Lorem ipsum, "kommt bald" ...).
// Schluessel einer Altlast: art|datei|kurzer Hinweis (ohne Zeilennummer, damit Umbauten die Liste nicht kippen).
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

export const FLIESSTEXT_AB = 140;
const WURZELN = ["app", "components/foundation"];
const AUSNAHMEN_PFAD = /(\/|^)(debug|legacy-resolve-lab|transfermarkt-lab|tutorial)(\/|$)|\.test\.|\.stories\./;
// Elemente/Komponenten, deren Inhalt erst beim Hover erscheint (oder ohnehin ein eigenes Fenster ist).
const HOVER_NAME = /^(Tooltip|InfoSlot|InfoFenster|SeitenInfo|Popover|HoverInfo|Hint|InfoHint|Dialog|Modal|Drawer|Hilfe)/i;
const HOVER_KLASSE = /tooltip|hover|popover|info-fenster|infofenster|-tip\b|__tip|hilfe|dialog|modal/i;
const PLATZHALTER = [
  /\bTODO\b/, /\bFIXME\b/, /\bXXX\b/, /lorem ipsum/i, /platzhalter/i, /placeholder text/i,
  /sobald\b[^.]{0,80}\blive\b/i, /\b(ist|wird|sind)\s+(noch\s+)?nicht\s+(live|verdrahtet|angeschlossen|gebaut)/i,
  /(kommt|folgt)\s+(noch|bald|später|spaeter|in\s+einem\s+(späteren|spaeteren))/i, /coming soon/i,
  /\bwird\s+noch\s+(gebaut|angeschlossen|ergänzt|ergaenzt)/i, /\bin\s+Arbeit\b/, /\bnoch\s+nicht\s+implementiert/i,
];

function dateien(wurzel, aus = []) {
  for (const e of readdirSync(wurzel)) {
    const p = path.join(wurzel, e);
    const s = statSync(p);
    if (s.isDirectory()) dateien(p, aus);
    else if (/\.tsx$/.test(e) && !AUSNAHMEN_PFAD.test(p.split(path.sep).join("/"))) aus.push(p);
  }
  return aus;
}

const norm = (t) => t.replace(/\s+/g, " ").trim();
const kurz = (t) => norm(t).slice(0, 48).replace(/\|/g, "/");

function tagName(n) {
  return n.tagName.getText();
}
function attr(n, name) {
  const a = n.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
  return a;
}

// Liegt der Knoten in einem Hover-/Info-Bereich? (Vorfahren-Elemente: Name, title/aria-label-Tooltip-Attribut, Klasse)
function imHover(knoten) {
  for (let n = knoten.parent; n; n = n.parent) {
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
      const o = ts.isJsxElement(n) ? n.openingElement : n;
      if (HOVER_NAME.test(tagName(o))) return true;
      if (attr(o, "title") || attr(o, "data-tooltip") || attr(o, "data-hover")) return true;
      const k = attr(o, "className");
      if (k && HOVER_KLASSE.test(k.initializer?.getText() ?? "")) return true;
    }
  }
  return false;
}

export function pruefeQuelltext(datei, quelle) {
  const sf = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const funde = [];
  let leisten = 0;
  const melde = (art, hinweis, knoten) =>
    funde.push({ art, datei, hinweis, zeile: sf.getLineAndCharacterOfPosition(knoten.getStart()).line + 1 });

  const besuche = (n) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const r = attr(n, "role");
      if (tagName(n) === "NlSubTabs" || (r && /tablist/.test(r.initializer?.getText() ?? ""))) leisten += 1;
    }
    // Sichtbare Texte: JSX-Text und Zeichenketten in {"..."} / Attribute title/label/placeholder bleiben ausser Acht (nur Text im Bild).
    if (ts.isJsxElement(n) && !/^(style|script|code|pre)$/.test(tagName(n.openingElement))) {
      // Text, der DIREKT in diesem Element steht (zusammengezaehlt ueber <b>/{...}-Unterbrechungen hinweg), ist ein Absatz.
      const teile = n.children.filter(ts.isJsxText).map((c) => norm(c.getText())).filter(Boolean);
      const t = teile.join(" ");
      if (t) {
        pruefePlatzhalter(t, n);
        if (t.length >= FLIESSTEXT_AB && /\s/.test(t) && !imHover(n.children.find(ts.isJsxText))) melde("fliesstext", kurz(teile[0]), n);
      }
    } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      // Zeichenketten nur als JSX-Ausdruck {"..."} oder Attribut mit Text-Wirkung (label, text, children) zaehlen.
      const p = n.parent;
      if (ts.isJsxExpression(p) && ts.isJsxElement(p.parent) && /^(style|script)$/.test(tagName(p.parent.openingElement))) return;
      const alsAusdruck = ts.isJsxExpression(p);
      const alsAttr = ts.isJsxAttribute(p) && /^(label|text|hint|beschreibung|placeholder)$/.test(p.name.getText());
      if (alsAusdruck || alsAttr) {
        const t = norm(n.text);
        pruefePlatzhalter(t, n);
        if (alsAusdruck && t.length >= FLIESSTEXT_AB && /\s/.test(t) && !imHover(n)) melde("fliesstext", kurz(t), n);
      }
    }
    ts.forEachChild(n, besuche);
  };
  function pruefePlatzhalter(t, knoten) {
    for (const re of PLATZHALTER) if (re.test(t)) return melde("platzhalter", kurz(t), knoten);
  }
  besuche(sf);
  if (leisten > 1) funde.push({ art: "reiter-ebene", datei, hinweis: `${leisten} Reiterleisten in einer Datei`, zeile: 1 });
  return funde;
}

export function schluesselVon(f) {
  return `${f.art}|${f.datei}|${f.art === "reiter-ebene" ? "mehrere Reiterleisten" : f.hinweis}`;
}

export function pruefeAlleSeiten(wurzel = process.cwd()) {
  const alle = [];
  for (const w of WURZELN) {
    const dir = path.join(wurzel, w);
    for (const d of dateien(dir)) {
      const rel = path.relative(wurzel, d).split(path.sep).join("/");
      alle.push(...pruefeQuelltext(rel, readFileSync(d, "utf8")));
    }
  }
  return alle;
}
