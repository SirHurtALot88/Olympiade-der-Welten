// Schalter-Standards des echten Servers aus der compose-Datei (ohne Pfade, Auto-Export und Claude-Draft).
import { readFileSync } from "node:fs";

export function serverUmgebung(basis = process.env) {
  const env = { ...basis };
  delete env.NODE_OPTIONS;
  delete env.ANTHROPIC_API_KEY;
  const compose = readFileSync("deploy/hetzner/docker-compose.yml", "utf8").split("\n  lec-app:")[0];
  for (const [, name, wert] of compose.matchAll(/^\s+(OLY_[A-Z0-9_]+):\s*"?\$\{\1:-([^}\n]+)\}"?\s*$/gm)) {
    if (!/^OLY_(APP_SQLITE|MEDIA_|AUTO_EXPORT_|KI_DRAFT_CLAUDE)/.test(name)) env[name] ||= wert.trim();
  }
  return Object.assign(env, { NODE_ENV: "production", TZ: "Europe/Berlin", OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0", OLY_BUG_REPORT_GIT: "0", OLY_TUTORIAL: "aus" });
}
