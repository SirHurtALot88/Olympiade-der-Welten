/**
 * DER KLUB-PLAN (27.12., Paket K2, Stempel `klubPlanRegel`, Doku `docs/regeln/klub-plan.md`).
 *
 * Ein KI-Manager soll handeln wie ein Mensch, der sich einmal hinsetzt: Wo stehen wir? Wo verlieren wir Punkte? Wen brauchen wir, was darf er kosten,
 * wer geht dafür? Das Ergebnis steht je Klub in `seasonState.klubPlan`.
 *
 * REGELN.
 *  - Der Plan zahlt nie selbst. Er sagt, was gewollt ist; Kasse, Vorstandsgrenze, Kaderpflicht und Vertragsprüfung bleiben, wo sie sind.
 *  - Nur erlaubtes Wissen: fremde Marktwerte über `klubWissenFuer`, fremde Werte über den KI-Nebel, Gegner nur über Tabelle, Spielplan und Ränge.
 *  - Nicht perfekt: Weitblick und Sorgfalt je Manager (`manager-planung.ts`). Zufall fest je Klub und Spieltag, Neuladen ändert nichts.
 *  - Geheim: der Plan geht nie an den Browser (`nebel-kasse-filter.ts`).
 *  - Beträge werden live gerechnet (`klubPlanToepfeFuer`), gespeichert ist nur die Aufteilung.
 *
 * Kredit: nur eine Lesestelle (`geliehen`, `zinslast`, Raten als eigener Topf). Ob und wie die KI leiht, entscheidet die Kredit-Regel.
 */
import { klubPlanReserveFuer } from "@/lib/ai/klub-plan-reserve";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
export { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { baueLigaLage, schwaechenFuer, type LigaLage } from "@/lib/ai/klub-plan-schwaechen";
import { fehlkaufKandidaten } from "@/lib/ai/ki-fehlkauf";
import { kiGeldKaderZiel } from "@/lib/ai/ki-geld-ziel";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { istTalentKern } from "@/lib/ai/ki-klub-pflege";
import { achsWerte, istLinienTraeger, PHILOSOPHIE, philosophieFaktor, philosophieFuer, schwaechenGewicht } from "@/lib/ai/klub-philosophie";
import { CATEGORY_TO_AXIS } from "@/lib/ai/organic-squad/types";
import { aufgegebenVon } from "@/lib/market/ki-nachfassen-merken";
import { baueKiSichtKontext, kiSichtAufSpieler } from "@/lib/ai/ki-nebel";
import { geschmackFaktoren, managerGeschmackFuer, mitGeschmack } from "@/lib/ai/manager-geschmack";
import { managerPlanungFuer, type ManagerPlanung } from "@/lib/ai/manager-planung";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import type {
  GameState,
  KlubPlan,
  KlubPlanKaderZeile,
  KlubPlanSchwaeche,
  KlubPlanWeg,
  KlubPlanWunsch,
  KlubPlanZiel,
  Player,
  RosterEntry,
} from "@/lib/data/olyDataTypes";
import { getTeamAnnualLoanInstallment, getTeamAnnualLoanInterest, getTeamOutstandingDebt } from "@/lib/finance/loan-service";
import { istJeSpieltagSaison, ungebuchterAnteil, ungebuchtesGehalt } from "@/lib/finance/finanzen-je-spieltag";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { geldplanGilt, klubGeldplan } from "@/lib/finance/klub-geldplan";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { berechneVorstandBudgetStand, resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { gespielteSpieltage, gesamtSpieltage } from "@/lib/contracts/verlaengerung-in-saison";
import { seededFormJitter } from "@/lib/lineups/legacy-lineup-modifiers";
import { abloeseFuerMitStufe } from "@/lib/market/abloese-modell";
import { rosterMaxFuer, rosterMinFuer } from "@/lib/ai/organic-squad/types";
import { kaderMinPlusFuer, kaderPlusFuer, MINDESTKADER } from "@/lib/resolve/kader-regel";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { abloeseRatenAktivFuer } from "@/lib/resolve/abloese-raten";
import { klubPlanRegelAktivFuer } from "@/lib/resolve/klub-plan";
import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";

export const KLUB_PLAN_WERTE = {
  wuenscheMax: 8,
  /** Höchstens so viele Wünsche für dieselbe Schwäche. */
  jeSchwaeche: 3,
  /** So viele Kandidaten je Klub bekommen einen Preis gerechnet. */
  preisKandidaten: 40,
  /** Anteil der Ablöse, der bei Ratenzahlung sofort fällig ist (grobe Planzahl). */
  ratenAnzahlung: 0.45,
  /** Mehrgehalt und Handgeld einer Verlängerung als Anteil des heutigen Gehalts (grobe Planzahl). */
  verlaengernBedarf: 0.25,
  /** Einnahmen müssen sich um diesen Anteil ändern (Vorstand, Sponsor), damit neu geplant wird. */
  einnahmenSprung: 0.05,
  /** Größe der Liga-Kaderziele. */
  kaderBasis: 14,
  /** Stammspieler in so vielen Disziplinen: den gibt man nicht her. */
  stammAb: 4,
  altAb: 33,
  talentBis: 23,
  /** So viele Star-Kandidaten je Klub bekommen höchstens einen Preis gerechnet. */
  sternKandidaten: 30,
  /** Vorsortierung: bis zu diesem Vielfachen der Kaufkraft wird für einen Star-Kandidaten ein Preis gerechnet. */
  sternPreisSpielraum: 1.1,
  /** So viele eigene Spieler mindestens gleicher Klasse auf dem Gebiet, dann sucht er seinen Star woanders. */
  sterneJeGebiet: 2,
  /** Wie stark der Manager-Geschmack die Wahl des Stars verschiebt (Exponent; 0 = nur Klasse). */
  sternGeschmackGewicht: 0.25,
} as const;

export type KlubPlanAnlass =
  | "start"
  | "neue_saison"
  | "saisonende"
  | "einnahmen"
  | "spieltag5"
  | "winterpause"
  | "spieltag16"
  | "ausfall"
  | "neuer_manager"
  | "verkauft"
  | "wunsch_weg"
  | "kasse_knapp"
  | "kasse_erholt"
  | "abgesagt";

const rund = (wert: number) => Math.round(wert * 100) / 100;

// ─── Geld ────────────────────────────────────────────────────────────────────

export type KlubPlanToepfe = {
  /** `rest` = bis Saisonende; `naechste` = nach den Abschlusszahlungen am Saisonende für die neue Saison. */
  horizont: "rest" | "naechste";
  kasse: number;
  sichereEinnahmen: number;
  /** `kasse + sichereEinnahmen`; die Töpfe ergeben zusammen genau `max(0, gesamt)`. */
  gesamt: number;
  gehalt: number;
  kredit: number;
  reserve: number;
  verlaengern: number;
  kaufen: number;
  bauen: number;
  /** Was der Vorstand (noch) nicht freigibt. */
  gesperrt: number;
  /** Was bis Saisonende fehlt (sonst 0): während der Saison dieselbe Kassen-Vorschau wie Saison-Kredit und Finanzseite, sonst Gehälter und Raten. */
  fehlbetrag: number;
  /** Lesestelle Kredit: geliehenes Geld und Zinsen je Saison. */
  geliehen: number;
  zinslast: number;
};

/**
 * Die Töpfe eines Klubs, LIVE aus dem Spielstand. Am Saisonende (Chris 27.12.) sind die Abschlusszahlungen schon in der Kasse, die neue Saison zählt mit dem
 * Satz des Vorstands und noch ohne Puffer; ab der neuen Saison greifen Reserve und Vorstandsfreigabe (er kann das noch nicht Ausgegebene erhöhen oder kürzen).
 */
export function klubPlanToepfeFuer(
  gameState: GameState,
  teamId: string,
  anteile: KlubPlan["anteile"],
  planung: ManagerPlanung = managerPlanungFuer(gameState, teamId),
): KlubPlanToepfe {
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const naechste = isSeasonEndPhase(gameState.gamePhase ?? "season_active");
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const jeSpieltag = !naechste && istJeSpieltagSaison(gameState);
  const offen = jeSpieltag ? ungebuchterAnteil(gameState, teamId) : 1;
  const einnahmen = festeEinnahmenFuer(gameState, teamId) * offen;
  const gehaltBedarf = naechste
    ? kader.filter((r) => (r.contractLength ?? 0) > 1).reduce((s, r) => s + (r.salary ?? 0), 0)
    : jeSpieltag
      ? ungebuchtesGehalt(gameState, teamId)
      : kader.reduce((s, r) => s + (r.salary ?? 0), 0);
  const kreditBedarf = getTeamAnnualLoanInstallment(gameState, teamId) * offen;

  // In Cent rechnen: die Summe der Töpfe muss genau aufgehen.
  const cent = (wert: number) => Math.round(wert * 100);
  const gesamt = cent(kasse) + cent(einnahmen);
  let rest = Math.max(0, gesamt);
  const nimm = (bedarf: number) => {
    const betrag = Math.max(0, Math.min(rest, bedarf));
    rest -= betrag;
    return betrag;
  };
  const gehalt = nimm(cent(gehaltBedarf));
  const kredit = nimm(cent(kreditBedarf));
  const reserve = naechste ? 0 : nimm(cent(klubPlanReserveFuer(gameState, teamId, planung)));
  let gesperrt = naechste ? nimm(cent((1 - resolveVorstandFreigabe(gameState, teamId).anteil) * einnahmen)) : 0;
  const frei = rest;
  const verlaengern = Math.floor(frei * anteile.verlaengern);
  let kaufen = Math.floor(frei * anteile.kaufen);
  let bauen = frei - verlaengern - kaufen;
  // KLUB_GELDPLAN: gekauft wird hoechstens, was der eine Geldplan uebrig laesst.
  if (geldplanGilt(gameState)) {
    const planGeld = cent(klubGeldplan(gameState, teamId).kaufGeld);
    if (kaufen > planGeld) {
      gesperrt += kaufen - planGeld;
      kaufen = planGeld;
    }
  }
  if (!naechste) {
    const vorstand = berechneVorstandBudgetStand(gameState, teamId);
    if (vorstand.gedeckelt) {
      const ausgeben = Math.max(0, cent(vorstand.investition.frei));
      const kaufDeckel = Math.max(0, cent(vorstand.investition.freiAbloese ?? vorstand.investition.frei));
      const kaufenNeu = Math.min(kaufen, kaufDeckel, ausgeben);
      const bauenNeu = Math.min(bauen, ausgeben - kaufenNeu);
      gesperrt += kaufen - kaufenNeu + (bauen - bauenNeu);
      kaufen = kaufenNeu;
      bauen = bauenNeu;
    }
  }
  // Eine Wahrheit: die Kassen-Vorschau kennt auch Unterhalt, Apron und Prämien. Reicht sie nicht, wird nicht gekauft oder gebaut, nur verlängert.
  const fehlbetrag = jeSpieltag ? cent(Math.max(0, -kassenPrognose(gameState, teamId).tief)) : Math.max(0, cent(gehaltBedarf) + cent(kreditBedarf) - gesamt);
  if (jeSpieltag && fehlbetrag > 0) {
    gesperrt += kaufen + bauen;
    kaufen = 0;
    bauen = 0;
  }
  const c = (wert: number) => wert / 100;
  return {
    horizont: naechste ? "naechste" : "rest",
    kasse: rund(kasse),
    sichereEinnahmen: rund(einnahmen),
    gesamt: c(gesamt),
    gehalt: c(gehalt),
    kredit: c(kredit),
    reserve: c(reserve),
    verlaengern: c(verlaengern),
    kaufen: c(kaufen),
    bauen: c(bauen),
    gesperrt: c(gesperrt),
    fehlbetrag: c(fehlbetrag),
    geliehen: rund(getTeamOutstandingDebt(gameState, teamId)),
    zinslast: rund(getTeamAnnualLoanInterest(gameState, teamId)),
  };
}

// ─── Ziel ────────────────────────────────────────────────────────────────────

function zielFuer(gameState: GameState, teamId: string, lage: LigaLage, planung: ManagerPlanung): KlubPlanZiel {
  const liga = lage.teamsDerLiga(teamId);
  const n = liga.length;
  const summe = (id: string) => lage.disziplinen.reduce((s, d) => s + lage.rang(id, d.disciplineId), 0);
  const platzIn = (wert: (id: string) => number) => [...liga].sort((a, b) => wert(b) - wert(a) || a.localeCompare(b)).indexOf(teamId) + 1;
  const staerkeRang = platzIn((id) => -summe(id));
  const zielEintrag = (gameState.seasonState.teamSeasonObjectives ?? []).find(
    (z) => z.teamId === teamId && z.seasonId === gameState.season.id && z.objectiveId === "expectation-rank",
  );
  const vorstandRang = Number(String(zielEintrag?.targetValue ?? "").replace(/\D+/g, "")) || null;
  let rang = vorstandRang ?? staerkeRang;
  if (lage.gewertet.size >= Math.ceil(gesamtSpieltage(gameState) / 4)) {
    rang = Math.round((rang + platzIn((id) => gameState.seasonState.standings?.[id]?.points ?? 0)) / 2);
  }
  // Der Draufgänger und der Hitzkopf greifen eine Stufe höher.
  if (planung.charakter === "draufgaenger" || planung.charakter === "hitzkopf") rang -= 2;

  const ligaName = lage.ligaVon(teamId);
  const g = ligaName === "alle" ? null : aufAbGrenzen(n, true);
  if (ligaName === "liga2" && g) {
    if (rang <= g.aufstiegChanceBis) return "aufstieg";
    return rang > n * 0.75 ? "umbau" : "mitte";
  }
  if (rang <= 3) return "titel";
  if (g) return rang >= g.gefahrVon ? "klassenerhalt" : "mitte";
  return rang > n * 0.75 ? "umbau" : "mitte";
}

// ─── Kader ───────────────────────────────────────────────────────────────────

type EigenerSpieler = { eintrag: RosterEntry; spieler: Player; mw: number; gehalt: number; alter: number | null; stamm: number; loest: string | null };

function eigenerKader(gameState: GameState, teamId: string, lage: LigaLage, schwaechen: KlubPlanSchwaeche[]): EigenerSpieler[] {
  const spielerJeId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .flatMap((eintrag) => {
      const spieler = spielerJeId.get(eintrag.playerId);
      return spieler ? [{ eintrag, spieler }] : [];
    });
  const stamm = new Map<string, number>();
  const loest = new Map<string, string>();
  const schwach = new Set(schwaechen.map((s) => s.disciplineId));
  for (const d of lage.disziplinen) {
    const beste = [...kader]
      .sort((a, b) => (b.spieler.disciplineRatings?.[d.disciplineId] ?? 0) - (a.spieler.disciplineRatings?.[d.disciplineId] ?? 0) || a.spieler.id.localeCompare(b.spieler.id))
      .slice(0, d.slots);
    for (const { spieler } of beste) {
      stamm.set(spieler.id, (stamm.get(spieler.id) ?? 0) + 1);
      if (schwach.has(d.disciplineId) && !loest.has(spieler.id)) loest.set(spieler.id, d.disciplineId);
    }
  }
  return kader.map(({ eintrag, spieler }) => ({
    eintrag,
    spieler,
    mw: marktwertFuer(gameState, spieler),
    gehalt: eintrag.salary ?? 0,
    alter: alterVonSpieler(gameState, spieler.id),
    stamm: stamm.get(spieler.id) ?? 0,
    loest: loest.get(spieler.id) ?? null,
  }));
}

function kaderUrteile(gameState: GameState, teamId: string, kader: EigenerSpieler[], kaderZiel: number, fehlbetrag: number): KlubPlanKaderZeile[] {
  const kern = new Set([...kader].sort((a, b) => b.mw - a.mw || a.spieler.id.localeCompare(b.spieler.id)).slice(0, 6).map((k) => k.spieler.id));
  const gehaelter = kader.map((k) => k.gehalt).sort((a, b) => a - b);
  const median = gehaelter[Math.floor(gehaelter.length / 2)] ?? 0;
  const fehlkaeufe = new Set(fehlkaufKandidaten(gameState, teamId).map((k) => k.playerId));
  const zeilen: Array<KlubPlanKaderZeile & { dringlich: number }> = [];
  for (const k of kader) {
    const id = k.spieler.id;
    const laeuftAus = (k.eintrag.contractLength ?? 0) <= 1;
    const talent = k.alter != null && k.alter <= KLUB_PLAN_WERTE.talentBis;
    const alt = k.alter != null && k.alter >= KLUB_PLAN_WERTE.altAb;
    const stamm = k.stamm >= KLUB_PLAN_WERTE.stammAb;
    const verkaeuflich = !istUnverkaeuflich(gameState, id) && !istFrischVerlaengert(gameState, id);
    let urteil: KlubPlanKaderZeile["urteil"] | null = null;
    let grund: KlubPlanKaderZeile["grund"] = "kern";
    if (fehlkaeufe.has(id)) [urteil, grund] = ["abgeben", "fehlkauf"];
    // KLUB_PHILOSOPHIE: wer die Linie traegt, zaehlt zum Kern (ungern abgeben).
    else if (kern.has(id) || stamm || (k.loest && k.stamm >= 2) || istLinienTraeger(gameState, teamId, id) || istTalentKern(gameState, teamId, id)) {
      if (kern.has(id) && alt && laeuftAus && k.stamm < KLUB_PLAN_WERTE.stammAb) continue; // alternder Star mit Vertragsende: offen
      urteil = laeuftAus ? "verlaengern" : "halten";
      grund = kern.has(id) ? "kern" : stamm ? "stamm" : istTalentKern(gameState, teamId, id) ? "talent" : "schwaeche";
    } else if (talent && k.stamm >= 1) [urteil, grund] = [laeuftAus ? "verlaengern" : "halten", "talent"];
    else if (alt && k.stamm <= 2) [urteil, grund] = ["abgeben", "alt"];
    else if (k.stamm === 0 && !talent && k.gehalt >= median * 0.8) [urteil, grund] = ["abgeben", "sitzt"];
    else if (k.stamm <= 1 && !talent && laeuftAus) [urteil, grund] = ["abgeben", "entbehrlich"];
    if (!urteil || (urteil === "abgeben" && !verkaeuflich)) continue;
    zeilen.push({
      playerId: id,
      urteil,
      grund,
      ...(urteil === "abgeben" ? { mindestpreis: rund(k.mw * (grund === "fehlkauf" || grund === "sitzt" ? 0.75 : 0.9)) } : {}),
      dringlich: grund === "fehlkauf" ? Number.POSITIVE_INFINITY : k.gehalt / Math.max(1, k.stamm + 1),
    });
  }
  // Fehlt Geld für Gehälter und Raten, kommen zusätzlich die teuersten Nicht-Kernspieler auf den Verkaufszettel, bis die Lücke gedeckt ist.
  if (fehlbetrag > 0) {
    let erloes = zeilen.filter((z) => z.urteil === "abgeben").reduce((s, z) => s + (z.mindestpreis ?? 0), 0);
    const teuerste = kader
      .filter((k) => !kern.has(k.spieler.id) && !istLinienTraeger(gameState, teamId, k.spieler.id) && !istTalentKern(gameState, teamId, k.spieler.id) && !istUnverkaeuflich(gameState, k.spieler.id) && !istFrischVerlaengert(gameState, k.spieler.id))
      .sort((a, b) => b.gehalt / Math.max(1, b.stamm + 1) - a.gehalt / Math.max(1, a.stamm + 1) || a.spieler.id.localeCompare(b.spieler.id));
    for (const k of teuerste) {
      if (erloes >= fehlbetrag) break;
      const vorhanden = zeilen.findIndex((z) => z.playerId === k.spieler.id);
      if (vorhanden >= 0 && zeilen[vorhanden]!.urteil === "abgeben") continue;
      const zeile = { playerId: k.spieler.id, urteil: "abgeben" as const, grund: "geld" as const, mindestpreis: rund(k.mw * 0.75), dringlich: Number.MAX_SAFE_INTEGER };
      if (vorhanden >= 0) zeilen[vorhanden] = zeile;
      else zeilen.push(zeile);
      erloes += zeile.mindestpreis;
    }
  }
  // KLUB_PHILOSOPHIE, buendeln: fehlt die Linie, gehen die teuersten Ergaenzungsspieler abseits davon; der Erloes (ohne Kredit) zahlt den Spitzenspieler.
  const linie = philosophieFuer(gameState, teamId);
  if (linie && !linie.steht && !linie.grundbedarf) {
    const raus = kader
      .filter((k) => !kern.has(k.spieler.id) && k.stamm < KLUB_PLAN_WERTE.stammAb && !(k.alter != null && k.alter <= KLUB_PLAN_WERTE.talentBis))
      .filter((k) => !zeilen.some((z) => z.playerId === k.spieler.id && z.urteil !== "halten") && !istLinienTraeger(gameState, teamId, k.spieler.id) && !istTalentKern(gameState, teamId, k.spieler.id))
      .filter((k) => achsWerte(k.spieler)[linie.haupt] <= (linie.eigen[PHILOSOPHIE.beste - 1] ?? 0))
      .filter((k) => !istUnverkaeuflich(gameState, k.spieler.id) && !istFrischVerlaengert(gameState, k.spieler.id))
      .sort((a, b) => b.gehalt / Math.max(1, b.stamm + 1) - a.gehalt / Math.max(1, a.stamm + 1) || a.spieler.id.localeCompare(b.spieler.id))
      .slice(0, PHILOSOPHIE.abgaben);
    for (const k of raus) {
      const zeile = { playerId: k.spieler.id, urteil: "abgeben" as const, grund: "linie" as const, mindestpreis: rund(k.mw * 0.9), dringlich: k.gehalt / Math.max(1, k.stamm + 1) };
      const vorhanden = zeilen.findIndex((z) => z.playerId === k.spieler.id);
      if (vorhanden >= 0) zeilen[vorhanden] = zeile;
      else zeilen.push(zeile);
    }
  }
  // Nie so viele abgeben, dass der Kader unter das Ziel minus zwei (mindestens MINDESTKADER) fällt: die teuersten Entbehrlichen zuerst.
  const darfWeg = Math.max(0, kader.length - Math.max(MINDESTKADER, kaderZiel - 2));
  const weg = new Set(
    zeilen
      .filter((z) => z.urteil === "abgeben")
      .sort((a, b) => b.dringlich - a.dringlich || a.playerId.localeCompare(b.playerId))
      .slice(0, darfWeg)
      .map((z) => z.playerId),
  );
  return zeilen.filter((z) => z.urteil !== "abgeben" || weg.has(z.playerId)).map(({ dringlich, ...z }) => (void dringlich, z));
}

// ─── Wünsche ─────────────────────────────────────────────────────────────────

/** Fest je Klub, Saison, Spieltag und Spieler: Neuladen ändert nichts. 0 bis 1. */
function wurf(schluessel: string): number {
  return (seededFormJitter(`klubplan|${schluessel}`, 1) + 1) / 2;
}

type Wunschkandidat = { spieler: Player; besitzer: RosterEntry | null; disziplin: string | null; nutzen: number };

function wunschListe(input: {
  gameState: GameState;
  teamId: string;
  lage: LigaLage;
  planung: ManagerPlanung;
  schwaechen: KlubPlanSchwaeche[];
  kader: EigenerSpieler[];
  urteile: KlubPlanKaderZeile[];
  toepfe: KlubPlanToepfe;
  kandidaten: ReadonlyArray<{ spieler: Player; besitzer: RosterEntry | null }>;
  vorher: KlubPlanWunsch[];
}): KlubPlanWunsch[] {
  const { gameState, teamId, lage, planung, schwaechen, kader, urteile, toepfe } = input;
  const sicht = baueKiSichtKontext(gameState, teamId);
  const wissen = klubWissenFuer(gameState, teamId);
  const werteVon = (spieler: Player) => (sicht ? kiSichtAufSpieler(sicht, spieler, null).disciplineRatings : spieler.disciplineRatings) ?? {};

  // Die Messlatte je Disziplin: der schwächste eigene Stammspieler.
  const latte = new Map<string, number>();
  for (const d of lage.disziplinen) {
    const werte = kader.map((k) => k.spieler.disciplineRatings?.[d.disciplineId] ?? 0).sort((a, b) => b - a);
    latte.set(d.disciplineId, werte[d.slots - 1] ?? 0);
  }
  const eigene = new Set(kader.map((k) => k.spieler.id));
  // KLUB_PHILOSOPHIE: Luecken in der eigenen Linie zuerst; wer die Linie verstaerkt, rueckt vor.
  const linie = philosophieFuer(gameState, teamId);
  const achseVon = new Map(gameState.disciplines.map((d) => [d.id, CATEGORY_TO_AXIS[d.category]] as const));
  const linieFaktor = (spieler: Player) => {
    if (!linie) return 1;
    const gesehen = sicht ? kiSichtAufSpieler(sicht, spieler, null).achsen : null;
    return philosophieFaktor(linie, { ...achsWerte(spieler), ...gesehen });
  };
  // KI_BEOBACHTER (K3): wen er abgesagt hat, will er in dieser Saison nicht mehr (weder als Star noch als Verstärkung).
  for (const playerId of aufgegebenVon(gameState, teamId)) eigene.add(playerId);
  const bewertet: Wunschkandidat[] = [];
  const fremde: Array<{ spieler: Player; besitzer: RosterEntry | null; werte: Readonly<Record<string, number>> }> = [];
  for (const { spieler, besitzer } of input.kandidaten) {
    if (eigene.has(spieler.id) || besitzer?.teamId === teamId) continue;
    const werte = werteVon(spieler);
    fremde.push({ spieler, besitzer, werte });
    let disziplin: string | null = null;
    let inSchwaechen = 0;
    let bester = 0;
    for (const s of schwaechen) {
      const achse = achseVon.get(s.disciplineId);
      const plus = Math.max(0, (werte[s.disciplineId] ?? 0) - (latte.get(s.disciplineId) ?? 0)) * s.punkte * (achse ? schwaechenGewicht(linie, achse) : 1);
      inSchwaechen += plus;
      if (plus > bester) [bester, disziplin] = [plus, s.disciplineId];
    }
    let breite = 0;
    for (const d of lage.disziplinen) breite += Math.max(0, (werte[d.disciplineId] ?? 0) - (latte.get(d.disciplineId) ?? 0));
    const nutzen = (inSchwaechen + (0.3 * breite) / Math.max(1, lage.disziplinen.length)) * linieFaktor(spieler);
    if (nutzen > 0) bewertet.push({ spieler, besitzer, disziplin, nutzen });
  }
  // MANAGER-GESCHMACK: ordnet die Kandidaten je nach GM um (`manager-geschmack.ts`). Die Lücken und ihre Höchstzahl je Schwäche bleiben.
  const geschmack = managerGeschmackFuer(gameState, teamId);
  // Bei den Sternen nur sanft: Klasse entscheidet, der Geschmack sorgt dafür, dass nicht alle denselben wollen.
  let sternGeschmack: (playerId: string) => number = () => 1;
  if (geschmack) {
    const faktor = geschmackFaktoren(
      gameState,
      geschmack,
      bewertet.map((k) => ({ spieler: k.spieler, marktwert: wissen?.spieler(k.spieler)?.marktwert ?? marktwertFuer(gameState, k.spieler), werte: werteVon(k.spieler) })),
    );
    sternGeschmack = (playerId) => faktor(playerId) ** KLUB_PLAN_WERTE.sternGeschmackGewicht;
    mitGeschmack(bewertet, faktor, (k) => k.disziplin ?? "breite");
  }
  bewertet.sort((a, b) => b.nutzen - a.nutzen || a.spieler.id.localeCompare(b.spieler.id));

  const abgaben = urteile.filter((u) => u.urteil === "abgeben");
  // Bei Geldnot stopft der Erlös zuerst das Loch; nur was darüber hinausgeht, ist Kaufgeld.
  const verkaufsErloes = Math.max(0, abgaben.reduce((s, u) => s + (u.mindestpreis ?? 0), 0) - toepfe.fehlbetrag);
  const abgabeGehalt = kader.filter((k) => abgaben.some((u) => u.playerId === k.spieler.id)).reduce((s, k) => s + k.gehalt, 0);
  const vorstand = berechneVorstandBudgetStand(gameState, teamId);
  const gehaltFrei = vorstand.gedeckelt ? Math.max(0, vorstand.gehalt.frei) : Number.POSITIVE_INFINITY;
  // Nächsten Sommer: heutiges Kaufgeld, Verkaufserlöse und eine Saison feste Einnahmen ohne die Gehälter aller, die bleiben (auch der noch zu Verlängernden).
  const bleiben = kader.filter((k) => !abgaben.some((u) => u.playerId === k.spieler.id)).reduce((s, k) => s + k.gehalt, 0);
  const sommerGeld = toepfe.kaufen + verkaufsErloes + Math.max(0, festeEinnahmenFuer(gameState, teamId) - bleiben);
  // Wer jetzt kauft, zahlt auch den Gehaltsrest dieser Saison.
  const offen = toepfe.horizont === "rest" && istJeSpieltagSaison(gameState) ? ungebuchterAnteil(gameState, teamId) : 1;
  const raten = abloeseRatenAktivFuer(gameState);

  const preisVon = (k: Pick<Wunschkandidat, "spieler" | "besitzer">): { preis: number; gehalt: number } | null => {
    const gewusst = wissen?.spieler(k.spieler) ?? null;
    const mw = gewusst ? gewusst.marktwert : marktwertFuer(gameState, k.spieler);
    const gehalt = grundGehaltFuer(gameState, k.spieler) ?? 0;
    if (!k.besitzer) return { preis: mw, gehalt };
    const abloese = abloeseFuerMitStufe(gameState, k.spieler, k.besitzer, { ohneStempel: true });
    if (!abloese) return null;
    const preis = abloese.ergebnis.abloesefrei ? mw : abloese.ergebnis.richtpreis * (gewusst?.wunschFaktor ?? 1);
    return { preis, gehalt: Math.max(gehalt, k.besitzer.salary ?? 0) };
  };
  const wegFuer = (k: Pick<Wunschkandidat, "spieler" | "besitzer">, hoechstpreis: number, gehalt: number): KlubPlanWeg | null => {
    const laeuftAus = k.besitzer != null && (k.besitzer.contractLength ?? 0) <= 1;
    const gehaltRest = gehalt * offen;
    if (gehalt <= gehaltFrei) {
      if (hoechstpreis + gehaltRest <= toepfe.kaufen) return "kasse";
      if (raten && k.besitzer && hoechstpreis * KLUB_PLAN_WERTE.ratenAnzahlung + gehaltRest <= toepfe.kaufen) return "raten";
    }
    if (abgaben.length > 0 && gehalt <= gehaltFrei + abgabeGehalt && hoechstpreis + gehaltRest <= toepfe.kaufen + verkaufsErloes) return "erst_verkaufen";
    if (planung.weitblick < 0.5) return null;
    // Läuft der Vertrag aus, kostet der Spieler im Sommer nur das Gehalt.
    if (laeuftAus) return gehalt <= sommerGeld ? "vertragsende" : null;
    return hoechstpreis + gehalt <= sommerGeld ? "sommer" : null;
  };

  const vorherJeId = new Map(input.vorher.map((w) => [w.playerId, w] as const));
  const spieltagId = gameState.matchdayState?.matchdayId ?? null;
  const zahlungsfaehig = toepfe.fehlbetrag <= 0;
  const jeSchwaeche = new Map<string, number>();
  const wunsch = (k: { spieler: Player; besitzer: RosterEntry | null }, disciplineId: string | null, hoechstpreis: number, weg: KlubPlanWeg): KlubPlanWunsch => ({
    playerId: k.spieler.id,
    besitzerTeamId: k.besitzer?.teamId ?? null,
    disciplineId,
    hoechstpreis: weg === "vertragsende" ? 0 : hoechstpreis,
    seit: vorherJeId.get(k.spieler.id)?.seit ?? spieltagId,
    weg,
  });
  // Sorgfalt: manchmal übersieht er einen (außer er hat ihn schon auf dem Zettel).
  const uebersieht = (spielerId: string) =>
    !vorherJeId.has(spielerId) && wurf(`${teamId}|${gameState.season.id}|${spieltagId}|${spielerId}`) > planung.sorgfalt;

  // STAR-PLÄTZE (Koordinator 27.12.): die besten bezahlbaren Spieler, auch ohne Lücke. Bezahlbar heisst jetzt: Kaufgeld und Gehaltsrahmen, auch ueber einen Verkauf.
  const sterne: KlubPlanWunsch[] = [];
  if (planung.starPlaetze > 0 && toepfe.kaufen + verkaufsErloes > 0) {
    const kategorie = new Map(gameState.disciplines.map((d) => [d.id, d.category] as const));
    const jeGebiet = (werte: Readonly<Record<string, number>>) => {
      const summen = new Map<string, { summe: number; anzahl: number }>();
      for (const d of lage.disziplinen) {
        const gebiet = kategorie.get(d.disciplineId) ?? "";
        const s = summen.get(gebiet) ?? { summe: 0, anzahl: 0 };
        summen.set(gebiet, { summe: s.summe + (werte[d.disciplineId] ?? 0), anzahl: s.anzahl + 1 });
      }
      return new Map([...summen].map(([gebiet, s]) => [gebiet, s.summe / s.anzahl] as const));
    };
    const schnitt = (werte: Readonly<Record<string, number>>) =>
      lage.disziplinen.reduce((s, d) => s + (werte[d.disciplineId] ?? 0), 0) / Math.max(1, lage.disziplinen.length);
    const eigeneWerte = kader.map((k) => k.spieler.disciplineRatings ?? {});
    const eigeneGebiete = eigeneWerte.map(jeGebiet);
    // Ein Star muss in den Kern kommen (stärker als der sechstbeste eigene Spieler). Unter denen zählt die Klasse: der Marktwert, wie der Klub ihn sieht.
    const schwelle = eigeneWerte.map(schnitt).sort((a, b) => b - a)[5] ?? 0;
    // Grob vorsortiert, damit nicht für jeden Unbezahlbaren eine Ablöse gerechnet wird.
    const preisGrenze = Math.max(toepfe.kaufen + verkaufsErloes, raten ? toepfe.kaufen / KLUB_PLAN_WERTE.ratenAnzahlung : 0);
    const gehaltGrenze = gehaltFrei + abgabeGehalt;
    const auswahl = fremde
      .flatMap((k) => {
        if (planung.starJung) {
          const alter = alterVonSpieler(gameState, k.spieler.id);
          if (alter == null || alter > KLUB_PLAN_WERTE.talentBis) return [];
          const potenzial = wissen?.potenzial(k.spieler, k.spieler.potential ?? null) ?? k.spieler.potential ?? 0;
          if (potenzial <= schwelle) return [];
        } else if (schnitt(k.werte) <= schwelle) return [];
        const marktwert = wissen?.spieler(k.spieler).marktwert ?? marktwertFuer(gameState, k.spieler);
        if (marktwert > preisGrenze * KLUB_PLAN_WERTE.sternPreisSpielraum) return [];
        const klasse = planung.starJung ? (wissen?.potenzial(k.spieler, k.spieler.potential ?? null) ?? k.spieler.potential ?? 0) : marktwert;
        return [{ ...k, klasse: klasse * sternGeschmack(k.spieler.id) * linieFaktor(k.spieler) }];
      })
      .sort((a, b) => b.klasse - a.klasse || a.spieler.id.localeCompare(b.spieler.id));
    const belegt = new Set<string>();
    let geprueft = 0;
    for (const k of auswahl) {
      if (sterne.length >= planung.starPlaetze || geprueft >= KLUB_PLAN_WERTE.sternKandidaten) break;
      const gebiete = jeGebiet(k.werte);
      const [gebiet, wert] = [...gebiete].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? ["", 0];
      // Wer auf diesem Gebiet schon genug Stars hat, nimmt einen anderen.
      if (belegt.has(gebiet) || eigeneGebiete.filter((g) => (g.get(gebiet) ?? 0) >= wert).length >= KLUB_PLAN_WERTE.sterneJeGebiet) continue;
      if (Math.max(grundGehaltFuer(gameState, k.spieler) ?? 0, k.besitzer?.salary ?? 0) > gehaltGrenze) continue;
      if (uebersieht(k.spieler.id)) continue;
      const kosten = preisVon(k);
      if (!kosten) continue;
      geprueft += 1;
      const hoechstpreis = rund(kosten.preis * planung.preisFaktor);
      const weg = wegFuer(k, hoechstpreis, kosten.gehalt);
      if (weg !== "kasse" && weg !== "raten" && weg !== "erst_verkaufen") continue;
      belegt.add(gebiet);
      sterne.push({ ...wunsch(k, null, hoechstpreis, weg), star: true });
    }
  }

  const wuensche: KlubPlanWunsch[] = [];
  const vergeben = new Set(sterne.map((w) => w.playerId));
  const ohneWeg: Array<{ k: Wunschkandidat; hoechstpreis: number; gehalt: number }> = [];
  let bepreist = 0;
  for (const k of bewertet) {
    if (wuensche.length >= KLUB_PLAN_WERTE.wuenscheMax - sterne.length || bepreist >= KLUB_PLAN_WERTE.preisKandidaten * 3) break;
    if (vergeben.has(k.spieler.id)) continue;
    const schluessel = k.disziplin ?? "breite";
    if ((jeSchwaeche.get(schluessel) ?? 0) >= KLUB_PLAN_WERTE.jeSchwaeche) continue;
    if (uebersieht(k.spieler.id)) continue;
    const kosten = preisVon(k);
    if (!kosten) continue;
    bepreist += 1;
    const hoechstpreis = rund(kosten.preis * planung.preisFaktor);
    const weg = wegFuer(k, hoechstpreis, kosten.gehalt);
    if (!weg) {
      ohneWeg.push({ k, hoechstpreis, gehalt: kosten.gehalt });
      continue;
    }
    jeSchwaeche.set(schluessel, (jeSchwaeche.get(schluessel) ?? 0) + 1);
    wuensche.push(wunsch(k, k.disziplin, hoechstpreis, weg));
  }
  // Jeder zahlungsfähige Klub will jemanden: findet sich kein Weg, merkt er sich die günstigsten Verstärkungen für den Sommer.
  if (wuensche.length === 0 && sterne.length === 0 && zahlungsfaehig) {
    for (const { k, hoechstpreis } of ohneWeg.sort((a, b) => a.hoechstpreis + a.gehalt - (b.hoechstpreis + b.gehalt)).slice(0, 2)) {
      wuensche.push({ playerId: k.spieler.id, besitzerTeamId: k.besitzer?.teamId ?? null, disciplineId: k.disziplin, hoechstpreis, seit: vorherJeId.get(k.spieler.id)?.seit ?? spieltagId, weg: "sommer" });
    }
  }
  // Wer auf Stars aus ist, setzt sie oben auf den Zettel; sonst kommen die Lücken zuerst.
  return planung.starPlaetze >= 2 ? [...sterne, ...wuensche] : [...wuensche, ...sterne];
}

// ─── Plan ────────────────────────────────────────────────────────────────────

/** Was für alle Klubs eines Rechenlaufs gleich ist. */
export type KlubPlanKontext = { lage: LigaLage; kandidaten: Array<{ spieler: Player; besitzer: RosterEntry | null }> };

export function baueKlubPlanKontext(gameState: GameState): KlubPlanKontext {
  const spielerJeId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const vergeben = new Set(gameState.rosters.map((r) => r.playerId));
  const ausland = schattenSpielerIds(gameState);
  const kandidaten: KlubPlanKontext["kandidaten"] = [];
  for (const eintrag of gameState.rosters) {
    const spieler = spielerJeId.get(eintrag.playerId);
    if (spieler && !istUnverkaeuflich(gameState, spieler.id) && !istFrischVerlaengert(gameState, spieler.id)) kandidaten.push({ spieler, besitzer: eintrag });
  }
  for (const spieler of gameState.players) {
    if (!vergeben.has(spieler.id) && !ausland.has(spieler.id)) kandidaten.push({ spieler, besitzer: null });
  }
  return { lage: baueLigaLage(gameState), kandidaten };
}

function verletzteKernspieler(gameState: GameState, teamId: string, urteile: KlubPlanKaderZeile[]): string[] {
  return urteile.filter((u) => u.urteil !== "abgeben" && istVerletzt(gameState, u.playerId, teamId)).map((u) => u.playerId).sort();
}

/** Plan eines Klubs, frisch gerechnet (rein, schreibt nichts). `vorher` trägt „seit“ und die erledigten Anlässe fort. */
export function berechneKlubPlan(
  gameState: GameState,
  teamId: string,
  kontext: KlubPlanKontext = baueKlubPlanKontext(gameState),
  vorher: KlubPlan | null = null,
  anlaesse: readonly KlubPlanAnlass[] = [],
): KlubPlan {
  const planung = managerPlanungFuer(gameState, teamId);
  const { lage } = kontext;
  const schwaechen = schwaechenFuer(gameState, teamId, lage);
  const rosterMax = rosterMaxFuer(kaderPlusFuer(gameState));
  const rosterMin = rosterMinFuer(kaderMinPlusFuer(gameState));
  const basis = kiGeldKaderZiel(gameState, teamId, KLUB_PLAN_WERTE.kaderBasis, rosterMax);
  const kaderZiel = Math.max(rosterMin, Math.min(rosterMax, basis + planung.kaderPlus));
  const kader = eigenerKader(gameState, teamId, lage, schwaechen);
  const fehlbetrag = klubPlanToepfeFuer(gameState, teamId, { verlaengern: 0, kaufen: 1, bauen: 0 }, planung).fehlbetrag;
  const urteile = kaderUrteile(gameState, teamId, kader, kaderZiel, fehlbetrag);

  // Aufteilung: das Verlängern bekommt, was die auslaufenden Stützen kosten dürften; den Rest teilen Kaufen und Bauen nach Charakter.
  const bedarf =
    KLUB_PLAN_WERTE.verlaengernBedarf *
    kader.filter((k) => urteile.some((u) => u.playerId === k.spieler.id && u.urteil === "verlaengern")).reduce((s, k) => s + k.gehalt, 0);
  const probe = klubPlanToepfeFuer(gameState, teamId, { verlaengern: 0, kaufen: 1, bauen: 0 }, planung);
  const frei = Math.max(0, probe.gesamt - probe.gehalt - probe.kredit - probe.reserve);
  const stil = planung.anteile;
  const vAnteil = bedarf <= 0 ? 0 : Math.min(0.5, Math.max(stil.verlaengern / 2, frei > 0 ? bedarf / frei : 0.5));
  const teil = (1 - vAnteil) / (stil.kaufen + stil.bauen);
  const anteile = { verlaengern: rund(vAnteil), kaufen: rund(stil.kaufen * teil), bauen: rund(Math.max(0, 1 - rund(vAnteil) - rund(stil.kaufen * teil))) };

  const toepfe = klubPlanToepfeFuer(gameState, teamId, anteile, planung);
  const wuensche = wunschListe({ gameState, teamId, lage, planung, schwaechen, kader, urteile, toepfe, kandidaten: kontext.kandidaten, vorher: vorher?.wuensche ?? [] });

  const erledigt = vorher && vorher.seasonId === gameState.season.id ? vorher.anlaesse : [];
  return {
    seasonId: gameState.season.id,
    matchdayId: gameState.matchdayState?.matchdayId ?? null,
    anlaesse: [...new Set([...erledigt, ...anlaesse, ...faelligeTermine(gameState)])],
    ziel: zielFuer(gameState, teamId, lage, planung),
    anteile,
    kaderZiel,
    bauFokus: planung.bauFokus,
    schwaechen,
    kader: urteile,
    wuensche,
    merker: {
      einnahmen: rund(festeEinnahmenFuer(gameState, teamId)),
      verletzt: verletzteKernspieler(gameState, teamId, urteile),
      manager: getTeamGeneralManager(gameState, teamId)?.assignment.gmId ?? null,
      knapp: toepfe.fehlbetrag > 0 || toepfe.reserve + 0.01 < klubPlanReserveFuer(gameState, teamId, planung),
    },
  };
}

// ─── Wann neu ────────────────────────────────────────────────────────────────

/** Die Termine, die in dieser Saison schon erreicht sind. */
function faelligeTermine(gameState: GameState): KlubPlanAnlass[] {
  const gespielt = gespielteSpieltage(gameState);
  const gesamt = gesamtSpieltage(gameState);
  const mitte = mittelSpieltagNummer(gameState);
  const termine: KlubPlanAnlass[] = [];
  if (isSeasonEndPhase(gameState.gamePhase ?? "season_active")) termine.push("saisonende");
  if (gespielt >= 5) termine.push("spieltag5");
  if (mitte != null && gespielt >= mitte) termine.push("winterpause");
  if (gesamt > 0 && gespielt >= Math.round(gesamt * 0.8)) termine.push("spieltag16");
  return termine;
}

/** Die Anlässe, aus denen der Klub jetzt neu plant; leer = der Plan bleibt. Kein Umwerfen jede Woche. */
export function klubPlanAnlaesse(gameState: GameState, teamId: string, vorher: KlubPlan | null | undefined): KlubPlanAnlass[] {
  if (!vorher) return ["start"];
  const anlaesse: KlubPlanAnlass[] = [];
  const neueSaison = vorher.seasonId !== gameState.season.id;
  if (neueSaison) anlaesse.push("neue_saison");
  const erledigt = new Set(neueSaison ? [] : vorher.anlaesse);
  anlaesse.push(...faelligeTermine(gameState).filter((t) => !erledigt.has(t)));
  if (neueSaison) return anlaesse;

  // Vorstand oder Sponsor haben entschieden.
  const einnahmen = festeEinnahmenFuer(gameState, teamId);
  if (Math.abs(einnahmen - vorher.merker.einnahmen) > KLUB_PLAN_WERTE.einnahmenSprung * Math.max(1, vorher.merker.einnahmen)) anlaesse.push("einnahmen");
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  if (vorher.kader.some((z) => z.urteil !== "abgeben" && !imKader.has(z.playerId))) anlaesse.push("verkauft");
  const besitzer = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  if (vorher.wuensche.some((w) => (besitzer.get(w.playerId) ?? null) !== w.besitzerTeamId)) anlaesse.push("wunsch_weg");
  const verletzt = verletzteKernspieler(gameState, teamId, vorher.kader);
  if (verletzt.some((id) => !vorher.merker.verletzt.includes(id))) anlaesse.push("ausfall");
  const toepfe = klubPlanToepfeFuer(gameState, teamId, vorher.anteile);
  const knapp = toepfe.fehlbetrag > 0 || toepfe.reserve + 0.01 < klubPlanReserveFuer(gameState, teamId, managerPlanungFuer(gameState, teamId));
  if (knapp && !vorher.merker.knapp) anlaesse.push("kasse_knapp");
  // Wer aus Geldnot verkaufen wollte und das Geld inzwischen hat, nimmt die Spieler wieder vom Zettel.
  if (toepfe.fehlbetrag <= 0 && vorher.kader.some((z) => z.grund === "geld")) anlaesse.push("kasse_erholt");
  // Ein neuer Manager plant selbst: anderer Charakter, andere Aufteilung.
  if ((getTeamGeneralManager(gameState, teamId)?.assignment.gmId ?? null) !== (vorher.merker.manager ?? null)) anlaesse.push("neuer_manager");
  // KI_BEOBACHTER (K3): er hat jemanden abgeschrieben, der noch auf dem Zettel steht.
  const abgeschrieben = aufgegebenVon(gameState, teamId);
  if (vorher.wuensche.some((w) => abgeschrieben.has(w.playerId))) anlaesse.push("abgesagt");
  return anlaesse;
}

/**
 * Rechnet die Pläne aller KI-Klubs, für die es einen Anlass gibt, und schreibt sie in `seasonState.klubPlan`. Ohne Regel oder ohne Anlass kommt derselbe
 * Spielstand zurück. Menschen (auch mit delegierten Bereichen) bekommen keinen Plan.
 */
export function aktualisiereKlubPlaene(gameState: GameState): GameState {
  if (!klubPlanRegelAktivFuer(gameState)) return gameState;
  // Alle Klubs rechnen auf demselben Stand: Sponsor-Abrechnung und Kassen-Vorschau nur einmal (sonst rund 4-mal so lang).
  return mitRechenMerker(() => rechneKlubPlaene(gameState));
}

function rechneKlubPlaene(gameState: GameState): GameState {
  const bisher = gameState.seasonState.klubPlan ?? {};
  let kontext: KlubPlanKontext | null = null;
  const neu: Record<string, KlubPlan> = {};
  let geaendert = false;
  for (const team of gameState.teams) {
    const vorher = bisher[team.teamId] ?? null;
    if (!istKiTeam(gameState, team.teamId)) {
      if (vorher) geaendert = true;
      continue;
    }
    const anlaesse = klubPlanAnlaesse(gameState, team.teamId, vorher);
    if (anlaesse.length === 0) {
      neu[team.teamId] = vorher!;
      continue;
    }
    kontext ??= baueKlubPlanKontext(gameState);
    neu[team.teamId] = berechneKlubPlan(gameState, team.teamId, kontext, vorher, anlaesse);
    geaendert = true;
  }
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, klubPlan: neu } } : gameState;
}
