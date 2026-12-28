import type { FormCardColor } from "@/lib/data/olyDataTypes";
import type { FormkartenFarbregel } from "@/lib/lineups/formkarten-farbregel";
import { formCardSlotValue, istMinusFarbtreffer, type FormCardSeasonPlanCard } from "@/lib/ai/ai-form-card-season-plan";

/**
 * FORMKARTEN DER KI NACH SCHLUESSELSPIELEN (Konzept mit Chris, 25.12.)
 * ===================================================================
 *
 * „Eine starke Karte lohnt sich nur, wenn sie das Duell kippen kann und das Duell wichtig ist.“
 *
 *  1. Wer ist Konkurrent? Die KI schaetzt fuer jedes Team den Endplatz (frueh vor allem Kader, Marktwert und
 *     Saisonziel, spaet vor allem die Tabelle) und nimmt nur Teams ernst, die um dasselbe Ziel spielen und in
 *     Punktreichweite sind (Chris: Armageddon an Spieltag 3 neben einem Aufsteiger ist kein Schluesselspiel).
 *  2. Drei Stufen je Spiel: Schluesselspiel (hoechstens vier je Saison), wichtig, normal.
 *  3. Je Disziplinseite: Favorit, offen, Aussenseiter, nach dem Disziplinrang-Abstand (grosse Disziplinen sind
 *     frueher entschieden als kleine) mit fester Fehleinschaetzung.
 *  4. Die Karten werden ueber ALLE restlichen Spieltage mit derselben Bewertung verteilt, nicht nur der heutige
 *     Spieltag zaehlt mehr. Pluskarten etwa 30 / 35 / 35 % je Saisondrittel, die besten drei fuer Schluesselspiele.
 *  5. Alle Minuskarten muessen weg, nie in die passende Disziplinfarbe (solange ein anderer Platz frei ist).
 *
 * KEIN INFORMATIONSVORSPRUNG: Tabelle, Disziplinraenge, Spielplan, Marktwerte, Saisonziele und eigene Scoutberichte.
 * Keine gegnerische Aufstellung und keine gegnerische Karte.
 *
 * DETERMINISMUS: nur geseedeter Zufall (Saison, Team, Gegner, Disziplin). Gleiche Eingabe, gleicher Plan.
 *
 * Rueckweg `OLY_KI_KARTEN_PLAN=alt` (nur Server): Planung wie vorher (`ai-form-card-season-plan`).
 */

export function kiKartenPlanSchluesselAktiv(): boolean {
  return (process.env.OLY_KI_KARTEN_PLAN ?? "").trim().toLowerCase() !== "alt";
}

export type KartenStufe = "normal" | "wichtig" | "schluessel";
export type KartenAussicht = "favorit" | "offen" | "aussenseiter";
export type KartenCharakter = "ruhig" | "draufgaenger" | "taktiker" | "hitzkopf";
export type KartenSeiteId = "d1" | "d2";

/** Ab diesem Wert gilt eine Pluskarte als stark. */
export const STARKE_KARTE_AB = 6;
export const SCHLUESSELSPIELE_JE_SAISON = 4;
const RESERVE_BESTE_KARTEN = 3;

export function seededKarten(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return (hash >>> 0) / 4294967296;
}

// --- 1) Lage: wie wichtig ist welches Spiel, wie offen ist welche Disziplin ------------------

export type KartenLageSeite = {
  side: KartenSeiteId;
  disciplineId: string;
  color: FormCardColor | null;
  playerCount: number;
  /** Disziplinrang in der eigenen Liga (1 = bester). `null` = unbekannt, dann offen. */
  eigenRang: number | null;
  /** Rang des (staerksten) Gegners in dieser Disziplin. */
  gegnerRang: number | null;
  /** Raenge aller Gegner (bei Vierer-Gruppen mehrere); fehlt = nur `gegnerRang`. */
  gegnerRaenge?: number[];
  /** Ein gescouteter Ausnahmespieler des Gegners in dieser Disziplin. */
  gegnerPeak?: boolean;
};

export type KartenLageSpiel = {
  matchdayIndex: number;
  matchdayId: string;
  gegnerIds: string[];
  seiten: KartenLageSeite[];
};

export type KartenLage = {
  seed: string;
  teamId: string;
  /** Teams der eigenen Liga (inklusive eigenem). */
  ligaTeamIds: string[];
  spieltag: number;
  spieltageGesamt: number;
  punkte: Record<string, number>;
  /** Rang nach Kaderstaerke, Marktwert und Saisonziel in der Liga (1 = bester bzw. ehrgeizigster). */
  staerkeRang: Record<string, number>;
  marktwertRang: Record<string, number>;
  zielRang: Record<string, number | undefined>;
  /** Tabellenplaetze, um die es geht (Aufstieg, Klassenerhalt, Titel). */
  grenzen: number[];
  rivalen: ReadonlySet<string>;
  charakter: KartenCharakter;
  spiele: KartenLageSpiel[];
  /**
   * Duelle klug spielen (`kiDuell`, Chris 27.12.: nicht vorhersehbar): Anteil der Disziplinseiten, die der Manager anders sieht als
   * die Raenge sagen (offen wird zurueckgehalten, entschieden bekommt doch die Karte). Fehlt = 0.
   */
  streuung?: number;
};

export type KartenSeite = {
  side: KartenSeiteId;
  disciplineId: string;
  color: FormCardColor | null;
  playerCount: number;
  aussicht: KartenAussicht;
};

export type KartenSpieltag = {
  matchdayIndex: number;
  matchdayId: string;
  stufe: KartenStufe;
  konkurrent: boolean;
  rivale: boolean;
  /** Schluesselspiel als Aussenseiter: heute darf ausnahmsweise eine +8 fuer die Ueberraschung fallen. */
  ueberraschung: boolean;
  seiten: KartenSeite[];
};

/** Geschaetzter Endplatz je Team der Liga: die Tabelle zaehlt mit jedem Spieltag mehr (etwa 10 % an Spieltag 3, 90 % an Spieltag 18 von 20). */
export function schaetzeEndplaetze(lage: KartenLage): Map<string, number> {
  const gewichtTabelle = Math.min(1, Math.max(0, (lage.spieltag - 1) / Math.max(1, lage.spieltageGesamt - 1)));
  const mitte = (lage.ligaTeamIds.length + 1) / 2;
  const nachPunkten = [...lage.ligaTeamIds].sort(
    (a, b) => (lage.punkte[b] ?? 0) - (lage.punkte[a] ?? 0) || (lage.staerkeRang[a] ?? mitte) - (lage.staerkeRang[b] ?? mitte) || a.localeCompare(b),
  );
  const wert = new Map(
    lage.ligaTeamIds.map((id) => {
      const vorher = 0.5 * (lage.staerkeRang[id] ?? mitte) + 0.25 * (lage.marktwertRang[id] ?? mitte) + 0.25 * (lage.zielRang[id] ?? mitte);
      const tabelle = nachPunkten.indexOf(id) + 1;
      return [id, (1 - gewichtTabelle) * vorher + gewichtTabelle * tabelle] as const;
    }),
  );
  return new Map(
    [...lage.ligaTeamIds].sort((a, b) => wert.get(a)! - wert.get(b)! || a.localeCompare(b)).map((id, i) => [id, i + 1] as const),
  );
}

/** Kaempft der Gegner um dasselbe Ziel wie ich? */
export function istKonkurrent(lage: KartenLage, endplaetze: Map<string, number>, gegnerId: string): boolean {
  const eigen = endplaetze.get(lage.teamId);
  const gegner = endplaetze.get(gegnerId);
  if (eigen == null || gegner == null) return false;
  const gleichesZiel = Math.abs(eigen - gegner) <= 3 || lage.grenzen.some((g) => Math.abs(eigen - g) <= 2 && Math.abs(gegner - g) <= 2);
  if (!gleichesZiel) return false;
  // Ab der Saisonmitte zaehlt der Punkteabstand: wer ausser Reichweite ist, ist kein Konkurrent mehr.
  if (lage.spieltag <= lage.spieltageGesamt / 2) return true;
  const rest = Math.max(1, lage.spieltageGesamt - lage.spieltag + 1);
  return Math.abs((lage.punkte[lage.teamId] ?? 0) - (lage.punkte[gegnerId] ?? 0)) <= Math.max(4, rest);
}

/** Steht noch etwas auf dem Spiel (Aufstieg, Klassenerhalt, Saisonziel in Reichweite)? */
export function stehtEtwasAufDemSpiel(lage: KartenLage): boolean {
  if (lage.spieltag <= lage.spieltageGesamt / 2) return true;
  const rest = Math.max(1, lage.spieltageGesamt - lage.spieltag + 1);
  const punkte = lage.ligaTeamIds.map((id) => lage.punkte[id] ?? 0).sort((a, b) => b - a);
  const eigene = lage.punkte[lage.teamId] ?? 0;
  const linien = [...lage.grenzen, lage.zielRang[lage.teamId]].filter((g): g is number => g != null);
  return linien.some((g) => Math.abs(eigene - (punkte[Math.min(punkte.length, Math.max(1, g)) - 1] ?? 0)) <= Math.max(3, rest * 1.5));
}

function aussichtFuer(lage: KartenLage, spiel: KartenLageSpiel, seite: KartenLageSeite): KartenAussicht {
  if (seite.eigenRang == null || seite.gegnerRang == null) return "offen";
  const n = seite.playerCount;
  // „9. gegen 15.“ sagt bei 6 Plaetzen viel, bei 2 Plaetzen wenig: ein Ausnahmespieler dreht kleine Duelle.
  let band = n <= 2 ? 8 : n <= 4 ? 6 : 4;
  if (lage.charakter === "taktiker") band -= 1;
  const unschaerfe = n <= 2 ? 3 : n <= 4 ? 2 : 1;
  const zufall = seededKarten(`einschaetzung|${lage.seed}|${lage.teamId}|${spiel.gegnerIds.join("+")}|${seite.disciplineId}`);
  const fehler = Math.round((zufall * 2 - 1) * unschaerfe);
  const gegnerRang = seite.gegnerRang - (seite.gegnerPeak && n <= 3 ? 4 : 0);
  const abstand = seite.eigenRang - gegnerRang + fehler;
  const klarheit: KartenAussicht = Math.abs(abstand) <= band ? "offen" : abstand < 0 ? "favorit" : "aussenseiter";
  const saat = `streuung|${lage.seed}|${lage.teamId}|${spiel.matchdayId}|${seite.disciplineId}`;
  if (!lage.streuung || seededKarten(saat) >= lage.streuung) return klarheit;
  return klarheit === "offen" ? "favorit" : "offen";
}

/**
 * Stufe und Aussicht fuer jedes Spiel der Saison. Gerechnet wird ueber ALLE Spiele (auch vergangene), damit die
 * hoechstens vier Schluesselspiele nicht jeden Spieltag neu vergeben werden.
 */
export function planeKartenStufen(lage: KartenLage): KartenSpieltag[] {
  const endplaetze = schaetzeEndplaetze(lage);
  const einsatz = stehtEtwasAufDemSpiel(lage);
  const bewertet = lage.spiele.map((spiel) => {
    const konkurrent = spiel.gegnerIds.some((id) => istKonkurrent(lage, endplaetze, id));
    const rivale = spiel.gegnerIds.some((id) => lage.rivalen.has(id));
    const seiten = spiel.seiten.map((seite) => ({
      side: seite.side,
      disciplineId: seite.disciplineId,
      color: seite.color,
      playerCount: seite.playerCount,
      aussicht: aussichtFuer(lage, spiel, seite),
    }));
    const grosse = seiten.some((s) => s.playerCount >= 5);
    const spaet = spiel.matchdayIndex > (lage.spieltageGesamt * 2) / 3;
    const kandidat = (konkurrent && spaet && einsatz) || (rivale && (grosse || lage.charakter === "hitzkopf"));
    const punktzahl =
      (spiel.matchdayIndex / Math.max(1, lage.spieltageGesamt)) * 2 +
      (konkurrent ? 2 : 0) +
      (rivale ? (lage.charakter === "hitzkopf" ? 3 : 2) : 0) +
      seiten.filter((s) => s.aussicht === "offen").length +
      (grosse ? 1 : 0);
    return { spiel, konkurrent, rivale, seiten, kandidat, punktzahl };
  });
  const schluessel = new Set(
    bewertet
      .filter((b) => b.kandidat)
      .sort((a, b) => b.punktzahl - a.punktzahl || a.spiel.matchdayIndex - b.spiel.matchdayIndex)
      .slice(0, SCHLUESSELSPIELE_JE_SAISON)
      .map((b) => b.spiel.matchdayIndex),
  );
  return bewertet.map((b) => {
    const stufe: KartenStufe = schluessel.has(b.spiel.matchdayIndex) ? "schluessel" : b.rivale || (b.konkurrent && einsatz) ? "wichtig" : "normal";
    const ueberraschung =
      stufe === "schluessel" &&
      b.seiten.some((s) => s.aussicht === "aussenseiter") &&
      seededKarten(`ueberraschung|${lage.seed}|${lage.teamId}|${b.spiel.matchdayIndex}`) < (lage.charakter === "draufgaenger" ? 0.4 : 0.2);
    return {
      matchdayIndex: b.spiel.matchdayIndex,
      matchdayId: b.spiel.matchdayId,
      stufe,
      konkurrent: b.konkurrent,
      rivale: b.rivale,
      ueberraschung,
      seiten: b.seiten,
    };
  });
}

// --- 2) Karten verteilen ----------------------------------------------------------------------

/** Anteil der Pluskarten, der bis zum Spieltag gefallen sein soll (Drittel 30 / 35 / 35 %, je nach Charakter). */
export function pluskartenAnteilBis(spieltag: number, spieltageGesamt: number, charakter: KartenCharakter): number {
  const anteile = charakter === "draufgaenger" ? [0.38, 0.35, 0.27] : charakter === "taktiker" ? [0.25, 0.35, 0.4] : [0.3, 0.35, 0.35];
  const x = Math.min(3, Math.max(0, (spieltag / Math.max(1, spieltageGesamt)) * 3));
  return anteile.reduce((summe, anteil, i) => summe + anteil * Math.min(1, Math.max(0, x - i)), 0);
}

const STUFEN_GEWICHT: Record<KartenStufe, number> = { schluessel: 2, wichtig: 1.3, normal: 0.7 };
const AUSSICHT_GEWICHT: Record<KartenAussicht, number> = { offen: 1.25, favorit: 0.5, aussenseiter: 0.35 };

export type KartenPlatz = { side: KartenSeiteId; primary: string | null; secondary: string | null };
export type KartenHeute = Record<KartenSeiteId, KartenPlatz>;

type Seitenplatz = {
  tag: KartenSpieltag;
  seite: KartenSeite;
  primary: FormCardSeasonPlanCard | null;
  secondary: FormCardSeasonPlanCard | null;
};

export type SchluesselPlan = {
  /** Karte → Spieltag und Seite (nur unbenutzte Karten, ab heute). */
  zuordnung: Map<string, { matchdayIndex: number; side: KartenSeiteId; role: "primary" | "secondary" }>;
  heute: KartenHeute;
};

export function planeSchluesselKarten(input: {
  seed: string;
  /** Alle Karten der Saison, benutzte inklusive (fuer Drittel-Verteilung und die reservierten besten). */
  cards: Array<FormCardSeasonPlanCard & { isUsed: boolean }>;
  spieltage: KartenSpieltag[];
  spieltag: number;
  spieltageGesamt: number;
  charakter: KartenCharakter;
  /** Wie viele Minuskarten heute auf jeden Fall fallen muessen (`pflichtMinusKartenHeute`). */
  pflichtMinusHeute: number;
  farbregel?: FormkartenFarbregel;
  farbAnteile?: Partial<Record<FormCardColor, number>>;
}): SchluesselPlan {
  const offeneTage = input.spieltage.filter((tag) => tag.matchdayIndex >= input.spieltag).sort((a, b) => a.matchdayIndex - b.matchdayIndex);
  const plaetze: Seitenplatz[] = offeneTage.flatMap((tag) => tag.seiten.map((seite) => ({ tag, seite, primary: null, secondary: null })));
  const offen = input.cards.filter((card) => !card.isUsed && Number.isFinite(card.value) && card.value !== 0);
  const minus = offen.filter((c) => c.value < 0).sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  const plus = offen.filter((c) => c.value > 0).sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  const plusAlle = input.cards.filter((c) => c.value > 0);
  const beste = new Set(
    [...plusAlle]
      .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
      .slice(0, RESERVE_BESTE_KARTEN)
      .filter((c) => c.value >= STARKE_KARTE_AB)
      .map((c) => c.id),
  );
  const plusBenutzt = plusAlle.length - plus.length;

  const wert = (card: FormCardSeasonPlanCard, platz: Seitenplatz) => {
    const roh = formCardSlotValue(card, {
      matchdayIndex: platz.tag.matchdayIndex,
      matchdayId: platz.tag.matchdayId,
      disciplineSide: platz.seite.side,
      disciplineId: platz.seite.disciplineId,
      color: platz.seite.color,
      playerCount: platz.seite.playerCount,
      gewicht: STUFEN_GEWICHT[platz.tag.stufe] * AUSSICHT_GEWICHT[platz.seite.aussicht],
      ...(input.farbregel ? { farbregel: input.farbregel, farbAnteile: input.farbAnteile } : {}),
    });
    // Bei aehnlich guten Plaetzen entscheidet der (feste) Zufall; frueher ist etwas sicherer als spaeter.
    const zufall = 0.95 + 0.1 * seededKarten(`platz|${input.seed}|${card.id}|${platz.tag.matchdayIndex}|${platz.seite.side}`);
    return roh * zufall * (roh > 0 ? 0.995 ** (platz.tag.matchdayIndex - input.spieltag) : 1);
  };
  const passtFarbe = (card: FormCardSeasonPlanCard, platz: Seitenplatz) => platz.seite.color != null && card.color === platz.seite.color;

  // Minuskarten zuerst (nur Primaerplatz), gleichmaessig ueber die restlichen Spieltage, nie in die passende Farbe.
  const tage = offeneTage.map((t) => t.matchdayIndex);
  const nachId = [...minus].sort((a, b) => a.id.localeCompare(b.id));
  const fenster = new Map(
    nachId.map((card, rang) => {
      const von = Math.floor((rang * tage.length) / nachId.length);
      const bis = Math.max(von + 1, Math.floor(((rang + 1) * tage.length) / nachId.length));
      return [card.id, new Set(tage.slice(von, bis))] as const;
    }),
  );
  const besterPlatz = (card: FormCardSeasonPlanCard, kandidaten: Seitenplatz[]) => {
    let bester: Seitenplatz | null = null;
    let besterWert = -Infinity;
    for (const platz of kandidaten) {
      const w = wert(card, platz);
      if (w > besterWert) {
        bester = platz;
        besterWert = w;
      }
    }
    return bester;
  };
  // Passt eine Karte nur noch in ihre Farbe, ziehen schon gelegte Minuskarten um (wie im bisherigen Plan).
  const legeUm = (card: FormCardSeasonPlanCard, besucht: Set<Seitenplatz>): boolean => {
    const erlaubte = plaetze.filter((p) => !istMinusFarbtreffer(card, p.seite));
    const frei = besterPlatz(card, erlaubte.filter((p) => !p.primary));
    if (frei) {
      frei.primary = card;
      return true;
    }
    for (const platz of erlaubte) {
      if (besucht.has(platz) || !platz.primary) continue;
      besucht.add(platz);
      if (legeUm(platz.primary, besucht)) {
        platz.primary = card;
        return true;
      }
    }
    return false;
  };
  for (const card of minus) {
    const frei = plaetze.filter((p) => !p.primary && !istMinusFarbtreffer(card, p.seite));
    const ziel = besterPlatz(card, frei.filter((p) => fenster.get(card.id)?.has(p.tag.matchdayIndex))) ?? besterPlatz(card, frei);
    if (ziel) ziel.primary = card;
    else if (!legeUm(card, new Set())) {
      // Kein farbfremder Platz mehr in der ganzen Saison: die Pflicht (alle Minuskarten spielen) geht vor.
      const notfalls = besterPlatz(card, plaetze.filter((p) => !p.primary));
      if (notfalls) notfalls.primary = card;
    }
  }

  // Pluskarten: groesste zuerst auf den wertvollsten erlaubten Platz.
  const total = plusAlle.length;
  const grenzen = [1, 2, 3].map((d) => Math.round((input.spieltageGesamt * d) / 3));
  const deckel = grenzen.map((bis, i) => (i === 2 ? total : Math.ceil(pluskartenAnteilBis(bis, input.spieltageGesamt, input.charakter) * total) + 1));
  const karteAmTag = (matchdayIndex: number, filter: (c: FormCardSeasonPlanCard) => boolean) =>
    plaetze.filter((p) => p.tag.matchdayIndex === matchdayIndex).flatMap((p) => [p.primary, p.secondary]).filter((c) => c != null && c.value > 0 && filter(c)).length;
  const verplantBis = (bis: number) =>
    plusBenutzt + plaetze.filter((p) => p.tag.matchdayIndex <= bis).flatMap((p) => [p.primary, p.secondary]).filter((c) => c != null && c.value > 0).length;
  const imDrittelErlaubt = (matchdayIndex: number) => grenzen.every((bis, i) => matchdayIndex > bis || verplantBis(bis) < deckel[i]!);

  /** Phase 0: die Tabelle aus dem Konzept. Phase 1: gelockert, damit nichts liegen bleibt. */
  const erlaubt = (card: FormCardSeasonPlanCard, platz: Seitenplatz, phase: 0 | 1) => {
    const { tag, seite } = platz;
    const stark = card.value >= STARKE_KARTE_AB;
    const plusHeute = karteAmTag(tag.matchdayIndex, () => true);
    if (!imDrittelErlaubt(tag.matchdayIndex)) return false;
    if (phase === 1) {
      if (plusHeute >= 2) return false;
      if (seite.aussicht === "aussenseiter") return !stark;
      return !stark || tag.stufe !== "normal" || seite.aussicht === "offen";
    }
    if (tag.stufe === "schluessel") {
      if (plusHeute >= 2) return false;
      if (seite.aussicht === "offen") return true;
      if (seite.aussicht === "favorit") return !stark && plusHeute === 0;
      return tag.ueberraschung && card.value >= 8 && karteAmTag(tag.matchdayIndex, (c) => c.value >= STARKE_KARTE_AB) === 0;
    }
    if (beste.has(card.id) || plusHeute >= 1 || seite.aussicht !== "offen") return false;
    return tag.stufe === "wichtig" || !stark;
  };

  // Drei Durchlaeufe: zuerst warten die starken Karten auf ein passendes Duell (Farbe), dann alle nach den Regeln, dann gelockert.
  const durchlaeufe = [
    { nur: (c: FormCardSeasonPlanCard) => c.value >= STARKE_KARTE_AB, phase: 0, farbe: true },
    { nur: () => true, phase: 0, farbe: false },
    { nur: () => true, phase: 1, farbe: false },
  ] as const;
  let rest: FormCardSeasonPlanCard[] = plus;
  for (const lauf of durchlaeufe) {
    const uebrig: FormCardSeasonPlanCard[] = [];
    for (const card of rest) {
      if (!lauf.nur(card)) {
        uebrig.push(card);
        continue;
      }
      const passt = (p: Seitenplatz) => (!lauf.farbe || passtFarbe(card, p)) && erlaubt(card, p, lauf.phase);
      const primaer = besterPlatz(card, plaetze.filter((p) => !p.primary && passt(p)));
      const sekundaer = besterPlatz(card, plaetze.filter((p) => p.primary && !p.secondary && passt(p)));
      if (sekundaer && (!primaer || wert(card, sekundaer) > wert(card, primaer))) sekundaer.secondary = card;
      else if (primaer) primaer.primary = card;
      else uebrig.push(card);
    }
    rest = uebrig;
  }
  // Was dann noch uebrig ist (Saisonende), nimmt jeden freien Platz.
  for (const card of rest) {
    const primaer = besterPlatz(card, plaetze.filter((p) => !p.primary));
    const sekundaer = besterPlatz(card, plaetze.filter((p) => p.primary && !p.secondary));
    if (sekundaer && (!primaer || wert(card, sekundaer) > wert(card, primaer))) sekundaer.secondary = card;
    else if (primaer) primaer.primary = card;
  }

  // Farbe: zwei Karten derselben Klasse (stark/klein, reserviert/frei) tauschen die Plaetze, wenn beide dadurch mehr bringen.
  // Die Regeln je Platz und Spieltag bleiben so unveraendert.
  const klasse = (c: FormCardSeasonPlanCard) => `${c.value >= STARKE_KARTE_AB}|${beste.has(c.id)}|${c.value >= 8}`;
  const belegt = plaetze.flatMap((platz) => (["primary", "secondary"] as const).filter((role) => (platz[role]?.value ?? 0) > 0).map((role) => ({ platz, role })));
  const punkte = (card: FormCardSeasonPlanCard, platz: Seitenplatz) => wert(card, platz);
  for (let runde = 0; runde < 3; runde += 1) {
    let getauscht = false;
    for (let i = 0; i < belegt.length; i += 1) {
      for (let j = i + 1; j < belegt.length; j += 1) {
        const a = belegt[i]!;
        const b = belegt[j]!;
        const ka = a.platz[a.role]!;
        const kb = b.platz[b.role]!;
        if (ka.color === kb.color || klasse(ka) !== klasse(kb)) continue;
        if (punkte(kb, a.platz) + punkte(ka, b.platz) > punkte(ka, a.platz) + punkte(kb, b.platz) + 1e-9) {
          a.platz[a.role] = kb;
          b.platz[b.role] = ka;
          getauscht = true;
        }
      }
    }
    if (!getauscht) break;
  }

  // --- Sicherungen fuer HEUTE -------------------------------------------------------------------
  const heute = plaetze.filter((p) => p.tag.matchdayIndex === input.spieltag);
  const verplant = () => new Set(heute.flatMap((p) => [p.primary?.id, p.secondary?.id]).filter(Boolean) as string[]);

  // Minuskarten-Pflicht. In die passende Farbe nur am letzten Spieltag, wenn es keinen anderen Platz mehr gibt.
  const letzterTag = tage.every((t) => t <= input.spieltag);
  const minusHeute = () => heute.filter((p) => p.primary && p.primary.value < 0).length;
  while (minusHeute() < Math.min(input.pflichtMinusHeute, heute.length, minus.length)) {
    const kandidaten = minus.filter((c) => !verplant().has(c.id));
    const paare = kandidaten.flatMap((card) =>
      heute.filter((p) => (!p.primary || p.primary.value > 0) && (letzterTag || !istMinusFarbtreffer(card, p.seite))).map((platz) => ({ card, platz })),
    );
    const bestes = paare.sort(
      (a, b) => Number(passtFarbe(a.card, a.platz)) - Number(passtFarbe(b.card, b.platz)) || wert(b.card, b.platz) - wert(a.card, a.platz),
    )[0];
    if (!bestes) break;
    if (bestes.platz.primary && !bestes.platz.secondary) bestes.platz.secondary = bestes.platz.primary;
    bestes.platz.primary = bestes.card;
  }

  // Pluskarten: nicht zurueckhinken (Drittel) und am Saisonende nichts liegen lassen.
  const plusHeute = () => heute.flatMap((p) => [p.primary, p.secondary]).filter((c) => c != null && c.value > 0).length;
  const tageDanach = tage.filter((t) => t > input.spieltag).length;
  const mindestensTempo = Math.floor(pluskartenAnteilBis(input.spieltag, input.spieltageGesamt, input.charakter) * total) - 1 - plusBenutzt;
  const mindestensEnde = plus.length - tageDanach * 2;
  const mindestens = Math.min(plus.length, Math.max(mindestensTempo, mindestensEnde));
  while (plusHeute() < mindestens) {
    const amEnde = plusHeute() < mindestensEnde;
    // Unterwegs die kleinste noch nicht reservierte Karte, am Ende die groesste; bei gleichem Wert die, die farblich am besten passt.
    const karten = plus.filter((c) => !verplant().has(c.id) && (amEnde || !beste.has(c.id)));
    const zielWert = (amEnde ? karten[0] : karten[karten.length - 1])?.value;
    const paare = karten
      .filter((c) => c.value === zielWert)
      .flatMap((card) => heute.filter((p) => !p.primary || !p.secondary).map((platz) => ({ card, platz })));
    const bestes = paare.sort((a, b) => wert(b.card, b.platz) - wert(a.card, a.platz))[0];
    if (!bestes) break;
    if (!bestes.platz.primary) bestes.platz.primary = bestes.card;
    else bestes.platz.secondary = bestes.card;
  }

  const zuordnung: SchluesselPlan["zuordnung"] = new Map();
  for (const platz of plaetze) {
    for (const role of ["primary", "secondary"] as const) {
      const card = platz[role];
      if (card) zuordnung.set(card.id, { matchdayIndex: platz.tag.matchdayIndex, side: platz.seite.side, role });
    }
  }
  const platzHeute = (side: KartenSeiteId): KartenPlatz => {
    const p = heute.find((x) => x.seite.side === side);
    return { side, primary: p?.primary?.id ?? null, secondary: p?.secondary?.id ?? null };
  };
  return { zuordnung, heute: { d1: platzHeute("d1"), d2: platzHeute("d2") } };
}
