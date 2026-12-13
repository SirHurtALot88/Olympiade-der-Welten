/**
 * SERVER-STAND VON AUSSEN PRUEFEN (per HTTPS, ohne SSH) — Backlog #22, Chris 05.12.:
 * kein Push-Alarm, die Projektleitung schaut hin und wieder selbst nach und notiert das Ergebnis im Chat.
 *
 *     npx tsx scripts/pruefe-server-stand.ts [--ohne-spiegel]
 *
 * Fragt `/api/health` (Status, database.ok, activeSaveId, commit, gebautAm, speicher), vergleicht den laufenden Commit
 * mit `origin/main` und zeigt danach das Spiegel-Alter (`pruefe-spiegel-frische.ts`). Endet immer mit 0.
 * `OLY_SERVER_URL` ueberschreibt die Adresse (Standard https://olympiade.duckdns.org).
 */
import { execFileSync } from "node:child_process";

const URL_BASIS = (process.env.OLY_SERVER_URL || "https://olympiade.duckdns.org").replace(/\/$/, "");
/** Ein Deploy (Image bauen, ziehen, hochfahren) braucht bis etwa 30 Minuten. */
const DEPLOY_MIN = 30;

function git(args: string[]): string | null {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

function dauer(min: number): string {
  return min >= 120 ? `${(min / 60).toFixed(1)} h` : `${Math.round(min)} min`;
}

export function vergleicheMitMain(commit: string | null | undefined): string {
  if (!commit) return "commit unbekannt (alter Build)";
  git(["fetch", "--quiet", "origin", "main"]);
  const live = git(["rev-parse", "--verify", "--quiet", `${commit}^{commit}`]);
  const main = git(["rev-parse", "origin/main"]);
  if (!main) return "origin/main nicht lesbar, kein Vergleich moeglich";
  if (!live) return `live ${commit.slice(0, 7)} ist hier unbekannt (anderer Branch oder Fetch-Luecke)`;
  if (live === main) return `live = main (${main.slice(0, 7)})`;
  const hinten = Number(git(["rev-list", "--count", `${live}..${main}`]) ?? "0");
  if (hinten === 0) return `live ${commit.slice(0, 7)} liegt vor origin/main (Fetch veraltet?)`;
  const aeltester = git(["log", "--reverse", "--format=%cI", `${live}..${main}`])?.split("\n")[0];
  const minuten = aeltester ? (Date.now() - new Date(aeltester).getTime()) / 60_000 : Number.NaN;
  const bekannt = Number.isFinite(minuten);
  const hinweis = !bekannt
    ? ""
    : minuten <= DEPLOY_MIN
      ? " (Deploy laeuft vermutlich noch, bis ca. 30 min normal)"
      : " (UEBER der Deploy-Zeit, nachsehen)";
  return `live hinkt ${hinten} Commit${hinten === 1 ? "" : "s"} / ${bekannt ? dauer(minuten) : "?"} hinter main${hinweis}`;
}

async function main() {
  console.log(`Server-Stand (${URL_BASIS}):`);
  try {
    const antwort = await fetch(`${URL_BASIS}/api/health`, { signal: AbortSignal.timeout(10_000) });
    const koerper = (await antwort.json().catch(() => ({}))) as {
      ok?: boolean;
      commit?: string | null;
      gebautAm?: string | null;
      database?: { ok?: boolean; activeSaveId?: string | null };
      arenaChromium?: string;
      speicher?: { ok?: boolean; freiGb?: number; gesamtGb?: number; freiProzent?: number; knapp?: boolean; fehler?: string };
    };
    const gut = antwort.status === 200 && koerper.ok === true && koerper.database?.ok === true;
    console.log(
      `  Health       HTTP ${antwort.status}  ok=${koerper.ok ?? "?"}  database.ok=${koerper.database?.ok ?? "?"}${gut ? "" : "  PROBLEM"}`,
    );
    console.log(`  Spielstand   activeSaveId=${koerper.database?.activeSaveId ?? "keiner"}  arenaChromium=${koerper.arenaChromium ?? "?"}`);
    console.log(`  Build        ${koerper.commit ?? "unbekannt"}${koerper.gebautAm ? `  gebaut ${koerper.gebautAm}` : ""}`);
    console.log(`  Vergleich    ${vergleicheMitMain(koerper.commit)}`);
    const sp = koerper.speicher;
    console.log(
      !sp
        ? "  Speicher     unbekannt (alter Build ohne Speicher-Anzeige)"
        : sp.ok === false
          ? `  Speicher     nicht messbar (${sp.fehler ?? "?"})`
          : `  Speicher     ${sp.freiGb} GB frei von ${sp.gesamtGb} GB (${sp.freiProzent} %)${sp.knapp ? "  KNAPP -- Chris: bash deploy/hetzner/docker-aufraeumen.sh" : ""}`,
    );
  } catch (fehler) {
    console.log(`  Health       NICHT ERREICHBAR (${fehler instanceof Error ? fehler.message : String(fehler)})`);
  }
  if (!process.argv.includes("--ohne-spiegel")) {
    try {
      process.stdout.write(
        execFileSync("npx", ["tsx", "scripts/pruefe-spiegel-frische.ts"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
          timeout: 30_000,
        }),
      );
    } catch {
      console.log("  Spiegel      nicht pruefbar");
    }
  }
}

if (process.argv[1]?.endsWith("pruefe-server-stand.ts")) void main();
