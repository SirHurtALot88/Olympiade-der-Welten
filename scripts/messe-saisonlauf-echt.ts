/**
 * MESSWEG FÜR ECHTE SAISONLÄUFE (21.12.): ein NEUES Battle-Spiel mit dem ECHTEN Startdraft (`kickoffLeagueSetupDraft`, kein Admin-Runner-Draft),
 * danach Saisons über dieselben Wege wie in der App: Spieltag buchen (`runLocalMatchdayAutoRun` + `executeMatchdayAdvance`), KI-Fenster zur
 * Saisonmitte (läuft im Hintergrund, wird abgewartet), Saisonabschluss, Übergangskette, Verlängern, `applyPreSeasonNextSeasonSetup` und der
 * KI-Saisonstart-Kauflauf der Folgesaison. Dort kaufen, verkaufen und verhandeln die KI-Teams wirklich.
 *
 * WARUM NICHT DER ADMIN-RUNNER (`lib/admin/season-simulation-runner.ts`): er überspringt die KI-Märkte (`runMarketPhase` meldet „übersprungen“, solange
 * `fullChurnStress` aus ist), nutzt die Leichtbau-Transition und füllt Kader mit eigenen Schnellkäufen. Messungen damit zeigen keine KI-Käufe.
 *
 * STANDARDTEST (Chris, 21.12.): `--saisons 1`, eine Saison bis zum Start von Saison 2. Am Ende entsteht `bericht.md` (Ampel oben) und `bericht.json` aus allen Kontrollpunkten
 * (Kasse, Vermögen, Gehalt zu fest, Kader, Marktwert, Entwicklung nach Quelle, Gebäude, Transfers je Gebiet): `scripts/saisonlauf-bericht.ts`.
 *
 * KONTROLLPUNKTE (je eine JSON- und eine MD-Datei im Ausgabeordner): `01-nach-draft`, je Saison `nach-mitte-sN`, `saisonende-sN` (nach dem Saisonabschluss, vor der
 * Kette) und `saisonstart-sN+1` (nach Setup und KI-Kauflauf). Inhalt: Stempel, Draft-Echtheit, Kader/Gehalt/Kasse/Stars je Liga, Stärke-Verhältnis
 * der vier Auslandsgebiete zu unseren Teams, Welt-Schnitt der zwölf Attribute, Top 10, Verhandlungszähler, Transfers seit dem letzten Punkt, Gebäude.
 *
 * Aufruf (immer eine Wegwerf-Datenbank, nie ein echter Spielstand):
 *   OLY_LIGA_FORMAT=40 OLY_APP_SQLITE_PATH=/tmp/saisonlauf.sqlite npx tsx scripts/messe-saisonlauf-echt.ts [--saisons 1] [--ordner outputs/saisonlauf]
 *   Weiter an einem vorhandenen Lauf: `--save <saveId>` (überspringt Anlegen und Draft, Kontrollpunkt 01 entfällt).
 *   `--staende <ordner>` legt an fünf Punkten eine gepackte Kopie des Spielstands ab (`1-nach-draft`, `2-mitte-s1`, `3-ende-s1`, `4-start-s2`, `5-mitte-s2`, je `.sqlite.gz`, dazu `meta.json`);
 *   Auswertung: `scripts/test-22-12/auswertung.ts`. `--draft-saat <text>` legt Save-Id und damit den Startdraft fest (gleiche Saat = gleicher Draft).
 *   `--nur-draft` legt an, drafted, schreibt Punkt 01 und endet. `--mess-modus manager` statt battle.
 *   `<ordner>/tagescheck.jsonl`: nach jedem gebuchten Spieltag und Kontrollpunkt je Auffaelligkeit eine Zeile (Kasse unter 0, Kader unter 11, Spieler in zwei
 *   Klubs, gescheiterte Gebote, Warnungen, Ausnahme beim Abbruch), dazu je Pruefung eine Zeile `geprueft`.
 *   `--pp-log <Datei>`: Rohwerte jeder PP-Buchung mitschreiben (waehrend des Laufs in /tmp, nach jedem Spieltag nach <Datei> kopiert; `lib/resolve/pp-skala.ts`).
 * Der Spieltag braucht den Arena-Vorlauf mit Chromium: in der Cloud `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` setzen (der Playwright des Projekts sucht sonst ein anderes Build).
 * Ohne `OLY_LIGA_FORMAT` setzt das Skript 40 (Server-Standard); `OLY_AUTO_EXPORT_SAVES/PUSH` stehen auf 0. Teure Mehrsaison-Läufe nur nach Chris' Ja.
 * Regel: `docs/regeln/messweg-saisonlauf.md`.
 */
import { mindestkaderAusnahmeFaelle } from "@/lib/resolve/mindestkader-ausnahme";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_LIGA_FORMAT ??= "40";
process.env.OLY_AUTO_EXPORT_SAVES = "0";
process.env.OLY_AUTO_EXPORT_PUSH = "0";
process.env.OLY_APP_SQLITE_PATH ??= `/tmp/saisonlauf-${Date.now()}.sqlite`;

import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import zlib from "node:zlib";

import Database from "better-sqlite3";

import type { GameState } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { alterSaisonFuer } from "@/lib/training/entwicklung-alter-tag";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

const args = process.argv.slice(2);
const opt = (name: string, fallback: string | null = null): string | null => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};

const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const STEMPEL = [
  "draftGeld", "auslandKader", "geldGebiet", "lohnGebiet", "auslandGeld", "auslandReichtum", "auslandNiveau", "ligageld", "gehaltsModell", "gehaltsMarkt",
  "lohnKlassen", "lohnUnten", "transferMitte", "transferWechsel", "angebotVorgang", "verhandlungSpielraum", "kiVormerken", "kaeuferGebot", "kaeuferVerfuegbarkeit",
  "eigeneSponsoren", "sponsorOhneRang", "sponsorScheinZiel", "apronScharf", "notReserve", "abloeseModell", "abloeseRaten", "handgeldRegel", "alterRegel", "entwicklungsRegel", "marktwertModell",
  "gebaeudeUeberschuss", "weltBoerse", "kiDraftClaude", "kiDraftTabelle", "draftGeldRahmen", "draftGehaltRahmen", "karriereEnde", "schattenWelt",
  "kaufHaltbar", "gehaltPuffer", "geldVerteilung", "mehrWechsel", "laufzeitPlan", "abgabeAufloesung", "aufloesungOhneMarktwert", "vertragsendeOhneGeld", "attributSkala", "scoutDuell", "vkWeg", "kiAngebote", "vorstandRegler", "kaderTraining", "kaderSymmetrie", "wachstumsBremse", "mindestkaderAusnahme", "ersatzDeckel", "kiNotkader", "kaderSicherung", "verhandlungGeduld", "kiGebote", "kiKaeufer", "verhandlungInteressen", "verhandlungKlauseln", "verhandlungSpieler", "abloeseRaten", "vorvertrag", "auslandDirektkauf", "kiDirektAusland",
  "saisonKredit", "tvGeldSpieltag", "abgangsRegeln", "marktwertAufschlag", "marktwertNebel", "gebaeudeArten", "vorstandGehaltBasis", "auslandGehaltWelt", "handgeldNurFrei",
] as const;

type Zeile = Record<string, unknown>;
let tagesMelder: ((zeile: Zeile) => void) | null = null;
const r1 = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const nachZahl = <K extends string>(liste: Array<{ [k in K]?: string | null }>, key: K) => {
  const m: Record<string, number> = {};
  for (const e of liste) m[String(e[key] ?? "?")] = (m[String(e[key] ?? "?")] ?? 0) + 1;
  return m;
};

type Historie = Array<{ grund?: string | null; fromTeamId?: string | null; toTeamId?: string | null; source?: string | null; transferType?: string | null; fee?: number | null; salary?: number | null; playerId?: string }>;

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { kickoffLeagueSetupDraft } = await import("@/lib/game/league-setup-draft-service");
  const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
  const { chooseSponsorOfferForAiTeams } = await import("@/lib/sponsor/sponsor-offer-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { festeEinnahmenFuer } = await import("@/lib/finance/gehalt-nach-einnahmen");
  const { buildAiLegacyLineupPreviewWithModifiers } = await import("@/lib/ai/ai-legacy-lineup-batch-apply-service");
  const { loadLocalLegacyLineupContext, saveLocalLegacyLineupDraft } = await import("@/lib/lineups/legacy-lineup-local-service");
  const { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } = await import("@/lib/season/matchday-auto-run-service");
  const { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } = await import("@/lib/season/matchday-progress-service");
  const { SEASON_COMPLETION_CONFIRM_TOKEN, runLocalSeasonCompletion } = await import("@/lib/season/season-completion-service");
  const { advanceSeasonTransitionStep } = await import("@/lib/season/season-transition-service");
  const { isSeasonEndPhase } = await import("@/lib/season/season-transition-chain");
  const { applyPreSeasonNextSeasonSetup, buildPreSeasonWorkflowPreview } = await import("@/lib/season/preseason-workflow-service");
  const { applySeasonEndContractTickMitVerkaufsabsicht } = await import("@/lib/contracts/ki-verkaufsabsicht-saisonende");
  const { starteKiSaisonstartKaufLaufImHintergrund, starteKiMittelFensterLaufImHintergrund } = await import("@/lib/ai/ai-preseason-background-service");
  const { istMittelFensterOffen } = await import("@/lib/market/transfer-mitte-fenster");
  const { gebuchteTageVon, referenzQuellenFuerSpieler } = await import("@/lib/training/zuwachs-quellen-spieler");
  const bericht = await import("./saisonlauf-bericht");

  const persistence: PersistenceService = createPersistenceService();
  const ordner = path.resolve(opt("ordner", "outputs/saisonlauf")!);
  fs.mkdirSync(ordner, { recursive: true });
  const saisonen = Number(opt("saisons", "1"));
  const t00 = Date.now();
  const sek = (t0: number) => r1((Date.now() - t0) / 1000);
  const laufzeiten: Zeile[] = [];
  let nummer = fs.readdirSync(ordner).filter((f) => /^\d\d-.*\.json$/.test(f)).length;
  let historieStand = 0;
  let vorherOrt: Map<string, string> | null = null;
  // Bericht (`scripts/saisonlauf-bericht.ts`): je Kontrollpunkt eine Momentaufnahme, am Ende bericht.json und bericht.md.
  const punkte: Array<import("./saisonlauf-bericht").Punkt> = [];
  const verfolger = new bericht.EntwicklungsVerfolger();
  const hilfen: import("./saisonlauf-bericht").Lesehilfen = {
    ligaVon: (g, teamId) => getLeagueOf(g, teamId) as "liga1" | "liga2" | null,
    festeEinnahmen: (g, teamId) => festeEinnahmenFuer(g, teamId),
  };

  // STÄNDE (`--staende`): saubere Kopie über sqlite `backup` (samt WAL), dann gzip. Der Zielordner darf ein Netzlaufwerk sein, gearbeitet wird in /tmp.
  const staendeOrdner = opt("staende") ? path.resolve(opt("staende")!) : null;
  // Die Buchungen der Auslandsklubs stehen in keinem Spielstand (`kontobuch.ts`): mitschreiben und neben den Staenden ablegen (`auslandsbuch.json`, je Stand die Zahl der Buchungen bis dahin).
  const { neuesKontobuch, zeichneKontobuchAuf } = await import("@/lib/schatten/kontobuch");
  const buch = neuesKontobuch();
  const buchDatei = staendeOrdner ? path.join(staendeOrdner, "auslandsbuch.json") : null;
  let buchBis: Record<string, number> = {};
  if (buchDatei && opt("save") && fs.existsSync(buchDatei)) {
    const alt = JSON.parse(fs.readFileSync(buchDatei, "utf8")) as { bis: Record<string, number>; buchungen: typeof buch.buchungen };
    buchBis = alt.bis;
    buch.buchungen.push(...alt.buchungen);
  }
  if (staendeOrdner) zeichneKontobuchAuf(buch);
  async function sichereStand(name: string, saveId: string) {
    // Der erste Stand gilt: nach einem Fortsetzen meldet ein spaeterer Spieltag das Fenster noch einmal als fertig und darf den Stand nicht ueberschreiben.
    if (!staendeOrdner || fs.existsSync(path.join(staendeOrdner, `${name}.sqlite.gz`))) return;
    const t0 = Date.now();
    fs.mkdirSync(staendeOrdner, { recursive: true });
    const tmp = path.join(os.tmpdir(), `stand-${process.pid}-${name}.sqlite`);
    const db = new Database(process.env.OLY_APP_SQLITE_PATH!);
    try {
      await db.backup(tmp);
    } finally {
      db.close();
    }
    const ziel = path.join(staendeOrdner, `${name}.sqlite.gz`);
    await pipeline(fs.createReadStream(tmp), zlib.createGzip(), fs.createWriteStream(`${tmp}.gz`));
    fs.copyFileSync(`${tmp}.gz`, `${ziel}.teil`);
    fs.renameSync(`${ziel}.teil`, ziel);
    fs.rmSync(tmp, { force: true });
    fs.rmSync(`${tmp}.gz`, { force: true });
    if (buchDatei) {
      // Nach einem Fortsetzen fehlen die Buchungen seit dem letzten Stand: dann traegt die Auswertung sie im ausgewiesenen Rest.
      buchBis[name] = buch.buchungen.length;
      fs.writeFileSync(buchDatei, JSON.stringify({ bis: buchBis, buchungen: buch.buchungen }));
    }
    const metaDatei = path.join(staendeOrdner, "meta.json");
    const meta = fs.existsSync(metaDatei) ? (JSON.parse(fs.readFileSync(metaDatei, "utf8")) as { staende?: Record<string, unknown> }) : {};
    let commit: string | null = null;
    try {
      commit = execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
    } catch {}
    fs.writeFileSync(metaDatei, JSON.stringify({ ...meta, saveId, commit, faktorMuster: process.env.OLY_LONG_RUN_SALARY_FACTOR_PATTERN ?? null, draftSaat: opt("draft-saat"), staende: { ...(meta.staende ?? {}), [name]: new Date().toISOString() } }, null, 1));
    console.log(`STAND ${name}: ${ziel} (${sek(t0)} s)`);
  }

  // TAGESCHECK: kleine Zeilen je Auffaelligkeit, die die Auswertung zur Fehlerliste verdichtet. Nur lesen, aendert nichts am Spiel.
  const tagesDatei = path.join(ordner, "tagescheck.jsonl");
  const gemeldet = new Set<string>();
  const meldeZeile = (zeile: Zeile) => fs.appendFileSync(tagesDatei, `${JSON.stringify(zeile)}\n`);
  tagesMelder = meldeZeile;
  function tagescheck(punkt: string, saveId: string, gebucht: string | null = null) {
    const g: GameState = persistence.getSaveById(saveId)!.gameState;
    // Nach dem Buchen zeigt der Stand schon auf den naechsten Spieltag: `gebucht` nennt den eben gewerteten.
    const matchdayId = gebucht ?? g.matchdayState?.matchdayId ?? null;
    const kopfZeile = { punkt, saison: g.season.id, spieltag: Number(/(\d+)$/.exec(matchdayId ?? "")?.[1]) || null, matchdayId };
    const kader = new Map<string, number>();
    const wo = new Map<string, string[]>();
    for (const e of g.rosters) {
      kader.set(e.teamId, (kader.get(e.teamId) ?? 0) + 1);
      wo.set(e.playerId, [...(wo.get(e.playerId) ?? []), e.teamId]);
    }
    const klubs = [
      ...g.teams.map((t) => ({ id: t.teamId, kasse: t.cash ?? 0, n: kader.get(t.teamId) ?? 0, ausland: false })),
      ...(g.schattenWelt?.teams ?? []).map((t) => ({ id: t.id, kasse: t.kasse, n: t.spieler.length, ausland: true })),
    ];
    for (const t of g.schattenWelt?.teams ?? []) for (const v of t.spieler) wo.set(v.p, [...(wo.get(v.p) ?? []), t.id]);
    // Vor dem Draft ist jeder Kader leer: erst pruefen, wenn gedraftet ist.
    for (const t of klubs) {
      if (t.kasse < -0.005) meldeZeile({ art: "kasse_unter_0", ...kopfZeile, team: t.id, ausland: t.ausland, betrag: r1(t.kasse, 2) });
      if (t.n < 11) meldeZeile({ art: "kader_unter_11", ...kopfZeile, team: t.id, ausland: t.ausland, kader: t.n });
    }
    for (const [spieler, teams] of wo) if (teams.length > 1) meldeZeile({ art: "spieler_in_zwei_klubs", ...kopfZeile, spieler, teams });
    const ss = g.seasonState;
    for (const a of ss.angebote ?? []) {
      if (a.status !== "gescheitert" || gemeldet.has(a.id)) continue;
      gemeldet.add(a.id);
      meldeZeile({ art: "gebot_gescheitert", ...kopfZeile, id: a.id, team: a.kaeuferTeamId, verkaeufer: a.verkaeuferTeamId, spieler: a.playerId, betrag: a.betrag, grund: (a as unknown as { grund?: string | null }).grund ?? "ohne Grund" });
    }
    for (const v of ss.vorvertraege ?? []) {
      if (v.status !== "gescheitert" || gemeldet.has(v.id)) continue;
      gemeldet.add(v.id);
      meldeZeile({ art: "gebot_gescheitert", ...kopfZeile, id: v.id, team: v.zielTeamId, verkaeufer: v.vonTeamId, spieler: v.playerId, betrag: v.gehalt, grund: `vorvertrag: ${v.grund ?? "ohne Grund"}` });
    }
    for (const [schluessel, lauf] of Object.entries(ss.aiPreseasonAutomationRuns ?? {})) {
      for (const text of [...(lauf.warnings ?? []), ...(lauf.blockingReasons ?? [])]) {
        // Reine Vollzugsmeldungen der KI (Kredit genommen, Kassensturz-Zaehler) sind keine Warnungen.
        if (/^(ai_loan_borrow|ai_saison_kredit|kader_sicherung|kassensturz:|ai_notkredit|ai_notverkauf)/.test(text)) continue;
        const k = `${schluessel}|${text}`;
        if (gemeldet.has(k)) continue;
        gemeldet.add(k);
        meldeZeile({ art: "warnung", ...kopfZeile, quelle: `KI-Lauf ${schluessel}`, text });
      }
    }
    meldeZeile({ art: "geprueft", ...kopfZeile, klubs: klubs.length });
  }

  // PP-ROHWERTE (`--pp-log`): je Spieltag eine eigene Rohdatei (die Buchungsstelle kennt weder Spielstand noch Spieltag), dann Kontext anhaengen und
  // Doppelte entfernen (ein Spieltag wird beim Buchen mehrfach gerechnet).
  const ppZiel = opt("pp-log") ? path.resolve(opt("pp-log")!) : null;
  const ppAlle = ppZiel ? path.join(os.tmpdir(), `pp-rohwerte-${process.pid}.jsonl`) : null;
  const ppTag = ppZiel ? path.join(os.tmpdir(), `pp-tag-${process.pid}.jsonl`) : null;
  let gitStand: string | null = null;
  try {
    gitStand = execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
  } catch {}
  if (ppZiel && ppAlle) {
    // Fortsetzen: die schon kopierten Zeilen behalten.
    if (fs.existsSync(ppZiel)) fs.copyFileSync(ppZiel, ppAlle);
    else fs.writeFileSync(ppAlle, "");
  }
  function ppBeginn() {
    if (!ppTag) return;
    fs.rmSync(ppTag, { force: true });
    process.env.OLY_PP_ROHWERT_DATEI = ppTag;
  }
  function ppEnde(saveId: string, seasonId: string, matchdayId: string) {
    if (!ppZiel || !ppAlle || !ppTag) return;
    delete process.env.OLY_PP_ROHWERT_DATEI;
    // Doppelte nur als GANZE Wiederholung einer Disziplin entfernen: gleiche Rohwerte verschiedener Spieler sind echt (Climbing kennt wenige Stufen).
    const roh = fs.existsSync(ppTag) ? fs.readFileSync(ppTag, "utf8").split("\n").filter(Boolean) : [];
    const bloecke: Array<{ kopf: string; zeilen: string[] }> = [];
    for (const z of roh) {
      const j = JSON.parse(z) as Zeile;
      const kopfText = `${j.d}|${j.k}|${j.v}`;
      if (bloecke[bloecke.length - 1]?.kopf === kopfText) bloecke[bloecke.length - 1]!.zeilen.push(z);
      else bloecke.push({ kopf: kopfText, zeilen: [z] });
    }
    const gesehen = new Set<string>();
    const zeilen: string[] = [];
    for (const block of bloecke) {
      const l = block.zeilen;
      let p = 1;
      // Kleinste Periode: derselbe Lauf direkt hintereinander (Disziplin 1 gerechnet, dann noch einmal mit Disziplin 2).
      while (p < l.length && !(l.length % p === 0 && l.every((z, i) => z === l[i % p]))) p += 1;
      const einmal = l.slice(0, p >= 8 ? p : l.length);
      const inhalt = `${block.kopf}\n${einmal.join("\n")}`;
      if (gesehen.has(inhalt)) continue;
      gesehen.add(inhalt);
      zeilen.push(...einmal);
    }
    if (!zeilen.length) meldeZeile({ art: "warnung", punkt: "pp-mitschrift", saison: seasonId, matchdayId, quelle: "Messskript", text: "keine PP-Rohwerte an diesem Spieltag" });
    fs.appendFileSync(ppAlle, zeilen.map((z) => `${JSON.stringify({ saveId, seasonId, matchdayId, git: gitStand, ...(JSON.parse(z) as Zeile) })}\n`).join(""));
    fs.mkdirSync(path.dirname(ppZiel), { recursive: true });
    fs.copyFileSync(ppAlle, ppZiel);
    fs.rmSync(ppTag, { force: true });
  }

  /** Ein Kontrollpunkt: Zahlen aus dem Spielstand lesen, als JSON und MD schreiben. */
  function kontrollpunkt(label: string, saveId: string, extra: Zeile = {}, typ: import("./saisonlauf-bericht").PunktTyp = "ende", saisonNr = 1) {
    const g: GameState = persistence.getSaveById(saveId)!.gameState;
    const ss = g.seasonState as unknown as Record<string, unknown>;
    const mw = new Map(g.players.map((p) => [p.id, p.marketValue ?? 0] as const));
    const jeTeam = new Map<string, string[]>();
    for (const e of g.rosters) jeTeam.set(e.teamId, [...(jeTeam.get(e.teamId) ?? []), e.playerId]);
    const gehalt = new Map<string, number>();
    for (const e of g.rosters) gehalt.set(e.teamId, (gehalt.get(e.teamId) ?? 0) + (e.salary ?? 0));
    const top6 = (ids: string[]) => ids.map((i) => mw.get(i) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
    const kasse = new Map(g.teams.map((t) => [t.teamId, t.cash ?? 0] as const));
    const unsere = g.teams.map((t) => {
      const ids = jeTeam.get(t.teamId) ?? [];
      const fest = festeEinnahmenFuer(g, t.teamId);
      return { teamId: t.teamId, liga: getLeagueOf(g, t.teamId) ?? "?", n: ids.length, top6: top6(ids), gehalt: gehalt.get(t.teamId) ?? 0, fest, kasse: kasse.get(t.teamId) ?? 0, stars: ids.filter((i) => (mw.get(i) ?? 0) >= 40).length, mensch: Boolean(t.humanControlled) };
    });
    const sortiert = [...unsere].sort((a, b) => b.top6 - a.top6);
    const obereHaelfte = mittel(sortiert.slice(0, Math.ceil(sortiert.length / 2)).map((u) => u.top6));
    const ligaZeile = (l: string) => {
      const t = unsere.filter((u) => u.liga === l);
      return {
        teams: t.length, kaderMittel: r1(mittel(t.map((u) => u.n))), kaderMin: Math.min(...t.map((u) => u.n)), kaderMax: Math.max(...t.map((u) => u.n)), unter12: t.filter((u) => u.n < 12).length,
        gehaltJeSpieler: r1(mittel(t.map((u) => (u.n ? u.gehalt / u.n : 0))), 2), gehaltSumme: r1(mittel(t.map((u) => u.gehalt))), festeEinnahmen: r1(mittel(t.map((u) => u.fest))),
        gehaltZuFestPct: r1((100 * mittel(t.map((u) => u.gehalt))) / Math.max(1e-9, mittel(t.map((u) => u.fest)))), kasseMittel: r1(mittel(t.map((u) => u.kasse))), kasseMin: r1(Math.min(...t.map((u) => u.kasse))),
        kasseMax: r1(Math.max(...t.map((u) => u.kasse))), imMinus: t.filter((u) => u.kasse < 0).length, starsJeKlub: r1(mittel(t.map((u) => u.stars)), 2), staerkeTop6: r1(mittel(t.map((u) => u.top6))),
      };
    };
    const sw = g.schattenWelt;
    const ort = new Map<string, string>();
    for (const e of g.rosters) ort.set(e.playerId, `OLY-${getLeagueOf(g, e.teamId) === "liga1" ? "L1" : "L2"}`);
    const ausland: Zeile[] = [];
    if (sw) {
      for (const t of sw.teams) for (const v of t.spieler) ort.set(v.p, `${t.k}-L${t.liga}`);
      for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
        for (const liga of [1, 2] as const) {
          const t = sw.teams.filter((x) => x.k === k && x.liga === liga);
          if (!t.length) continue;
          const n = t.map((x) => x.spieler.length);
          const t6 = t.map((x) => top6(x.spieler.map((v) => v.p)));
          const geh = t.map((x) => x.spieler.reduce((a, v) => a + (v.g ?? 0), 0));
          ausland.push({
            gebiet: k, liga, teams: t.length, kaderMittel: r1(mittel(n)), unter12: n.filter((x) => x < 12).length, gehaltJeSpieler: r1(mittel(t.flatMap((x) => x.spieler.map((v) => v.g ?? 0))), 2), gehaltSumme: r1(mittel(geh)),
            kasseMittel: r1(mittel(t.map((x) => x.kasse))), imMinus: t.filter((x) => x.kasse < 0).length, starsJeKlub: r1(mittel(t.map((x) => x.spieler.filter((v) => (mw.get(v.p) ?? 0) >= 40).length)), 2),
            staerkeTop6: r1(mittel(t6)), staerkeZuUns: r1(mittel(t6) / Math.max(1e-9, obereHaelfte), 2),
          });
        }
      }
    }
    const attribute: Record<string, number> = {};
    for (const a of ATTRIBUTE) {
      const w = g.players.map((p) => (p.attributeSheetStats as unknown as Record<string, number | null | undefined> | undefined)?.[a]).filter((x): x is number => typeof x === "number");
      attribute[a] = r1(mittel(w), 2);
    }
    const top10 = [...g.players].sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0)).slice(0, 10).map((p) => ({ name: p.name, mw: r1(p.marketValue ?? 0), wo: ort.get(p.id) ?? "frei", alter: (p as unknown as Zeile).age ?? (p as unknown as Zeile).alter ?? null }));
    const historie = g.transferHistory as unknown as Historie;
    const neu = historie.slice(historieStand);
    const neuEchte = g.transferHistory.slice(historieStand);
    historieStand = historie.length;
    // Entwicklung nach Quelle: gebuchte Tage seit dem letzten Punkt je Team; die Faktoren für den nächsten Abschnitt nur, solange die Saison läuft (nicht am Saisonende und nicht nach der letzten Saison).
    const entwicklung = verfolger.erfasse(g, { tageVon: gebuchteTageVon, faktoren: referenzQuellenFuerSpieler }, typ === "draft" || typ === "mitte" || (typ === "start" && saisonNr <= saisonen));
    punkte.push(bericht.liesPunkt(g, { label, typ, saisonNr, hilfen, historie: neuEchte, entwicklung }));
    const jeQuelle: Record<string, { n: number; ablöse: number }> = {};
    for (const e of neu) {
      const k = `${e.source ?? "?"}/${e.transferType ?? "?"}`;
      jeQuelle[k] ??= { n: 0, ablöse: 0 };
      jeQuelle[k]!.n += 1;
      jeQuelle[k]!.ablöse = r1(jeQuelle[k]!.ablöse + (e.fee ?? 0));
    }
    // Wechsel von Ort zu Ort seit dem letzten Kontrollpunkt (Ort = OLY-L1/L2, Auslandsgebiet mit Liga oder „frei“): zeigt auch den Handel im Ausland.
    const bewegung: Record<string, number> = {};
    const zugang: Record<string, number> = {};
    const abgang: Record<string, number> = {};
    if (vorherOrt) {
      for (const id of new Set([...vorherOrt.keys(), ...ort.keys()])) {
        const von = vorherOrt.get(id) ?? "frei";
        const nach = ort.get(id) ?? "frei";
        if (von === nach) continue;
        bewegung[`${von} → ${nach}`] = (bewegung[`${von} → ${nach}`] ?? 0) + 1;
        if (nach !== "frei") zugang[nach] = (zugang[nach] ?? 0) + 1;
        if (von !== "frei") abgang[von] = (abgang[von] ?? 0) + 1;
      }
    }
    vorherOrt = new Map(ort);
    // Unsere Transfers je Liga, Art und Grund (Grund steht seit 21.12. im Transferverlauf, `grund`).
    const jeLiga: Record<string, number> = {};
    const gruende: Record<string, number> = {};
    for (const e of neu) {
      const team = e.transferType === "sell" ? e.fromTeamId : e.toTeamId;
      const liga = getLeagueOf(g, team ?? "") ?? "?";
      jeLiga[`${e.source ?? "?"} ${e.transferType} ${liga}`] = (jeLiga[`${e.source ?? "?"} ${e.transferType} ${liga}`] ?? 0) + 1;
      if (e.grund) {
        const kurz = e.transferType === "buy" ? e.grund.split(" kader ")[0]! : e.grund;
        gruende[`${e.transferType} ${kurz}`] = (gruende[`${e.transferType} ${kurz}`] ?? 0) + 1;
      }
    }
    const fac = (ss.teamFacilities ?? {}) as Record<string, { facilities?: Record<string, { level?: number }> }>;
    const stufen = Object.values(fac).map((c) => Object.values(c.facilities ?? {}).reduce((a, f) => a + (f.level ?? 0), 0));
    const draft = ss.ligaDraft as { verlauf?: Array<{ art?: string; playerId?: string }> } | undefined;
    const angebote = (ss.angebote ?? []) as Array<{ status?: string }>;
    const ergebnis: Zeile = {
      label, zeit: new Date().toISOString(), laufzeitGesamtSek: sek(t00), saison: g.season.id, phase: g.gamePhase, spieltag: g.matchdayState?.matchdayId, teams: g.teams.length,
      stempelGesetzt: STEMPEL.filter((k) => ss[k] != null), ligaFormat: process.env.OLY_LIGA_FORMAT,
      draft: { status: ss.leagueSetupStatus ?? null, picks: (draft?.verlauf ?? []).filter((e) => e.art === "pick" && e.playerId).length, verlaufEintraege: (draft?.verlauf ?? []).length, historieQuellen: nachZahl(historie as never, "source") },
      unsereLiga1: ligaZeile("liga1"), unsereLiga2: ligaZeile("liga2"), ausland, welt: { spieler: g.players.length, attributSchnitt: attribute, mwSchnitt: r1(mittel([...mw.values()]), 2), ratingSchnitt: r1(mittel(g.players.map((p) => p.rating ?? 0)), 2) },
      top10, verhandlungsZaehler: ss.verhandlungsZaehler ?? [], angeboteNachStatus: nachZahl(angebote as never, "status"), angeboteNachGrund: nachZahl((angebote as unknown as Array<{ status?: string; grund?: string | null }>).map((a) => ({ grund: `${a.status}:${a.grund ?? "-"}` })) as never, "grund"),
      transfersSeitLetztemPunkt: { anzahl: neu.length, jeQuelle, jeLigaUndArt: jeLiga, gruende }, ortswechsel: { bewegung, zugangJeOrt: zugang, abgangJeOrt: abgang }, gebaeude: { teams: stufen.length, stufenSummeMittel: r1(mittel(stufen)), stufenSummeMax: stufen.length ? Math.max(...stufen) : 0 },
      ausnahmePruefungen: mindestkaderAusnahmeFaelle().length, ausnahmeTeams: [...new Set(mindestkaderAusnahmeFaelle().map((f) => f.teamId))].length, menschlicheTeams: unsere.filter((u) => u.mensch).map((u) => u.teamId), kleineKader: unsere.filter((u) => u.n < 12 && u.n > 0).map((u) => ({ team: u.teamId, liga: u.liga, kader: u.n, gehalt: r1(u.gehalt), fest: r1(u.fest), kasse: r1(u.kasse) })), ...extra,
    };
    nummer += 1;
    const basis = path.join(ordner, `${String(nummer).padStart(2, "0")}-${label}`);
    fs.writeFileSync(`${basis}.json`, JSON.stringify(ergebnis, null, 1));
    fs.writeFileSync(`${basis}.md`, alsMarkdown(ergebnis));
    // Je Spieler (Ort, Alter, Summe der zwoelf Attribute, Leistungs-Erwartung der Vorsaison) fuer die Auswertung nach Altersgruppe.
    fs.writeFileSync(`${basis}-spieler.json`, JSON.stringify(g.players.map((p) => {
      const st = p.attributeSheetStats as unknown as Record<string, number | null | undefined> | undefined;
      const summe = ATTRIBUTE.reduce((a, k) => a + (typeof st?.[k] === "number" ? (st![k] as number) : 0), 0);
      const le = p.leistungsErwartung as unknown as { tage?: number; jeDisziplin?: Record<string, { n: number; summe: number }> } | null | undefined;
      let n = 0, z = 0;
      for (const d of Object.values(le?.jeDisziplin ?? {})) { n += d.n; z += d.summe; }
      // Quellen der laufenden Saison (gebuchte Spieltage): Training z, positive und negative Leistung p, Abbau a, jeweils Summe ueber die Attribute.
      let tz = 0, pp = 0, pm = 0, ab = 0;
      const ver = (p.seasonTrainingAccumulator as unknown as { verlauf?: Array<{ s?: string; z?: Record<string, number>; p?: Record<string, number>; a?: Record<string, number> }> } | null | undefined)?.verlauf ?? [];
      for (const e of ver) {
        if (e.s !== "t") continue;
        for (const v of Object.values(e.z ?? {})) tz += v ?? 0;
        for (const v of Object.values(e.p ?? {})) { if ((v ?? 0) > 0) pp += v!; else pm += -(v ?? 0); }
        for (const v of Object.values(e.a ?? {})) ab += v ?? 0;
      }
      const r2 = (x: number) => Math.round(x * 100) / 100;
      return [p.id, ort.get(p.id) ?? "frei", alterVonSpieler(g, p.id), Math.round(summe * 100) / 100, le?.tage ?? 0, n, Math.round(z * 1000) / 1000, r2(tz), r2(pp), r2(pm), r2(ab), (() => { const sa = alterSaisonFuer(g, p); return sa ? [r2(sa.entfaltung), r2(sa.abbau)] : null; })()];
    })));
    tagescheck(label, saveId);
    console.log(`KONTROLLPUNKT ${label}: ${basis}.json (Kader L1 ${(ergebnis.unsereLiga1 as Zeile).kaderMittel}, Gehalt/fest L1 ${(ergebnis.unsereLiga1 as Zeile).gehaltZuFestPct} %, Transfers seit letztem Punkt ${neu.length})`);
    return ergebnis;
  }

  /** Der Gesamtbericht aus allen Kontrollpunkten dieses Aufrufs (Ampel oben, dazu JSON). */
  function schreibeBericht() {
    if (punkte.length < 2) {
      console.log("Bericht: weniger als zwei Kontrollpunkte, kein Gesamtbericht.");
      return;
    }
    const b = bericht.baueBericht(punkte, { saveId, ligaFormat: process.env.OLY_LIGA_FORMAT, saisons: saisonen, laufzeitGesamtSek: sek(t00), laufzeiten });
    fs.writeFileSync(path.join(ordner, "bericht.json"), JSON.stringify(b, null, 1));
    fs.writeFileSync(path.join(ordner, "bericht.md"), bericht.berichtAlsMarkdown(b));
    console.log(`BERICHT: ${path.join(ordner, "bericht.md")} (${b.befunde.length} Befunde, davon rot ${b.befunde.filter((x) => x.farbe === "rot").length})`);
  }

  function alsMarkdown(e: Zeile): string {
    const tab = (z: Zeile[]) => (z.length ? `| ${Object.keys(z[0]!).join(" | ")} |\n|${Object.keys(z[0]!).map(() => "---").join("|")}|\n${z.map((r) => `| ${Object.values(r).join(" | ")} |`).join("\n")}` : "(leer)");
    const eine = (z: Zeile) => tab([z]);
    const t = e.transfersSeitLetztemPunkt as { anzahl: number; jeQuelle: Record<string, { n: number; ablöse: number }>; jeLigaUndArt: Record<string, number>; gruende: Record<string, number> };
    const ow = e.ortswechsel as { bewegung: Record<string, number>; zugangJeOrt: Record<string, number>; abgangJeOrt: Record<string, number> };
    const liste = (o: Record<string, number>) => tab(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([name, anzahl]) => ({ name, anzahl })));
    return [
      `# Kontrollpunkt ${e.label}`, "",
      `Saison ${e.saison} · Phase ${e.phase} · Spieltag ${e.spieltag} · ${e.teams} Teams · OLY_LIGA_FORMAT ${e.ligaFormat} · Laufzeit gesamt ${e.laufzeitGesamtSek} s`, "",
      `Stempel gesetzt: ${(e.stempelGesetzt as string[]).join(", ") || "-"}`, "", "## Startdraft (echt?)", eine({ status: String((e.draft as Zeile).status), picks: (e.draft as Zeile).picks as number, verlaufEintraege: (e.draft as Zeile).verlaufEintraege as number }),
      `Quellen der Transferhistorie gesamt: ${JSON.stringify((e.draft as Zeile).historieQuellen)}`, "", "## Unsere Liga 1", eine(e.unsereLiga1 as Zeile), "", "## Unsere Liga 2", eine(e.unsereLiga2 as Zeile), "",
      "## Ausland (Stärke zu uns = Top-6-MW-Schnitt zur oberen Hälfte unserer Teams)", tab(e.ausland as Zeile[]), "", "## Welt-Schnitt der Attribute", eine(((e.welt as Zeile).attributSchnitt) as Zeile),
      `Spieler ${(e.welt as Zeile).spieler}, Ø MW ${(e.welt as Zeile).mwSchnitt}, Ø Rating ${(e.welt as Zeile).ratingSchnitt}`, "", "## Top 10 nach Marktwert", tab(e.top10 as Zeile[]), "",
      "## Verhandlungszähler (je Saison)", tab(e.verhandlungsZaehler as Zeile[]), `Angebote nach Status: ${JSON.stringify(e.angeboteNachStatus)}`, "",
      `## Transfers seit dem letzten Punkt: ${t.anzahl}`, tab(Object.entries(t.jeQuelle).map(([quelle, v]) => ({ quelle, anzahl: v.n, ablöseSumme: v.ablöse }))), "", "### Unsere Transfers je Quelle, Art und Liga", liste(t.jeLigaUndArt), "", "### Gründe (aus dem Transferverlauf)", liste(t.gruende), "",
      "## Ortswechsel der Spieler seit dem letzten Punkt (auch Ausland)", "Zugang je Ort", liste(ow.zugangJeOrt), "Abgang je Ort", liste(ow.abgangJeOrt), "Von → nach", liste(ow.bewegung), "", "## Gebäude", eine(e.gebaeude as Zeile), "",
      e.laufzeiten ? `## Laufzeiten\n${tab(e.laufzeiten as Zeile[])}\n` : "",
    ].join("\n");
  }

  if (!opt("save") && staendeOrdner && fs.existsSync(path.join(staendeOrdner, "1-nach-draft.sqlite.gz"))) {
    throw new Error(`In ${staendeOrdner} liegen schon Stände eines Laufs. Fortsetzen mit --save, sonst einen leeren Ordner nehmen.`);
  }

  // 1. NEUES SPIEL UND ECHTER STARTDRAFT
  let saveId = opt("save");
  if (!saveId) {
    const eingabe = { presetId: "solo_1", gameMode: opt("mess-modus", "battle") === "manager" ? "manager" : "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Saisonlauf echt" } as never;
    const vorschau = previewNewGameSetup(eingabe);
    // `--draft-saat`: die Save-Id entsteht aus Uhr und Zufall, und der Startdraft rechnet seinen Saatwert aus ihr (`<saveId>:<saison>:setup`). Nur waehrend des Anlegens beides festsetzen.
    const saat = opt("draft-saat");
    const echtNow = Date.now;
    const echtZufall = Math.random;
    if (saat) {
      let h = 2166136261;
      for (const zeichen of saat) h = Math.imul(h ^ zeichen.charCodeAt(0), 16777619) >>> 0;
      Date.now = () => 1_700_000_000_000 + (h % 1_000_000_000);
      Math.random = () => {
        h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
        return h / 4294967296;
      };
    }
    let angelegt: ReturnType<typeof applyNewGameSetup>;
    try {
      angelegt = applyNewGameSetup({ ...(eingabe as object), confirmToken: vorschau.confirmToken } as never, persistence);
    } finally {
      Date.now = echtNow;
      Math.random = echtZufall;
    }
    saveId = angelegt.save.saveId;
    console.log(`Spiel angelegt: ${saveId} (Datenbank ${process.env.OLY_APP_SQLITE_PATH}, Format ${process.env.OLY_LIGA_FORMAT})`);
    const t0 = Date.now();
    kickoffLeagueSetupDraft({ persistence, saveId, seasonId: angelegt.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[saisonlauf]" });
    let status: string | null = null;
    for (let i = 0; i < 1500; i += 1) {
      status = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
      if (status === "ready" || status === "failed") break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    console.log(`Startdraft ${status} nach ${sek(t0)} s`);
    if (status !== "ready") throw new Error(`Startdraft nicht fertig (${status})`);
    const mitSponsoren = chooseSponsorOfferForAiTeams(persistence.getSaveById(saveId)!.gameState);
    persistence.saveSingleplayerState(saveId, mitSponsoren, {} as never);
    laufzeiten.push({ schritt: "Startdraft", sek: sek(t0) });
    kontrollpunkt("nach-draft", saveId, { laufzeiten }, "draft", 1);
    await sichereStand("1-nach-draft", saveId);
    if (args.includes("--nur-draft")) return;
  } else {
    const g0 = persistence.getSaveById(saveId)!.gameState;
    historieStand = (g0.transferHistory as unknown as Historie).length;
  }

  // 2. SAISONEN
  const warteMitteFenster = async (seasonId: string) => {
    // Das Fenster startet losgelöst (dynamischer Import): erst gilt „offen, aber noch kein Datensatz“, dann „läuft“, dann „fertig“.
    const key = `${seasonId}@mitte`;
    const sicht = () => {
      const g = persistence.getSaveById(saveId!)!.gameState;
      return { offen: istMittelFensterOffen(g), lauf: (g.seasonState.aiPreseasonAutomationRuns as Record<string, { status?: string }> | undefined)?.[key] };
    };
    for (let w = 0; w < 1800; w += 1) {
      const { offen, lauf } = sicht();
      if (lauf?.status === "completed" || lauf?.status === "failed") return lauf.status;
      if (!offen && !lauf) return "kein Lauf";
      if (!lauf && w > 120) return "kein Lauf (Fenster offen, Start blieb aus)";
      await new Promise((r) => setTimeout(r, 1000));
    }
    return "Zeitüberschreitung";
  };

  // Wie ein laufendes Spiel (CF1) und wie der Admin-Runner: die KI-Teams stellen selbst auf. Ein neu angelegtes Spiel hat `aiLineupApplyEnabled` aus;
  // dann bleiben die Entwürfe der KI nach dem Fenster zur Saisonmitte veraltet und die Wertung bricht mit `missing_scores` ab.
  {
    const g0 = persistence.getSaveById(saveId)!.gameState;
    const alt = (g0.seasonState.teamControlSettings ?? {}) as Record<string, Record<string, unknown>>;
    const neu = Object.fromEntries(Object.entries(alt).map(([id, e]) => [id, e.controlMode === "ai" ? { ...e, aiLineupPreviewEnabled: true, aiLineupApplyEnabled: true } : e]));
    persistence.saveSingleplayerState(saveId, { ...g0, seasonState: { ...g0.seasonState, teamControlSettings: neu as never } }, {} as never);
  }

  // FORTSETZEN MITTEN IM FENSTER: brach der Lauf waehrend des KI-Fensters zur Saisonmitte ab, wuerde der naechste gebuchte Spieltag das Fenster still ueberspringen. Deshalb hier nachholen.
  if (opt("save")) {
    const g0 = persistence.getSaveById(saveId)!.gameState;
    if (istMittelFensterOffen(g0)) {
      const seasonId = g0.season.id;
      const key = `${seasonId}@mitte`;
      const laeufe = { ...((g0.seasonState.aiPreseasonAutomationRuns ?? {}) as Record<string, { status?: string }>) };
      if (laeufe[key]?.status !== "completed") {
        delete laeufe[key]; // Rest des abgebrochenen Prozesses: sonst gilt der Lauf als noch unterwegs und startet nicht.
        persistence.saveSingleplayerState(saveId, { ...g0, seasonState: { ...g0.seasonState, aiPreseasonAutomationRuns: laeufe as never } }, {} as never);
        const nachholen = starteKiMittelFensterLaufImHintergrund({ saveId, logPrefix: "[saisonlauf]", persistence });
        await nachholen.promise;
        console.log(`Fenster Saisonmitte nachgeholt: ${nachholen.grund}`);
      }
      const st = await warteMitteFenster(seasonId);
      const nr = seasonId === "season-1" ? 1 : 2;
      kontrollpunkt(`nach-mitte-s${nr}`, saveId, { laufzeiten, mitteFenster: st }, "mitte", nr);
      await sichereStand(nr === 1 ? "2-mitte-s1" : "5-mitte-s2", saveId);
    }
  }

  // `--claude`: Claude spielt fuer ausgewaehlte Klubs mit (scripts/claude-mitspieler/). `--claude-attrappe` = ohne API.
  let mitspieler: import("./claude-mitspieler/mitspieler").Mitspieler | null = null;
  if (args.includes("--claude")) {
    const { erstelleMitspieler } = await import("./claude-mitspieler/mitspieler");
    mitspieler = erstelleMitspieler({
      persistence,
      saveId: saveId!,
      ordner: path.join(ordner, "claude"),
      attrappe: args.includes("--claude-attrappe"),
      deckelUsd: Number(opt("claude-deckel-usd", "9")),
    });
    if (!opt("save") || args.includes("--claude-start")) await mitspieler.saisonstart();
    else mitspieler.nachKauflauf();
  }

  for (let s = 1; s <= saisonen; s += 1) {
    const sStart = Date.now();
    const vor = persistence.getSaveById(saveId)!.gameState;
    const seasonId = vor.season.id;
    let mitteStatus: string | null = null;
    let tage = 0;
    const tTage = Date.now();
    for (let i = 0; i < 60; i += 1) {
      const aktuell = persistence.getSaveById(saveId)!;
      if (isSeasonEndPhase(aktuell.gameState.gamePhase)) break;
      const matchdayId = aktuell.gameState.matchdayState.matchdayId;
      for (const team of aktuell.gameState.teams.filter((k) => k.humanControlled)) {
        const params = { saveId, seasonId, matchdayId, teamId: team.teamId };
        const kontext = loadLocalLegacyLineupContext(params);
        if (!kontext.ok) throw new Error(`Aufstellungskontext ${team.teamId}: ${kontext.errors.join(" | ")}`);
        const { preview, modifiers } = buildAiLegacyLineupPreviewWithModifiers(kontext.context, "sqlite");
        const gespeichert = saveLocalLegacyLineupDraft(params, preview.entries, modifiers, persistence);
        if (!gespeichert.ok && !gespeichert.errors.includes("lineup_draft_is_locked")) throw new Error(`Aufstellung ${team.teamId}: ${gespeichert.errors.join(" | ")}`);
      }
      ppBeginn();
      const lauf = await runLocalMatchdayAutoRun(
        { saveId, seasonId, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false } },
        persistence,
      );
      if (!lauf.ok) throw new Error(`Auto-Run ${matchdayId}: ${lauf.blockingReasons.join(" | ").slice(0, 300)} || ${JSON.stringify({ steps: lauf.steps, warnings: lauf.warnings }).slice(0, 1800)}`);
      const weiter = await executeMatchdayAdvance({ saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
      if (!weiter.ok || !weiter.applied) throw new Error(`Spieltagswechsel nach ${matchdayId}: ${weiter.blockingReasons.join(" | ").slice(0, 300)}`);
      ppEnde(saveId, seasonId, matchdayId);
      for (const text of lauf.warnings ?? []) meldeZeile({ art: "warnung", punkt: "spieltag", saison: seasonId, matchdayId, quelle: "Spieltag-Buchung", text: String(text) });
      tagescheck("spieltag", saveId, matchdayId);
      tage += 1;
      console.log(`Spieltag ${matchdayId} gebucht (${sek(tTage)} s seit Saisonbeginn)`);
      const tM = Date.now();
      const st = await warteMitteFenster(seasonId);
      if (mitspieler) {
        await mitspieler.nachSpieltag();
        mitspieler.berichte();
      }
      if (!st.startsWith("kein Lauf") && mitteStatus === null) {
        mitteStatus = st;
        laufzeiten.push({ schritt: `S${s} Fenster Saisonmitte (KI kauft/verkauft)`, sek: sek(tM), status: st });
        console.log(`Fenster Saisonmitte nach ${matchdayId}: ${st}, ${sek(tM)} s`);
        kontrollpunkt(`nach-mitte-s${s}`, saveId, { laufzeiten, mitteFenster: st }, "mitte", s);
        if (s === 1) await sichereStand("2-mitte-s1", saveId);
      }
    }
    laufzeiten.push({ schritt: `S${s} ${tage} Spieltage`, sek: sek(tTage) });

    const tAb = Date.now();
    const abschluss = await runLocalSeasonCompletion({ saveId, seasonId, source: "sqlite", execute: true, dryRun: false, confirmToken: SEASON_COMPLETION_CONFIRM_TOKEN }, persistence);
    if (!(abschluss.ok && abschluss.applied)) throw new Error(`Saisonabschluss: ${abschluss.blockingReasons.join(", ") || "kein Grund"}`);
    laufzeiten.push({ schritt: `S${s} Saisonabschluss`, sek: sek(tAb) });
    kontrollpunkt(`saisonende-s${s}`, saveId, { laufzeiten, mitteFenster: mitteStatus }, "ende", s);
    if (s === 1) await sichereStand("3-ende-s1", saveId);

    if (mitspieler) {
      await mitspieler.saisonende();
      mitspieler.berichte();
    }

    const tKette = Date.now();
    for (let hop = 1; hop <= 12; hop += 1) {
      const aktuell = persistence.getSaveById(saveId)!;
      const erg = await advanceSeasonTransitionStep(aktuell, persistence);
      if (!erg.applied) {
        console.log(`Kette hält an Hop ${hop}: ${erg.blockingReasons.join(", ") || "Ende"}`);
        break;
      }
    }
    // Wie die Route /api/season/preseason-workflow: erst Verlängern, dann Saisonwechsel, danach der KI-Saisonstart-Kauflauf.
    let save: PersistedSaveGame = persistence.getSaveById(saveId)!;
    let vorschau = await buildPreSeasonWorkflowPreview(save, persistence);
    const vertrag = vorschau.steps.find((x) => x.stepId === "contract_renewal");
    if (vertrag?.confirmToken) {
      const res = applySeasonEndContractTickMitVerkaufsabsicht(save, vertrag.confirmToken, persistence);
      console.log(`Verlängern: ${res.applied ? `ok (${res.renewedPlayers} verlängert, ${res.releasedPlayers} frei)` : `nicht angewandt ${res.blockingReasons.join(", ")}`}`);
    }
    mitspieler?.vorSaisonwechsel();
    save = persistence.getSaveById(saveId)!;
    vorschau = await buildPreSeasonWorkflowPreview(save, persistence);
    const setup = vorschau.steps.find((x) => x.stepId === "next_season_setup");
    const gesetzt = await applyPreSeasonNextSeasonSetup(save, setup?.confirmToken, persistence);
    if (!gesetzt.applied) throw new Error(`Saisonwechsel nicht angewandt: ${gesetzt.blockingReasons.join(", ")}`);
    laufzeiten.push({ schritt: `S${s} Kette, Verlängern, Saisonwechsel`, sek: sek(tKette) });

    if (mitspieler) await mitspieler.saisonstart();
    const tKauf = Date.now();
    const kickoff = starteKiSaisonstartKaufLaufImHintergrund({ saveId, scope: { room: null, participant: null, activeOwnerId: null }, logPrefix: "[saisonlauf]", persistence });
    let kauflauf: Zeile = { gestartet: kickoff.gestartet, grund: kickoff.grund };
    if (kickoff.promise) {
      const antwort = await kickoff.promise;
      const run = antwort?.body.run;
      kauflauf = { ...kauflauf, status: run?.status ?? antwort?.body.reason ?? null, kaeufe: run?.transferBuysApplied ?? 0, verkaeufe: (run as unknown as Zeile | undefined)?.transferSellsApplied ?? null };
    }
    laufzeiten.push({ schritt: `S${s + 1} KI-Saisonstart-Kauflauf`, sek: sek(tKauf), ...kauflauf });
    console.log(`KI-Saisonstart-Kauflauf: ${JSON.stringify(kauflauf)}`);
    mitspieler?.nachKauflauf();
    kontrollpunkt(`saisonstart-s${s + 1}`, saveId, { laufzeiten, kauflauf }, "start", s + 1);
    if (s === 1) await sichereStand("4-start-s2", saveId);
    console.log(`Saison ${s} fertig in ${sek(sStart)} s`);
  }
  // OPTION `--s2-bis-spieltag N`: nach dem Saisonwechsel noch N Spieltage der naechsten Saison spielen (Kontrollpunkte nach Spieltag 1 und N).
  const bisSpieltag = Number(args[args.indexOf("--s2-bis-spieltag") + 1] ?? 0);
  if (args.includes("--s2-bis-spieltag") && bisSpieltag > 0) {
    const vorN = persistence.getSaveById(saveId)!.gameState;
    const seasonIdN = vorN.season.id;
    let mitteGesichert = false;
    // Gezaehlt wird nach dem echten Spieltag, damit ein Fortsetzen (`--save … --saisons 0`) nicht wieder bei 1 anfaengt.
    for (let i = 0; i < bisSpieltag; i += 1) {
      const aktuell = persistence.getSaveById(saveId)!;
      const tag = aktuell.gameState.season.currentMatchday ?? 1;
      if (isSeasonEndPhase(aktuell.gameState.gamePhase) || tag > bisSpieltag) break;
      const matchdayId = aktuell.gameState.matchdayState.matchdayId;
      for (const team of aktuell.gameState.teams.filter((k) => k.humanControlled)) {
        const params = { saveId, seasonId: seasonIdN, matchdayId, teamId: team.teamId };
        const kontext = loadLocalLegacyLineupContext(params);
        if (!kontext.ok) throw new Error(`Aufstellungskontext ${team.teamId}: ${kontext.errors.join(" | ")}`);
        const { preview, modifiers } = buildAiLegacyLineupPreviewWithModifiers(kontext.context, "sqlite");
        const gespeichert = saveLocalLegacyLineupDraft(params, preview.entries, modifiers, persistence);
        if (!gespeichert.ok && !gespeichert.errors.includes("lineup_draft_is_locked")) throw new Error(`Aufstellung ${team.teamId}: ${gespeichert.errors.join(" | ")}`);
      }
      ppBeginn();
      const lauf = await runLocalMatchdayAutoRun(
        { saveId, seasonId: seasonIdN, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false } },
        persistence,
      );
      if (!lauf.ok) throw new Error(`Auto-Run ${matchdayId}: ${lauf.blockingReasons.join(" | ").slice(0, 300)}`);
      const weiter = await executeMatchdayAdvance({ saveId, seasonId: seasonIdN, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
      if (!weiter.ok || !weiter.applied) throw new Error(`Spieltagswechsel nach ${matchdayId}: ${weiter.blockingReasons.join(" | ").slice(0, 300)}`);
      ppEnde(saveId, seasonIdN, matchdayId);
      for (const text of lauf.warnings ?? []) meldeZeile({ art: "warnung", punkt: "spieltag", saison: seasonIdN, matchdayId, quelle: "Spieltag-Buchung", text: String(text) });
      tagescheck("spieltag", saveId, matchdayId);
      console.log(`S2 Spieltag ${tag}/${bisSpieltag} (${matchdayId}) gebucht`);
      const st = await warteMitteFenster(seasonIdN);
      if (mitspieler) {
        await mitspieler.nachSpieltag();
        mitspieler.berichte();
      }
      if (!st.startsWith("kein Lauf") && !mitteGesichert) {
        mitteGesichert = true;
        console.log(`Fenster Saisonmitte S2 nach ${matchdayId}: ${st}`);
        kontrollpunkt("nach-mitte-s2", saveId, { laufzeiten, mitteFenster: st }, "mitte", 2);
        await sichereStand("5-mitte-s2", saveId);
      }
      if (tag === 1 || tag === bisSpieltag) kontrollpunkt(`s2-spieltag-${tag}`, saveId, { laufzeiten }, "mitte", saisonen + 1);
    }
  }
  console.log(`FERTIG nach ${sek(t00)} s. Ausgabe: ${ordner}`);
  fs.writeFileSync(path.join(ordner, "laufzeiten.json"), JSON.stringify(laufzeiten, null, 1));
  schreibeBericht();
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    tagesMelder?.({ art: "ausnahme", text: String((e as Error)?.message ?? e).slice(0, 600) });
    console.error(e);
    process.exit(1);
  });
