/**
 * Spielt neue Vorschläge aus dem Werkstatt-Ordner in die App ein (`data/werkstatt/`), danach committen und mergen.
 *
 *   npx tsx scripts/werkstatt-einspielen.ts [Quellordner]
 *
 * Quellordner: Standard `/mnt/project-files/creator/werkstatt` (mit `vorschlaege/`, `originale/`, optional `bilder/<id>.jpg|png|webp`).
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
    ...werkstattBestand().filter((p) => p.id !== datei.bestand).map((p) => ({ name: p.name })),
    ...[...vorhanden, ...neu.geladen].filter((g) => g.id !== id).map((g) => ({ name: g.datei.name })),
  ];
  const bild = ["jpg", "png", "webp"].map((e) => path.join(quelle, "bilder", `${id}.${e}`)).find((p) => fs.existsSync(p));
  const { fehler, hinweise } = pruefeVorschlag(datei, original, listen, namen);
  if (fehler.length) {
    fehlgeschlagen = true;
    console.log(`ABGELEHNT ${id}:\n  ${fehler.join("\n  ")}`);
    continue;
  }
  if (bild) {
    fs.mkdirSync(bilder, { recursive: true });
    fs.copyFileSync(bild, path.join(bilder, `${id}${path.extname(bild)}`));
  }
  const alt = vorhanden.find((g) => g.id === id)?.datei;
  const { berechnet: _berechnet, ...rest } = datei as typeof datei & { berechnet?: unknown };
  fs.mkdirSync(path.join(ziel, "vorschlaege"), { recursive: true });
  fs.mkdirSync(path.join(ziel, "originale"), { recursive: true });
  fs.writeFileSync(path.join(ziel, datei.original), original);
  fs.writeFileSync(
    path.join(ziel, "vorschlaege", `${id}.json`),
    JSON.stringify({ ...rest, bild: bild ? "vorhanden" : rest.bild, eingespieltAm: alt?.eingespieltAm ?? new Date().toISOString() }, null, 1) + "\n",
  );
  console.log(`${alt ? "aktualisiert" : "neu"}: ${datei.name}${hinweise.length ? ` (Hinweise: ${hinweise.join("; ")})` : ""}`);
}
process.exitCode = fehlgeschlagen ? 1 : 0;
