/**
 * Baut den Kindprozess des Spieltagsabschlusses (`lib/season/abschluss-nebenlauf-lauf.ts`) zu EINER Datei zusammen (24.12.).
 * Ohne das uebersetzt `tsx` bei jedem Start rund 1100 Dateien neben dem laufenden Server: gemessen 130 bis 230 MB mehr Speicher und
 * rund 1,5 Sekunden je Lauf. JSON bleibt Datei (`require`), sonst hielte der Prozess den Text zusaetzlich als Quelltext fest.
 * Laeuft am Ende von `npm run build`. Fehlt die Datei, nimmt der Server wie bisher `tsx`.
 *
 * Aufruf: node scripts/baue-abschluss-kind.mjs [Zieldatei, Standard .next/abschluss-kind.cjs; muss im Projektordner liegen] [Einstieg]
 * Der zweite Parameter baut auf dieselbe Weise einen anderen Kindprozess (27.12.: Rang am Saisonende).
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ziel = path.resolve(wurzel, process.argv[2] ?? path.join(".next", "abschluss-kind.cjs"));
const alsPfad = (datei) => datei.split(path.sep).join("/");

const jsonBleibtDatei = {
  name: "json-bleibt-datei",
  setup(bauen) {
    bauen.onResolve({ filter: /\.json$/ }, async (args) => {
      if (args.pluginData?.schon) return undefined;
      const gefunden = await bauen.resolve(args.path, { kind: args.kind, resolveDir: args.resolveDir, importer: args.importer, pluginData: { schon: true } });
      if (gefunden.errors.length || alsPfad(gefunden.path).includes("/node_modules/")) return undefined;
      // Relativ zur Ausgabedatei, damit der Ordner der App egal ist.
      const relativ = alsPfad(path.relative(path.dirname(ziel), gefunden.path));
      return { path: relativ.startsWith(".") ? relativ : `./${relativ}`, external: true };
    });
  },
};

await build({
  absWorkingDir: wurzel,
  entryPoints: [process.argv[3] ?? "lib/season/abschluss-nebenlauf-lauf.ts"],
  outfile: ziel,
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  packages: "external",
  tsconfig: "tsconfig.json",
  // Namen bleiben (tsx behaelt sie auch); gekuerzt wird nur Leerraum.
  keepNames: true,
  minifyWhitespace: true,
  legalComments: "none",
  logLevel: "warning",
  plugins: [jsonBleibtDatei],
});
