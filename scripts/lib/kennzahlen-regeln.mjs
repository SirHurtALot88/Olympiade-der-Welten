// Kennzahlen-Wächter, Teil Quelltext (02.01., Chris): findet in den Seiten alle Beschriftungen, die eine Zahl benennen, und
// prüft sie gegen lib/kennzahlen/verzeichnis.json. Regel und Bedienung: docs/regeln/kennzahlen.md.
//
// Gesammelt wird aus vier Stellen: Spaltendefinitionen (Objekte mit kopf oder mit label/titel plus einem Spalten-Merkmal),
// <th>Text</th>, Sortierkopf-Komponenten und Kachel-Komponenten. Knöpfe, Reiter, Überschriften, Platzhalter, aria-label und
// title (Hover) werden nicht gesammelt. Reine Textspalten stehen unten in KEINE_KENNZAHL.
// Schlüssel einer Altlast: datei|beschriftung (ohne Zeilennummer).
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const WURZELN = ["app/foundation", "components/foundation"];
// `legacy-lineup-lab` bleibt drin: dort liegt die heutige Taktik-Seite (Einsatzliste).
const AUSNAHMEN_PFAD = /(\/|^)(debug|tutorial|legacy-(?!lineup-lab\/|lineup-lab$)[^/]*|(?!legacy-lineup-lab)[^/]*-lab(-[^/]*)?)(\/|$)|\.test\.|\.stories\./;

// Merkmale, an denen ein Objekt in einer Liste als Spalte oder Kachel erkannt wird (Reiter und Auswahllisten haben sie nicht).
const SPALTEN_MERKMALE = new Set([
  "sortable", "sortKey", "sortValue", "sortAccessor", "sort", "align", "breite", "width", "defaultWidth", "dataKey",
  "accessor", "render", "numeric", "wert", "zelle", "gross", "delta", "rankKey",
]);
// Komponenten, deren label/kopf/titel/text eine Zahl benennt. `Kachel` wird mit titel benutzt.
const KACHELN = /^(Kennzahl|KennzahlKachel|KennzahlHover|Kachel|Kpi|StatChip|Wert|HeadlineTile|Posten|KKopf|FinKopf|SortKopf|SortableHeader|Feld)$/;

// Beschriftungen, die keine Zahl benennen: Textspalten, Namen, Auswahl- und Zustandsspalten, Überschriften.
export const KEINE_KENNZAHL = new Set([
  // Wer und was
  "Einig seit", "Geldfluss",
  "Spieler", "Team", "Teams", "Klub", "Verein", "Vereine", "Name", "Mitspieler", "Gegner", "Dein Team", "Mein Kader", "Kapitän",
  "Captain", "Klasse", "Unterklassen", "Rasse", "Geber", "Rolle", "Sponsor", "Aktiver Sponsor", "Hauptsponsor", "Vorstand", "Charakter",
  "Wesenszüge", "Vorlieben im Training", "Liebt", "Liebste Disziplinen", "Disziplin", "Beste Disziplin", "Beste Disziplinen",
  "Beste Diszi", "Diszi", "Top-Disziplinen", "Meiste PP in", "Achse", "Achsenprofil", "Attribut", "Feature", "Liga", "Beide Ligen",
  // Wann und wohin
  "Saison", "Spieltag", "Spieltage", "Wann", "Datum", "Tag", "Von", "Nach", "Wer an wen", "Reihenfolge", "Runde", "Format",
  // Text, Zustand, Aktion
  "Art", "Typ", "Kategorie", "Status", "Stand", "Quelle", "Zusatz", "Posten", "Zweck", "Begriff", "Hinweise", "Aktionen", "Aktion",
  "Urteil", "Sein Urteil", "Diagnose", "Zustand", "Stil", "Fokus", "Rarität", "Klausel", "Trainingsziel", "Trainingsplan", "Intent",
  "Klassen-Vorschlag", "Kandidat", "Bereich", "Plan", "Linie", "Wirkung", "Wirkung jetzt", "Ein Schritt", "Vertragsform", "Gespräch",
  "Board", "Daten", "Step", "Mode", "Historie", "Karriere", "Überblick", "Entwicklung", "Training", "Rotation", "Läuft", "Markt",
  "Vertragsangebot", "Verkauf", "Transfers", "Disziplinen", "Beziehungen", "Gesicht", "Dauerkarten, Gesicht", "Vorstandsziel",
  "Sponsorziel", "Top Einkauf", "Top Verkauf", "Buyout", "Risiko", "Tests", "Smoke", "Write Safety", "Multiplayer", "Audit",
  "Planned", "Applied", "Lineups", "Warnings", "Target", "Vorschau", "Bearbeiten", "Batch",
  // Überschriften, Namen in Kacheln und Auswahlen
  "Meister Liga 1", "Meister Liga 2", "MVP der Saison", "Aufsteiger", "Absteiger", "Rekordmeister", "Tabellenführer", "Tabelle",
  "Nächstes Spiel", "Zu tun", "Gewählt", "Wann und wo", "Was", "Unser Spieler", "Bester im Team", "Spieler des Spieltags", "Beste",
  "Bester", "Nächster", "Ecke", "getragen von", "Söldner", "Alle", "Was sich bewegt hat", "Was die Spieler bewegt",
  "Wirkungen der Binde", "Gründe der Moral", "Wünsche an den Klub", "Rolle im Vertrag", "Die neun Werte als Zahl",
  "Ähnlich · größter Unterschied", "Top-Disziplinen · Eignung", "Urteil heute", "hilft uns mehr", "vorn", "Ewige Wertung",
  "Medaillen und Awards", "Liga 1", "Liga 2", "Preview-Drafts", "Strukturiert", "laufendes Geschäft", "Investitionen",
  "Kredite und Vorschüsse", "Sonstiges (siehe Kontoauszug)", "Saisonende",
]);

function dateien(wurzel, aus = []) {
  for (const e of readdirSync(wurzel)) {
    const p = path.join(wurzel, e);
    if (AUSNAHMEN_PFAD.test(p.split(path.sep).join("/"))) continue;
    if (statSync(p).isDirectory()) dateien(p, aus);
    else if (/\.tsx?$/.test(e)) aus.push(p);
  }
  return aus;
}

// Überschriften über einer Rangliste („Meiste Goldmedaillen“, „Längste Gold-Serie“): sie nennen eine Liste, keine eigene Zahl.
const UEBERSCHRIFT = /^(Meiste[rn]?|Längste|Beste Saison aller|Bester Schnitt)(\s|$)/;

const norm = (t) => t.replace(/\s+/g, " ").trim();
// Länger als 30 Zeichen ist ein Satz, ohne Buchstaben ist es ein Zeichen (#, ±, 1.).
const istBeschriftung = (t) => t.length >= 2 && t.length <= 30 && /\p{L}/u.test(t) && !/[.!?:]\s|[!?:]$/.test(t);
const textVon = (n) => (n && ts.isStringLiteralLike(n) ? n.text : null);

function objektBeschriftung(n) {
  const props = new Map();
  for (const p of n.properties) if (p.name) props.set(p.name.getText(), ts.isPropertyAssignment(p) ? p.initializer : p);
  // `kopf` ist immer ein Spaltenkopf (außer in Gesprächs-Texten, die einen `satz` daneben haben).
  if (props.has("kopf") && !props.has("satz") && !props.has("zeile")) return textVon(props.get("kopf"));
  if (!ts.isArrayLiteralExpression(n.parent)) return null;
  if (![...props.keys()].some((k) => SPALTEN_MERKMALE.has(k))) return null;
  for (const k of ["label", "titel", "header"]) if (props.has(k)) return textVon(props.get(k));
  return null;
}

function elementText(n) {
  const aus = [];
  for (const c of n.children) {
    if (ts.isJsxText(c)) aus.push(c.getText());
    else if (ts.isJsxExpression(c) && c.expression && ts.isStringLiteralLike(c.expression)) aus.push(c.expression.text);
  }
  return norm(aus.join(" "));
}

export function sammleBeschriftungen(datei, quelle) {
  const sf = ts.createSourceFile(datei, quelle, ts.ScriptTarget.Latest, true, datei.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const funde = [];
  const melde = (roh, knoten) => {
    if (roh == null) return;
    const beschriftung = norm(roh);
    if (!istBeschriftung(beschriftung) || KEINE_KENNZAHL.has(beschriftung) || UEBERSCHRIFT.test(beschriftung)) return;
    funde.push({ datei, beschriftung, zeile: sf.getLineAndCharacterOfPosition(knoten.getStart()).line + 1 });
  };
  const besuche = (n) => {
    if (ts.isObjectLiteralExpression(n)) melde(objektBeschriftung(n), n);
    if (ts.isJsxElement(n)) {
      const tag = n.openingElement.tagName.getText();
      if (/^(th|SortKopf)$/.test(tag)) melde(elementText(n), n);
    }
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      if (KACHELN.test(n.tagName.getText())) {
        const attrs = new Map(n.attributes.properties.filter(ts.isJsxAttribute).map((a) => [a.name.getText(), a.initializer]));
        const name = ["label", "kopf", "titel", "text"].find((k) => attrs.has(k));
        const init = name ? attrs.get(name) : null;
        melde(textVon(init && ts.isJsxExpression(init) ? init.expression : init), n);
      }
    }
    ts.forEachChild(n, besuche);
  };
  besuche(sf);
  return funde;
}

export function sammleAlle(wurzel = process.cwd()) {
  const alle = [];
  for (const w of WURZELN) {
    for (const d of dateien(path.join(wurzel, w))) {
      const rel = path.relative(wurzel, d).split(path.sep).join("/");
      alle.push(...sammleBeschriftungen(rel, readFileSync(d, "utf8")));
    }
  }
  return alle;
}

export const schluesselVon = (f) => `${f.datei}|${f.beschriftung}`;

/** Funde, deren Beschriftung in keinem Eintrag des Verzeichnisses steht. */
export function ohneDefinition(funde, kennzahlen) {
  const bekannt = new Set(kennzahlen.flatMap((k) => k.beschriftungen));
  return funde.filter((f) => !bekannt.has(f.beschriftung));
}
