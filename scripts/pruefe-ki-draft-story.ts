/**
 * PRÜFUNG „NICHT GEPICKT“ (streng) für einen fertigen Draft-Lauf A, mit Warnsignal.
 *
 * Messwerkzeug, kein Spielteil, ändert nichts am Spiel und fasst nie den Live-Spielstand an (arbeitet auf einer KOPIE des
 * Arbeitsordners von `scripts/vergleiche-ki-draft.ts`, `lauf-a.sqlite` + `lauf-a.json`).
 *
 * Streng heißt: dieselben Quellen wie der Draft selbst (`lib/ai/organic-squad/draft-story.ts`: Eigenschaften, Unterklassen,
 * Rassen, Klassen, Größe, flache Spitze, Bildbeschreibung), nicht nur die Tags der Team-Fit-Matrix wie die Kennzahl im
 * Vergleichsbericht (die im Lauf A nur 0,03 Verstöße je Team fand).
 *
 * Einzelne Abweichungen sind kein Fehler (Chris 18.12.: „einzelne Sachen dürfen ruhig mal ausreißen, das muss nicht der perfekte
 * Spieler sein“). Maßgeblich ist das gewichtete GESAMTFIT je Team (Ø der Zusätze `storyDelta` über den Kader: Gern-Treffer heben,
 * Meiden-Treffer senken, alles gewichtet und gedeckelt). WARNUNG nur, wenn das Gesamtfit des Teams unter `FIT_WARNUNG` liegt oder
 * die Liga im Schnitt unter `FIT_WARNUNG_LIGA`. Die Einzelabweichungen (früher „Verstöße“) stehen als Info daneben, dazu die Füller
 * (in keiner Disziplin einsetzbar) und eine Spielerliste zum Nachlesen.
 *
 * Aufruf:
 *   npx tsx scripts/pruefe-ki-draft-story.ts --arbeit /tmp/kdv-nachher [--vorher /tmp/kdv-vorher] [--out bericht.md]
 * Mit `--vorher` steht daneben, was im alten Lauf bei denselben Spielern war (Vorher/Nachher der Fehlgriffe).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function arg(name: string, fallback = ""): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1]!.startsWith("--") ? process.argv[i + 1]! : fallback;
}

const ARBEIT = path.resolve(arg("arbeit", path.join(os.tmpdir(), "ki-draft-vergleich")));
const VORHER = arg("vorher");
const OUT = arg("out");
/** Ø-Zusatz je Spieler, ab dem ein Team als schlecht passend gewarnt wird (ein Gern-Treffer bringt +0,25 bis +0,5). */
const FIT_WARNUNG = -0.1;
const FIT_WARNUNG_LIGA = 0;
/** Die fünf größten Fehlgriffe aus dem Lauf-A-Bericht (Name, Team) und vier knapp dahinter. */
const FEHLGRIFFE: Array<[string, string]> = [
  ["Crusader", "P-S"],
  ["Stoneforge", "S-S"],
  ["Zephyra", "N-N"],
  ["Topfer", "R-L"],
  ["Sarah", "V-V"],
  ["Chyros", "S-C"],
  ["Amoreus", "W-L"],
  ["Die Liebenden", "R-C"],
  ["Rex", "C-C"],
  ["Lord Zedd", "T-T"],
  ["Tentacle", "T-G"],
];

type LaufJson = { picks: Array<{ teamId: string; teamName: string; playerId: string | null; name: string; mw: number; ovr: number; art: string; nr: number }>; teams: Array<{ teamId: string; teamName: string; kader: number; spieler: Array<{ playerId: string; name: string }> }> };

async function bewerte(arbeit: string) {
  const dbQuelle = path.join(arbeit, "lauf-a.sqlite");
  if (!fs.existsSync(dbQuelle)) throw new Error(`Kein lauf-a.sqlite in ${arbeit}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "story-pruefung-"));
  for (const endung of ["", "-wal", "-shm"]) if (fs.existsSync(dbQuelle + endung)) fs.copyFileSync(dbQuelle + endung, path.join(tmp, `kopie.sqlite${endung}`));
  process.env.OLY_APP_SQLITE_PATH = path.join(tmp, "kopie.sqlite");
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const sqlite = await import("@/lib/persistence/sqlite");
  const story = await import("@/lib/ai/organic-squad/draft-story");
  const lauf = JSON.parse(fs.readFileSync(path.join(arbeit, "lauf-a.json"), "utf8")) as LaufJson;
  const anlage = JSON.parse(fs.readFileSync(path.join(arbeit, "anlage.json"), "utf8")) as { saveId: string };
  const gs = createPersistenceService().getSaveById(anlage.saveId)!.gameState;
  const spielerById = new Map(gs.players.map((p) => [p.id, p]));
  const optik = story.ladeSpielerOptik();
  const teams = lauf.teams.map((t) => {
    const kontext = story.baueStoryKontext(gs, t.teamId);
    const zeilen = t.spieler.map((s) => {
      const p = spielerById.get(s.playerId)!;
      const v = story.storyVerstoss(kontext, p, optik);
      const posten = story.storyPosten(kontext, p, optik);
      return { name: s.name, playerId: s.playerId, verstoss: v.verstoss, gruende: v.gruende, summe: posten.summe, fueller: story.fuellerMalus(p) < 0 };
    });
    const fit = zeilen.length ? zeilen.reduce((a, z) => a + z.summe, 0) / zeilen.length : 0;
    return { teamId: t.teamId, name: t.teamName, kader: zeilen.length, fit, verstoesse: zeilen.filter((z) => z.verstoss).length, fueller: zeilen.filter((z) => z.fueller).length, zeilen };
  });
  sqlite.closeDatabaseForMaintenance();
  fs.rmSync(tmp, { recursive: true, force: true });
  return { teams, lauf, optikVorhanden: optik != null };
}

async function main() {
  const jetzt = await bewerte(ARBEIT);
  const vorher = VORHER ? await bewerte(path.resolve(VORHER)) : null;
  const summe = (a: typeof jetzt.teams, f: (t: (typeof jetzt.teams)[number]) => number) => a.reduce((s, t) => s + f(t), 0);
  const zeilen: string[] = [];
  zeilen.push("# Prüfung Passung zur Geschichte (Gesamtfit)", "");
  zeilen.push(`Arbeitsordner: \`${ARBEIT}\`${VORHER ? `, Vergleich mit \`${VORHER}\`` : ""}. Bildbeschreibung vorhanden: ${jetzt.optikVorhanden ? "ja" : "nein (Signal aus)"}.`, "");
  const fitØ = (a: typeof jetzt.teams) => summe(a, (t) => t.fit) / a.length;
  const ø = (a: typeof jetzt.teams) => summe(a, (t) => t.verstoesse) / a.length;
  const warnLiga = (a: typeof jetzt.teams) => fitØ(a) < FIT_WARNUNG_LIGA;
  zeilen.push(`**Gesamtfit je Team (Ø Zusatz je Spieler): ${fitØ(jetzt.teams).toFixed(2)}${warnLiga(jetzt.teams) ? "  WARNUNG: die Liga passt im Schnitt nicht zu ihren Geschichten" : ""}**${vorher ? ` (vorher ${fitØ(vorher.teams).toFixed(2)})` : ""}`);
  zeilen.push(`Einzelabweichungen je Team (Info, Ø): ${ø(jetzt.teams).toFixed(2)}${vorher ? ` (vorher ${ø(vorher.teams).toFixed(2)})` : ""}`);
  zeilen.push(`Füller (in keiner Disziplin einsetzbar): ${summe(jetzt.teams, (t) => t.fueller)}${vorher ? ` (vorher ${summe(vorher.teams, (t) => t.fueller)})` : ""}. Spieler gesamt: ${summe(jetzt.teams, (t) => t.kader)}${vorher ? ` (vorher ${summe(vorher.teams, (t) => t.kader)})` : ""}.`, "");
  zeilen.push("| Team | Kader | Gesamtfit | Einzelabweichungen (Info) | Füller | Warnung |", "|---|---|---|---|---|---|");
  for (const t of jetzt.teams.slice().sort((a, b) => a.fit - b.fit)) {
    const v = vorher?.teams.find((x) => x.teamId === t.teamId);
    const warn = t.fit < FIT_WARNUNG ? "WARNUNG" : "";
    zeilen.push(`| ${t.name} | ${t.kader}${v ? ` (${v.kader})` : ""} | ${t.fit.toFixed(2)}${v ? ` (${v.fit.toFixed(2)})` : ""} | ${t.verstoesse}${v ? ` (${v.verstoesse})` : ""} | ${t.fueller}${v ? ` (${v.fueller})` : ""} | ${warn} |`);
  }
  zeilen.push("", "Klammer = vorher.", "", "## Die Fehlgriffe vorher und nachher", "", "| Spieler | Team | vorher | nachher |", "|---|---|---|---|");
  const wo = (l: typeof jetzt | null, name: string) => {
    if (!l) return "–";
    for (const t of l.teams) {
      const z = t.zeilen.find((x) => x.name === name);
      if (z) return `bei ${t.name}${z.verstoss ? ` (Verstoß: ${z.gruende.join(", ")})` : ""}`;
    }
    return "nicht gepickt";
  };
  for (const [name, team] of FEHLGRIFFE) {
    const t = jetzt.teams.find((x) => x.teamId === team);
    zeilen.push(`| ${name} | ${t?.name ?? team} | ${wo(vorher, name)} | ${wo(jetzt, name)} |`);
  }
  zeilen.push("", "## Alle Einzelabweichungen im Lauf (Info)", "");
  for (const t of jetzt.teams) for (const z of t.zeilen.filter((x) => x.verstoss)) zeilen.push(`- ${t.name}: ${z.name} (${z.gruende.join(", ")})`);
  const text = zeilen.join("\n");
  if (OUT) fs.writeFileSync(OUT, text);
  console.log(text);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
