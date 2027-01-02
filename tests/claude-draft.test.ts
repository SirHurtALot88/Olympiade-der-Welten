/**
 * CLAUDE-DRAFT (Stempel kiDraftClaude, Standard aus): Rangliste Top 3, alle KI-Teams einer Runde gleichzeitig, Zeitlimit,
 * Rueckfall auf die Code-KI, Monatsdeckel, Schwelle der Code-Passung. Mit FAKE-API (kein Netz, kein Schluessel).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";
import {
  braucheNeuFrage,
  bereiteClaudeVor,
  claudeDraftEintrag,
  claudeDraftStatus,
  leereClaudeDraftZwischenspeicher,
  leseRangliste,
  passungsSchwelle,
  setzeClaudeDraftEintragFuerTests,
  setzeClaudeDraftFetch,
  waehleClaudePick,
} from "@/lib/draft/claude-draft";
import { bucheAufruf, leseVerbrauch } from "@/lib/draft/claude-draft-budget";
import { buildKiDraftClaudeDeckelMeldung } from "@/lib/foundation/inbox-ki-draft-claude";
import { kiDraftClaudeFuer } from "@/lib/resolve/ki-draft-claude";

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "claude-draft-test-"));
const DB = path.join(ordner, "oly.sqlite");
const ENV = [
  "OLY_APP_SQLITE_PATH",
  "OLY_LIGA_DRAFT_MODUS",
  "OLY_KI_DRAFT_CLAUDE",
  "ANTHROPIC_API_KEY",
  "OLY_CLAUDE_KEY",
  "OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI",
  "OLY_KI_DRAFT_CLAUDE_DECKEL_USD",
  "OLY_KI_DRAFT_CLAUDE_ZEIT_MS",
  "OLY_KI_DRAFT_CLAUDE_SCHWELLE",
  "OLY_KI_DRAFT_CLAUDE_TEAMS",
] as const;
const gemerkt: Record<string, string | undefined> = {};

let persistence: PersistenceService;
let saveId = "";
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let frischStand: GameState;
let mitMensch: GameState;
let menschTeamId = "";

const lade = () => persistence.getSaveById(saveId)!.gameState;
const folge = () => lade().seasonState.ligaDraft!.verlauf.map((e) => `${e.teamId}:${e.playerId ?? e.art}`);
const gruende = () => lade().seasonState.ligaDraft!.verlauf.map((e) => e.grund ?? "");

type Aufruf = { team: string; ids: string[]; text: string };
let aufrufe: Aufruf[] = [];
let inFlight = 0;
let maxInFlight = 0;

/** Fake-API: antwortet nach `latenzMs` mit den drei LETZTEN der Favoritenliste (Rang 3, 2, 1) — anders als der Code, damit man es sieht. */
function fakeApi(opts: { latenzMs: number; status?: number }) {
  setzeClaudeDraftFetch(async (_url, init) => {
    const body = JSON.parse(init.body) as { messages: Array<{ content: string }> };
    const text = body.messages[0]!.content;
    const ids = [...text.matchAll(/^#\d+ \[([^\]]+)\]/gm)].map((m) => m[1]!);
    aufrufe.push({ team: text.split("\n")[0]!, ids, text });
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    try {
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(resolve, opts.latenzMs);
        init.signal?.addEventListener("abort", () => {
          clearTimeout(t);
          reject(new Error("abgebrochen"));
        });
      });
    } finally {
      inFlight -= 1;
    }
    const rangliste = ids.length >= 3 ? [ids[2]!, ids[1]!, ids[0]!] : ids;
    return {
      ok: (opts.status ?? 200) < 400,
      status: opts.status ?? 200,
      text: async () => JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ rangliste, begruendung: "Test" }) }], usage: { input_tokens: 4000, output_tokens: 150 } }),
    };
  });
}

function zuruecksetzen(stand: GameState = mitMensch) {
  persistence.saveSingleplayerState(saveId, stand);
  leereClaudeDraftZwischenspeicher();
  aufrufe = [];
  inFlight = 0;
  maxInFlight = 0;
  fs.rmSync(process.env.OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI!, { force: true });
}

function mitSchluessel() {
  process.env.ANTHROPIC_API_KEY = "test-schluessel-nie-echt";
  delete process.env.OLY_KI_DRAFT_CLAUDE_TEAMS; // Standard: alle Teams fragen
  delete process.env.OLY_KI_DRAFT_CLAUDE_SCHWELLE;
}

beforeAll(async () => {
  for (const n of ENV) gemerkt[n] = process.env[n];
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  process.env.OLY_KI_DRAFT_CLAUDE = "an";
  process.env.OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI = path.join(ordner, "verbrauch.json");
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OLY_CLAUDE_KEY;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  persistence = createPersistenceService();
  const frisch = persistence.createFreshSeasonOneSave({ name: "claude-draft" });
  saveId = frisch.saveId;
  frischStand = frisch.gameState;
  const reichstes = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!;
  menschTeamId = reichstes.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[menschTeamId] = { ...settings[menschTeamId]!, controlMode: "manual", ownerId: "user_local" };
  mitMensch = { ...frisch.gameState, seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings } };
}, 240_000);

afterEach(() => {
  setzeClaudeDraftFetch(null);
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OLY_CLAUDE_KEY;
  delete process.env.OLY_KI_DRAFT_CLAUDE_SCHWELLE;
  delete process.env.OLY_KI_DRAFT_CLAUDE_TEAMS;
  delete process.env.OLY_KI_DRAFT_CLAUDE_ZEIT_MS;
  delete process.env.OLY_KI_DRAFT_CLAUDE_DECKEL_USD;
});

afterAll(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
  fs.rmSync(ordner, { recursive: true, force: true });
});

function starteMitMensch(seed = "claude-test") {
  persistence.saveSingleplayerState(saveId, mitMensch);
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [menschTeamId], seed, regeln: { maxRunden: 1, maxPicksJeTeam: 1 } });
}

describe("Claude-Draft: reine Teile", () => {
  it("liest Claudes Antwort: nur gueltige, verschiedene ids aus der Liste, hoechstens drei", () => {
    const erlaubt = new Set(["a", "b", "c", "d"]);
    expect(leseRangliste('Text {"rangliste":["c","a","c","x","b","d"],"begruendung":"ok"} Ende', erlaubt)).toEqual({ rangliste: ["c", "a", "b"], begruendung: "ok" });
    expect(leseRangliste('{"wahl":"[b]","begruendung":"alt"}', erlaubt)?.rangliste).toEqual(["b"]);
    expect(leseRangliste('{"rangliste":["x","y"]}', erlaubt)).toBeNull();
    expect(leseRangliste("kein json", erlaubt)).toBeNull();
  });

  it("Teams: Standard ALLE (Schwelle ueber 100), mit Einstellung schwach Standardschwelle 70, einstellbar", () => {
    expect(passungsSchwelle()).toBe(Number.POSITIVE_INFINITY);
    process.env.OLY_KI_DRAFT_CLAUDE_SCHWELLE = "55";
    expect(passungsSchwelle()).toBe(Number.POSITIVE_INFINITY); // die Schwelle wirkt nur mit "schwach"
    process.env.OLY_KI_DRAFT_CLAUDE_TEAMS = "schwach";
    expect(passungsSchwelle()).toBe(55);
    process.env.OLY_KI_DRAFT_CLAUDE_SCHWELLE = "";
    expect(passungsSchwelle()).toBe(70);
  });

  it("neues Spiel mit Schalter an traegt den Stempel neu; ohne Schluessel ist der Status kein_schluessel, mit Schluessel an", () => {
    expect(kiDraftClaudeFuer(frischStand)).toBe("neu");
    expect(claudeDraftStatus(frischStand)).toBe("kein_schluessel");
    mitSchluessel();
    expect(claudeDraftStatus(frischStand)).toBe("an");
    const aus = { ...frischStand, seasonState: { ...frischStand.seasonState, kiDraftClaude: { seasonId: frischStand.seasonState.seasonId, wechsel: [{ ab: null, format: "alt" as const }] } } };
    expect(claudeDraftStatus(aus)).toBe("stempel_aus");
  });
});

describe("Claude-Draft: Auswahl aus dem Zwischenspeicher", () => {
  it("zieht gewichtet aus Claudes noch freien Top 3 (Saat), sonst aus den freien Code-Favoriten, sonst Neufrage (genau einmal)", () => {
    starteMitMensch("auswahl");
    mitSchluessel();
    const gs = lade();
    const draft = gs.seasonState.ligaDraft!;
    const teamId = draft.reihenfolge.find((id) => id !== menschTeamId)!;
    const vergeben = gs.rosters[0]!.playerId;
    const frei = gs.players.filter((p) => !gs.rosters.some((r) => r.playerId === p.id)).slice(0, 4).map((p) => p.id);
    const wahl = (d = draft) => waehleClaudePick({ gameState: gs, saveId, draft: d, teamId });

    // Nur einer frei: er ist es, mit seinem Platz in Claudes Liste.
    setzeClaudeDraftEintragFuerTests(saveId, draft, teamId, { rangliste: [vergeben, frei[0]!, vergeben], favoriten: [frei[3]!] });
    expect(wahl()).toEqual({ quelle: "claude", playerId: frei[0], platz: 2 });

    // Drei frei: nie ausserhalb der drei; Platz 1 am haeufigsten, aber nicht immer (Abwechslung); je Saat gleich.
    setzeClaudeDraftEintragFuerTests(saveId, draft, teamId, { rangliste: [frei[0]!, frei[1]!, frei[2]!], favoriten: [frei[3]!] });
    const zaehler = new Map<string, number>();
    for (let i = 0; i < 400; i += 1) {
      const d = { ...draft, seed: `saat-${i}` };
      setzeClaudeDraftEintragFuerTests(saveId, d, teamId, { rangliste: [frei[0]!, frei[1]!, frei[2]!], favoriten: [frei[3]!] });
      const w = wahl(d)!;
      expect(w.quelle).toBe("claude");
      expect(wahl(d)!.playerId).toBe(w.playerId);
      zaehler.set(w.playerId, (zaehler.get(w.playerId) ?? 0) + 1);
    }
    expect([...zaehler.keys()].every((id) => frei.slice(0, 3).includes(id))).toBe(true);
    expect(zaehler.get(frei[0]!)!).toBeGreaterThan(zaehler.get(frei[1]!)!);
    expect(zaehler.get(frei[0]!)!).toBeLessThan(380);
    expect(zaehler.size).toBe(3);

    // Alle drei von Claude weg: bester freier Code-Favorit (gewichtet), Quelle code_favorit.
    setzeClaudeDraftEintragFuerTests(saveId, draft, teamId, { rangliste: [vergeben], favoriten: [vergeben, frei[2]!] });
    expect(wahl()).toEqual({ quelle: "code_favorit", playerId: frei[2], platz: 2 });
    expect(braucheNeuFrage({ gameState: gs, saveId, draft, teamId })).toBe(false);

    setzeClaudeDraftEintragFuerTests(saveId, draft, teamId, { rangliste: [vergeben], favoriten: [vergeben] });
    expect(wahl()).toBeNull();
    expect(braucheNeuFrage({ gameState: gs, saveId, draft, teamId })).toBe(true);
    setzeClaudeDraftEintragFuerTests(saveId, draft, teamId, { rangliste: [vergeben], favoriten: [vergeben], neuGefragt: true });
    expect(braucheNeuFrage({ gameState: gs, saveId, draft, teamId })).toBe(false);

    // Zeitlimit-, Fehler- und Deckel-Eintraege liefern nie einen Pick: Code-KI.
    for (const status of ["zeit", "fehler", "deckel", "code_passt", "kein_kauf"] as const) {
      setzeClaudeDraftEintragFuerTests(saveId, draft, teamId, { status, rangliste: [frei[0]!], favoriten: [frei[1]!] });
      expect(wahl()).toBeNull();
    }
  });

  it("ein erschoepfter Eintrag wird beim Vorrechnen einmal neu gefragt", async () => {
    starteMitMensch("neufrage");
    mitSchluessel();
    fakeApi({ latenzMs: 10 });
    const gs = lade();
    const draft = gs.seasonState.ligaDraft!;
    const teamId = draft.reihenfolge.find((id) => id !== menschTeamId)!;
    const vergeben = gs.rosters[0]!.playerId;
    // Alle anderen Teams haben schon einen Eintrag (kein Anruf), nur dieses ist erschoepft.
    for (const id of draft.reihenfolge) if (id !== teamId) setzeClaudeDraftEintragFuerTests(saveId, draft, id, { status: "kein_kauf" });
    setzeClaudeDraftEintragFuerTests(saveId, draft, teamId, { rangliste: [vergeben], favoriten: [vergeben] });
    await bereiteClaudeVor({ persistence, saveId });
    expect(aufrufe).toHaveLength(1);
    const neu = claudeDraftEintrag(saveId, draft, teamId)!;
    expect(neu.neuGefragt).toBe(true);
    expect(neu.status).toBe("bereit");
    expect(neu.rangliste.length).toBeGreaterThan(0);
    await bereiteClaudeVor({ persistence, saveId });
    expect(aufrufe).toHaveLength(1); // nie ein zweites Mal
  }, 60_000);
});

describe("Claude-Draft: Runde mit Menschen (Fake-API)", () => {
  let basis: string[] = [];

  it("Referenz: ohne Schluessel ist es genau die Code-KI", async () => {
    zuruecksetzen();
    starteMitMensch("ref");
    const lauf = await dienst.laufeKiZuegeMitClaude({ persistence, saveId, maxPicks: 1000 });
    expect(lauf.halt).toBe("mensch_am_zug");
    basis = folge();
    expect(basis.length).toBeGreaterThanOrEqual(30);
    expect(gruende().some((g) => g.startsWith("claude_"))).toBe(false);
    expect(aufrufe).toHaveLength(0);
  }, 240_000);

  it("alle KI-Teams der Runde werden gleichzeitig gefragt; die Runde dauert etwa eine Anfrage, nicht 31", async () => {
    zuruecksetzen();
    starteMitMensch("ref");
    mitSchluessel();
    fakeApi({ latenzMs: 1500 });
    process.env.OLY_KI_DRAFT_CLAUDE_ZEIT_MS = "5000";
    const t0 = Date.now();
    const lauf = await dienst.laufeKiZuegeMitClaude({ persistence, saveId, maxPicks: 1000 });
    const dauer = Date.now() - t0;
    expect(lauf.halt).toBe("mensch_am_zug");
    expect(aufrufe).toHaveLength(basis.length);
    // Die Prompts werden nacheinander gebaut (Rechnen), abgeschickt wird sofort: viele Anfragen laufen gleichzeitig.
    expect(maxInFlight).toBeGreaterThanOrEqual(8);
    console.info(`[claude-draft] Runde mit ${aufrufe.length} KI-Teams: ${dauer} ms bei 1500 ms Fake-Latenz je Anfrage, ${maxInFlight} gleichzeitig (nacheinander waeren es ${aufrufe.length * 1500} ms)`);
    expect(dauer).toBeLessThan((aufrufe.length * 1500) / 3);
    const claudePicks = gruende().filter((g) => g.startsWith("claude_")).length;
    expect(claudePicks).toBeGreaterThanOrEqual(Math.floor(basis.length * 0.6));
    expect(folge()).not.toEqual(basis);
    // NEBEL (Chris 18.12.): Claude sieht nur, was das Team weiss — kein OVR, kein Code-Nutzen, keine Zahl bei ungescouteten Spielern, keine Traits.
    const gsNachher = lade();
    const alleTexte = aufrufe.map((a) => a.text).join("\n");
    expect(alleTexte).not.toMatch(/OVR|Code-Nutzen|Potenzial/);
    expect(alleTexte).toContain("Lage:");
    expect(alleTexte).toContain("Kasse");
    expect(alleTexte).toContain("Vorstand");
    expect(alleTexte).toContain("Eigenschaften: unbekannt (nicht voll gescoutet)");
    const zeilen = alleTexte.split("\n").filter((z) => /^#\d+ \[/.test(z));
    expect(zeilen.length).toBeGreaterThan(100);
    for (const zeile of zeilen) {
      const m = /Stärken \((exakt|Bereiche)\): ([^|]+)\|/.exec(zeile);
      expect(m).not.toBeNull();
      if (m![1] === "Bereiche") for (const teil of m![2]!.split(",")) expect(teil.trim()).toMatch(/ \d+–\d+$/);
      // Eigenschaften nur, wenn exakt bekannt
      if (m![1] === "Bereiche") expect(zeile).toContain("Eigenschaften: unbekannt");
    }
    // Keine wahren Eigenschaften eines ungescouteten Kandidaten im Text
    const ersterId = /^#1 \[([^\]]+)\]/m.exec(alleTexte)?.[1];
    const ersterSpieler = gsNachher.players.find((p) => p.id === ersterId);
    if (ersterSpieler) for (const t of ersterSpieler.traitsPositive ?? []) expect(zeilen.find((z) => z.includes(`[${ersterSpieler.id}]`))!).not.toContain(`+${t}`);
    // Rollentext je Team als eigener Absatz, die Staerke steht ausdruecklich im Auftrag.
    const panthers = aufrufe.find((a) => a.team.includes("Black Panthers"));
    if (panthers) expect(panthers.text).toContain("Rolle des Teams");
    const ohneRolle = aufrufe.find((a) => !/Black Panthers|Armageddon|Terrible Teachers|Death Peaches|Project Suicide/.test(a.team));
    expect(ohneRolle?.text).not.toContain("Rolle des Teams");
    // Kaufweg und Festkonditionen unveraendert: jeder Pick ist ein gebuchter Transfer wie sonst.
    expect(lade().seasonState.ligaDraft!.verlauf.every((e) => e.art !== "pick" || e.transferId)).toBe(true);
    // Zaehler: ein Aufruf je Team, Kosten aus den Token (4000 ein, 150 aus je Aufruf).
    const verbrauch = leseVerbrauch();
    expect(verbrauch.aufrufe).toBe(basis.length);
    expect(verbrauch.ausgegebenUsd).toBeCloseTo(basis.length * (4000 * 2 + 150 * 10) / 1e6, 4);
  }, 240_000);

  it("Zeitlimit: antwortet die API zu spaet, entscheidet sofort die Code-KI (gleiche Picks wie die Referenz)", async () => {
    zuruecksetzen();
    starteMitMensch("ref");
    mitSchluessel();
    process.env.OLY_KI_DRAFT_CLAUDE_ZEIT_MS = "60";
    fakeApi({ latenzMs: 5000 });
    const lauf = await dienst.laufeKiZuegeMitClaude({ persistence, saveId, maxPicks: 1000 });
    expect(lauf.halt).toBe("mensch_am_zug");
    expect(folge()).toEqual(basis);
    expect(claudeDraftEintrag(saveId, lade().seasonState.ligaDraft!, lade().seasonState.ligaDraft!.reihenfolge.find((id) => id !== menschTeamId)!)?.status).toBe("zeit");
  }, 240_000);

  it("API-Fehler (HTTP 500): Rueckfall auf die Code-KI, Fehler gezaehlt", async () => {
    zuruecksetzen();
    starteMitMensch("ref");
    mitSchluessel();
    fakeApi({ latenzMs: 5, status: 500 });
    await dienst.laufeKiZuegeMitClaude({ persistence, saveId, maxPicks: 1000 });
    expect(folge()).toEqual(basis);
    expect(leseVerbrauch().fehler).toBe(basis.length);
  }, 240_000);

  it("Einstellung schwach: Schwelle 0 fragt kein Team (nur Code-KI); Standardschwelle 70 fragt nur Teams darunter", async () => {
    zuruecksetzen();
    starteMitMensch("ref");
    mitSchluessel();
    process.env.OLY_KI_DRAFT_CLAUDE_TEAMS = "schwach";
    process.env.OLY_KI_DRAFT_CLAUDE_SCHWELLE = "0";
    fakeApi({ latenzMs: 5 });
    await dienst.laufeKiZuegeMitClaude({ persistence, saveId, maxPicks: 1000 });
    expect(aufrufe).toHaveLength(0);
    expect(folge()).toEqual(basis);

    zuruecksetzen();
    starteMitMensch("ref");
    mitSchluessel();
    process.env.OLY_KI_DRAFT_CLAUDE_TEAMS = "schwach";
    delete process.env.OLY_KI_DRAFT_CLAUDE_SCHWELLE;
    fakeApi({ latenzMs: 5 });
    await dienst.laufeKiZuegeMitClaude({ persistence, saveId, maxPicks: 1000 });
    const draft = lade().seasonState.ligaDraft!;
    const eintraege = draft.reihenfolge.map((id) => claudeDraftEintrag(saveId, draft, id)).filter((e) => e);
    const gefragt = eintraege.filter((e) => e!.status === "bereit").length;
    const passt = eintraege.filter((e) => e!.status === "code_passt").length;
    console.info(`[claude-draft] Standardschwelle 70 %: ${gefragt} Teams gefragt, ${passt} bleiben bei der Code-KI`);
    expect(aufrufe).toHaveLength(gefragt);
    for (const e of eintraege) if (e!.status === "code_passt") expect((e!.passung ?? 0) * 100).toBeGreaterThanOrEqual(70);
    for (const e of eintraege) if (e!.status === "bereit") expect((e!.passung ?? 1) * 100).toBeLessThan(70);
  }, 240_000);

  it("Monatsdeckel erreicht: keine Anfrage, Code-KI, Hinweis im Spielstand und Meldung im Postfach", async () => {
    zuruecksetzen();
    starteMitMensch("ref");
    mitSchluessel();
    process.env.OLY_KI_DRAFT_CLAUDE_DECKEL_USD = "1";
    bucheAufruf({ modell: "claude-sonnet-5-5", tokensEin: 600_000, tokensAus: 0 }); // 1,20 $
    fakeApi({ latenzMs: 5 });
    await dienst.laufeKiZuegeMitClaude({ persistence, saveId, maxPicks: 1000 });
    expect(aufrufe).toHaveLength(0);
    expect(folge()).toEqual(basis);
    const gs = lade();
    const hinweis = gs.seasonState.kiDraftClaudeHinweis;
    expect(hinweis).toMatchObject({ art: "deckel", deckelUsd: 1 });
    const team = gs.teams.find((t) => t.teamId === menschTeamId)!;
    const meldung = buildKiDraftClaudeDeckelMeldung({ saveId, gameState: gs, team, createdAt: "2026-12-18T00:00:00Z" });
    expect(meldung).toHaveLength(1);
    expect(meldung[0]!.itemId).toContain(hinweis!.monat);
    expect(meldung[0]!.description).toContain("Code-KI");
  }, 240_000);
});

describe("Claude-Draft: reine KI-Liga ueber zwei Runden (Hintergrundlauf)", () => {
  it("jede Runde wird vorgerechnet: alle Teams gleichzeitig, danach naechste Runde", async () => {
    zuruecksetzen(frischStand);
    persistence.saveSingleplayerState(saveId, frischStand);
    dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [], seed: "zwei-runden", regeln: { maxRunden: 2, maxPicksJeTeam: 2 } });
    mitSchluessel();
    process.env.OLY_KI_DRAFT_CLAUDE_ZEIT_MS = "5000";
    fakeApi({ latenzMs: 1000 });
    const t0 = Date.now();
    const lauf = await dienst.laufeKiImHintergrund({ persistence, saveId, logPrefix: "[test]", jeHappen: dienst.LIGA_DRAFT_VOR_JE_HAPPEN, happenBudgetMs: dienst.LIGA_DRAFT_VOR_HAPPEN_BUDGET_MS });
    const dauer = Date.now() - t0;
    expect(lauf.halt).toBe("draft_vorbei");
    const teams = lade().teams.length;
    console.info(`[claude-draft] reine KI-Liga: ${aufrufe.length} Anfragen in ${dauer} ms (2 Runden, ${teams} Teams, 1000 ms Fake-Latenz), ${maxInFlight} gleichzeitig`);
    expect(aufrufe.length).toBeGreaterThanOrEqual(teams); // mindestens die erste Runde ganz
    expect(maxInFlight).toBeGreaterThanOrEqual(8);
    expect(dauer).toBeLessThan((aufrufe.length * 1000) / 3);
    expect(gruende().filter((g) => g.startsWith("claude_")).length).toBeGreaterThan(teams);
  }, 300_000);
});
