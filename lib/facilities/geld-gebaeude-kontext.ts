/**
 * GELDGEBÄUDE: DIE FAKTOREN AUS DEM SPIELSTAND (24.12., Scheibe 3, Doku `docs/regeln/gebaeude-werte.md`). Hängt wie der Fan-Faktor abgeleitet an der Gebäude-Sammlung
 * (`getTeamFacilityState`, nie gespeichert), damit Buchung, GuV, Vorschau, KI und Karten dieselbe Zahl lesen (`facilityBaseIncome`).
 */
import { holeArenaStand } from "@/lib/arena/arena-stand";
import type { GameState, GeldGebaeudeKontext } from "@/lib/data/olyDataTypes";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { marketingJahresbetrag } from "@/lib/marketing/marketing-team";
import { GELD_GEBAEUDE, geldFanFaktorAus } from "@/lib/resolve/gebaeude-werte";
import { einnahmenFaktorFuer } from "@/lib/resolve/sponsor-regel";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

const fanSchnittMerker = new WeakMap<object, number>();

/** Fanbasis eines Klubs: der gespeicherte Arena-Stand, sonst seine Ausgangslage (vor dem ersten Heimspiel). */
export function fanbasisVon(gameState: GameState, teamId: string): number {
  const gespeichert = gameState.seasonState.arena?.[teamId]?.fanbasis;
  if (typeof gespeichert === "number" && gespeichert > 0) return gespeichert;
  try {
    const f = holeArenaStand(gameState, teamId).fanbasis;
    return f > 0 ? f : 0;
  } catch {
    return 0; // Spielstand ohne die Daten für eine Ausgangslage (Test-Fixture)
  }
}

function fanSchnitt(gameState: GameState): number {
  const bekannt = fanSchnittMerker.get(gameState);
  if (bekannt != null) return bekannt;
  // Schutz vor einem Kreis: die Ausgangslage einer Umstiegs-Arena fragt selbst wieder die Gebaeude (dann gilt Fan-Faktor 1).
  fanSchnittMerker.set(gameState, 0);
  let summe = 0;
  let n = 0;
  // Vor dem ersten Heimspiel ist noch keine Fanbasis gespeichert: jede Ausgangslage braucht dann die Beliebtheit der ganzen Liga. Im
  // Merker-Block wird sie fuer die 40 Klubs einmal statt 40-mal gerechnet (synchron, derselbe Spielstand, also dasselbe Ergebnis).
  mitRechenMerker(() => {
    for (const t of gameState.teams ?? []) {
      const f = fanbasisVon(gameState, t.teamId);
      if (f > 0) {
        summe += f;
        n += 1;
      }
    }
  });
  const schnitt = n > 0 ? summe / n : 0;
  fanSchnittMerker.set(gameState, schnitt);
  return schnitt;
}

/**
 * Alle Faktoren erst beim Lesen (25.12.): `getTeamFacilityState` laeuft je Spieler (Erholung, Training), und nur Fanshop, Dauerkarten und
 * Marketing brauchen sie. Sofort gerechnet kostete das am ersten Spieltag der Saison rund 20 s Serverzeit vor der Arena.
 */
export function geldGebaeudeKontextFuer(gameState: GameState, teamId: string): GeldGebaeudeKontext {
  let fan: number | null = null;
  let marketing: number | null = null;
  return {
    get fanFaktor() {
      if (fan == null) {
        const schnitt = fanSchnitt(gameState);
        const eigen = schnitt > 0 ? fanbasisVon(gameState, teamId) : 0;
        fan = schnitt > 0 && eigen > 0 ? geldFanFaktorAus(eigen / schnitt) : 1;
      }
      return fan;
    },
    get ligaFaktor() {
      return isLeagueSplitActive(gameState) && getLeagueOf(gameState, teamId) === "liga2" ? GELD_GEBAEUDE.fanshop.liga2Faktor : 1;
    },
    get wirtschaftsFaktor() {
      return einnahmenFaktorFuer(gameState, "arena");
    },
    get marketingKasse() {
      return (marketing ??= marketingAktiv(gameState) ? marketingJahresbetrag(gameState, teamId) : 0);
    },
  };
}
