/**
 * Spielt neue Vorschläge aus dem Werkstatt-Ordner in die App ein (`data/werkstatt/`), danach committen und mergen.
 *
 *   npx tsx scripts/werkstatt-einspielen.ts [Quellordner]
 *
 * Quellordner: Standard `/mnt/project-files/creator/werkstatt` (mit `vorschlaege/`, `originale/`, `bilder/`).
 * Bei `bild: "vorhanden"` werden `bildSpiel` und `bildKlein` übernommen; das Original bleibt im Quellordner.
 * Ein Vorschlag, den die Prüfung ablehnt, wird nicht übernommen (Rückgabe 1). Chris' Änderungen in der App bleiben erhalten:
 * sie liegen getrennt auf dem Server. Ändert sich ein Vorschlag, steht er wieder auf „zur Prüfung“.
 */
import fs from "node:fs";
import path from "node:path";

import { leseVorschlagsDateien } from "@/lib/werkstatt/ablage";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeVorschlag } from "@/lib/werkstatt/pruefung";

const quelle = process.argv[2] ?? "/mnt/project-files/creator/werkstatt";
const ziel = path.join(process.cwd(), "data", "werkstatt");
const bilder = path.join(process.cwd(), "public", "werkstatt-bilder");

const neu = leseVorschlagsDateien(quelle);
const vorhanden = leseVorschlagsDateien(ziel).geladen;
const listen = werkstattListen();
let fehlgeschlagen = neu.abgelehnt.length > 0;
for (const a of neu.abgelehnt) console.log(`ABGELEHNT ${a.id}: ${a.fehler.join("; ")}`);

for (const { id, datei, original } of neu.geladen) {
  const namen = [
    ...werkstattBestand().filter((p) => p.id !== datei.bestand).map((p) => ({ id: p.id, name: p.name })),
    ...[...vorhanden, ...neu.geladen].filter((g) => g.id !== id).map((g) => ({ name: g.datei.name })),
  ];
  const { fehler, hinweise } = pruefeVorschlag(datei, original, listen, namen);
  const kopien: Array<[string, string]> = [];
  if (datei.bild === "vorhanden") {
    for (const [feld, anhang] of [["bildSpiel", ""], ["bildKlein", "-klein"]] as const) {
      const rel = datei[feld] ?? "";
      const von = path.resolve(quelle, rel);
      const endung = path.extname(rel).toLowerCase();
      if (!von.startsWith(path.resolve(quelle) + path.sep) || ![".jpg", ".png", ".webp"].includes(endung) || !fs.existsSync(von)) {
        fehler.push(`${feld} fehlt oder ist kein Bild im Werkstatt-Ordner`);
      } else {
        kopien.push([von, `${id}${anhang}${endung}`]);
      }
    }
  }
  if (fehler.length) {
    fehlgeschlagen = true;
    console.log(`ABGELEHNT ${id}:\n  ${fehler.join("\n  ")}`);
    continue;
  }
  for (const [von, name] of kopien) {
    fs.mkdirSync(bilder, { recursive: true });
    fs.copyFileSync(von, path.join(bilder, name));
  }
  const alt = vorhanden.find((g) => g.id === id)?.datei;
  const { berechnet: _berechnet, ...rest } = datei as typeof datei & { berechnet?: unknown };
  fs.mkdirSync(path.join(ziel, "vorschlaege"), { recursive: true });
  fs.mkdirSync(path.join(ziel, "originale"), { recursive: true });
  fs.writeFileSync(path.join(ziel, datei.original), original);
  fs.writeFileSync(
    path.join(ziel, "vorschlaege", `${id}.json`),
    JSON.stringify({ ...rest, eingespieltAm: alt?.eingespieltAm ?? new Date().toISOString() }, null, 1) + "\n",
  );
  console.log(`${alt ? "aktualisiert" : "neu"}: ${datei.name}${hinweise.length ? ` (Hinweise: ${hinweise.join("; ")})` : ""}`);
}
process.exitCode = fehlgeschlagen ? 1 : 0;
