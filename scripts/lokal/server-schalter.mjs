/**
 * Umgebung fuer das lokale Spiel: dieselben Schalter wie auf dem Server (Standardwerte aus
 * `deploy/hetzner/docker-compose.yml`), ohne Zugangsdaten und Server-Pfade, und so, dass NICHTS den PC verlaesst.
 */
import { readFileSync } from "node:fs";

/** Server-Pfade, Anmeldung und Geheimnisse gehoeren nicht auf den PC. */
const NICHT_UEBERNEHMEN = /^(OLY_APP_SQLITE_PATH|OLY_MEDIA_DROPBOX_ROOT|PORT|NODE_ENV)$|^OLY_AUTH_|PASSWORD|SECRET|TOKEN|API_KEY/;

/** Liest den `environment:`-Block des Dienstes `oly-app`; `${NAME:-wert}` wird zu `wert`, leere Werte entfallen. */
export function schalterAusCompose(text) {
  const schalter = {};
  let imDienst = false;
  let imBlock = false;
  for (const zeile of text.split(/\r?\n/)) {
    const dienst = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(zeile);
    if (dienst) {
      imDienst = dienst[1] === "oly-app";
      imBlock = false;
      continue;
    }
    if (!imDienst) continue;
    if (/^ {4}\S/.test(zeile)) {
      imBlock = /^ {4}environment:\s*$/.test(zeile);
      continue;
    }
    if (!imBlock) continue;
    const eintrag = /^ {6}([A-Z][A-Z0-9_]*):\s*(.*)$/.exec(zeile);
    if (!eintrag) continue;
    const name = eintrag[1];
    let wert = eintrag[2].trim().replace(/^"(.*)"$/, "$1");
    const ersatz = /^\$\{[A-Z0-9_]+(?::-([^}]*))?\}$/.exec(wert);
    if (ersatz) wert = ersatz[1] ?? "";
    else if (wert.includes("${")) continue;
    if (!wert || NICHT_UEBERNEHMEN.test(name)) continue;
    schalter[name] = wert;
  }
  return schalter;
}

export function lokaleUmgebung({ composePfad, spielstand, port, basis = process.env }) {
  const env = { ...basis };
  // Ein Schluessel aus der Windows-Umgebung soll hier nichts ausloesen.
  delete env.ANTHROPIC_API_KEY;
  delete env.OLY_AUTH_ENABLED;
  return {
    ...env,
    ...schalterAusCompose(readFileSync(composePfad, "utf8")),
    NODE_ENV: "production",
    PORT: String(port),
    OLY_APP_SQLITE_PATH: spielstand,
    // Nichts zurueck auf den Server oder nach GitHub.
    OLY_AUTO_EXPORT_SAVES: "0",
    OLY_AUTO_EXPORT_PUSH: "0",
    OLY_BUG_REPORT_GIT: "0",
    GIT_TERMINAL_PROMPT: "0",
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
