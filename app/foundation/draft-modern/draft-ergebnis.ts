/**
 * DRAFT-ERGEBNIS: die Datenaufbereitung der Seite „Draft beendet“ (21.11., Mockup public/mockups/draft-ergebnis-modern-21-11.html,
 * Erklärung docs/design/draft-ergebnis-modern-21-11.md). Reine Funktion, keine neue Spielrechnung: Picks, Ablösen und Gehälter
 * kommen aus `/api/draft` (`ansicht`), Eignungen/Achsen/Verträge aus dem Spielstand, Kaderstärke je Disziplin aus
 * `transfermarkt-kaderstaerke.ts` (über `draft-liga.ts`), die Budgetrechnung aus `berechneVorstandBudgetStand`.
 *
 * Für den EIGENEN Kader gilt kein Scouting-Nebel (Chris 21.11.: Gehalt und Kasse aller Teams in der Liga-Übersicht offen).
 * Ränge laufen in der EIGENEN Liga (`leagueByTeamId`); ohne Ligazuordnung (alter 32er-Spielstand) ist die Gruppe „alle“.
 */
import { anzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import type { LigaDraftAnsicht } from "@/lib/draft/liga-draft-ansicht";
import { vertragsEndSaison } from "@/lib/contracts/vertragsende";
import { berechneVorstandBudgetStand, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { transferFreiAufteilung } from "@/lib/finance/transfer-frei";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { berechneStaerke, type LigaStaerken } from "@/lib/market/transfermarkt-kaderstaerke";
import { getLeagueOf } from "@/lib/season/league-split";
import { buildSeasonDisciplinePlayerCountMap } from "@/lib/season/season-discipline-schedule";
import { ligaFeldAusKadern, stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import { gehaltMitte, rundePick } from "./draft-format";
import { baueDraftKaderSicht, kaderMitPicks } from "./draft-liga";

/** Ab dieser Eignung zählt ein Spieler für „Abdeckung“ und „Bedarf“ (Mockup: ein Spieltag braucht bis zu 6). */
export const EIGNUNG_ABDECKUNG = 45;

export const DISZIPLIN_KURZ: Record<string, string> = {
  tdm: "TDM",
  "mini-dm": "Mini DM",
  battlefield: "Battlef.",
  gewichtheben: "Heben",
  climbing: "Climbing",
  staffel: "Staffel",
  "time-trial": "Time Tr.",
  spurt: "Spurt",
  tennis: "Tennis",
  hockey: "Hockey",
  showcase: "Showcase",
  "speed-schach": "Schach",
  "takeshis-castle": "Takeshi",
  breaking: "Breaking",
  wettessen: "Essen",
  basketball: "Basket.",
  football: "Football",
  eiskunstlauf: "Eiskunst",
  fechten: "Fechten",
  "i-spy": "I Spy",
};

export type ErgebnisSpieler = {
  playerId: string;
  name: string;
  className: string;
  race: string;
  runde: number;
  pickNr: number | null;
  /** „R1-P17“ (Runde, Pick in der Runde) für die Anzeige; „–“ ohne Pick. */
  pickText: string;
  quelle: string;
  ovr: number;
  pow: number;
  spe: number;
  men: number;
  soc: number;
  top: Array<{ disziplinId: string; wert: number }>;
  /** Restlaufzeit in Saisons einschließlich der laufenden (Draft-Vertrag: 1) und die Saison-Nummer, nach der der Vertrag endet. */
  vertragLauf: number;
  vertragEndeSaison: number;
  gehalt: number;
  abloese: number;
};

export type ErgebnisTeam = {
  teamId: string;
  name: string;
  kuerzel: string;
  /** 1, 2 oder null (keine Ligazuordnung). */
  liga: 1 | 2 | null;
  ich: boolean;
  picks: number;
  kader: number;
  staerke: number;
  ovr: number;
  teuersterPick: { abloese: number; name: string } | null;
  abloese: number;
  /** Sortierwert (`gehaltMitte`); gezeigt wird bei fremden Teams `gehaltSpanne`, nie diese Zahl. */
  gehalt: number;
  gehaltSumme: number;
  gehaltSpanne: { von: number; bis: number; exakt: boolean } | null;
  kasse: number;
};

export type ErgebnisVergleich = { id: "staerke" | "gehalt" | "abloese" | "kasse" | "kader"; label: string; wert: number; rang: number; von: number; schnitt: number };

export type ErgebnisDisziplin = { disziplinId: string; staerke: number; rang: number; ligaGroesse: number; abdeckung: number; /** Einsatzplätze der Disziplin laut Spielplan; `null`, wenn unbekannt. */ plaetze: number | null };

export type ErgebnisDaten = {
  teamId: string;
  ligaName: string;
  ligaGroesse: number;
  spieler: ErgebnisSpieler[];
  teams: ErgebnisTeam[];
  disziplinen: ErgebnisDisziplin[];
  staerke: { meine: number; rang: number; schnitt: number; rangleiste: Array<{ teamId: string; name: string; staerke: number; ich: boolean }> };
  /** `feld` = Ø je Kader der eigenen Liga (Vergleichsfeld der Balkenfarbe). */
  achsen: Array<{ id: "pow" | "spe" | "men" | "soc"; label: string; wert: number; liga: number; feld: number[] }>;
  bedarf: Array<{ disziplinId: string; rang: number; abdeckung: number; plaetze: number | null }>;
  /** Stufengrenzen „Liga“ je Disziplin (beste sechs je Kader der eigenen Liga), Farbkonzept Abschnitt 3. */
  ligaGrenzen: Record<string, number[] | null>;
  vertraege: Array<{ endeSaison: number; spieler: number; gehalt: number }>;
  kasse: {
    kasse: number;
    abloesen: number;
    gehaltSumme: number;
    gehaltTopf: number | null;
    gehaltFrei: number | null;
    gehaltAnteil: number | null;
    ruecklage: number;
    gehaltspuffer: number;
    freigabeAnteil: number;
    gedeckelt: boolean;
    freigabeGrund: string;
    restbudget: number;
    pflichtMin: number;
    kaderMax: number;
    entwicklungsPlaetze: number;
    kader: number;
  };
  vergleich: ErgebnisVergleich[];
  /** Für die Marktbedarf-Anzeige: alle Spieler des Teams mit Eignungen (für „meine besten 6“ je Disziplin). */
  eignungen: Record<string, Array<{ playerId: string; wert: number }>>;
};

function liga(gameState: GameState, teamId: string): 1 | 2 | null {
  const tier = getLeagueOf(gameState, teamId);
  return tier === "liga1" ? 1 : tier === "liga2" ? 2 : null;
}

/**
 * Rang 1 = am besten (Chris 21.11.: Standardlogik überall). `weniger_besser` für Kosten
 * (Gehalt, Ablösen): das günstigste Team ist 1., das teuerste letztes.
 */
function rangIn(werte: readonly number[], mein: number, richtung: "mehr_besser" | "weniger_besser" = "mehr_besser"): number {
  return 1 + werte.filter((w) => (richtung === "mehr_besser" ? w > mein + 1e-9 : w < mein - 1e-9)).length;
}

export function baueDraftErgebnis(input: {
  gameState: GameState;
  ansicht: LigaDraftAnsicht;
  disziplinIds: readonly string[];
  /** Für Tests: Budgetrechnung ersetzen (die echte braucht einen vollständigen Spielstand). */
  budget?: (gameState: GameState, teamId: string) => VorstandBudgetStand;
}): ErgebnisDaten | null {
  const { gameState, ansicht } = input;
  const mein = ansicht.mein;
  if (!mein) return null;
  const teamId = mein.teamId;
  const spielerById = new Map(gameState.players.map((p) => [p.id, p]));
  const meinLiga = liga(gameState, teamId);
  const ligaName = meinLiga ? `Liga ${meinLiga}` : "der Liga";
  const inLiga = (id: string) => meinLiga == null || liga(gameState, id) === meinLiga;
  const ligaTeams = ansicht.teams.filter((t) => inLiga(t.teamId));
  const ligaIds = new Set(ligaTeams.map((t) => t.teamId));

  const sicht = baueDraftKaderSicht({ gameState, ansicht, teamId, disziplinIds: input.disziplinIds });
  const staerken: LigaStaerken = sicht.staerken;

  // ----- eigener Kader ---------------------------------------------------------------------------------------------
  // OVR kommt aus der einen Rechenstelle (Liga-Gesamtwert wie in Kader und Profil), nicht roh vom Spieler.
  const bewertungen = getCachedPlayerRatingContractMap(gameState);
  const laufend = getCurrentSeasonNumber(gameState) ?? 1;
  const rosterByPlayer = new Map(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => [r.playerId, r]));
  const picks = ansicht.verlauf.filter((e) => e.art === "pick" && e.playerId && e.teamId === teamId);
  const pickByPlayer = new Map(picks.map((e) => [e.playerId as string, e]));
  const meinePlayerIds = Array.from(new Set([...rosterByPlayer.keys(), ...pickByPlayer.keys()]));
  const spieler: ErgebnisSpieler[] = meinePlayerIds.map((playerId) => {
    const p = spielerById.get(playerId);
    const pick = pickByPlayer.get(playerId);
    const roster = rosterByPlayer.get(playerId);
    const karte = ansicht.spieler[playerId];
    const ende = roster ? vertragsEndSaison(gameState, roster) : null;
    const endeSaison = ende ?? laufend;
    const top = input.disziplinIds
      .map((disziplinId) => ({ disziplinId, wert: p?.disciplineRatings?.[disziplinId] }))
      .filter((x): x is { disziplinId: string; wert: number } => typeof x.wert === "number" && Number.isFinite(x.wert))
      .sort((a, b) => b.wert - a.wert)
      .slice(0, 3);
    return {
      playerId,
      name: p?.name ?? karte?.name ?? playerId,
      className: p?.className ?? karte?.className ?? "",
      race: p?.race ?? karte?.race ?? "",
      runde: pick?.runde ?? 0,
      pickNr: pick?.pickNr ?? null,
      pickText: pick ? rundePick(pick, ansicht.anzeigeVersatz) : "–",
      quelle: pick?.quelle ?? "",
      ovr: bewertungen.get(playerId)?.ovrNormalized ?? p?.ovr ?? p?.rating ?? 0,
      pow: p?.coreStats?.pow ?? 0,
      spe: p?.coreStats?.spe ?? 0,
      men: p?.coreStats?.men ?? 0,
      soc: p?.coreStats?.soc ?? 0,
      top,
      vertragLauf: Math.max(1, endeSaison - laufend + 1),
      vertragEndeSaison: endeSaison,
      gehalt: pick?.gehalt ?? roster?.salary ?? karte?.gehalt ?? 0,
      abloese: pick?.abloese ?? karte?.marktwert ?? 0,
    };
  });

  // ----- Teams der Liga-Übersicht ----------------------------------------------------------------------------------
  const kader = kaderMitPicks(gameState.rosters, ansicht.verlauf);
  const ovrSumme = new Map<string, { s: number; n: number }>();
  for (const r of kader) {
    const p = spielerById.get(r.playerId);
    const alt = ovrSumme.get(r.teamId) ?? { s: 0, n: 0 };
    ovrSumme.set(r.teamId, { s: alt.s + (bewertungen.get(r.playerId)?.ovrNormalized ?? p?.ovr ?? p?.rating ?? 0), n: alt.n + 1 });
  }
  const teuer = new Map<string, { abloese: number; name: string }>();
  for (const e of ansicht.verlauf) {
    if (e.art !== "pick" || !e.playerId) continue;
    const alt = teuer.get(e.teamId);
    if ((e.abloese ?? 0) > (alt?.abloese ?? -1)) teuer.set(e.teamId, { abloese: e.abloese ?? 0, name: ansicht.spieler[e.playerId]?.name ?? spielerById.get(e.playerId)?.name ?? "—" });
  }
  const teams: ErgebnisTeam[] = ansicht.teams.map((t) => {
    const o = ovrSumme.get(t.teamId);
    return {
      teamId: t.teamId,
      name: t.name,
      kuerzel: t.kuerzel,
      liga: liga(gameState, t.teamId),
      ich: t.teamId === teamId,
      picks: t.picks + (ansicht.sonderPick?.teamId === t.teamId ? 1 : 0),
      kader: t.kader,
      staerke: t.kaderStaerke,
      ovr: o && o.n ? o.s / o.n : 0,
      teuersterPick: teuer.get(t.teamId) ?? null,
      abloese: t.abloeseSumme,
      gehalt: gehaltMitte(t),
      gehaltSumme: t.gehaltSumme,
      gehaltSpanne: t.gehaltSpanne ?? null,
      kasse: t.kasse,
    };
  });

  // ----- Kaderstärke: Rang in der eigenen Liga ---------------------------------------------------------------------
  const rangleiste = [...ligaTeams].sort((a, b) => b.kaderStaerke - a.kaderStaerke).map((t) => ({ teamId: t.teamId, name: t.name, staerke: t.kaderStaerke, ich: t.teamId === teamId }));
  const meinTeam = ansicht.teams.find((t) => t.teamId === teamId)!;
  const staerke = {
    meine: meinTeam.kaderStaerke,
    rang: 1 + rangleiste.findIndex((t) => t.ich),
    schnitt: ligaTeams.length ? ligaTeams.reduce((s, t) => s + t.kaderStaerke, 0) / ligaTeams.length : 0,
    rangleiste,
  };

  const plaetzeKarte = gameState.seasonState ? buildSeasonDisciplinePlayerCountMap(gameState) : new Map<string, number | null>();
  const disziplinen: ErgebnisDisziplin[] = input.disziplinIds.map((disziplinId) => {
    const meineStaerke = staerken[teamId]?.[disziplinId] ?? 20;
    const andere = Object.entries(staerken).filter(([id]) => id !== teamId && ligaIds.has(id)).map(([, z]) => z[disziplinId] ?? 20);
    return {
      disziplinId,
      staerke: meineStaerke,
      rang: rangIn(andere, meineStaerke),
      ligaGroesse: ligaTeams.length,
      abdeckung: spieler.filter((s) => (spielerById.get(s.playerId)?.disciplineRatings?.[disziplinId] ?? 0) >= EIGNUNG_ABDECKUNG).length,
      plaetze: plaetzeKarte.get(disziplinId) ?? null,
    };
  });
  const bedarf = [...disziplinen].sort((a, b) => b.rang - a.rang || a.staerke - b.staerke).slice(0, 3).map((d) => ({ disziplinId: d.disziplinId, rang: d.rang, abdeckung: d.abdeckung, plaetze: d.plaetze }));

  // ----- Achsen gegen den Liga-Schnitt -----------------------------------------------------------------------------
  const achsenKeys = [["pow", "POW"], ["spe", "SPE"], ["men", "MEN"], ["soc", "SOC"]] as const;
  const ligaSpieler = kader.filter((r) => ligaIds.has(r.teamId)).map((r) => spielerById.get(r.playerId)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const mittel = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);
  const ligaKader = ligaTeams
    .map((t) => kader.filter((r) => r.teamId === t.teamId).map((r) => spielerById.get(r.playerId)).filter((p): p is NonNullable<typeof p> => Boolean(p)))
    .filter((l) => l.length > 0);
  const achsen = achsenKeys.map(([id, label]) => ({
    id,
    label,
    wert: mittel(spieler.map((s) => s[id])),
    liga: mittel(ligaSpieler.map((p) => p.coreStats?.[id] ?? 0)),
    feld: ligaKader.map((spielerDesKaders) => mittel(spielerDesKaders.map((p) => p.coreStats?.[id] ?? 0))),
  }));

  // ----- Verträge, die auslaufen -----------------------------------------------------------------------------------
  const enden = Array.from(new Set(spieler.map((s) => s.vertragEndeSaison))).sort((a, b) => a - b);
  const vertraege = enden.map((endeSaison) => {
    const l = spieler.filter((s) => s.vertragEndeSaison === endeSaison);
    return { endeSaison, spieler: l.length, gehalt: l.reduce((s, x) => s + x.gehalt, 0) };
  });

  // ----- Kasse -----------------------------------------------------------------------------------------------------
  const b = anzeigeBudgetStand(gameState, (input.budget ?? berechneVorstandBudgetStand)(gameState, teamId));
  const abloesen = spieler.reduce((s, x) => s + x.abloese, 0);
  const gehaltSumme = spieler.reduce((s, x) => s + x.gehalt, 0);
  const gehaltTopf = b.gehalt.gesamt > 0 ? b.gehalt.gesamt : null;
  const kasse = {
    kasse: mein.kasse,
    abloesen,
    gehaltSumme,
    gehaltTopf,
    gehaltFrei: gehaltTopf != null ? b.gehalt.frei : null,
    gehaltAnteil: gehaltTopf != null ? gehaltSumme / gehaltTopf : null,
    ruecklage: b.herleitung.ruecklageZiel,
    gehaltspuffer: b.herleitung.gehaltspuffer,
    freigabeAnteil: b.wirksamerAnteil,
    gedeckelt: b.gedeckelt,
    freigabeGrund: b.grund,
    restbudget: transferFreiAufteilung(b.investition).abloese,
    pflichtMin: ansicht.regeln.minKader,
    kaderMax: ansicht.regeln.maxPicksJeTeam + (ansicht.entwicklungsPlaetze ?? 0),
    entwicklungsPlaetze: ansicht.entwicklungsPlaetze ?? 0,
    kader: mein.kader,
  };

  // ----- Vergleich in der eigenen Liga -----------------------------------------------------------------------------
  const vgl = (
    id: ErgebnisVergleich["id"],
    label: string,
    f: (t: (typeof ligaTeams)[number]) => number,
    richtung: "mehr_besser" | "weniger_besser" = "mehr_besser",
  ): ErgebnisVergleich => {
    const alle = ligaTeams.map(f);
    const wert = f(meinTeam);
    return { id, label, wert, rang: rangIn(alle, wert, richtung), von: ligaTeams.length, schnitt: mittel(alle) };
  };
  const vergleich = [
    vgl("staerke", "Kaderstärke", (t) => t.kaderStaerke),
    vgl("gehalt", "Gehaltssumme", gehaltMitte, "weniger_besser"),
    vgl("abloese", "Ablösen", (t) => t.abloeseSumme, "weniger_besser"),
    vgl("kasse", "Kasse", (t) => t.kasse),
    vgl("kader", "Kadergröße", (t) => t.kader),
  ];

  const ligaGrenzen: ErgebnisDaten["ligaGrenzen"] = {};
  for (const d of input.disziplinIds) {
    ligaGrenzen[d] = stufe7GrenzenAusFeld(ligaFeldAusKadern(ligaKader.map((l) => l.map((p) => p.disciplineRatings?.[d]))));
  }

  const eignungen: ErgebnisDaten["eignungen"] = {};
  for (const d of input.disziplinIds) {
    eignungen[d] = spieler
      .map((s) => ({ playerId: s.playerId, wert: spielerById.get(s.playerId)?.disciplineRatings?.[d] ?? 0 }))
      .sort((a, c) => c.wert - a.wert);
  }

  return {
    teamId,
    ligaName,
    ligaGroesse: ligaTeams.length,
    spieler,
    teams,
    disziplinen,
    staerke,
    achsen,
    bedarf,
    ligaGrenzen,
    vertraege,
    kasse,
    vergleich,
    eignungen,
  };
}

/** Ø der besten sechs (für „meine besten 6“): dieselbe Rechnung wie die Kaderstärke. */
export function besteSechs(eignungen: ErgebnisDaten["eignungen"], disziplinId: string): { liste: Array<{ playerId: string; wert: number }>; staerke: number } {
  const liste = (eignungen[disziplinId] ?? []).slice(0, 6);
  return { liste, staerke: berechneStaerke(liste.map((x) => x.wert)) };
}
