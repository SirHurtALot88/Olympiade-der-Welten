import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

/**
 * Baut die Kartenschmiede als EINE HTML-Seite zusammen: Schriften und Beispielbilder als data-URIs,
 * html-to-image, Regeln und Oberfläche inline. Eine einzige Datei ist Absicht: Der PNG-Export
 * (html-to-image) braucht Schriften und Bilder ohnehin eingebettet, und dieselbe Seite läuft so
 * auch als eigenständige Datei ohne Server.
 */
const QUELLE = path.join(/*turbopackIgnore: true*/ process.cwd(), "apps", "kartenschmiede");

const SCHRIFTEN: Array<[familie: string, datei: string, gewicht: number, stil: "normal" | "italic"]> = [
  ["Grenze", "grenze-latin-600-normal.woff2", 600, "normal"],
  ["Grenze", "grenze-latin-700-normal.woff2", 700, "normal"],
  ["Grenze", "grenze-latin-800-normal.woff2", 800, "normal"],
  ["Grenze Gotisch", "grenze-gotisch-latin-700-normal.woff2", 700, "normal"],
  ["Barlow Condensed", "barlow-condensed-latin-500-normal.woff2", 500, "normal"],
  ["Barlow Condensed", "barlow-condensed-latin-600-normal.woff2", 600, "normal"],
  ["Barlow Condensed", "barlow-condensed-latin-700-normal.woff2", 700, "normal"],
  ["Barlow Condensed", "barlow-condensed-latin-800-normal.woff2", 800, "normal"],
  ["Alegreya", "alegreya-latin-400-normal.woff2", 400, "normal"],
  ["Alegreya", "alegreya-latin-400-italic.woff2", 400, "italic"],
];

const BILDER: Record<string, string> = {
  werwolf: "werwolf-mini.jpg",
  sporenhuelle: "sporenhuelle-mini.jpg",
  ritterin: "ritterin-schwarzer-gral.jpg",
  einheit1: "einheit-1.jpg",
  einheit2: "einheit-2.jpg",
  einheit3: "einheit-3.jpg",
  einheit4: "einheit-4.jpg",
  einheit5: "einheit-5.jpg",
  einheit6: "einheit-6.jpg",
  einheit7: "einheit-7.jpg",
  einheit8: "einheit-8.jpg",
};

/** Maps, die der Reiter „Spielen“ Schritt für Schritt abspielen kann (apps/kartenschmiede/kampagnen). */
export const SPIELMODUS_MAPS = ["moosgrab/map1.json", "moosgrab/map2.json", "moosgrab/map3.json", "moosgrab/map4.json", "moosgrab/map5.json"];

export const ladeSpielmodusMaps = (): unknown[] =>
  SPIELMODUS_MAPS.map(datei => JSON.parse(fs.readFileSync(path.join(QUELLE, "kampagnen", ...datei.split("/")), "utf8")));

/** Ein Beispielbild als Binärdaten (nur Schlüssel aus BILDER, nie ein frei gewählter Pfad). */
export const beispielBild = (schluessel: string): Buffer | null =>
  Object.prototype.hasOwnProperty.call(BILDER, schluessel) ? fs.readFileSync(path.join(QUELLE, "assets", BILDER[schluessel])) : null;

const lies = (...teile: string[]) => fs.readFileSync(path.join(QUELLE, ...teile));
const alsDataUri = (typ: string, daten: Buffer) => `data:${typ};base64,${daten.toString("base64")}`;
/** Inline-Skripte dürfen kein "</script" enthalten, sonst endet der Block vorzeitig. */
const skript = (code: string) => `<script>${code.replace(/<\/script/gi, "<\\/script")}</script>`;

export type KartenschmiedeModus = "server" | "eigenstaendig" | "spieler";

/**
 * Spielfassung eines Skripts: schneidet Blöcke zwischen `// @spoiler-anfang` und `// @spoiler-ende` sowie einzelne
 * Zeilen mit `// @spoiler-zeile` heraus (Vorlagen und Fähigkeiten aus Chris' Gegner-Minis und der Kampagne).
 */
export function ohneSpoiler(code: string): string {
  return code
    .replace(/^[ \t]*\/\/ @spoiler-anfang[^\n]*\n[\s\S]*?^[ \t]*\/\/ @spoiler-ende[^\n]*\n/gm, "")
    .replace(/^.*\/\/ @spoiler-zeile.*\n/gm, "");
}

/** Entfernt `<div id="…">…</div>` samt Inhalt (zählt verschachtelte divs mit). */
function entferneDiv(html: string, id: string): string {
  const start = html.indexOf(`<div id="${id}"`);
  if (start < 0) return html;
  const marke = /<(\/?)div\b/g;
  marke.lastIndex = start;
  let tiefe = 0;
  for (let m = marke.exec(html); m; m = marke.exec(html)) {
    tiefe += m[1] ? -1 : 1;
    if (tiefe === 0) return html.slice(0, start) + html.slice(html.indexOf(">", m.index) + 1);
  }
  return html;
}

export function baueKartenschmiedeSeite(modus: KartenschmiedeModus): { kopf: string; rumpf: string } {
  const vorlage = lies("seite.html").toString("utf8");
  const schriften = SCHRIFTEN.map(
    ([familie, datei, gewicht, stil]) =>
      `@font-face{font-family:"${familie}";font-style:${stil};font-weight:${gewicht};font-display:swap;` +
      `src:url(${alsDataUri("font/woff2", lies("fonts", datei))}) format("woff2");}`,
  ).join("\n");
  // Server: Beispielbilder als eigene, dauerhaft zwischengespeicherte Dateien (spart rund 1,5 MB in jeder Seite).
  // Eigenständige Datei: eingebettet, weil es dort keinen Server gibt.
  // Mitspielende bekommen keine Beispielbilder: sie gehören zu den Gegner-Vorlagen.
  const bilder = modus === "spieler" ? {} : Object.fromEntries(
    Object.entries(BILDER).map(([schluessel, datei]) => {
      const daten = lies("assets", datei);
      const stand = createHash("sha1").update(daten).digest("hex").slice(0, 10);
      return [schluessel, modus === "server" ? `/api/kartenschmiede/bild/${schluessel}?v=${stand}` : alsDataUri("image/jpeg", daten)];
    }),
  );
  const spielerfassung = (code: string) => (modus === "spieler" ? ohneSpoiler(code) : code);
  const skripte = [
    skript(lies("vendor", "html-to-image.js").toString("utf8")),
    skript(`window.KARTENSCHMIEDE_BILDER=${JSON.stringify(bilder)};window.KARTENSCHMIEDE_SERVER=${modus !== "eigenstaendig"};`),
    skript(lies("regeln.js").toString("utf8")),
    skript(spielerfassung(lies("katalog.js").toString("utf8"))),
    skript(lies("generator.js").toString("utf8")),
    skript(spielerfassung(lies("app.js").toString("utf8"))),
    // Mitspielende bekommen weder Gruppen noch Szenarien noch Spielmodus: deren Skripte tragen den Kampagnentext im Quelltext.
    ...(modus === "spieler" ? [] : [
      skript(lies("gruppe.js").toString("utf8")),
      skript(lies("szenarien.js").toString("utf8")),
      skript(lies("vendor", "gelaende-symbole.js").toString("utf8")),
      skript(lies("szenarien-ui.js").toString("utf8")),
      skript(lies("spiel-motor.js").toString("utf8")),
    // Server: Maps kommen erst beim Öffnen des Reiters „Spielen“ über /api/kartenschmiede/maps (nicht in jeder Seite, nicht im Quelltext).
    // Eigenständige Datei: eingebettet, weil es dort keinen Server gibt.
      skript(`window.SPIELMODUS_MAPS=${modus === "server" ? "[]" : JSON.stringify(ladeSpielmodusMaps())};window.SPIELMODUS_MAPS_API=${modus === "server"};`),
      skript(lies("spiel.js").toString("utf8")),
      skript(lies("sammlung.js").toString("utf8")),
    ]),
    skript(lies("datenbank.js").toString("utf8")),
    skript(lies("charaktere.js").toString("utf8")),
  ].join("\n");

  let seite = vorlage.replace("{{FONTS}}", () => schriften).replace("{{SKRIPTE}}", () => skripte);
  if (modus === "spieler") {
    for (const tab of ["gruppe", "szenarien", "spielen", "sammlung"]) seite = seite.replace(new RegExp(`\\s*<button[^>]*data-tab="${tab}"[^>]*>[^<]*</button>`), "");
    // Rolle Gegner, „+ Gegner“ und Elite-Version gibt es für Spieler nicht (der Server lehnt Gegnerkarten ohnehin ab)
    seite = seite.replace(/id="(bNewEnemy|bElite)"/g, 'id="$1" hidden').replace(/<option value="enemy">Gegner<\/option>/g, "");
    for (const panel of ["tabGruppe", "tabSzenarien", "tabSpielen", "tabSammlung"]) seite = entferneDiv(seite, panel);
    seite = seite.replace('<nav class="tabs"', '<p style="margin:0 0 10px"><a href="/kartenschmiede/spieler" style="color:var(--brass);font:700 16px var(--ui);letter-spacing:.06em;text-transform:uppercase">← Meine Karte (Handy-Ansicht)</a></p>\n  <nav class="tabs"');
  }
  const trenner = seite.indexOf("</style>") + "</style>".length;
  return { kopf: seite.slice(0, trenner), rumpf: seite.slice(trenner) };
}

type Dokument = { html: string; etag: string; gzip: Buffer; br: Buffer };
type Fassung = "server" | "spieler";
const ausgabeCache: Partial<Record<Fassung, Dokument>> = {};
const dokumentCache: Partial<Record<Fassung, string>> = {};

/**
 * Seite samt ETag und vorab komprimierten Fassungen (einmal gebaut, danach nur noch ausgeliefert):
 * Sonst hasht und komprimiert der Server die rund 1 MB bei jedem Aufruf neu.
 * Die Fassung für Mitspielende (ohne Szenarien, Gruppen, Spielmodus, Sammlung) hat einen eigenen Zwischenspeicher und
 * eigenen ETag: Wer Spieler ist, bekommt nie die Fassung der Spielleitung aus dem Speicher.
 */
export function kartenschmiedeAusgabe(fassung: Fassung = "server"): Dokument {
  const gemerkt = ausgabeCache[fassung];
  if (gemerkt && process.env.NODE_ENV === "production") return gemerkt;
  const html = kartenschmiedeDokument(fassung);
  const roh = Buffer.from(html, "utf8");
  const neu = {
    html,
    etag: `"${fassung === "spieler" ? "s-" : ""}${createHash("sha1").update(roh).digest("hex").slice(0, 20)}"`,
    gzip: zlib.gzipSync(roh, { level: 9 }),
    br: zlib.brotliCompressSync(roh, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: roh.length } }),
  };
  ausgabeCache[fassung] = neu;
  return neu;
}

/** Vollständiges HTML-Dokument für die Route /kartenschmiede (für Mitspielende ohne Szenarien, Gruppen und Spielmodus). */
export function kartenschmiedeDokument(fassung: Fassung = "server"): string {
  const gemerkt = dokumentCache[fassung];
  if (gemerkt && process.env.NODE_ENV === "production") return gemerkt;
  const { kopf, rumpf } = baueKartenschmiedeSeite(fassung);
  const dokument =
    `<!doctype html><html lang="de"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` +
    `<style>[hidden]{display:none!important}body{margin:0}img{max-width:100%}</style>${kopf}</head>` +
    `<body>${rumpf}</body></html>`;
  dokumentCache[fassung] = dokument;
  return dokument;
}

let spielerZwischenspeicher: string | null = null;

/**
 * Schlanke Seite für Mitspielende (Handy, Tablet): nur Heldenkarte, LP, Aktionswürfel, Fähigkeiten.
 * Enthält bewusst keinen Kampagnentext und keine Maps; Karten kommen über die gefilterte API.
 */
export function spielerDokument(): string {
  if (spielerZwischenspeicher && process.env.NODE_ENV === "production") return spielerZwischenspeicher;
  const schriften = SCHRIFTEN.filter(([familie, , gewicht]) => ["Grenze", "Barlow Condensed", "Alegreya"].includes(familie) && (familie !== "Barlow Condensed" || gewicht >= 600) && (familie !== "Grenze" || gewicht === 700))
    .map(([familie, datei, gewicht, stil]) =>
      `@font-face{font-family:"${familie}";font-style:${stil};font-weight:${gewicht};font-display:swap;src:url(${alsDataUri("font/woff2", lies("fonts", datei))}) format("woff2");}`)
    .join("\n");
  const html = lies("spieler.html").toString("utf8").replace("{{FONTS}}", () => schriften);
  spielerZwischenspeicher = html;
  return html;
}
