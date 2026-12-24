/**
 * BUDGET-GESPRAECH MIT DEM VORSTAND (23.11., Chris 22.11.: „das budget von gehalt und transfers schon in S1 einfuehren … ein screen,
 * wo man als menschlicher spieler erstmal die budgets mit dem vorstand verhandelt“, „ja S1 auch mit Vertrauen aus Identitaet, nicht 100 %“).
 * Konzept: docs/design/budget-gespraech-s1-22-11.md, Mockup: public/mockups/budget-gespraech-22-11.html.
 *
 * Ein GEFUEHRTER Antrag (mehrere Bitten und Zusagen, ein Urteil) auf derselben Regel wie `beurteileGespraech`:
 *   Gewicht = Vertrauen x 2 + Wert der Zusagen (je Charakter), Preis = Summe der Bitten.
 *   Gewicht >= Preis -> Zusage; Luecke <= 10 und Zusagen decken -> Gegenangebot; sonst Ablehnung. Kein Wuerfel.
 *
 * KEINE ZWEITE WAHRHEIT: die Wirkung laeuft ueber die vorhandenen Felder in `seasonState.vorstandBudget`
 * (`stufenAnhebung`, `stufenSenkung`, `ruecklageVoll`, `ruecklageAngezapft`, `alleAufEineKarte`, `umschichtung`); die gezeigten Zahlen
 * kommen aus `berechneVorstandBudgetStand` auf dem Stand NACH der Wahl — gezeigt = gebucht. Der Stempel `seasonState.budgetVereinbarung`
 * ist das Protokoll und das Tor vor Draft (Saison 1) bzw. Transferfenster (ab Saison 2).
 *
 * Das Gespraech zaehlt NICHT als eines der zwei Gespraeche je Saison (PM-Entscheid 23.11., Frage 4). Alles hier ist rein
 * (GameState rein, GameState raus); persistiert wird in `app/api/finance/vorstand/route.ts` hinter `authorizeServerRoomWrite`.
 */

import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { startZielFuer } from "@/lib/board/start-ziele-stand";
import { getauschtesRangZiel, ligaGroesseVon, vereinbarteZielVerschiebung } from "@/lib/finance/vereinbartes-ziel";
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { weltBoerseFuer } from "@/lib/resolve/welt-boerse";
import { NULA_BUY_TRANSFER_SOURCE } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { frischeVerschobenesZielAuf, getTeamObjectives } from "@/lib/board/team-season-objectives-service";
import type {
  BudgetVereinbarungStempel,
  GameState,
  VorstandBudgetZustand,
  VorstandZusageArt,
} from "@/lib/data/olyDataTypes";
import {
  beantrageAlleAufEineKarte,
  kiCharakter,
  setzeUmschichtung,
  zapfeRuecklageAn,
} from "@/lib/finance/vorstand-budget-aktionen";
import {
  investitionAnteilWirksam,
  ANZAPFEN_VERTRAUEN_JE_VIERTEL,
  berechneVorstandBudgetStand,
  lesVorstandZustand,
  QUOTEN_STUFEN,
  S1_QUOTE_UNTERGRENZE,
  stufeFuerVertrauen,
  VORSTAND_STUFEN,
  type VorstandBudgetStand,
} from "@/lib/finance/vorstand-budgetfreigabe";
import {
  ANZAPF_FAKTOR,
  BITTE_PREIS,
  BUDGET_PREIS_ZIEL_SENKEN,
  BUDGET_ZUSAGE_WERT,
  festerBittePreis,
  gegenangebotSpanneFuer,
  vertrauensGewicht,
  gespraechCharakter,
  imFenster,
  ZUSAGE_WERT,
  type GespraechCharakter,
} from "@/lib/finance/vorstand-gespraech";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { anzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import { wendeOfficeBudgetZusagen } from "@/lib/finance/vorstand-gespraech-budget-zusagen";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { toepfeAbSaison1 } from "@/lib/resolve/wirtschafts-regeln";
import { budgetHebelAktivFuer } from "@/lib/resolve/budget-hebel";
import { vorstandZielZusageAktivFuer } from "@/lib/resolve/vorstand-ziel-zusage";
import {
  AMBITION_FOLGE,
  AMBITION_PLAETZE,
  AMBITION_PREIS_ZIEL_TIEF,
  AMBITION_ZUSAGE_STUFE_TIEF,
  AMBITION_ZUSAGE_ZIEL,
  ambitionPreisHoch,
  ambitionSchrittAusAmbition,
  charakterPreis,
  GEHALTSRAHMEN_FOLGE_VERFEHLT,
  GEHALTSRAHMEN_PREIS_GRUND,
  GEHALTSRAHMEN_ZUSAGE,
  INVESTITION_FOLGE,
  INVESTITION_ZUSAGE,
  quoteFuerSchritt,
  RUECKLAGE_ANZAPF_ANTEIL,
  RUECKLAGE_ANZAPF_VIERTEL,
  RUECKLAGE_SOFORT,
  RUECKLAGE_ZUSAGE,
  type AmbitionSchritt,
  type GehaltsrahmenStufe,
  type InvestitionStufe,
} from "@/lib/finance/budget-hebel-tabellen";
import { ruecklageImStartdraftFest } from "@/lib/finance/draft-ruecklage";

export type BudgetAmbition = "tief" | "ziel" | "hoch" | "alles";
export type BudgetRuecklage = "eisern" | "vorsichtig" | "normal" | "locker" | "mutig";
export type BudgetZusage = "deckel" | "vertrauen";

export type BudgetWahl = {
  ambition: BudgetAmbition;
  ruecklage: BudgetRuecklage;
  /** + = Transfer -> Gehalt (C Jahresgehalt). */
  umschichtung: number;
  /** Zusagen, die der Vorstand beim Gegenangebot zusaetzlich verlangt (oder die der Mensch von sich aus gibt). */
  zusagen: BudgetZusage[];
  /** BUDGET-HEBEL (13.12.): Schritte gegen den Vorschlag (−2 Sicherheitskurs … +2 Angriff); fehlt er, gilt `ambition` (tief −1, hoch +1). */
  ambitionSchritt?: AmbitionSchritt;
  /** BUDGET-HEBEL: Gehaltsrahmen; fehlt er, gilt die Zusage „deckel“ als „Diszipliniert“, sonst der Vorschlag. */
  gehaltsrahmen?: GehaltsrahmenStufe;
  /** BUDGET-HEBEL: gebundener Anteil des Transfertopfs fuer Arena und Gebaeude. */
  investition?: InvestitionStufe;
};

/** Ein Schritt des Gegenangebots unter der Hebel-Regel: welcher Hebel, was in Worten, wie viele Punkte, und was er an der Wahl aendert. */
export type BudgetSchritt = {
  hebel: "ruecklage" | "gehaltsrahmen" | "investition" | "extra";
  text: string;
  punkte: number;
  patch: Partial<BudgetWahl>;
};

/** Die Wahl in der Form der Hebel-Regel (alle vier Hebel gesetzt, „deckel“ ist der Gehaltsrahmen). */
export type BudgetWahlHebel = {
  alles: boolean;
  schritt: AmbitionSchritt;
  ruecklage: BudgetRuecklage;
  gehaltsrahmen: GehaltsrahmenStufe;
  investition: InvestitionStufe;
  vertrauen: boolean;
  umschichtung: number;
};

export function normalisiereHebelWahl(wahl: BudgetWahl): BudgetWahlHebel {
  const alles = wahl.ambition === "alles";
  return {
    alles,
    schritt: alles ? 0 : wahl.ambitionSchritt ?? ambitionSchrittAusAmbition(wahl.ambition),
    ruecklage: alles ? "normal" : wahl.ruecklage,
    gehaltsrahmen: wahl.gehaltsrahmen ?? (wahl.zusagen.includes("deckel") ? "diszipliniert" : "vorschlag"),
    investition: wahl.investition ?? 0,
    vertrauen: wahl.zusagen.includes("vertrauen"),
    umschichtung: wahl.umschichtung,
  };
}

/** Punkte einer Stufe je Charakter: Zusage positiv (bringt Gewicht), Bitte negativ (kostet Preis). */
export function punkteRuecklage(stufe: BudgetRuecklage, charakter: GespraechCharakter): number {
  if (stufe === "eisern" || stufe === "vorsichtig") return RUECKLAGE_ZUSAGE[stufe][charakter];
  if (stufe === "locker" || stufe === "mutig") return -r1(RUECKLAGE_ANZAPF_VIERTEL[stufe] * BITTE_PREIS.anzapfJeViertel * ANZAPF_FAKTOR[charakter]);
  return 0;
}
export function punkteGehaltsrahmen(stufe: GehaltsrahmenStufe, charakter: GespraechCharakter): number {
  if (stufe === "stars" || stufe === "grosszuegig") return -charakterPreis(GEHALTSRAHMEN_PREIS_GRUND[stufe], charakter);
  if (stufe === "diszipliniert" || stufe === "sparkurs") return GEHALTSRAHMEN_ZUSAGE[stufe][charakter];
  return 0;
}
export function punkteInvestition(stufe: InvestitionStufe, charakter: GespraechCharakter): number {
  return stufe === 0 ? 0 : INVESTITION_ZUSAGE[stufe][charakter];
}
/**
 * Punkte der Ambition-Stufe: Zusage minus Bitte (negativ = kostet). `null`, wenn die Stufe bei diesem Vorschlag nicht geht.
 *
 * `geldStufen` ist, um wie viele Stufen der Leiter die Freigabe wirklich wandert. Mit `zielAuchOhneGeld` (Regel VORSTAND_ZIEL_ZUSAGE) darf
 * sie kleiner als der Schritt sein: das höhere Ziel wird dann nur versprochen, bezahlt wird nur das Geld, das es wirklich gibt.
 */
export function punkteAmbition(
  schritt: AmbitionSchritt,
  charakter: GespraechCharakter,
  q0: number,
  saisonNr: number,
  zielRang: number | null,
  zielAuchOhneGeld = false,
): { punkte: number; bitte: number; zusage: number; quote: number; geldStufen: number } | null {
  let geldStufen: AmbitionSchritt = schritt;
  let quote = quoteFuerSchritt(q0, schritt, saisonNr, S1_QUOTE_UNTERGRENZE);
  if (schritt > 0) {
    const plaetze = zielRang != null && zielRang > 1 ? Math.min(schritt, zielRang - 1) : 0;
    // Ohne Geld zählt nur ein Ziel, das wirklich so viele Plätze höher liegt (sonst wäre +2 dasselbe wie +1).
    if (quote == null && zielAuchOhneGeld && plaetze === schritt) {
      const eine = schritt === 2 ? quoteFuerSchritt(q0, 1, saisonNr, S1_QUOTE_UNTERGRENZE) : null;
      geldStufen = eine != null ? 1 : 0;
      quote = eine ?? quoteFuerSchritt(q0, 0, saisonNr, S1_QUOTE_UNTERGRENZE);
    }
    if (quote == null) return null;
    const bitte = geldStufen > 0 ? ambitionPreisHoch(q0, geldStufen as 1 | 2) : 0;
    const zusage = plaetze >= 1 ? AMBITION_ZUSAGE_ZIEL[plaetze as 1 | 2][charakter] : 0;
    return { punkte: zusage - bitte, bitte, zusage, quote, geldStufen };
  }
  if (quote == null) return null;
  if (schritt === 0) return { punkte: 0, bitte: 0, zusage: 0, quote, geldStufen: 0 };
  const n = (-schritt) as 1 | 2;
  const bitte = AMBITION_PREIS_ZIEL_TIEF[n][charakter];
  const zusage = AMBITION_ZUSAGE_STUFE_TIEF[n];
  return { punkte: zusage - bitte, bitte, zusage, quote, geldStufen };
}

/** Der Vorschlag des Vorstands: keine Bitte ueber ihn hinaus. */
export const BUDGET_VORSCHLAG: BudgetWahl = { ambition: "ziel", ruecklage: "normal", umschichtung: 0, zusagen: [] };

/**
 * Womit das Gespraech am Bildschirm beginnt: Vorschlag des Vorstands, aber mit der Aufteilung, die der
 * Manager unter Finanzen → Budgets schon eingestellt hat. Sonst setzte die Unterschrift sie still auf 0
 * zurueck (Spieltest 22.12.).
 */
export function budgetStartWahl(gameState: GameState, teamId: string): BudgetWahl {
  return { ...BUDGET_VORSCHLAG, umschichtung: lesVorstandZustand(gameState, teamId).umschichtung };
}

export const BUDGET_ZUSAGE_TEXT: Record<BudgetZusage, string> = {
  deckel: "Gehaltsdeckel (kein Umschichten ins Gehalt)",
  vertrauen: "Vertrauen einsetzen (−0,25)",
};

/** Ids der Ziele aus dem Budget-Gespraech. Ihre Vertrauens-Deltas wirken erst bei der naechsten Festlegung (nicht in der laufenden Quote). */
export const BUDGET_ZIEL_TIEF_ID = "vorstand-budget-ziel-tief";
export const BUDGET_RUECKLAGE_VOLL_ID = "vorstand-budget-ruecklage-voll";

export type BudgetPosten = { text: string; punkte: number };

export type BudgetUrteil = {
  charakter: GespraechCharakter;
  vertrauen: number | null;
  /** Quote des Vorstands-Vorschlags (nach Vertrauen, ohne Wahl). */
  quoteBasis: number;
  bitten: BudgetPosten[];
  zusagen: BudgetPosten[];
  preis: number;
  basis: number;
  gewicht: number;
  luecke: number;
  urteil: "zustimmung" | "gegenangebot" | "ablehnung";
  /** Zusagen, die der Vorstand beim Gegenangebot zusaetzlich will. */
  vorschlag: BudgetZusage[];
  sperre: string | null;
  /** Zielrang dieser Wahl (null, wenn es kein Rang-Ziel gibt). */
  zielRang: number | null;
  /** Vertrauen bei erreichtem / verfehltem Ziel und sofort (Rücklage, Zusagen; gebucht bei der naechsten Festlegung). */
  folge: { ok: number; nein: number; sofort: number };
  /** Der Stand, der NACH dieser Wahl gilt (bei Ablehnung: der Vorschlag). */
  stand: VorstandBudgetStand;
  /** Der Stand des Vorschlags, zum Vergleich. */
  standVorschlag: VorstandBudgetStand;
  /** Die Wahl, die tatsaechlich wirkt (bei Zusage die gewaehlte, sonst der Vorschlag). */
  wirksam: BudgetWahl;
  /** BUDGET-HEBEL: rechnet dieses Urteil mit den vier Hebeln? */
  hebel: boolean;
  /** BUDGET-HEBEL: das Gegenangebot als Hebel-Schritte (leer ohne Gegenangebot); `vorschlag` bleibt dann leer. */
  gegenangebot: BudgetSchritt[];
  /** BUDGET-HEBEL: der Stand, der gaelte, WENN der Vorstand zusagte (bei Zusage gleich `stand`); `null` ohne Hebel-Regel. */
  standAntrag: VorstandBudgetStand | null;
  /** BUDGET-HEBEL: Vertrauen am Saisonende, wenn das gebundene Geld investiert wurde / nicht (null ohne Bindung). */
  investFolge: { ok: number; nein: number } | null;
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

function saisonNr(gameState: GameState): number {
  return Number(/(\d+)\s*$/.exec(gameState.season?.id ?? "")?.[1] ?? 1);
}

function hoehereQuote(q: number): number {
  return QUOTEN_STUFEN.find((x) => x > q + 1e-9) ?? 1;
}

/* ============================================================== Rang-Ziel */

/** Der Rang, den der Vorstand erwartet (verbindliches Rang-Ziel dieser Saison), sonst null. */
export function vorstandZielRang(gameState: GameState, teamId: string): number | null {
  const lies = (wert: unknown): number | null => {
    if (typeof wert === "number" && Number.isFinite(wert)) return wert;
    if (typeof wert === "string") {
      const m = /(\d+)/.exec(wert);
      if (m) return Number(m[1]);
    }
    return null;
  };
  const getauscht = getauschtesRangZiel(gameState, teamId);
  if (getauscht != null) return getauscht;
  // START_ZIELE (22.12.): steht seit dem Anlegen fest, ueberall dieselbe Zahl.
  const fest = startZielFuer(gameState, teamId);
  if (fest) return fest.rang;
  // Saison 1 vor dem Draft: kein Kader, also keine Staerke. Der Vorstand erwartet nach dem Startbudget (Rang in der Liga), mit demselben
  // Abstand wie das Erwartungsziel `expectation-rank` (1 + Ambition / 3 Plaetze besser). Nach dem Draft gilt das echte Ziel.
  if (gameState.rosters.filter((r) => r.teamId === teamId).length < 1) {
    const start = schaetzeStartZielRang(gameState, teamId);
    if (start != null) return start;
  }
  const ziele = (gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => o.seasonId === gameState.season.id && o.teamId === teamId);
  const gespeichert = ziele.find((o) => !o.optional && (o.objectiveId === "expectation-rank" || /^sport-rank-\d+$/.test(o.objectiveId)));
  if (gespeichert) return gespeichert.vorstandRang ?? lies(gespeichert.targetValue);
  // Frisch gerechnet (Saison 1 vor dem Draft gibt es noch keine gespeicherten Ziele). Der Rang haengt nicht an der Wahl, deshalb je
  // Kaderstand einmal (die Stempel-Schleife ueber 32 Teams baut sonst 32 Mal die ganze Zielliste der Liga).
  const bekannt = RANG_CACHE.get(gameState.rosters);
  if (bekannt?.has(teamId)) return bekannt.get(teamId) ?? null;
  let rang: number | null = null;
  try {
    const frisch = getTeamObjectives(gameState, teamId).find((o) => !o.optional && (o.objectiveId === "expectation-rank" || /^sport-rank-\d+$/.test(o.objectiveId)));
    rang = frisch ? (frisch.vorstandRang ?? lies(frisch.targetValue)) : null;
  } catch {
    rang = null;
  }
  const karte = bekannt ?? new Map<string, number | null>();
  karte.set(teamId, rang);
  RANG_CACHE.set(gameState.rosters, karte);
  return rang;
}

const RANG_CACHE = new WeakMap<object, Map<string, number | null>>();

/** Erwartetes Rang-Ziel vor dem ersten Pick: Rang des Startbudgets in der eigenen Liga, abzueglich des Abstands `1 + Ambition / 3`. */
function schaetzeStartZielRang(gameState: GameState, teamId: string): number | null {
  const teams = gameState.teams;
  const liga = isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamId) : null;
  const gleiche = teams.filter((t) => !liga || getLeagueOf(gameState, t.teamId) === liga);
  const wert = (t: { budget?: number; cash?: number }) => t.budget ?? t.cash ?? 0;
  const ich = gleiche.find((t) => t.teamId === teamId);
  if (!ich || gleiche.length < 2) return null;
  const rang = 1 + gleiche.filter((t) => t.teamId !== teamId && wert(t) > wert(ich)).length;
  const amb = gameState.teamIdentities?.find((i) => i.teamId === teamId)?.ambition;
  const ambition = typeof amb === "number" ? (amb > 10 ? amb / 10 : amb) : 5;
  const abstand = Math.max(1, Math.round(1 + ambition / 3));
  return Math.min(gleiche.length, Math.max(1, rang - abstand));
}

/**
 * Von welchem Rang aus „höher“ noch etwas bewegt: ist ein höheres Ziel schon zugesagt (Office-Gespräch), bindet das Budget-Gespräch keins
 * mehr und darf dafür auch nichts anrechnen (wie bei Rang 1). `basis` = Stand ohne die Wahl dieses Gesprächs (`ohneWahl`).
 */
export function zielRangFuerHoeher(basis: GameState, teamId: string, zielRang: number | null): number | null {
  if (zielRang == null) return null;
  return lesVorstandGespraech(basis, teamId).zusagen.some((x) => x.art === "zielhoch") ? 1 : zielRang;
}

/* ============================================================== Zustand */

/**
 * Was das Office-Gespraech mit dem Vorstand in dieser Saison schon ZUGESAGT hat (Stufe angehoben, Ruecklage angezapft, „Alles“). Das Gespraech ist
 * verbraucht, deshalb darf das Budget-Gespraech diese Zusagen beim Neuverhandeln nicht zuruecksetzen (vorher verschwand das angezapfte Geld).
 */
function officeZugestaendnisse(gameState: GameState, teamId: string, z: VorstandBudgetZustand): Partial<VorstandBudgetZustand> {
  const bekommen = new Set(lesVorstandGespraech(gameState, teamId).protokoll.filter((p) => p.ausgang === "zustimmung").flatMap((p) => p.bitten ?? [p.bitte]));
  return {
    ...(bekommen.has("stufe") ? { stufenAnhebung: z.stufenAnhebung } : {}),
    ...(bekommen.has("anzapf") ? { ruecklageAngezapft: z.ruecklageAngezapft, vertrauensKosten: z.vertrauensKosten } : {}),
    ...(bekommen.has("alles") ? { alleAufEineKarte: z.alleAufEineKarte } : {}),
  };
}

/** Der Zustand ohne jede Wahl dieses Gespraechs (Ruecklage, Umschichten, Stufen, „Alles“ zurueck), Protokoll bleibt. */
export function ohneWahl(gameState: GameState, teamId: string): GameState {
  const z = lesVorstandZustand(gameState, teamId);
  const frisch: VorstandBudgetZustand = {
    ...z,
    umschichtung: 0,
    ruecklageAngezapft: 0,
    vertrauensKosten: 0,
    alleAufEineKarte: null,
    stufenAnhebung: 0,
    stufenSenkung: 0,
    ruecklageVoll: false,
    zielTief: null,
    quoteSchritte: 0,
    ruecklageStufe: null,
    gehaltsRahmen: null,
    gehaltsRahmenZielRang: null,
    investitionAnteil: 0,
    investitionBetrag: 0,
    letzterAntragAbgelehnt: null,
    tisch: undefined,
    ...officeZugestaendnisse(gameState, teamId, z),
  };
  const alt = gameState.seasonState.budgetVereinbarung?.[teamId];
  let gs: GameState = {
    ...gameState,
    seasonState: { ...gameState.seasonState, vorstandBudget: { ...(gameState.seasonState.vorstandBudget ?? {}), [teamId]: frisch } },
  };
  // Zusagen, die ein frueheres Budget-Gespraech gebunden hat, fallen beim Neuverhandeln weg (die des Office-Gespraechs bleiben).
  if (alt && alt.seasonId === gameState.season.id && alt.zusagen.length > 0) {
    const g = lesVorstandGespraech(gs, teamId);
    gs = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        vorstandGespraeche: {
          ...(gs.seasonState.vorstandGespraeche ?? {}),
          [teamId]: { ...g, zusagen: g.zusagen.filter((x) => !alt.zusagen.includes(`budget:${x.art}`)) },
        },
      },
    };
  }
  // Die vom Verhandlungstisch erteilte Liebling-Freigabe faellt beim Neuverhandeln weg (die des Office-Gespraechs bleibt).
  if (z.seasonId === gameState.season.id && z.tisch?.lieblingFreigegeben) {
    const g = lesVorstandGespraech(gs, teamId);
    if (g.lieblingFreigegeben && !g.protokoll.some((e) => (e.bitten ?? [e.bitte]).includes("liebling") && e.ausgang === "zustimmung")) {
      gs = { ...gs, seasonState: { ...gs.seasonState, vorstandGespraeche: { ...(gs.seasonState.vorstandGespraeche ?? {}), [teamId]: { ...g, lieblingFreigegeben: false } } } };
    }
  }
  return gs;
}

function bindeBudgetZusage(gameState: GameState, teamId: string, art: VorstandZusageArt, zielRang?: number, plaetze?: number): GameState {
  const g = lesVorstandGespraech(gameState, teamId);
  if (g.zusagen.some((x) => x.art === art)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      vorstandGespraeche: {
        ...(gameState.seasonState.vorstandGespraeche ?? {}),
        [teamId]: { ...g, zusagen: [...g.zusagen, { art, seit: new Date().toISOString(), ...(zielRang != null ? { zielRang } : {}), ...(plaetze != null && plaetze > 1 ? { plaetze } : {}), ...(art === "zielhoch" && vorstandEinZielAktivFuer(gameState) ? { ersetzt: true } : {}) }] },
      },
    },
  };
}

/** Wendet eine (bereits als zugesagt beurteilte) Wahl an. Reine Funktion; die Wirkfunktionen halten ihre harten Grenzen ein. */
export function wendeWahl(gameState: GameState, teamId: string, wahlRoh: BudgetWahl, quelle: "mensch" | "ki"): { gameState: GameState; gebunden: string[] } {
  const wahl = wirksameRuecklage(gameState, wahlRoh);
  if (budgetHebelAktivFuer(gameState)) return wendeHebelWahl(gameState, teamId, wahl, quelle);
  let gs = ohneWahl(gameState, teamId);
  const gebunden: string[] = [];
  const stand0 = berechneVorstandBudgetStand(gs, teamId);
  const zielRang = vorstandZielRang(gs, teamId);
  const mitZustand = (f: (z: VorstandBudgetZustand) => VorstandBudgetZustand) => {
    const z = lesVorstandZustand(gs, teamId);
    gs = { ...gs, seasonState: { ...gs.seasonState, vorstandBudget: { ...(gs.seasonState.vorstandBudget ?? {}), [teamId]: f(z) } } };
  };
  if (wahl.ambition === "alles") {
    const r = beantrageAlleAufEineKarte(gs, teamId, quelle === "ki" ? "ki" : "mensch", "Im Budget-Gespräch mit dem Vorstand vereinbart.");
    if (r.ok) gs = r.gameState;
  } else {
    if (wahl.ambition === "hoch" && stand0.anteil < 1 - 1e-9) {
      mitZustand((z) => ({ ...z, stufenAnhebung: 1 }));
    }
    if (wahl.ambition === "hoch" && zielRang != null && zielRang > 1 && zielRangFuerHoeher(gs, teamId, zielRang)! > 1) {
      gs = bindeBudgetZusage(gs, teamId, "zielhoch", zielRang - 1);
      gebunden.push("budget:zielhoch");
    }
    if (wahl.ambition === "tief") {
      const tiefer = zielRang == null ? 0 : Math.max(0, Math.min(2, ligaGroesseVon(gs, teamId) - zielRang));
      mitZustand((z) => ({ ...z, stufenSenkung: 1, zielTief: zielRang != null && tiefer > 0 ? { zielRang: zielRang + tiefer, basisRang: zielRang, ...(tiefer < 2 ? { plaetze: tiefer } : {}), ...(vorstandEinZielAktivFuer(gameState) ? { ersetzt: true } : {}) } : null }));
    }
    if (wahl.ruecklage === "vorsichtig") mitZustand((z) => ({ ...z, ruecklageVoll: true }));
    if (wahl.ruecklage === "mutig") {
      const s = berechneVorstandBudgetStand(gs, teamId);
      const r = zapfeRuecklageAn(gs, teamId, r2(s.herleitung.ruecklageZiel * 0.5));
      if (r.ok) gs = r.gameState;
    }
  }
  for (const a of wahl.zusagen) {
    if (a === "deckel") {
      gs = bindeBudgetZusage(gs, teamId, "deckel");
      gebunden.push("budget:deckel");
    }
    if (a === "vertrauen") {
      gs = bindeBudgetZusage(gs, teamId, "vertrauen");
      gebunden.push("budget:vertrauen");
    }
  }
  if (Math.abs(wahl.umschichtung) > 1e-9) {
    const r = setzeUmschichtung(gs, teamId, wahl.umschichtung);
    if (r.ok) gs = r.gameState;
  }
  // Office-Zusagen (Regel „neu“: Stufe tiefer, Rücklage voll) überstehen das Neuverhandeln: `ohneWahl` hat sie zurückgesetzt.
  return { gameState: wendeOfficeBudgetZusagen(gs, teamId), gebunden };
}

/** Wendet eine als zugesagt beurteilte Wahl unter der Hebel-Regel an (vier Hebel). Die Wirkfunktionen halten ihre harten Grenzen ein. */
function wendeHebelWahl(gameState: GameState, teamId: string, wahl: BudgetWahl, quelle: "mensch" | "ki"): { gameState: GameState; gebunden: string[] } {
  let gs = ohneWahl(gameState, teamId);
  const gebunden: string[] = [];
  const w = normalisiereHebelWahl(wahl);
  const zielRang = vorstandZielRang(gs, teamId);
  const saison = saisonNr(gameState);
  const q0 = berechneVorstandBudgetStand(gs, teamId).anteil;
  const mitZustand = (f: (z: VorstandBudgetZustand) => VorstandBudgetZustand) => {
    const z = lesVorstandZustand(gs, teamId);
    gs = { ...gs, seasonState: { ...gs.seasonState, vorstandBudget: { ...(gs.seasonState.vorstandBudget ?? {}), [teamId]: f(z) } } };
  };
  let wirksamerZielRang: number | null = zielRang;
  if (w.alles) {
    const r = beantrageAlleAufEineKarte(gs, teamId, quelle === "ki" ? "ki" : "mensch", "Im Budget-Gespräch mit dem Vorstand vereinbart.");
    if (r.ok) gs = r.gameState;
  } else {
    const hoeherAb = zielRangFuerHoeher(gs, teamId, zielRang);
    const stufe = w.schritt !== 0 ? punkteAmbition(w.schritt, gespraechCharakter(gs, teamId).charakter, q0, saison, w.schritt > 0 ? hoeherAb : zielRang, vorstandZielZusageAktivFuer(gameState)) : null;
    if (stufe) {
      mitZustand((z) => ({ ...z, quoteSchritte: stufe.geldStufen }));
      if (w.schritt > 0 && zielRang != null && zielRang > 1 && hoeherAb! > 1) {
        const plaetze = Math.min(w.schritt, zielRang - 1);
        gs = bindeBudgetZusage(gs, teamId, "zielhoch", zielRang - plaetze, plaetze);
        gebunden.push("budget:zielhoch");
        wirksamerZielRang = zielRang - plaetze;
      }
      if (w.schritt < 0) {
        const plaetze = zielRang == null ? 0 : Math.max(0, Math.min(-AMBITION_PLAETZE[w.schritt], ligaGroesseVon(gs, teamId) - zielRang));
        wirksamerZielRang = zielRang != null ? zielRang + plaetze : null;
        mitZustand((z) => ({ ...z, zielTief: zielRang != null && plaetze > 0 ? { zielRang: zielRang + plaetze, basisRang: zielRang, plaetze, ...(vorstandEinZielAktivFuer(gameState) ? { ersetzt: true } : {}) } : null }));
      }
    }
    if (w.ruecklage === "eisern" || w.ruecklage === "vorsichtig") mitZustand((z) => ({ ...z, ruecklageStufe: w.ruecklage as "eisern" | "vorsichtig" }));
    if (w.ruecklage === "locker" || w.ruecklage === "mutig") {
      const s = berechneVorstandBudgetStand(gs, teamId);
      const r = zapfeRuecklageAn(gs, teamId, r2(s.herleitung.ruecklageZiel * RUECKLAGE_ANZAPF_ANTEIL[w.ruecklage]));
      if (r.ok) gs = r.gameState;
    }
  }
  if (w.gehaltsrahmen !== "vorschlag") {
    mitZustand((z) => ({ ...z, gehaltsRahmen: w.gehaltsrahmen === "vorschlag" ? null : w.gehaltsrahmen, gehaltsRahmenZielRang: wirksamerZielRang }));
    if (w.gehaltsrahmen === "diszipliniert" || w.gehaltsrahmen === "sparkurs") {
      gs = bindeBudgetZusage(gs, teamId, "deckel");
      gebunden.push("budget:deckel");
    }
  }
  if (w.investition > 0) mitZustand((z) => ({ ...z, investitionAnteil: w.investition }));
  if (w.vertrauen) {
    gs = bindeBudgetZusage(gs, teamId, "vertrauen");
    gebunden.push("budget:vertrauen");
  }
  if (Math.abs(w.umschichtung) > 1e-9) {
    const r = setzeUmschichtung(gs, teamId, w.umschichtung);
    if (r.ok) gs = r.gameState;
  }
  if (w.investition > 0) {
    const betrag = berechneVorstandBudgetStand(gs, teamId).hebel?.gebunden ?? 0;
    mitZustand((z) => ({ ...z, investitionBetrag: betrag }));
  }
  // Office-Zusagen (Regel „neu“: Stufe tiefer, Rücklage voll) überstehen das Neuverhandeln: `ohneWahl` hat sie zurückgesetzt.
  return { gameState: wendeOfficeBudgetZusagen(gs, teamId), gebunden };
}

/* ============================================================== Urteil */

/** Die Sperre vor dem Beurteilen: wann das Gespraech gar nicht geht (null = geht). */
export function budgetGespraechSperre(gameState: GameState, teamId: string): string | null {
  if (!toepfeAbSaison1(gameState)) return "In dieser Saison gilt noch der alte Weg: es gibt kein Budget-Gespräch.";
  if (!imFenster(gameState)) return "Das Budget-Gespräch gibt es nur vor dem Draft bzw. im Transferfenster.";
  if (kaeufeDieserSaison(gameState, teamId) > 0) return "Es wurde schon gekauft: die Vereinbarung steht. Nachverhandeln geht im Office (zwei Gespräche je Saison).";
  return null;
}

/**
 * Anzahl Kaeufe dieses Teams in der laufenden Saison (Draft-Picks zaehlen mit). Die Nula-Sonderregel zaehlt NICHT: sie bucht Nula
 * schon beim Anlegen als Kauf von Project Suicide, sonst kaeme dessen Manager nie durch das Gespraech vor dem Draft.
 */
export function kaeufeDieserSaison(gameState: GameState, teamId: string): number {
  return (gameState.transferHistory ?? []).filter(
    (e) => e.seasonId === gameState.season.id && e.transferType === "buy" && e.toTeamId === teamId && e.source !== NULA_BUY_TRANSFER_SOURCE,
  ).length;
}

/**
 * Beurteilt eine Wahl: Preis, Gewicht, Urteil, und den Stand, der danach gilt. Rein lesend. Unter der Regel BUDGET_HEBEL (Stempel im
 * Spielstand) rechnet sie mit vier Hebeln, sonst mit den drei Karten von heute (`beurteileAlt`, bit-gleich zum Stand vor dem Umbau).
 */
export function beurteileBudgetWahl(gameState: GameState, teamId: string, wahl: BudgetWahl): BudgetUrteil {
  const w = wirksameRuecklage(gameState, wahl);
  return budgetHebelAktivFuer(gameState) ? beurteileHebel(gameState, teamId, w) : beurteileAlt(gameState, teamId, w);
}

/** Im Startdraft steht die Ruecklage fest auf „Normal“ (`draft-ruecklage.ts`): jeder Weg, auch der Server, rechnet damit. */
function wirksameRuecklage(gameState: GameState, wahl: BudgetWahl): BudgetWahl {
  return wahl.ruecklage !== "normal" && ruecklageImStartdraftFest(gameState) ? { ...wahl, ruecklage: "normal" } : wahl;
}

function beurteileAlt(gameState: GameState, teamId: string, wahl: BudgetWahl): BudgetUrteil {
  const basisGs = ohneWahl(gameState, teamId);
  const standVorschlag = berechneVorstandBudgetStand(basisGs, teamId);
  const { charakter } = gespraechCharakter(gameState, teamId);
  const vertrauen = standVorschlag.vertrauen;
  const q0 = standVorschlag.anteil;
  const zielRang = vorstandZielRang(basisGs, teamId);
  const bitten: BudgetPosten[] = [];
  const zusagen: BudgetPosten[] = [];
  let sperre: string | null = budgetGespraechSperre(gameState, teamId);
  if (wahl.ambition === "alles") {
    bitten.push({ text: "Alles auf eine Karte", punkte: festerBittePreis(gameState, "alles", charakter) });
    if (vertrauen == null || vertrauen < 4) {
      sperre ??= `Unter Vertrauen 4 gibt es „Alles auf eine Karte“ nicht (jetzt ${vertrauen == null ? "—" : vertrauen.toFixed(1).replace(".", ",")}).`;
    }
  } else {
    if (wahl.ambition === "hoch") {
      if (zielRang != null && zielRangFuerHoeher(basisGs, teamId, zielRang)! > 1) zusagen.push({ text: "Ziel einen Platz besser", punkte: ZUSAGE_WERT.zielhoch[charakter] });
      if (q0 < 1 - 1e-9) bitten.push({ text: "Freigabe eine Stufe höher", punkte: festerBittePreis(gameState, "stufe", charakter) });
    }
    if (wahl.ambition === "tief" && q0 <= S1_QUOTE_UNTERGRENZE + 1e-9 && saisonNr(gameState) <= 1) {
      sperre ??= "In Saison 1 gibt der Vorstand mindestens 80 % frei: eine Stufe tiefer geht nicht.";
    }
    if (wahl.ambition === "tief") {
      bitten.push({ text: "Ziel zwei Plätze tiefer", punkte: BUDGET_PREIS_ZIEL_SENKEN[charakter] });
      zusagen.push({ text: "Freigabe eine Stufe tiefer", punkte: BUDGET_ZUSAGE_WERT.stufeTiefer[charakter] });
    }
    if (wahl.ruecklage === "mutig") bitten.push({ text: "Rücklage zur Hälfte anzapfen", punkte: r1(2 * BITTE_PREIS.anzapfJeViertel * ANZAPF_FAKTOR[charakter]) });
    if (wahl.ruecklage === "vorsichtig") zusagen.push({ text: "Rücklage voll halten", punkte: BUDGET_ZUSAGE_WERT.ruecklageVoll[charakter] });
  }
  for (const a of wahl.zusagen) {
    if (a === "deckel" && wahl.umschichtung > 1e-9) sperre ??= "Ein Gehaltsdeckel verträgt sich nicht mit Umschichten ins Gehalt.";
    zusagen.push({ text: BUDGET_ZUSAGE_TEXT[a], punkte: ZUSAGE_WERT[a === "deckel" ? "deckel" : "vertrauen"][charakter] });
  }
  const preis = r1(bitten.reduce((s, b) => s + b.punkte, 0));
  const basis = vertrauensGewicht(gameState, vertrauen);
  const gewicht = r1(basis + zusagen.reduce((s, z) => s + z.punkte, 0));
  const luecke = r1(Math.max(0, preis - gewicht));
  let urteil: BudgetUrteil["urteil"] = luecke <= 0 ? "zustimmung" : luecke <= gegenangebotSpanneFuer(gameState) ? "gegenangebot" : "ablehnung";
  let vorschlag: BudgetZusage[] = [];
  if (sperre) urteil = "ablehnung";
  else if (urteil === "gegenangebot") {
    const frei = (["deckel", "vertrauen"] as BudgetZusage[])
      .filter((a) => !wahl.zusagen.includes(a) && !(a === "deckel" && wahl.umschichtung > 1e-9))
      .sort((a, b) => ZUSAGE_WERT[b][charakter] - ZUSAGE_WERT[a][charakter]);
    let rest = luecke;
    for (const a of frei) {
      if (rest <= 0) break;
      vorschlag.push(a);
      rest -= ZUSAGE_WERT[a][charakter];
    }
    if (rest > 0) {
      vorschlag = [];
      urteil = "ablehnung";
    }
  }
  // Die Aufteilung ist keine Verhandlungssache (kein Preis, kein Gewicht, geht nicht ins Urteil), sondern freie Wahl innerhalb der Grenze:
  // sie wirkt auch bei Ablehnung/Gegenangebot auf den gezeigten Stand (den Vorschlag) und wird mit unterschrieben.
  const umschichtungVorschlag = Math.max(standVorschlag.umschichten.moeglichVon, Math.min(standVorschlag.umschichten.moeglichBis, wahl.umschichtung));
  const wirksam: BudgetWahl = urteil === "zustimmung" ? wahl : { ...BUDGET_VORSCHLAG, umschichtung: Math.abs(umschichtungVorschlag) > 1e-9 ? umschichtungVorschlag : 0 };
  const { gameState: nach } = wendeWahl(gameState, teamId, wirksam, "mensch");
  const stand = urteil === "zustimmung" || Math.abs(wirksam.umschichtung) > 1e-9 ? berechneVorstandBudgetStand(nach, teamId) : standVorschlag;
  const alles = wirksam.ambition === "alles" && stand.alleAufEineKarte.aktiv;
  const amb = alles ? "alles" : wirksam.ambition;
  // EIN ZIEL: ein ausgehandeltes Rang-Ziel ersetzt seines; dann gibt es keine Zusatzwette, nur das neue Ziel.
  const einZiel = vorstandEinZielAktivFuer(gameState) && amb !== "alles";
  const folge =
    amb === "alles"
      ? { ok: 0.75, nein: -1 }
      : einZiel
        ? { ok: 0, nein: 0 }
      : amb === "hoch"
        ? { ok: 0.5, nein: -0.5 }
        : amb === "tief"
          ? { ok: 0.3, nein: -0.4 }
          : { ok: 0, nein: 0 };
  const viertel = wirksam.ruecklage === "mutig" ? 2 : 0;
  const sofort = r2(
    (urteil === "zustimmung" && wirksam.zusagen.includes("vertrauen") ? -0.25 : 0) +
      (amb === "alles" ? 0 : viertel * -ANZAPFEN_VERTRAUEN_JE_VIERTEL) +
      (wirksam.ruecklage === "vorsichtig" && amb !== "alles" ? 0.2 : 0),
  );
  // Ersetzt „Alles“ das Saisonziel, gilt die Marke der Karte.
  const karte = alles && stand.alleAufEineKarte.zustand?.ersetzt ? stand.alleAufEineKarte.zustand : null;
  const zielRangWirksam = karte ? karte.zielRang : zielRang == null ? null : einZiel ? Math.max(1, zielRang + vereinbarteZielVerschiebung(nach, teamId)) : amb === "alles" ? Math.max(1, zielRang - 2) : amb === "hoch" ? Math.max(1, zielRang - 1) : amb === "tief" ? Math.min(Math.max(zielRang, ligaGroesseVon(gameState, teamId)), zielRang + 2) : zielRang;
  return { charakter, vertrauen, quoteBasis: q0, bitten, zusagen, preis, basis, gewicht, luecke, urteil, vorschlag, sperre, zielRang: zielRangWirksam, folge: { ...folge, sofort }, stand, standVorschlag, wirksam, hebel: false, gegenangebot: [], standAntrag: null, investFolge: null };
}

/* ============================================================== Urteil unter der Hebel-Regel */

/** Alle Posten einer Wahl unter der Hebel-Regel (Bitten kosten Preis, Zusagen bringen Gewicht) und die Sperre, falls sie nicht geht. */
function hebelPosten(gameState: GameState, teamId: string, wahl: BudgetWahl, q0: number, zielRang: number | null, vertrauen: number | null, charakter: GespraechCharakter) {
  const w = normalisiereHebelWahl(wahl);
  const saison = saisonNr(gameState);
  const bitten: BudgetPosten[] = [];
  const zusagen: BudgetPosten[] = [];
  let sperre: string | null = budgetGespraechSperre(gameState, teamId);
  if (w.alles) {
    bitten.push({ text: "Alles auf eine Karte", punkte: festerBittePreis(gameState, "alles", charakter) });
    if (vertrauen == null || vertrauen < 4) sperre ??= `Unter Vertrauen 4 gibt es „Alles auf eine Karte“ nicht (jetzt ${vertrauen == null ? "—" : vertrauen.toFixed(1).replace(".", ",")}).`;
  } else {
    const ohneGeld = vorstandZielZusageAktivFuer(gameState);
    const hoeherAb = zielRangFuerHoeher(ohneWahl(gameState, teamId), teamId, zielRang);
    const a = punkteAmbition(w.schritt, charakter, q0, saison, w.schritt > 0 ? hoeherAb : zielRang, ohneGeld);
    if (a == null) {
      sperre ??=
        saison <= 1 && w.schritt < 0
          ? "In Saison 1 gibt der Vorstand mindestens 80 % frei: so tief geht es nicht."
          : ohneGeld && w.schritt > 0
            ? "So viel höher geht das Ziel nicht."
            : "Diese Stufe gibt es bei diesem Vertrauen nicht (höchstens zwei Stufen vom Vorschlag, 70 bis 110 %).";
    } else if (w.schritt > 0) {
      if (a.zusage > 0) zusagen.push({ text: `Ziel ${Math.min(w.schritt, (hoeherAb ?? 1) - 1) === 1 ? "einen Platz" : "zwei Plätze"} besser`, punkte: a.zusage });
      if (a.geldStufen > 0) bitten.push({ text: a.geldStufen === 2 ? "Freigabe zwei Stufen höher" : "Freigabe eine Stufe höher", punkte: a.bitte });
    } else if (w.schritt < 0) {
      bitten.push({ text: w.schritt === -2 ? "Ziel drei Plätze tiefer" : "Ziel zwei Plätze tiefer", punkte: AMBITION_PREIS_ZIEL_TIEF[(-w.schritt) as 1 | 2][charakter] });
      zusagen.push({ text: w.schritt === -2 ? "Freigabe zwei Stufen tiefer" : "Freigabe eine Stufe tiefer", punkte: a.zusage });
    }
    if (w.ruecklage === "eisern" || w.ruecklage === "vorsichtig") zusagen.push({ text: w.ruecklage === "eisern" ? "Rücklage eisern halten" : "Rücklage voll halten", punkte: punkteRuecklage(w.ruecklage, charakter) });
    if (w.ruecklage === "locker" || w.ruecklage === "mutig") bitten.push({ text: w.ruecklage === "locker" ? "Rücklage zu einem Viertel anzapfen" : "Rücklage zur Hälfte anzapfen", punkte: -punkteRuecklage(w.ruecklage, charakter) });
  }
  if (w.gehaltsrahmen === "stars" || w.gehaltsrahmen === "grosszuegig") bitten.push({ text: w.gehaltsrahmen === "stars" ? "Gehaltsrahmen Stars holen (+10 %)" : "Gehaltsrahmen großzügig (+5 %)", punkte: -punkteGehaltsrahmen(w.gehaltsrahmen, charakter) });
  if (w.gehaltsrahmen === "diszipliniert" || w.gehaltsrahmen === "sparkurs") {
    zusagen.push({ text: w.gehaltsrahmen === "sparkurs" ? "Gehalt: Sparkurs (−10 %)" : "Gehalt: diszipliniert (kein Umschichten ins Gehalt)", punkte: punkteGehaltsrahmen(w.gehaltsrahmen, charakter) });
    if (w.umschichtung > 1e-9) sperre ??= "Ein disziplinierter Gehaltsrahmen verträgt sich nicht mit Umschichten ins Gehalt.";
  }
  if (w.investition > 0) zusagen.push({ text: `${Math.round(investitionAnteilWirksam(gameState, w.investition) * 100)} % des Transfertopfs für Arena und Gebäude binden`, punkte: punkteInvestition(w.investition, charakter) });
  if (w.vertrauen) zusagen.push({ text: BUDGET_ZUSAGE_TEXT.vertrauen, punkte: ZUSAGE_WERT.vertrauen[charakter] });
  return { w, bitten, zusagen, sperre };
}

/** Die Schritte, die ein Gegenangebot machen kann, mit ihrem Gewinn an Punkten gegenueber dem, was jetzt gewaehlt ist. Die Ambition fasst der Vorstand nie an. */
function hebelKandidaten(gameState: GameState, teamId: string, wahl: BudgetWahl, charakter: GespraechCharakter): BudgetSchritt[] {
  const w = normalisiereHebelWahl(wahl);
  const out: BudgetSchritt[] = [];
  if (!w.alles && !ruecklageImStartdraftFest(gameState)) {
    const jetzt = punkteRuecklage(w.ruecklage, charakter);
    for (const st of ["vorsichtig", "eisern"] as const) {
      const gewinn = punkteRuecklage(st, charakter) - jetzt;
      if (gewinn > 0) out.push({ hebel: "ruecklage", text: st === "eisern" ? "Rücklage eisern halten" : "Rücklage voll halten", punkte: gewinn, patch: { ruecklage: st } });
    }
  }
  const rahmenJetzt = punkteGehaltsrahmen(w.gehaltsrahmen, charakter);
  if (!(w.umschichtung > 1e-9)) {
    for (const st of ["diszipliniert", "sparkurs"] as const) {
      const gewinn = punkteGehaltsrahmen(st, charakter) - rahmenJetzt;
      if (gewinn > 0) out.push({ hebel: "gehaltsrahmen", text: st === "sparkurs" ? "Gehaltsrahmen auf Sparkurs stellen" : "Gehaltsrahmen diszipliniert halten", punkte: gewinn, patch: { gehaltsrahmen: st } });
    }
  }
  const invJetzt = punkteInvestition(w.investition, charakter);
  for (const st of [0.05, 0.1, 0.15] as const) {
    const gewinn = punkteInvestition(st, charakter) - invJetzt;
    if (gewinn > 0) out.push({ hebel: "investition", text: `${Math.round(investitionAnteilWirksam(gameState, st) * 100)} % für Arena und Gebäude binden`, punkte: gewinn, patch: { investition: st } });
  }
  if (!w.vertrauen) out.push({ hebel: "extra", text: "Vertrauen einsetzen", punkte: ZUSAGE_WERT.vertrauen[charakter], patch: { zusagen: [...new Set([...wahl.zusagen, "vertrauen" as const])] } });
  void teamId;
  return out;
}

/** Der kleinste einzelne Schritt, der reicht; sonst die groessten je Hebel zusammen, solange es reicht (sonst leer = Ablehnung). */
export function waehleGegenangebot(kandidaten: BudgetSchritt[], luecke: number): BudgetSchritt[] {
  const einzeln = kandidaten.filter((k) => k.punkte + 1e-9 >= luecke).sort((a, b) => a.punkte - b.punkte);
  if (einzeln.length > 0) return [einzeln[0]!];
  const besteJeHebel = (["ruecklage", "gehaltsrahmen", "investition", "extra"] as const)
    .map((h) => kandidaten.filter((k) => k.hebel === h).sort((a, b) => b.punkte - a.punkte)[0])
    .filter((k): k is BudgetSchritt => k != null)
    .sort((a, b) => b.punkte - a.punkte);
  const gewaehlt: BudgetSchritt[] = [];
  let rest = luecke;
  for (const k of besteJeHebel) {
    if (rest <= 1e-9) break;
    gewaehlt.push(k);
    rest -= k.punkte;
  }
  return rest <= 1e-9 ? gewaehlt : [];
}

/** Wendet die Patches eines Gegenangebots auf eine Wahl an. */
export function wendeGegenangebotAn(wahl: BudgetWahl, schritte: BudgetSchritt[]): BudgetWahl {
  return schritte.reduce<BudgetWahl>((w, k) => ({ ...w, ...k.patch }), wahl);
}

function beurteileHebel(gameState: GameState, teamId: string, wahl: BudgetWahl): BudgetUrteil {
  const basisGs = ohneWahl(gameState, teamId);
  const standVorschlag = berechneVorstandBudgetStand(basisGs, teamId);
  const { charakter } = gespraechCharakter(gameState, teamId);
  const vertrauen = standVorschlag.vertrauen;
  const q0 = standVorschlag.anteil;
  const zielRang = vorstandZielRang(basisGs, teamId);
  const { w, bitten, zusagen, sperre } = hebelPosten(gameState, teamId, wahl, q0, zielRang, vertrauen, charakter);
  const preis = r1(bitten.reduce((x, b) => x + b.punkte, 0));
  const basis = vertrauensGewicht(gameState, vertrauen);
  const gewicht = r1(basis + zusagen.reduce((x, z) => x + z.punkte, 0));
  const luecke = r1(Math.max(0, preis - gewicht));
  let urteil: BudgetUrteil["urteil"] = luecke <= 0 ? "zustimmung" : luecke <= gegenangebotSpanneFuer(gameState) ? "gegenangebot" : "ablehnung";
  let gegenangebot: BudgetSchritt[] = [];
  if (sperre) urteil = "ablehnung";
  else if (urteil === "gegenangebot") {
    gegenangebot = waehleGegenangebot(hebelKandidaten(gameState, teamId, wahl, charakter), luecke);
    if (gegenangebot.length === 0) urteil = "ablehnung";
  }
  const umschichtungVorschlag = Math.max(standVorschlag.umschichten.moeglichVon, Math.min(standVorschlag.umschichten.moeglichBis, wahl.umschichtung));
  const wirksam: BudgetWahl = urteil === "zustimmung" ? wahl : { ...BUDGET_VORSCHLAG, umschichtung: Math.abs(umschichtungVorschlag) > 1e-9 ? umschichtungVorschlag : 0 };
  const { gameState: nach } = wendeWahl(gameState, teamId, wirksam, "mensch");
  const stand = urteil === "zustimmung" || Math.abs(wirksam.umschichtung) > 1e-9 ? berechneVorstandBudgetStand(nach, teamId) : standVorschlag;
  // Was gaelte, wenn der Vorstand zusagte (fuer die Anzeige des Antrags beim Gegenangebot): nur gerechnet, wenn es etwas anderes ist.
  let standAntrag: VorstandBudgetStand = stand;
  if (urteil !== "zustimmung" && !sperre) {
    const { gameState: antrag } = wendeWahl(gameState, teamId, wahl, "mensch");
    standAntrag = berechneVorstandBudgetStand(antrag, teamId);
  }
  const alles = wirksam.ambition === "alles" && stand.alleAufEineKarte.aktiv;
  const wirksamW = normalisiereHebelWahl(wirksam);
  const schritt = alles ? 0 : wirksamW.schritt;
  const einZiel = vorstandEinZielAktivFuer(gameState) && !alles;
  const folgeAmbition = alles ? { ok: 0.75, nein: -1 } : einZiel ? { ok: 0, nein: 0 } : AMBITION_FOLGE[schritt];
  const rahmenExtra = wirksamW.gehaltsrahmen === "stars" || wirksamW.gehaltsrahmen === "grosszuegig" ? GEHALTSRAHMEN_FOLGE_VERFEHLT[wirksamW.gehaltsrahmen] : 0;
  const sofort = r2(
    (urteil === "zustimmung" && wirksamW.vertrauen ? -0.25 : 0) +
      (alles ? 0 : RUECKLAGE_SOFORT[wirksamW.ruecklage]),
  );
  const plaetze = alles ? 2 : AMBITION_PLAETZE[schritt];
  const karte = alles && stand.alleAufEineKarte.zustand?.ersetzt ? stand.alleAufEineKarte.zustand : null;
  const zielRangWirksam = karte ? karte.zielRang : zielRang == null ? null : Math.max(1, Math.min(Math.max(zielRang, ligaGroesseVon(gameState, teamId)), einZiel ? zielRang + vereinbarteZielVerschiebung(nach, teamId) : zielRang - plaetze));
  const investFolge = wirksamW.investition > 0 ? { ok: INVESTITION_FOLGE[wirksamW.investition as 0.05 | 0.1 | 0.15], nein: -INVESTITION_FOLGE[wirksamW.investition as 0.05 | 0.1 | 0.15] } : null;
  void w;
  return {
    charakter,
    vertrauen,
    quoteBasis: q0,
    bitten,
    zusagen,
    preis,
    basis,
    gewicht,
    luecke,
    urteil,
    vorschlag: [],
    sperre,
    zielRang: zielRangWirksam,
    folge: { ok: folgeAmbition.ok, nein: r2(folgeAmbition.nein + rahmenExtra), sofort },
    stand,
    standVorschlag,
    wirksam,
    hebel: true,
    gegenangebot,
    standAntrag,
    investFolge,
  };
}

/**
 * Der Stand, der gaelte, wenn der Vorstand dieser Wahl zustimmte (auch bei Gegenangebot oder Ablehnung): die Zeilen der Hebel-Spalten zeigen
 * damit, was jede Stufe an den Toepfen aendert. Rein lesend; ohne Hebel-Regel null.
 */
export function standFuerWahl(gameState: GameState, teamId: string, wahl: BudgetWahl): VorstandBudgetStand | null {
  if (!budgetHebelAktivFuer(gameState)) return null;
  return berechneVorstandBudgetStand(wendeWahl(gameState, teamId, wahl, "mensch").gameState, teamId);
}

/* ============================================================== Vereinbarung stempeln */

export type BudgetUnterschrift = { ok: boolean; reason: string | null; meldung: string; gameState: GameState };

export function stempelDaten(gs: GameState, teamId: string, wahl: BudgetWahl, gebunden: string[], gefuehrtVon: BudgetVereinbarungStempel["gefuehrtVon"], ownerId: string | null, quoteBasis: number): BudgetVereinbarungStempel {
  const stand = berechneVorstandBudgetStand(gs, teamId);
  const alles = stand.alleAufEineKarte.aktiv;
  return {
    seasonId: gs.season.id,
    gefuehrtVon,
    ownerId,
    zeit: new Date().toISOString(),
    vertrauenStart: stand.vertrauen,
    quoteBasis,
    quote: stand.wirksamerAnteil,
    ambition: alles ? "alles" : wahl.ambitionSchritt != null ? (wahl.ambitionSchritt > 0 ? "hoch" : wahl.ambitionSchritt < 0 ? "tief" : "ziel") : wahl.ambition,
    zielRang: alles ? stand.alleAufEineKarte.zustand?.zielRang ?? null : vorstandZielRang(gs, teamId),
    ruecklageStufe: alles ? "normal" : wahl.ruecklage,
    ...(budgetHebelAktivFuer(gs)
      ? (() => {
          const w = normalisiereHebelWahl(wahl);
          return { ambitionSchritt: alles ? 0 : w.schritt, gehaltsrahmen: w.gehaltsrahmen, investition: w.investition };
        })()
      : {}),
    umschichtung: stand.umschichten.aktuell,
    zusagen: gebunden,
    // Festgehalten wird, was die Seite zeigt (im Startdraft ist `gehalt.gesamt` nur der Sperrwert).
    transferTopf: anzeigeBudgetStand(gs, stand).investition.gesamt,
    gehaltsTopf: anzeigeBudgetStand(gs, stand).gehalt.gesamt,
  };
}

export function schreibeStempel(gs: GameState, teamId: string, st: BudgetVereinbarungStempel): GameState {
  return { ...gs, seasonState: { ...gs.seasonState, budgetVereinbarung: { ...(gs.seasonState.budgetVereinbarung ?? {}), [teamId]: st } } };
}

/** Hat dieses Team in der laufenden Saison eine Vereinbarung? */
export function lesBudgetVereinbarung(gameState: GameState, teamId: string): BudgetVereinbarungStempel | null {
  const st = gameState.seasonState.budgetVereinbarung?.[teamId];
  return st && st.seasonId === gameState.season.id ? st : null;
}

/** Der Mensch unterschreibt seine Wahl. Nur eine zugesagte Wahl (oder der Vorschlag) wird gestempelt. */
export function unterschreibeBudgetVereinbarung(gameState: GameState, teamId: string, wahl: BudgetWahl, ownerId: string | null): BudgetUnterschrift {
  const sperre = budgetGespraechSperre(gameState, teamId);
  if (sperre) return { ok: false, reason: "budget_gespraech_gesperrt", meldung: sperre, gameState };
  const u = beurteileBudgetWahl(gameState, teamId, wahl);
  if (u.urteil !== "zustimmung") {
    return { ok: false, reason: "vorstand_stimmt_nicht_zu", meldung: u.sperre ?? "Der Vorstand stimmt dieser Wahl nicht zu: erst das Gegenangebot annehmen oder kleiner bitten.", gameState };
  }
  const r = wendeWahl(gameState, teamId, u.wirksam, "mensch");
  const ist = berechneVorstandBudgetStand(r.gameState, teamId);
  if (u.wirksam.ambition === "alles" && !ist.alleAufEineKarte.aktiv) {
    return { ok: false, reason: "alles_nicht_moeglich", meldung: "„Alles auf eine Karte“ geht gerade nicht.", gameState };
  }
  const st = stempelDaten(r.gameState, teamId, u.wirksam, r.gebunden, "mensch", ownerId, u.quoteBasis);
  return { ok: true, reason: null, meldung: "Vereinbart. Die zwei Töpfe gelten ab dem ersten Pick.", gameState: frischeVerschobenesZielAuf(gameState, schreibeStempel(r.gameState, teamId, st), teamId) };
}

/** Es gilt der Vorschlag des Vorstands (kein Mensch hat verhandelt, oder die Frist ist abgelaufen). */
export function stempleVorschlag(gameState: GameState, teamId: string, ownerId: string | null = null): GameState {
  if (lesBudgetVereinbarung(gameState, teamId)) return gameState;
  const r = wendeWahl(gameState, teamId, BUDGET_VORSCHLAG, "ki");
  const q0 = berechneVorstandBudgetStand(ohneWahl(gameState, teamId), teamId).anteil;
  return frischeVerschobenesZielAuf(gameState, schreibeStempel(r.gameState, teamId, stempelDaten(r.gameState, teamId, BUDGET_VORSCHLAG, r.gebunden, "vorschlag", ownerId, q0)), teamId);
}

/* ============================================================== KI */

/**
 * Die Wahl der KI: dieselbe Regel und dieselben Funktionen wie beim Menschen (Konzept Abschnitt 4). Ihr Antrag kommt aus dem Charakter
 * (Risikobereitschaft unter 4 vorsichtig, ueber 7 aggressiv). Nimmt der Vorstand nicht zu, gilt der Vorschlag.
 */
export function kiBudgetWahl(gameState: GameState, teamId: string): BudgetWahl {
  if (budgetHebelAktivFuer(gameState)) return wirksameRuecklage(gameState, kiHebelWahl(gameState, teamId));
  const charakter = kiCharakter(gameState, teamId);
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const ambition = typeof identity?.ambition === "number" ? (identity.ambition > 10 ? identity.ambition / 10 : identity.ambition) : 5;
  const basisGs = ohneWahl(gameState, teamId);
  const stand0 = berechneVorstandBudgetStand(basisGs, teamId);
  const zielRang = vorstandZielRang(basisGs, teamId);
  const wahl: BudgetWahl = { ambition: "ziel", ruecklage: charakter === "vorsichtig" ? "vorsichtig" : "normal", umschichtung: 0, zusagen: [] };
  if (charakter === "aggressiv" && ambition >= 7 && zielRang != null && zielRang > 1) wahl.ambition = "hoch";
  const rosterCount = gameState.rosters.filter((r) => r.teamId === teamId).length;
  const sollKader = Math.max(8, Math.round(identity?.playerOpt ?? 11));
  if (charakter === "aggressiv" && saisonNr(gameState) >= 2 && rosterCount < sollKader) wahl.ruecklage = "mutig";
  // Aufteilung: in den Topf, der zuerst bindet (Ablösen oder Gehalt fuer den Soll-Kader), vorsichtig 0, normal halbe, aggressiv volle Grenze.
  const anteil = charakter === "vorsichtig" ? 0 : charakter === "normal" ? 0.5 : 1;
  if (anteil > 0) {
    const fee = Math.max(1, stand0.kaderpflicht.platzAbloese);
    const geh = Math.max(0.1, stand0.kaderpflicht.platzGehalt);
    const gehaltBindet = stand0.gehalt.gesamt / geh < stand0.investition.gesamt / fee;
    const grenze = gehaltBindet ? stand0.umschichten.moeglichBis : -stand0.umschichten.moeglichVon;
    const betrag = Math.floor(grenze * anteil * 2) / 2;
    if (betrag >= 0.5) wahl.umschichtung = gehaltBindet ? betrag : -betrag;
  }
  const u = beurteileBudgetWahl(gameState, teamId, wahl);
  if (u.urteil === "zustimmung") return wirksameRuecklage(gameState, wahl);
  if (u.urteil === "gegenangebot" && u.vorschlag.length === 1 && u.vorschlag[0] === "vertrauen") return wirksameRuecklage(gameState, { ...wahl, zusagen: ["vertrauen"] });
  return BUDGET_VORSCHLAG;
}

/**
 * Die Wahl der KI unter der Hebel-Regel: dieselben vier Hebel, dieselbe Funktion `beurteileBudgetWahl` wie beim Menschen (Konzept Abschnitt 5).
 * Die Auswahl kommt aus Groessen, die es an der Identitaet schon gibt (Risikobereitschaft vorsichtig / normal / aggressiv, Ambition, Finanzwert).
 * Lehnt der Vorstand ab, nimmt sie ein Gegenangebot an, wenn es hoechstens zwei Schritte verlangt und keiner ihrer Richtung widerspricht.
 */
function kiHebelWahl(gameState: GameState, teamId: string): BudgetWahl {
  const charakter = kiCharakter(gameState, teamId);
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const norm = (v: unknown) => (typeof v === "number" ? (v > 10 ? v / 10 : v) : 5);
  const ambition = norm(identity?.ambition);
  const finanzwert = norm(identity?.finances);
  const saison = saisonNr(gameState);
  const basisGs = ohneWahl(gameState, teamId);
  const stand0 = berechneVorstandBudgetStand(basisGs, teamId);
  const zielRang = vorstandZielRang(basisGs, teamId);
  const vertrauen = stand0.vertrauen ?? 5;
  const rosterCount = gameState.rosters.filter((r) => r.teamId === teamId).length;
  const sollKader = Math.max(8, Math.round(identity?.playerOpt ?? 11));
  const wahl: BudgetWahl = { ambition: "ziel", ruecklage: "normal", umschichtung: 0, zusagen: [], ambitionSchritt: 0, gehaltsrahmen: "vorschlag", investition: 0 };
  // Aufteilung zuerst bestimmen (hilft dem Gehaltsrahmen bei „bindet der Gehaltstopf zuerst“).
  const fee = Math.max(1, stand0.kaderpflicht.platzAbloese);
  const geh = Math.max(0.1, stand0.kaderpflicht.platzGehalt);
  const gehaltBindet = stand0.gehalt.gesamt / geh < stand0.investition.gesamt / fee;
  if (charakter === "vorsichtig") {
    if (finanzwert >= 8 && ambition < 4 && quoteFuerSchritt(stand0.anteil, -1, saison, S1_QUOTE_UNTERGRENZE) != null) wahl.ambitionSchritt = -1;
    wahl.ruecklage = finanzwert >= 8 ? "eisern" : "vorsichtig";
    wahl.gehaltsrahmen = stand0.gehalt.ausgegeben > stand0.herleitung.tragbaresGehalt ? "sparkurs" : "diszipliniert";
    wahl.investition = finanzwert >= 7 ? 0.1 : 0;
  } else if (charakter === "normal") {
    wahl.investition = rosterCount >= sollKader ? 0.05 : 0;
  } else {
    const hoeherAb = zielRangFuerHoeher(ohneWahl(gameState, teamId), teamId, zielRang);
    // Dieselbe Funktion wie beim Menschen (auch das höhere Ziel ohne Mehrgeld, Regel VORSTAND_ZIEL_ZUSAGE).
    const geht = (s: 1 | 2) => punkteAmbition(s, gespraechCharakter(gameState, teamId).charakter, stand0.anteil, saison, hoeherAb, vorstandZielZusageAktivFuer(gameState)) != null;
    if (ambition >= 9 && vertrauen >= 6 && zielRang != null && zielRang > 2 && geht(2)) wahl.ambitionSchritt = 2;
    else if (ambition >= 7 && zielRang != null && zielRang > 1 && geht(1)) wahl.ambitionSchritt = 1;
    if (saison >= 2 && rosterCount < sollKader) wahl.ruecklage = ambition >= 8 ? "mutig" : "locker";
    if (gehaltBindet) {
      const rang = zielRang ?? 99;
      wahl.gehaltsrahmen = ambition >= 8 && rang <= 4 ? "stars" : "grosszuegig";
    }
  }
  // Stempel weltBoerse, Baustein B (Chris 20.12., leicht): ein ehrgeiziger, finanzstarker Klub greift auch ohne Risiko-Charakter „aggressiv“ an
  // (einen Schritt), statt die Kasse ueber der Ruecklage zu horten. Der Vorstand entscheidet weiter wie sonst (Vertrauen, Quote, Zustimmung).
  if (
    charakter !== "aggressiv" &&
    (wahl.ambitionSchritt ?? 0) === 0 &&
    weltBoerseFuer(gameState) === "neu" &&
    ambition >= 7 &&
    finanzwert >= 7 &&
    vertrauen >= 6 &&
    zielRang != null &&
    zielRang > 1 &&
    quoteFuerSchritt(stand0.anteil, 1, saison, S1_QUOTE_UNTERGRENZE) != null
  ) {
    wahl.ambitionSchritt = 1;
  }
  wahl.ambition = wahl.ambitionSchritt! > 0 ? "hoch" : wahl.ambitionSchritt! < 0 ? "tief" : "ziel";
  // Aufteilung: in den Topf, der zuerst bindet; vorsichtig 0, normal halbe Grenze, aggressiv volle (wie heute). Diszipliniert/Sparkurs: nie ins Gehalt.
  const anteil = charakter === "vorsichtig" ? 0 : charakter === "normal" ? 0.5 : 1;
  if (anteil > 0) {
    const gehaltGesperrt = wahl.gehaltsrahmen === "diszipliniert" || wahl.gehaltsrahmen === "sparkurs";
    const richtungGehalt = gehaltBindet && !gehaltGesperrt;
    const grenze = richtungGehalt ? stand0.umschichten.moeglichBis : -stand0.umschichten.moeglichVon;
    const betrag = Math.floor(grenze * anteil * 2) / 2;
    if (betrag >= 0.5 && (richtungGehalt || !gehaltBindet)) wahl.umschichtung = richtungGehalt ? betrag : -betrag;
  }
  // Der Vorstand sagt zu, macht ein Gegenangebot (hoechstens zwei Schritte, keiner gegen die Richtung der KI) oder lehnt ab. Bei Ablehnung
  // bittet die KI kleiner: erst Gehaltsrahmen, dann Ruecklage, dann Ambition eine Stufe weniger, bis es passt oder der Vorschlag gilt.
  // Ein höheres Ziel, das kein Geld bringt, verspricht die KI nur, wenn der Vorstand ohne dieses Versprechen nicht zusagt.
  const nurWennNoetig = (w: BudgetWahl): BudgetWahl => {
    const s = w.ambitionSchritt ?? 0;
    if (s <= 0 || punkteAmbition(s, gespraechCharakter(gameState, teamId).charakter, stand0.anteil, saison, zielRangFuerHoeher(ohneWahl(gameState, teamId), teamId, zielRang), vorstandZielZusageAktivFuer(gameState))?.geldStufen !== 0) return w;
    const ohne: BudgetWahl = { ...w, ambitionSchritt: 0, ambition: "ziel" };
    return beurteileBudgetWahl(gameState, teamId, ohne).urteil === "zustimmung" ? ohne : w;
  };
  let versuch: BudgetWahl = wahl;
  for (let n = 0; n < 8; n += 1) {
    const u = beurteileBudgetWahl(gameState, teamId, versuch);
    if (u.urteil === "zustimmung") return nurWennNoetig(versuch);
    if (u.urteil === "gegenangebot" && u.gegenangebot.length > 0 && u.gegenangebot.length <= 2) {
      const widerspricht = u.gegenangebot.some((k) => charakter === "aggressiv" && k.patch.gehaltsrahmen === "sparkurs");
      if (!widerspricht) {
        const nach = wendeGegenangebotAn(versuch, u.gegenangebot);
        if (beurteileBudgetWahl(gameState, teamId, nach).urteil === "zustimmung") return nurWennNoetig(nach);
      }
    }
    const r = versuch.gehaltsrahmen;
    const rl = versuch.ruecklage;
    if (r === "stars") versuch = { ...versuch, gehaltsrahmen: "grosszuegig" };
    else if (r === "grosszuegig") versuch = { ...versuch, gehaltsrahmen: "vorschlag" };
    else if (rl === "mutig") versuch = { ...versuch, ruecklage: "locker" };
    else if (rl === "locker") versuch = { ...versuch, ruecklage: "normal" };
    else if ((versuch.ambitionSchritt ?? 0) > 0) {
      const schritt = ((versuch.ambitionSchritt ?? 0) - 1) as AmbitionSchritt;
      versuch = { ...versuch, ambitionSchritt: schritt, ambition: schritt > 0 ? "hoch" : "ziel" };
    } else break;
  }
  return BUDGET_VORSCHLAG;
}

/** Die KI (oder ein delegierter Mensch) fuehrt das Gespraech und stempelt sofort. Rein. */
export function fuehreKiBudgetGespraech(gameState: GameState, teamId: string, gefuehrtVon: "ki" | "vorschlag" = "ki", ownerId: string | null = null): GameState {
  if (!toepfeAbSaison1(gameState) || lesBudgetVereinbarung(gameState, teamId)) return gameState;
  if (budgetGespraechSperre(gameState, teamId) != null) return gameState;
  const wahl = kiBudgetWahl(gameState, teamId);
  const u = beurteileBudgetWahl(gameState, teamId, wahl);
  const wirksam = u.urteil === "zustimmung" ? wahl : BUDGET_VORSCHLAG;
  const r = wendeWahl(gameState, teamId, wirksam, "ki");
  return frischeVerschobenesZielAuf(gameState, schreibeStempel(r.gameState, teamId, stempelDaten(r.gameState, teamId, wirksam, r.gebunden, gefuehrtVon, ownerId, u.quoteBasis)), teamId);
}

/* ============================================================== Tor und Status der Mitspieler */

export type BudgetTischZeile = {
  teamId: string;
  teamName: string;
  ownerId: string | null;
  ownerLabel: string;
  /** Wer fuehrt: der Mensch selbst oder die KI (Bereich „Vorstand“ delegiert). */
  fuehrung: "selbst" | "ki";
  status: "unterschrieben" | "verhandelt";
};

/** Menschliche Teams und ihr Status — nur Status, keine Zahlen der anderen (Konzept Abschnitt 2). */
export function budgetTisch(gameState: GameState): BudgetTischZeile[] {
  const einstellungen = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const zeilen: BudgetTischZeile[] = [];
  for (const team of gameState.teams) {
    const e = einstellungen[team.teamId];
    if (!e || e.controlMode !== "manual") continue;
    const ki = isBereichDelegiert(e, "vorstand");
    zeilen.push({
      teamId: team.teamId,
      teamName: team.name,
      ownerId: e.ownerId ?? null,
      ownerLabel: e.displayLabel ?? e.ownerId ?? "Manager",
      fuehrung: ki ? "ki" : "selbst",
      status: ki || lesBudgetVereinbarung(gameState, team.teamId) ? "unterschrieben" : "verhandelt",
    });
  }
  return zeilen;
}

/** Fehlt diesem Team die Vereinbarung, und ist es ein Mensch, der selbst verhandelt? Dann haelt das Tor den Draft an. */
export function vereinbarungFehlt(gameState: GameState, teamId: string): boolean {
  if (!toepfeAbSaison1(gameState)) return false;
  const e = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  if (!e || e.controlMode !== "manual" || isBereichDelegiert(e, "vorstand")) return false;
  return lesBudgetVereinbarung(gameState, teamId) == null;
}

/** Teams, auf die der Draft in Saison 1 noch wartet (Menschen, die selbst verhandeln und noch nicht unterschrieben haben). */
export function teamsOhneVereinbarung(gameState: GameState): string[] {
  return gameState.teams.filter((t) => vereinbarungFehlt(gameState, t.teamId)).map((t) => t.teamId);
}

/**
 * Saison 1: die KI-Teams und die Menschen mit delegiertem Vorstand fuehren ihr Gespraech (sofort, deterministisch). Menschen, die selbst
 * verhandeln, bleiben offen — auf sie wartet der Draft. Idempotent. Ab Saison 2 fuehrt dieselbe Funktion im Fenster (`vorschlagFuerAbwesende`).
 */
export function fuehreKiBudgetGespraecheAus(gameState: GameState): GameState {
  // Rechen-Merker: je Gespraech fragt die Budgetrechnung dieselben teuren Summen mehrfach (Gehalt aus der Kasse); jeder Schritt erzeugt ein neues Objekt.
  return mitRechenMerker(() => fuehreGespraeche(gameState));
}

function fuehreGespraeche(gameState: GameState): GameState {
  if (!toepfeAbSaison1(gameState)) return gameState;
  let gs = gameState;
  const einstellungen = buildTeamControlSettingsMap(gs.teams, gs.seasonState.teamControlSettings);
  for (const team of gs.teams) {
    if (lesBudgetVereinbarung(gs, team.teamId)) continue;
    const e = einstellungen[team.teamId];
    const mensch = e?.controlMode === "manual";
    if (mensch && !isBereichDelegiert(e, "vorstand")) continue;
    gs = fuehreKiBudgetGespraech(gs, team.teamId, "ki", mensch ? e?.ownerId ?? null : null);
  }
  return gs;
}

/** Ab Saison 2: das Fenster wartet nicht. Menschen ohne Unterschrift bekommen den Vorschlag des Vorstands (nachverhandelbar bis zum ersten Kauf). */
export function vorschlagFuerAbwesende(gameState: GameState): GameState {
  if (saisonNr(gameState) < 2) return gameState;
  let gs = fuehreKiBudgetGespraecheAus(gameState);
  for (const teamId of teamsOhneVereinbarung(gs)) gs = stempleVorschlag(gs, teamId);
  return gs;
}

export { stufeFuerVertrauen, VORSTAND_STUFEN, hoehereQuote };
