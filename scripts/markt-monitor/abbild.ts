/**
 * Markt-Monitor am Spielstand-Abbild (19.12., Chris): ist der Transfermarkt gesund? Rechnet am echten Stand, ohne Messlauf.
 *
 *   npx tsx scripts/markt-monitor/abbild.ts --abbild /tmp/abbild.sqlite [--save CF1] [--vorher datei.json] [--sichern ordner] [--out ordner]
 *
 * Das Abbild ist eine Kopie (CLAUDE.md „Spielstände holen“), nur lesen. Ohne `--save` gilt der zuletzt gespeicherte Stand.
 * Kennzahlen und Ampeln kommen aus `kern.ts` (dieselben wie im Modell, `modell.ts`).
 * Was das Abbild kann und was nicht:
 *   - Kader, Kasse, Horten, Gehalt÷Einnahmen sind der Stand JETZT (Einnahmen als Planungswert der KI-Kaufplanung, ohne Leistungsteil des Sponsor-Topfs).
 *   - Ereignisse (Wechsel, freie Käufe, Vermittler, Verlängerungen, Ausläufe) zählen aus der Transfer-Historie und den Vertrags-Ereignissen
 *     der LAUFENDEN Saison. Saison 1 ist Kaderaufbau (Draft, Auffüllen, Maskottchen): diese Käufe zählen nicht als Handel.
 *   - Verläufe („Kasse sinkt“) brauchen eine frühere Zeile: `--sichern ordner` legt die Zeilen ab, `--vorher datei.json` liest sie als Vergleich.
 * Zwischen Teams gibt es im heutigen Spiel noch keinen Weg (Käufe kommen vom Markt, Verkäufe gehen an den Markt); die Spalte bleibt dann 0.
 * Vermittler-Verkäufe erkennt der Monitor an Quelle oder Phase mit „vermittler“ (die Regel liegt in PR #2601 und ist noch nicht auf main).
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

import type { GameState, Player, RosterEntry, Team, TeamIdentity, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { erwarteteSpieltagBuchung } from "@/lib/finance/finanzen-je-spieltag-erwartung";
import { erwarteterSponsorFuerKaufplanung } from "@/lib/finance/sponsor-erwartung";
import { spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { getLeagueOf } from "@/lib/season/league-split";

import { markdownAmpeln, markdownBaender, markdownUrteile, markdownZeilen, monitorZeile, type Ereignisse, type LigaWahl, type MonitorZeile, type TeamStand } from "./kern";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (pfad: string, optionen: { readOnly: boolean }) => AbbildDb };
type AbbildDb = { prepare: (sql: string) => { all: (...a: string[]) => unknown[] } };

function main() {
  const abbild = arg("--abbild");
  if (!abbild) {
    console.error("Aufruf: npx tsx scripts/markt-monitor/abbild.ts --abbild /tmp/abbild.sqlite [--save Name]");
    process.exit(1);
  }
  const db = new DatabaseSync(abbild, { readOnly: true });
  const saves = db.prepare("select save_id, name, updated_at from saves order by updated_at desc").all() as Array<{ save_id: string; name: string; updated_at: string }>;
  const wunsch = arg("--save");
  const save = wunsch ? saves.find((s) => s.name === wunsch || s.save_id === wunsch) : saves[0];
  if (!save) {
    console.error(`Spielstand nicht gefunden. Vorhanden: ${saves.map((s) => s.name).join(", ")}`);
    process.exit(1);
  }
  const zeilen = <T>(tabelle: string): T[] => (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(save.save_id) as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as T);

  /** `season_states` liegt im Abbild gzip-gepackt (Byte-Block), ältere Stände als Text. */
  const seasonStateRoh = (db.prepare("select payload_json from season_states where save_id = ?").all(save.save_id)[0] as { payload_json: unknown } | undefined)?.payload_json;
  const seasonState = (typeof seasonStateRoh === "string" ? JSON.parse(seasonStateRoh) : JSON.parse(zlib.gunzipSync(Buffer.from(seasonStateRoh as Uint8Array)).toString("utf8"))) as GameState["seasonState"];

  const players = zeilen<{ player?: Player }>("players").map((h) => h.player as Player).filter(Boolean);
  const rosters = zeilen<RosterEntry>("rosters");
  const teams = zeilen<Team>("teams");
  const teamIdentities = zeilen<TeamIdentity>("team_identities");
  const disciplines = zeilen<GameState["disciplines"][number]>("disciplines");
  const season = zeilen<{ id: string; name: string; matchdayIds: string[] }>("seasons")[0]!;
  const historie = zeilen<TransferHistoryEntry>("transfer_history");
  const aktuellerSpieltag = zeilen<{ matchdayId: string }>("matchday_states")[0]?.matchdayId ?? null;
  const gewertet = aktuellerSpieltag ? Math.max(0, season.matchdayIds.indexOf(aktuellerSpieltag)) : 0;

  const gs = { scenarioMeta: { gameMode: "battle" }, season, seasonState, players, rosters, teams, teamIdentities, disciplines } as unknown as GameState;
  const saisonId = seasonState.seasonId ?? season.id;
  const kaderaufbau = /(^|-)1$/.test(saisonId); // „season-1“: Draft, Auffüllen, Maskottchen sind kein Handel

  const nSpieltage = spieltageDerSaison(gs);
  const stand: TeamStand[] = teams.map((t) => {
    const ligaWort = getLeagueOf(gs, t.teamId);
    const kader = rosters.filter((r) => r.teamId === t.teamId).length;
    const e = erwarteteSpieltagBuchung(gs, t.teamId);
    // Einnahmen wie die KI-Kaufplanung sie ansetzt: Sponsor-Topf (Vorab-Zusage), Tickets, Marketing, Medaillen, dazu Gebäude-Einnahmen.
    const einnahmen = erwarteterSponsorFuerKaufplanung(gs, t.teamId) + e.gebaeudeEinnahme * nSpieltage;
    const ausgaben = historie.filter((h) => h.seasonId === saisonId && h.transferType === "buy" && h.toTeamId === t.teamId && !(kaderaufbau && istAufbau(h))).reduce((a, h) => a + (h.fee ?? 0), 0);
    return {
      team: t.shortCode ?? t.name,
      liga: ligaWort === "liga2" ? 2 : ligaWort === "liga1" ? 1 : null,
      kader,
      kasse: t.cash,
      notkredit: t.cash < 0,
      gehalt: -e.gehalt * nSpieltage,
      einnahmen,
      kaufAusgaben: ausgaben,
    };
  });

  const hist = historie.filter((h) => h.seasonId === saisonId && !(kaderaufbau && istAufbau(h)));
  const aufbau = historie.filter((h) => h.seasonId === saisonId && kaderaufbau && istAufbau(h)).length;
  const ligaVon = new Map(stand.map((s) => [s.team, s.liga] as const));
  const teamKuerzel = new Map(teams.map((t) => [t.teamId, t.shortCode ?? t.name] as const));
  const ligaDes = (id: string | null) => (id ? (ligaVon.get(teamKuerzel.get(id) ?? "") ?? null) : null);
  const vertragsEreignisse = (seasonState.contractEvents ?? []).filter((c) => c.seasonId === saisonId);

  function ereignisse(liga: LigaWahl): Ereignisse {
    const passt = (id: string | null) => liga === "alle" || ligaDes(id) === liga;
    const kaeufe = hist.filter((h) => h.transferType === "buy" && passt(h.toTeamId));
    const zwischen = kaeufe.filter((h) => h.fromTeamId != null).length;
    const frei = kaeufe.filter((h) => h.fromTeamId == null).length;
    const verkaeufe = hist.filter((h) => h.transferType === "sell" && passt(h.fromTeamId));
    const verkaufMarkt = verkaeufe.filter((h) => h.toTeamId == null).length;
    const vermittler = verkaeufe.filter((h) => /vermittler/i.test(`${h.source ?? ""} ${h.phase ?? ""}`)).length;
    const mitTeam = vertragsEreignisse.filter((c) => passt(c.teamId));
    return {
      wechselGesamt: frei + zwischen + verkaufMarkt,
      zwischenTeams: zwischen,
      freieKaeufe: frei,
      vermittlerVerkaeufe: vermittler,
      verlaengerungen: mitTeam.filter((c) => c.eventType === "contract_renewed").length,
      ausgelaufen: mitTeam.filter((c) => c.eventType === "contract_expired" || c.eventType === "contract_expired_exit").length,
    };
  }

  const alle: MonitorZeile[] = (["alle", 1, 2] as LigaWahl[]).filter((l) => l === "alle" || stand.some((s) => s.liga === l)).map((l) => monitorZeile(1, l, stand, ereignisse(l)));

  // Vergleich mit einer früheren Zeile: wird als „Saison 0“ eingehängt, damit `markdownAmpeln` sie als Vorsaison findet.
  const vorherDatei = arg("--vorher");
  const vorher: MonitorZeile[] = vorherDatei ? (JSON.parse(fs.readFileSync(vorherDatei, "utf8")) as { zeilen: MonitorZeile[] }).zeilen.map((z) => ({ ...z, saison: 0 })) : [];
  const alleMitVorher = [...vorher, ...alle];

  const md: string[] = [];
  md.push(`# Markt-Monitor am Spielstand „${save.name}“`, "");
  md.push(`Abbild vom ${save.updated_at}, ${saisonId}, ${gewertet} von ${season.matchdayIds.length} Spieltagen gewertet, ${teams.length} Teams. Ereignisse zählen nur diese Saison${kaderaufbau ? `; Saison 1 ist Kaderaufbau, ${aufbau} Draft- und Auffüll-Käufe sind nicht mitgezählt` : ""}.`, "");
  if (!vorherDatei) md.push("Ohne `--vorher` gibt es keine Verlaufs-Ampeln (Kaderentwicklung, Kasse gegenüber Vorstand) — bei der Kasse zählt dann nur die Höhe.", "");
  md.push("## Kennzahlen", "", markdownZeilen(alle), "", "## Ampeln", "", markdownAmpeln(alleMitVorher.map((z) => ({ ...z, saison: z.saison === 0 ? 0 : 1 }))).split("\n").filter((l, i) => i < 2 || !/^\| 0 \|/.test(l)).join("\n"), "", "## Urteil", "", markdownUrteile(alleMitVorher), "", "## Zielbänder", "", markdownBaender(), "");
  const ausgabe = path.resolve(arg("--out") ?? "outputs/markt-monitor/abbild");
  fs.mkdirSync(ausgabe, { recursive: true });
  fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
  const sichern = arg("--sichern");
  if (sichern) {
    fs.mkdirSync(sichern, { recursive: true });
    fs.writeFileSync(path.join(sichern, `markt-monitor-${save.name.replace(/\W+/g, "_")}-${new Date().toISOString().slice(0, 10)}.json`), JSON.stringify({ save: save.name, saisonId, gewertet, zeilen: alle }, null, 2));
  }
  console.log(md.join("\n"));
}

function istAufbau(h: TransferHistoryEntry): boolean {
  return h.source === "ai_roster_fill" || h.source === "nula_mascot_rule_buy" || h.phase === "mascot_rule";
}

main();
