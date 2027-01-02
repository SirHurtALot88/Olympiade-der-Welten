/**
 * CLAUDE-DRAFT (Chris 18.12.): die KI-Teams des Liga-Drafts lassen Claude (Sonnet 5.5) ihre Top 3 aus der Favoritenliste
 * des Codes wählen. Stempel `seasonState.kiDraftClaude` (Standard AUS, `OLY_KI_DRAFT_CLAUDE=an`), Doku `docs/regeln/ki-draft-claude.md`.
 *
 * WAS CLAUDE SIEHT: nur, was ein Mensch in diesem Team auch wüsste (Nebel, Bereiche, keine verdeckten Traits, kein OVR), dazu Rolle, Finanzen,
 * Vorstand und Ziele: `claude-auftrag.ts`.
 *
 * WAS DER CODE BEHÄLT: die Favoritenliste (Top 10, `bewerteKiPick`), WANN ein Team aufhört, den Kauf (gleicher Kaufweg und gleiche
 * Festkonditionen wie die Code-KI, `kaufeMitNachruecken`). Claude liefert nur die Reihenfolge der besten drei.
 *
 * ABLAUF
 *  1. VORRECHNEN (async): `bereiteClaudeVor` fragt alle KI-Teams, die in dieser Runde noch nicht gepickt haben, GLEICHZEITIG. Jede
 *     Antwort ist eine Rangliste Top 3 und liegt im Zwischenspeicher dieses Prozesses (Schlüssel Spielstand, Runde, Team).
 *     Das passiert im Hintergrund, während ein Mensch überlegt, und vor jedem Happen des Hintergrundlaufs.
 *  2. PICK (sync, im Schreibkontext des Dienstes): `waehleClaudePick` zieht aus Claudes noch freien Top 3 gewichtet (etwa 65/25/10 %,
 *     Draft-Saat, damit derselbe Draft nicht immer dasselbe Ergebnis liefert); sind alle drei weg, aus den noch freien Code-Favoriten (Top 10)
 *     der Anfrage; ist auch das leer, fragt der Hintergrundlauf einmal neu (`braucheNeuFrage`). Kein Eintrag, kein Schlüssel, Zeitlimit,
 *     Fehler, Deckel: sofort die heutige Code-KI (gewichtete Wahl unter den Top 3), nie ein Warten.
 *  3. ZEITLIMIT je Anfrage (Standard 4000 ms, `OLY_KI_DRAFT_CLAUDE_ZEIT_MS`), Monatsdeckel (`claude-draft-budget.ts`).
 *
 * Schlüssel nur aus der Server-Umgebung `OLY_CLAUDE_KEY` bzw. `ANTHROPIC_API_KEY`; er wird nie ausgegeben oder gespeichert.
 */
import type { GameState, LigaDraftZustand } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";
import { bewerteKiPick, type LigaDraftKiBewertung } from "@/lib/draft/liga-draft-ki";
import { istTeamPickbereit, waehleKiPlatz } from "@/lib/draft/liga-draft-modell";
import { kiDraftClaudeFuer } from "@/lib/resolve/ki-draft-claude";
import { bucheAufruf, deckelErreicht } from "@/lib/draft/claude-draft-budget";
import { CLAUDE_DRAFT_SYSTEM, baueDraftAuftrag, codePassung, kandidatenOhneAusschluss, leereOptikZwischenspeicher, teamGeschichte } from "@/lib/draft/claude-auftrag";
import { baueKiSichtKontext } from "@/lib/ai/ki-nebel";

export const CLAUDE_DRAFT_MODELL_STANDARD = "claude-sonnet-5-5";
export const CLAUDE_DRAFT_ZEIT_MS_STANDARD = 4000;
export const CLAUDE_DRAFT_FAVORITEN = 10;
export const CLAUDE_DRAFT_RANG = 3;

// ---------------------------------------------------------------------------------------------------------------
// Einstellungen (alles aus der Server-Umgebung; getestet mit Fake-API über `setzeClaudeDraftFetch`)
// ---------------------------------------------------------------------------------------------------------------

type FetchFn = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}>;

let fetchImpl: FetchFn = (url, init) => fetch(url, init) as unknown as ReturnType<FetchFn>;

/** Nur für Tests: eine Fake-API statt des Netzes. `null` stellt `fetch` wieder her. */
export function setzeClaudeDraftFetch(fn: FetchFn | null): void {
  fetchImpl = fn ?? ((url, init) => fetch(url, init) as unknown as ReturnType<FetchFn>);
}

const modell = () => process.env.OLY_KI_DRAFT_CLAUDE_MODELL || CLAUDE_DRAFT_MODELL_STANDARD;
const apiUrl = () => process.env.OLY_KI_DRAFT_CLAUDE_API_URL || "https://api.anthropic.com/v1/messages";
const zeitMs = () => {
  const wert = Number(process.env.OLY_KI_DRAFT_CLAUDE_ZEIT_MS);
  return Number.isFinite(wert) && wert > 0 ? wert : CLAUDE_DRAFT_ZEIT_MS_STANDARD;
};
/** Der Server-Schluessel, unter beiden Namen, die im Projekt vorkommen. Wird nie ausgegeben. */
export const schluessel = () => (process.env.OLY_CLAUDE_KEY || process.env.ANTHROPIC_API_KEY || "").trim();

export type ClaudeDraftStatus = "an" | "stempel_aus" | "kein_schluessel" | "deckel" | "ersteller_gesperrt";

/**
 * WER DARF (Chris 19.12.): „die Drafts mit der API durchführen, wenn ich sie als Spieler mache, nicht bei Franky, wenn er ein Spiel
 * hostet oder sich eines erstellt“. Maßgeblich ist der ERSTELLER des Spielstands (`saves.created_by`, wird nie überschrieben).
 * `OLY_KI_DRAFT_CLAUDE_NICHT_FUER` = Kommaliste von Anfängen der Besitzer-Kennung (Kleinschreibung), Standard `franky`; leer gesetzt
 * (auf `-`) schaltet die Sperre ab. Ein Spielstand ohne bekannten Ersteller (Solo ohne Login) ist erlaubt.
 */
export function claudeDraftGesperrteBesitzer(): string[] {
  const roh = process.env.OLY_KI_DRAFT_CLAUDE_NICHT_FUER;
  const text = (roh == null || roh.trim() === "" ? "franky" : roh).trim().toLowerCase();
  if (text === "-") return [];
  return text.split(",").map((t) => t.trim()).filter(Boolean);
}

const erstellerZwischenspeicher = new Map<string, string | null>();

/** Nur für Tests. */
export function leereClaudeDraftErsteller(): void {
  erstellerZwischenspeicher.clear();
}

/** Ist dieser Spielstand von einem Besitzer, für den der Claude-Draft gesperrt ist? Der Ersteller ändert sich nie, daher gemerkt. */
export function claudeDraftErstellerGesperrt(persistence: Partial<Pick<PersistenceService, "listSaves">>, saveId: string): boolean {
  const gesperrt = claudeDraftGesperrteBesitzer();
  if (gesperrt.length === 0 || typeof persistence.listSaves !== "function") return false;
  if (!erstellerZwischenspeicher.has(saveId)) {
    const zeile = persistence.listSaves().find((x) => x.saveId === saveId);
    erstellerZwischenspeicher.set(saveId, zeile?.createdBy ?? null);
  }
  const ersteller = (erstellerZwischenspeicher.get(saveId) ?? "").toLowerCase();
  return ersteller !== "" && gesperrt.some((anfang) => ersteller.startsWith(anfang));
}

/** Darf dieser Spielstand jetzt Claude fragen? (Stempel + Schlüssel + Deckel). Rein lesend, billig. */
export function claudeDraftStatus(gameState: Pick<GameState, "seasonState" | "season">): ClaudeDraftStatus {
  if (kiDraftClaudeFuer(gameState) !== "neu") return "stempel_aus";
  if (!schluessel()) return "kein_schluessel";
  if (deckelErreicht().erreicht) return "deckel";
  return "an";
}

/** Nur für Tests: einen Eintrag von Hand setzen. */
export function setzeClaudeDraftEintragFuerTests(saveId: string, draft: Pick<LigaDraftZustand, "seed" | "runde">, teamId: string, eintrag: Partial<ClaudeDraftEintrag>): void {
  zwischenspeicher.set(schluesselFuer(saveId, draft, teamId), { status: "bereit", rangliste: [], favoriten: [], begruendung: "", ms: 0, neuGefragt: false, picksBeiAnfrage: 0, passung: null, ...eintrag });
}

/** Nur für Tests. */
export function leereClaudeDraftZwischenspeicher(): void {
  zwischenspeicher.clear();
  laufend.clear();
  leereOptikZwischenspeicher();
}

/**
 * WELCHE TEAMS WERDEN GEFRAGT (Chris 18.12.: den Gewinn auch bei den einfachen Teams gut finden; Standard also ALLE).
 *  `OLY_KI_DRAFT_CLAUDE_TEAMS` = "alle" (Standard) | "schwach": nur Teams, deren Code-Passung UNTER der Schwelle liegt
 *  (`OLY_KI_DRAFT_CLAUDE_SCHWELLE`, Prozent, Standard 70). Vergleichslauf 18.12.: bei den 11 Teams mit Code-Passung unter 70 % steigt die
 *  Passung 40 -> 81 %, bei den 15 Teams mit 100 % bringt Claude weniger und kostet 0,6 Stärke.
 */
export const CLAUDE_DRAFT_SCHWELLE_STANDARD = 70;
export function nurSchwacheTeams(): boolean {
  return (process.env.OLY_KI_DRAFT_CLAUDE_TEAMS ?? "").trim().toLowerCase() === "schwach";
}
/** Schwelle in Prozent; mit Einstellung "alle" immer ueber 100 (jedes Team wird gefragt). */
export function passungsSchwelle(): number {
  if (!nurSchwacheTeams()) return Number.POSITIVE_INFINITY;
  const roh = (process.env.OLY_KI_DRAFT_CLAUDE_SCHWELLE ?? "").trim();
  const wert = Number(roh);
  return roh !== "" && Number.isFinite(wert) ? wert : CLAUDE_DRAFT_SCHWELLE_STANDARD;
}

/** Liest Claudes Antwort: bis zu drei gültige, verschiedene playerIds aus der Liste. `null`, wenn keine einzige brauchbar ist. */
export function leseRangliste(text: string, erlaubt: ReadonlySet<string>): { rangliste: string[]; begruendung: string } | null {
  const treffer = text.match(/\{[\s\S]*\}/);
  if (!treffer) return null;
  try {
    const j = JSON.parse(treffer[0]) as { rangliste?: unknown; wahl?: unknown; begruendung?: unknown };
    const roh = Array.isArray(j.rangliste) ? j.rangliste : j.wahl != null ? [j.wahl] : [];
    const ids: string[] = [];
    for (const eintrag of roh) {
      const id = String(eintrag ?? "").replace(/^\[|\]$/g, "").trim();
      if (erlaubt.has(id) && !ids.includes(id)) ids.push(id);
      if (ids.length >= CLAUDE_DRAFT_RANG) break;
    }
    return ids.length > 0 ? { rangliste: ids, begruendung: String(j.begruendung ?? "").trim() } : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// API-Aufruf mit Zeitlimit
// ---------------------------------------------------------------------------------------------------------------

export type ClaudeAntwort = { ok: true; text: string; tokensEin: number; tokensAus: number; ms: number; ende?: string } | { ok: false; grund: "zeit" | "fehler"; meldung: string; ms: number };

let ohneEffort = false;

/** Abweichungen vom Draft-Aufruf, fuer andere Nutzer derselben Anbindung (Arenabote, `lib/zeitung/redaktion.ts`). */
export type ClaudeAnfrageOptionen = { system: string; modell: string; maxTokens: number; zeitMs: number; format: Record<string, unknown> };

export async function frageClaudeMitZeitlimit(userText: string, opt?: ClaudeAnfrageOptionen): Promise<ClaudeAntwort> {
  const t0 = Date.now();
  const abbruch = new AbortController();
  const grenzeMs = opt?.zeitMs ?? zeitMs();
  const timer = setTimeout(() => abbruch.abort(), grenzeMs);
  try {
    const antwort = await fetchImpl(apiUrl(), {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": schluessel(), "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: opt?.modell ?? modell(),
        max_tokens: opt?.maxTokens ?? 4000,
        ...(opt ? { output_config: { effort: "low", format: opt.format } } : ohneEffort ? {} : { output_config: { effort: "low" } }),
        system: opt?.system ?? CLAUDE_DRAFT_SYSTEM,
        messages: [{ role: "user", content: userText }],
      }),
      signal: abbruch.signal,
    });
    const roh = await antwort.text();
    if (antwort.status === 400 && !opt && !ohneEffort && /output_config|effort/i.test(roh)) {
      ohneEffort = true; // ein Modell ohne `effort`: ab jetzt ohne (die nächste Anfrage geht ohne)
    }
    if (!antwort.ok) return { ok: false, grund: "fehler", meldung: `HTTP ${antwort.status}`, ms: Date.now() - t0 };
    const j = JSON.parse(roh) as { stop_reason?: string; content?: Array<{ type: string; text?: string }>; usage?: { input_tokens?: number; output_tokens?: number } };
    const text = (j.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
    return { ok: true, text, tokensEin: j.usage?.input_tokens ?? 0, tokensAus: j.usage?.output_tokens ?? 0, ms: Date.now() - t0, ...(j.stop_reason ? { ende: j.stop_reason } : {}) };
  } catch (fehler) {
    const zeit = abbruch.signal.aborted;
    return { ok: false, grund: zeit ? "zeit" : "fehler", meldung: zeit ? `Zeitlimit ${grenzeMs} ms` : fehler instanceof Error ? fehler.message : String(fehler), ms: Date.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Zwischenspeicher je Runde und Team
// ---------------------------------------------------------------------------------------------------------------

export type ClaudeDraftEintrag = {
  status: "bereit" | "kein_kauf" | "code_passt" | "zeit" | "fehler" | "deckel";
  /** Claudes Rangliste (bis zu 3), leer ohne Antwort. */
  rangliste: string[];
  /** Die Code-Favoritenliste (Top 10) zur Zeit der Anfrage, in Code-Reihenfolge. */
  favoriten: string[];
  /** Der Nutzen der Code-Favoriten (nur fuer die gewichtete Ziehung im Code, Claude sieht ihn nie). Leer = Standardgewichte. */
  favoritenNutzen?: number[];
  begruendung: string;
  ms: number;
  /** Schon einmal neu gefragt (oder eine Neufrage läuft): nie ein zweites Mal. */
  neuGefragt: boolean;
  picksBeiAnfrage: number;
  /** Code-Passung (0 bis 1) zur Zeit der Anfrage, `null` ohne Daten. */
  passung: number | null;
};

const zwischenspeicher = new Map<string, ClaudeDraftEintrag>();
const laufend = new Map<string, Promise<void>>();

const schluesselFuer = (saveId: string, draft: Pick<LigaDraftZustand, "seed" | "runde">, teamId: string) => `${saveId}|${draft.seed}|${draft.runde}|${teamId}`;

function verwerfeAlte(saveId: string, draft: Pick<LigaDraftZustand, "seed" | "runde">): void {
  const praefix = `${saveId}|${draft.seed}|${draft.runde}|`;
  for (const k of zwischenspeicher.keys()) if (k.startsWith(`${saveId}|`) && !k.startsWith(praefix)) zwischenspeicher.delete(k);
}

/** Für Tests und die Doku: was liegt für dieses Team bereit? */
export function claudeDraftEintrag(saveId: string, draft: Pick<LigaDraftZustand, "seed" | "runde">, teamId: string): ClaudeDraftEintrag | undefined {
  return zwischenspeicher.get(schluesselFuer(saveId, draft, teamId));
}

const besetzteIds = (gs: Pick<GameState, "rosters">) => new Set(gs.rosters.map((r) => r.playerId));

function erschoepft(eintrag: ClaudeDraftEintrag, besetzt: ReadonlySet<string>): boolean {
  return eintrag.status === "bereit" && ![...eintrag.rangliste, ...eintrag.favoriten].some((id) => !besetzt.has(id));
}

export type ClaudePick = { quelle: "claude"; playerId: string; platz: number } | { quelle: "code_favorit"; playerId: string; platz: number };

/** Gewichte der Ziehung ohne Code-Nutzen: etwa 65 / 25 / 10 Prozent (wie die Code-KI bei ihrem Median-Abstand). */
const STANDARD_NUTZEN = [3.8, 1.9, 0];

/**
 * ABWECHSLUNG (Chris 18.12.: derselbe Draft soll nicht immer dasselbe Ergebnis liefern, bei Code und Claude): Claude liefert drei, der Code
 * zieht daraus gewichtet (Platz 1 etwa 65 %, 2 etwa 25 %, 3 etwa 10 %) mit der Draft-Saat (`waehleKiPlatz`, deterministisch je Draft,
 * ein neues Spiel hat eine andere Saat). Es zaehlen nur Spieler, die noch frei sind.
 */
function ziehe(freie: readonly string[], nutzen: readonly number[] | undefined, saat: string): { id: string; index: number } {
  const n = Math.min(CLAUDE_DRAFT_RANG, freie.length);
  const gewichte = nutzen && nutzen.length >= n ? nutzen.slice(0, n) : STANDARD_NUTZEN.slice(0, n);
  const index = waehleKiPlatz(gewichte, saat);
  return { id: freie[index]!, index };
}

/** Der Pick dieses Teams aus dem Zwischenspeicher, oder `null` (= heutige Code-KI). Rein lesend. */
export function waehleClaudePick(input: { gameState: Pick<GameState, "rosters" | "seasonState" | "season">; saveId: string; draft: LigaDraftZustand; teamId: string }): ClaudePick | null {
  if (claudeDraftStatus(input.gameState) !== "an") return null;
  const eintrag = zwischenspeicher.get(schluesselFuer(input.saveId, input.draft, input.teamId));
  if (!eintrag || eintrag.status !== "bereit") return null;
  const besetzt = besetzteIds(input.gameState);
  const saat = `${input.draft.seed}:${input.saveId}:claude-wahl:${input.draft.verlauf.length}:${input.teamId}`;
  const freieClaude = eintrag.rangliste.filter((id) => !besetzt.has(id));
  if (freieClaude.length > 0) {
    const z = ziehe(freieClaude, undefined, saat);
    return { quelle: "claude", playerId: z.id, platz: eintrag.rangliste.indexOf(z.id) + 1 };
  }
  const freieFav = eintrag.favoriten.map((id, i) => ({ id, nutzen: eintrag.favoritenNutzen?.[i] })).filter((f) => !besetzt.has(f.id));
  if (freieFav.length > 0) {
    const nutzen = freieFav.every((f) => f.nutzen != null) ? freieFav.map((f) => f.nutzen!) : undefined;
    const z = ziehe(freieFav.map((f) => f.id), nutzen, saat);
    return { quelle: "code_favorit", playerId: z.id, platz: eintrag.favoriten.indexOf(z.id) + 1 };
  }
  return null;
}

/** Sind für dieses Team alle drei von Claude und alle zehn des Codes weg? Dann soll der Hintergrundlauf einmal neu fragen. */
export function braucheNeuFrage(input: { gameState: Pick<GameState, "rosters" | "seasonState" | "season">; saveId: string; draft: LigaDraftZustand; teamId: string }): boolean {
  if (claudeDraftStatus(input.gameState) !== "an") return false;
  const eintrag = zwischenspeicher.get(schluesselFuer(input.saveId, input.draft, input.teamId));
  return Boolean(eintrag && !eintrag.neuGefragt && erschoepft(eintrag, besetzteIds(input.gameState)));
}

// ---------------------------------------------------------------------------------------------------------------
// Vorrechnen
// ---------------------------------------------------------------------------------------------------------------

/** Alle automatisch pickenden Teams, die in dieser Runde noch nicht dran waren, in Pick-Reihenfolge. */
function ausstehendeKiTeams(draft: LigaDraftZustand): string[] {
  const ids: string[] = [];
  for (let i = draft.platz; i < draft.reihenfolge.length; i += 1) {
    const teamId = draft.reihenfolge[i]!;
    const team = draft.teams[teamId];
    if (!team || !istTeamPickbereit(draft, teamId)) continue;
    if (team.art === "ki" || team.autoPick) ids.push(teamId);
  }
  return ids;
}

const naechsterTakt = () => new Promise<void>((resolve) => setImmediate(resolve));

async function frageEinTeam(input: { gameState: GameState; saveId: string; draft: LigaDraftZustand; teamId: string; neu: boolean }): Promise<void> {
  const { gameState, saveId, draft, teamId } = input;
  const key = schluesselFuer(saveId, draft, teamId);
  const vorher = zwischenspeicher.get(key);
  const basis: ClaudeDraftEintrag = {
    status: "fehler",
    rangliste: [],
    favoriten: [],
    begruendung: "",
    ms: 0,
    neuGefragt: input.neu || vorher?.neuGefragt === true,
    picksBeiAnfrage: draft.teams[teamId]?.picks ?? 0,
    passung: null,
  };
  // Vorab eintragen: ein Fehlschlag unten darf nie dazu führen, dass derselbe Eintrag endlos neu gefragt wird.
  zwischenspeicher.set(key, basis);
  let bewertung: LigaDraftKiBewertung;
  try {
    bewertung = bewerteKiPick({ gameState, saveId, draft, teamId, topN: CLAUDE_DRAFT_FAVORITEN });
  } catch {
    return;
  }
  if (bewertung.kind !== "buy" || bewertung.top.length === 0) {
    zwischenspeicher.set(key, { ...basis, status: "kein_kauf" });
    return;
  }
  // Nur Teams mit schlechter Code-Passung fragen (Vergleichslauf 18.12.): bei den anderen bringt Claude nur Kosten und Staerkeverlust.
  const geschichte = teamGeschichte(gameState, teamId);
  // Harter Ausschluss (Death Peaches, Project Suicide, 19.12.): Ausgeschlossene sind weder in der Frage noch unter den gueltigen Antworten.
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p]));
  bewertung = { ...bewertung, top: kandidatenOhneAusschluss(gameState, geschichte, baueKiSichtKontext(gameState, teamId), bewertung.top, spielerNachId) };
  const favoriten = bewertung.top.map((k) => k.playerId);
  const favoritenNutzen = bewertung.top.map((k) => k.nutzen);
  const bisher = draft.verlauf.filter((e) => e.teamId === teamId && e.art === "pick" && e.playerId).map((e) => e.playerId!);
  const passung = codePassung(gameState, geschichte, [...bisher, ...bewertung.top.slice(0, CLAUDE_DRAFT_RANG).map((k) => k.playerId)]);
  if (passung != null && nurSchwacheTeams() && passung * 100 >= passungsSchwelle()) {
    zwischenspeicher.set(key, { ...basis, status: "code_passt", favoriten, favoritenNutzen, passung });
    return;
  }
  if (deckelErreicht().erreicht) {
    zwischenspeicher.set(key, { ...basis, status: "deckel", favoriten, favoritenNutzen, passung });
    return;
  }
  const frage = baueDraftAuftrag({ gameState, teamId, bewertung, geschichte, pickNr: (draft.teams[teamId]?.picks ?? 0) + 1, gesamtNr: draft.verlauf.length + 1 });
  const antwort = await frageClaudeMitZeitlimit(frage);
  if (!antwort.ok) {
    // Ein abgebrochener Aufruf wird meist trotzdem berechnet: die Eingabe (grob 3,5 Zeichen je Token) zaehlt vorsichtshalber mit.
    bucheAufruf({ modell: modell(), tokensEin: antwort.grund === "zeit" ? Math.ceil(frage.length / 3.5) : 0, tokensAus: 0, fehler: true });
    zwischenspeicher.set(key, { ...basis, status: antwort.grund === "zeit" ? "zeit" : "fehler", favoriten, favoritenNutzen, passung, begruendung: antwort.meldung, ms: antwort.ms });
    return;
  }
  bucheAufruf({ modell: modell(), tokensEin: antwort.tokensEin, tokensAus: antwort.tokensAus });
  const gelesen = leseRangliste(antwort.text, new Set(favoriten));
  zwischenspeicher.set(key, {
    ...basis,
    status: gelesen ? "bereit" : "fehler",
    rangliste: gelesen?.rangliste ?? [],
    favoriten,
    favoritenNutzen,
    passung,
    begruendung: gelesen?.begruendung ?? "Antwort nicht lesbar",
    ms: antwort.ms,
  });
}

export type ClaudeVorrechnenErgebnis = { status: ClaudeDraftStatus; gefragt: number; ms: number };

/**
 * Fragt für die laufende Runde alle KI-Teams, die noch keinen verwertbaren Eintrag haben, GLEICHZEITIG (und die, deren Eintrag
 * erschöpft ist, einmal neu). Wartet, bis alle Antworten da sind oder ihr Zeitlimit (Standard 2 s) abgelaufen ist, also höchstens
 * etwa so lange wie EINE Anfrage. Wirft nie: jeder Fehler ist ein Eintrag mit Rückfall auf die Code-KI.
 */
export async function bereiteClaudeVor(input: { persistence: Pick<PersistenceService, "getSaveById"> & Partial<Pick<PersistenceService, "listSaves">>; saveId: string; gameState?: GameState }): Promise<ClaudeVorrechnenErgebnis> {
  const t0 = Date.now();
  // Spielstand eines gesperrten Erstellers (z. B. Franky): nie fragen, nie Geld; die Code-KI pickt wie bisher.
  if (claudeDraftErstellerGesperrt(input.persistence, input.saveId)) return { status: "ersteller_gesperrt", gefragt: 0, ms: 0 };
  const lauf = laufend.get(input.saveId);
  // Ein laufender Vorlauf desselben Spielstands: abwarten, danach nur noch das nachholen, was fehlt (ein neuer Stand wird geladen).
  if (lauf) await lauf;
  const stand = (!lauf && input.gameState) || input.persistence.getSaveById(input.saveId)?.gameState;
  const draft = stand?.seasonState.ligaDraft;
  if (!stand || !draft || draft.status !== "laeuft") return { status: stand ? claudeDraftStatus(stand) : "stempel_aus", gefragt: 0, ms: 0 };
  const status = claudeDraftStatus(stand);
  if (status !== "an") return { status, gefragt: 0, ms: 0 };
  verwerfeAlte(input.saveId, draft);
  const besetzt = besetzteIds(stand);
  const zuFragen: Array<{ teamId: string; neu: boolean }> = [];
  for (const teamId of ausstehendeKiTeams(draft)) {
    const eintrag = zwischenspeicher.get(schluesselFuer(input.saveId, draft, teamId));
    if (!eintrag) zuFragen.push({ teamId, neu: false });
    else if (!eintrag.neuGefragt && erschoepft(eintrag, besetzt)) zuFragen.push({ teamId, neu: true });
  }
  if (zuFragen.length === 0) return { status, gefragt: 0, ms: Date.now() - t0 };
  const arbeit = (async () => {
    // Prompts nacheinander bauen (CPU, wenige Millisekunden je Team) mit Atempause für die Event-Loop, abgeschickt wird sofort.
    const anfragen: Array<Promise<void>> = [];
    for (const { teamId, neu } of zuFragen) {
      anfragen.push(frageEinTeam({ gameState: stand, saveId: input.saveId, draft, teamId, neu }).catch(() => undefined));
      await naechsterTakt();
    }
    await Promise.all(anfragen);
  })();
  laufend.set(input.saveId, arbeit);
  try {
    await arbeit;
  } finally {
    if (laufend.get(input.saveId) === arbeit) laufend.delete(input.saveId);
  }
  return { status, gefragt: zuFragen.length, ms: Date.now() - t0 };
}

/** Wie `bereiteClaudeVor`, aber ohne zu warten und ohne je zu werfen („während der Mensch überlegt“). */
export function bereiteClaudeImHintergrundVor(input: { persistence: Pick<PersistenceService, "getSaveById"> & Partial<Pick<PersistenceService, "listSaves">>; saveId: string }): void {
  void bereiteClaudeVor(input).catch((fehler) => console.warn("[claude-draft] Vorrechnen fehlgeschlagen:", fehler instanceof Error ? fehler.message : fehler));
}

// ---------------------------------------------------------------------------------------------------------------
// Inbox-Hinweis bei erreichtem Deckel
// ---------------------------------------------------------------------------------------------------------------

export type ClaudeDraftHinweis = { art: "deckel"; monat: string; ausgegebenUsd: number; deckelUsd: number; gesetztAm: string };

/**
 * Der Hinweis, der in den Spielstand gehört (`seasonState.kiDraftClaudeHinweis`), wenn der Deckel dieses Monats erreicht ist und
 * der Spielstand ihn noch nicht trägt; sonst `null`. Rein bis auf das Lesen des Zählers.
 */
export function neuerClaudeDraftHinweis(gameState: Pick<GameState, "seasonState" | "season">, jetzt: Date = new Date()): ClaudeDraftHinweis | null {
  if (kiDraftClaudeFuer(gameState) !== "neu") return null;
  const stand = deckelErreicht(jetzt);
  if (!stand.erreicht) return null;
  const vorhanden = (gameState.seasonState as { kiDraftClaudeHinweis?: ClaudeDraftHinweis | null }).kiDraftClaudeHinweis;
  if (vorhanden && vorhanden.monat === stand.verbrauch.monat) return null;
  return { art: "deckel", monat: stand.verbrauch.monat, ausgegebenUsd: Math.round(stand.verbrauch.ausgegebenUsd * 100) / 100, deckelUsd: stand.deckel, gesetztAm: jetzt.toISOString() };
}

