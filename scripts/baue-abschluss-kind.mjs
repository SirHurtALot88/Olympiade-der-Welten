/**
 * Baut die Kindprozesse (Spieltagsabschluss und die Laeufe aus `lib/season/rechen-kind.ts`) je zu EINER Datei zusammen (24.12.).
 * Ohne das uebersetzt `tsx` bei jedem Start rund 1100 Dateien neben dem laufenden Server: gemessen 130 bis 230 MB mehr Speicher und
 * rund 1,5 Sekunden je Lauf. JSON bleibt Datei (`require`), sonst hielte der Prozess den Text zusaetzlich als Quelltext fest.
 * Laeuft am Ende von `npm run build`. Fehlt eine Datei, nimmt der Server `tsx`.
 *
 * Aufruf: node scripts/baue-abschluss-kind.mjs                       alle nach .next/
 *         node scripts/baue-abschluss-kind.mjs <Zieldatei> [Einstieg]  nur einen dorthin (muss im Projektordner liegen)
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const alsPfad = (datei) => datei.split(path.sep).join("/");

const jsonBleibtDatei = (ziel) => ({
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
});

const ABSCHLUSS = "lib/season/abschluss-nebenlauf-lauf.ts";
/** `<skript>-kind.cjs` sucht `lib/season/rechen-kind.ts`. */
const LAEUFE = ["saisonstart-kauflauf", "saisonwechsel-lauf", "wochen-lauf", "mittelrunde-lauf"];
/** Training: Rang am Saisonende (`lib/training/rang-saisonende-kind.ts`). */
const RANG = ["lib/training/rang-saisonende-lauf.ts", ".next/rang-saisonende-kind.cjs"];
/** Marktrunden im Vorrat (`lib/season/markt-vorrat.ts`). */
const VORRAT = ["lib/season/markt-vorrat-lauf.ts", ".next/markt-vorrat-kind.cjs"];
const bauten = process.argv[2]
  ? [[process.argv[3] ?? ABSCHLUSS, process.argv[2]]]
  : [[ABSCHLUSS, ".next/abschluss-kind.cjs"], ...LAEUFE.map((name) => [`scripts/${name}.ts`, `.next/${name}-kind.cjs`]), RANG, VORRAT];

for (const [einstieg, datei] of bauten) {
  const ziel = path.resolve(wurzel, datei);
  await build({
    absWorkingDir: wurzel,
    entryPoints: [einstieg],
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
    plugins: [jsonBleibtDatei(ziel)],
  });
}
