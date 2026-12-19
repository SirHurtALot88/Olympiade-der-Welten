/**
 * VEREINSRUF UND SPIELER-ANSPRUCH (19.12., Scheibe R1a, Doku `docs/regeln/reputation.md`, Konzept `gesamtkonzept.md` Abschnitt 6 und 18).
 *
 * NUR ANZEIGE: nichts im Spiel (Zusage, Kauf, Verkauf, KI, Wertung) liest diese Zahlen. Sie sollen Chris zeigen, wie Ruf und Anspruch
 * ausfallen, bevor R1b sie auf Zusagen wirken laesst.
 *
 * RUF JE TEAM (0 bis 100, abgeleitet, NICHT gespeichert; NICHT die Ruhm-Waehrung der Truhen):
 *   Liga        20   Liga 1 = 20, Liga 2 = 0 (ohne Liga-Trennung neutral 10)
 *   Platz       30   Platz der letzten zwei abgeschlossenen Saisons ueber beide Ligen, juengste zaehlt 60 %, aeltere 40 %
 *   Titel       15   Meistertitel der Liga 1 in den letzten fuenf Saisons, je Titel 5
 *   Kaderstaerke 25  Rang der Kaderstaerke (Mittel der besten 6 je Disziplin, wie die Teamseite) ueber alle Teams
 *   Sponsor-Ruf 10   Ruf-Wert der Sponsor-Rechnung (`rufFuer`, 0 bis 100) durch 10
 *
 * ANSPRUCH JE SPIELER (0 bis 100): Marktwert-Perzentil ueber alle Spieler, plus/minus 8 nach Ehrgeiz (Persoenlichkeitswert EHR 1 bis 100,
 * 50 = Mitte). FIT SENKT DEN ANSPRUCH: ein hoher Team-Fit (ab 20) erlaubt ein Team bis zu 20 Punkte unter dem Anspruch, ein schlechter Fit
 * (ab -10) verlangt 10 Punkte mehr; dazwischen gerade Linien. Passt = Ruf des Teams >= Anspruch + Fit-Wirkung.
 * NICHT gebaut (kein Datum im Spiel): „sucht seit X Spieltagen“ (bis -15). Kommt mit E1a (Ablösefreie am Markt).
 *
 * RECHNUNG EINMAL: die Ruf-Tabelle aller Teams und das Marktwert-Gefuege der Spieler werden je Stand des Spielstands gerechnet (Saison, Spieltag,
 * Kader-Fingerabdruck, Archiv), nie beim Klick und nie je Zeile. Der Spielstand wird nicht veraendert.
 *
 * NEBEL: der Ruf ist oeffentlich (Liga, Tabelle, Kaderstaerke-Rang sind es schon). Der Anspruch eines FREMDEN Spielers steckt Ehrgeiz drin und
 * zeigt deshalb nur mit Scouting-Wissen etwas: Wissen 0 nichts, 1 nur ein Stufenwort, 2 (voll gescoutet) das Wort und die Passung, nie eine Zahl;
 * die Zahl gibt es nur beim eigenen Spieler (Wissen 3). Nie „~Zahl“, keine Sortierung nach dem Anspruch.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { buildOrderedFoundationDisciplines } from "@/lib/foundation/tabs/teams-ui-helpers";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { leseSaisonHistorie } from "@/lib/persistence/foundation-season-history-projection";
import { baueHistorieSaisons, baueTeamVerlauf } from "@/lib/foundation/historie-modern";
import { rufFuer } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { calculateTransfermarktFit, toStringArray } from "@/lib/market/transfermarkt-fit";
import { getLeagueLevel } from "@/lib/season/league-history";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

// ── Stellschrauben (alle Zahlen des Konzepts an einer Stelle) ──────────────────────────────────────────────────────────────

export const RUF_MAX = { liga: 20, platz: 30, titel: 15, kader: 25, sponsor: 10 } as const;
export type RufTeilKey = keyof typeof RUF_MAX;
/** Gewicht der juengsten und der davor liegenden abgeschlossenen Saison im Platz-Teil. */
export const RUF_PLATZ_GEWICHT: readonly [number, number] = [0.6, 0.4];
export const RUF_TITEL_FENSTER = 5;
export const RUF_TITEL_JE_STUECK = 5;

export const ANSPRUCH_EHRGEIZ_SPANNE = 8;
/** Fit, ab dem die volle Senkung gilt (FIT_SCHWELLEN des Marktes enden bei 20), und die Senkung selbst. */
export const FIT_SENKUNG_AB = 20;
export const FIT_SENKUNG_MAX = 20;
/** Fit, ab dem der volle Aufschlag gilt, und der Aufschlag selbst. */
export const FIT_AUFSCHLAG_AB = -10;
export const FIT_AUFSCHLAG_MAX = 10;

const RUF_LABEL: Record<RufTeilKey, string> = { liga: "Liga", platz: "Platz", titel: "Titel", kader: "Kaderstärke", sponsor: "Sponsor-Ruf" };

const klemme = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const rund1 = (x: number) => Math.round(x * 10) / 10;

// ── Reine Kerne ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type RufEingabe = {
  /** Stufe der Liga (1, 2, ...); `null` ohne Liga-Trennung. */
  ligaStufe: number | null;
  /** Anteil der abgeschlossenen Saisons am Platz: 0 = Erster, 1 = Letzter (ueber beide Ligen); juengste Saison zuerst, hoechstens zwei. */
  platzAnteile: readonly number[];
  /** Meistertitel der Liga 1 im Fenster. */
  titel: number;
  /** Rang der Kaderstaerke (1 = bester) und Zahl der Teams; `null` ohne Rang. */
  kaderRang: number | null;
  teamAnzahl: number;
  /** Ruf-Wert der Sponsor-Rechnung 0 bis 100; `null` = nicht vorhanden. */
  sponsorRuf: number | null;
};

export type RufTeil = { key: RufTeilKey; label: string; wert: number; max: number; grund: string };

export type VereinsRuf = { teamId: string; wert: number; teile: RufTeil[]; rang: number; teamAnzahl: number };

/** Die fuenf Teile des Rufs (rein). */
export function rufTeileKern(e: RufEingabe): RufTeil[] {
  const teil = (key: RufTeilKey, wert: number, grund: string): RufTeil => ({ key, label: RUF_LABEL[key], wert: rund1(klemme(wert, 0, RUF_MAX[key])), max: RUF_MAX[key], grund });

  const liga =
    e.ligaStufe == null
      ? teil("liga", RUF_MAX.liga / 2, "keine Liga-Trennung, neutral")
      : e.ligaStufe === 1
        ? teil("liga", RUF_MAX.liga, "spielt in Liga 1")
        : teil("liga", 0, `spielt in Liga ${e.ligaStufe}`);

  let platz: RufTeil;
  if (e.platzAnteile.length === 0) {
    platz = teil("platz", RUF_MAX.platz / 2, "noch keine abgeschlossene Saison, neutral");
  } else if (e.platzAnteile.length === 1) {
    platz = teil("platz", RUF_MAX.platz * (1 - e.platzAnteile[0]!), "letzte Saison, über beide Ligen");
  } else {
    const [g1, g2] = RUF_PLATZ_GEWICHT;
    platz = teil("platz", RUF_MAX.platz * (1 - (g1 * e.platzAnteile[0]! + g2 * e.platzAnteile[1]!)), "letzte zwei Saisons (60 % / 40 %), über beide Ligen");
  }

  const titel = teil("titel", Math.min(RUF_MAX.titel, e.titel * RUF_TITEL_JE_STUECK), `${e.titel} Meistertitel Liga 1 in den letzten ${RUF_TITEL_FENSTER} Saisons`);

  const kader =
    e.kaderRang != null && e.teamAnzahl > 1
      ? teil("kader", RUF_MAX.kader * ((e.teamAnzahl - e.kaderRang) / (e.teamAnzahl - 1)), `Kaderstärke Rang ${e.kaderRang} von ${e.teamAnzahl}`)
      : teil("kader", RUF_MAX.kader / 2, "kein Rang, neutral");

  const sponsor =
    e.sponsorRuf != null && Number.isFinite(e.sponsorRuf)
      ? teil("sponsor", e.sponsorRuf / 10, `Ruf der Sponsor-Rechnung ${Math.round(e.sponsorRuf)} von 100`)
      : teil("sponsor", RUF_MAX.sponsor / 2, "kein Sponsor-Ruf, neutral");

  return [liga, platz, titel, kader, sponsor];
}

/** Ruf als ganze Zahl 0 bis 100 aus den Teilen (rein). */
export function rufWertKern(teile: readonly RufTeil[]): number {
  return Math.round(klemme(teile.reduce((s, t) => s + t.wert, 0), 0, 100));
}

/** Anspruch 0 bis 100 aus Marktwert-Perzentil (0 bis 100) und Ehrgeiz (1 bis 100) (rein). */
export function anspruchKern(input: { mwPerzentil: number; ehrgeiz: number }): number {
  const ehr = klemme(input.ehrgeiz, 1, 100);
  const verschiebung = ((ehr - 50) / 50) * ANSPRUCH_EHRGEIZ_SPANNE;
  return Math.round(klemme(input.mwPerzentil + verschiebung, 0, 100));
}

/**
 * Wirkung des Team-Fits auf den Anspruch in Punkten: negativ = Anspruch sinkt (bis -20 ab Fit 20), positiv = Anspruch steigt (bis +10 ab Fit -10).
 * Ohne Fit (`null`) keine Wirkung.
 */
export function fitWirkungKern(fit: number | null | undefined): number {
  if (fit == null || !Number.isFinite(fit)) return 0;
  if (fit >= 0) return fit === 0 ? 0 : -FIT_SENKUNG_MAX * Math.min(1, fit / FIT_SENKUNG_AB);
  return FIT_AUFSCHLAG_MAX * Math.min(1, fit / FIT_AUFSCHLAG_AB);
}

export type Passung = {
  /** Anspruch plus Fit-Wirkung, 0 bis 100 (ein Team braucht nie mehr als 100). */
  effektiv: number;
  fitWirkung: number;
  /** Ruf minus effektiver Anspruch; ab 0 passt das Team. */
  luecke: number;
  passt: boolean;
};

export function passungKern(input: { anspruch: number; ruf: number; fit: number | null | undefined }): Passung {
  const fitWirkung = Math.round(fitWirkungKern(input.fit) * 10) / 10;
  const effektiv = Math.round(klemme(input.anspruch + fitWirkung, 0, 100) * 10) / 10;
  const luecke = Math.round((input.ruf - effektiv) * 10) / 10;
  return { effektiv, fitWirkung, luecke, passt: luecke >= 0 };
}

/** Stufenwort zum Ruf (Kachel der Teamseite). */
export function rufWort(ruf: number): string {
  if (ruf >= 80) return "Weltklasse";
  if (ruf >= 60) return "Spitze";
  if (ruf >= 45) return "Etabliert";
  if (ruf >= 30) return "Aufbau";
  return "Klein";
}

/** Stufenwort zum Anspruch (fuer fremde Spieler statt der Zahl). */
export function anspruchWort(anspruch: number): string {
  if (anspruch >= 80) return "sehr hoch";
  if (anspruch >= 60) return "hoch";
  if (anspruch >= 40) return "mittel";
  if (anspruch >= 20) return "bescheiden";
  return "kaum";
}

// ── Spielstand: Ruf-Tabelle und Marktwert-Gefuege, je Stand einmal ─────────────────────────────────────────────────────────

export type RufTabelle = { jeTeam: Map<string, VereinsRuf>; teamAnzahl: number };
type SpielerGefuege = { mwSortiert: number[]; anzahl: number };

const rufNachObjekt = new WeakMap<object, RufTabelle>();
const rufNachStand = new Map<string, RufTabelle>();
const gefuegeNachObjekt = new WeakMap<object, SpielerGefuege>();
const gefuegeNachStand = new Map<string, SpielerGefuege>();
const CACHE_MAX = 6;

function merke<T>(karte: Map<string, T>, schluessel: string, wert: T) {
  if (karte.size >= CACHE_MAX) karte.delete(karte.keys().next().value as string);
  karte.set(schluessel, wert);
}

/** Fingerabdruck des Stands: aendert sich mit Saison, Spieltag, Kader, Archiv; billiger als jede Rechnung darauf. */
function standSchluessel(gameState: GameState): string {
  let h = 0;
  for (const r of gameState.rosters) {
    const s = `${r.teamId}|${r.playerId}`;
    for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  const ss = gameState.seasonState;
  return [
    gameState.season?.id ?? "",
    gameState.matchdayState?.matchdayId ?? "",
    gameState.matchdayState?.status ?? "",
    gameState.rosters.length,
    h,
    gameState.teams.length,
    ss?.seasonSnapshots?.length ?? 0,
    ss?.foundationSeasonHistory?.length ?? 0,
    ss?.matchdayResults?.length ?? 0,
  ].join("#");
}

function rechneRufTabelle(gameState: GameState): RufTabelle {
  const teams = gameState.teams;
  const split = isLeagueSplitActive(gameState);

  // Kaderstaerke: Rang ueber alle Teams (wie „gegen alle Teams“ auf der Teamseite).
  const kaderRang = new Map<string, number>();
  try {
    const geordnet = buildOrderedFoundationDisciplines(gameState.disciplines);
    for (const z of buildTeamDisciplineRankRowsFromGameState(gameState, geordnet, "combined")) kaderRang.set(z.teamId, z.totalRank);
  } catch {
    /* ohne Rang bleibt der Kader-Teil neutral */
  }

  // Archiv: Platz der letzten zwei Saisons und Titel der letzten fuenf.
  const saisons = baueHistorieSaisons(leseSaisonHistorie(gameState), 0);
  const letzte = saisons.slice(-RUF_TITEL_FENSTER);
  const platzSaisons = saisons.slice(-2).reverse();

  let sponsor: Record<string, { wert: number }> = {};
  try {
    sponsor = rufFuer(gameState);
  } catch {
    /* ohne Sponsor-Ruf bleibt der Teil neutral */
  }

  const roh = teams.map((team) => {
    const liga = split ? getLeagueLevel(getLeagueOf(gameState, team.teamId)) : null;
    const platzAnteile: number[] = [];
    for (const s of platzSaisons) {
      const anzahl = s.ligen.reduce((summe, l) => summe + l.zeilen.length, 0);
      const zeile = s.ligen.flatMap((l) => l.zeilen).find((z) => z.teamId === team.teamId);
      if (zeile?.position != null && anzahl > 1) platzAnteile.push(klemme((zeile.position - 1) / (anzahl - 1), 0, 1));
    }
    const titel = baueTeamVerlauf(letzte, team.teamId)?.titel ?? 0;
    const teile = rufTeileKern({
      ligaStufe: liga,
      platzAnteile: platzAnteile.slice(0, 2),
      titel,
      kaderRang: kaderRang.get(team.teamId) ?? null,
      teamAnzahl: teams.length,
      sponsorRuf: sponsor[team.teamId]?.wert ?? null,
    });
    return { teamId: team.teamId, teile, wert: rufWertKern(teile) };
  });

  // Rang des Rufs (1 = hoechster Ruf), gleiche Werte teilen den besseren Rang.
  const sortiert = [...roh].sort((a, b) => b.wert - a.wert);
  const jeTeam = new Map<string, VereinsRuf>();
  for (const z of roh) {
    const rang = sortiert.findIndex((s) => s.wert === z.wert) + 1;
    jeTeam.set(z.teamId, { teamId: z.teamId, wert: z.wert, teile: z.teile, rang, teamAnzahl: teams.length });
  }
  return { jeTeam, teamAnzahl: teams.length };
}

/** Ruf aller Teams, je Stand des Spielstands einmal gerechnet. */
export function vereinsRufTabelle(gameState: GameState): RufTabelle {
  const direkt = rufNachObjekt.get(gameState);
  if (direkt) return direkt;
  const schluessel = standSchluessel(gameState);
  let tabelle = rufNachStand.get(schluessel);
  if (!tabelle) {
    tabelle = rechneRufTabelle(gameState);
    merke(rufNachStand, schluessel, tabelle);
  }
  rufNachObjekt.set(gameState, tabelle);
  return tabelle;
}

export function vereinsRufFuer(gameState: GameState, teamId: string | null | undefined): VereinsRuf | null {
  if (!teamId) return null;
  return vereinsRufTabelle(gameState).jeTeam.get(teamId) ?? null;
}

function spielerGefuege(gameState: GameState): SpielerGefuege {
  const direkt = gefuegeNachObjekt.get(gameState);
  if (direkt) return direkt;
  const schluessel = standSchluessel(gameState);
  let gefuege = gefuegeNachStand.get(schluessel);
  if (!gefuege) {
    const mw = gameState.players.map((p) => getPlayerDisplayMarketValue(p)).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
    mw.sort((a, b) => a - b);
    gefuege = { mwSortiert: mw, anzahl: mw.length };
    merke(gefuegeNachStand, schluessel, gefuege);
  }
  gefuegeNachObjekt.set(gameState, gefuege);
  return gefuege;
}

/** Marktwert-Perzentil 0 bis 100: Anteil der Spieler mit kleinerem Marktwert (Binaersuche im sortierten Feld). */
export function mwPerzentil(gameState: GameState, marktwert: number): number {
  const { mwSortiert, anzahl } = spielerGefuege(gameState);
  if (anzahl <= 1) return 50;
  let lo = 0;
  let hi = anzahl;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (mwSortiert[mid]! < marktwert) lo = mid + 1;
    else hi = mid;
  }
  return (lo / (anzahl - 1)) * 100;
}

/** Wissen ueber den Spieler: 0 unbekannt, 1 beobachtet, 2 voll gescoutet, 3 eigener Spieler (wie `charakterStufe`). */
export type AnspruchWissen = 0 | 1 | 2 | 3;

export type AnspruchAnzeige = {
  wissen: AnspruchWissen;
  /** Nur Wissen 3. */
  anspruch: number | null;
  /** Ab Wissen 1. */
  wort: string | null;
  /** Ab Wissen 2: Passung zum Verein des Betrachters; sonst `null`. */
  passung: (Passung & { ruf: number; fit: number | null; vereinName: string | null }) | null;
  /** Hover: Zeilen „Name, Wert“ (nur was das Wissen zeigen darf). */
  hover: Array<{ name: string; wert: string; ton?: "gut" | "warn" | "leise" }>;
  /** Kurzer Satz fuer den Hover-Kopf. */
  titel: string;
};

/**
 * Anspruch eines Spielers fuer die Anzeige (rein auf dem Spielstand, nichts wird veraendert). `betrachterTeamId` ist das Team, dessen Ruf
 * gegen den Anspruch gehalten wird: im Profil und im Markt das aktive Team des Betrachters (bei eigenen Spielern dasselbe Team).
 */
export function anspruchAnzeigeFuer(
  gameState: GameState,
  player: Pick<Player, "id" | "traitsPositive" | "traitsNegative"> & Partial<Pick<Player, "className" | "subclasses" | "alignment" | "marketValue" | "displayMarketValue">>,
  eingabe: { wissen: AnspruchWissen; betrachterTeamId: string | null | undefined; fit?: number | null },
): AnspruchAnzeige {
  const { wissen } = eingabe;
  if (wissen === 0) {
    return { wissen, anspruch: null, wort: null, passung: null, hover: [], titel: "Anspruch unbekannt: erst beobachten oder scouten" };
  }
  const mw = getPlayerDisplayMarketValue(player as Parameters<typeof getPlayerDisplayMarketValue>[0]) ?? 0;
  const perz = mwPerzentil(gameState, mw);
  const ehrgeiz = berechnePersoenlichkeitsWerte(player).EHR;
  const anspruch = anspruchKern({ mwPerzentil: perz, ehrgeiz });
  const wort = anspruchWort(anspruch);

  let passung: AnspruchAnzeige["passung"] = null;
  if (wissen >= 2) {
    const ruf = vereinsRufFuer(gameState, eingabe.betrachterTeamId);
    if (ruf) {
      const p = passungKern({ anspruch, ruf: ruf.wert, fit: eingabe.fit });
      const verein = gameState.teams.find((t) => t.teamId === ruf.teamId)?.name ?? null;
      passung = { ...p, ruf: ruf.wert, fit: eingabe.fit ?? null, vereinName: verein };
    }
  }

  const hover: AnspruchAnzeige["hover"] = [];
  if (wissen === 3) {
    hover.push({ name: "Marktwert-Perzentil", wert: `${Math.round(perz)}` });
    hover.push({ name: "Ehrgeiz", wert: `${ehrgeiz} (${ehrgeiz >= 50 ? "+" : "−"}${Math.abs(Math.round(((ehrgeiz - 50) / 50) * ANSPRUCH_EHRGEIZ_SPANNE * 10) / 10).toLocaleString("de-DE")})` });
    hover.push({ name: "Anspruch", wert: `${anspruch}` });
  } else {
    hover.push({ name: "Anspruch", wert: wort });
  }
  if (passung) {
    hover.push({ name: `Ruf ${passung.vereinName ?? "Verein"}`, wert: `${passung.ruf}` });
    if (passung.fit != null) {
      hover.push({ name: `Team-Fit ${passung.fit > 0 ? "+" : ""}${passung.fit.toLocaleString("de-DE", { maximumFractionDigits: 1 })}`, wert: `${passung.fitWirkung > 0 ? "+" : passung.fitWirkung < 0 ? "−" : ""}${Math.abs(passung.fitWirkung).toLocaleString("de-DE")}` });
    }
    // Die Luecke als Zahl verriete den Anspruch (Ruf und Fit-Wirkung sind bekannt): fremde Spieler zeigen nur ein Wort.
    const abstand = Math.abs(passung.luecke);
    const abstandText =
      wissen === 3
        ? `${passung.luecke > 0 ? "+" : passung.luecke < 0 ? "−" : ""}${abstand.toLocaleString("de-DE")}`
        : abstand < 5
          ? "knapp"
          : abstand < 15
            ? "klar"
            : "deutlich";
    if (wissen === 3) hover.push({ name: "Anspruch nach Fit", wert: `${passung.effektiv.toLocaleString("de-DE")}` });
    hover.push({ name: passung.passt ? "Ruf reicht" : "Ruf zu klein", wert: abstandText, ton: passung.passt ? "gut" : "warn" });
  }
  const titel =
    passung == null
      ? wissen === 3
        ? "Anspruch des Spielers an einen Verein"
        : "Anspruch grob eingeschätzt, mehr Scouting zeigt die Passung"
      : passung.passt
        ? "Der Ruf des Vereins reicht für den Anspruch"
        : "Der Ruf des Vereins ist für den Anspruch zu klein";
  return { wissen, anspruch: wissen === 3 ? anspruch : null, wort, passung, hover, titel };
}

// ── Team-Fit eines Spielers zu einem Team (fuer das Profil; der Markt bringt `fit` je Zeile selbst mit) ──────────────────────

const spielerNachId = new WeakMap<object, Map<string, Player>>();

/** Team-Fit des Spielers zum Kader dieses Teams (ohne den Spieler selbst), dieselbe Rechnung wie im Markt (`calculateTransfermarktFit`). */
export function fitZuTeam(gameState: GameState, player: Pick<Player, "id" | "race" | "alignment" | "subclasses" | "traitsPositive" | "traitsNegative">, teamId: string | null | undefined): number | null {
  if (!teamId) return null;
  let karte = spielerNachId.get(gameState);
  if (!karte) {
    karte = new Map(gameState.players.map((p) => [p.id, p] as const));
    spielerNachId.set(gameState, karte);
  }
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId && r.playerId !== player.id)
    .map((r) => karte!.get(r.playerId))
    .filter((p): p is Player => p != null)
    .map((p) => ({ race: p.race, alignment: p.alignment, subclasses: toStringArray(p.subclasses), traitsPositive: toStringArray(p.traitsPositive), traitsNegative: toStringArray(p.traitsNegative) }));
  const fit = calculateTransfermarktFit(
    { race: player.race, alignment: player.alignment, subclasses: toStringArray(player.subclasses), traitsPositive: toStringArray(player.traitsPositive), traitsNegative: toStringArray(player.traitsNegative) },
    kader,
    { teamId },
  );
  return fit.teamFit;
}
