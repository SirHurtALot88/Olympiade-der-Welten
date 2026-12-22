/**
 * START-ZIELE IM DRAFT (22.12., `docs/regeln/start-ziele.md`): das Bereichsziel des Vorstands wirkt leicht beim Draften der KI.
 *
 * Nur ein Zuschlag auf den Nutzen der ohnehin vorn liegenden Kandidaten. Die Leitplanke (Entscheidung zum Bau): die KI darf dafuer keinen
 * deutlich schlechteren Spieler nehmen. Darum bekommt nur einen Zuschlag, wer (1) beim Nutzen hoechstens `MAX_NUTZEN_ABSTAND` hinter dem
 * besten liegt und (2) im Schnitt der vier Bereiche hoechstens `MAX_STAERKE_ABSTAND` schwaecher ist als der beste.
 */

export type StartZielBereich = "pow" | "spe" | "men" | "soc";

export type NeigungsKandidat = {
  utility: number;
  player: { pow: number; spe: number; men: number; soc: number };
};

/** Groesster Zuschlag in Nutzenpunkten (zum Vergleich: Median-Abstand Platz 1 zu 2 ist rund 1,9). */
export const MAX_ZUSCHLAG = 1.5;
export const MAX_NUTZEN_ABSTAND = 2;
export const MAX_STAERKE_ABSTAND = 2;
/** So viele Punkte Vorsprung im Zielbereich geben den vollen Zuschlag. */
const VOLLER_VORSPRUNG = 15;

function schnitt(player: NeigungsKandidat["player"]): number {
  return (player.pow + player.spe + player.men + player.soc) / 4;
}

/** Kandidaten nach Nutzen sortiert rein, nach Nutzen samt Zuschlag sortiert raus. Ohne Ziel unveraendert. */
export function neigeZumStartZiel<T extends NeigungsKandidat>(top: T[], bereich: StartZielBereich | null): T[] {
  const bester = top[0];
  if (!bereich || !bester || top.length < 2) return top;
  const staerkeBester = schnitt(bester.player);
  const zulaessig = (eintrag: T) =>
    bester.utility - eintrag.utility <= MAX_NUTZEN_ABSTAND && staerkeBester - schnitt(eintrag.player) <= MAX_STAERKE_ABSTAND;
  return top
    .map((eintrag, platz) => {
      const vorsprung = eintrag.player[bereich] - bester.player[bereich];
      const zuschlag = zulaessig(eintrag) ? MAX_ZUSCHLAG * Math.min(1, Math.max(0, vorsprung) / VOLLER_VORSPRUNG) : 0;
      return { eintrag: { ...eintrag, utility: eintrag.utility + zuschlag }, platz };
    })
    .sort((left, right) => right.eintrag.utility - left.eintrag.utility || left.platz - right.platz)
    .map(({ eintrag }) => eintrag);
}
