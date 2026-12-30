/**
 * VERHANDLUNGSFENSTER, linke Spalte „Spieler im Überblick“ (21.12., Doku `docs/design/verhandlungsfenster-fm-21-12.md`, Scheibe 2): reine Rechnung, nur lesen.
 *
 * - `baueKaderBlick`: wie der Spieler zu UNSEREM Kader passt (Kaderstärke über die besten sechs je Disziplin, Kaderränge, Team-Fit als Wort).
 *   Nebel: bei Fremden kennt der Betrachter seine Eignungen nur als Spanne (`breite` 5 oder 10); gerechnet wird dann mit der Untergrenze (Kaderstärke)
 *   bzw. mit beiden Rändern (Rang von bis). Nie ein wahrer Wert hinter der Spanne.
 * - `einsatzBlick`: Einsätze der Saison gegen die möglichen und die PP der letzten Spieltage (gebucht, nichts neu gerechnet).
 */
import { zugesagteZugaenge } from "@/lib/market/kauf-zusage";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { mittelBeste6, type PpSpieltag } from "@/lib/foundation/spielerprofil-modell";

const eignung = (spieler: Player, disziplinId: string): number | null => {
  const wert = spieler.currentDisciplineValues?.[disziplinId] ?? spieler.disciplineRatings?.[disziplinId];
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
};

export type KaderBlickDisziplin = {
  id: string;
  label: string;
  /** Beste Lage im eigenen Kader (Rang 1 = bester); bei Spanne der Rang mit dem oberen Rand. */
  rangVon: number | null;
  /** Schlechteste Lage (Rang mit der Untergrenze); ohne Nebel gleich `rangVon`. */
  rangBis: number | null;
  /** Wie viele Spieler des eigenen Kaders haben einen Wert (ohne ihn). */
  von: number;
  /** Sicher unter den besten sechs des eigenen Kaders (auch im ungünstigen Fall). */
  inBesten6: boolean;
};

export type TeamFitWort = "passt gut" | "passt" | "ergänzt wenig" | "bringt wenig";

export type KaderBlick = {
  /** Spieler im eigenen Kader (ohne ihn). */
  kaderGroesse: number;
  /** Kaderstärke (Mittel über die Disziplinen der besten sechs je Disziplin) vorher und mit ihm; im Nebel mit der Untergrenze. */
  staerkeVorher: number | null;
  staerkeNachher: number | null;
  /** Gewinn in Punkten; im Nebel nur eine Untergrenze. */
  gewinn: number | null;
  nebel: boolean;
  /** Disziplinen, in denen er sicher unter unsere besten sechs käme, von allen mit Wert. */
  inBesten6: number;
  disziplinenGesamt: number;
  fit: TeamFitWort | null;
  disziplinen: KaderBlickDisziplin[];
};

function fitWort(inBesten6: number, gesamt: number): TeamFitWort | null {
  if (gesamt <= 0) return null;
  if (inBesten6 >= 8) return "passt gut";
  if (inBesten6 >= 4) return "passt";
  if (inBesten6 >= 1) return "ergänzt wenig";
  return "bringt wenig";
}

/**
 * @param disziplinen alle Disziplinen des Spielers mit dem Wert, den der Betrachter sieht (im Nebel schon die Rohzahl der Anzeige; sie wird hier auf die Spanne gerundet)
 * @param breite 0 = genau, 5 oder 10 = Nebelbreite der Anzeige
 */
export function baueKaderBlick(
  gameState: GameState,
  meinTeamId: string,
  playerId: string,
  disziplinen: ReadonlyArray<{ id: string; label: string; wert: number | null }>,
  breite: 0 | 5 | 10,
): KaderBlick {
  const spielerNachId = new Map(gameState.players.map((spieler) => [spieler.id, spieler] as const));
  const kader = gameState.rosters
    .filter((eintrag) => eintrag.teamId === meinTeamId && eintrag.playerId !== playerId)
    .map((eintrag) => eintrag.playerId)
    // Zugesagte Neuzugänge gehören zum Kader „danach“.
    .concat(zugesagteZugaenge(gameState, meinTeamId, playerId).map((zugang) => zugang.playerId))
    .map((id) => spielerNachId.get(id))
    .filter((spieler): spieler is Player => Boolean(spieler));
  const nebel = breite > 0;
  const zeilen: KaderBlickDisziplin[] = [];
  const vorher: number[] = [];
  const nachher: number[] = [];
  for (const disziplin of disziplinen) {
    const eigene = kader.map((spieler) => eignung(spieler, disziplin.id));
    const mitWert = eigene.filter((wert): wert is number => wert != null);
    const wert = disziplin.wert;
    const unten = wert == null ? null : nebel ? Math.max(0, Math.floor(wert / breite) * breite) : wert;
    const oben = unten == null ? null : nebel ? unten + breite : unten;
    const vor = mittelBeste6(eigene);
    const nach = unten == null ? vor : mittelBeste6([...eigene, unten]);
    if (vor != null) vorher.push(vor);
    if (nach != null) nachher.push(nach);
    const rangVon = oben == null ? null : 1 + mitWert.filter((andere) => andere > oben).length;
    const rangBis = unten == null ? null : 1 + mitWert.filter((andere) => andere > unten).length;
    zeilen.push({ id: disziplin.id, label: disziplin.label, rangVon, rangBis, von: mitWert.length, inBesten6: rangBis != null && rangBis <= 6 });
  }
  const mittel = (liste: number[]) => (liste.length > 0 ? liste.reduce((summe, wert) => summe + wert, 0) / liste.length : null);
  const staerkeVorher = mittel(vorher);
  const staerkeNachher = mittel(nachher);
  const mitWert = zeilen.filter((zeile) => zeile.rangBis != null);
  const inBesten6 = mitWert.filter((zeile) => zeile.inBesten6).length;
  return {
    kaderGroesse: kader.length,
    staerkeVorher,
    staerkeNachher,
    gewinn: staerkeVorher != null && staerkeNachher != null ? staerkeNachher - staerkeVorher : null,
    nebel,
    inBesten6,
    disziplinenGesamt: mitWert.length,
    fit: fitWort(inBesten6, mitWert.length),
    disziplinen: zeilen,
  };
}

export type EinsatzBlick = {
  /** Gespielte Spieltage der Saison (gebucht). */
  gespielt: number;
  moeglich: number;
  einsaetze: number;
  /** Anteil 0..1 der möglichen Einsätze. */
  quote: number | null;
  /** PP je Spieltag der letzten acht gespielten Spieltage; `null` = kein Einsatz an dem Spieltag. */
  letzte: Array<{ nummer: number; pp: number | null }>;
};

/** Einsätze und die PP der letzten (bis zu acht) gespielten Spieltage aus der gebuchten Reihe `ppReihe`. */
export function einsatzBlick(gameState: GameState, einsaetze: number, ppReihe: readonly PpSpieltag[]): EinsatzBlick {
  const ids = gameState.season.matchdayIds ?? [];
  const index = ids.indexOf(gameState.matchdayState?.matchdayId ?? "");
  const gespielt = index < 0 ? 0 : gameState.matchdayState?.status === "resolved" ? index + 1 : index;
  // Je Spieltag zählt ein Spieler nur einmal, also ist höchstens ein Einsatz je gespieltem Spieltag möglich.
  const moeglich = gespielt;
  const nachNummer = new Map<number, PpSpieltag>();
  for (const tag of ppReihe) if (tag.nummer != null) nachNummer.set(tag.nummer, tag);
  const letzte: EinsatzBlick["letzte"] = [];
  for (let nummer = Math.max(1, gespielt - 7); nummer <= gespielt; nummer += 1) {
    const tag = nachNummer.get(nummer);
    letzte.push({ nummer, pp: tag && tag.eintraege.length > 0 ? tag.summe / tag.eintraege.length : null });
  }
  return { gespielt, moeglich, einsaetze, quote: moeglich > 0 ? Math.min(1, einsaetze / moeglich) : null, letzte };
}
