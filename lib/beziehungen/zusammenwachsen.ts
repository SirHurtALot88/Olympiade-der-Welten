/**
 * ZUSAMMENWACHSEN (26.12., Paket M3 der Spur Menschen, Freundschaft F2): aus gemeinsamen Einsaetzen wird eine Beziehung.
 * Konzept „Freundschaften und Streit im Team“ (23.12.), Regeln und Ueberschlag in `docs/design/zusammenwachsen-26-12.md`.
 *
 * REGEL: Wer im selben Kader zusammen in einer Disziplin stand, bekommt je Spieltag EINEN kleinen Betrag auf die Beziehung, naemlich den des
 * staerksten gemeinsamen Erlebnisses. Die Passung (`passung.ts`) entscheidet, wie schnell daraus Freundschaft oder Reibung wird. Ueber der
 * Tragweite der Passung zaehlt der Alltag nur noch ein Viertel (weiche Bremse, KEIN Deckel). Wer nie zusammen spielt, bekommt nichts.
 *
 * REIN: kein Spielstand, keine Regelabfrage (die macht der Schritt `lib/season/menschen/beziehungen.ts`). Beruehrt keine Wertung.
 */
import type { PassungWort } from "@/lib/beziehungen/passung";
import {
  beziehungFuer,
  bucheBeziehung,
  leereSpielerBeziehungen,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";

export type Ausgang = "sieg" | "remis" | "niederlage";

/**
 * Betrag je gemeinsamem Erlebnis: „passt“ = Plus doppelt, Minus halb; „reibt sich“ umgekehrt. Doppelt so gross wie der erste Vorschlag
 * (+1,5 / +0,5 / -0,5): damit entstanden in der ersten Saison nur 0,05 neue Freundschaften je Kader statt der gewollten ein bis drei.
 * Tempo nachrechnen: `scripts/rechne-zusammenwachsen.ts`.
 */
export const ERLEBNIS_BETRAG: Readonly<Record<PassungWort, Readonly<Record<Ausgang, number>>>> = {
  neutral: { sieg: 3, remis: 1, niederlage: -1 },
  passt: { sieg: 6, remis: 2, niederlage: -0.5 },
  "reibt-sich": { sieg: 1.5, remis: 0.5, niederlage: -2 },
};

/** Bis hierhin traegt der Alltag voll, nach oben und nach unten (Beziehungswert -100..+100). */
export const TRAGWEITE: Readonly<Record<PassungWort, { oben: number; unten: number }>> = {
  passt: { oben: 45, unten: -10 },
  neutral: { oben: 20, unten: -10 },
  "reibt-sich": { oben: 10, unten: -20 },
};

/** So viel zaehlt der Teil eines Betrags, der ueber die Tragweite hinausgeht. */
export const JENSEITS_ANTEIL = 0.25;

/** Weiche Bremse: was von `betrag` bei Stand `wert` ankommt. */
export function alltagsBetrag(wert: number, betrag: number, passung: PassungWort): number {
  const { oben, unten } = TRAGWEITE[passung];
  const richtung = betrag < 0 ? -1 : 1;
  const menge = Math.abs(betrag);
  const platz = Math.max(0, richtung > 0 ? oben - wert : wert - unten);
  const voll = Math.min(menge, platz);
  return richtung * (voll + (menge - voll) * JENSEITS_ANTEIL);
}

/** Fuer den Saisonwechsel: Paare im selben Kader fallen nicht unter die Speicherschwelle. */
export function imSelbenKader(rosters: ReadonlyArray<{ playerId: string; teamId: string }>): (a: string, b: string) => boolean {
  const teamVon = new Map(rosters.map((eintrag) => [eintrag.playerId, eintrag.teamId] as const));
  return (a, b) => teamVon.has(a) && teamVon.get(a) === teamVon.get(b);
}

/** Wer an diesem Spieltag fuer ein Team gemeinsam in einer Disziplin stand, und wie sie ausging. */
export type GemeinsamerEinsatz = {
  teamId: string;
  spielerIds: readonly string[];
  ausgang: Ausgang;
};

type Paar = { a: string; b: string; ausgaenge: Ausgang[] };

/** Das staerkste Erlebnis: der groesste Betrag; bei Gleichstand (neutral: Remis +1 gegen Niederlage -1) das bessere. */
export function staerksterBetrag(ausgaenge: readonly Ausgang[], passung: PassungWort): number {
  return ausgaenge
    .map((ausgang) => ERLEBNIS_BETRAG[passung][ausgang])
    .reduce((bisher, b) => (Math.abs(b) > Math.abs(bisher) || (Math.abs(b) === Math.abs(bisher) && b > bisher) ? b : bisher), 0);
}

function paareVon(einsaetze: readonly GemeinsamerEinsatz[]): Paar[] {
  const paare = new Map<string, Paar>();
  for (const einsatz of einsaetze) {
    const ids = [...new Set(einsatz.spielerIds)].sort();
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const schluessel = `${ids[i]}|${ids[j]}`;
        const paar = paare.get(schluessel) ?? { a: ids[i], b: ids[j], ausgaenge: [] };
        paar.ausgaenge.push(einsatz.ausgang);
        paare.set(schluessel, paar);
      }
    }
  }
  return [...paare.values()].sort((x, y) => x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
}

/**
 * Bucht die gemeinsamen Einsaetze EINES Spieltags. Je Paar zaehlt nur das staerkste Erlebnis, beide Richtungen bekommen den Betrag, jede
 * an ihrem eigenen Stand gebremst. Rein: gibt einen neuen Stand zurueck.
 */
export function wachseZusammen(
  stand: SpielerBeziehungenStand | null | undefined,
  einsaetze: readonly GemeinsamerEinsatz[],
  passungVon: (a: string, b: string) => PassungWort,
  seasonId: string,
): SpielerBeziehungenStand {
  const basis = stand ?? leereSpielerBeziehungen();
  const von = { ...basis.von };
  const jeTeam = new Map<string, GemeinsamerEinsatz[]>();
  for (const einsatz of einsaetze) jeTeam.set(einsatz.teamId, [...(jeTeam.get(einsatz.teamId) ?? []), einsatz]);

  for (const teamId of [...jeTeam.keys()].sort()) {
    const paare = paareVon(jeTeam.get(teamId)!);
    if (paare.length === 0) continue;
    // Nur die Zeilen dieses Teams bearbeiten: so wird der Stand der ganzen Welt nicht je Buchung kopiert.
    const ids = [...new Set(paare.flatMap((p) => [p.a, p.b]))];
    let teil: SpielerBeziehungenStand = { version: 1, von: Object.fromEntries(ids.filter((id) => von[id]).map((id) => [id, von[id]])) };
    for (const { a, b, ausgaenge } of paare) {
      const passung = passungVon(a, b);
      const betrag = staerksterBetrag(ausgaenge, passung);
      for (const [wer, zu] of [[a, b], [b, a]] as const) {
        teil = bucheBeziehung(teil, wer, zu, {
          laufend: alltagsBetrag(beziehungFuer(teil, wer, zu), betrag, passung),
          einsaetze: ausgaenge.length,
          seit: seasonId,
        });
      }
    }
    for (const [id, zeile] of Object.entries(teil.von)) von[id] = zeile;
  }
  return { ...basis, von };
}
