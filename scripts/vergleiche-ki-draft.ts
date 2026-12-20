/**
 * VERGLEICH KI-DRAFT: Code allein (Lauf A) gegen Code + Claude Sonnet (Lauf B), gleiche Ausgangslage.
 *
 * Nur Messwerkzeug, am Spiel aendert sich nichts, kein Stempel. Alles laeuft auf WEGWERF-SQLites in einem Arbeitsordner; der
 * echte Spielstand wird nie geoeffnet (der Pfad `OLY_APP_SQLITE_PATH` wird hier ueberschrieben, auch im oly-app-Container).
 *
 * WARUM EIN FRISCHES SPIEL: der Liga-Draft (`lib/draft/`) laeuft nur im frischen Saison-1-Aufbau (`ligaDraftAnlegenVerboten`).
 * Beide Laeufe starten deshalb aus derselben frisch angelegten 32-Team-Liga (feste saveId, Kopie derselben SQLite).
 *
 * LAUF A = der heutige Draft: `laufeKiZuege` (organische KI, Top 3 mit gewichteter Wahl `waehleKiPlatz`, Kaderplan).
 * LAUF B = dieselbe Reihenfolge und Regeln, aber jedes Team pickt ueber den Menschen-Weg (`bucheMenschPick`, gleicher Kaufweg,
 *   Festkonditionen) einen Spieler, den Claude (Standard Sonnet 5.5, `--modell` aendert es) aus der Favoritenliste des Codes (Top N, Standard 10) waehlt. Der Code
 *   bestimmt weiter, WANN ein Team aufhoert (kind != buy => fertig) und WER zur Wahl steht; Claude waehlt nur den Pick.
 *   Waehlt Claude etwas, das der Kaufweg ablehnt, rueckt der naechste der Code-Liste nach (als Fallback gezaehlt).
 *
 * Aufruf (Cloud, ohne API-Schluessel, Lauf B mit Platzhalter statt Claude):
 *   npx tsx scripts/vergleiche-ki-draft.ts --lauf a
 *   npx tsx scripts/vergleiche-ki-draft.ts --mock
 * Aufruf auf dem Server (Schluessel kommt aus ANTHROPIC_API_KEY, wird nie ausgegeben): docs/regeln/ki-draft-vergleich.md
 *
 * Phasen (je ein eigener Prozess, damit die SQLite sauber geschlossen ist): anlage, lauf-a, lauf-b, bericht.
 * Zwischenstaende liegen als JSON im Arbeitsordner; `--neu` rechnet alles neu, sonst werden fertige Phasen uebersprungen.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { schreibeXlsx, type XlsxBlatt, type XlsxZelle } from "./ki-draft-vergleich-xlsx";

// ------------------------------------------------------------------------------------------------------------------
// Aufruf
// ------------------------------------------------------------------------------------------------------------------

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1]!.startsWith("--") ? process.argv[i + 1]! : fallback;
}
const hat = (name: string) => process.argv.includes(`--${name}`);

const PHASE = arg("phase", "alle");
const LAUF = arg("lauf", "beide"); // a | b | beide
const ARBEIT = path.resolve(arg("arbeit", path.join(os.tmpdir(), "ki-draft-vergleich")));
const AUSGABE = path.resolve(arg("out", path.join(ARBEIT, "ergebnis")));
const SAVE_ID = arg("save-id", "ki-draft-vergleich");
const TOP_N = Math.max(3, Number(arg("top", "10")) || 10);
const MODELL = arg("modell", process.env.OLY_DRAFT_MODELL || "claude-sonnet-5-5");
const MOCK = hat("mock");
const OPTIK_PFAD = path.resolve(arg("optik", path.join(process.cwd(), "data/generated/spieler-optik.json")));
const OPTIK_PFLICHT = hat("optik-pflicht"); // Lauf B startet nur mit Optik-Beschreibungen
const MAX_NEUSTARTS = Number(arg("max-neustarts", "8")) || 8;
const MAX_TEAMS = Number(arg("max-picks", "0")) || 0; // nur zum Testen: Lauf B nach so vielen Picks abbrechen
// Preise je Million Token (Stand 11/2026, claude-api-Skill; Prompts bis 100K Token). Ueberschreibbar mit OLY_DRAFT_PREIS_EIN / _AUS.
const PREISE: Record<string, [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-5": [2, 10],
  "claude-sonnet-5": [2, 10],
  "claude-opus-5-5": [4, 20],
};
const PREIS_EIN = Number(process.env.OLY_DRAFT_PREIS_EIN || PREISE[MODELL]?.[0] || "2");
const PREIS_AUS = Number(process.env.OLY_DRAFT_PREIS_AUS || PREISE[MODELL]?.[1] || "10");
const API_URL = process.env.OLY_DRAFT_API_URL || "https://api.anthropic.com/v1/messages";

const BASIS_DB = path.join(ARBEIT, "basis.sqlite");
const DB_A = path.join(ARBEIT, "lauf-a.sqlite");
const DB_B = path.join(ARBEIT, "lauf-b.sqlite");
const JSON_ANLAGE = path.join(ARBEIT, "anlage.json");
const JSON_A = path.join(ARBEIT, "lauf-a.json");
const JSON_B = path.join(ARBEIT, "lauf-b.json");
const ZWISCHEN_B = path.join(ARBEIT, "lauf-b-zwischen.json");

type Protokoll = {
  nr: number;
  teamId: string;
  teamName: string;
  teamPick: number;
  art: string;
  playerId: string | null;
  name: string;
  klasse: string;
  rasse: string;
  mw: number;
  gehalt: number;
  ovr: number | null;
  staerken: string;
  /** 1-basiert in der Code-Favoritenliste dieses Picks (null = nicht in den Top N). */
  rangImCode: number | null;
  codeTop: Array<{ playerId: string; name: string; nutzen: number }>;
  quelle: "code" | "claude" | "mock" | "fallback";
  begruendung: string;
  fehler: string;
  tokensEin: number;
  tokensAus: number;
  ms: number;
};

type TeamErgebnis = {
  teamId: string;
  teamName: string;
  kader: number;
  staerke: number;
  kasse: number;
  gehaltssumme: number;
  mwSumme: number;
  /** Thema-Treffer NUR mit mindestens einem Gern-Treffer (ehrlich, 20.12.). */
  storyPrimaerAnteil: number | null;
  /** Alt: jedes Primär-Tag der Team-Fit-Matrix zählte als Treffer, auch ohne Gern-Treffer („keine Gegenstimme“); nur zum Vergleich mit älteren Läufen. */
  storyPrimaerRohAnteil?: number | null;
  /** Spieler mit Thema-Tag, aber ohne jeden Gern-Treffer („nur neutral“). */
  storyNeutralAnteil?: number | null;
  storyBevorzugtAnteil: number;
  storyVerstoesse: number;
  spieler: Array<{ playerId: string; name: string; klasse: string; rasse: string; mw: number; gehalt: number; ovr: number | null; staerken: string; story: string }>;
};

type LaufErgebnis = {
  lauf: "A" | "B";
  gestartet: string;
  dauerSek: number;
  picks: Protokoll[];
  teams: TeamErgebnis[];
  abbruch: string | null;
  api?: { modell: string; aufrufe: number; fehler: number; tokensEin: number; tokensAus: number; kostenUsd: number; mock: boolean };
  optikVorhanden: boolean;
};

// ------------------------------------------------------------------------------------------------------------------
// Orchestrierung (kein Spielcode in diesem Prozess)
// ------------------------------------------------------------------------------------------------------------------

/**
 * Kindprozesse bekommen ein kleineres Speicherlimit als der Container (dort `--max-old-space-size=3072` bei 3,7 GB RAM): mit dem
 * grossen Limit raeumt V8 spaet auf, der Prozess waechst, bis der Kernel ihn OHNE Meldung abschiesst (so endete der erste
 * Serverlauf nach 60 Picks). `--expose-gc` erlaubt das gezielte Aufraeumen in Lauf B.
 */
function kindUmgebung(): NodeJS.ProcessEnv {
  const rest = (process.env.NODE_OPTIONS ?? "").split(/\s+/).filter((t) => t && !t.startsWith("--max-old-space-size") && t !== "--expose-gc");
  return { ...process.env, NODE_OPTIONS: [...rest, `--max-old-space-size=${arg("heap-mb", "1400")}`, "--expose-gc"].join(" ") };
}

function phaseStarten(phase: string, neustarts = 0): void {
  const durchreichen = process.argv.slice(2).filter((_, i, a) => !(a[i - 1] === "--phase" || a[i] === "--phase"));
  console.log(`\n=== Phase ${phase}${neustarts ? ` (Neustart ${neustarts})` : ""} ===`);
  const ergebnis = spawnSync(process.execPath, [...process.execArgv, process.argv[1]!, ...durchreichen, "--phase", phase], {
    stdio: "inherit",
    env: kindUmgebung(),
  });
  if (ergebnis.status === 0) return;
  const signal = ergebnis.signal ? ` von Signal ${ergebnis.signal} beendet (meist Speichermangel: der Kernel hat den Prozess abgeschossen)` : "";
  console.error(`\n!!! Phase ${phase} fehlgeschlagen: Status ${ergebnis.status}${signal}${ergebnis.error ? `, ${ergebnis.error.message}` : ""}.`);
  // Status 2/3 sind absichtliche Abbrueche (kein Schluessel, API-Probeaufruf, Optik fehlt): ein Neustart hilft nicht.
  const dauerhaft = ergebnis.status === 2 || ergebnis.status === 3 || ergebnis.status === 4;
  if (phase === "lauf-b" && !dauerhaft && neustarts < MAX_NEUSTARTS) {
    console.error(`!!! Lauf B macht nach 30 Sekunden dort weiter, wo er stand (Zwischenstand ${ZWISCHEN_B}), Neustart ${neustarts + 1} von ${MAX_NEUSTARTS} …`);
    spawnSync("sleep", ["30"]);
    return phaseStarten(phase, neustarts + 1);
  }
  process.exit(ergebnis.status ?? 1);
}

/** Schutz gegen einen zweiten Start, solange der erste laeuft (doppelte Kosten, kaputte SQLite). Veraltete Sperre (Neustart des Containers) wird ignoriert. */
function sperreNehmen(): void {
  const datei = path.join(ARBEIT, "lauf.sperre");
  if (fs.existsSync(datei)) {
    const pid = Number(fs.readFileSync(datei, "utf8").trim());
    let laeuft = false;
    try {
      laeuft = pid > 0 && pid !== process.pid && fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").includes("vergleiche-ki-draft");
    } catch {
      laeuft = false;
    }
    if (laeuft) {
      console.error(`Der Vergleich laeuft schon (Prozess ${pid}). Fortschritt: tail ${path.join(ARBEIT, "lauf.log")}. Kein zweiter Start.`);
      process.exit(6);
    }
  }
  fs.writeFileSync(datei, String(process.pid));
  process.on("exit", () => fs.rmSync(datei, { force: true }));
}

async function orchestriere(): Promise<void> {
  fs.mkdirSync(ARBEIT, { recursive: true });
  sperreNehmen();
  const neu = hat("neu");
  const fertig = (datei: string) => !neu && fs.existsSync(datei);
  if (!fertig(JSON_ANLAGE)) phaseStarten("anlage");
  if ((LAUF === "a" || LAUF === "beide") && !fertig(JSON_A)) phaseStarten("lauf-a");
  if ((LAUF === "b" || LAUF === "beide") && !fertig(JSON_B)) phaseStarten("lauf-b");
  phaseStarten("bericht");
}

// ------------------------------------------------------------------------------------------------------------------
// Spiel-Module (erst in den Phasen laden, nachdem der SQLite-Pfad gesetzt ist)
// ------------------------------------------------------------------------------------------------------------------

function setzeDatenbank(pfad: string): void {
  const echt = "/app/data/persistence/oly-app.sqlite";
  if (path.resolve(pfad) === echt) throw new Error("Schutz: der Live-Spielstand wird nie angefasst.");
  process.env.OLY_APP_SQLITE_PATH = pfad;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";
}

async function ladeModule() {
  const { loadEnvConfig } = await import("@next/env");
  const vorher = { ...process.env };
  loadEnvConfig(process.cwd());
  // loadEnvConfig darf die oben gesetzten Schutz-Variablen nie ueberschreiben.
  for (const k of ["OLY_APP_SQLITE_PATH", "OLY_LIGA_DRAFT_MODUS", "OLY_AUTO_EXPORT_SAVES", "OLY_AUTO_EXPORT_PUSH"]) process.env[k] = vorher[k];
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const sqlite = await import("@/lib/persistence/sqlite");
  const dienst = await import("@/lib/draft/liga-draft-dienst");
  const ki = await import("@/lib/draft/liga-draft-ki");
  const modell = await import("@/lib/draft/liga-draft-modell");
  const strategie = await import("@/lib/foundation/team-strategy-profiles");
  const thema = await import("@/lib/ai/team-theme-composition-service");
  const gms = await import("@/lib/foundation/team-general-managers");
  const story = await import("@/lib/ai/organic-squad/draft-story");
  return { createPersistenceService, sqlite, dienst, ki, modell, strategie, thema, gms, story };
}
type Module = Awaited<ReturnType<typeof ladeModule>>;
type GS = import("@/lib/data/olyDataTypes").GameState;
type Player = import("@/lib/data/olyDataTypes").Player;

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const lc = (s: unknown) => String(s ?? "").trim().toLowerCase();

function staerkenText(gs: GS, spieler: Player, n = 4): string {
  const namen = new Map((gs.disciplines ?? []).map((d) => [d.id, d.name]));
  return Object.entries(spieler.disciplineRatings ?? {})
    .filter(([, w]) => typeof w === "number")
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([id, w]) => `${namen.get(id) ?? id} ${Math.round(w)}`)
    .join(", ");
}

// ------------------------------------------------------------------------------------------------------------------
// Optik (data/generated/spieler-optik.json, entsteht in einem anderen Thread; fehlt sie, laeuft alles ohne)
// ------------------------------------------------------------------------------------------------------------------

function ladeOptik(pfad: string = OPTIK_PFAD): Map<string, string> | null {
  if (!fs.existsSync(pfad)) return null;
  try {
    const roh = JSON.parse(fs.readFileSync(pfad, "utf8")) as unknown;
    const karte = new Map<string, string>();
    const liste = (v: unknown): string => (Array.isArray(v) ? v.filter((x) => typeof x === "string").join("/") : "");
    // Eintrag aus data/generated/spieler-optik.json (Felder wesenFrei, ruestung, waffen, ...) knapp zusammenfassen: der volle Eintrag hat ~3,5 KB je Spieler,
    // zehn Kandidaten je Pick wuerden Token und Kosten vervielfachen.
    const kompakt = (o: Record<string, unknown>): string => {
      const teile: string[] = [];
      const str = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
      if (str(o.wesenFrei)) teile.push(str(o.wesenFrei));
      const r = o.ruestung as Record<string, unknown> | undefined;
      if (r && typeof r === "object" && (str(r.art) || str(r.gewicht))) teile.push(`Rüstung ${[str(r.gewicht), str(r.art)].filter(Boolean).join(" ")}`);
      const w = Array.isArray(o.waffen) ? (o.waffen as Array<Record<string, unknown>>).map((x) => str(x?.art)).filter(Boolean) : [];
      teile.push(w.length ? `Waffen ${w.join("/")}` : "unbewaffnet");
      if (str(o.mimik)) teile.push(`Mimik ${str(o.mimik)}`);
      if (liste(o.wirkung)) teile.push(`wirkt ${liste(o.wirkung)}`);
      if (str(o.wiedererkennung)) teile.push(str(o.wiedererkennung));
      return teile.join("; ");
    };
    const text = (v: unknown): string => {
      if (typeof v === "string") return v;
      if (v && typeof v === "object") {
        const o = v as Record<string, unknown>;
        if (typeof o.wesenFrei === "string") return kompakt(o);
        for (const k of ["beschreibung", "optik", "text", "description", "kurz", "zusammenfassung"]) if (typeof o[k] === "string") return o[k] as string;
        return Object.values(o).filter((x) => typeof x === "string").join(" ");
      }
      return "";
    };
    if (Array.isArray(roh)) {
      for (const e of roh as Array<Record<string, unknown>>) {
        const id = String(e.playerId ?? e.id ?? "");
        if (id) karte.set(id, text(e));
      }
    } else if (roh && typeof roh === "object") {
      const o = roh as Record<string, unknown>;
      const eintraege = (o.spieler ?? o.players ?? o.eintraege ?? o) as Record<string, unknown>;
      for (const [id, v] of Object.entries(eintraege)) karte.set(id, text(v));
    }
    for (const [k, v] of karte) if (!v.trim()) karte.delete(k);
    return karte.size > 0 ? karte : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------------------------------------------------------
// Team-Geschichte und Kennzahlen zur Passung
// ------------------------------------------------------------------------------------------------------------------

type Geschichte = {
  teamId: string;
  name: string;
  text: string;
  bevorzugt: { rassen: string[]; klassen: string[]; eigenschaften: string[]; archetypen: string[] };
  gemieden: { rassen: string[]; klassen: string[]; eigenschaften: string[]; archetypen: string[]; hardNoGos: string[] };
};

function liste(a: unknown): string[] {
  return Array.isArray(a) ? a.map((x) => String(x)).filter(Boolean) : [];
}

function teamGeschichte(m: Module, gs: GS, teamId: string): Geschichte {
  const team = gs.teams.find((t) => t.teamId === teamId)!;
  const p = m.strategie.getTeamStrategyProfile(gs, teamId);
  const identitaet = gs.teamIdentities.find((i) => i.teamId === teamId);
  const gm = m.gms.getTeamGeneralManager(gs, teamId);
  const ziel = m.thema.getTeamThemeCompositionTarget(team);
  const bevorzugt = {
    rassen: liste(p?.preferredRaces),
    klassen: liste(p?.preferredClasses),
    eigenschaften: liste(p?.preferredTraits),
    archetypen: [...liste(p?.preferredArchetypes), ...liste(p?.secondaryArchetypes)],
  };
  const gemieden = {
    rassen: [...liste(p?.avoidedRaces), ...liste(p?.dislikedRaces)],
    klassen: [...liste(p?.avoidedClasses), ...liste(p?.dislikedClasses)],
    eigenschaften: liste(p?.dislikedTraits),
    archetypen: [...liste(p?.avoidedArchetypes), ...liste(p?.dislikedArchetypes)],
    hardNoGos: [...liste(p?.hardNoGos), ...liste(p?.lockedNoGos)],
  };
  const z: string[] = [];
  z.push(`Team: ${team.name}`);
  if (p?.strategySummary) z.push(`Story: ${p.strategySummary}`);
  if (p?.fantasyTheme || p?.loreTheme) z.push(`Thema: ${[p.fantasyTheme, p.loreTheme].filter(Boolean).join(" / ")}`);
  if (p?.buyStyle) z.push(`Kaufstil: ${p.buyStyle}`);
  if (p?.rosterStyle) z.push(`Kaderstil: ${p.rosterStyle}`);
  const neigung = (name: string, v: unknown) => (v ? `${name} ${v}` : "");
  const neigungen = [neigung("Stars", p?.prefersStars), neigung("Tiefe", p?.prefersDepth), neigung("Allrounder", p?.prefersAllrounders), neigung("Spezialisten", p?.prefersSpecialists), neigung("Ausgabelust", p?.spendAggression), neigung("Sparsamkeit", p?.saveDiscipline)].filter(Boolean);
  if (neigungen.length) z.push(`Neigungen: ${neigungen.join(", ")}`);
  if (gm) z.push(`GM-Typ: ${(gm.profile as { archetype?: string } | undefined)?.archetype ?? "?"}`);
  if (identitaet) z.push(`Teamwerte: POW ${identitaet.pow}, SPE ${identitaet.spe}, MEN ${identitaet.men}, SOC ${identitaet.soc}; Ambition ${identitaet.ambition}; Wunschkader ${identitaet.playerMin}-${identitaet.playerOpt}`);
  const zeile = (titel: string, v: string[]) => (v.length ? `${titel}: ${[...new Set(v)].join(", ")}` : "");
  for (const l of [
    zeile("Gern gepickt (Rassen)", bevorzugt.rassen),
    zeile("Gern gepickt (Klassen)", bevorzugt.klassen),
    zeile("Gern gepickt (Eigenschaften)", bevorzugt.eigenschaften),
    zeile("Gern gepickt (Archetypen)", bevorzugt.archetypen),
    zeile("Nicht gepickt (Rassen)", gemieden.rassen),
    zeile("Nicht gepickt (Klassen)", gemieden.klassen),
    zeile("Nicht gepickt (Eigenschaften)", gemieden.eigenschaften),
    zeile("Nicht gepickt (Archetypen)", gemieden.archetypen),
    zeile("Harte No-Gos", gemieden.hardNoGos),
  ])
    if (l) z.push(l);
  if (ziel) {
    z.push(
      `Team-Fit-Matrix (Themen-Ziel, ${ziel.strictness}): Zielanteil ${Math.round(ziel.targetShare * 100)} %, Mindestanteil ${Math.round(ziel.minimumShare * 100)} %; ` +
        `Primaer-Tags ${ziel.primaryThemeTags.join("/") || "-"}; Sekundaer ${ziel.secondaryThemeTags.join("/") || "-"}; Weich ${ziel.softPreferredTags.join("/") || "-"}; Meiden ${ziel.avoidTags.join("/") || "-"}`,
    );
  }
  return { teamId, name: team.name, text: z.join("\n"), bevorzugt, gemieden };
}

function storyUrteil(m: Module, gs: GS, g: Geschichte, spieler: Player): { primaer: boolean; primaerRoh: boolean; bevorzugt: boolean; verstoss: boolean; text: string } {
  const team = gs.teams.find((t) => t.teamId === g.teamId)!;
  const ziel = m.thema.getTeamThemeCompositionTarget(team);
  const tags = new Set(m.thema.derivePlayerThemeTagsCached(spieler).playerThemeTags);
  const treffer = (l: string[]) => l.filter((t) => tags.has(t)).length;
  const primaerRoh = ziel ? treffer(ziel.primaryThemeTags) > 0 : false;
  const rasse = lc(spieler.race);
  const klasse = lc(spieler.className);
  const traits = [...(spieler.traitsPositive ?? []), ...(spieler.traitsNegative ?? [])].map(lc);
  const inListe = (l: string[], w: string) => l.some((x) => lc(x) === w);
  // Gern-Treffer: Rasse/Klasse/Eigenschaft aus den Gern-Listen des Teams ODER ein Gern-Posten der Story-Regel (Unterklasse, Wesen, Waffe, Bild)
  const gernTreffer =
    inListe(g.bevorzugt.rassen, rasse) ||
    inListe(g.bevorzugt.klassen, klasse) ||
    traits.some((t) => inListe(g.bevorzugt.eigenschaften, t)) ||
    m.story.storyPosten(m.story.baueStoryKontext(gs, g.teamId), spieler, m.story.ladeSpielerOptik()).posten.some((p) => p.art === "gern");
  // Thema-Treffer zaehlt nur mit mindestens einem Gern-Treffer; ein Thema-Tag allein ist nur "neutral" (Peaches hatten 100 %, 5 von 13 ohne jeden Gern-Treffer)
  const primaer = primaerRoh && gernTreffer;
  const bevorzugt = gernTreffer;
  const verstoss =
    inListe(g.gemieden.rassen, rasse) ||
    inListe(g.gemieden.klassen, klasse) ||
    traits.some((t) => inListe(g.gemieden.eigenschaften, t)) ||
    inListe(g.gemieden.hardNoGos, rasse) ||
    inListe(g.gemieden.hardNoGos, klasse) ||
    (ziel ? treffer(ziel.avoidTags) > 0 && !primaerRoh : false);
  const teile = [primaer ? "Thema-Treffer" : "", primaerRoh && !primaer ? "nur neutral (Thema-Tag, kein Gern-Treffer)" : "", bevorzugt && !primaer ? "gern gepickt" : "", verstoss ? "Verstoß" : ""].filter(Boolean);
  return { primaer, primaerRoh, bevorzugt, verstoss, text: teile.join(", ") };
}

function teamErgebnisse(m: Module, gs: GS): TeamErgebnis[] {
  const spielerById = new Map(gs.players.map((p) => [p.id, p]));
  return gs.teams.map((team) => {
    const g = teamGeschichte(m, gs, team.teamId);
    const kader = gs.rosters.filter((r) => r.teamId === team.teamId);
    const ziel = m.thema.getTeamThemeCompositionTarget(team);
    let primaer = 0;
    let primaerRoh = 0;
    let bevorzugt = 0;
    let verstoesse = 0;
    const spieler = kader
      .map((r) => {
        const s = spielerById.get(r.playerId);
        if (!s) return null;
        const u = storyUrteil(m, gs, g, s);
        if (u.primaer) primaer += 1;
        if (u.primaerRoh) primaerRoh += 1;
        if (u.bevorzugt) bevorzugt += 1;
        if (u.verstoss) verstoesse += 1;
        return {
          playerId: s.id,
          name: s.name,
          klasse: s.className,
          rasse: s.race,
          mw: r1(s.marketValue ?? 0),
          gehalt: r2(r.salary ?? s.salaryDemand ?? 0),
          ovr: typeof s.ovr === "number" ? r1(s.ovr) : null,
          staerken: staerkenText(gs, s),
          story: u.text,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x != null);
    const n = Math.max(1, spieler.length);
    return {
      teamId: team.teamId,
      teamName: team.name,
      kader: spieler.length,
      staerke: r2(m.modell.kaderStaerkeFuerReihenfolge(gs, team.teamId)),
      kasse: r1(team.cash ?? 0),
      gehaltssumme: r1(spieler.reduce((s, x) => s + x.gehalt, 0)),
      mwSumme: r1(spieler.reduce((s, x) => s + x.mw, 0)),
      storyPrimaerAnteil: ziel ? r2(primaer / n) : null,
      storyPrimaerRohAnteil: ziel ? r2(primaerRoh / n) : null,
      storyNeutralAnteil: ziel ? r2((primaerRoh - primaer) / n) : null,
      storyBevorzugtAnteil: r2(bevorzugt / n),
      storyVerstoesse: verstoesse,
      spieler,
    };
  });
}

function protokollZeile(gs: GS, m: Module, args: {
  nr: number;
  teamId: string;
  teamPick: number;
  art: string;
  playerId: string | null;
  top: Array<{ playerId: string; nutzen: number }>;
  quelle: Protokoll["quelle"];
  begruendung?: string;
  fehler?: string;
  tokensEin?: number;
  tokensAus?: number;
  ms?: number;
  grund?: string | null;
}): Protokoll {
  void m;
  const spielerById = new Map(gs.players.map((p) => [p.id, p]));
  const s = args.playerId ? spielerById.get(args.playerId) : undefined;
  const rang = args.playerId ? args.top.findIndex((t) => t.playerId === args.playerId) : -1;
  return {
    nr: args.nr,
    teamId: args.teamId,
    teamName: gs.teams.find((t) => t.teamId === args.teamId)?.name ?? args.teamId,
    teamPick: args.teamPick,
    art: args.art,
    playerId: args.playerId,
    name: s?.name ?? "",
    klasse: s?.className ?? "",
    rasse: s?.race ?? "",
    mw: r1(s?.marketValue ?? 0),
    gehalt: r2(s?.salaryDemand ?? 0),
    ovr: typeof s?.ovr === "number" ? r1(s.ovr) : null,
    staerken: s ? staerkenText(gs, s) : "",
    rangImCode: rang >= 0 ? rang + 1 : null,
    codeTop: args.top.map((t) => ({ playerId: t.playerId, name: spielerById.get(t.playerId)?.name ?? t.playerId, nutzen: t.nutzen })),
    quelle: args.quelle,
    begruendung: args.begruendung ?? args.grund ?? "",
    fehler: args.fehler ?? "",
    tokensEin: args.tokensEin ?? 0,
    tokensAus: args.tokensAus ?? 0,
    ms: args.ms ?? 0,
  };
}

// ------------------------------------------------------------------------------------------------------------------
// Phase anlage
// ------------------------------------------------------------------------------------------------------------------

async function phaseAnlage(): Promise<void> {
  fs.mkdirSync(ARBEIT, { recursive: true });
  for (const f of [BASIS_DB, `${BASIS_DB}-wal`, `${BASIS_DB}-shm`]) fs.rmSync(f, { force: true });
  setzeDatenbank(BASIS_DB);
  const m = await ladeModule();
  const persistence = m.createPersistenceService();
  const frisch = persistence.createFreshSeasonOneSave({ saveId: SAVE_ID, name: "ki-draft-vergleich" });
  const gs = persistence.getSaveById(frisch.saveId)!.gameState;
  m.sqlite.closeDatabaseForMaintenance();
  fs.writeFileSync(JSON_ANLAGE, JSON.stringify({ saveId: frisch.saveId, teams: gs.teams.length, spieler: gs.players.length, erstellt: new Date().toISOString() }, null, 2));
  console.log(`Ausgangslage: ${gs.teams.length} Teams, ${gs.players.length} Spieler, Spielstand ${frisch.saveId}`);
}

function kopiereBasis(ziel: string): void {
  for (const f of [ziel, `${ziel}-wal`, `${ziel}-shm`]) fs.rmSync(f, { force: true });
  fs.copyFileSync(BASIS_DB, ziel);
}

// ------------------------------------------------------------------------------------------------------------------
// Phase lauf-a (heutiger Code)
// ------------------------------------------------------------------------------------------------------------------

async function phaseLaufA(): Promise<void> {
  kopiereBasis(DB_A);
  setzeDatenbank(DB_A);
  const m = await ladeModule();
  const t0 = Date.now();
  const persistence = m.createPersistenceService();
  const saveId = (JSON.parse(fs.readFileSync(JSON_ANLAGE, "utf8")) as { saveId: string }).saveId;
  m.dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [] });
  const picks: Protokoll[] = [];
  const jeTeam = new Map<string, number>();
  for (let i = 0; i < 20000; i += 1) {
    const gs = persistence.getSaveById(saveId)!.gameState;
    const draft = gs.seasonState.ligaDraft!;
    const zug = m.modell.werIstDran(draft);
    if (!zug) break;
    let top: Array<{ playerId: string; nutzen: number }> = [];
    if (zug.automatisch && !hat("ohne-codeliste")) {
      try {
        top = m.ki.bewerteKiPick({ gameState: gs, saveId, draft, teamId: zug.teamId, topN: TOP_N }).top.map((t) => ({ playerId: t.playerId, nutzen: t.nutzen }));
      } catch {
        top = [];
      }
    }
    const lauf = m.dienst.laufeKiZuege({ persistence, saveId, maxPicks: 1 });
    const gsNach = persistence.getSaveById(saveId)!.gameState;
    for (const e of lauf.eintraege) {
      const nummer = (jeTeam.get(e.teamId) ?? 0) + (e.art === "pick" ? 1 : 0);
      if (e.art === "pick") jeTeam.set(e.teamId, nummer);
      picks.push(
        protokollZeile(gsNach, m, {
          nr: e.nr,
          teamId: e.teamId,
          teamPick: nummer,
          art: e.art === "pick" ? "pick" : `ausstieg:${e.grund ?? e.art}`,
          playerId: e.playerId,
          top,
          quelle: "code",
          grund: e.grund,
        }),
      );
    }
    if (picks.length % 40 === 0) console.log(`  Lauf A: ${picks.length} Eintraege …`);
    if (lauf.halt === "draft_vorbei") break;
    if (lauf.halt === "mensch_am_zug" || lauf.halt === "wartet_auf_start") throw new Error(`Lauf A blockiert: ${lauf.halt}`);
  }
  const gs = persistence.getSaveById(saveId)!.gameState;
  const ergebnis: LaufErgebnis = {
    lauf: "A",
    gestartet: new Date(t0).toISOString(),
    dauerSek: r1((Date.now() - t0) / 1000),
    picks,
    teams: teamErgebnisse(m, gs),
    abbruch: null,
    optikVorhanden: false,
  };
  fs.writeFileSync(JSON_A, JSON.stringify(ergebnis));
  m.sqlite.closeDatabaseForMaintenance();
  console.log(`Lauf A fertig: ${picks.filter((p) => p.art === "pick").length} Picks in ${ergebnis.dauerSek} s`);
}

// ------------------------------------------------------------------------------------------------------------------
// Claude (Sonnet, Standard) waehlt aus der Favoritenliste
// ------------------------------------------------------------------------------------------------------------------

const SYSTEM_PROMPT = [
  "Du bist der General Manager eines Teams in der „Olympiade der Welten“, einer Fantasy-Sportliga mit 32 Teams und 20 Disziplinen. Im Draft pickt jedes Team reihum einen Spieler aus dem freien Pool.",
  "Dir liegt die Favoritenliste vor, die die Spiel-Logik für dein Team berechnet hat (sortiert nach Code-Nutzen, höher = besser; Kasse, Kaderbedarf und Preis sind darin schon berücksichtigt).",
  "Wähle GENAU EINEN Spieler aus dieser Liste. Wäge ab: (1) Passung zur Team-Story, den Vorlieben und der Team-Fit-Matrix, (2) Stärke und Nutzen für den Kader, auch in Disziplinen, die dir noch fehlen, (3) Optik, falls angegeben, (4) Preis und Gehalt. Ein Spieler mit klar höherem Code-Nutzen ist ein starkes Argument, ein Verstoß gegen Harte No-Gos oder „Nicht gepickt“ ein starkes Gegenargument.",
  "Antworte AUSSCHLIESSLICH mit einem JSON-Objekt, ohne Text davor oder danach: {\"wahl\":\"<playerId aus der Liste>\",\"begruendung\":\"<höchstens zwei kurze deutsche Sätze>\"}.",
].join("\n");

type Auswahl = { playerId: string; begruendung: string; tokensEin: number; tokensAus: number; ms: number };

function kandidatZeile(gs: GS, m: Module, g: Geschichte, optik: Map<string, string> | null, rang: number, k: { playerId: string; nutzen: number; marketValue: number; salary: number; grund: { art: string; disziplinId?: string } }): string {
  const s = gs.players.find((p) => p.id === k.playerId)!;
  const u = storyUrteil(m, gs, g, s);
  const ziel = m.thema.getTeamThemeCompositionTarget(gs.teams.find((t) => t.teamId === g.teamId)!);
  const tags = new Set(m.thema.derivePlayerThemeTagsCached(s).playerThemeTags);
  const gezaehlt = (l: string[] | undefined) => (l ?? []).filter((t) => tags.has(t));
  const fit = ziel
    ? `Fit: primär [${gezaehlt(ziel.primaryThemeTags).join(",") || "-"}] sekundär [${gezaehlt(ziel.secondaryThemeTags).join(",") || "-"}] meiden [${gezaehlt(ziel.avoidTags).join(",") || "-"}]`
    : "Fit: kein Themen-Ziel";
  const grundText = k.grund.art === "star" ? "Star" : k.grund.art === "bedarf" ? `Bedarf (${gs.disciplines.find((d) => d.id === k.grund.disziplinId)?.name ?? k.grund.disziplinId})` : k.grund.art === "preis_leistung" ? "Preis-Leistung" : "Kadertiefe";
  const eig = [...(s.traitsPositive ?? []).slice(0, 3).map((t) => `+${t}`), ...(s.traitsNegative ?? []).slice(0, 3).map((t) => `−${t}`)].join(" ");
  const sub = (s.subclasses ?? []).slice(0, 3).join("/");
  const o = optik?.get(s.id);
  return (
    `#${rang} [${s.id}] ${s.name} | ${s.className}${sub ? ` (${sub})` : ""} | ${s.race} | ${s.gender} | ${s.alignment} | MW ${r1(k.marketValue)} | Gehalt ${r2(k.salary)}` +
    `${typeof s.ovr === "number" ? ` | OVR ${r1(s.ovr)}` : ""} | Stärken: ${staerkenText(gs, s, 5)}${eig ? ` | Eigenschaften: ${eig}` : ""} | ${fit}` +
    `${u.text ? ` | Story: ${u.text}` : ""} | Code-Nutzen ${k.nutzen} (${grundText})${o ? ` | Optik: ${o.slice(0, 300)}` : ""}`
  );
}

function kaderText(gs: GS, teamId: string): string {
  const spielerById = new Map(gs.players.map((p) => [p.id, p]));
  const kader = gs.rosters.filter((r) => r.teamId === teamId).map((r) => spielerById.get(r.playerId)).filter((s): s is Player => !!s);
  if (kader.length === 0) return "Noch niemand im Kader.";
  return kader.map((s) => `${s.name} (${s.className}, ${s.race}, MW ${r1(s.marketValue ?? 0)}; ${staerkenText(gs, s, 2)})`).join("; ");
}

let OHNE_EFFORT = false;

async function frageClaude(userText: string): Promise<{ text: string; tokensEin: number; tokensAus: number; ms: number }> {
  const key = process.env.ANTHROPIC_API_KEY || process.env.OLY_CLAUDE_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY (oder OLY_CLAUDE_KEY) fehlt");
  let letzter = "";
  for (let versuch = 0; versuch < 4; versuch += 1) {
    const t0 = Date.now();
    try {
      const antwort = await fetch(API_URL, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: MODELL,
          max_tokens: 4000,
          ...(OHNE_EFFORT ? {} : { output_config: { effort: "low" } }),
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: userText }],
        }),
      });
      const roh = await antwort.text();
      if (antwort.status === 429 || antwort.status >= 500) {
        letzter = `HTTP ${antwort.status}`;
        await new Promise((r) => setTimeout(r, 1500 * 2 ** versuch));
        continue;
      }
      if (antwort.status === 400 && !OHNE_EFFORT && /output_config|effort/i.test(roh)) {
        OHNE_EFFORT = true; // aeltere/andere Modelle kennen `effort` nicht: einmal ohne wiederholen
        continue;
      }
      if (!antwort.ok) throw new Error(`HTTP ${antwort.status}: ${roh.slice(0, 300)}`);
      const j = JSON.parse(roh) as { content?: Array<{ type: string; text?: string }>; usage?: { input_tokens?: number; output_tokens?: number } };
      const text = (j.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
      return { text, tokensEin: j.usage?.input_tokens ?? 0, tokensAus: j.usage?.output_tokens ?? 0, ms: Date.now() - t0 };
    } catch (fehler) {
      letzter = fehler instanceof Error ? fehler.message : String(fehler);
      if (/^HTTP 4\d\d/.test(letzter)) break;
      await new Promise((r) => setTimeout(r, 1500 * 2 ** versuch));
    }
  }
  throw new Error(letzter || "unbekannter API-Fehler");
}

function parseWahl(text: string, erlaubt: Set<string>): { playerId: string; begruendung: string } | null {
  const treffer = text.match(/\{[\s\S]*\}/);
  if (!treffer) return null;
  try {
    const j = JSON.parse(treffer[0]) as { wahl?: unknown; begruendung?: unknown };
    const id = String(j.wahl ?? "").replace(/^\[|\]$/g, "").trim();
    if (!erlaubt.has(id)) return null;
    return { playerId: id, begruendung: String(j.begruendung ?? "").trim() };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------------------------------------------------------
// Phase lauf-b (Code liefert die Liste, Claude waehlt)
// ------------------------------------------------------------------------------------------------------------------

async function phaseLaufB(): Promise<void> {
  if (!MOCK && !process.env.ANTHROPIC_API_KEY && !process.env.OLY_CLAUDE_KEY) {
    console.error("ANTHROPIC_API_KEY (oder OLY_CLAUDE_KEY) ist nicht gesetzt. Fuer einen Probelauf ohne Claude: --mock.");
    process.exit(2);
  }
  const optik = ladeOptik();
  if (OPTIK_PFLICHT && !optik) {
    console.error(`--optik-pflicht: ${OPTIK_PFAD} fehlt oder ist leer, Lauf B startet nicht.`);
    process.exit(4);
  }
  // Weitermachen nach Abbruch: Draft-Stand liegt in lauf-b.sqlite, das Protokoll im Zwischenstand.
  const weiter = !hat("neu") && fs.existsSync(ZWISCHEN_B) && fs.existsSync(DB_B);
  if (!weiter) {
    kopiereBasis(DB_B);
    fs.rmSync(ZWISCHEN_B, { force: true });
    fs.rmSync(path.join(ARBEIT, "prompt-beispiele.txt"), { force: true });
  }
  setzeDatenbank(DB_B);
  const m = await ladeModule();
  const t0 = Date.now();
  const persistence = m.createPersistenceService();
  const saveId = (JSON.parse(fs.readFileSync(JSON_ANLAGE, "utf8")) as { saveId: string }).saveId;
  const start = persistence.getSaveById(saveId)!.gameState;
  const alleTeams = start.teams.map((t) => t.teamId);
  m.dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: alleTeams });
  for (const teamId of alleTeams) {
    const d = persistence.getSaveById(saveId)!.gameState.seasonState.ligaDraft!;
    if (d.teams[teamId]?.autoPick) m.dienst.setzeMenschAutoPick({ persistence, saveId, teamId, an: false });
  }

  if (!MOCK) {
    try {
      const probe = await frageClaude("Antworte nur mit dem JSON {\"wahl\":\"x\",\"begruendung\":\"ok\"}.");
      console.log(`API erreichbar (${MODELL}), Probeaufruf ${probe.tokensEin}+${probe.tokensAus} Token, ${probe.ms} ms.`);
    } catch (e) {
      console.error(`Probeaufruf an die API fehlgeschlagen, Lauf B startet nicht: ${e instanceof Error ? e.message : String(e)}`);
      process.exit(3);
    }
  }
  let apiFehlerFolge = 0;
  const geschichten = new Map(alleTeams.map((id) => [id, teamGeschichte(m, start, id)]));
  let picks: Protokoll[] = [];
  const jeTeam = new Map<string, number>();
  let api = { modell: MODELL, aufrufe: 0, fehler: 0, tokensEin: 0, tokensAus: 0, kostenUsd: 0, mock: MOCK };
  let abbruch: string | null = null;
  let abbruchIstTest = false;
  let dauerVorher = 0;
  const fertigFehlschlaege = new Map<string, number>();

  if (weiter) {
    const z = JSON.parse(fs.readFileSync(ZWISCHEN_B, "utf8")) as { picks: Protokoll[]; api: typeof api; dauerSek: number };
    picks = z.picks;
    api = z.api;
    dauerVorher = z.dauerSek;
    // Eintraege, die schon im Draft stehen, aber nicht mehr im Protokoll (Abbruch zwischen Kauf und Speichern): aus dem Verlauf ergaenzen.
    const draft0 = persistence.getSaveById(saveId)!.gameState;
    const verlauf0 = draft0.seasonState.ligaDraft!.verlauf;
    const geloggt = new Set(picks.filter((p) => p.art === "pick" || p.art.startsWith("ausstieg")).map((p) => p.nr));
    for (const e of verlauf0) {
      if (e.art === "pick") jeTeam.set(e.teamId, (jeTeam.get(e.teamId) ?? 0) + 1);
      if (geloggt.has(e.nr)) continue;
      picks.push(
        protokollZeile(draft0, m, {
          nr: e.nr,
          teamId: e.teamId,
          teamPick: jeTeam.get(e.teamId) ?? 0,
          art: e.art === "pick" ? "pick" : `ausstieg:${e.grund ?? e.art}`,
          playerId: e.playerId,
          top: [],
          quelle: "fallback",
          begruendung: "nach Neustart aus dem Draft-Verlauf ergaenzt (Claudes Begruendung ging verloren)",
        }),
      );
    }
    console.log(`Weiter nach Abbruch: ${verlauf0.length} Eintraege im Draft, ${picks.length} im Protokoll, ${api.aufrufe} Aufrufe, $${api.kostenUsd.toFixed(4)} bisher.`);
  }
  const speichereZwischen = () => {
    api.kostenUsd = (api.tokensEin * PREIS_EIN + api.tokensAus * PREIS_AUS) / 1e6;
    const tmp = `${ZWISCHEN_B}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ picks, api, dauerSek: dauerVorher + (Date.now() - t0) / 1000, gespeichert: new Date().toISOString() }));
    fs.renameSync(tmp, ZWISCHEN_B);
  };

  for (let i = 0; i < 20000; i += 1) {
    speichereZwischen();
    if (i % 10 === 9) (globalThis as { gc?: () => void }).gc?.();
    const gs = persistence.getSaveById(saveId)!.gameState;
    const draft = gs.seasonState.ligaDraft!;
    const zug = m.modell.werIstDran(draft);
    if (!zug) break;
    if (MAX_TEAMS && picks.length >= MAX_TEAMS) {
      abbruch = `Testabbruch nach ${MAX_TEAMS} Eintraegen (--max-picks)`;
      abbruchIstTest = true;
      break;
    }
    const teamId = zug.teamId;
    const g = geschichten.get(teamId)!;
    const nr = draft.verlauf.length + 1;
    const bew = m.ki.bewerteKiPick({ gameState: gs, saveId, draft, teamId, topN: TOP_N });
    const top = bew.top.map((t) => ({ playerId: t.playerId, nutzen: t.nutzen }));

    if (bew.kind !== "buy" || bew.top.length === 0) {
      // Der Code sagt: dieses Team ist fertig (Kader voll, nichts leistbar, Stop-Nutzen hoeher als Kaufnutzen).
      let ok = false;
      let fehler = "";
      for (const weg of ["fertig", "auslassen"] as const) {
        try {
          if (weg === "fertig") m.dienst.bucheMenschFertig({ persistence, saveId, teamId });
          else m.dienst.bucheMenschAuslassen({ persistence, saveId, teamId });
          ok = true;
          picks.push(protokollZeile(gs, m, { nr, teamId, teamPick: jeTeam.get(teamId) ?? 0, art: `ausstieg:${bew.kind}`, playerId: null, top, quelle: "code", begruendung: `Code: ${bew.kind}${weg === "auslassen" ? " (ausgelassen)" : ""}` }));
          break;
        } catch (e) {
          fehler = e instanceof Error ? e.message : String(e);
        }
      }
      if (!ok) {
        const n = (fertigFehlschlaege.get(teamId) ?? 0) + 1;
        fertigFehlschlaege.set(teamId, n);
        if (n >= 3) {
          abbruch = `Team ${teamId} kann nicht beendet werden (${fehler})`;
          break;
        }
      }
      continue;
    }

    // Claude waehlt.
    const optikText = optik ? "\n(Optik-Beschreibungen sind angegeben.)" : "";
    const userText =
      `${g.text}\n\nStand: Pick ${(jeTeam.get(teamId) ?? 0) + 1} dieses Teams (Gesamt-Pick ${nr}); Kasse ${r1(gs.teams.find((t) => t.teamId === teamId)?.cash ?? 0)}; Wunschkader ${bew.optTarget}; Rücklage ${r1(bew.ruecklage)}.\n` +
      `Bisheriger Kader: ${kaderText(gs, teamId)}${optikText}\n\nFavoritenliste des Codes:\n` +
      bew.top.map((k, idx) => kandidatZeile(gs, m, g, optik, idx + 1, k)).join("\n");
    const erlaubt = new Set(bew.top.map((k) => k.playerId));
    if (picks.length < 3) fs.appendFileSync(path.join(ARBEIT, "prompt-beispiele.txt"), `=== System ===\n${SYSTEM_PROMPT}\n\n=== Nutzer (Pick ${nr}) ===\n${userText}\n\n`);
    let wahl: Auswahl | null = null;
    const quelle: Protokoll["quelle"] = MOCK ? "mock" : "claude";
    let apiFehler = "";
    if (MOCK) {
      const h = crypto.createHash("sha1").update(`${saveId}:${nr}`).digest().readUInt16BE(0);
      const idx = h % Math.min(4, bew.top.length);
      wahl = { playerId: bew.top[idx]!.playerId, begruendung: "Platzhalter (--mock), keine echte Claude-Antwort.", tokensEin: 0, tokensAus: 0, ms: 0 };
    } else {
      try {
        let antwort = await frageClaude(userText);
        let parsed = parseWahl(antwort.text, erlaubt);
        api.aufrufe += 1;
        api.tokensEin += antwort.tokensEin;
        api.tokensAus += antwort.tokensAus;
        if (!parsed) {
          const nochmal = await frageClaude(`${userText}\n\nDeine letzte Antwort war nicht verwertbar. Antworte NUR mit dem JSON-Objekt, "wahl" muss eine playerId aus der Liste sein.`);
          api.aufrufe += 1;
          api.tokensEin += nochmal.tokensEin;
          api.tokensAus += nochmal.tokensAus;
          antwort = { ...nochmal, tokensEin: antwort.tokensEin + nochmal.tokensEin, tokensAus: antwort.tokensAus + nochmal.tokensAus, ms: antwort.ms + nochmal.ms };
          parsed = parseWahl(nochmal.text, erlaubt);
        }
        if (parsed) wahl = { ...parsed, tokensEin: antwort.tokensEin, tokensAus: antwort.tokensAus, ms: antwort.ms };
        else apiFehler = "Antwort nicht lesbar";
      } catch (e) {
        apiFehler = e instanceof Error ? e.message : String(e);
      }
      if (apiFehler) {
        api.fehler += 1;
        apiFehlerFolge += 1;
        if (apiFehlerFolge >= 5) {
          abbruch = `5 API-Fehler hintereinander, Lauf B abgebrochen (letzter: ${apiFehler})`;
          break;
        }
      } else apiFehlerFolge = 0;
    }

    // Kaufen: erst Claudes Wahl, dann der Reihe nach die Code-Liste.
    const reihenfolge = [...(wahl ? [wahl.playerId] : []), ...bew.top.map((k) => k.playerId).filter((id) => id !== wahl?.playerId)];
    let gekauft: string | null = null;
    const kaufFehler: string[] = [];
    for (const id of reihenfolge) {
      try {
        m.dienst.bucheMenschPick({ persistence, saveId, teamId, playerId: id });
        gekauft = id;
        break;
      } catch (e) {
        kaufFehler.push(`${id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    const nummer = (jeTeam.get(teamId) ?? 0) + (gekauft ? 1 : 0);
    if (gekauft) jeTeam.set(teamId, nummer);
    if (!gekauft) {
      const n = (fertigFehlschlaege.get(teamId) ?? 0) + 1;
      fertigFehlschlaege.set(teamId, n);
      picks.push(protokollZeile(gs, m, { nr, teamId, teamPick: nummer, art: "kauf_gescheitert", playerId: null, top, quelle: "fallback", fehler: kaufFehler.join(" | ").slice(0, 500) }));
      // Kein Kauf aus der ganzen Liste moeglich: Team beenden, sonst haengt der Draft.
      try {
        m.dienst.bucheMenschFertig({ persistence, saveId, teamId });
      } catch {
        try {
          m.dienst.bucheMenschAuslassen({ persistence, saveId, teamId });
        } catch (e2) {
          if (n >= 3) {
            abbruch = `Team ${teamId} haengt: ${e2 instanceof Error ? e2.message : String(e2)}`;
            break;
          }
        }
      }
      continue;
    }
    const wiePlanvoll = gekauft === wahl?.playerId;
    const gsNach = persistence.getSaveById(saveId)!.gameState;
    picks.push(
      protokollZeile(gsNach, m, {
        nr,
        teamId,
        teamPick: nummer,
        art: "pick",
        playerId: gekauft,
        top,
        quelle: wiePlanvoll ? quelle : "fallback",
        begruendung: wiePlanvoll ? wahl?.begruendung : `Fallback: ${apiFehler || "Claudes Wahl nicht kaufbar"} -> Platz ${top.findIndex((t) => t.playerId === gekauft) + 1} der Code-Liste`,
        fehler: kaufFehler.join(" | ").slice(0, 400) || apiFehler,
        tokensEin: wahl?.tokensEin,
        tokensAus: wahl?.tokensAus,
        ms: wahl?.ms,
      }),
    );
    if (picks.length % 20 === 0) {
      api.kostenUsd = (api.tokensEin * PREIS_EIN + api.tokensAus * PREIS_AUS) / 1e6;
      console.log(`  Lauf B: ${picks.length} Eintraege, ${api.aufrufe} Aufrufe, ${api.tokensEin + api.tokensAus} Token, $${api.kostenUsd.toFixed(4)}, Speicher ${Math.round(process.memoryUsage().rss / 1048576)} MB, ${new Date().toISOString().slice(11, 19)} UTC`);
    }
  }
  api.kostenUsd = (api.tokensEin * PREIS_EIN + api.tokensAus * PREIS_AUS) / 1e6;
  if (abbruch && !abbruchIstTest) {
    speichereZwischen();
    console.error(`\n!!! Lauf B abgebrochen: ${abbruch}\n!!! Zwischenstand gesichert (${picks.length} Eintraege, $${api.kostenUsd.toFixed(4)}); beim naechsten Start geht es dort weiter.`);
    process.exit(5);
  }
  const gs = persistence.getSaveById(saveId)!.gameState;
  const ergebnis: LaufErgebnis = {
    lauf: "B",
    gestartet: new Date(t0).toISOString(),
    dauerSek: r1(dauerVorher + (Date.now() - t0) / 1000),
    picks,
    teams: teamErgebnisse(m, gs),
    abbruch,
    api,
    optikVorhanden: optik != null,
  };
  fs.writeFileSync(JSON_B, JSON.stringify(ergebnis));
  if (!abbruchIstTest) fs.rmSync(ZWISCHEN_B, { force: true });
  m.sqlite.closeDatabaseForMaintenance();
  console.log(`Lauf B fertig: ${picks.filter((p) => p.art === "pick").length} Picks in ${ergebnis.dauerSek} s, ${api.aufrufe} Aufrufe, $${api.kostenUsd.toFixed(4)}${abbruch ? `, ABBRUCH: ${abbruch}` : ""}`);
}

// ------------------------------------------------------------------------------------------------------------------
// Bericht (Tabellen, xlsx, Markdown)
// ------------------------------------------------------------------------------------------------------------------

const mittel = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const pr = (x: number) => `${Math.round(x * 100)} %`;

function phaseBericht(): void {
  const a = fs.existsSync(JSON_A) ? (JSON.parse(fs.readFileSync(JSON_A, "utf8")) as LaufErgebnis) : null;
  const b = fs.existsSync(JSON_B) ? (JSON.parse(fs.readFileSync(JSON_B, "utf8")) as LaufErgebnis) : null;
  if (!a && !b) throw new Error("Weder Lauf A noch Lauf B vorhanden.");
  fs.mkdirSync(AUSGABE, { recursive: true });
  const teamIds = [...new Set([...(a?.teams ?? []), ...(b?.teams ?? [])].map((t) => t.teamId))];
  const tA = new Map((a?.teams ?? []).map((t) => [t.teamId, t]));
  const tB = new Map((b?.teams ?? []).map((t) => [t.teamId, t]));
  const nur = (l: LaufErgebnis | null) => (l ? l.picks.filter((p) => p.art === "pick") : []);

  // --- Kennzahlen ---
  const kenn = (teams: TeamErgebnis[]) => ({
    kader: mittel(teams.map((t) => t.kader)),
    staerke: mittel(teams.map((t) => t.staerke)),
    kasse: mittel(teams.map((t) => t.kasse)),
    gehalt: mittel(teams.map((t) => t.gehaltssumme)),
    mw: mittel(teams.map((t) => t.mwSumme)),
    primaer: mittel(teams.filter((t) => t.storyPrimaerAnteil != null).map((t) => t.storyPrimaerAnteil!)),
    primaerRoh: mittel(teams.filter((t) => t.storyPrimaerRohAnteil != null).map((t) => t.storyPrimaerRohAnteil!)),
    neutral: mittel(teams.filter((t) => t.storyNeutralAnteil != null).map((t) => t.storyNeutralAnteil!)),
    bevorzugt: mittel(teams.map((t) => t.storyBevorzugtAnteil)),
    verstoesse: mittel(teams.map((t) => t.storyVerstoesse)),
    verstoesseSumme: teams.reduce((s, t) => s + t.storyVerstoesse, 0),
  });
  const kA = a ? kenn(a.teams) : null;
  const kB = b ? kenn(b.teams) : null;

  const gemeinsam = new Map<string, number>();
  for (const id of teamIds) {
    const sa = new Set((tA.get(id)?.spieler ?? []).map((s) => s.playerId));
    gemeinsam.set(id, (tB.get(id)?.spieler ?? []).filter((s) => sa.has(s.playerId)).length);
  }
  const gemeinsamSumme = [...gemeinsam.values()].reduce((s, x) => s + x, 0);
  const picksA = nur(a);
  const picksB = nur(b);
  const rangB = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => picksB.filter((p) => p.quelle !== "fallback" && p.rangImCode === r).length);
  const fallbackB = picksB.filter((p) => p.quelle === "fallback").length;
  const rangA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => picksA.filter((p) => p.rangImCode === r).length);
  const mitRangA = picksA.filter((p) => p.rangImCode != null).length;

  // --- Zusammenfassung ---
  const sz: XlsxZelle[][] = [["Kennzahl", "Lauf A (Code)", "Lauf B (Code + Claude)", "Unterschied B−A", "Bedeutung"]];
  const zeile = (name: string, va: number | null, vb: number | null, dez: number, was: string, prozent = false) => {
    const f = (x: number | null) => (x == null ? "" : prozent ? r1(x * 100) : Number(x.toFixed(dez)));
    sz.push([name, f(va), f(vb), va != null && vb != null ? (prozent ? r1((vb - va) * 100) : Number((vb - va).toFixed(dez))) : "", was]);
  };
  zeile("Kader je Team (Ø)", kA?.kader ?? null, kB?.kader ?? null, 2, "Spieler je Team nach dem Draft");
  zeile("Kaderstärke (Ø, Top 6 je Disziplin)", kA?.staerke ?? null, kB?.staerke ?? null, 2, "Höher = stärker; gleiche Messung wie die Reihenfolge der Draft-Runden");
  zeile("Marktwert-Summe je Team (Ø)", kA?.mw ?? null, kB?.mw ?? null, 1, "Was die Kader gekostet haben");
  zeile("Gehaltssumme je Team (Ø)", kA?.gehalt ?? null, kB?.gehalt ?? null, 1, "Laufende Kosten");
  zeile("Kasse nach dem Draft (Ø)", kA?.kasse ?? null, kB?.kasse ?? null, 1, "Was übrig bleibt");
  zeile("Thema-Treffer mit Gern-Treffer, Anteil Spieler (Ø, nur Teams mit Themen-Ziel)", kA?.primaer ?? null, kB?.primaer ?? null, 1, "Passung zur Team-Fit-Matrix, nur mit mindestens einem Gern-Treffer (ehrlich, 20.12.); höher = besser", true);
  zeile("Thema-Tag ohne Gern-Treffer („nur neutral“), Anteil Spieler (Ø)", kA?.neutral ?? null, kB?.neutral ?? null, 1, "Lücken der Tabelle: Spieler, die nur über die Matrix durchrutschen; niedriger = besser", true);
  zeile("Thema-Treffer alt (jedes Primär-Tag), Anteil Spieler (Ø)", kA?.primaerRoh ?? null, kB?.primaerRoh ?? null, 1, "alte, zu großzügige Zählung, nur zum Vergleich mit älteren Läufen", true);
  zeile("Mindestens ein Gern-Treffer, Anteil Spieler (Ø)", kA?.bevorzugt ?? null, kB?.bevorzugt ?? null, 1, "Passung zur Team-Story; höher = besser", true);
  zeile("Verstöße gegen „Nicht gepickt“ / No-Gos je Team (Ø)", kA?.verstoesse ?? null, kB?.verstoesse ?? null, 2, "Niedriger = besser");
  if (a && b) sz.push(["Gleiche Spieler in A und B (alle Teams)", "", gemeinsamSumme, "", `von ${picksA.length} Picks in A: ${pr(gemeinsamSumme / Math.max(1, picksA.length))} Übereinstimmung`]);
  sz.push([]);
  if (mitRangA) sz.push(["Lauf A: gewählter Platz in der Code-Liste", `Platz 1: ${pr(rangA[0]! / mitRangA)}`, `Platz 2: ${pr(rangA[1]! / mitRangA)}`, `Platz 3: ${pr(rangA[2]! / mitRangA)}`, "Der Code wählt per Gewichtung aus den Top 3 (nicht immer Platz 1)"]);
  if (b) {
    const gesamt = Math.max(1, picksB.length);
    sz.push(["Lauf B: gewählter Platz in der Code-Liste", `Platz 1: ${pr(rangB[0]! / gesamt)}`, `Platz 2–3: ${pr((rangB[1]! + rangB[2]!) / gesamt)}`, `Platz 4–10: ${pr(rangB.slice(3).reduce((s, x) => s + x, 0) / gesamt)}`, `Fallback auf Code-Liste (Claudes Wahl nicht kaufbar/nicht lesbar): ${fallbackB}`]);
    if (b.api) {
      sz.push([]);
      sz.push(["Claude: Modell", b.api.modell, b.api.mock ? "PLATZHALTER (--mock), keine echten Kosten" : "echte Aufrufe", "", ""]);
      sz.push(["Claude: Aufrufe", b.api.aufrufe, "", "", `Fehler: ${b.api.fehler}`]);
      sz.push(["Claude: Token Eingabe", b.api.tokensEin, "", "", ""]);
      sz.push(["Claude: Token Ausgabe", b.api.tokensAus, "", "", ""]);
      sz.push(["Claude: Kosten Lauf B in USD", r2(b.api.kostenUsd), "", "", `Preis je Million Token: $${PREIS_EIN} Eingabe, $${PREIS_AUS} Ausgabe; ein Spiel hat einen Draft, also so viel pro neuem Spiel`]);
      sz.push(["Claude: Kosten je Pick in USD", picksB.length ? Number((b.api.kostenUsd / picksB.length).toFixed(5)) : "", "", "", ""]);
    }
    if (b.abbruch) sz.push(["ACHTUNG Abbruch Lauf B", b.abbruch, "", "", ""]);
    sz.push(["Optik-Beschreibungen verwendet", b.optikVorhanden ? "ja" : "NEIN (data/generated/spieler-optik.json fehlte)", "", "", ""]);
  } else {
    sz.push(["Lauf B", "noch nicht gelaufen (braucht den API-Schlüssel, Befehl in docs/regeln/ki-draft-vergleich.md)", "", "", ""]);
  }
  sz.push(["Dauer Lauf A / B (Sekunden)", a?.dauerSek ?? "", b?.dauerSek ?? "", "", ""]);

  // --- Teams ---
  const teamsBlatt: XlsxZelle[][] = [[
    "Team", "Kader A", "Kader B", "Stärke A", "Stärke B", "Δ Stärke", "Thema-Treffer (mit Gern) A %", "Thema-Treffer (mit Gern) B %", "Nur neutral A %", "Nur neutral B %", "Gern gepickt A %", "Gern gepickt B %", "Verstöße A", "Verstöße B", "Gleiche Spieler", "Kasse A", "Kasse B", "Gehalt A", "Gehalt B",
  ]];
  for (const id of teamIds) {
    const x = tA.get(id);
    const y = tB.get(id);
    const pct = (v: number | null | undefined) => (v == null ? "" : r1(v * 100));
    teamsBlatt.push([
      x?.teamName ?? y?.teamName ?? id, x?.kader ?? "", y?.kader ?? "", x?.staerke ?? "", y?.staerke ?? "", x && y ? r2(y.staerke - x.staerke) : "",
      pct(x?.storyPrimaerAnteil), pct(y?.storyPrimaerAnteil), pct(x?.storyNeutralAnteil), pct(y?.storyNeutralAnteil), pct(x?.storyBevorzugtAnteil), pct(y?.storyBevorzugtAnteil), x?.storyVerstoesse ?? "", y?.storyVerstoesse ?? "",
      a && b ? (gemeinsam.get(id) ?? 0) : "", x?.kasse ?? "", y?.kasse ?? "", x?.gehaltssumme ?? "", y?.gehaltssumme ?? "",
    ]);
  }

  // --- Picks nebeneinander (je Team der n-te Pick) ---
  const pickBlatt: XlsxZelle[][] = [["Team", "Pick des Teams", "A: Spieler", "A: Klasse / Rasse", "A: MW", "A: Stärken", "A: Rang in Code-Liste", "B: Spieler", "B: Klasse / Rasse", "B: MW", "B: Stärken", "B: Rang in Code-Liste", "Gleich?", "Claudes Begründung (B)", "B: Quelle"]];
  const jeTeamA = new Map<string, Protokoll[]>();
  const jeTeamB = new Map<string, Protokoll[]>();
  for (const p of picksA) jeTeamA.set(p.teamId, [...(jeTeamA.get(p.teamId) ?? []), p]);
  for (const p of picksB) jeTeamB.set(p.teamId, [...(jeTeamB.get(p.teamId) ?? []), p]);
  for (const id of teamIds) {
    const la = jeTeamA.get(id) ?? [];
    const lb = jeTeamB.get(id) ?? [];
    for (let i = 0; i < Math.max(la.length, lb.length); i += 1) {
      const x = la[i];
      const y = lb[i];
      pickBlatt.push([
        x?.teamName ?? y?.teamName ?? id, i + 1,
        x?.name ?? "", x ? `${x.klasse} / ${x.rasse}` : "", x?.mw ?? "", x?.staerken ?? "", x?.rangImCode ?? "",
        y?.name ?? "", y ? `${y.klasse} / ${y.rasse}` : "", y?.mw ?? "", y?.staerken ?? "", y?.rangImCode ?? "",
        x && y ? (x.playerId === y.playerId ? "ja" : "nein") : "", y?.begruendung ?? "", y?.quelle ?? "",
      ]);
    }
  }

  // --- Claudes Entscheidungen in Draft-Reihenfolge ---
  const entscheidungen: XlsxZelle[][] = [["Nr", "Team", "Pick des Teams", "Gewählt", "Klasse / Rasse", "MW", "Rang in Code-Liste", "Quelle", "Begründung", "Code-Favoriten (Nutzen)", "Token ein", "Token aus", "ms", "Fehler"]];
  for (const p of picksB) {
    entscheidungen.push([p.nr, p.teamName, p.teamPick, p.name, `${p.klasse} / ${p.rasse}`, p.mw, p.rangImCode ?? "", p.quelle, p.begruendung, p.codeTop.map((t, i) => `${i + 1}. ${t.name} (${t.nutzen})`).join("; "), p.tokensEin, p.tokensAus, p.ms, p.fehler]);
  }

  // --- Kader ---
  const kaderBlatt: XlsxZelle[][] = [["Lauf", "Team", "Spieler", "Klasse", "Rasse", "MW", "Gehalt", "OVR", "Stärken", "Passung zur Story"]];
  for (const [lauf, l] of [["A", a], ["B", b]] as const) {
    for (const t of l?.teams ?? []) for (const s of t.spieler) kaderBlatt.push([lauf, t.teamName, s.name, s.klasse, s.rasse, s.mw, s.gehalt, s.ovr ?? "", s.staerken, s.story]);
  }

  const info: XlsxZelle[][] = [
    ["Punkt", "Wert"],
    ["Erstellt", new Date().toISOString()],
    ["Ausgangslage", `Frisch angelegte Saison-1-Liga, Spielstand-ID ${SAVE_ID}; A und B starten aus derselben SQLite-Kopie`],
    ["Lauf A", "Heutiger Draft: organische KI, gewichtete Wahl unter den Top 3 (Rauschen aus fester Saat)"],
    ["Lauf B", `Der Code berechnet je Pick die Top ${TOP_N}; ${MOCK ? "PLATZHALTER statt Claude (--mock)" : `Claude (${MODELL})`} wählt daraus. Kauf über den Menschen-Weg (gleiche Festkonditionen, 1-Jahres-Vertrag)`],
    ["Wann hört ein Team auf", "Der Code entscheidet (Kader voll, nichts leistbar, Stop-Nutzen); Claude wählt nur den Pick"],
    ["Fallback", "Lehnt der Kaufweg Claudes Wahl ab (z. B. Reserve für Pflichtplätze), rückt der nächste der Code-Liste nach"],
    ["Passung zur Story (Kennzahl)", "Anteil der Spieler mit Thema-Treffer (Primär-Tags der Team-Fit-Matrix) oder gern gepickter Rasse/Klasse/Eigenschaft; Verstoß = Rasse/Klasse/Eigenschaft aus „Nicht gepickt“, No-Gos oder Meiden-Tag"],
    ["Optik", b?.optikVorhanden ? "verwendet" : "NICHT verwendet: data/generated/spieler-optik.json lag nicht vor"],
    ["Grenze", "Ein Spiel, eine Liga: die Zahlen sind ein Gefühl, kein Beweis. Für Sicherheit mehrere --save-id durchlaufen lassen."],
  ];

  const blaetter: XlsxBlatt[] = [
    { name: "Zusammenfassung", zeilen: sz, breiten: [58, 24, 30, 18, 90] },
    { name: "Teams", zeilen: teamsBlatt },
    { name: "Picks A vs B", zeilen: pickBlatt },
    { name: "Claude-Entscheidungen", zeilen: entscheidungen },
    { name: "Kader", zeilen: kaderBlatt },
    { name: "Info", zeilen: info, breiten: [30, 140] },
  ];
  const xlsxPfad = path.join(AUSGABE, "ki-draft-vergleich.xlsx");
  schreibeXlsx(xlsxPfad, blaetter);
  fs.writeFileSync(path.join(AUSGABE, "ki-draft-vergleich.json"), JSON.stringify({ a, b }, null, 0));

  const md: string[] = ["# KI-Draft-Vergleich", ""];
  for (const z of sz.slice(1)) if (z.length) md.push(`- ${z[0]}: ${[z[1], z[2], z[3]].filter((v) => v !== "" && v != null).join(" | ")}${z[4] ? ` (${z[4]})` : ""}`);
  fs.writeFileSync(path.join(AUSGABE, "ki-draft-vergleich.md"), md.join("\n") + "\n");

  console.log(`\nErgebnis: ${xlsxPfad}`);
  console.log(md.join("\n"));
}

// ------------------------------------------------------------------------------------------------------------------

async function main(): Promise<void> {
  if (PHASE === "alle") return orchestriere();
  if (PHASE === "anlage") return phaseAnlage();
  if (PHASE === "lauf-a") return phaseLaufA();
  if (PHASE === "lauf-b") return phaseLaufB();
  if (PHASE === "bericht") return phaseBericht();
  throw new Error(`Unbekannte Phase ${PHASE}`);
}

void main().then(
  () => process.exit(0),
  (fehler) => {
    console.error(fehler);
    process.exit(1);
  },
);
