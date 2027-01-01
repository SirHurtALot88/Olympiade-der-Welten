/**
 * Gespraechsprotokolle aus echten Spielen (31.12.): rechnet die Team-Deathmatch-Paarungen der gebuchten Spieltage eines Spielstand-Abbilds mit dem
 * Node-Motor nach, plant das Kommentar-Gespraech (arena-engine/70-06, 70-07) und schreibt Protokolle als Text.
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite OLY_AUTO_EXPORT_SAVES=0 npx tsx scripts/kommentar-protokoll.ts <ausgabe-ordner>
 * Nur lesen: der Spielstand wird nie geschrieben. Kader, Aufstellung: heutiger Stand (nicht die gebuchte Eingabe), die Spielergebnisse koennen abweichen.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { bereiteFixturesVor } from "@/lib/battle/arena-headless-runner";
import { baueKommentarRahmen, baueKommentarWeltfakten } from "@/lib/foundation/battle-arena/kommentar-weltfakten";
import { moeglichePunkteJeEinsatz } from "@/lib/foundation/siegpunkte-je-einsatz";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { getLeagueOf } from "@/lib/season/league-split";
import { ladeSaison } from "@/lib/zeitung/lage";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const block = (datei: string, a: string, b: string) => {
  const q = readFileSync(path.join("arena-engine", datei), "utf8");
  return q.slice(q.indexOf(a), q.indexOf(b));
};
const { tgPlane } = new Function(
  block("70-06-gespraech-regie.js", "// RG-REIN-ANFANG", "// RG-REIN-ENDE") +
    block("70-07-gespraech-tdm.js", "// TG-REIN-ANFANG", "// TG-REIN-ENDE") +
    "return {tgPlane};",
)() as { tgPlane: (e: unknown) => { zeilen: Array<{ t: number; sprecher: string; stimmung: string; text: string; dauer: number; anlass: string; figur: string | null }> } };

async function main() {
  const ziel = process.argv[2] ?? "/tmp/protokolle";
  mkdirSync(ziel, { recursive: true });
  const repo = createSaveRepository();
  const aktiv = repo.listSaves().find((s) => (s as { status?: string }).status === "active") ?? repo.listSaves()[0]!;
  const gs = (repo as unknown as { getSaveById: (id: string) => { gameState: import("@/lib/data/olyDataTypes").GameState } }).getSaveById(aktiv.saveId).gameState;
  const name = (id: string) => gs.teams.find((t) => t.teamId === id)!.name;
  const tdmTage = gs.seasonState.disciplineSchedule!.filter((p) => p.discipline1?.disciplineId === "tdm" || p.discipline2?.disciplineId === "tdm");
  const gebucht = new Set((gs.seasonState.matchdayResults ?? []).map((r) => r.matchdayId));
  const spiele: Array<Record<string, unknown> & { art?: string; diff: number; text: string; eigen: boolean; datei: string }> = [];
  let spielNr = 0;
  const probe = process.env.KOMMENTAR_PROBE?.split(":");
  for (const plan of probe ? [{ matchdayId: probe[0]! }] : tdmTage) {
    const matchdayId = plan.matchdayId;
    if (!probe && !gebucht.has(matchdayId)) continue;
    const tag = gs.season.matchdayIds.indexOf(matchdayId) + 1;
    const stand = { ...gs, matchdayState: { ...gs.matchdayState, matchdayId } };
    for (const liga of [1, 2] as const) {
      const saison = ladeSaison(stand, { saveId: aktiv.saveId, liga });
      const heute = saison.tage.find((t) => t.nr === tag);
      // Probe: die vorgegebene Paarung, auch wenn sie an dem Tag nicht angesetzt ist.
      const paarungen: ReadonlyArray<{ a: string; b: string }> = probe ? [{ a: probe[1]!, b: probe[2]! }] : heute?.paarungen ?? [];
      for (const paar of paarungen) {
        const teams = [paar.a, paar.b] as const;
        if (getLeagueOf(gs, paar.a) !== (liga === 1 ? "liga1" : "liga2")) continue;
        const [fx] = bereiteFixturesVor(stand, [{ homeTeamId: paar.a, awayTeamId: paar.b, seed: `${matchdayId}-${paar.a}-${paar.b}`, matchdayId } as never], undefined, "tdm");
        const seite = await oeffneNodeSeite("public/mockups", { kader: { heim: fx!.heim, gast: fx!.gast, aufstellung: fx!.aufstellung, formatByDisciplineId: fx!.formatByDisciplineId } });
        const drehbuch = (await seite.evaluate((saat: unknown) => (window as unknown as { __arena: { tdmDrehbuch: (s: unknown) => unknown } }).__arena.tdmDrehbuch(saat), fx!.seed)) as {
          ereignisse: Array<{ art: string }>; figuren: Array<{ n: string; seite: number }>; stand: number[]; roh: number[]; sekunden: number;
        };
        seite.schliessen();
        if (!drehbuch) continue;
        const idVon = new Map([...fx!.heim, ...fx!.gast].map((p) => [(p as { n: string }).n, (p as { id: string }).id]));
        const spieler = [0, 1].map((s) => drehbuch.figuren.filter((f) => f.seite === s).map((f) => idVon.get(f.n)!).filter(Boolean)) as [string[], string[]];
        const fakten = baueKommentarWeltfakten(stand, { matchdayId, disciplineId: "tdm", teams, spieler });
        const rahmen = baueKommentarRahmen(stand, { matchdayId, teams, spieler, aufstellung: fx!.aufstellung as never, disciplineId: "tdm" });
        const eingabe = {
          drehbuch, teams: [name(paar.a), name(paar.b)], fakten, ...rahmen,
          // Nur fuer die Probe: ein frueheres Treffen vorgeben (KOMMENTAR_DUELL als JSON), wenn der Spielstand noch keines kennt.
          ...(process.env.KOMMENTAR_DUELL ? { duell: JSON.parse(process.env.KOMMENTAR_DUELL) } : {}),
          siegPunkte: moeglichePunkteJeEinsatz(stand, matchdayId, "tdm") ?? (probe ? 3 : null), spielNr: spielNr++, saat: Number(fx!.seed) >>> 0,
        };
        const { zeilen } = tgPlane(eingabe);
        const uhr = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
        const wer = { vex: "Vex", gorrak: "Gorrak", kobold: "Kobold" } as Record<string, string>;
        const kos = drehbuch.ereignisse.filter((e) => e.art === "aus") as unknown as Array<{ t: number; a: string | null; b: string }>;
        const rows = [
          ...zeilen.map((z) => ({ t: z.t, s: `${uhr(z.t)}  ${wer[z.sprecher]}${z.stimmung ? ` (${z.stimmung})` : ""}: ${z.text}` })),
          ...kos.map((k) => ({ t: k.t - 0.001, s: `${uhr(k.t)}      [Bild: ${k.a ?? "Falle"} schaltet ${k.b} aus]` })),
        ].sort((a, b) => a.t - b.t);
        const diff = Math.abs(drehbuch.roh[0]! - drehbuch.roh[1]!);
        const kopf = `${name(paar.a)} ${drehbuch.stand[0]} : ${drehbuch.stand[1]} ${name(paar.b)} (Spieltag ${tag}, Liga ${liga})\nVor dem Spieltag: ${rahmen.vorn ?? "-"}\nSätze: ${zeilen.length}, Zeichen: ${zeilen.reduce((a, z) => a + z.text.length, 0)}, davon Kobold: ${zeilen.filter((z) => z.sprecher === "kobold").length}\n`;
        const datei = `spieltag${tag}-${paar.a}-${paar.b}.txt`;
        const text = kopf + "\n" + rows.map((r) => r.s).join("\n") + "\n";
        writeFileSync(path.join(ziel, datei), text);
        writeFileSync(path.join(ziel, datei.replace(".txt", ".json")), JSON.stringify({ eingabe, zeilen, ...(process.env.KOMMENTAR_KADER ? { kader: { heim: fx!.heim, gast: fx!.gast, aufstellung: fx!.aufstellung, formatByDisciplineId: fx!.formatByDisciplineId, seedByDisciplineId: { tdm: fx!.seed } } } : {}) }, null, 1));
        const eigen = [paar.a, paar.b].includes("V-W");
        spiele.push({ datei, diff, text, eigen, stand: drehbuch.stand, vorn: rahmen.vorn, sekunden: drehbuch.sekunden });
      }
    }
  }
  console.log(spiele.map((s) => `${s.datei} diff=${s.diff} eigen=${s.eigen} | ${String(s.vorn)}`).join("\n"));
}
void main();
