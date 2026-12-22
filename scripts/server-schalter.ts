/**
 * SERVER-SCHALTER FÜR MESSLÄUFE (22.12.): liest die Standardwerte aller `OLY_…`-Schalter aus `deploy/hetzner/docker-compose.yml`.
 *
 * WARUM: Bei manchen Regeln ist der Code-Standard `alt`, der Server-Standard aber `neu` (z. B. `gehaltsMarkt`). Ein Messlauf ohne diese Schalter
 * spielt still ein anderes Spiel als der Server. Darum übernimmt der Messweg sie von hier und meldet jede bewusste Abweichung.
 */
import fs from "node:fs";
import path from "node:path";

/** Betrieb statt Spielregel, oder kostet echtes Geld (Claude im Draft nur ausdrücklich). */
const AUSGENOMMEN = /^OLY_(APP_SQLITE_PATH|MEDIA_|DOMAIN$|AUTO_EXPORT_|KI_DRAFT_CLAUDE)/;

export type SchalterAbweichung = { name: string; server: string; lauf: string };

/** Nur Schalter mit nicht leerem Standard: `OLY_X: ${OLY_X:-neu}`. Leerer Standard heißt „Code-Standard gilt“ und braucht nichts. */
export function serverSchalterAusCompose(composeText: string): Record<string, string> {
  const schalter: Record<string, string> = {};
  for (const treffer of composeText.matchAll(/^\s+(OLY_[A-Z0-9_]+):\s*"?\$\{\1:-([^}\n]+)\}"?\s*$/gm)) {
    const [, name, wert] = treffer;
    if (!AUSGENOMMEN.test(name!)) schalter[name!] = wert!.trim();
  }
  return schalter;
}

/** Setzt fehlende (oder leere) Schalter auf den Server-Standard; gesetzte bleiben und kommen als Abweichung zurück. */
export function uebernimmServerSchalter(env: NodeJS.ProcessEnv, schalter: Record<string, string>): SchalterAbweichung[] {
  const abweichungen: SchalterAbweichung[] = [];
  for (const [name, server] of Object.entries(schalter)) {
    const lauf = env[name]?.trim();
    if (!lauf) env[name] = server;
    else if (lauf !== server) abweichungen.push({ name, server, lauf });
  }
  return abweichungen;
}

/** Ohne lesbare Schalter bricht der Lauf ab: lieber keine Messung als eine mit falschen Regeln. */
export function ladeServerSchalter(wurzel = process.cwd()): Record<string, string> {
  const datei = path.join(wurzel, "deploy/hetzner/docker-compose.yml");
  const schalter = serverSchalterAusCompose(fs.readFileSync(datei, "utf8"));
  if (Object.keys(schalter).length === 0) throw new Error(`Keine Server-Schalter in ${datei} gefunden, Messlauf abgebrochen.`);
  return schalter;
}
