/**
 * KI VERLAENGERT MIT MASS (28.12., Stempel `kiVertragsMass`, Doku `docs/regeln/vertrags-mitte.md`).
 *
 * Beim Verlaengern zaehlt fuer einen KI-Klub die ganze Gehaltssumme der naechsten Saison gegen seine festen Einnahmen, nicht nur der eine
 * Spieler. Keine harte Kappe: Ruecklagen duerfen voruebergehend drueber tragen, Wichtige bekommen etwas mehr Raum, und ein kleiner Kader
 * verlaengert Auslaufende immer. Zahlen sind Vorschlaege.
 * Geliehenes Geld zaehlt nicht als Ruecklage, nach einem Abstieg zaehlen die Einnahmen der neuen Liga, im Minus bleiben nur die Wichtigen.
 */
import { istInSchuldenNot } from "@/lib/ai/schulden-lage";
import { abstiegsKlauselFuer } from "@/lib/resolve/abstiegs-klausel";
import { klubPlanZeileFuer } from "@/lib/ai/klub-plan-lesen";
import { bewegungSteht, hatAbstiegsKlausel, ligaGehaltVon, ligaLage, neuesLigaGehalt, type Liga } from "@/lib/contracts/abstiegs-klausel";
import { abstiegsLage } from "@/lib/contracts/abstiegs-wagnis";
import { VERTRAGS_MITTE } from "@/lib/contracts/vertrags-mitte-zahlen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getLeagueOf } from "@/lib/season/league-split";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { kasseVorSpieltagsbuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { gehaltZuTeuer, istKlamm } from "@/lib/ai/gehalts-falle";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { getTeamAnnualLoanInstallment } from "@/lib/finance/loan-service";
import { klubGeldplanAktivFuer } from "@/lib/resolve/klub-geldplan";

export const GEHALTSMASSE = {
  /** Grenze als Vielfaches der festen Einnahmen. */
  quote: 1.0,
  /** Zusaetzlicher Raum fuer die wichtigsten Spieler. */
  wichtigZuschlag: 0.1,
  /** Kasse ueber diesem Anteil der festen Einnahmen ist Ruecklage ... */
  ruecklageSockel: 0.5,
  /** ... und traegt so viel davon als Ueberhang. */
  ruecklageAnteil: 0.5,
  /** So viele Spieler hat ein Klub mindestens: bis dahin wird immer verlaengert; fehlende Plaetze kosten Anteil x Durchschnittsgehalt. */
  kaderMin: 12,
  fuellAnteil: 0.5,
} as const;

/** Wer zuerst Geld bekommt: die Wertvollsten im Kader (nach Marktwert) und wen der Klub-Plan halten will. */
export function istWichtig(gameState: GameState, teamId: string, playerId: string, rang?: number): boolean {
  const urteil = klubPlanZeileFuer(gameState, teamId, playerId)?.urteil;
  if (urteil === "verlaengern" || urteil === "halten") return true;
  return (rang ?? rangNachMarktwert(gameState, teamId, playerId)) <= VERTRAGS_MITTE.STERN_RANG;
}

function rangNachMarktwert(gameState: GameState, teamId: string, playerId: string): number {
  const wert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? p.displayMarketValue ?? 0] as const));
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .sort((a, b) => (wert.get(b.playerId) ?? 0) - (wert.get(a.playerId) ?? 0) || (a.playerId < b.playerId ? -1 : 1));
  const i = kader.findIndex((r) => r.playerId === playerId);
  return i < 0 ? 99 : i + 1;
}

/** Kasse ohne geliehenes Geld: offene Kredite sind kein Spielraum. */
export function eigeneKasse(gameState: GameState, teamId: string): number {
  const kasse = kasseVorSpieltagsbuchungen(gameState, teamId, gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0);
  const offen = (gameState.seasonState.loans ?? [])
    .filter((l) => l.borrowerTeamId === teamId && l.status === "active")
    .reduce((summe, l) => summe + l.principalOutstanding, 0);
  return kasse - offen;
}

/**
 * Feste Einnahmen, mit denen der Klub naechste Saison rechnet. Am Saisonende steht nach einem Abstieg noch der alte Sponsorvertrag im Stand:
 * dann gilt hoechstens, was ein Klub in der neuen Liga ueblicherweise (Median) bekommt.
 */
export function festeEinnahmenNaechsteSaison(gameState: GameState, teamId: string): number {
  const eigene = festeEinnahmenFuer(gameState, teamId);
  const log = (gameState.seasonState.leagueMovementLogs ?? []).find((l) => l.seasonId === gameState.season.id);
  if (!log?.relegatedTeamIds.includes(teamId)) return eigene;
  const liga = getLeagueOf(gameState, teamId);
  const andere = gameState.teams
    .filter((t) => getLeagueOf(gameState, t.teamId) === liga && !log.relegatedTeamIds.includes(t.teamId))
    .map((t) => festeEinnahmenFuer(gameState, t.teamId));
  return Math.min(eigene, median(andere) ?? Infinity);
}

/** Womit ein Klub rechnet, falls er die Liga wechselt: im Abstiegsfall hoechstens, im Aufstiegsfall den Median der neuen Liga. */
export function festeEinnahmenIn(gameState: GameState, teamId: string, liga: Liga): number {
  const eigene = festeEinnahmenFuer(gameState, teamId);
  const andere = median(gameState.teams.filter((t) => getLeagueOf(gameState, t.teamId) === liga).map((t) => festeEinnahmenFuer(gameState, t.teamId)));
  if (andere == null) return eigene;
  if (liga === "liga2") return Math.min(eigene, andere);
  // Aufsteiger vorsichtig: sie bekommen TV-Geld wie das Tabellenende, also das untere Drittel der Liga statt des Medians.
  const werte = gameState.teams.filter((t) => getLeagueOf(gameState, t.teamId) === liga).map((t) => festeEinnahmenFuer(gameState, t.teamId)).sort((a, b) => a - b);
  return Math.max(eigene, werte[Math.floor(werte.length / 3)] ?? andere);
}

function median(werte: number[]): number | null {
  if (werte.length === 0) return null;
  const s = [...werte].sort((a, b) => a - b);
  const mitte = Math.floor(s.length / 2);
  return s.length % 2 ? s[mitte]! : (s[mitte - 1]! + s[mitte]!) / 2;
}

/** Geht die Gehaltssumme der naechsten Saison mit diesem neuen Gehalt ueber das, was sich der Klub leisten kann? Rein. */
export function sprengtEinnahmen(
  gameState: GameState,
  input: { teamId: string; playerId: string; neuesGehalt: number; wichtig: boolean },
): boolean {
  // KLUB_GELDPLAN: wer verkaufen muss (Schuldendeckel, Dauerlast), erhoeht kein Gehalt.
  if (istInSchuldenNot(gameState, input.teamId)) {
    const alt = gameState.rosters.find((r) => r.teamId === input.teamId && r.playerId === input.playerId)?.salary ?? 0;
    if (input.neuesGehalt > alt + 0.005) return true;
  }
  // GEHALTSFALLE: ein klammer Klub verlaengert keinen ueberteuerten Vertrag, auch nicht zu gesenktem Gehalt. Am Mindestkader bleibt er.
  if (istKlamm(gameState, input.teamId)) {
    const eigene = gameState.rosters.filter((r) => r.teamId === input.teamId);
    const dieser = eigene.find((r) => r.playerId === input.playerId);
    const amMindestkader = eigene.length <= GEHALTSMASSE.kaderMin && (dieser?.contractLength ?? 0) <= 1;
    const mw = marktwertFuer(gameState, gameState.players.find((p) => p.id === input.playerId));
    if (!amMindestkader && gehaltZuTeuer(gameState, input.teamId, input.neuesGehalt, mw)) return true;
  }
  if (kiVertragsMassFuer(gameState) !== "neu") return false;
  const kader = gameState.rosters.filter((r) => r.teamId === input.teamId);
  const vertrag = kader.find((r) => r.playerId === input.playerId);
  // Am Mindestkader wird ein auslaufender Vertrag immer verlaengert; vorzeitig verlaengern ist dort nicht noetig.
  if (!vertrag || (kader.length <= GEHALTSMASSE.kaderMin && (vertrag.contractLength ?? 0) <= 1)) return false;
  // ABSTIEGS-WAGNIS: wer nach dem Abstieg auf Pump sofort wieder hochwill, verlaengert in diesem Jahr wie bisher.
  const lage = abstiegsLage(gameState, input.teamId);
  if (lage === "wagt") return false;
  // Im Minus (nach Abzug der Kredite) verlaengert der Klub nur noch die Wichtigen, auch zu gleichem Gehalt. Nach einem gescheiterten
  // Wagnis schuetzt "wichtig" die Teuren nicht: ueber dem Kaderschnitt gehen sie zuerst.
  const kasse = eigeneKasse(gameState, input.teamId);
  const teuer = (vertrag.salary ?? 0) > kader.reduce((summe, r) => summe + (r.salary ?? 0), 0) / kader.length;
  if (kasse < 0 && (!input.wichtig || (lage === "gescheitert" && teuer))) return true;
  // LIGAKLAUSEL (29.12.): geprueft wird in der Liga, die schon feststeht, und zusaetzlich in der, die nach Tabellenlage droht oder winkt
  // (Abstiegskampf bzw. Aufstiegschance). Dort zaehlen die Gehaelter und Einnahmen dieser Liga, auch bei gleich hohem Gehalt.
  const steht = bewegungSteht(gameState, input.teamId);
  const lageSaison = ligaLage(gameState, input.teamId);
  const moeglich: Liga | null = lageSaison === "abstieg" ? "liga2" : lageSaison === "aufstieg" ? "liga1" : steht === "ab" ? "liga2" : steht === "auf" ? "liga1" : null;
  if (!moeglich && !(input.neuesGehalt > (vertrag.salary ?? 0) + 0.005)) return false;
  // Die Summe, die der Kader naechste Saison traegt: neue Gehaelter, wo schon verlaengert; wen der Klub schon abgibt, zaehlt nicht. Ein noch
  // offener Vertrag zaehlt mit dem heutigen Gehalt, weil sein Platz wieder besetzt werden muss.
  const abgabe = new Set(abgabeMerker(gameState).filter((m) => m.teamId === input.teamId).map((m) => m.playerId));
  const bleibt = kader.filter((r) => r.playerId !== input.playerId && !abgabe.has(r.playerId));
  const schnitt = kader.reduce((summe, r) => summe + (r.salary ?? 0), 0) / kader.length;
  const fehlt = Math.max(0, GEHALTSMASSE.kaderMin - bleibt.length - 1);
  // KLUB_GELDPLAN: die Jahresraten gehen vom Gehaltsraum ab.
  const raten = klubGeldplanAktivFuer(gameState) ? getTeamAnnualLoanInstallment(gameState, input.teamId) : 0;
  const zuTeuer = (liga: Liga | null): boolean => {
    const fest = liga ? festeEinnahmenIn(gameState, input.teamId, liga) : festeEinnahmenNaechsteSaison(gameState, input.teamId);
    if (!(fest > 0)) return false;
    const inDer = (r: (typeof kader)[number], gehalt: number) => {
      if (!liga || !hatAbstiegsKlausel(gameState, r)) return gehalt;
      const paar = ligaGehaltVon(gameState, r);
      return (gehalt * paar[liga]) / paar[paar.aktiv];
    };
    const gebunden = bleibt.reduce(
      (summe, r) => summe + inDer(r, r.inSaisonVerlaengerung?.seasonId === gameState.season.id ? r.inSaisonVerlaengerung.neuesGehalt : (r.salary ?? 0)),
      0,
    );
    const neu = liga && abstiegsKlauselFuer(gameState) === "neu" ? neuesLigaGehalt(getLeagueOf(gameState, input.teamId) ?? "liga1", input.neuesGehalt)[liga] : input.neuesGehalt;
    const ruecklage = Math.max(0, kasse - GEHALTSMASSE.ruecklageSockel * fest) * GEHALTSMASSE.ruecklageAnteil;
    const grenze = fest * (GEHALTSMASSE.quote + (input.wichtig ? GEHALTSMASSE.wichtigZuschlag : 0)) + ruecklage - raten;
    return gebunden + neu + fehlt * GEHALTSMASSE.fuellAnteil * schnitt > grenze + 0.005;
  };
  return (input.neuesGehalt > (vertrag.salary ?? 0) + 0.005 && zuTeuer(null)) || (moeglich != null && zuTeuer(moeglich));
}
