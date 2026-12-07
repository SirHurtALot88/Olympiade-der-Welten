/**
 * IST-MESSUNG DER TEAMFINANZEN (18.11., Auftrag Chris: „kannst du das mal messen, wenn die Teams
 * normal mit der Pick-Engine ihre Spieler kaufen, was sie wirklich in der Saison an Kosten fuer
 * Gehaelter haben und ggf. Gebaeude, damit man das andere gut drumherum aufbauen kann").
 *
 * Reine Messung: es wird NICHTS an der Spiellogik geaendert. Gespielt wird auf einer Wegwerf-SQLite
 * (`OLY_APP_SQLITE_PATH`, wird beim Start geloescht und am Ende entfernt), derselbe Pfad wie das
 * echte Spiel:
 *
 *   Neues Spiel (applyNewGameSetup, Battle, solo_1, Liga-Split 2x16)
 *   -> Liga-Draft der KI (fuehreLigaSetupDraftAus = Pick-Engine)
 *   -> 20 Spieltage (runLocalMatchdayAutoRun + executeMatchdayAdvance)
 *   -> Saisonabschluss (runLocalSeasonCompletion) und Saisonende-Kette (advanceSeasonTransitionStep)
 *   -> Saison 2: Kaufphase der KI (fuehreKiPreseasonLaufAus, derselbe Dienst wie die Route
 *      /api/ai/preseason-background)
 *
 * Nach jedem Abschnitt wird je Team ein Schnappschuss genommen (Kasse, Kader, Gehalt, Marktwert,
 * Gebaeude, Kredit, Transfers) und die Roh-GuV der EINEN GuV (lib/finance/season-end-guv.ts)
 * ausgelesen.
 *
 * FINANZKONZEPT V2, STUFE 0 (18.11., Chris): Mess- und Testlaeufe laufen von Anfang an mit 32 KI-Teams.
 * Das neue Spiel braucht technisch mindestens ein Chris-Team (`new_game_requires_at_least_one_chris_team`);
 * deshalb wird M-M DIREKT NACH DER ANLAGE auf KI gestellt und bekommt seinen Sponsor, BEVOR der Draft laeuft
 * (frueher: Umschaltung nach dem Draft, M-M blieb ohne Sponsor — Messartefakt, siehe
 * docs/design/ki-kaufverhalten-analyse-18-11.md Abschnitt 5). Pro Schnappschuss kommen dazu: Kaderstaerke
 * (Top-6-Eignung je Disziplin), Finanzwert, Vorstandsvertrauen, Sponsor-Anker, der Kontoauszug je Team
 * (`lib/finance/kontoauszug.ts`, nur aus vorhandenen Ledgern) und je Spieltag die Kasse.
 *
 * PAARWEISER A/B-VERGLEICH (gleiche Spielstand-Basis, nur der Code/Schalter unterscheidet sich):
 *   1) Basis anlegen:   ... --nur-anlage --out basis.json --keep     (druckt die saveId, SQLite bleibt liegen)
 *   2) SQLite kopieren: cp basis.sqlite lauf-vorher.sqlite; cp basis.sqlite lauf-nachher.sqlite
 *   3) Je Kopie:        OLY_APP_SQLITE_PATH=lauf-vorher.sqlite OLY_KI_RUECKLAGE_V2=0 OLY_KI_FORECAST_SPONSOR=0 \
 *                         OLY_VORSTAND_BUDGET=0 npx tsx scripts/miss-teamfinanzen-saison.ts --von-anlage <saveId> ...
 *                       OLY_APP_SQLITE_PATH=lauf-nachher.sqlite npx tsx ... --von-anlage <saveId> ...
 *
 * Aufruf (Wegwerf-Datei!):
 *   OLY_APP_SQLITE_PATH=/pfad/wegwerf.sqlite npx tsx scripts/miss-teamfinanzen-saison.ts \
 *     [--mode battle|manager] [--seasons 2] [--out data/generated/lauf.json] [--label A]
 *     [--stop-after draft|vorkauf|kaufphase] [--nur-anlage] [--von-anlage <saveId>] [--draft block|einzelschritt]
 *
 * `--draft einzelschritt` (Draft-Neubau, 18.11.): statt des Blocklaufs (`fuehreLigaSetupDraftAus`) laeuft der neue
 * Liga-Draft Pick fuer Pick (`starteLigaDraft` + `laufeKiZuege`, ein Schreibvorgang je Pick wie ueber die Route).
 * Paarweiser Vergleich alt gegen neu: docs/design/draft-neubau-kern-18-11.md, Auswertung
 * `scripts/auswerte-liga-draft-alt-neu.ts`.
 *
 * Das Auswerteskript (Tabellen + Doku) liegt in `scripts/auswerte-teamfinanzen-saison.ts`.
 */
import fs from "node:fs";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

process.env.OLY_KERN_VERKAUF_LOG ??= "1";
import { KERN_VERKAUF_LOG } from "@/lib/ai/organic-squad/draft-adapter";
import { fuehreKiPreseasonLaufAus } from "@/lib/ai/ai-preseason-background-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamFacilityUpkeepTotal, getTeamActualSalaryTotal, getTeamNegotiatedSalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { getTeamAnnualLoanInstallment, getTeamAnnualLoanInterest, getTeamOutstandingDebt } from "@/lib/finance/loan-service";
import { buildSeasonGuv } from "@/lib/finance/season-end-guv";
import { resolveSeasonGuvPartsByTeam } from "@/lib/finance/season-guv-resolver";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { chooseSponsorOfferForAiTeams } from "@/lib/sponsor/sponsor-offer-service";
import { getSeasonSponsorCashByTeam } from "@/lib/sponsor/sponsor-settlement-service";
import { SPONSOR_TOPF } from "@/lib/sponsors/sponsor-topf-modell";
import { sponsorRegelFuer } from "@/lib/resolve/sponsor-regel";
import { topfFarbVerteilung } from "@/lib/sponsors/sponsor-topf-buchung";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { getSponsorV3Terms } from "@/lib/sponsor/sponsor-v3-offer-service";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { stempleFinanzenJeSpieltagBeimAnlegen, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { marketingRegelFuerNeueSaison } from "@/lib/marketing/marketing-regel";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { assessPlayerMorale, buildMoraleLookupIndex } from "@/lib/morale/player-morale-service";
import { berechneVorstandBudgetStand, pflichtKaderFuer, SPERRE_ZAEHLER } from "@/lib/finance/vorstand-budgetfreigabe";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { laufeKiZuege, starteLigaDraft } from "@/lib/draft/liga-draft-dienst";
import { AI_MARKET_APPLY_CONFIRM_TOKEN } from "@/lib/ai/ai-market-plan-apply-contract";
import { applyAiMarketPlanLocally } from "@/lib/ai/ai-market-plan-apply-service";
import { baueNachkaufSitzung, ermittleKiTeamIds } from "@/lib/ai/organischer-nachkauf-eingabe";
import { runTransferWindowSession } from "@/lib/ai/ai-transfer-window-session-service";
import { LOCAL_TRANSFER_WINDOW_PHASE } from "@/lib/market/transfer-window-policy";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getLeagueOf } from "@/lib/season/league-split";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { advanceSeasonTransitionStep, buildSeasonTransitionPreview } from "@/lib/season/season-transition-service";
import { runLocalSeasonCompletion, SEASON_COMPLETION_CONFIRM_TOKEN } from "@/lib/season/season-completion-service";
import { kaderFuelltBisOpt, kaderPlusFuer, kaderRegelFuer } from "@/lib/resolve/kader-regel";
import { DEFAULT_ROSTER_MAX } from "@/lib/foundation/roster-limits";
import { berechneFormLastKennzahlen, berechneRhoJeDisziplin } from "./lib/form-last-kennzahlen";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}
const MODE = arg("mode", "battle") as "battle" | "manager";
const SEASONS = Number(arg("seasons", "2"));
const OUT = arg("out", "");
const LABEL = arg("label", "A");
/**
 * Nur fuer Kalibrierlaeufe (--konst name=zahl, mehrfach moeglich): ueberschreibt eine Zahl aus SPONSOR_TOPF in DIESEM Prozess. Die Produktion liest
 * keine Variable; die Zahlen stehen fest im Modell.
 */
for (let i = 0; i < process.argv.length; i += 1) {
  if (process.argv[i] !== "--konst") continue;
  const [name, wert] = String(process.argv[i + 1] ?? "").split("=");
  if (!name || !(name in SPONSOR_TOPF) || !Number.isFinite(Number(wert))) throw new Error(`--konst ${process.argv[i + 1]} unbekannt`);
  (SPONSOR_TOPF as unknown as Record<string, number>)[name] = Number(wert);
  console.log(`[konst] ${name} = ${wert}`);
}
/** Wiederaufnahme einer abgebrochenen Messung: bestehende Wegwerf-SQLite + bereits geschriebene Rohdaten (--out) weiterverwenden. */
const RESUME = arg("resume", "");
/** "kaufphase": nach der Kaufphase von Saison 2 (und dem Saisonstart-Schnappschuss) aufhoeren.
 *  "spieltage": nach den Spieltagen von Saison 1, vor dem Saisonabschluss (Basis fuer den Saisonwechsel-Vergleich). */
const STOP_AFTER = arg("stop-after", "");
/** Nur das Spiel anlegen (32 KI, Sponsoren signiert), kein Draft: Basis fuer paarweise A/B-Laeufe. */
const NUR_ANLAGE = process.argv.includes("--nur-anlage");
/** Vorhandene (kopierte) Anlage-SQLite weiterverwenden: saveId, ab dem Draft laufen. */
const VON_ANLAGE = arg("von-anlage", "");
/** "einzelschritt" (Standard seit 22.11., wie die App: Liga-Draft Pick fuer Pick) oder "block" (alter Hintergrund-Draft; setzt seit Befund 9 dieselbe Roster-Kennung `draftPickS1`). */
const DRAFT_ART = arg("draft", "einzelschritt") as "block" | "einzelschritt";

/**
 * S1-KADERBAU-VARIANTEN (18.11., Messung "S1 ohne Draft"):
 *   A  (Standard) Block-Draft wie live: fuehreLigaSetupDraftAus -> runAiPicksExecutePreview.
 *   C  "normal einkaufen": derselbe Dienst wie der Saison-Kaufphase-Lauf der KI (preseason-background,
 *      Season-Market-Modus): applyAiMarketPlanLocally, nur auf leeren S1-Kadern.
 *   C2 "normal einkaufen, organisch": runTransferWindowSession (Phase preseason, derselbe Planer wie der Draft,
 *      aber in der Kauffenster-Sitzung: Zyklen/Ligarunden) -- der Weg, den Skripte/Saisonuebergang nehmen.
 * --mischen <zahl>: vor dem Kaderbau werden die Teams im State mit dieser Saat gemischt (Erstzugriffs-Effekt).
 */
const VARIANTE = arg("variante", "A") as "A" | "C" | "C2";
const MISCHEN = arg("mischen", "");
/**
 * BUDGET-VARIANTE (Messung 22.11., docs/design/guv-saisonfaktor-messung-22-11.md): `--budget-variante plus20plus2` hebt NACH der
 * Anlage (vor Sponsor-Pruefung und Draft) jedes Startbudget um 20 (Rang 32) und je Platz besser um weitere 2 an (Chris 22.11.)
 * (Rang 32 +20, Rang 31 +22 ... Rang 1 +82). Rein im Messskript, kein Produktcode. Rangfolge bleibt erhalten (monoton).
 */
const BUDGET_VARIANTE = arg("budget-variante", "");
/**
 * KADERGROESSE (28.11., docs/design/form-last-kadergroesse-28-11.md Teil B): `--kader-messung` haengt an `s1_03_nach_spieltagen` die
 * Kennzahlen Form / Last / Verletzungen / Besetzung (`scripts/lib/form-last-kennzahlen.ts`) und je Spieltag die mittlere Erschoepfung.
 * Die Kader-Regel (lib/resolve/kader-regel.ts, Standard "plus2") steht im neu angelegten Spiel; `OLY_MESS_KADER_PLUS=0|2|4` waehlt sie fuer die Messung.
 * `--budget-plus <C>`: jedes Startbudget (und die Kasse) vor dem Draft um diese Zahl anheben (Frage „wie viel Geld braeuchten die Teams").
 */
const KADER_MESSUNG = process.argv.includes("--kader-messung");
/**
 * PUNKTE NACH GROESSE (07.12., docs/design/punkte-grossdisziplinen-07-12.md): `--punkte-messung` haengt an `<saison>_03_nach_spieltagen`
 * die gebuchten Duell- und Vierergruppen-Zeilen (Starter k laut Spielplan, Punkte, Tafel, Platz), die Tabelle, die Kaderbreite je Team
 * (Eignung der Plaetze 1–4 und 5–6 je Disziplin) und die Heimspiele (Tageskasse, Programm-Faktor, Kasse ohne Programm). Ausgewertet von
 * `scripts/auswerte-punkte-grossdisziplinen.ts`.
 */
const PUNKTE_MESSUNG = process.argv.includes("--punkte-messung");

function punkteMessung(gs: GameState) {
  const sid = gs.season.id;
  const ergebnisse = (gs.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === sid);
  const mdVon = new Map(ergebnisse.map((r) => [r.id, r.matchdayId] as const));
  const plan = getSeasonDisciplineSchedule(gs);
  const kVon = new Map<string, number | null>();
  for (const e of plan) {
    if (e.discipline1) kVon.set(`${e.matchdayId}|${e.discipline1.disciplineId}`, e.discipline1.playerCount ?? null);
    if (e.discipline2) kVon.set(`${e.matchdayId}|${e.discipline2.disciplineId}`, e.discipline2.playerCount ?? null);
  }
  const idx = new Map(gs.season.matchdayIds.map((id, i) => [id, i + 1] as const));
  const zeilen = (gs.seasonState.disciplineResults ?? [])
    .filter((z) => mdVon.has(z.matchdayResultId) && (z.resolutionSource === "arena" || z.resolutionSource === "pps_duell" || z.resolutionSource === "mini_dm_pod"))
    .map((z) => {
      const md = mdVon.get(z.matchdayResultId)!;
      return [idx.get(md) ?? 0, z.teamId, z.disciplineId, kVon.get(`${md}|${z.disciplineId}`) ?? null, z.teamPoints, z.punkteStufe === "gross" ? 1 : 0, z.miniDmPod?.platz ?? null, z.verhaeltnis ?? 0] as const;
    });
  const spieler = new Map(gs.players.map((pl) => [pl.id, pl] as const));
  const disziplinen = (gs.disciplines ?? []).map((d) => d.id);
  const breite: Record<string, { top4: number; p56: number }> = {};
  for (const t of gs.teams) {
    const ids = gs.rosters.filter((r) => r.teamId === t.teamId).map((r) => r.playerId);
    let top4 = 0;
    let p56 = 0;
    for (const d of disziplinen) {
      const eig = ids.map((id) => spieler.get(id)?.disciplineRatings?.[d] ?? 0).sort((a, b) => b - a);
      while (eig.length < 6) eig.push(0);
      top4 += (eig[0]! + eig[1]! + eig[2]! + eig[3]!) / 4;
      p56 += (eig[4]! + eig[5]!) / 2;
    }
    breite[t.teamId] = { top4: r2(top4 / Math.max(1, disziplinen.length)), p56: r2(p56 / Math.max(1, disziplinen.length)) };
  }
  const tabelle = Object.fromEntries(gs.teams.map((t) => [t.teamId, { punkte: gs.seasonState.standings?.[t.teamId]?.points ?? null, rang: gs.seasonState.standings?.[t.teamId]?.rank ?? null, liga: getLeagueOf(gs, t.teamId), vh: gs.seasonState.standings?.[t.teamId]?.verhaeltnis ?? 0 }]));
  const heim: Array<[string, number, number, number | null, number | null]> = [];
  for (const [teamId, stand] of Object.entries(gs.seasonState.arena ?? {})) {
    for (const h of (stand as { heimspiele?: Array<{ seasonId: string; matchdayIndex: number; tickets: number; programm?: { faktor: number; ticketsOhne: number } }> }).heimspiele ?? []) {
      if (h.seasonId !== sid) continue;
      heim.push([teamId, h.matchdayIndex, h.tickets, h.programm?.faktor ?? null, h.programm?.ticketsOhne ?? null]);
    }
  }
  return { seasonId: sid, punkteRegel: gs.seasonState.punkteRegel ?? null, arenaProgramm: gs.seasonState.arenaRegel?.programm ?? null, zeilen, breite, tabelle, heim };
}
const BUDGET_PLUS = Number(arg("budget-plus", "0")) || 0;
/** `--form-regel v1|v2`: Stempel der Form-Regel (lib/resolve/form-regel.ts) fuer Saison 1 vor dem Draft setzen (paarweiser Vergleich). */
const FORM_REGEL = arg("form-regel", "");
/**
 * `--arena-modus quick-sim`: Arena-Vorlauf ueber den Node-Runner (kein Chromium, wie der Quick-Sim-Knopf), Standard "inline" (Chromium) wie bisher.
 * Fuer Messlaeufe auf Rechnern ohne Browser bzw. wenn parallel andere Agenten laufen.
 */
const ARENA_MODUS = arg("arena-modus", "inline") as "inline" | "quick-sim";

const t0 = Date.now();
const log = (msg: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s] ${msg}`);
const r2 = (v: number) => Math.round(v * 100) / 100;

type TeamSnap = {
  teamId: string;
  arena?: unknown;
  liga: string | null;
  rank: number | null;
  cash: number;
  budget: number;
  kader: number;
  gehaltIst: number;
  gehaltVerhandelt: number;
  marktwert: number;
  gebaeude: { id: string; stufe: number }[];
  gebaeudeUnterhalt: number;
  schuld: number;
  kreditZins: number;
  kreditRate: number;
  /** Finanzkonzept V2: Finanzwert (Team-Matrix 1 bis 10), Ambition, Vorstandsvertrauen (1 bis 10), Sponsor-Anker. */
  finanzwert: number | null;
  ambition: number | null;
  vertrauen: number | null;
  sponsorAnker: number | null;
  hatSponsor: boolean;
  /** Kaderstaerke: Mittel der Top-6-Eignung je Disziplin (fehlende Plaetze zaehlen 0). */
  staerke: number;
  /** SPONSOR-TOPF (24.11.): der am Stichtag eingefrorene Stand dieses Teams (Erwartungsrang, Grundbetrag, Passung, Hebel, Farben, Plan-Posten); `null` ohne Topf-Regel oder vor dem Stichtag. */
  sponsorTopf?: unknown;
};

/**
 * Finanzseite (18.11.): Vorstand-Statistik je Team und Liga — Stand der zwei Toepfe, „Alles auf eine Karte“, Umschichten,
 * Ruecklage anzapfen, und wie oft die harte Sperre gegriffen hat (nur mit `OLY_SPERRE_ZAEHLEN=1`, Zaehler = abgelehnte Pruefungen).
 */
function vorstandStatistik(gs: GameState) {
  const jeTeam = gs.teams.map((t) => {
    const st = berechneVorstandBudgetStand(gs, t.teamId);
    const z = st.zustand;
    return {
      teamId: t.teamId,
      stufe: st.stufe,
      anteil: st.anteil,
      wirksamerAnteil: st.wirksamerAnteil,
      gedeckelt: st.gedeckelt,
      transferGesamt: st.investition.gesamt,
      transferAusgegeben: st.investition.ausgegeben,
      transferFrei: st.investition.frei,
      gebaeudeAusgegeben: st.gebaeudeAusgegeben,
      gehaltGesamt: st.gehalt.gesamt,
      gehaltAusgegeben: st.gehalt.ausgegeben,
      gehaltFrei: st.gehalt.frei,
      alleAufEineKarte: z.alleAufEineKarte ? { quelle: z.alleAufEineKarte.quelle, zielRang: z.alleAufEineKarte.zielRang, erwartungsRang: z.alleAufEineKarte.erwartungsRang } : null,
      umschichtung: z.umschichtung,
      ruecklageAngezapft: z.ruecklageAngezapft,
      lockerungAktiv: st.lockerung.aktiv,
    };
  });
  const zaehle = (art: keyof typeof SPERRE_ZAEHLER) => ({
    pruefungen: Object.values(SPERRE_ZAEHLER[art]).reduce((a, b) => a + b, 0),
    teams: Object.keys(SPERRE_ZAEHLER[art]).length,
    jeTeam: { ...SPERRE_ZAEHLER[art] },
  });
  return {
    jeTeam,
    sperre: { kauf: zaehle("kauf"), kaufGehalt: zaehle("kauf_gehalt"), gebaeude: zaehle("gebaeude"), verlaengerung: zaehle("verlaengerung") },
    alleAufEineKarte: jeTeam.filter((t) => t.alleAufEineKarte).length,
    umgeschichtet: jeTeam.filter((t) => Math.abs(t.umschichtung) > 0.004).length,
    angezapft: jeTeam.filter((t) => t.ruecklageAngezapft > 0.004).length,
    gelockert: jeTeam.filter((t) => t.lockerungAktiv).length,
  };
}

const STAERKE_TOP_N = 6;

/** Top-6-Eignung je Disziplin und Team; liefert je Team das Mittel ueber alle Disziplinen und je Disziplin die Werte. */
function kaderStaerke(gs: GameState): { jeTeam: Record<string, number>; jeTeamDisziplin: Record<string, Record<string, number>> } {
  const spieler = new Map(gs.players.map((p) => [p.id, p] as const));
  const disziplinen = (gs.disciplines ?? []).map((d) => d.id);
  const rostersJeTeam = new Map<string, string[]>();
  for (const r of gs.rosters) (rostersJeTeam.get(r.teamId) ?? rostersJeTeam.set(r.teamId, []).get(r.teamId)!).push(r.playerId);
  const jeTeam: Record<string, number> = {};
  const jeTeamDisziplin: Record<string, Record<string, number>> = {};
  for (const t of gs.teams) {
    const ids = rostersJeTeam.get(t.teamId) ?? [];
    const werte: Record<string, number> = {};
    let summe = 0;
    for (const d of disziplinen) {
      const eig = ids
        .map((id) => spieler.get(id)?.disciplineRatings?.[d] ?? 0)
        .sort((a, b) => b - a)
        .slice(0, STAERKE_TOP_N);
      while (eig.length < STAERKE_TOP_N) eig.push(0);
      const m = eig.reduce((x, y) => x + y, 0) / STAERKE_TOP_N;
      werte[d] = r2(m);
      summe += m;
    }
    jeTeam[t.teamId] = r2(summe / Math.max(1, disziplinen.length));
    jeTeamDisziplin[t.teamId] = werte;
  }
  return { jeTeam, jeTeamDisziplin };
}

function snap(gs: GameState): Record<string, TeamSnap> {
  const staerke = kaderStaerke(gs);
  const mv = new Map(gs.players.map((p) => [p.id, (p as { marketValue?: number | null }).marketValue ?? 0] as const));
  const out: Record<string, TeamSnap> = {};
  for (const t of gs.teams) {
    const rost = gs.rosters.filter((r) => r.teamId === t.teamId);
    const fac = getTeamFacilityState(gs, t.teamId);
    out[t.teamId] = {
      teamId: t.teamId,
      liga: getLeagueOf(gs, t.teamId),
      rank: gs.seasonState.standings?.[t.teamId]?.rank ?? null,
      cash: r2(t.cash),
      budget: r2(t.budget),
      kader: rost.length,
      gehaltIst: getTeamActualSalaryTotal(gs, t.teamId),
      gehaltVerhandelt: getTeamNegotiatedSalaryTotal(gs, t.teamId),
      marktwert: r2(rost.reduce((s, r) => s + (mv.get(r.playerId) ?? 0), 0)),
      gebaeude: Object.entries(fac.facilities)
        .filter(([, f]) => (f?.level ?? 0) > 0)
        .map(([id, f]) => ({ id, stufe: f.level })),
      gebaeudeUnterhalt: getTeamFacilityUpkeepTotal(gs, t.teamId),
      schuld: r2(getTeamOutstandingDebt(gs, t.teamId)),
      kreditZins: r2(getTeamAnnualLoanInterest(gs, t.teamId)),
      kreditRate: r2(getTeamAnnualLoanInstallment(gs, t.teamId)),
      finanzwert: gs.teamIdentities.find((i) => i.teamId === t.teamId)?.finances ?? null,
      ambition: gs.teamIdentities.find((i) => i.teamId === t.teamId)?.ambition ?? null,
      vertrauen: gs.seasonState.boardConfidence?.[t.teamId]?.value ?? null,
      sponsorAnker: (() => { const a = getSponsorV3Terms(getTeamSponsorContract(gs, t.teamId))?.anchor; return typeof a === "number" ? r2(a) : null; })(),
      hatSponsor: getTeamSponsorContract(gs, t.teamId) != null,
      staerke: staerke.jeTeam[t.teamId] ?? 0,
      sponsorTopf: gs.seasonState.sponsorRegel?.eingefroren?.teams?.[t.teamId] ?? null,
      // ARENA und MEDAILLEN (22.11.): Plaetze, Fans, Ausbau der Saison und Medaillen-Geld, fuer `scripts/auswerte-arena-tickets-medaillen.ts`.
      arena: (() => {
        const a = gs.seasonState.arena?.[t.teamId];
        const v = gs.seasonState.medaillenVergabe;
        return a ? {
          plaetze: a.plaetze, fanbasis: Math.round(a.fanbasis), stimmung: r2(a.stimmung),
          ausbau: r2(a.ausbau.filter((z) => z.seasonId === gs.season.id).reduce((x, z) => x + z.kosten, 0)),
          dauer: a.dauerkarten?.geld ?? 0,
          auslastung: a.heimspiele.length ? r2(a.heimspiele.reduce((x, h) => x + (h.auslastung.steh + h.auslastung.sitz) / 2, 0) / a.heimspiele.length) : null,
          medaillen: v && v.seasonId === gs.season.id ? (v.geldJeTeam[t.teamId] ?? null) : null,
        } : null;
      })(),
    };
  }
  return out;
}

/**
 * Abdeckung der Disziplinen je Team (Draft-Messung alt gegen neu): wie viele Disziplinen mindestens einen bzw. drei
 * „solide“ Spieler (Eignung > 60, `SOLIDE_THRESHOLD` der KI) haben, und die schwaechste Top-6-Staerke.
 */
function abdeckung(gs: GameState) {
  const spieler = new Map(gs.players.map((p) => [p.id, p] as const));
  const disziplinen = (gs.disciplines ?? []).map((d) => d.id);
  const out: Record<string, { mitEinem: number; mitDrei: number; schwaechsteTop6: number; schwaechsteDisziplin: string | null }> = {};
  const top6 = kaderStaerke(gs).jeTeamDisziplin;
  for (const t of gs.teams) {
    const ids = gs.rosters.filter((r) => r.teamId === t.teamId).map((r) => r.playerId);
    let mitEinem = 0;
    let mitDrei = 0;
    for (const d of disziplinen) {
      const solide = ids.filter((id) => (spieler.get(id)?.disciplineRatings?.[d] ?? 0) > 60).length;
      if (solide >= 1) mitEinem += 1;
      if (solide >= 3) mitDrei += 1;
    }
    const werte = Object.entries(top6[t.teamId] ?? {}).sort((a, b) => a[1] - b[1]);
    out[t.teamId] = { mitEinem, mitDrei, schwaechsteTop6: werte[0]?.[1] ?? 0, schwaechsteDisziplin: werte[0]?.[0] ?? null };
  }
  return out;
}

/** Je Disziplin die Top-6-Eignung aller Teams (fuer Median und unterstes Viertel in der Auswertung). */
function staerkeDetail(gs: GameState) {
  return kaderStaerke(gs).jeTeamDisziplin;
}

/** Kontoauszug-Summen je Team und Art, nur Saison `sid` (Stufe 0: aus vorhandenen Ledgern). */
function kontoauszugSummen(gs: GameState, sid: string) {
  const out: Record<string, { saldo: number; jeArt: Record<string, number>; zeilen: number }> = {};
  for (const [teamId, k] of buildKontoauszuege(gs, sid).entries()) {
    out[teamId] = { saldo: k.saldo, jeArt: k.jeArt as Record<string, number>, zeilen: k.zeilen.length };
  }
  return out;
}

function transfers(gs: GameState, seasonId: string, nurSeit: number) {
  const byTeam: Record<string, { kaeufe: number; kaufSumme: number; verkaeufe: number; verkaufNetto: number; ablaufErloes: number }> = {};
  const eintraege = gs.transferHistory.slice(nurSeit);
  for (const e of eintraege) {
    if (e.seasonId !== seasonId && seasonId !== "*") continue;
    if (e.transferType === "buy" && e.toTeamId) {
      const b = (byTeam[e.toTeamId] ??= { kaeufe: 0, kaufSumme: 0, verkaeufe: 0, verkaufNetto: 0, ablaufErloes: 0 });
      b.kaeufe += 1;
      b.kaufSumme += e.netCashImpact ?? e.fee;
    }
    if ((e.transferType === "sell" || e.transferType === "contract_exit") && e.fromTeamId) {
      const b = (byTeam[e.fromTeamId] ??= { kaeufe: 0, kaufSumme: 0, verkaeufe: 0, verkaufNetto: 0, ablaufErloes: 0 });
      if (e.transferType === "sell") {
        b.verkaeufe += 1;
        b.verkaufNetto += e.netCashImpact ?? e.fee;
      } else {
        b.ablaufErloes += e.netCashImpact ?? e.fee;
      }
    }
    // Verkauf an die KI-Teams: Gegenbuchung beim Kaeufer steht ebenfalls als "buy" -> hier nicht doppelt
  }
  for (const v of Object.values(byTeam)) {
    v.kaufSumme = r2(v.kaufSumme);
    v.verkaufNetto = r2(v.verkaufNetto);
    v.ablaufErloes = r2(v.ablaufErloes);
  }
  return { anzahlEintraege: eintraege.length, byTeam };
}

/**
 * MARKETING-MESSUNG (22.11., docs/design/marketing-bau-22-11.md): je Team die gebuchte Summe (Ledger), der Jahresstand
 * (Werbegeld, Team-Anteile, Spieler-Anteile, Teammarke) und die mittlere Moral des Kaders. Ohne gueltige Regel steht die Moral trotzdem da
 * (Vergleich "ohne Marketing").
 */
function marketingMessung(gs: GameState) {
  const index = buildMoraleLookupIndex(gs);
  const out: Record<string, unknown> = {};
  for (const t of gs.teams) {
    const kader = gs.rosters.filter((r) => r.teamId === t.teamId);
    const morale = kader
      .map((r) => assessPlayerMorale({ gameState: gs, playerId: r.playerId, teamId: t.teamId, index })?.morale)
      .filter((m): m is number => typeof m === "number");
    const u = marketingTeamUebersicht(gs, t.teamId, index);
    out[t.teamId] = {
      liga: getLeagueOf(gs, t.teamId),
      gebucht: summeSpieltagBuchungen(gs, t.teamId).marketing,
      werbegeld: r2(u.werbegeld),
      teamAnteile: r2(u.teamAnteile),
      spielerAnteile: r2(u.spielerAnteile),
      teammarke: u.teammarke,
      ansKasse: r2(u.ansKasse),
      zuschlagMittel: r2(u.zeilen.reduce((a, z) => a + z.ergebnis.moralZuschlag, 0) / Math.max(1, u.zeilen.length)),
      moralMittel: r2(morale.reduce((a, b) => a + b, 0) / Math.max(1, morale.length)),
      netzGreift: u.zeilen.filter((z) => z.ergebnis.netzGreift).length,
      deckelGreift: u.deckelGreift,
      teamAnteileVorDeckel: r2(u.teamAnteileVorDeckel),
      kader: kader.length,
    };
  }
  return out;
}

function guvSnapshot(gs: GameState) {
  const parts = resolveSeasonGuvPartsByTeam(gs);
  const out: Record<string, unknown> = {};
  for (const [teamId, p] of parts.entries()) {
    const g = buildSeasonGuv(p);
    out[teamId] = { parts: p, guv: g };
  }
  return out;
}

async function main() {
  if (!process.env.OLY_APP_SQLITE_PATH) throw new Error("OLY_APP_SQLITE_PATH (Wegwerf-Datei!) setzen.");
  if (!RESUME && !VON_ANLAGE) for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(`${process.env.OLY_APP_SQLITE_PATH}${suffix}`, { force: true });
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();

  let saveId: string;
  let run: Record<string, unknown>;
  if (VON_ANLAGE) {
    saveId = VON_ANLAGE;
    const g0 = persistence.getSaveById(saveId)?.gameState;
    if (!g0) throw new Error(`Save ${saveId} nicht in der SQLite (Basis-Kopie?)`);
    run = { label: LABEL, mode: MODE, saveId, gestartet: new Date().toISOString(), spieltageProSaison: g0.season.matchdayIds.length, phasen: {}, vonAnlage: true };
    log(`Start von Anlage ${saveId}`);
  } else if (RESUME) {
    saveId = RESUME;
    run = JSON.parse(fs.readFileSync(OUT, "utf8")) as Record<string, unknown>;
    run.fortgesetzt = [...((run.fortgesetzt as string[] | undefined) ?? []), new Date().toISOString()];
    log(`Wiederaufnahme von ${saveId}`);
  } else {
    const input = { presetId: "solo_1" as const, gameMode: MODE, sandbox: true };
    const preview = previewNewGameSetup(input);
    const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
    saveId = angelegt.save.saveId;
    log(`Save ${saveId} (${MODE}) angelegt`);
    // 32 KI-Teams VON ANFANG AN: M-M (das technisch noetige Chris-Team) sofort auf KI, Sponsor nachholen.
    const kiState = chooseSponsorOfferForAiTeams(
      applyGameModeOwnership(persistence.getSaveById(saveId)!.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }),
    );
    persistence.saveSingleplayerState(saveId, kiState);
    if (BUDGET_VARIANTE === "plus20plus2") {
      const rangListe = [...kiState.teams].sort((a, b) => (b.budget ?? 0) - (a.budget ?? 0) || a.teamId.localeCompare(b.teamId));
      const zuschlag = new Map(rangListe.map((t, i) => [t.teamId, 20 + 2 * (32 - (i + 1))] as const));
      const angehoben: GameState = {
        ...kiState,
        teams: kiState.teams.map((t) => ({ ...t, budget: r2(t.budget + (zuschlag.get(t.teamId) ?? 0)), cash: r2(t.cash + (zuschlag.get(t.teamId) ?? 0)) })),
      };
      persistence.saveSingleplayerState(saveId, angehoben);
      Object.assign(kiState, angehoben);
      log(`Budget-Variante plus20plus2: Summe +${r2([...zuschlag.values()].reduce((a, b) => a + b, 0))}`);
    } else if (BUDGET_VARIANTE) throw new Error(`Unbekannte --budget-variante ${BUDGET_VARIANTE}`);
    const ohneSponsor = kiState.teams.filter((t) => getTeamSponsorContract(kiState, t.teamId) == null).map((t) => t.teamId);
    if (ohneSponsor.length > 0) throw new Error(`Teams ohne Sponsor vor dem Draft: ${ohneSponsor.join(",")}`);
    log(`32 KI-Teams, alle mit Sponsor`);
    if (NUR_ANLAGE) {
      run = { label: LABEL, mode: MODE, saveId, gestartet: new Date().toISOString(), phasen: {} };
      console.log(`SAVE_ID=${saveId}`);
      if (OUT) fs.writeFileSync(OUT, JSON.stringify(run));
      return;
    }
    run = { label: LABEL, mode: MODE, saveId, gestartet: new Date().toISOString(), spieltageProSaison: persistence.getSaveById(saveId)!.gameState.season.matchdayIds.length, phasen: {} };
  }
  const get = () => persistence.getSaveById(saveId)!;
  if (!RESUME && (FORM_REGEL === "v1" || FORM_REGEL === "v2")) {
    const g = get().gameState;
    persistence.saveSingleplayerState(saveId, { ...g, seasonState: { ...g.seasonState, formRegel: { seasonId: g.season.id, regel: FORM_REGEL } } });
    log(`Form-Regel: Stempel ${FORM_REGEL}`);
    run.formRegel = FORM_REGEL;
  }
  if (!RESUME && BUDGET_PLUS !== 0) {
    const g = get().gameState;
    persistence.saveSingleplayerState(saveId, { ...g, teams: g.teams.map((t) => ({ ...t, budget: r2(t.budget + BUDGET_PLUS), cash: r2(t.cash + BUDGET_PLUS) })) });
    log(`Budget +${BUDGET_PLUS}`);
  }
  if (!RESUME) {
    // KADER-REGEL (29.11., lib/resolve/kader-regel.ts): ein neu angelegtes Spiel traegt den Stempel und die Zusatzkasse schon (Schalter
    // OLY_KADER_REGEL; Messung ohne die Regel: OLY_MESS_KADER_PLUS=0, Messung +4: OLY_MESS_KADER_PLUS=4). Hier wird nur protokolliert.
    const g = get().gameState;
    const opts = g.teamIdentities.map((i) => i.playerOpt);
    const regel = kaderRegelFuer(g);
    const plus = kaderPlusFuer(g);
    log(`Kader-Regel: ${regel} (Verschiebung +${plus}, Min ${pflichtKaderFuer(g)}, Max ${DEFAULT_ROSTER_MAX + plus}, Opt ${Math.min(...opts)}..${Math.max(...opts)}), Startkasse +${g.seasonState.startbudgetStaffel?.kaderStartkasse ?? 0}, bis Opt ${kaderFuelltBisOpt(g)}`);
    run.kaderVerschiebung = { regel, plus, min: pflichtKaderFuer(g), max: DEFAULT_ROSTER_MAX + plus, opts, budgetPlus: BUDGET_PLUS, startkassePlus: g.seasonState.startbudgetStaffel?.kaderStartkasse ?? 0, bisOpt: kaderFuelltBisOpt(g) };
  }
  // FINANZEN JE SPIELTAG (22.11.): fuer den paarweisen A/B-Lauf desselben Draft-Standes wird der Saison-Stempel gesetzt
  // ("an") oder entfernt ("aus"). Fuer "aus" zusaetzlich OLY_FINANZEN_JE_SPIELTAG=aus setzen, damit auch der Saisonwechsel
  // alt bleibt. Ohne Schalter bleibt der Stempel, den die Anlage gesetzt hat.
  const finanzenStempel = arg("finanzen-stempel", "");
  if (finanzenStempel) {
    const g = get().gameState;
    const ohne = { ...g, seasonState: { ...g.seasonState, finanzenJeSpieltag: null } };
    persistence.saveSingleplayerState(saveId, finanzenStempel === "an" ? stempleFinanzenJeSpieltagBeimAnlegen(ohne) : ohne);
    log(`Finanzen je Spieltag: Stempel ${finanzenStempel}`);
  }
  // MARKETING (22.11.): fuer den paarweisen A/B-Lauf desselben Draft-Standes wird der Marketing-Stempel auf "an" oder "aus" gesetzt.
  const marketingStempel = arg("marketing-stempel", "");
  if (marketingStempel) {
    const g = get().gameState;
    const stempel = { ...marketingRegelFuerNeueSaison(g.season.id, g.teams.map((t) => t.teamId)), regel: marketingStempel === "an" ? ("an" as const) : ("aus" as const) };
    persistence.saveSingleplayerState(saveId, { ...g, seasonState: { ...g.seasonState, marketingRegel: stempel } });
    log(`Marketing: Stempel ${marketingStempel}`);
  }
  const phasen = run.phasen as Record<string, unknown>;
  const schreibe = () => {
    run.kernVerkaeufe = [...KERN_VERKAUF_LOG];
    if (OUT) fs.writeFileSync(OUT, JSON.stringify(run));
  };
  const finish = () => {
    run.fertig = new Date().toISOString();
    run.laufzeitSekunden = ((run.laufzeitSekunden as number | undefined) ?? 0) + Math.round((Date.now() - t0) / 1000);
    schreibe();
    log(`fertig, ${run.laufzeitSekunden}s`);
    if (!process.argv.includes("--keep")) for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(`${process.env.OLY_APP_SQLITE_PATH}${suffix}`, { force: true });
  };
  const seasonId1 = get().gameState.season.id;
  let gs: GameState;
  if (!RESUME) {
    phasen["s1_00_nach_anlage"] = { snap: snap(get().gameState) };
    // 1) Pick-Engine / Liga-Draft
    if (MISCHEN) {
      const g = get().gameState;
      let z = Number(MISCHEN) >>> 0 || 1;
      const rnd = () => { z = (Math.imul(z, 1664525) + 1013904223) >>> 0; return z / 4294967296; };
      const teams = [...g.teams];
      for (let i = teams.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [teams[i], teams[j]] = [teams[j]!, teams[i]!]; }
      persistence.saveSingleplayerState(saveId, { ...g, teams });
      log(`Teams gemischt (Saat ${MISCHEN})`);
    }
    run.variante = VARIANTE;
    run.reihenfolge = get().gameState.teams.map((t) => t.teamId);
    let drStatus = "n/a";
    const draftStart = Date.now();
    if (VARIANTE === "A" && DRAFT_ART === "einzelschritt") {
      // Variante A mit dem Liga-Draft im Einzelschritt (#1619): ein Schreibvorgang je Zug wie ueber die Route.
      starteLigaDraft({ persistence, saveId });
      let halt = "max_picks";
      let zuege = 0;
      while (halt === "max_picks") {
        const schritt = laufeKiZuege({ persistence, saveId, maxPicks: 1 });
        zuege += schritt.eintraege.length;
        halt = schritt.halt;
      }
      drStatus = `Einzelschritt ${zuege} Zuege, Halt ${halt}`;
      run.draftZuege = zuege;
    } else if (VARIANTE === "A") {
      const dr = await fuehreLigaSetupDraftAus({
        persistence, saveId, seasonId: seasonId1, callerWritableTeamIds: null, excludeTeamIds: [], logPrefix: "[miss-finanzen]",
      });
      drStatus = dr.status;
    } else if (VARIANTE === "C") {
      const erg = await applyAiMarketPlanLocally({
        source: "sqlite", saveId, seasonId: seasonId1, teamScope: "ai", dryRun: false, includeWarningTeams: false,
        confirmToken: AI_MARKET_APPLY_CONFIRM_TOKEN, transferPhase: LOCAL_TRANSFER_WINDOW_PHASE,
        options: { includeWarningTeams: false, stopOnTeamFailure: false, applySellSteps: false },
      });
      drStatus = `applyAiMarketPlanLocally ${erg.results.length} Ergebnisse`;
      run.cWarnungen = (erg as { warnings?: string[] }).warnings?.slice(0, 20);
      // Warum bleiben Teams leer? Ergebnisart und haeufigste Blockadegruende je Team zaehlen.
      const art: Record<string, number> = {};
      const gruende: Record<string, number> = {};
      for (const r of erg.results as Array<{ result?: string; blockingReasons?: string[] }>) {
        art[r.result ?? "?"] = (art[r.result ?? "?"] ?? 0) + 1;
        for (const b of new Set(r.blockingReasons ?? [])) gruende[b] = (gruende[b] ?? 0) + 1;
      }
      run.cErgebnisArten = art;
      run.cBlockadegruende = Object.fromEntries(Object.entries(gruende).sort((x, y) => y[1] - x[1]).slice(0, 15));
    } else {
      const g = get().gameState;
      const sess = await runTransferWindowSession(baueNachkaufSitzung({ saveId, seasonId: seasonId1, persistence, kiTeamIds: ermittleKiTeamIds(g) }));
      drStatus = `runTransferWindowSession Kaeufe=${sess.appliedBuys}`;
      run.cWarnungen = sess.warnings.slice(0, 20);
    }
    const dr = { status: drStatus };
    log(`Kaderbau ${VARIANTE}: ${dr.status}`);
    run.draftArt = VARIANTE === "A" ? DRAFT_ART : null;
    run.draftLaufzeitMs = Date.now() - draftStart;
    log(`Kaderbau-Laufzeit ${(Number(run.draftLaufzeitMs) / 1000).toFixed(1)}s`);
    gs = get().gameState;
    run.draftAbdeckung = abdeckung(gs);
    run.ligaDraft = gs.seasonState.ligaDraft
      ? {
          status: gs.seasonState.ligaDraft.status,
          runden: gs.seasonState.ligaDraft.runde,
          teams: Object.fromEntries(Object.values(gs.seasonState.ligaDraft.teams).map((t) => [t.teamId, { picks: t.picks, grund: t.fertigGrund }])),
          verlauf: gs.seasonState.ligaDraft.verlauf.map((e) => [e.runde, e.platz, e.teamId, e.art, e.playerId, e.abloese]),
        }
      : null;
    run.teamCount = gs.teams.length;
    run.ligaAssignment = Object.fromEntries(gs.teams.map((t) => [t.teamId, getLeagueOf(gs, t.teamId)]));
    phasen["s1_01_nach_draft"] = { snap: snap(gs), staerkeDetail: staerkeDetail(gs), transfers: transfers(gs, "*", 0) };
    log(`Nach Draft: Σ Kasse ${r2(gs.teams.reduce((s, t) => s + t.cash, 0))}, Kader Ø ${r2(gs.rosters.length / gs.teams.length)}`);
    schreibe();
    if (STOP_AFTER === "draft") { log("stop-after draft erreicht"); finish(); return; }
  }
  const startSaison = RESUME ? Number(arg("start-season", "1")) : 1;

  for (let saison = startSaison; saison <= SEASONS; saison += 1) {
    const sid = get().gameState.season.id;
    const praefix = `s${saison}`;
    const transferBeginn = get().gameState.transferHistory.length;
    const imMittenDerSaison = RESUME && saison === startSaison && !arg("skip-kauf", "");
    void imMittenDerSaison;
    if (saison > 1 && !arg("skip-kauf", "")) {
      // Kaufphase der KI in der neuen Saison -- derselbe Dienst wie die Route.
      const vorKauf = get().gameState;
      phasen[`${praefix}_00_vor_kaufphase`] = { snap: snap(vorKauf) };
      const sumVor = r2(vorKauf.teams.reduce((s, t) => s + t.cash, 0));
      if (STOP_AFTER === "vorkauf") { schreibe(); log("stop-after vorkauf erreicht (SQLite mit --keep aufheben, dann je Variante --resume <saveId> --start-season 2)"); finish(); return; }
      // Wiederaufnahme nach einem Abbruch MITTEN in der Kaufphase (OOM im geteilten Speicher, 29.11.): der Lauf-Datensatz steht noch auf
      // "running" und wuerde die Kaufphase ueberspringen (`ai_preseason_already_running`). Nur im Messlauf: Datensatz loeschen, die
      // Kaufphase setzt auf dem bisher gekauften Stand fort.
      const offenerLauf = RESUME ? vorKauf.seasonState.aiPreseasonAutomationRuns?.[sid] : null;
      if (offenerLauf?.status === "running") {
        const rest = { ...(vorKauf.seasonState.aiPreseasonAutomationRuns ?? {}) };
        delete rest[sid];
        persistence.saveSingleplayerState(saveId, { ...vorKauf, seasonState: { ...vorKauf.seasonState, aiPreseasonAutomationRuns: rest } });
        log(`${praefix} Kaufphase: abgebrochenen Lauf-Datensatz entfernt (Wiederaufnahme)`);
      }
      const ergebnis = await fuehreKiPreseasonLaufAus({ saveId, seasonId: sid, scope: { room: null, participant: null, activeOwnerId: null }, persistence });
      log(`${praefix} Kaufphase: ${ergebnis.body.reason ?? ergebnis.body.run?.status} (skipped=${ergebnis.body.skipped}) Käufe=${ergebnis.body.run?.transferBuysApplied}`);
      const nach = get().gameState;
      phasen[`${praefix}_01_nach_kaufphase`] = {
        snap: snap(nach), staerkeDetail: staerkeDetail(nach), transfers: transfers(nach, sid, transferBeginn),
        lauf: ergebnis.body.run, sumKasseVor: sumVor, phase: nach.gamePhase, vorstand: vorstandStatistik(nach),
      };
      schreibe();
    }
    const mdIds = get().gameState.season.matchdayIds;
    const ersterIdx = RESUME && saison === startSaison ? Math.max(0, mdIds.indexOf(get().gameState.matchdayState.matchdayId)) : 0;
    if (ersterIdx > 0 && !phasen[`${praefix}_02_saisonstart`]) {
      // Fortsetzung mitten in der Saison: Saisonstart-Stand = Stand nach dem Draft (zwischen Draft und Spieltag 1 laeuft keine Buchung).
      phasen[`${praefix}_02_saisonstart`] = { snap: (phasen["s1_01_nach_draft"] as { snap: unknown }).snap, seasonId: sid, hinweis: "aus s1_01_nach_draft uebernommen (Wiederaufnahme)" };
      phasen[`${praefix}_02b_wiederaufnahme_stand`] = { snap: snap(get().gameState), naechsterSpieltagIndex: ersterIdx };
    } else if (!(RESUME && saison === startSaison && phasen[`${praefix}_02_saisonstart`])) {
      phasen[`${praefix}_02_saisonstart`] = { snap: snap(get().gameState), seasonId: sid, marketing: marketingMessung(get().gameState) };
    }
    schreibe();
    if (STOP_AFTER === "kaufphase" && saison === 2) { log("stop-after kaufphase erreicht"); break; }

    // Spieltage
    const md = get().gameState.season.matchdayIds.length;
    const kasseJeSpieltag: Record<string, number[]> = {};
    // Chris 22.11.: gleichzeitig verletzte Spieler je Team und Spieltag (Verletzt/Genesend laut Verfuegbarkeitsstand) - Entscheidung, ob 14 als Kadergrenze reicht.
    const verletztJeSpieltag: Record<string, number[]> = {};
    /** Kader-Messung (28.11.): mittlere Erschoepfung des Kaders je Team und Spieltag (Last). */
    const erschoepfungJeSpieltag: Record<string, number[]> = {};
    const ts = Date.now();
    for (let i = ersterIdx; i < md; i += 1) {
      const cur = get();
      const matchdayId = cur.gameState.matchdayState.matchdayId;
      const lauf = await runLocalMatchdayAutoRun(
        { saveId, seasonId: sid, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
          options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false, arenaModus: ARENA_MODUS } },
        persistence,
      );
      if (!lauf.ok) { log(`${matchdayId} blockiert: ${lauf.blockingReasons.slice(0, 3).join(" | ")}`); break; }
      const adv = await executeMatchdayAdvance({ saveId, seasonId: sid, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
      if (!adv.ok || !adv.applied) { log(`Wechsel blockiert: ${adv.blockingReasons.join(" | ")}`); break; }
      for (const t of get().gameState.teams) (kasseJeSpieltag[t.teamId] ??= []).push(r2(t.cash));
      {
        const g = get().gameState;
        const roster = new Set(g.rosters.map((r) => `${r.teamId}|${r.playerId}`));
        const je: Record<string, number> = {};
        for (const a of g.seasonState.playerAvailabilityState ?? []) {
          if ((a.injuryStatus === "injured" || a.injuryStatus === "recovering") && roster.has(`${a.teamId}|${a.playerId}`)) je[a.teamId] = (je[a.teamId] ?? 0) + 1;
        }
        for (const t of g.teams) (verletztJeSpieltag[t.teamId] ??= []).push(je[t.teamId] ?? 0);
        if (KADER_MESSUNG) {
          const ersch: Record<string, number[]> = {};
          for (const a of g.seasonState.playerAvailabilityState ?? []) {
            if (roster.has(`${a.teamId}|${a.playerId}`)) (ersch[a.teamId] ??= []).push(a.fatigue ?? 0);
          }
          for (const t of g.teams) {
            const w = ersch[t.teamId] ?? [];
            (erschoepfungJeSpieltag[t.teamId] ??= []).push(r2(w.reduce((x, y) => x + y, 0) / Math.max(1, w.length)));
          }
        }
      }
      if ((i + 1) % 5 === 0) log(`${praefix} Spieltag ${i + 1}/${md} (${((Date.now() - ts) / 1000).toFixed(0)}s)`);
    }
    const vorAbschluss = get().gameState;
    phasen[`${praefix}_03_nach_spieltagen`] = {
      snap: snap(vorAbschluss), kasseJeSpieltag, verletztJeSpieltag, marketing: marketingMessung(vorAbschluss),
      ...(PUNKTE_MESSUNG ? { punkte: punkteMessung(vorAbschluss) } : {}),
      ...(KADER_MESSUNG
        ? {
            formLast: berechneFormLastKennzahlen(vorAbschluss),
            erschoepfungJeSpieltag,
            rho: berechneRhoJeDisziplin(vorAbschluss),
            optJeTeam: Object.fromEntries(vorAbschluss.teamIdentities.map((i) => [i.teamId, i.playerOpt ?? null])),
          }
        : {}),
      sponsorEvents: (vorAbschluss.seasonState.sponsorEvents ?? []).filter((e) => (e as { seasonId?: string }).seasonId === sid || true).length,
      sponsorRegel: sponsorRegelFuer(vorAbschluss),
      sponsorTopf: vorAbschluss.seasonState.sponsorRegel?.eingefroren ?? null,
      sponsorTermine: (vorAbschluss.seasonState.sponsorRegel?.termine ?? []).map((t) => ({ id: t.id, team: t.teamId, status: t.status, von: t.entschiedenVon ?? null })),
    };
    schreibe();
    // Basis fuer paarweise Vergleiche des Saisonwechsels (Transferfenster, `scripts/miss-transferfenster-gemeinsam.ts`):
    // nach den Spieltagen von Saison 1 aufhoeren, vor Abschluss und Saisonende-Kette.
    if (STOP_AFTER === "spieltage" && saison === 1) { log("stop-after spieltage erreicht"); finish(); return; }

    // Saisonabschluss
    const comp = await runLocalSeasonCompletion(
      { saveId, seasonId: sid, source: "sqlite", execute: true, dryRun: false, confirmToken: SEASON_COMPLETION_CONFIRM_TOKEN }, persistence);
    log(`${praefix} Saisonabschluss: ok=${comp.ok} applied=${comp.applied} ${comp.blockingReasons?.join("|") ?? ""}`);
    const hops: { von: string; nach: string; sumKasse: number }[] = [];
    const nachComp = get().gameState;
    phasen[`${praefix}_04_nach_abschluss`] = {
      snap: snap(nachComp), phase: nachComp.gamePhase, guv: guvSnapshot(nachComp), kontoauszug: kontoauszugSummen(nachComp, sid),
      // SPONSOR-TOPF (24.11.): gebuchte Sponsor-Summe je Team und die Verteilung der Farb-Toepfe (Summe je Topf = Topf).
      sponsorCashJeTeam: Object.fromEntries(getSeasonSponsorCashByTeam(nachComp)),
      farbToepfe: sponsorRegelFuer(nachComp) === "topf" ? topfFarbVerteilung(nachComp)?.toepfe ?? null : null,
    };
    schreibe();
    // Flip-Lauf (--flip-sponsor): Saison 1 lief im alten System (OLY_SPONSOR_REGEL=aus beim Anlegen), ab dem Saisonwechsel gilt die Topf-Regel.
    if (process.argv.includes("--flip-sponsor")) delete process.env.OLY_SPONSOR_REGEL;
    // Saisonende-Kette
    for (let hop = 1; hop <= 12; hop += 1) {
      const aktuell = get();
      if (!isSeasonEndPhase(aktuell.gameState.gamePhase)) break;
      const von = String(buildSeasonTransitionPreview(aktuell).transition.currentStep);
      const erg = await advanceSeasonTransitionStep(aktuell, persistence);
      if (!erg.applied) { log(`${praefix} Kette haelt bei ${von}: ${erg.blockingReasons.join(",")}`); break; }
      const g = get().gameState;
      hops.push({ von, nach: String(erg.transition.currentStep), sumKasse: r2(g.teams.reduce((s, t) => s + t.cash, 0)) });
      log(`${praefix} Kette ${von} -> ${erg.transition.currentStep}, Phase ${g.gamePhase}`);
      phasen[`${praefix}_05_kette_${hop}_${von}`] = { snap: snap(g), phase: g.gamePhase, season: g.season.id };
    }
    const ende = get().gameState;
    phasen[`${praefix}_06_ende_kette`] = {
      snap: snap(ende), hops, phase: ende.gamePhase, seasonId: ende.season.id,
      transfers: transfers(ende, sid, transferBeginn),
    };
    schreibe();

    if (saison < SEASONS && ende.season.id === sid) {
      // Wechsel in die neue Saison, falls die Kette ihn nicht schon gemacht hat
      const { applyPreSeasonNextSeasonSetupLightweight, buildPreSeasonNextSeasonSetupToken } = await import("@/lib/season/preseason-workflow-service");
      const tok = buildPreSeasonNextSeasonSetupToken(get()).confirmToken;
      const s = applyPreSeasonNextSeasonSetupLightweight(get(), tok, persistence);
      log(`${praefix} Saisonwechsel: applied=${s.applied} ${s.blockingReasons?.join("|") ?? ""}`);
      if (!s.applied) break;
      phasen[`${praefix}_07_nach_saisonwechsel`] = { snap: snap(get().gameState), season: get().gameState.season.id, finanzenJeSpieltag: get().gameState.seasonState.finanzenJeSpieltag ?? null };
      schreibe();
    }
    if (get().gameState.season.id === sid && saison < SEASONS) { log("Saison hat nicht gewechselt, Abbruch"); break; }
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
