import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

import { kleinesTeamLogoDateiname, TEAM_LOGO_KLEIN_ORDNER, TEAM_LOGO_KLEIN_PX } from "../lib/data/team-logo-klein";

// Scans public/team-logos/ for repo-relative team crest images and writes
// the list of basenames to data/generated/team-logo-files.json.
//
// lib/data/mediaAssets.ts reads that JSON file (at import time, no
// filesystem access needed in the browser) to decide whether a static
// /team-logos/<file> URL is available for a given team id.
//
// Run after adding/removing files in public/team-logos/:
//   npm run team-logos:index
//
// Schreibt ausserdem je Wappen die kleine Fassung nach public/team-logos/klein/ (die grosse Datei bleibt).

const TEAM_LOGOS_DIR = join(process.cwd(), "public/team-logos");
const OUT_FILE = join(process.cwd(), "data/generated/team-logo-files.json");

const SUPPORTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

mkdirSync(TEAM_LOGOS_DIR, { recursive: true });

const basenames = readdirSync(TEAM_LOGOS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name)
  .filter((name) => {
    const dot = name.lastIndexOf(".");
    if (dot === -1) {
      return false;
    }
    return SUPPORTED_EXTENSIONS.has(name.slice(dot).toLowerCase());
  })
  .sort((a, b) => a.localeCompare(b));

writeFileSync(OUT_FILE, `${JSON.stringify(basenames, null, 2)}\n`, "utf8");

console.log(`Indexed ${basenames.length} team logo file(s) from ${TEAM_LOGOS_DIR} -> ${OUT_FILE}`);

const kleinOrdner = join(TEAM_LOGOS_DIR, TEAM_LOGO_KLEIN_ORDNER);
mkdirSync(kleinOrdner, { recursive: true });

async function schreibeKleineFassungen() {
  for (const name of basenames) {
    await sharp(join(TEAM_LOGOS_DIR, name))
      .resize(TEAM_LOGO_KLEIN_PX, TEAM_LOGO_KLEIN_PX, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82, smartSubsample: true })
      .toFile(join(kleinOrdner, kleinesTeamLogoDateiname(name)));
  }
  console.log(`Kleine Fassungen (${TEAM_LOGO_KLEIN_PX} px) -> ${kleinOrdner}`);
}

void schreibeKleineFassungen();
