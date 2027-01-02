/**
 * SOMMER_GELD, Teil 2 (Chris 27.12., Konzept Abschnitt 5 „Vorstandsgespräch in Woche 4“).
 *
 * Beim Saisonwechsel fällt der Vorstand für jedes Menschen-Team mit Sommergeld ein Urteil: Er legt etwas drauf, es bleibt so, oder
 * es muss gespart werden. Nichts davon wirkt rückwärts: er ändert nur, was ab jetzt noch frei ist, nie unter null, ohne
 * Geldstrafe und ohne Zwangsverkauf, und nur bis zum Winter. Zusagen werden am Deadline Day geprüft und wirken aufs Vertrauen.
 */
import type { GameState, SommerUrteil, SommerUrteilAntwort } from "@/lib/data/olyDataTypes";
import { sommerUrteilVon, vorDemWinter } from "@/lib/finance/sommer-urteil-lesen";
import { vorstandZielRang } from "@/lib/finance/vorstand-budget-gespraech";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { menschEntscheidet } from "@/lib/market/abschluss-bestaetigung";
import { sommerGeldAktivFuer } from "@/lib/resolve/sommer-geld";
import { getTeamApronSalaryBase, resolveSeasonApronLinesForTeam } from "@/lib/season/apron-service";

const r2 = (wert: number) => Math.round(wert * 100) / 100;
/** Auf halbe C abgerundet. */
const halb = (wert: number) => Math.floor(Math.max(0, wert) * 2) / 2;
/** Gehälter deutlich über dem, was die Liga trägt. */
const DEUTLICH_UEBER = 1.05;
const MEHR_MINDESTENS = 2;

export const ANTWORTEN_JE_URTEIL: Record<SommerUrteil["urteil"], readonly SommerUrteilAntwort[]> = {
  drauf: ["nehmen", "gehalt", "liegen"],
  bleibt: ["passt", "mehr"],
  sparen: ["zusagen", "verhandeln", "ablehnen"],
};

type Wirkung = Pick<SommerUrteil, "transferDelta" | "gehaltDelta">;

/** Was eine Antwort am Budget ändert; `null` = was ohne Antwort gilt. */
function wirkung(urteil: SommerUrteil["urteil"], antwort: SommerUrteilAntwort | null, basis: number, betrag: number): Wirkung {
  const nur = (transferDelta: number, gehaltDelta = 0): Wirkung => ({ transferDelta: r2(transferDelta), gehaltDelta: r2(gehaltDelta) });
  if (urteil === "drauf") return antwort === "gehalt" ? nur(0, betrag) : antwort === "liegen" ? nur(0) : nur(betrag);
  if (urteil === "bleibt") return antwort === "mehr" ? nur(betrag) : nur(0);
  // Sparen: mit Zusage bleibt alles, verhandelt zwei Drittel, abgelehnt ein Drittel. Ohne Antwort ist es wie abgelehnt.
  if (antwort === "zusagen") return nur(0);
  if (antwort === "verhandeln") return nur(-basis / 3);
  return nur((-2 * basis) / 3);
}

/** Das Urteil selbst, aus dem Stand zum Saisonwechsel. Rein. */
export function sommerUrteilFuer(gameState: GameState, teamId: string): SommerUrteil {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const reserve = stand.kaderpflicht.notruecklage;
  const basis = stand.investition.frei - (stand.investition.kredit?.frei ?? 0);
  const gehalt = getTeamApronSalaryBase(gameState, teamId);
  const linie = resolveSeasonApronLinesForTeam(gameState, teamId).line1;
  const ueber = linie > 0 ? Math.max(0, gehalt - linie) : 0;
  const ueberschuss = kasse - reserve - basis;
  const sparen = kasse < reserve / 2 || (linie > 0 && gehalt > linie * DEUTLICH_UEBER);
  const drauf = !sparen && ueberschuss >= Math.max(1, reserve) && halb(Math.min(ueberschuss, Math.max(1, 0.25 * basis))) >= 0.5;
  const art: SommerUrteil["urteil"] = sparen ? "sparen" : drauf ? "drauf" : "bleibt";
  const zielRang = vorstandZielRang(gameState, teamId) ?? 10;
  const mehr = halb(Math.min(ueberschuss, Math.max(1, (drauf ? 0.25 : 0.2) * basis)));
  // „Mehr erbitten“ nur, wenn es sich lohnt und es noch ein höheres Ziel gibt: kein Versprechen für Kleingeld.
  const betrag = sparen ? Math.max(0.5, halb(ueber > 0 ? ueber : 0.05 * gehalt)) : drauf ? mehr : mehr >= MEHR_MINDESTENS && zielRang > 1 ? mehr : 0;
  return {
    seasonId: gameState.season.id,
    urteil: art,
    antwort: null,
    basis: r2(basis),
    kasse: r2(kasse),
    reserve: r2(reserve),
    gehalt: r2(gehalt),
    linie: r2(linie),
    betrag: r2(betrag),
    zielRang: Math.max(1, zielRang - 2),
    angelegtAm: new Date().toISOString(),
    ...wirkung(art, null, basis, betrag),
  };
}

function schreibe(gameState: GameState, teamId: string, urteil: SommerUrteil): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, sommerUrteile: { ...(gameState.seasonState.sommerUrteile ?? {}), [teamId]: urteil } } };
}

/** Saisonwechsel: jedes Menschen-Team, das im Sommer einen Topf hatte, bekommt das Urteil der neuen Saison. Rein und idempotent. */
export function stelleSommerUrteile(gameState: GameState): GameState {
  if (!sommerGeldAktivFuer(gameState)) return gameState;
  return gameState.teams.reduce((stand, team) => {
    const topf = stand.seasonState.sommerGeldToepfe?.[team.teamId];
    if (!topf || topf.seasonId === stand.season.id || !menschEntscheidet(stand, team.teamId) || sommerUrteilVon(stand, team.teamId)) return stand;
    return schreibe(stand, team.teamId, sommerUrteilFuer(stand, team.teamId));
  }, gameState);
}

export type SommerAntwortErgebnis = { ok: boolean; reason: string | null; meldung: string; gameState: GameState };

export function beantworteSommerUrteil(gameState: GameState, teamId: string, antwort: string): SommerAntwortErgebnis {
  const nein = (reason: string, meldung: string): SommerAntwortErgebnis => ({ ok: false, reason, meldung, gameState });
  const urteil = sommerUrteilVon(gameState, teamId);
  if (!urteil) return nein("kein_urteil", "Gerade steht kein Urteil an.");
  if (urteil.antwort) return nein("schon_beantwortet", "Ihr habt das schon besprochen.");
  if (!vorDemWinter(gameState)) return nein("zu_spaet", "Darüber ist die Zeit hinweggegangen.");
  if (!ANTWORTEN_JE_URTEIL[urteil.urteil].includes(antwort as SommerUrteilAntwort)) return nein("unbekannte_antwort", "Diese Antwort gibt es hier nicht.");
  const wahl = antwort as SommerUrteilAntwort;
  if (wahl === "mehr" && urteil.betrag < 0.5) return nein("kein_spielraum", "Dafür ist gerade kein Geld da.");
  const neu: SommerUrteil = { ...urteil, antwort: wahl, ...wirkung(urteil.urteil, wahl, urteil.basis, urteil.betrag), ...(wahl === "zusagen" ? { erfuellt: null } : {}) };
  return { ok: true, reason: null, meldung: "Abgemacht.", gameState: schreibe(gameState, teamId, neu) };
}

/** Deadline Day (Ende Preseason Woche 3): wurde die Gehaltszusage gehalten? Wer auf „sparen“ nie geantwortet hat, hat abgelehnt. Rein und idempotent. */
export function pruefeSommerZusagen(gameState: GameState): GameState {
  return gameState.teams.reduce((stand, team) => {
    const urteil = sommerUrteilVon(stand, team.teamId);
    if (urteil && urteil.urteil === "sparen" && !urteil.antwort) return schreibe(stand, team.teamId, { ...urteil, antwort: "ablehnen" });
    if (!urteil || urteil.antwort !== "zusagen" || urteil.erfuellt != null) return stand;
    const erfuellt = getTeamApronSalaryBase(stand, team.teamId) <= urteil.gehalt - urteil.betrag + 0.01;
    return schreibe(stand, team.teamId, { ...urteil, erfuellt });
  }, gameState);
}

export type SommerOption = { antwort: SommerUrteilAntwort; titel: string; satz: string; frei: number; moeglich: boolean };

const c = (wert: number) => `${(Math.round(wert * 10) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;

/** Die Karten im Gespräch. `frei` ist dieselbe Zahl, die nach der Antwort gebucht gilt. */
export function sommerOptionen(gameState: GameState, teamId: string): SommerOption[] {
  const urteil = sommerUrteilVon(gameState, teamId);
  if (!urteil) return [];
  const texte: Record<SommerUrteilAntwort, [string, string]> = {
    nehmen: ["Nehmen", `${c(urteil.betrag)} mehr für Einkäufe`],
    gehalt: ["Ins Gehalt legen", `${c(urteil.betrag)} mehr Gehaltsbudget`],
    liegen: ["Liegen lassen", "Das Geld bleibt auf dem Konto"],
    passt: ["Passt so", "Ohne Versprechen"],
    mehr: ["Mehr erbitten", urteil.betrag >= 0.5 ? `Platz ${urteil.zielRang} versprechen, dafür mehr Geld` : "Dafür ist gerade nicht genug übrig"],
    zusagen: ["Zusagen", `Gehälter bis Deadline Day um ${c(urteil.betrag)} senken`],
    verhandeln: ["Verhandeln", `Platz ${urteil.zielRang} versprechen, dafür Aufschub`],
    ablehnen: ["Ablehnen", "Ohne Zusage, sein Vertrauen sinkt etwas"],
  };
  return ANTWORTEN_JE_URTEIL[urteil.urteil].map((antwort) => {
    const probe = schreibe(gameState, teamId, { ...urteil, antwort, ...wirkung(urteil.urteil, antwort, urteil.basis, urteil.betrag) });
    return {
      antwort,
      titel: texte[antwort][0],
      satz: texte[antwort][1],
      frei: berechneVorstandBudgetStand(probe, teamId).investition.frei,
      moeglich: !(antwort === "mehr" && urteil.betrag < 0.5),
    };
  });
}
