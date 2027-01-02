/**
 * OFFENE BONI (22.12., Stempel `einsatzBoni`, Doku `docs/regeln/einsatz-boni.md`): was aus laufenden Klausel-Vertraegen noch zu zahlen oder zu bekommen ist.
 * Eine Rechenstelle fuer die Finanzseite (Liste und Vorschau bis Saisonende). Rein.
 *
 * `bisSaisonende` ist der HOECHSTBETRAG, der in dieser Saison noch faellig werden kann (vorsichtig gerechnet: er spielt jeden verbleibenden Spieltag).
 * Ob er wirklich spielt, weiss niemand; fuer den Zahler rechnet die Vorschau deshalb mit diesem Betrag, fuer den Empfaenger mit nichts.
 */
import type { GameState, KlauselVertrag } from "@/lib/data/olyDataTypes";

export type OffenerBonus = {
  vertrag: KlauselVertrag;
  rolle: "zahlt" | "bekommt";
  /** Alles, was aus diesem Vertrag noch kommen kann. */
  offen: number;
  bisSaisonende: number;
  /** „7 von 10 Einsätzen“ bzw. „3 von 15 Spieltagen“. */
  stand: string;
};

const r2 = (wert: number) => Math.round(wert * 100) / 100;
/** Ein Spieler tritt je Spieltag nur in einer Disziplin an (nie in beiden), also hoechstens ein Einsatz je Spieltag. */
const EINSAETZE_JE_SPIELTAG = 1;

/** Spieltage der laufenden Saison, die noch nicht gewertet sind. */
function restSpieltage(gameState: GameState): number {
  const alle = gameState.season.matchdayIds ?? [];
  const gewertet = new Set((gameState.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === gameState.season.id).map((e) => e.matchdayId));
  return alle.length > 0 ? alle.filter((id) => !gewertet.has(id)).length : 0;
}

/** Die offenen Boni und Praemien eines Teams (Weiterverkaufsanteile haben keinen planbaren Betrag und stehen nicht darin). */
export function offeneBoniFuer(gameState: GameState, teamId: string): OffenerBonus[] {
  const rest = restSpieltage(gameState);
  const liste: OffenerBonus[] = [];
  for (const v of gameState.seasonState.klauselVertraege ?? []) {
    if (v.erledigt || v.art === "weiterverkauf" || v.art === "erfolgs_bonus") continue;
    const rolle = v.zahlerTeamId === teamId ? "zahlt" : v.empfaengerTeamId === teamId ? "bekommt" : null;
    if (!rolle) continue;
    // Gehaltszuschuss: der Spieler steht beim Empfaenger, der Zahler ist sein alter Klub.
    const halter = v.art === "gehalt_zuschuss" ? v.empfaengerTeamId : v.zahlerTeamId;
    if (!gameState.rosters.some((r) => r.playerId === v.playerId && r.teamId === halter)) continue;
    const betrag = v.betrag ?? 0;
    const ziel = v.einsaetze ?? 0;
    const gezaehlt = Math.min(ziel, v.gezaehlt ?? 0);
    const fehlt = ziel - gezaehlt;
    if (betrag <= 0 || fehlt <= 0) continue;
    let offen = betrag;
    let bisSaisonende = 0;
    if (v.art === "einsatz_bonus" || v.einmalig) {
      if (fehlt <= rest * EINSAETZE_JE_SPIELTAG) bisSaisonende = betrag;
    } else {
      offen = betrag * fehlt;
      bisSaisonende = betrag * Math.min(fehlt, v.art === "spieltag_bonus" || v.art === "gehalt_zuschuss" ? rest : rest * EINSAETZE_JE_SPIELTAG);
    }
    const stand = `${gezaehlt} von ${ziel} ${v.art === "spieltag_bonus" || v.art === "gehalt_zuschuss" ? "Spieltagen" : "Einsätzen"}`;
    liste.push({ vertrag: v, rolle, offen: r2(offen), bisSaisonende: r2(bisSaisonende), stand });
  }
  return liste;
}

/** Hoechstbetrag, den das Team bis Saisonende noch an Boni und Praemien zahlen kann. */
export function boniZahlungBisSaisonende(gameState: GameState, teamId: string): number {
  return r2(offeneBoniFuer(gameState, teamId).filter((b) => b.rolle === "zahlt").reduce((summe, b) => summe + b.bisSaisonende, 0));
}
