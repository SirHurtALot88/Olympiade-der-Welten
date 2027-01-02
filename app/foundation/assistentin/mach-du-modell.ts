/**
 * „MACH DU“ (Chris, 02.01.): die Assistentin erledigt vor Spieltag 1 alles, was gerade offen ist (Vorstand, Sponsor, die Saisonstart-Wahlen
 * inklusive Kapitän und Training). Rein, ohne Schreibwege: hier steht nur, WAS sie tun würde; geschrieben wird über dieselben Wege wie von
 * Hand (`MachDu.tsx`). Alles bleibt danach änderbar; KI-Klubs und delegierte Bereiche kommen nicht vor.
 */
import { sponsorKarten } from "@/app/foundation/saison-woche/preseason/sponsor-karten";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { VorstandAktionEingabe } from "@/lib/finance/vorstand-aktion-typen";
import { BUDGET_VORSCHLAG, budgetGespraechSperre, lesBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { verhandlungstischGilt } from "@/lib/finance/verhandlungstisch";
import { sponsorWahlVorSpieltagEinsOffen } from "@/lib/foundation/game-flow-controller";
import {
  SAISONSTART_TITEL,
  SAISONSTART_WAHLEN,
  saisonstartEmpfehlung,
  saisonstartStand,
  type SaisonstartEmpfehlung,
} from "@/lib/foundation/saisonstart-wahlen";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import type { SponsorVertragsart } from "@/lib/sponsors/sponsor-topf-typen";

/** Fenster-Ereignis: oeffnet „Mach du“ von anderer Stelle (Dialog „Erst zum Vorstand“). */
export const MACH_DU_OEFFNEN = "oly:mach-du";

export type MachDuSchritt = { titel: string; kurz: string } & (
  | { art: "vorstand"; aktion: VorstandAktionEingabe }
  | { art: "sponsor"; offerId: string; vertragsart: SponsorVertragsart }
  | { art: "wahl"; empfehlung: SaisonstartEmpfehlung }
);

/** Selbst geführtes Menschen-Team, das den Bereich auch selbst entscheidet. */
function menschEntscheidet(gameState: GameState, teamId: string, bereich: "vorstand" | "sponsor"): boolean {
  const e = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return e?.controlMode === "manual" && !isBereichDelegiert(e, bereich);
}

const vorSpieltagEins = (gameState: GameState) => (gameState.season.currentMatchday ?? 1) <= 1;

export function machDuSchritte(gameState: GameState, teamId: string | null | undefined): MachDuSchritt[] {
  if (!teamId || !vorSpieltagEins(gameState) || !gameState.teams.some((t) => t.teamId === teamId)) return [];
  const schritte: MachDuSchritt[] = [];

  if (
    menschEntscheidet(gameState, teamId, "vorstand") &&
    !lesBudgetVereinbarung(gameState, teamId) &&
    !budgetGespraechSperre(gameState, teamId)
  ) {
    schritte.push({
      art: "vorstand",
      titel: "Vorstand",
      kurz: "Sein Vorschlag, ohne Nachverhandeln",
      aktion: verhandlungstischGilt(gameState) ? { aktion: "tisch_unterschreiben", punkte: {} } : { aktion: "budget_unterschreiben", wahl: BUDGET_VORSCHLAG },
    });
  }

  if (menschEntscheidet(gameState, teamId, "sponsor") && !getTeamSponsorContract(gameState, teamId) && sponsorWahlVorSpieltagEinsOffen(gameState, teamId)) {
    const { karten, tipp } = sponsorKarten(gameState, teamId);
    const karte = karten.find((k) => k.offerId === tipp?.offerId) ?? karten[0];
    if (karte) schritte.push({ art: "sponsor", titel: "Sponsor", kurz: karte.name, offerId: karte.offerId, vertragsart: tipp?.art ?? karte.vorschlag });
  }

  // Erst wenn ein Kader da ist; vor dem Draft gibt es nichts zu benennen. Wer selbst was entscheidet, prueft `saisonstartStand` je Bereich.
  if (gameState.rosters.some((r) => r.teamId === teamId)) {
    for (const art of [...SAISONSTART_WAHLEN.verein, ...SAISONSTART_WAHLEN.mannschaft]) {
      if (saisonstartStand(gameState, teamId, art, { kaderSteht: true }) !== "offen") continue;
      const empfehlung = saisonstartEmpfehlung(gameState, teamId, art);
      if (empfehlung) schritte.push({ art: "wahl", titel: SAISONSTART_TITEL[art], kurz: empfehlung.kurz, empfehlung });
    }
  }
  return schritte;
}

/**
 * Wochenseiten: deckt „Mach du“ oben schon ab, was der KI-Knopf unten täte? Dann steht dort keiner (Chris: nie zwei Knöpfe mit demselben Ziel).
 * Sonst (z. B. Vorstand delegiert) bleibt der untere Knopf.
 */
export function machDuDeckt(gameState: GameState, teamId: string, offen: ReadonlyArray<MachDuSchritt["art"]>): boolean {
  // Ist nichts offen, täte der untere Knopf nur, was „Weiter“ oben tut.
  const arten = new Set(machDuSchritte(gameState, teamId).map((s) => s.art));
  return offen.every((art) => arten.has(art));
}
