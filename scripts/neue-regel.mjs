#!/usr/bin/env node
/**
 * NEUE SPIELREGEL IN EINEM SCHRITT (05.12., docs/regeln/regel-stempel-vorlage.md).
 *
 *   node scripts/neue-regel.mjs <regelname> --env OLY_XYZ [--umschlag] [--build-arg] [--trocken]
 *
 * Legt an: lib/resolve/<regelname>.ts (auf dem Kern lib/resolve/regel-stempel-kern.ts), tests/<regelname>-stempel.test.ts,
 * das Feld in `SeasonState` (lib/data/olyDataTypes.ts) und die Umgebungsvariable (compose + .env.example; mit --build-arg
 * zusaetzlich Dockerfile, .github/workflows/oly-image.yml und das compose-Build-Arg). Danach eine Checkliste der Handstellen
 * (Stempel-Ketten, Umschlag, Hash, Abnahme) mit Datei und Zeile. Idempotent: schon Vorhandenes wird uebersprungen.
 *
 *   --umschlag   die Regel reist im Kader-Umschlag (formatByDisciplineId) und im Eingabe-Hash: Checkliste nennt die Stellen
 *   --build-arg  NEXT_PUBLIC_<env> wird beim Build gebraucht (Browser liest die Regel): alle vier Stellen
 *   --trocken    nichts schreiben, nur anzeigen
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
// Pfad-Alias getrennt geschrieben, damit `scripts/check-import-exists.ts` die Vorlage nicht als echten Import liest.
const ALIAS = "@";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const wert = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const name = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--env");

if (!name || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) {
  console.error("Aufruf: node scripts/neue-regel.mjs <regel-name-in-kebab-case> --env OLY_XYZ [--umschlag] [--build-arg] [--trocken]");
  process.exit(2);
}
const trocken = flag("--trocken");
const upper = name.toUpperCase().replace(/-/g, "_");
const env = wert("--env") ?? `OLY_${upper}`;
if (!/^OLY_[A-Z0-9_]+$/.test(env)) {
  console.error(`--env muss mit OLY_ beginnen (ist: ${env})`);
  process.exit(2);
}
const pascal = name.split("-").map((t) => t[0].toUpperCase() + t.slice(1)).join("");
const camel = pascal[0].toLowerCase() + pascal.slice(1);
const heute = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }).replace(/\.$/, ".");
const mitBuildArg = flag("--build-arg");
const mitUmschlag = flag("--umschlag");

const log = [];
const lies = (p) => readFileSync(join(ROOT, p), "utf8");
const schreibe = (p, text) => {
  if (!trocken) writeFileSync(join(ROOT, p), text);
};

function neueDatei(p, text) {
  if (existsSync(join(ROOT, p))) return log.push(`uebersprungen (existiert): ${p}`);
  schreibe(p, text);
  log.push(`${trocken ? "wuerde anlegen" : "angelegt"}: ${p}`);
}

/** Fuegt `text` hinter der LETZTEN Zeile ein, auf die `muster` passt. `schonDa` verhindert Doppeleintraege. */
function fuegeNachLetzter(p, muster, text, schonDa) {
  const s = lies(p);
  if (s.includes(schonDa)) return log.push(`uebersprungen (steht schon): ${p}`);
  const zeilen = s.split("\n");
  let idx = -1;
  zeilen.forEach((z, i) => {
    if (muster.test(z)) idx = i;
  });
  if (idx < 0) return log.push(`FEHLT Anker in ${p} (${muster}) -- von Hand eintragen:\n${text}`);
  zeilen.splice(idx + 1, 0, ...text.split("\n"));
  schreibe(p, zeilen.join("\n"));
  log.push(`${trocken ? "wuerde ergaenzen" : "ergaenzt"}: ${p} (nach Zeile ${idx + 1})`);
}

// 1) Resolver
neueDatei(
  `lib/resolve/${name}.ts`,
  `/**
 * REGEL ${upper} (${heute}). TODO: Anlass, Chris-Wortlaut und Doku-Verweis eintragen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (\`seasonState.${camel}\`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER \`${env}\` (Server${mitBuildArg ? `; im Browser \`NEXT_PUBLIC_${env}\`` : ""}):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ${pascal} = "alt" | "neu";

export type ${pascal}Wechsel = RegelWechsel<${pascal}>;

export type ${pascal}Stempel = RegelStempel<${pascal}>;

export const ${upper}_VORGABE: ${pascal} = "neu";

const kern = definiereRegelStempel<${pascal}>({
  feld: "${camel}",
  envName: "${env}",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ${upper}_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ${camel}Schalter = kern.schalter;

/** Stempel nach dem Laden (rein); \`null\` ohne bekannte Saison. */
export function ${camel}StempelNachLaden(gameState: RegelStempelQuelle, schalter: ${pascal} = ${camel}Schalter()): ${pascal}Stempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt \`seasonState.${camel}\`. Rein und idempotent. */
export function stemple${pascal}<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function ${camel}Fuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ${pascal} {
  return kern.fuer(gameState, matchdayId);
}
`,
);

// 2) Test
neueDatei(
  `tests/${name}-stempel.test.ts`,
  `import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ${camel}Fuer, ${camel}Schalter, stemple${pascal} } from "${ALIAS}/lib/resolve/${name}";

const ENV = ["${env}", "NEXT_PUBLIC_${env}"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("${name}: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(${camel}Schalter()).toBe("neu");
    process.env.${env} = "alt";
    expect(${camel}Schalter()).toBe("alt");
    process.env.${env} = "irgendwas";
    expect(${camel}Schalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stemple${pascal}(spielstand());
    expect(gs.seasonState.${camel}).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stemple${pascal}(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stemple${pascal}(spielstand(["md-1"]));
    expect(${camel}Fuer(gs, "md-1")).toBe("alt");
    expect(${camel}Fuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stemple${pascal}(spielstand());
    process.env.${env} = "alt";
    const mitRueckweg = stemple${pascal}({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(${camel}Fuer(mitRueckweg, "md-1")).toBe("neu");
    expect(${camel}Fuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stemple${pascal}(gs)).toBe(gs);
  });
});
`,
);

// 3) SeasonState-Feld
fuegeNachLetzter(
  "lib/data/olyDataTypes.ts",
  /^  hockeyTorwart\?: \{ seasonId: string;/,
  `  /** ${upper} (${heute}, lib/resolve/${name}.ts): Wechselliste der laufenden Saison. */\n  ${camel}?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;`,
  `  ${camel}?: {`,
);

// 4) Umgebung
const buildArgKommentar = `${name}: derselbe Weg, ohne eigenen Wert gilt der Server-Schalter ${env}. Leer = neue Regel.`;
if (mitBuildArg) {
  fuegeNachLetzter("Dockerfile", /^ENV NEXT_PUBLIC_OLY_/, `# ${name} (lib/resolve/${name}.ts): leer = neue Regel, "alt" = Rueckweg.\nARG NEXT_PUBLIC_${env}=""\nENV NEXT_PUBLIC_${env}=$NEXT_PUBLIC_${env}`, `ARG NEXT_PUBLIC_${env}=`);
  fuegeNachLetzter(".github/workflows/oly-image.yml", /^\s+NEXT_PUBLIC_OLY_[A-Z0-9_]+=\$\{\{ vars\./, `            NEXT_PUBLIC_${env}=\${{ vars.${env} }}`, `NEXT_PUBLIC_${env}=`);
  fuegeNachLetzter(
    "deploy/hetzner/docker-compose.yml",
    /^        NEXT_PUBLIC_OLY_[A-Z0-9_]+:/,
    `        # ${buildArgKommentar}\n        NEXT_PUBLIC_${env}: \${NEXT_PUBLIC_${env}:-\${${env}:-}}`,
    `NEXT_PUBLIC_${env}:`,
  );
}
fuegeNachLetzter(
  "deploy/hetzner/docker-compose.yml",
  /^      OLY_[A-Z0-9_]+: \$\{OLY_[A-Z0-9_]+:-\}/,
  `      # ${name} (lib/resolve/${name}.ts): leer = neue Regel, "alt" = Rueckweg ab dem naechsten gewerteten Spieltag.\n      ${env}: \${${env}:-}`,
  `      ${env}: \${${env}:-}`,
);
{
  const p = "deploy/hetzner/.env.example";
  const s = lies(p);
  if (new RegExp(`^${env}=`, "m").test(s)) log.push(`uebersprungen (steht schon): ${p}`);
  else {
    schreibe(p, `${s.replace(/\n*$/, "\n")}# ${name} (lib/resolve/${name}.ts): leer = neue Regel, "alt" = Rueckweg ab dem naechsten gewerteten Spieltag${mitBuildArg ? "; wie die anderen Regeln wird der Wert an Container UND Browser gereicht, nach einer Aenderung neu BAUEN" : ""}.\n${env}=\n`);
    log.push(`${trocken ? "wuerde ergaenzen" : "ergaenzt"}: ${p} (Dateiende)`);
  }
}

// 5) Checkliste
function zeile(p, muster) {
  if (!existsSync(join(ROOT, p))) return `${p}`;
  const z = lies(p).split("\n");
  const i = z.findIndex((l) => muster.test(l));
  return i >= 0 ? `${p}:${i + 1}` : `${p} (Anker nicht gefunden)`;
}
const liste = [
  [zeile("lib/game/neues-spiel-regelstand.ts", /stempleHockeyTorwart\(/), `Import und stemple${pascal}(...) in die Kette beim NEUEN SPIEL einhaengen (ab Saison 1)`],
  [zeile("lib/persistence/save-repository.ts", /const gameStateWithoutBaseline = /), `Import und stemple${pascal}(...) in die Lade-Migration einhaengen`],
  [zeile("lib/resolve/legacy-matchday-result-apply-service.ts", /const gameStateMitLinien = /), `Import und stemple${pascal}(...) beim SAISONWECHSEL / nach dem Spieltag einhaengen`],
  [zeile("scripts/pruefe-saisonwechsel-stempel.ts", /z\("hockeyTorwart"/), `Zeile z("${camel}", "${camel}", ${camel}Fuer(gs, md)) ergaenzen und \`npx tsx scripts/pruefe-saisonwechsel-stempel.ts\` laufen lassen`],
];
if (mitUmschlag) {
  liste.push(
    [zeile("lib/resolve/climbing-format.ts", /Parameters<typeof hockeyTorwartFuer>/), `Parameters<typeof ${camel}Fuer>[0] in die Signatur von arenaFormatByDisciplineId aufnehmen`],
    [zeile("lib/resolve/climbing-format.ts", /function arenaFormatOhneModus/), `Umschlag-Feld je Disziplin (und im Zweig "alle") eintragen, plus Typ ArenaFormatByDisciplineId`],
    [zeile("lib/battle/arena-eingabe-hash.ts", /hockeyTorwart: hockeyTorwartFuer/), `Eintrag im Eingabe-Hash, nur fuer die betroffene Disziplin (andere behalten ihren Hash)`],
    [zeile("public/mockups/battle-mode.engine.js", /formatByDisciplineId/), `Motor liest das Umschlag-Feld (Host, Chromium-Runner und Node-Motor); danach Fingerabdruck pruefen`],
    [zeile("tests/arena-node-runner-paritaet.test.ts", /formatByDisciplineId/), `Paritaetstest: Umschlag mit toMatchObject auf das neue Feld pruefen, nicht ganzes Objekt mit toEqual`],
  );
}
liste.push(
  [zeile("data/generated/disziplin-abnahme.json", /rhoJeSpiel/), `bei Wertungsaenderung: rhoJeSpiel der Disziplin neu messen (scripts/miss-alle-disziplinen.mjs --node) und eintragen`],
  [zeile("lib/foundation/battle-arena/arena-hud-erlebnis.ts", /HUD_RANGTREUE_JE_SPIEL: /), `bei geaendertem rho: HUD_RANGTREUE_JE_SPIEL angleichen (gezeigt = gemessen)`],
  [zeile("scripts/pruefe-wertung-fingerabdruck.mjs", /GESAMT/), `bewegt die Regel die Wertung: alte Regel als eigene Zeilen AUSSERHALB von GESAMT, neue Summe in CLAUDE.md/Doku`],
);

console.log(`${trocken ? "TROCKENLAUF -- nichts geschrieben.\n" : ""}Regel "${name}" (Stempel seasonState.${camel}, Umgebung ${env}${mitBuildArg ? ", mit Build-Arg" : ""}${mitUmschlag ? ", mit Umschlag" : ""})\n`);
console.log("Automatisch:");
for (const l of log) console.log(`  - ${l}`);
console.log("\nCheckliste der Handstellen (Datei:Zeile des Ankers):");
for (const [stelle, was] of liste) console.log(`  [ ] ${stelle}\n      ${was}`);
console.log(`\nDanach: npx vitest run --pool=forks --maxWorkers=2 tests/${name}-stempel.test.ts und npx tsc --noEmit -p tsconfig.next.json`);
