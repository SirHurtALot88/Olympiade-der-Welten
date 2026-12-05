/**
 * AUTOMATISCHE FEHLERMELDUNGEN LESEN — nach Haeufigkeit gruppiert (Audit-Punkt 23).
 *
 *     npx tsx scripts/lies-fehlermeldungen.ts [--tage 7] [--alle] [--lokal]
 *
 * Holt die Meldungen vom Branch `bug-reports` und zeigt die Auto-Meldungen
 * (`quelle: "auto-browser" | "auto-server"`) gruppiert nach Fehler-Schluessel, haeufigste zuerst.
 * `--alle` nimmt auch die Flagge-Meldungen von Hand dazu (dann steht dort `flagge`).
 * `--lokal` liest `data/bug-reports/` statt des Branches.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

type Meldung = {
  reportId?: string;
  createdAt?: string;
  note?: string | null;
  quelle?: string | null;
  fehler?: { message?: string; stack?: string | null; schluessel?: string; art?: string; route?: string | null } | null;
  page?: { path?: string | null; view?: string | null } | null;
  game?: { saveId?: string | null; seasonId?: string | null; currentMatchday?: number | null } | null;
  reporter?: { username?: string | null } | null;
};

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
}

function ladeVomBranch(): Meldung[] {
  git(["fetch", "origin", "bug-reports"]);
  const dateien = git(["ls-tree", "-r", "--name-only", "origin/bug-reports"])
    .split("\n")
    .filter((name) => /data\/bug-reports\/bug-[^/]+\.json$/.test(name));
  return dateien.flatMap((datei) => {
    try {
      return [JSON.parse(git(["show", `origin/bug-reports:${datei}`])) as Meldung];
    } catch {
      return [];
    }
  });
}

function ladeLokal(): Meldung[] {
  const ordner = path.join(process.cwd(), "data", "bug-reports");
  if (!fs.existsSync(ordner)) return [];
  return fs
    .readdirSync(ordner)
    .filter((name) => name.startsWith("bug-") && name.endsWith(".json"))
    .flatMap((name) => {
      try {
        return [JSON.parse(fs.readFileSync(path.join(ordner, name), "utf8")) as Meldung];
      } catch {
        return [];
      }
    });
}

function main() {
  const args = process.argv.slice(2);
  const tageIndex = args.indexOf("--tage");
  const tage = tageIndex >= 0 ? Number(args[tageIndex + 1]) || 7 : 7;
  const alle = args.includes("--alle");
  const seit = Date.now() - tage * 24 * 3600 * 1000;

  const meldungen = (args.includes("--lokal") ? ladeLokal() : ladeVomBranch()).filter((m) => {
    const zeit = Date.parse(m.createdAt ?? "");
    if (Number.isFinite(zeit) && zeit < seit) return false;
    return alle || m.quelle === "auto-browser" || m.quelle === "auto-server";
  });

  const gruppen = new Map<string, Meldung[]>();
  for (const m of meldungen) {
    const schluessel = m.fehler?.schluessel ?? `${m.quelle ?? "flagge"}|${(m.note ?? "").slice(0, 80)}`;
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), m]);
  }

  const sortiert = [...gruppen.entries()].sort((a, b) => b[1].length - a[1].length);
  console.log(`${meldungen.length} Meldung(en) in ${sortiert.length} Gruppe(n), letzte ${tage} Tage\n`);
  for (const [, liste] of sortiert) {
    const neueste = liste.reduce((a, b) => ((a.createdAt ?? "") >= (b.createdAt ?? "") ? a : b));
    const orte = [...new Set(liste.map((m) => m.fehler?.route ?? m.page?.view ?? m.page?.path ?? "?"))].slice(0, 4);
    console.log(`${String(liste.length).padStart(4)}x  [${neueste.quelle ?? "flagge"}]  ${(neueste.fehler?.message ?? neueste.note ?? "").slice(0, 140)}`);
    console.log(`       zuletzt ${neueste.createdAt ?? "?"}  an: ${orte.join(", ")}  Beispiel: ${neueste.reportId ?? "?"}`);
    const ersteZeile = (neueste.fehler?.stack ?? "").split("\n").find((z) => /^\s*at\s|@.+:\d+/.test(z));
    if (ersteZeile) console.log(`       ${ersteZeile.trim().slice(0, 140)}`);
  }
}

main();
