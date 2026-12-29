/**
 * DER GELDPLAN EINES KLUBS (29.12., Stempel `klubGeldplan`, Doku `docs/regeln/klub-geldplan.md`). Chris: „Anstatt 7 Regeln hast du einen Geldplan, wo die alle
 * reinfließen.“ Eine Funktion verteilt Kasse und Einnahmen in einer festen Reihenfolge; alle Geldentscheidungen der KI fragen sie, keine rechnet selbst.
 *
 * Rein und billig (kein Kassen-Vorlauf, kein Speichern): darf je Kaufkandidat gefragt werden. Gerechnet wird mit der Liga, in der der Klub dann spielt.
 *
 * ANSCHLÜSSE für andere Regeln (je genau eine Stelle):
 *  - Einnahmenhöhe (TV, Sponsoren, Fans): `festeEinnahmenNaechsteSaison` bzw. `festeEinnahmenFuer`, hier wird nichts dazugezählt.
 *  - Gehälter der nächsten Saison (Abstiegsklausel, Wünsche): `gehaltNaechsteSaison`.
 *  - Apron (Draft, Tarife): `estimateApronLevyAtSalary`.
 *  - Wertverlust und Verjüngen (Potenzial, Alter): Topf `verjuengen`, `kaderAusblick` (Regel `kaderErsatz`).
 */
import { kaderAusblick } from "@/lib/contracts/kader-ausblick";
import { kaderErsatzAktivFuer } from "@/lib/resolve/kader-ersatz";
import { klubPlanReserveFuer } from "@/lib/ai/klub-plan-reserve";
import { estimateApronLevyAtSalary } from "@/lib/ai/ai-apron-cost-service";
import { darfNochLeihen, istInSchuldenNot, kreditSperrGrund, laufzeitDeckel, schuldenLage, SCHULDEN_VERKAUF } from "@/lib/ai/schulden-lage";
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import { festeEinnahmenNaechsteSaison } from "@/lib/contracts/gehaltsmasse";
import type { GameState } from "@/lib/data/olyDataTypes";
import { offeneRatenBisSaisonende } from "@/lib/finance/abloese-raten";
import { istJeSpieltagSaison, ungebuchterAnteil, ungebuchtesGehalt } from "@/lib/finance/finanzen-je-spieltag";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { getTeamAnnualLoanInstallment } from "@/lib/finance/loan-service";
import { pflichtKaderFuer, platzPreisAusMarkt } from "@/lib/finance/vorstand-budgetfreigabe";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { klubGeldplanAktivFuer } from "@/lib/resolve/klub-geldplan";
import { aufAbErgebnis, playoffErgebnisFuer } from "@/lib/season/auf-abstieg";
import { getLeagueOf, ligaGroesseFuer } from "@/lib/season/league-split";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const GELDPLAN = {
  /** Chris: Mindestkader 12. */
  kaderMin: 12,
  /** Ziel der Gehaltsquote an den festen Einnahmen, je Liga (Konzept 29.12.). Nur Ziel, keine Sperre. `@stellschraube` */
  gehaltsZiel: { liga1: 0.75, liga2: 0.9 },
  /** Rücklage bei Aufsteigern und Klubs in Abstiegsgefahr um diesen Faktor höher. `@stellschraube` */
  ruecklageUnsicher: 1.5,
  /** Anteil des freien Geldes, den der Klub zum zusätzlichen Tilgen nimmt: vorsichtige Manager zuerst, mutige später. `@stellschraube` */
  tilgen: { ruhig: 1, taktiker: 0.6, hitzkopf: 0.3, draufgaenger: 0.15 } satisfies Record<ManagerCharakter, number>,
  /** Gehalt nach Auf- bzw. Abstieg (Chris 29.12.: „33 % mehr und … 25 % weniger“). `@stellschraube` */
  gehaltAufstieg: 4 / 3,
  gehaltAbstieg: 3 / 4,
} as const;

export type GeldplanTopfId = "gehalt_raten" | "kader" | "apron" | "ruecklage" | "schulden" | "verjuengen" | "wunsch" | "verleihen";

export type GeldplanTopf = { id: GeldplanTopfId; bedarf: number; betrag: number; grund: string };

export type KlubGeldplan = {
  horizont: "rest" | "naechste";
  kasse: number;
  /** Feste Einnahmen im Horizont (in der Liga der nächsten Saison). */
  einnahmen: number;
  einnahmenJahr: number;
  gehaltJahr: number;
  ratenJahr: number;
  /** In der Reihenfolge, in der das Geld verteilt wird. */
  toepfe: GeldplanTopf[];
  /** Was über alle Pflichten hinaus für neue Spieler da ist (Verjüngen, Wunsch, Rest). */
  kaufGeld: number;
  /** Soll (Ziel) und Obergrenze der Jahresgehälter: Obergrenze = Einnahmen minus Jahresraten. */
  gehaltsZiel: number;
  gehaltsObergrenze: number;
  /** Fehlt Geld für die ersten drei Töpfe: so viel. */
  fehlbetrag: number;
  leihen: { erlaubt: boolean; betrag: number; maxSaisons: number; grund: string | null };
  verleihen: number;
  verkaufen: { muss: boolean; erloesZiel: number; grund: string | null };
};

const rund = (w: number) => Math.round(w * 100) / 100;

/**
 * Die Kaufsperre aus dem Plan (nur KI, ab Pflichtkader): wer verkaufen muss, kauft nicht; sonst hoechstens das Kaufgeld, Vertragslose immer.
 * Steht hier statt in `ki-kredit-sperre.ts`, weil jene Datei mitten in einem Import-Kreis liegt.
 */
export function geldplanSperrtKauf(gameState: GameState, teamId: string, input: { fee: number; kaderVorher: number; vertragslos: boolean }): boolean {
  if (!geldplanGilt(gameState) || input.kaderVorher < pflichtKaderFuer(gameState)) return false;
  if (getTeamControlSettings(gameState, teamId)?.controlMode !== "ai") return false;
  const plan = klubGeldplan(gameState, teamId);
  return plan.verkaufen.muss || (!input.vertragslos && input.fee > plan.kaufGeld + 0.05);
}

/** Was der Plan an Geld fuers Kaufen und Bauen uebrig laesst; ohne Regel unbegrenzt. */
export function geldplanDeckel(gameState: GameState, teamId: string): number {
  return geldplanGilt(gameState) ? klubGeldplan(gameState, teamId).kaufGeld : Number.POSITIVE_INFINITY;
}

/** Jahresgehälter, die der Kader in der nächsten Saison trägt: laufende Verträge, umgerechnet auf die Liga, in der man dann spielt. */
export function gehaltNaechsteSaison(gameState: GameState, teamId: string): number {
  const amEnde = isSeasonEndPhase(gameState.gamePhase ?? "season_active");
  const summe = gameState.rosters
    .filter((r) => r.teamId === teamId && (!amEnde || (r.contractLength ?? 0) > 1))
    .reduce((s, r) => s + (r.inSaisonVerlaengerung?.seasonId === gameState.season.id ? r.inSaisonVerlaengerung.neuesGehalt : (r.salary ?? 0)), 0);
  return rund(summe * ligaGehaltsFaktor(gameState, teamId, amEnde));
}

/** Nur solange der Wechsel feststeht, die Gehälter aber noch nicht umgestellt sind (Regel `abstiegsKlausel`); sonst 1. */
function ligaGehaltsFaktor(gameState: GameState, teamId: string, amEnde: boolean): number {
  if (!amEnde || !(gameState.seasonState as { abstiegsKlausel?: unknown }).abstiegsKlausel) return 1;
  if ((gameState.seasonState.leagueMovementLogs ?? []).some((l) => l.seasonId === gameState.season.id)) return 1;
  const liga = getLeagueOf(gameState, teamId);
  const { aufstieg, abstieg } = aufAbErgebnis({
    liga: liga === "liga1" ? 1 : liga === "liga2" ? 2 : null,
    rank: gameState.seasonState.standings?.[teamId]?.rank ?? null,
    ligaGroesse: ligaGroesseFuer(gameState),
    teamId,
    playoff: playoffErgebnisFuer(gameState, gameState.season.id),
  });
  return aufstieg ? GELDPLAN.gehaltAufstieg : abstieg ? GELDPLAN.gehaltAbstieg : 1;
}

export function klubGeldplan(gameState: GameState, teamId: string): KlubGeldplan {
  return gemerktJe("klub-geldplan", gameState, teamId, () => rechne(gameState, teamId));
}

/** Gilt der Geldplan für diesen Stand? Ohne Stempel rechnet jeder Leser wie vorher. */
export const geldplanGilt = (gameState: GameState) => klubGeldplanAktivFuer(gameState, gameState.matchdayState?.matchdayId ?? null);

function rechne(gameState: GameState, teamId: string): KlubGeldplan {
  const naechste = isSeasonEndPhase(gameState.gamePhase ?? "season_active");
  const jeSpieltag = !naechste && istJeSpieltagSaison(gameState);
  const offen = jeSpieltag ? ungebuchterAnteil(gameState, teamId) : 1;
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);

  const einnahmenJahr = naechste ? festeEinnahmenNaechsteSaison(gameState, teamId) : festeEinnahmenFuer(gameState, teamId);
  const einnahmen = einnahmenJahr * offen;
  const gehaltJahr = gehaltNaechsteSaison(gameState, teamId);
  const gehaltOffen = jeSpieltag ? ungebuchtesGehalt(gameState, teamId) : gehaltJahr;
  const ratenJahr = getTeamAnnualLoanInstallment(gameState, teamId);
  const abloese = jeSpieltag
    ? offeneRatenBisSaisonende(gameState, teamId, (gameState.season.matchdayIds?.length ?? 0) - Math.round(offen * (gameState.season.matchdayIds?.length ?? 0))).reduce((s, p) => s - p.betrag, 0)
    : 0;

  const lage = schuldenLage(gameState, teamId);
  const charakter = managerCharakterFuer(gameState, teamId);
  const platz = platzPreisAusMarkt(gameState);
  const bleiben = naechste ? kader.filter((r) => (r.contractLength ?? 0) > 1).length : kader.length;
  const fehlend = Math.max(0, Math.max(GELDPLAN.kaderMin, pflichtKaderFuer(gameState)) - bleiben);

  const ligaName = getLeagueOf(gameState, teamId) ?? "liga1";
  const unsicher = istUnsicher(gameState, teamId);
  const ruecklage = klubPlanReserveFuer(gameState, teamId) * (unsicher ? GELDPLAN.ruecklageUnsicher : 1);

  let rest = Math.max(0, kasse + einnahmen);
  const toepfe: GeldplanTopf[] = [];
  const nimm = (id: GeldplanTopfId, bedarf: number, grund: string) => {
    const b = Math.max(0, bedarf);
    const betrag = Math.min(rest, b);
    rest -= betrag;
    toepfe.push({ id, bedarf: rund(b), betrag: rund(betrag), grund });
    return b;
  };
  const p1 = nimm("gehalt_raten", gehaltOffen + ratenJahr * offen + abloese, "Gehälter und Raten");
  const p2 = nimm("kader", fehlend * (platz.billigFee + platz.billigSalary), fehlend > 0 ? `${fehlend} Plätze bis zum Mindestkader` : "Mindestkader steht");
  const p3 = nimm("apron", estimateApronLevyAtSalary(gameState, gehaltJahr, undefined, teamId) * offen, "erwartete Apron-Abgabe");
  const fehlbetrag = rund(Math.max(0, p1 + p2 + p3 - Math.max(0, kasse + einnahmen)));
  nimm("ruecklage", ruecklage, unsicher ? "Rücklage (Auf-/Abstieg unsicher)" : "Rücklage");
  const tilgen = Math.min(rest * GELDPLAN.tilgen[charakter], Math.max(0, lage.schuld - ratenJahr * offen));
  nimm("schulden", tilgen, lage.schuld > 0 ? "Schulden schneller abbauen" : "keine Schulden");
  nimm("verjuengen", kaderErsatzAktivFuer(gameState) ? kaderAusblick(gameState, teamId).ersatzBedarf : 0, "Ersatz für absehbare Abgänge");
  nimm("wunsch", 0, "großer Wunschspieler");
  const kaufGeld = rund(toepfe.filter((t) => t.id === "verjuengen" || t.id === "wunsch").reduce((s, t) => s + t.betrag, 0) + rest);
  const verleihen = lage.schuld > 0 || fehlbetrag > 0 ? 0 : rund(rest);
  toepfe.push({ id: "verleihen", bedarf: verleihen, betrag: verleihen, grund: verleihen > 0 ? "was übrig bleibt" : "erst eigene Schulden und Pflichten" });

  const sperre = kreditSperrGrund(gameState, teamId, 1);
  const platzImTopf = Math.max(0, lage.einnahmen * SCHULDEN_VERKAUF.topfGrenze - lage.schuld);
  const muss = istInSchuldenNot(gameState, teamId);

  return {
    horizont: naechste ? "naechste" : "rest",
    kasse: rund(kasse),
    einnahmen: rund(einnahmen),
    einnahmenJahr: rund(einnahmenJahr),
    gehaltJahr,
    ratenJahr: rund(ratenJahr),
    toepfe,
    kaufGeld: muss ? 0 : kaufGeld,
    gehaltsZiel: rund(einnahmenJahr * GELDPLAN.gehaltsZiel[ligaName === "liga2" ? "liga2" : "liga1"]),
    gehaltsObergrenze: rund(Math.max(0, einnahmenJahr - ratenJahr)),
    fehlbetrag,
    leihen: {
      erlaubt: darfNochLeihen(gameState, teamId),
      betrag: sperre ? 0 : rund(platzImTopf),
      maxSaisons: laufzeitDeckel(gameState, teamId, platzImTopf),
      grund: sperre,
    },
    verleihen,
    verkaufen: { muss, erloesZiel: muss ? rund(Math.max(0, fehlbetrag + lage.schuld - Math.max(0, kasse))) : 0, grund: muss ? grundFuerVerkauf(lage) : null },
  };
}

function grundFuerVerkauf(lage: ReturnType<typeof schuldenLage>): string {
  return lage.verzug ? "Kredit im Verzug" : lage.zuHoch ? "Schulden über der Grenze" : "Gehälter und Raten über den Einnahmen";
}

/** Aufgestiegen oder in Abstiegsgefahr: die Einnahmen sind weniger sicher, die Rücklage größer. */
function istUnsicher(gameState: GameState, teamId: string): boolean {
  const logs = gameState.seasonState.leagueMovementLogs ?? [];
  if (logs[logs.length - 1]?.promotedTeamIds?.includes(teamId)) return true;
  if (getLeagueOf(gameState, teamId) !== "liga1") return false;
  const rang = gameState.seasonState.standings?.[teamId]?.rank;
  return rang != null && rang > ligaGroesseFuer(gameState) * 0.75;
}
