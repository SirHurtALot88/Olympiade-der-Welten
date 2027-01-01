/**
 * WIRKUNGS-TRACKING an einem Spielstand (auch nachtraeglich an einem alten Lauf). Nur lesend, aber immer auf einer KOPIE arbeiten.
 *
 *   npx tsx scripts/werte-wirkung-aus.ts --db /tmp/kopie.sqlite --ordner outputs/wirkung
 *
 * Liegt in `--ordner` ein `wirkung-mitschrieb.jsonl` (Messlauf), wird er mit ausgewertet. Schreibt `wirkung.md` und `wirkung.json`.
 */
import fs from "node:fs";
import path from "node:path";

import type { GameState } from "@/lib/data/olyDataTypes";

import { alsMarkdown, warnungen, werteAus } from "./wirkung/auswertung";
import { datenAusStand, ladeStand } from "./wirkung/daten";
import { leseNotizen, nachtragNotiz } from "./wirkung/mitschrieb";

export function schreibeWirkung(stand: GameState, dbPfad: string, saveId: string, ordner: string): string[] {
  const daten = datenAusStand(stand, dbPfad, saveId);
  const notizen = leseNotizen(ordner);
  const nachtrag = nachtragNotiz(stand);
  if (nachtrag && !notizen.some((n) => n.art === "saisonende" && n.saison === nachtrag.saison)) notizen.push(nachtrag);
  const abschnitte = werteAus(daten, notizen);
  const warnliste = warnungen(daten);
  fs.mkdirSync(ordner, { recursive: true });
  fs.writeFileSync(path.join(ordner, "wirkung.md"), alsMarkdown(abschnitte, warnliste));
  fs.writeFileSync(path.join(ordner, "wirkung.json"), JSON.stringify({ warnungen: warnliste, abschnitte }, null, 1));
  return warnliste;
}

if (process.argv[1]?.endsWith("werte-wirkung-aus.ts")) {
  const args = process.argv.slice(2);
  const opt = (name: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
  const db = opt("db") ?? process.env.OLY_APP_SQLITE_PATH;
  if (!db) throw new Error("--db <Spielstand-Kopie> fehlt");
  const ordner = opt("ordner") ?? "outputs/wirkung";
  const pfad = path.resolve(db);
  void ladeStand(pfad, opt("save")).then(({ stand, saveId }) => {
    for (const z of schreibeWirkung(stand, pfad, saveId, ordner)) console.warn(`WARNUNG ${z}`);
    console.log(`Wirkung: ${path.join(ordner, "wirkung.md")}`);
  });
}
