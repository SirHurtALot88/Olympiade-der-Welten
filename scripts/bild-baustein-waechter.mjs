// Von Hand: node scripts/bild-baustein-waechter.mjs [--altlasten-schreiben]  (Regel und Hintergrund: scripts/lib/bild-baustein.mjs)
import { readFileSync, writeFileSync } from "node:fs";
import { pruefeAlles, zaehleJeDatei } from "./lib/bild-baustein.mjs";

const DATEI = "scripts/bild-baustein-altlasten.json";
const { bilder, kopien } = pruefeAlles(process.cwd());
const jetzt = zaehleJeDatei(bilder);
if (process.argv.includes("--altlasten-schreiben")) {
  const sortiert = Object.fromEntries(Object.entries(jetzt).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(DATEI, JSON.stringify({ erklaerung: "Rohe <img> mit Porträt-/Logo-Quelle je Datei (Altlasten). Darf nur schrumpfen.", gesamt: bilder.length, dateien: sortiert }, null, 2) + "\n");
  console.log(`${bilder.length} Altlasten in ${Object.keys(sortiert).length} Dateien geschrieben.`);
} else {
  const alt = JSON.parse(readFileSync(DATEI, "utf8")).dateien ?? {};
  const neu = Object.entries(jetzt).filter(([d, n]) => n > (alt[d] ?? 0));
  console.log(`${bilder.length} rohe Bilder (Altlast ${Object.values(alt).reduce((a, b) => a + b, 0)}), ${kopien.length} zweite Rechenstellen.`);
  for (const [d, n] of neu) console.log(`NEU: ${d} (${n} statt ${alt[d] ?? 0})`);
  for (const k of kopien) console.log(`KOPIE: ${k.datei}:${k.zeile} ${k.name}`);
  process.exit(neu.length || kopien.length ? 1 : 0);
}
