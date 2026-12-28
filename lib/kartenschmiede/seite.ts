import fs from "node:fs";
import path from "node:path";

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

const lies = (...teile: string[]) => fs.readFileSync(path.join(QUELLE, ...teile));
const alsDataUri = (typ: string, daten: Buffer) => `data:${typ};base64,${daten.toString("base64")}`;
/** Inline-Skripte dürfen kein "</script" enthalten, sonst endet der Block vorzeitig. */
const skript = (code: string) => `<script>${code.replace(/<\/script/gi, "<\\/script")}</script>`;

export type KartenschmiedeModus = "server" | "eigenstaendig";

export function baueKartenschmiedeSeite(modus: KartenschmiedeModus): { kopf: string; rumpf: string } {
  const vorlage = lies("seite.html").toString("utf8");
  const schriften = SCHRIFTEN.map(
    ([familie, datei, gewicht, stil]) =>
      `@font-face{font-family:"${familie}";font-style:${stil};font-weight:${gewicht};font-display:swap;` +
      `src:url(${alsDataUri("font/woff2", lies("fonts", datei))}) format("woff2");}`,
  ).join("\n");
  const bilder = Object.fromEntries(
    Object.entries(BILDER).map(([schluessel, datei]) => [schluessel, alsDataUri("image/jpeg", lies("assets", datei))]),
  );
  const skripte = [
    skript(lies("vendor", "html-to-image.js").toString("utf8")),
    skript(`window.KARTENSCHMIEDE_BILDER=${JSON.stringify(bilder)};window.KARTENSCHMIEDE_SERVER=${modus === "server"};`),
    skript(lies("regeln.js").toString("utf8")),
    skript(lies("katalog.js").toString("utf8")),
    skript(lies("generator.js").toString("utf8")),
    skript(lies("app.js").toString("utf8")),
    skript(lies("gruppe.js").toString("utf8")),
    skript(lies("szenarien.js").toString("utf8")),
    skript(lies("vendor", "gelaende-symbole.js").toString("utf8")),
    skript(lies("szenarien-ui.js").toString("utf8")),
    skript(lies("spiel-motor.js").toString("utf8")),
    // Server: Maps kommen erst beim Öffnen des Reiters „Spielen“ über /api/kartenschmiede/maps (nicht in jeder Seite, nicht im Quelltext).
    // Eigenständige Datei: eingebettet, weil es dort keinen Server gibt.
    skript(`window.SPIELMODUS_MAPS=${modus === "server" ? "[]" : JSON.stringify(ladeSpielmodusMaps())};window.SPIELMODUS_MAPS_API=${modus === "server"};`),
    skript(lies("spiel.js").toString("utf8")),
    skript(lies("datenbank.js").toString("utf8")),
    skript(lies("charaktere.js").toString("utf8")),
  ].join("\n");

  const seite = vorlage.replace("{{FONTS}}", () => schriften).replace("{{SKRIPTE}}", () => skripte);
  const trenner = seite.indexOf("</style>") + "</style>".length;
  return { kopf: seite.slice(0, trenner), rumpf: seite.slice(trenner) };
}

let zwischenspeicher: string | null = null;

/** Vollständiges HTML-Dokument für die Route /kartenschmiede. */
export function kartenschmiedeDokument(): string {
  if (zwischenspeicher && process.env.NODE_ENV === "production") return zwischenspeicher;
  const { kopf, rumpf } = baueKartenschmiedeSeite("server");
  const dokument =
    `<!doctype html><html lang="de"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` +
    `<style>[hidden]{display:none!important}body{margin:0}img{max-width:100%}</style>${kopf}</head>` +
    `<body>${rumpf}</body></html>`;
  zwischenspeicher = dokument;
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
