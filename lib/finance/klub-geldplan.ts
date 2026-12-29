/**
 * DER GELDPLAN EINES KLUBS (29.12., Stempel `klubGeldplan`, Doku `docs/regeln/klub-geldplan.md`). Chris: „Anstatt 7 Regeln hast du einen Geldplan, wo die alle
 * reinfließen.“ Eine Funktion verteilt Kasse und Einnahmen in einer festen Reihenfolge; alle Geldentscheidungen der KI fragen sie, keine rechnet selbst.
 *
 * Rein und billig (kein Kassen-Vorlauf, kein Speichern): darf je Kaufkandidat gefragt werden. Gerechnet wird mit der Liga, in der der Klub dann spielt.
 *
 * ANSCHLÜSSE für andere Regeln (je genau eine Stelle):
 *  - Einnahmenhöhe (TV, Sponsoren, Fans): `festeEinnahmenNaechsteSaison` bzw. `festeEinnahmenFuer`, hier wird nichts dazugezählt.
 *  - Gehälter der nächsten Saison (Abstiegsklausel, Wünsche): `gehaltssummeNaechsteSaison`.
 *  - Apron (Draft, Tarife): `estimateApronLevyAtSalary`.
 *  - Wertverlust und Verjüngen (Potenzial, Alter): Topf `verjuengen`, `kaderAusblick` (Regel `kaderErsatz`).
 */
import { kaderAusblick } from "@/lib/contracts/kader-ausblick";
import { kaderErsatzAktivFuer } from "@/lib/resolve/kader-ersatz";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { klubPlanReserveFuer } from "@/lib/ai/klub-plan-reserve";
import { estimateApronLevyAtSalary } from "@/lib/ai/ai-apron-cost-service";
import { darfNochLeihen, istInSchuldenNot, kreditSperrGrund, laufzeitDeckel, schuldenLage, SCHULDEN_VERKAUF } from "@/lib/ai/schulden-lage";
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import { gehaltssummeNaechsteSaison } from "@/lib/contracts/abstiegs-klausel";
import { eigeneKasse, festeEinnahmenIn, festeEinnahmenNaechsteSaison, GEHALTSMASSE } from "@/lib/contracts/gehaltsmasse";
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
  /** Rücklage bei Aufsteigern und Klubs in Abstiegsgefahr um diesen Faktor höher. `@stellschraube` */
  ruecklageUnsicher: 1.5,
  /** Die Rücklage bindet höchstens diesen Anteil der Jahreseinnahmen, sonst kauft ein reicher Klub nie (Stand-Befund P-C). `@stellschraube` */
  ruecklageAnteil: 0.2,
  /** Anteil des freien Geldes, den der Klub zum zusätzlichen Tilgen nimmt: vorsichtige Manager zuerst, mutige später. `@stellschraube` */
  tilgen: { ruhig: 1, taktiker: 0.6, hitzkopf: 0.3, draufgaenger: 0.15 } satisfies Record<ManagerCharakter, number>,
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
  /** Obergrenze der Jahresgehälter = Einnahmen minus Jahresraten. */
  gehaltsObergrenze: number;
  /** Fehlt Geld für die ersten drei Töpfe: so viel. */
  fehlbetrag: number;
  leihen: { erlaubt: boolean; betrag: number; maxSaisons: number; grund: string | null };
  verleihen: number;
  verkaufen: { muss: boolean; erloesZiel: number; grund: string | null };
};

const rund = (w: number) => Math.round(w * 100) / 100;

/**
 * Die Kaufsperre aus dem Plan (nur KI, ab Pflichtkader). Grenze = feste Einnahmen plus Rücklagen-Raum minus Raten, wie beim Verlängern.
 * Unter der Grenze kauft der Klub wie bisher (Ablöse höchstens das Kaufgeld, Vertragslose ohne), solange er danach darunter bleibt; kommt der Spieler erst zum Saisonwechsel, zählen nur die
 * Gehälter, die dann noch laufen. Über der Grenze darf er tauschen: das neue Gehalt passt in das, was er in dieser Saison schon abgegeben
 * und noch nicht wieder ausgegeben hat (auch der gekoppelte Abgang aus `ki-tausch.ts`, der vor dem Kauf gebucht wird). Wer verkaufen muss,
 * darf nur so tauschen. Die Ablöse eines Tauschs trägt das Kaufgeld oder der Verkaufserlös. Bis zum Mindestkader ist alles frei.
 * Steht hier statt in `ki-kredit-sperre.ts` (Import-Kreis).
 */
export function geldplanSperrtKauf(
  gameState: GameState,
  teamId: string,
  input: { fee: number; gehalt: number; gehaltZugesagt: number; kaderVorher: number; vertragslos: boolean; kommtZumWechsel?: boolean },
): boolean {
  if (!geldplanGilt(gameState) || input.kaderVorher < pflichtKaderFuer(gameState)) return false;
  // Im Startdraft (Saison 1) gilt der Draft-Plan.
  if (gameState.seasonState.leagueSetupStatus === "in_progress" || /(^|-)1$/.test(gameState.season.id)) return false;
  if (getTeamControlSettings(gameState, teamId)?.controlMode !== "ai") return false;
  const kaderMinimum = gameState.teams.find((t) => t.teamId === teamId)?.rosterMinTarget ?? 0;
  const plan = klubGeldplan(gameState, teamId);
  const billig = input.kaderVorher < kaderMinimum && input.gehalt <= platzPreisAusMarkt(gameState).billigSalary + 0.005;
  if (!plan.verkaufen.muss) {
    // Unter der Grenze gilt auch die Ablöse-Prüfung gegen das Kaufgeld, sonst kaufen reiche Klubs freier.
    const ueberKaufGeld = !input.vertragslos && input.fee > plan.kaufGeld + 0.05;
    if (billig) return ueberKaufGeld;
    const grenze = gehaltsGrenze(gameState, teamId, plan);
    const laufend = input.kommtZumWechsel ? gehaltssummeNaechsteSaison(gameState, teamId) : plan.gehaltJahr;
    if (laufend + input.gehaltZugesagt + input.gehalt <= grenze + 0.005) return ueberKaufGeld;
  }
  // Tausch: nur, was vorher abgegeben wurde.
  let gehaltFrei = 0;
  let erloesFrei = 0;
  for (const zug of gameState.transferHistory ?? []) {
    if (zug.seasonId !== gameState.season.id) continue;
    if (zug.transferType === "sell" && zug.fromTeamId === teamId) {
      gehaltFrei += zug.salary ?? 0;
      erloesFrei += zug.fee ?? 0;
    } else if (zug.transferType === "buy" && zug.toTeamId === teamId) {
      gehaltFrei -= zug.salary ?? 0;
      erloesFrei -= zug.fee ?? 0;
    }
  }
  if (input.gehaltZugesagt + input.gehalt > gehaltFrei + 0.005) return true;
  return !input.vertragslos && input.fee > Math.max(plan.kaufGeld, erloesFrei) + 0.05;
}

/** Die Gehaltsgrenze: feste Einnahmen plus Rücklagen-Raum minus Raten (Kaufsperre und Haltefrist rechnen dieselbe). */
function gehaltsGrenze(gameState: GameState, teamId: string, plan: KlubGeldplan): number {
  const ruecklagenRaum = Math.max(0, eigeneKasse(gameState, teamId) - GEHALTSMASSE.ruecklageSockel * plan.einnahmenJahr) * GEHALTSMASSE.ruecklageAnteil;
  return plan.einnahmenJahr * GEHALTSMASSE.quote + ruecklagenRaum - plan.ratenJahr;
}

/** Zahlt der Klub mehr Gehalt, als seine Grenze oder seine festen Einnahmen hergeben? (Haltefrist: dann darf er verkaufen.) */
export function gehaltUeberGrenze(gameState: GameState, teamId: string): boolean {
  if (!geldplanGilt(gameState)) return false;
  const plan = klubGeldplan(gameState, teamId);
  return plan.gehaltJahr > Math.min(gehaltsGrenze(gameState, teamId, plan), plan.einnahmenJahr) + 0.005;
}

/** Jahresgehälter, die der Klub trägt: in der laufenden Saison die heutigen, am Saisonende die der nächsten (in der dann gültigen Liga). */
function gehaltJahrFuer(gameState: GameState, teamId: string): number {
  if (isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return gehaltssummeNaechsteSaison(gameState, teamId);
  return rund(gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0));
}

/**
 * Auf- oder Abstieg, der feststeht, aber noch nicht gebucht ist (Saisonende vor dem Ligawechsel). Nach der Buchung stehen Liga, Gehälter und
 * Einnahmen schon richtig im Spielstand; dann wird nichts ein zweites Mal umgerechnet.
 */
function ausstehenderWechsel(gameState: GameState, teamId: string): "auf" | "ab" | null {
  if (!isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return null;
  if ((gameState.seasonState.leagueMovementLogs ?? []).some((l) => l.seasonId === gameState.season.id)) return null;
  const liga = getLeagueOf(gameState, teamId);
  const { aufstieg, abstieg } = aufAbErgebnis({
    liga: liga === "liga1" ? 1 : liga === "liga2" ? 2 : null,
    rank: gameState.seasonState.standings?.[teamId]?.rank ?? null,
    ligaGroesse: ligaGroesseFuer(gameState),
    teamId,
    playoff: playoffErgebnisFuer(gameState, gameState.season.id),
  });
  return aufstieg ? "auf" : abstieg ? "ab" : null;
}

/** Feste Einnahmen der nächsten Saison, in der Liga, in der man dann spielt. */
function einnahmenNaechsteSaison(gameState: GameState, teamId: string): number {
  const wechsel = ausstehenderWechsel(gameState, teamId);
  return wechsel ? festeEinnahmenIn(gameState, teamId, wechsel === "auf" ? "liga1" : "liga2") : festeEinnahmenNaechsteSaison(gameState, teamId);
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

  const einnahmenJahr = naechste ? einnahmenNaechsteSaison(gameState, teamId) : festeEinnahmenFuer(gameState, teamId);
  const einnahmen = einnahmenJahr * offen;
  const gehaltJahr = gehaltJahrFuer(gameState, teamId);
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

  const unsicher = istUnsicher(gameState, teamId);
  const ruecklage = Math.min(klubPlanReserveFuer(gameState, teamId), einnahmenJahr * GELDPLAN.ruecklageAnteil) * (unsicher ? GELDPLAN.ruecklageUnsicher : 1);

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
  // Der teuerste Wunsch, den der Klub-Plan aus der Kasse bezahlen will (`klub-plan.md`); verliehen wird nur, was danach bleibt.
  const wunsch = Math.max(0, ...(klubPlanVon(gameState, teamId)?.wuensche ?? []).filter((w) => w.weg === "kasse").map((w) => w.hoechstpreis));
  nimm("wunsch", wunsch, wunsch > 0 ? "großer Wunschspieler" : "kein Wunsch aus der Kasse");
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
  return lage.verzug ? "Kredit im Verzug" : lage.zuHoch ? "Schulden über der Grenze" : "Kasse und Einnahmen decken Gehälter und Raten nicht";
}

/** Aufgestiegen oder in Abstiegsgefahr: die Einnahmen sind weniger sicher, die Rücklage größer. */
function istUnsicher(gameState: GameState, teamId: string): boolean {
  const logs = gameState.seasonState.leagueMovementLogs ?? [];
  // Neue Protokolle stehen vorn.
  if (logs[0]?.promotedTeamIds?.includes(teamId)) return true;
  if (getLeagueOf(gameState, teamId) !== "liga1") return false;
  const rang = gameState.seasonState.standings?.[teamId]?.rank;
  return rang != null && rang > ligaGroesseFuer(gameState) * 0.75;
}
