/**
 * SAISON_KREDIT (22.12., Stempel `saisonKredit`, Doku `docs/regeln/saison-kredit.md`, Chris 22.12.: „team schaut forecast sagt -15 dann würde ich mich auch
 * lieber über die -15 abdecken statt jeden ST nen neuen kredit zu nehmen“).
 *
 * KEINE ZWEITE PROGNOSE: die Vorschau ist die der Finanzseite (`buildFinanzSeiteModell`: Kasse, erwartete Spieltag-Buchungen mit Gehalt, TV-Geld, Sponsor,
 * Gebaeude und Kreditraten, dann die Saisonabrechnung aus der GuV). Hier wird nur der tiefste Stand ab heute gelesen und daraus EIN Kredit gerechnet.
 *
 * KI-Teams nehmen ihn selbst (`sichereKiZahlungsfaehigkeit`: NACH dem Kauffenster und nach jedem gebuchten Spieltag), höchstens EINEN je Saison, mit Stempel
 * `geldverleiher` beim günstigsten Geber (Bank oder Klub). Läuft die
 * Kasse trotzdem ins Minus (jetzt oder nach dem nächsten Spieltag), wird derselbe Kredit erhöht (`stockeSaisonKreditAuf`), nie ein zweiter aufgenommen.
 * Menschen bekommen nichts automatisch, sie sehen die Warnung mit dem Vorschlag (`saisonKreditVorschlag`).
 */
import { klubGeldplanAktivFuer } from "@/lib/resolve/klub-geldplan";
import { ZINSEN, ZINSEN_GELDPLAN } from "@/lib/finance/zinsen";
import { leitzinsFuer } from "@/lib/finance/zinsen-stand";
import { gemerkt, mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { kiAbrechnungAmSaisonende, ratenFuerDeckel, schuldenLage, SCHULDEN_VERKAUF } from "@/lib/ai/schulden-lage";
import type { GameState, LoanRecord } from "@/lib/data/olyDataTypes";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { buildFinanzSeiteModell, type FinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { computeLoanTerms, SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE, saisonKreditBetragFuer } from "@/lib/finance/kredit-konditionen-rein";
import { buildLoanOffers, getTeamAnnualLoanInstallment, originateLoan, stockeSaisonKreditAuf } from "@/lib/finance/loan-service";
import { tiefAbHeute } from "@/lib/finance/saison-kredit-tief";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { mitGmBericht } from "@/lib/foundation/gm-bericht";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { geldverleiherAktivFuer } from "@/lib/resolve/geldverleiher";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";

/** Laufzeiten, die in Frage kommen: die kuerzeste, deren Jahresrate hoechstens diesen Anteil der Planeinnahmen belegt, sonst die laengste. `@stellschraube` */
export const SAISON_KREDIT_LAUFZEITEN = [4, 6, 8, 10] as const;
/** SCHULDEN_VERKAUF: kleine Kredite duerfen kurz laufen, das spart Zinsen. */
const LAUFZEITEN_NACH_GROESSE = [1, 2, 3, 4, 5] as const;
const laufzeitenFuer = (gameState: GameState, teamId: string): readonly number[] =>
  kiAbrechnungAmSaisonende(gameState, teamId) ? LAUFZEITEN_NACH_GROESSE : SAISON_KREDIT_LAUFZEITEN;
export const SAISON_KREDIT_RATEN_ANTEIL = 0.1;
/** So oft wird nachgerechnet, weil die Raten des neuen Kredits selbst die Vorschau druecken. */
const NACHRECHNEN_MAX = 4;

export type KassenPrognose = {
  kasse: number;
  /** Tiefster vorausgesagter Stand von heute bis nach der Saisonabrechnung (C). */
  tief: number;
  /** Stand nach dem naechsten noch offenen Spieltag; `null` ohne offenen Spieltag. */
  naechster: number | null;
  /** Stand nach der Saisonabrechnung (C). */
  ende?: number;
};

export function kassenPrognoseAusModell(modell: FinanzSeiteModell): KassenPrognose {
  const naechster = modell.verlauf.find((punkt) => punkt.art === "spieltag" && !punkt.gebucht)?.kasse ?? null;
  return { kasse: modell.kasse, tief: tiefAbHeute(modell), naechster, ende: modell.prognoseEnde };
}

export function kassenPrognose(gameState: GameState, teamId: string): KassenPrognose {
  return gemerkt(`kassenprognose:${teamId}`, gameState, () => kassenPrognoseAusModell(buildFinanzSeiteModell(gameState, teamId, buildFinancesViewModel(gameState, teamId))));
}

/** Die in dieser Saison aufgenommenen Saison-Kredite eines Teams. */
export function saisonKrediteDerSaison(gameState: GameState, teamId: string): LoanRecord[] {
  return (gameState.seasonState.loans ?? []).filter(
    (loan) => loan.borrowerTeamId === teamId && loan.zweck === "saison" && loan.originatedSeasonId === gameState.season.id,
  );
}

/** Die kürzeste Saison-Kredit-Laufzeit, deren Jahresrate der Klub tragen kann. */
export function laufzeitFuer(gameState: GameState, teamId: string, betrag: number): number {
  const einnahmen = erwarteteEinnahmenFuer(gameState, teamId);
  const finances = gameState.teamIdentities.find((entry) => entry.teamId === teamId)?.finances ?? 5;
  // Stempel `zinsen`: bei teurem Geld darf die Rate mehr belegen (kuerzer), bei billigem weniger (laenger).
  const leitzins = leitzinsFuer(gameState);
  const anteil = SAISON_KREDIT_RATEN_ANTEIL * (leitzins == null ? 1 : leitzins / (klubGeldplanAktivFuer(gameState) ? ZINSEN_GELDPLAN : ZINSEN).leitzinsStart);
  const passt = laufzeitenFuer(gameState, teamId).find(
    (termSeasons) => computeLoanTerms({ principal: betrag, termSeasons, finances, leitzins, halbiert: klubGeldplanAktivFuer(gameState) }).installmentPerSeason <= einnahmen * anteil,
  );
  return passt ?? SAISON_KREDIT_LAUFZEITEN[SAISON_KREDIT_LAUFZEITEN.length - 1]!;
}

export type SaisonKreditVorschlag = {
  /** Ganze C. */
  betrag: number;
  laufzeit: number;
  /** Tiefster Stand ohne den Kredit (negativ). */
  tief: number;
  /** Tiefster Stand mit dem Kredit (seine Raten eingerechnet). */
  tiefDanach: number;
};

/** Der eine Kredit, der die Vorschau bis Saisonende deckt. `null`, wenn die Regel nicht gilt oder die Vorschau nicht ins Minus zeigt. */
export function saisonKreditVorschlag(gameState: GameState, teamId: string, prognose?: KassenPrognose): SaisonKreditVorschlag | null {
  if (!saisonKreditAktivFuer(gameState)) return null;
  const vorher = prognose ?? kassenPrognose(gameState, teamId);
  let betrag = saisonKreditBetragFuer(-vorher.tief);
  if (betrag <= 0) return null;
  const laufzeit = laufzeitFuer(gameState, teamId, betrag);
  let tiefDanach = vorher.tief;
  for (let i = 0; i < NACHRECHNEN_MAX; i += 1) {
    const probe = originateLoan(gameState, { borrowerTeamId: teamId, principal: betrag, termSeasons: laufzeit }, { execute: true, saison: true });
    if (!probe.ok) break;
    tiefDanach = kassenPrognose(probe.gameState, teamId).tief;
    if (tiefDanach >= -0.049) break;
    betrag += saisonKreditBetragFuer(-tiefDanach);
  }
  return { betrag, laufzeit, tief: vorher.tief, tiefDanach };
}

/** Der Saison-Kredit dieser Saison, der noch läuft (den erhöht die KI, statt einen zweiten zu nehmen). */
export function laufenderSaisonKredit(gameState: GameState, teamId: string): LoanRecord | null {
  return saisonKrediteDerSaison(gameState, teamId).find((loan) => loan.status !== "paid") ?? null;
}

/**
 * Braucht ein Team JETZT Geld? Ohne Saison-Kredit dieser Saison: sobald die Vorschau ins Minus zeigt. Mit einem: nur, wenn die Kasse jetzt oder nach dem
 * nächsten Spieltag wirklich im Minus stünde oder kein Spieltag mehr offen ist (dann wird er erhöht; eine bloß schlechtere Prognose löst nichts aus).
 */
export function saisonKreditFaellig(gameState: GameState, teamId: string, prognose: KassenPrognose): boolean {
  if (prognose.tief >= -0.049) return false;
  // Ohne offenen Spieltag bleibt nur noch die Saisonabrechnung: jetzt oder nie.
  if (saisonKrediteDerSaison(gameState, teamId).length === 0 || prognose.naechster == null) return true;
  return prognose.kasse < -0.049 || prognose.naechster < -0.049;
}

/** Kann das Team die Raten aus seinen festen Einnahmen tragen? Ohne Planeinnahmen gibt es keine Bezugsgröße. */
function ratenTragbar(gameState: GameState, teamId: string): boolean {
  const einnahmen = erwarteteEinnahmenFuer(gameState, teamId);
  const rate = ratenFuerDeckel(gameState, teamId, getTeamAnnualLoanInstallment(gameState, teamId));
  return einnahmen <= 0 || rate <= einnahmen * SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE + 1e-9;
}

/** Den laufenden Saison-Kredit so weit erhöhen, dass die Vorschau wieder deckt, höchstens bis die Raten noch tragbar sind. */
function erhoeheSaisonKredit(gameState: GameState, loan: LoanRecord, prognose: KassenPrognose): { gameState: GameState; betrag: number; loan: LoanRecord } | null {
  let stand = gameState;
  let betrag = 0;
  let fehlt = saisonKreditBetragFuer(-prognose.tief);
  let neu = loan;
  for (let i = 0; i < NACHRECHNEN_MAX && fehlt > 0; i += 1) {
    let plus = fehlt;
    let schritt = stockeSaisonKreditAuf(stand, loan.loanId, plus);
    // Über der Grenze: so viele ganze C weniger, bis die Raten wieder tragbar sind.
    while (schritt.ok && !ratenTragbar(schritt.gameState, loan.borrowerTeamId) && plus > 1) {
      plus -= 1;
      schritt = stockeSaisonKreditAuf(stand, loan.loanId, plus);
    }
    if (!schritt.ok || !schritt.loan || !ratenTragbar(schritt.gameState, loan.borrowerTeamId)) break;
    stand = schritt.gameState;
    neu = schritt.loan;
    betrag += plus;
    const tief = kassenPrognose(stand, loan.borrowerTeamId).tief;
    fehlt = tief >= -0.049 ? 0 : saisonKreditBetragFuer(-tief);
  }
  return betrag > 0 ? { gameState: stand, betrag, loan: neu } : null;
}

/**
 * GELDVERLEIHER (Stempel `geldverleiher`): auch der Saison-Kredit vergleicht. Die Angebote wie auf der Finanzseite, günstigstes zuerst; ein Klub zählt nur, wenn
 * er den ganzen Betrag im Rahmen des Nehmers leiht und ein KI-Geber danach selbst nicht ins Minus läuft. Ein Mensch ist nur dabei, wenn er Kredit-Budget
 * freigegeben hat (`buildLoanOffers`). Ohne die Regel nur die Bank.
 */
function nimmGuenstigstenKredit(
  gameState: GameState,
  teamId: string,
  betrag: number,
  laufzeit: number,
): ReturnType<typeof originateLoan> {
  if (geldverleiherAktivFuer(gameState)) {
    for (const angebot of buildLoanOffers(gameState, teamId, betrag, laufzeit, { saison: true })) {
      if (angebot.lenderType === "bank") break;
      if (angebot.maxAmount < betrag) continue;
      const geber = angebot.lenderTeamId!;
      const kredit = originateLoan(gameState, { borrowerTeamId: teamId, principal: betrag, termSeasons: laufzeit, lenderType: "team", lenderTeamId: geber }, { execute: true, saison: true });
      if (!kredit.ok) continue;
      if (getTeamControlSettings(gameState, geber)?.controlMode === "ai" && kassenPrognose(kredit.gameState, geber).tief < -0.049) continue;
      return kredit;
    }
  }
  return originateLoan(gameState, { borrowerTeamId: teamId, principal: betrag, termSeasons: laufzeit }, { execute: true, saison: true });
}

/** Der vorgeschlagene Kredit, höchstens so hoch, dass alle Raten tragbar bleiben: erst die längste Laufzeit, dann weniger Betrag. */
function nimmTragbarenSaisonKredit(gameState: GameState, teamId: string, vorschlag: SaisonKreditVorschlag): { gameState: GameState; betrag: number; laufzeit: number } | null {
  const laengste = SAISON_KREDIT_LAUFZEITEN[SAISON_KREDIT_LAUFZEITEN.length - 1]!;
  // SCHULDEN_VERKAUF: Laufzeit nach Groesse -- Stufe fuer Stufe laenger, nicht gleich auf die laengste.
  const stufen = kiAbrechnungAmSaisonende(gameState, teamId)
    ? laufzeitenFuer(gameState, teamId).filter((l) => l >= vorschlag.laufzeit)
    : vorschlag.laufzeit === laengste ? [laengste] : [vorschlag.laufzeit, laengste];
  for (const laufzeit of stufen) {
    for (let betrag = vorschlag.betrag; betrag >= 1; betrag -= 1) {
      const kredit = nimmGuenstigstenKredit(gameState, teamId, betrag, laufzeit);
      if (!kredit.ok) break;
      if (ratenTragbar(kredit.gameState, teamId)) return { gameState: kredit.gameState, betrag, laufzeit };
      // Erst die längere Laufzeit versuchen, bevor am Betrag gekürzt wird.
      if (laufzeit !== laengste) break;
    }
  }
  return null;
}

/** SCHULDEN_VERKAUF: ein eigener Kredit statt Aufstockung, ueber den Bedarf der Vorschau plus Puffer, hoechstens was der Schuldentopf hergibt. */
function mitPuffer(gameState: GameState, teamId: string, vorschlag: SaisonKreditVorschlag): SaisonKreditVorschlag | null {
  const lage = schuldenLage(gameState, teamId);
  const luft = lage.einnahmen > 0 ? Math.floor(lage.einnahmen * SCHULDEN_VERKAUF.topfGrenze - lage.schuld) : Number.POSITIVE_INFINITY;
  const betrag = Math.min(luft, Math.ceil(vorschlag.betrag * (1 + SCHULDEN_VERKAUF.puffer)));
  return betrag >= 1 ? { ...vorschlag, betrag, laufzeit: laufzeitFuer(gameState, teamId, betrag) } : null;
}

export type SaisonKreditAufnahme = { teamId: string; betrag: number; laufzeit: number; tief: number };

/**
 * Jedes KI-Team, dessen Vorschau ins Minus zeigt, nimmt seinen Saison-Kredit (Bank) bzw. erhöht ihn. Menschen nie. Ohne Regel oder im Startdraft
 * dieselbe Referenz.
 */
export function sichereKiZahlungsfaehigkeit(gameState: GameState): { gameState: GameState; kredite: SaisonKreditAufnahme[] } {
  // Rechen-Merker: je Stand dieselbe Kassen-Vorschau und dieselben Gehaltssummen nur einmal (jeder Kredit erzeugt einen neuen Stand).
  return mitRechenMerker(() => rechneZahlungsfaehigkeit(gameState));
}

function meldeGmKredit(gameState: GameState, teamId: string, betrag: number, laufzeit: number): GameState {
  return mitGmBericht(gameState, {
    teamId,
    art: "kredit",
    schluessel: `${saisonKrediteDerSaison(gameState, teamId).length}:${betrag}`,
    titel: "Dein GM hat einen Kredit aufgenommen",
    text: `${betrag} C auf ${laufzeit} Saisons, damit die Kasse bis Saisonende reicht.`,
  });
}

function rechneZahlungsfaehigkeit(gameState: GameState): { gameState: GameState; kredite: SaisonKreditAufnahme[] } {
  const kredite: SaisonKreditAufnahme[] = [];
  if (!saisonKreditAktivFuer(gameState) || gameState.seasonState.leagueSetupStatus === "in_progress") return { gameState, kredite };
  let stand = gameState;
  for (const team of gameState.teams) {
    const kontrolle = getTeamControlSettings(stand, team.teamId);
    // 31.12.: wer Verträge und Käufe abgegeben hat, dem sichert der GM die Kasse wie einem KI-Klub.
    const abgegeben = isBereichDelegiert(kontrolle, "transfers");
    if (kontrolle?.controlMode !== "ai" && !abgegeben) continue;
    const prognose = kassenPrognose(stand, team.teamId);
    if (!saisonKreditFaellig(stand, team.teamId, prognose)) continue;
    const laufende = saisonKrediteDerSaison(stand, team.teamId).filter((loan) => loan.status !== "paid");
    const eigene = kiAbrechnungAmSaisonende(stand, team.teamId);
    if (laufende.length > 0 && !eigene) {
      let erhoeht: ReturnType<typeof erhoeheSaisonKredit> = null;
      for (const laufend of laufende) {
        erhoeht = erhoeheSaisonKredit(stand, laufend, prognose);
        if (erhoeht) break;
      }
      if (erhoeht) {
        stand = erhoeht.gameState;
        if (abgegeben) stand = meldeGmKredit(stand, team.teamId, erhoeht.betrag, erhoeht.loan.seasonsRemaining);
        kredite.push({ teamId: team.teamId, betrag: erhoeht.betrag, laufzeit: erhoeht.loan.seasonsRemaining, tief: prognose.tief });
        continue;
      }
      // Kann der Klub, der geliehen hat, nicht aufstocken, kommt der Rest als zweiter Teil vom günstigsten Angebot.
      if (laufende.some((loan) => loan.lenderType === "bank")) continue;
    }
    let vorschlag = saisonKreditVorschlag(stand, team.teamId, prognose);
    if (vorschlag && eigene) vorschlag = mitPuffer(stand, team.teamId, vorschlag);
    if (!vorschlag) continue;
    const kredit = nimmTragbarenSaisonKredit(stand, team.teamId, vorschlag);
    if (!kredit) continue;
    stand = kredit.gameState;
    if (abgegeben) stand = meldeGmKredit(stand, team.teamId, kredit.betrag, kredit.laufzeit);
    kredite.push({ teamId: team.teamId, betrag: kredit.betrag, laufzeit: kredit.laufzeit, tief: vorschlag.tief });
  }
  return { gameState: stand, kredite };
}
