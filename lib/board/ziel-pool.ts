/**
 * VORSTANDSZIELE ALS POOL VON 20 (27.12., Stempel `vorstandZielPool`, Regeltext `docs/regeln/vorstand-ziele.md`).
 *
 * Saisonziel plus 5 Ziele aus dem Pool. Hier stehen Katalog, Auswahl (fest am Spielstand, keine Wiederholung zur Vorsaison, Gruppenlimit,
 * „Nie zusammen“) und die Zaehlung der neuen Ziele. Karte und Abrechnung lesen dieselbe Funktion (gezeigt = gebucht).
 * Ziele, die es schon gab (Saisonziel, Staerke, Blamagen, Stimmung, Leistungstraeger, Staffeln), baut weiter der Service; hier nur ihre Auswahl.
 * Keine Geldstrafen. Kein Import aus `team-season-objectives-service.ts` (der Service importiert diese Datei).
 */
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { rollenSoll } from "@/lib/morale/wort-zaehlt";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, TeamSeasonObjectiveRecord, TeamSeasonObjectiveStatus } from "@/lib/data/olyDataTypes";
import type { ZielEntwurf } from "@/lib/board/vorstand-ziele-erweitert";
import { einsatzVersprechenFuer } from "@/lib/morale/einsatz-versprechen";
import { ereignisEintraege, istMerkliste } from "@/lib/ereignisse/buch";
import { istEntwicklungsAlter } from "@/lib/foundation/entwicklungsplaetze-kader";
import { buildPlayerSeasonPerformance } from "@/lib/foundation/player-season-performance";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { FACILITY_CATALOG } from "@/lib/facilities/facility-catalog";
import { resolveSeasonGuvByTeam } from "@/lib/finance/season-guv-resolver";
import { vorstandCharakterFuer, type VorstandCharakterArt } from "@/lib/finance/vorstand-charakter";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { derbyGegner } from "@/lib/rivalries/derby";
import { getPrimaryTeamRivalry } from "@/lib/rivalries/team-rivalries";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { scoutAuftraegeAktivFuer } from "@/lib/scouting/scout-auftraege";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutKraftBekannte } from "@/lib/scouting/scout-kraft";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { nettoSeitSaisonstart } from "@/lib/training/saison-zuwachs-deckel";

export type ZielPoolKey =
  | "erwartung" | "staerke" | "blamagen" | "rivale"
  | "einsaetze" | "wort" | "stimmung"
  | "jugend" | "besser" | "schwachstelle"
  | "schwarz" | "gehalt" | "schulden"
  | "halten" | "staffeln" | "verstaerkung" | "talent"
  | "gebaeude" | "sponsor" | "scouting";

export type ZielPoolGruppe = "sport" | "kader" | "entwicklung" | "finanzen" | "transfers" | "verein";

type Katalog = { gruppe: ZielPoolGruppe; liebling?: VorstandCharakterArt; plus: number; minus: number };

/** Vertrauen erfuellt / verfehlt je Ziel (Skala 1 bis 10). Bei den bestehenden Zielen rechnet deren eigener Bauer. @stellschraube */
export const ZIEL_POOL_KATALOG: Record<ZielPoolKey, Katalog> = {
  erwartung: { gruppe: "sport", plus: 0.8, minus: -0.6 },
  staerke: { gruppe: "sport", liebling: "antreiber", plus: 0.55, minus: -0.45 },
  blamagen: { gruppe: "sport", liebling: "antreiber", plus: 0.3, minus: -0.6 },
  rivale: { gruppe: "sport", liebling: "antreiber", plus: 0.5, minus: -0.5 },
  einsaetze: { gruppe: "kader", plus: 0.4, minus: -0.3 },
  wort: { gruppe: "kader", plus: 0.3, minus: -0.5 },
  stimmung: { gruppe: "kader", plus: 0.45, minus: -0.7 },
  jugend: { gruppe: "entwicklung", liebling: "kaufmann", plus: 0.4, minus: -0.3 },
  besser: { gruppe: "entwicklung", liebling: "antreiber", plus: 0.45, minus: -0.3 },
  schwachstelle: { gruppe: "entwicklung", plus: 0.4, minus: -0.3 },
  schwarz: { gruppe: "finanzen", liebling: "kassenwart", plus: 0.4, minus: -0.5 },
  gehalt: { gruppe: "finanzen", liebling: "kassenwart", plus: 0.3, minus: -0.4 },
  schulden: { gruppe: "finanzen", liebling: "kassenwart", plus: 0.3, minus: -0.4 },
  halten: { gruppe: "transfers", plus: 0.3, minus: -1.0 },
  staffeln: { gruppe: "transfers", liebling: "kassenwart", plus: 0.3, minus: -0.4 },
  verstaerkung: { gruppe: "transfers", liebling: "antreiber", plus: 0.4, minus: -0.3 },
  talent: { gruppe: "transfers", liebling: "kaufmann", plus: 0.35, minus: -0.2 },
  gebaeude: { gruppe: "verein", liebling: "kaufmann", plus: 0.3, minus: -0.2 },
  sponsor: { gruppe: "verein", liebling: "kaufmann", plus: 0.35, minus: -0.35 },
  scouting: { gruppe: "verein", liebling: "kaufmann", plus: 0.3, minus: -0.2 },
};

export const ZIEL_POOL_KEYS = Object.keys(ZIEL_POOL_KATALOG) as ZielPoolKey[];

/** Neben dem Saisonziel: aus Sport hoechstens 1, aus jeder anderen Gruppe hoechstens 2. */
export const ZIEL_POOL_GRUPPEN_LIMIT: Record<ZielPoolGruppe, number> = { sport: 1, kader: 2, entwicklung: 2, finanzen: 2, transfers: 2, verein: 2 };
export const ZIEL_POOL_ANZAHL = 5;

/** Kommen nie zusammen: widersprechen sich oder werten dasselbe doppelt. */
export const ZIEL_POOL_NIE_ZUSAMMEN: ReadonlyArray<readonly [ZielPoolKey, ZielPoolKey]> = [
  ["einsaetze", "blamagen"],
  ["einsaetze", "jugend"],
  ["einsaetze", "wort"],
  ["besser", "schwachstelle"],
  ["schwarz", "schulden"],
  ["gehalt", "verstaerkung"],
  ["schulden", "gebaeude"],
  ["halten", "staffeln"],
];

/*
 * Schwellen, grob am Live-Abbild vom 27.12. geeicht (S1, nach 12 von 20 Spieltagen, 40 Teams; hochgerechnet, keine Saisonmessung):
 * Zielbild etwa die Haelfte der KI-Teams schafft ein Ziel ohne Zutun. @stellschraube
 * Scouting (Scout-Kraft): Probelauf am Abbild, Buero-Stufe 0 bringt im Mittel 30 Spieler je Saison neu auf „halb bekannt“.
 */
export const EINSAETZE_JE_SPIELER_BEI_20 = 6;
export const EINSAETZE_KADER_RESERVE = 2;
export const JUGEND_EINSAETZE_BEI_20 = 14;
export const JUGEND_HOECHSTENS_GEZAEHLT = 4;
export const BESSER_SPIELER = 4;
export const BESSER_ZUWACHS = 12;
export const SCHWACHSTELLE_PUNKTE = 1;
export const GEHALT_LINIE_OHNE_VEREINBARUNG = 1.05;
export const TALENT_ALTER_MAX = 21;
export const TALENT_POTENZIAL_AB = 70;
export const SCOUTING_SPIELER = 12;
export const SCOUTING_NEU_BEKANNT = 30;
export const SCOUTING_HALB_AB = 50;

/** Erwartete Ziele mit Einsatz-Zaehlung: bei delegierter Aufstellung zaehlen sie nie gegen den Menschen. */
const EINSATZ_ZIELE: ReadonlySet<ZielPoolKey> = new Set<ZielPoolKey>(["einsaetze", "wort", "jugend"]);

const FARBE_NAME = { pow: "Kraft", spe: "Tempo", men: "Mental", soc: "Sozial" } as const;
type Farbe = keyof typeof FARBE_NAME;

/** Kennung eines Zielsatzes in seine Pool-Stelle; `null` = kein Pool-Ziel (Sponsor-Spiegel, Zusagen …). */
/** `currentValue` eines Sponsorziels ohne Sponsorziel im Vertrag: die Anzeige zeigt „keine Wirkung“ und zählt es nicht mit. */
export const SPONSOR_ZIEL_OHNE_STAND = "ohne Ziel";

/** Die Vertragsziele, die als eigenes Sponsorziel zaehlen (ohne optionale und Basis-Zeilen). */
function echteSponsorZiele<T extends { source?: string | null; optional?: boolean | null; objectiveId?: string }>(ziele: readonly T[]): T[] {
  return ziele.filter((z) => z.source === "sponsor_v2_contract" && !z.optional && !/-base\b|_base\b/.test(z.objectiveId ?? ""));
}

/** Ist ein Vertrag unterschrieben, der gar kein Sponsorziel stellt? Dann bringt und kostet das Vorstandsziel nichts. */
export function sponsorVertragOhneZiel(gameState: GameState, teamId: string, sponsorZiele: readonly { source?: string | null; optional?: boolean | null; objectiveId?: string }[]): boolean {
  if (!getTeamSponsorContract(gameState, teamId) || sponsorStand(gameState, teamId)) return false;
  return echteSponsorZiele(sponsorZiele).length === 0;
}

export function zielPoolKeyVon(z: Pick<TeamSeasonObjectiveRecord, "objectiveId">): ZielPoolKey | null {
  const id = z.objectiveId;
  if (id === "expectation-rank") return "erwartung";
  if (id.startsWith("sport-axis-rank-")) return "staerke";
  if (id === "sport-upset-avoidance") return "blamagen";
  if (id === "morale-team-average") return "stimmung";
  if (id === "board-lieblingsspieler") return "halten";
  if (id === "board-vertragslaufzeiten") return "staffeln";
  if (id.startsWith("pool-")) {
    const key = id.slice(5) as ZielPoolKey;
    return key in ZIEL_POOL_KATALOG ? key : null;
  }
  return null;
}

const GRUPPEN_TEXT: Record<ZielPoolGruppe, string> = { sport: "Sport", kader: "Kader", entwicklung: "Entwicklung", finanzen: "Finanzen", transfers: "Transfers", verein: "Verein" };

/** Gruppenname fuer die Zielkarte eines neuen Pool-Ziels; `null` fuer alle anderen Ziele. */
export function zielPoolGruppenText(z: Pick<TeamSeasonObjectiveRecord, "objectiveId">): string | null {
  const key = z.objectiveId.startsWith("pool-") ? zielPoolKeyVon(z) : null;
  return key ? GRUPPEN_TEXT[ZIEL_POOL_KATALOG[key].gruppe] : null;
}

/** Passt `key` neben die schon vergebenen (Gruppenlimit und „Nie zusammen“)? */
export function zielPoolPasst(vergeben: readonly ZielPoolKey[], key: ZielPoolKey, gruppenLimit = ZIEL_POOL_GRUPPEN_LIMIT): boolean {
  if (vergeben.includes(key)) return false;
  const gruppe = ZIEL_POOL_KATALOG[key].gruppe;
  const schon = vergeben.filter((k) => k !== "erwartung" && ZIEL_POOL_KATALOG[k].gruppe === gruppe).length;
  if (schon >= gruppenLimit[gruppe]) return false;
  return !ZIEL_POOL_NIE_ZUSAMMEN.some(([a, b]) => (a === key && vergeben.includes(b)) || (b === key && vergeben.includes(a)));
}

/* ============================================================== Gemeinsame Zahlen */

export function zielPoolSaisonNr(gameState: GameState): number {
  const m = /(\d+)\s*$/.exec(gameState.season.id) ?? /season\s+(\d+)/i.exec(gameState.season.name ?? "");
  return m ? Number(m[1]) : 1;
}

function ergebnisIds(gameState: GameState): Set<string> {
  return new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.id));
}
const spieltageGesamt = (gameState: GameState) => gameState.season.matchdayIds?.length || 20;
const gespielt = (gameState: GameState) =>
  new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId)).size;
const offeneSpieltage = (gameState: GameState) => Math.max(0, spieltageGesamt(gameState) - gespielt(gameState));

const EINSATZ_MEMO = new WeakMap<object, Map<string, number>>();
/** Spieltage mit Einsatz je Spieler in der laufenden Saison (ein Spieltag zaehlt einmal). */
export function einsaetzeJeSpieler(gameState: GameState): Map<string, number> {
  const schluessel = gameState.seasonState.playerDisciplinePerformances ?? gameState.seasonState;
  const gemerkt = EINSATZ_MEMO.get(schluessel);
  if (gemerkt) return gemerkt;
  const ids = ergebnisIds(gameState);
  const tage = new Map<string, Set<string>>();
  for (const e of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ids.has(e.matchdayResultId)) continue;
    const set = tage.get(e.playerId) ?? new Set<string>();
    set.add(e.matchdayResultId);
    tage.set(e.playerId, set);
  }
  const aus = new Map([...tage].map(([id, set]) => [id, set.size] as const));
  EINSATZ_MEMO.set(schluessel, aus);
  return aus;
}

function kader(gameState: GameState, teamId: string): readonly GameState["players"][number][] {
  // TEMPO (28.12.): jedes Ziel eines Klubs fragt danach und sucht dabei in rund 3000 Spielern. Im Merker-Block je Stand und Klub einmal; nicht verändern.
  return gemerktJe("ziel-pool-kader", gameState, teamId, () => {
    const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
    return gameState.players.filter((p) => ids.has(p.id));
  });
}
const gehaltsSumme = (gameState: GameState, teamId: string) =>
  gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);

/** Staerke der besten 6 eines Teams in einer Farbe (Mittel). */
export function farbStaerke(gameState: GameState, teamId: string, farbe: Farbe): number | null {
  const werte = kader(gameState, teamId).map((p) => p.coreStats?.[farbe] ?? 0).sort((a, b) => b - a).slice(0, 6);
  return werte.length ? Math.round((werte.reduce((a, b) => a + b, 0) / werte.length) * 10) / 10 : null;
}

function neuzugaenge(gameState: GameState, teamId: string): Set<string> {
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return new Set(
    (gameState.transferHistory ?? [])
      .filter((t) => t.seasonId === gameState.season.id && t.toTeamId === teamId && t.transferType === "buy" && imKader.has(t.playerId))
      .map((t) => t.playerId),
  );
}

/** Fremde Spieler, die der Klub mindestens halb kennt (Scout-Kraft). */
function halbBekannte(gameState: GameState, teamId: string): number {
  const eigene = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return [...scoutKraftBekannte(gameState, teamId)].filter(([id, prozent]) => prozent >= SCOUTING_HALB_AB && !eigene.has(id)).length;
}

let sponsorLaeuft = false;
/** Das Sponsorziel, wie es Startseite und Sponsorseite zeigen (und wie es bezahlt wird). `null` ohne Sterne-Sponsor. */
function sponsorStand(gameState: GameState, teamId: string) {
  if (sponsorLaeuft) return null;
  sponsorLaeuft = true;
  try {
    return baueSterneUebersicht(gameState, teamId)?.ziel ?? null;
  } finally {
    sponsorLaeuft = false;
  }
}

/** Die Paarungen der Saison gegen den Rivalen (Spielplan) und ihr Ausgang nach Tagespunkten. */
export function rivalenDuelle(gameState: GameState, teamId: string): { rivaleId: string; gesamt: number; siege: number; niederlagen: number } | null {
  const primaer = getPrimaryTeamRivalry(gameState, teamId);
  const kandidaten = [primaer ? (primaer.teamAId === teamId ? primaer.teamBId : primaer.teamAId) : null, ...derbyGegner(gameState, teamId)];
  const paarungen = gameState.seasonState.schedule ?? [];
  const saisonTage = new Set(gameState.season.matchdayIds ?? []);
  const gegen = (id: string) =>
    paarungen.filter((f) => saisonTage.has(f.matchdayId) && ((f.homeTeamId === teamId && f.awayTeamId === id) || (f.awayTeamId === teamId && f.homeTeamId === id)));
  const rivaleId = kandidaten.find((id): id is string => Boolean(id) && gegen(id as string).length > 0);
  if (!rivaleId) return null;
  const duelle = gegen(rivaleId);
  let siege = 0;
  let niederlagen = 0;
  for (const d of duelle) {
    const wertungen = new Set(
      (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id && r.matchdayId === d.matchdayId).map((r) => r.id),
    );
    if (wertungen.size === 0) continue;
    let eigene = 0;
    let fremde = 0;
    for (const z of gameState.seasonState.disciplineResults ?? []) {
      if (!wertungen.has(z.matchdayResultId)) continue;
      if (z.teamId === teamId) eigene += z.teamPoints ?? z.totalScore ?? 0;
      else if (z.teamId === rivaleId) fremde += z.teamPoints ?? z.totalScore ?? 0;
    }
    if (eigene > fremde) siege += 1;
    else if (fremde > eigene) niederlagen += 1;
  }
  return { rivaleId, gesamt: duelle.length, siege, niederlagen };
}

function gebrocheneZusagen(gameState: GameState, teamId: string): number {
  let n = ereignisEintraege(gameState).filter((e) => e.teamId === teamId && e.seasonId === gameState.season.id && e.zusage?.status === "gebrochen" && !istMerkliste(e.zusage)).length;
  // Kaderrollen-Versprechen ohne Brief: erst nach dem letzten Spieltag endgueltig.
  if (offeneSpieltage(gameState) === 0 && gespielt(gameState) > 0) {
    for (const r of gameState.rosters) {
      // WORT_ZAEHLT: fuers Vorstandsziel zaehlt nur, was ausdruecklich versprochen wurde, nicht jede Vertragsrolle.
      if (r.teamId !== teamId || !r.rollenVersprechen || r.rollenVersprechen.vertrag) continue;
      const ziel = rollenSoll(gameState, r.rollenVersprechen, spieltageGesamt(gameState));
      if ((buildPlayerSeasonPerformance(gameState, r.playerId)?.appearances ?? 0) < ziel) n += 1;
    }
  }
  return n;
}

const GUV_MEMO = new WeakMap<GameState, Map<string, number>>();
let guvLaeuft = false;
/** Ergebnis des laufenden Geschaefts (GuV ohne Abloesen). Waehrend die GuV selbst die Vorstandsziele liest: `null` (kein Kreis). */
function laufendesErgebnis(gameState: GameState, teamId: string): number | null {
  if (guvLaeuft) return null;
  let memo = GUV_MEMO.get(gameState);
  if (!memo?.has(teamId)) {
    // TEMPO (28.12.): gefragt wird fast nur für die Teams, die „Schwarze Zahl“ als Ziel haben. Dann nur deren GuV rechnen (je Stand
    // rund 8 statt 40 Teams); wer sonst fragt (voller Pool, Vergabe, Zusage aus dem Gespräch), bekommt wie bisher die ganze Liga.
    const mitZiel = new Set(
      (gameState.seasonState.teamSeasonObjectives ?? [])
        .filter((o) => o.seasonId === gameState.season.id && o.objectiveId === "pool-schwarz")
        .map((o) => o.teamId),
    );
    const nurTeamIds = !memo && mitZiel.has(teamId) ? mitZiel : undefined;
    guvLaeuft = true;
    try {
      memo = new Map(
        [...resolveSeasonGuvByTeam(gameState, { ohneBoardziele: true, ohneLaufendePosten: true, nurTeamIds })].map(([id, guv]) => [
          id,
          Math.round(guv.posten.filter((p) => p.counted && p.key !== "transfers" && p.key !== "boardziele").reduce((s, p) => s + p.amount, 0) * 10) / 10,
        ]),
      );
    } finally {
      guvLaeuft = false;
    }
    GUV_MEMO.set(gameState, memo);
  }
  return memo.get(teamId) ?? null;
}

function gebaeudeWahl(gameState: GameState, teamId: string): { gebaeudeId: string; zielStufe: number; label: string } | null {
  const bestand = gameState.seasonState.teamFacilities?.[teamId]?.facilities ?? {};
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const offen = FACILITY_CATALOG.flatMap((f) => {
    const stufe = (bestand as Record<string, { level?: number } | undefined>)[f.facilityId]?.level ?? 0;
    const naechste = f.levels.find((l) => l.level === stufe + 1);
    return naechste ? [{ gebaeudeId: f.facilityId as string, zielStufe: stufe + 1, label: f.label, kosten: naechste.upgradeCost }] : [];
  });
  if (offen.length === 0) return null;
  const bezahlbar = offen.filter((o) => o.kosten <= Math.max(kasse, 0));
  const liste = (bezahlbar.length ? bezahlbar : offen).sort((a, b) => a.zielStufe - b.zielStufe || a.kosten - b.kosten || a.gebaeudeId.localeCompare(b.gebaeudeId));
  return liste[0]!;
}

/* ============================================================== Lage: kann das Ziel kommen? */

/**
 * In Saison 1 stehen die Ziele VOR dem Draft fest (Regel `startZiele`): dort darf keine Bedingung vom Kader abhaengen.
 * Fuer die Ziele mit eigenem Bauer (staerke, blamagen, halten, staffeln) entscheidet zusaetzlich, ob der Bauer etwas liefert.
 */
export function zielPoolLage(gameState: GameState, teamId: string, key: ZielPoolKey): boolean {
  const s1 = zielPoolSaisonNr(gameState) === 1;
  switch (key) {
    case "rivale":
      return rivalenDuelle(gameState, teamId) != null;
    case "wort":
      return !s1 && einsatzVersprechenFuer(gameState, teamId).size >= 2;
    case "jugend":
      return !s1 && kader(gameState, teamId).filter((p) => istEntwicklungsAlter(alterVonSpieler(gameState, p.id))).length >= 2;
    case "halten":
    case "verstaerkung":
    case "talent":
      return !s1 && (key !== "verstaerkung" || (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) > 0);
    case "staffeln":
      return !s1;
    case "gebaeude":
      return gebaeudeWahl(gameState, teamId) != null;
    case "scouting":
      return scoutKraftAktivFuer(gameState) || scoutAuftraegeAktivFuer(gameState);
    default:
      return true;
  }
}

/* ============================================================== Zaehlung der neuen Ziele */

type Stand = {
  label: string;
  detail: string;
  tipp: string;
  target: number | string;
  current: number | string | null;
  status: TeamSeasonObjectiveStatus;
  poolStand?: TeamSeasonObjectiveRecord["poolStand"];
};

/** Einer Zaehlung „ist von soll“: erfuellt sobald erreicht, verfehlt erst am Saisonende. */
const zaehlStatus = (ist: number, soll: number, offen: number): TeamSeasonObjectiveStatus => (ist >= soll ? "completed" : offen === 0 ? "failed" : "open");
/** Ein Zustand, der sich bis zuletzt drehen kann: entschieden wird am Saisonende. */
const endStatus = (ok: boolean, offen: number): TeamSeasonObjectiveStatus => (offen === 0 ? (ok ? "completed" : "failed") : ok ? "open" : "at_risk");
const zahl = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");

function stand(gameState: GameState, teamId: string, key: ZielPoolKey, vorher: TeamSeasonObjectiveRecord | null, sponsorZiele: ZielEntwurf[]): Stand | null {
  const offen = offeneSpieltage(gameState);
  const tage = spieltageGesamt(gameState);
  const jeSpieler = Math.max(1, Math.round((EINSAETZE_JE_SPIELER_BEI_20 * tage) / 20));
  const spieler = kader(gameState, teamId);
  const vorStart = gespielt(gameState) === 0;
  switch (key) {
    case "rivale": {
      const d = rivalenDuelle(gameState, teamId);
      if (!d) return null;
      const name = gameState.teams.find((t) => t.teamId === d.rivaleId)?.name ?? d.rivaleId;
      const noetig = Math.floor(d.gesamt / 2) + 1;
      const status: TeamSeasonObjectiveStatus = d.siege >= noetig ? "completed" : d.niederlagen > d.gesamt - noetig || offen === 0 ? "failed" : "open";
      return {
        label: "Den Rivalen schlagen",
        detail: `Gewinne ${d.gesamt > 1 ? `die Mehrheit der ${d.gesamt} Duelle` : "das Duell"} gegen ${name}.`,
        tipp: "An diesem Spieltag die beste Aufstellung und die besten Karten bringen.",
        target: noetig,
        current: `${d.siege}/${noetig}`,
        status,
      };
    }
    case "einsaetze": {
      const einsaetze = einsaetzeJeSpieler(gameState);
      const soll = Math.max(1, spieler.length - EINSAETZE_KADER_RESERVE);
      const ist = spieler.filter((p) => (einsaetze.get(p.id) ?? 0) >= jeSpieler).length;
      return {
        label: "Alle kommen zum Zug",
        detail: `${spieler.length ? `${soll} deiner ${spieler.length} Spieler` : "Fast jeder im Kader"} ${spieler.length ? "spielen" : "spielt"} an ${jeSpieler} oder mehr Spieltagen.`,
        tipp: "Rotieren und auch die Bank einsetzen.",
        target: soll,
        current: `${ist}/${soll}`,
        status: spieler.length ? zaehlStatus(ist, soll, offen) : "open",
      };
    }
    case "wort": {
      const n = gebrocheneZusagen(gameState, teamId);
      return {
        label: "Wort halten",
        detail: "Brich in dieser Saison kein Einsatz-Versprechen.",
        tipp: "Spieler mit Zusage rechtzeitig aufstellen.",
        target: 0,
        current: n === 0 ? "keins gebrochen" : `${n} gebrochen`,
        status: n > 0 ? "failed" : offen === 0 ? "completed" : "open",
      };
    }
    case "jugend": {
      const einsaetze = einsaetzeJeSpieler(gameState);
      const junge = spieler.filter((p) => istEntwicklungsAlter(alterVonSpieler(gameState, p.id)));
      const soll = Math.max(1, Math.round((JUGEND_EINSAETZE_BEI_20 * tage) / 20)) * Math.max(1, Math.min(JUGEND_HOECHSTENS_GEZAEHLT, junge.length));
      const ist = junge.reduce((s, p) => s + (einsaetze.get(p.id) ?? 0), 0);
      return {
        label: "Jugend spielen lassen",
        detail: `Deine Spieler bis 23 kommen zusammen auf ${soll} Einsätze.`,
        tipp: "Junge Spieler aufstellen statt nur auf die Bank setzen.",
        target: soll,
        current: `${ist}/${soll}`,
        status: zaehlStatus(ist, soll, offen),
      };
    }
    case "besser": {
      const ist = spieler.filter((p) => nettoSeitSaisonstart(gameState, p) >= BESSER_ZUWACHS).length;
      return {
        label: "Spieler besser machen",
        detail: `Mindestens ${BESSER_SPIELER} Spieler werden in dieser Saison um ${BESSER_ZUWACHS} Attributpunkte oder mehr stärker.`,
        tipp: "Trainingsziele passend setzen, Talente einsetzen, Trainingszentrum ausbauen.",
        target: BESSER_SPIELER,
        current: `${ist}/${BESSER_SPIELER}`,
        status: offen === 0 ? (ist >= BESSER_SPIELER ? "completed" : "failed") : "open",
      };
    }
    case "schwachstelle": {
      const farben = Object.keys(FARBE_NAME) as Farbe[];
      // Bis zum ersten Spieltag ist „Saisonstart“ der Kader von heute, danach steht der Startwert.
      const fest = !vorStart && vorher?.poolStand?.startWert != null ? vorher.poolStand : null;
      const achse = fest?.achse ?? farben.slice().sort((a, b) => (farbStaerke(gameState, teamId, a) ?? 0) - (farbStaerke(gameState, teamId, b) ?? 0))[0]!;
      const jetzt = farbStaerke(gameState, teamId, achse);
      const startWert = fest?.startWert ?? jetzt ?? 0;
      const ziel = Math.round((startWert + SCHWACHSTELLE_PUNKTE) * 10) / 10;
      const bereit = spieler.length >= 6;
      return {
        label: "Schwachstelle schließen",
        detail: bereit
          ? `${FARBE_NAME[achse]} ist deine schwächste Farbe: die besten 6 steigen dort von ${zahl(startWert)} auf ${zahl(ziel)}.`
          : `Deine schwächste Farbe wird um ${SCHWACHSTELLE_PUNKTE} Punkt${SCHWACHSTELLE_PUNKTE > 1 ? "e" : ""} stärker.`,
        tipp: "Dort gezielt trainieren oder passend einkaufen.",
        target: bereit ? zahl(ziel) : `+${SCHWACHSTELLE_PUNKTE}`,
        current: bereit && jetzt != null ? zahl(jetzt) : null,
        status: bereit && !vorStart ? endStatus((jetzt ?? 0) >= ziel, offen) : "open",
        poolStand: bereit ? { startWert, achse } : null,
      };
    }
    case "schwarz": {
      const ergebnis = vorStart && offen > 0 ? null : laufendesErgebnis(gameState, teamId);
      return {
        label: "Schwarze Zahl",
        detail: "Schließe die Saison im laufenden Geschäft ohne Verlust ab. Ablösen zählen nicht mit.",
        tipp: "Gehälter im Griff halten, Einnahmen steigern.",
        target: "0 C oder mehr",
        current: ergebnis == null ? null : `${ergebnis >= 0 ? "+" : ""}${zahl(ergebnis)} C`,
        status: ergebnis == null ? "open" : endStatus(ergebnis >= 0, offen),
      };
    }
    case "gehalt": {
      const summe = gehaltsSumme(gameState, teamId);
      const v = gameState.seasonState.budgetVereinbarung?.[teamId];
      const vereinbart = v && v.seasonId === gameState.season.id && v.gehaltsTopf > 0 ? v.gehaltsTopf : null;
      const fest = !vorStart && vorher?.poolStand?.startWert != null ? vorher.poolStand.startWert : null;
      const linie = vereinbart ?? fest ?? Math.round(summe * GEHALT_LINIE_OHNE_VEREINBARUNG * 10) / 10;
      return {
        label: "Gehalt im Rahmen",
        detail: linie > 0 ? `Deine Gehälter bleiben am Saisonende bei höchstens ${zahl(linie)} C.` : "Deine Gehälter bleiben am Saisonende unter der Linie des Vorstands.",
        tipp: "Teure Bankspieler abgeben, beim Verlängern hart verhandeln.",
        target: linie > 0 ? `${zahl(linie)} C` : "Linie des Vorstands",
        current: summe > 0 ? `${zahl(summe)} C` : null,
        status: linie > 0 && summe > 0 ? endStatus(summe <= linie + 0.05, offen) : "open",
        poolStand: linie > 0 ? { startWert: linie } : null,
      };
    }
    case "schulden": {
      const neu = (gameState.seasonState.loans ?? []).filter((l) => l.borrowerTeamId === teamId && l.originatedSeasonId === gameState.season.id).length;
      return {
        label: "Ohne Schulden",
        detail: "Komm ohne neuen Kredit durch die Saison.",
        tipp: "Nicht über die Verhältnisse kaufen und bauen.",
        target: 0,
        current: neu === 0 ? "kein neuer Kredit" : `${neu} neuer Kredit${neu > 1 ? "e" : ""}`,
        status: neu > 0 ? "failed" : offen === 0 ? "completed" : "open",
      };
    }
    case "verstaerkung": {
      const neu = neuzugaenge(gameState, teamId);
      const beste = spieler
        .map((p) => ({ id: p.id, name: p.name, s: computeCurrentAbilityScore(p.coreStats) ?? 0 }))
        .sort((a, b) => b.s - a.s)
        .slice(0, 6);
      const treffer = beste.find((b) => neu.has(b.id));
      return {
        label: "Verstärkung holen",
        detail: "Hol einen Spieler, der zu deinen besten 6 gehört.",
        tipp: "Im Transferfenster gezielt einen Stammspieler kaufen.",
        target: 1,
        current: treffer ? treffer.name : "noch keiner",
        status: offen === 0 ? (treffer ? "completed" : "failed") : "open",
      };
    }
    case "talent": {
      const neu = neuzugaenge(gameState, teamId);
      const potenzial = new Map((gameState.playerPotential ?? []).map((r) => [r.playerId, r.hiddenPotentialScore] as const));
      const treffer = spieler.find((p) => neu.has(p.id) && (alterVonSpieler(gameState, p.id) ?? 99) <= TALENT_ALTER_MAX && (potenzial.get(p.id) ?? 0) >= TALENT_POTENZIAL_AB);
      return {
        label: "Talent verpflichten",
        detail: `Hol einen Spieler bis ${TALENT_ALTER_MAX} mit hohem Potenzial.`,
        tipp: "Scouten, dann zuschlagen.",
        target: 1,
        current: treffer ? treffer.name : "noch keiner",
        status: treffer ? "completed" : offen === 0 ? "failed" : "open",
      };
    }
    case "gebaeude": {
      const fest = vorher?.poolStand?.gebaeudeId && vorher.poolStand.zielStufe ? vorher.poolStand : null;
      const wahl = fest ? null : gebaeudeWahl(gameState, teamId);
      const gebaeudeId = fest?.gebaeudeId ?? wahl?.gebaeudeId;
      const zielStufe = fest?.zielStufe ?? wahl?.zielStufe;
      if (!gebaeudeId || !zielStufe) return null;
      const name = FACILITY_CATALOG.find((f) => f.facilityId === gebaeudeId)?.label ?? gebaeudeId;
      const stufe = (gameState.seasonState.teamFacilities?.[teamId]?.facilities as Record<string, { level?: number } | undefined> | undefined)?.[gebaeudeId]?.level ?? 0;
      const imBau = (gameState.seasonState.facilityEvents ?? []).some(
        (e) => e.teamId === teamId && e.seasonId === gameState.season.id && e.facilityId === gebaeudeId && (e.source === "facility_build_started" || e.source === "manual_facility_upgrade"),
      );
      const fertig = stufe >= zielStufe || imBau;
      return {
        label: `${name} ausbauen`,
        detail: `Bring das Gebäude „${name}“ auf Stufe ${zielStufe}.`,
        tipp: "Bau in Auftrag geben. Der Baubeginn zählt.",
        target: zielStufe,
        current: stufe >= zielStufe ? `Stufe ${stufe}` : imBau ? "im Bau" : `Stufe ${stufe}`,
        status: fertig ? "completed" : offen === 0 ? "failed" : "open",
        poolStand: { gebaeudeId, zielStufe },
      };
    }
    case "sponsor": {
      const z = sponsorStand(gameState, teamId);
      if (z) {
        const erreicht = !z.kaderOffen && z.erfuellung >= 1;
        return {
          label: "Sponsoren zufriedenstellen",
          detail: `Erreiche dein Sponsorziel: ${z.aufgabe}`,
          tipp: "Sponsoren wählen, deren Ziele zu deinem Team passen, und sie verfolgen.",
          target: "erreicht",
          current: z.kaderOffen ? null : erreicht ? "erreicht" : `${Math.round(z.erfuellung * 100)} %`,
          status: z.kaderOffen || vorStart ? "open" : endStatus(erreicht, offen),
        };
      }
      const echte = echteSponsorZiele(sponsorZiele);
      const soll = Math.max(1, Math.ceil(echte.length / 2));
      const ist = echte.filter((z) => z.status === "completed").length;
      // Unterschrieben, aber der Vertrag stellt kein Ziel (Sicher, Werbepartner, lokale Marke): das ist nicht „kein Sponsor“.
      const ohneZiel = echte.length ? null : getTeamSponsorContract(gameState, teamId);
      if (ohneZiel) {
        return {
          label: "Sponsoren zufriedenstellen",
          detail: `Dein Vertrag mit ${ohneZiel.name} stellt kein Ziel. Dieses Vorstandsziel bringt und kostet nichts.`,
          tipp: "Nichts zu tun. Ein Sponsorziel gibt es erst mit einem Vertrag, der eines stellt.",
          target: "—",
          current: SPONSOR_ZIEL_OHNE_STAND,
          status: "open",
        };
      }
      return {
        label: "Sponsoren zufriedenstellen",
        detail: echte.length === 1 ? "Erfülle dein Sponsorziel." : echte.length ? `Erfülle ${soll} deiner ${echte.length} Sponsorziele.` : "Erfülle die Hälfte deiner Sponsorziele.",
        tipp: "Sponsoren wählen, deren Ziele zu deinem Team passen, und sie verfolgen.",
        target: soll,
        current: echte.length ? `${ist}/${soll}` : "kein Sponsor",
        status: echte.length ? zaehlStatus(ist, soll, offen) : "open",
      };
    }
    case "scouting": {
      if (scoutKraftAktivFuer(gameState)) {
        const jetzt = halbBekannte(gameState, teamId);
        const startWert = !vorStart && vorher?.poolStand?.startWert != null ? vorher.poolStand.startWert : jetzt;
        const neu = Math.max(0, jetzt - startWert);
        return {
          label: "Scouting nutzen",
          detail: `Lerne in dieser Saison ${SCOUTING_NEU_BEKANNT} fremde Spieler neu mindestens halb kennen.`,
          tipp: "Suchprofile anlegen und das Scouting-Büro ausbauen.",
          target: SCOUTING_NEU_BEKANNT,
          current: `${neu}/${SCOUTING_NEU_BEKANNT}`,
          status: zaehlStatus(neu, SCOUTING_NEU_BEKANNT, offen),
          poolStand: { startWert },
        };
      }
      const gesichtet = new Set<string>();
      for (const a of gameState.seasonState.scoutAuftraegeByTeamId?.[teamId]?.auftraege ?? []) {
        if (a.saisonId === gameState.season.id) for (const id of a.gesichtet) gesichtet.add(id);
      }
      return {
        label: "Scouting nutzen",
        detail: `Lass in dieser Saison ${SCOUTING_SPIELER} Spieler scouten.`,
        tipp: "Scout-Aufträge anlegen und die Scouts nicht leer laufen lassen.",
        target: SCOUTING_SPIELER,
        current: `${gesichtet.size}/${SCOUTING_SPIELER}`,
        status: zaehlStatus(gesichtet.size, SCOUTING_SPIELER, offen),
      };
    }
    default:
      return null;
  }
}

/** Verfolgt ein Mensch die Einsatz-Ziele nicht selbst (Aufstellung an die KI), zaehlen sie nie gegen ihn. */
function aufstellungDelegiert(gameState: GameState, teamId: string): boolean {
  const settings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return isBereichDelegiert(settings, "einsatzliste");
}

/** Ein neues Pool-Ziel (Kennung `pool-<stelle>`); `null`, wenn es nicht messbar ist. */
export function bauePoolZiel(gameState: GameState, teamId: string, key: ZielPoolKey, sponsorZiele: ZielEntwurf[] = []): ZielEntwurf | null {
  const vorher =
    (gameState.seasonState.teamSeasonObjectives ?? []).find((o) => o.seasonId === gameState.season.id && o.teamId === teamId && o.objectiveId === `pool-${key}`) ?? null;
  const s = stand(gameState, teamId, key, vorher, sponsorZiele);
  if (!s) return null;
  const k = ZIEL_POOL_KATALOG[key];
  const schonen = EINSATZ_ZIELE.has(key) && (s.status === "failed" || s.status === "at_risk") && aufstellungDelegiert(gameState, teamId);
  const status: TeamSeasonObjectiveStatus = schonen ? "open" : s.status;
  const category: TeamSeasonObjectiveRecord["category"] =
    k.gruppe === "finanzen" ? "finance" : k.gruppe === "transfers" ? "roster" : k.gruppe === "verein" ? "facility" : k.gruppe === "entwicklung" ? "development" : k.gruppe === "kader" ? "roster" : "sport";
  return {
    objectiveId: `pool-${key}`,
    category,
    label: s.label,
    detail: schonen ? `${s.detail} Die Aufstellung ist delegiert, darum zählt es nicht gegen dich.` : s.detail,
    poolTipp: s.tipp,
    poolStand: s.poolStand ?? null,
    targetValue: s.target,
    currentValue: s.current,
    status,
    boardConfidenceDelta: status === "completed" ? k.plus : status === "failed" ? k.minus : 0,
    source: "ziel_pool",
  };
}

/* ============================================================== Lage am Saisonfortschritt (nur Anzeige) */

export type ZielPoolTempo = { ton: "gut" | "warn" | "schlecht"; text: "Auf Kurs" | "Offen" | "Eng" | "In Gefahr"; grund: string };

const AUF_KURS: ZielPoolTempo = { ton: "gut", text: "Auf Kurs", grund: "Du liegst im Plan." };
const OFFEN: ZielPoolTempo = { ton: "warn", text: "Offen", grund: "Noch nichts entschieden." };
const ENG: ZielPoolTempo = { ton: "warn", text: "Eng", grund: "Für diesen Zeitpunkt der Saison liegst du knapp zurück." };
const GEFAHR: ZielPoolTempo = { ton: "schlecht", text: "In Gefahr", grund: "Für diesen Zeitpunkt der Saison liegst du deutlich zurück." };

/** `anteil` = Stand geteilt durch das, was bei diesem Saisonfortschritt da sein sollte. */
const nachTempo = (anteil: number, fortschritt: number) => (anteil >= 0.9 ? AUF_KURS : anteil >= 0.5 || fortschritt < 0.25 ? ENG : GEFAHR);

/**
 * Liegt ein neues Pool-Ziel mitten in der Saison im Plan? `null` = kein Pool-Ziel oder schon entschieden.
 * Nur Anzeige: Status und Abrechnung bleiben unveraendert.
 */
export function zielPoolTempo(
  gameState: GameState,
  z: Pick<TeamSeasonObjectiveRecord, "objectiveId" | "status" | "teamId" | "poolStand">,
): ZielPoolTempo | null {
  if (!z.objectiveId.startsWith("pool-") || z.status === "completed" || z.status === "failed" || offeneSpieltage(gameState) === 0) return null;
  const key = z.objectiveId.slice(5) as ZielPoolKey;
  const teamId = z.teamId;
  if (gespielt(gameState) === 0) return OFFEN;
  const f = gespielt(gameState) / spieltageGesamt(gameState);
  const tage = spieltageGesamt(gameState);
  const jeSpieler = Math.max(1, Math.round((EINSAETZE_JE_SPIELER_BEI_20 * tage) / 20));
  const spieler = kader(gameState, teamId);
  const delegiert = (t: ZielPoolTempo) => (t.ton !== "gut" && aufstellungDelegiert(gameState, teamId) ? OFFEN : t);
  const offenBis = f < 0.5 ? OFFEN : f < 0.85 ? ENG : GEFAHR;
  switch (key) {
    case "einsaetze": {
      const noetig = Math.floor(jeSpieler * f);
      if (noetig < 1) return OFFEN;
      const einsaetze = einsaetzeJeSpieler(gameState);
      const imPlan = spieler.filter((p) => (einsaetze.get(p.id) ?? 0) >= noetig).length;
      return delegiert(nachTempo(imPlan / Math.max(1, spieler.length - EINSAETZE_KADER_RESERVE), f));
    }
    case "jugend": {
      const einsaetze = einsaetzeJeSpieler(gameState);
      const junge = spieler.filter((p) => istEntwicklungsAlter(alterVonSpieler(gameState, p.id)));
      const soll = Math.max(1, Math.round((JUGEND_EINSAETZE_BEI_20 * tage) / 20)) * Math.max(1, Math.min(JUGEND_HOECHSTENS_GEZAEHLT, junge.length));
      return delegiert(nachTempo(junge.reduce((s, p) => s + (einsaetze.get(p.id) ?? 0), 0) / (soll * f), f));
    }
    case "besser":
      return nachTempo(spieler.filter((p) => nettoSeitSaisonstart(gameState, p) >= BESSER_ZUWACHS * f).length / BESSER_SPIELER, f);
    case "schwachstelle": {
      const { achse, startWert } = z.poolStand ?? {};
      const jetzt = achse ? farbStaerke(gameState, teamId, achse as Farbe) : null;
      return jetzt == null || startWert == null ? OFFEN : nachTempo((jetzt - startWert) / (SCHWACHSTELLE_PUNKTE * f), f);
    }
    case "scouting": {
      if (!scoutKraftAktivFuer(gameState)) return OFFEN;
      const neu = Math.max(0, halbBekannte(gameState, teamId) - (z.poolStand?.startWert ?? halbBekannte(gameState, teamId)));
      return nachTempo(neu / (SCOUTING_NEU_BEKANNT * f), f);
    }
    case "sponsor": {
      const s = sponsorStand(gameState, teamId);
      if (!s || s.kaderOffen) return OFFEN;
      if (s.erfuellung >= 1 || s.erfuellungPrognose >= 1) return AUF_KURS;
      return s.erfuellungPrognose >= 0.7 ? ENG : GEFAHR;
    }
    case "rivale": {
      const d = rivalenDuelle(gameState, teamId);
      if (!d || d.siege + d.niederlagen === 0) return OFFEN;
      return d.niederlagen > d.siege ? ENG : AUF_KURS;
    }
    case "verstaerkung":
    case "talent":
    case "gebaeude":
      return offenBis;
    default:
      return z.status === "at_risk" ? ENG : AUF_KURS;
  }
}

/* ============================================================== Auswahl */

function zufall(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Die Pool-Stellen, die dieses Team in seiner letzten Saison vor dieser hatte. */
export function zielPoolVorsaison(gameState: GameState, teamId: string): { keys: Set<ZielPoolKey>; staffelnLaeuft: boolean } {
  const nr = zielPoolSaisonNr(gameState);
  const alte = (gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => o.teamId === teamId && o.seasonId !== gameState.season.id);
  const nrVon = (id: string) => Number(/(\d+)\s*$/.exec(id)?.[1] ?? 0);
  const letzte = Math.max(0, ...alte.map((o) => nrVon(o.seasonId)).filter((n) => n < nr));
  const zuletzt = alte.filter((o) => nrVon(o.seasonId) === letzte);
  const keys = new Set(zuletzt.map(zielPoolKeyVon).filter((k): k is ZielPoolKey => k != null && k !== "erwartung"));
  const staffeln = zuletzt.find((o) => o.objectiveId === "board-vertragslaufzeiten");
  return { keys, staffelnLaeuft: Boolean(staffeln?.laufzeit && staffeln.laufzeit.bisSaisonNr >= nr) };
}

/** Gewicht eines Ziels fuer diesen Verein: Vorstandstyp, Vereinsprofil und Lage. @stellschraube */
export function zielPoolGewicht(gameState: GameState, teamId: string, key: ZielPoolKey): number {
  const k = ZIEL_POOL_KATALOG[key];
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const zehner = (v: number | null | undefined) => (typeof v === "number" ? (v > 10 ? v / 10 : v) : 5);
  let g = 1;
  if (k.liebling && k.liebling === vorstandCharakterFuer(gameState, teamId).charakter) g *= 2;
  if (k.gruppe === "kader" && zehner(identity?.harmony) >= 8) g *= 1.5;
  if ((k.gruppe === "sport" || key === "verstaerkung") && zehner(identity?.ambition) >= 8) g *= 1.5;
  if (k.gruppe === "finanzen" && zehner(identity?.finances) >= 8) g *= 1.5;
  if (key === "stimmung") {
    const moral = (gameState.playerMoraleState ?? []).filter((m) => m.teamId === teamId).map((m) => m.morale);
    if (moral.length && moral.reduce((a, b) => a + b, 0) / moral.length < 60) g *= 2;
  }
  if (key === "gehalt") {
    const v = gameState.seasonState.budgetVereinbarung?.[teamId];
    if (v && v.gehaltsTopf > 0 && gehaltsSumme(gameState, teamId) >= v.gehaltsTopf * 0.9) g *= 2;
  }
  return g;
}

/**
 * Die 5 wechselnden Ziele. `kandidaten` sind die heute baubaren Stellen. Fest am Spielstand (Saat, Saison, Team), damit Neuladen nichts
 * aendert. Reicht es nicht, wird zuerst die Vorsaison wieder erlaubt, dann das Gruppenlimit auf 3 gelockert; „Nie zusammen“ bleibt.
 */
export function waehleZielPool(gameState: GameState, teamId: string, kandidaten: ReadonlySet<ZielPoolKey>): ZielPoolKey[] {
  const rnd = zufall(mitSpannenSaat(gameState, `zielpool|${gameState.season.id}|${teamId}`));
  const vorsaison = zielPoolVorsaison(gameState, teamId);
  const erlaubt = ZIEL_POOL_KEYS.filter((k) => k !== "erwartung" && kandidaten.has(k));
  const gewaehlt: ZielPoolKey[] = [];
  const nimm = (key: ZielPoolKey) => {
    if (gewaehlt.length < ZIEL_POOL_ANZAHL && kandidaten.has(key) && zielPoolPasst(gewaehlt, key)) gewaehlt.push(key);
  };
  // Saison 1: das Bereichsziel vom Spielstart steht schon fest. Ein laufendes Staffel-Ziel bleibt fuer seine zweite Saison.
  if (zielPoolSaisonNr(gameState) === 1) nimm("staerke");
  if (vorsaison.staffelnLaeuft) nimm("staffeln");
  const ziehe = (liste: ZielPoolKey[], limit = ZIEL_POOL_GRUPPEN_LIMIT) => {
    while (gewaehlt.length < ZIEL_POOL_ANZAHL) {
      const offen = liste.filter((k) => zielPoolPasst(gewaehlt, k, limit));
      if (offen.length === 0) return;
      const gewichte = offen.map((k) => zielPoolGewicht(gameState, teamId, k));
      let x = rnd() * gewichte.reduce((a, b) => a + b, 0);
      let i = 0;
      while (i < offen.length - 1 && x >= gewichte[i]!) x -= gewichte[i++]!;
      gewaehlt.push(offen[i]!);
    }
  };
  ziehe(erlaubt.filter((k) => !vorsaison.keys.has(k)));
  ziehe(erlaubt);
  ziehe(erlaubt, { sport: 1, kader: 3, entwicklung: 3, finanzen: 3, transfers: 3, verein: 3 });
  return gewaehlt;
}
