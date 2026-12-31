/**
 * DUELLE KLUG SPIELEN (27.12., Regel `kiDuell`, Doku `docs/regeln/ki-duell.md`).
 *
 * Eine Lage je Spieltag und Klub, gemeinsam fuer Aufstellung, Kapitaen und Intensitaet: Wer ist der Gegner, wie weit liegen wir im
 * LIGA-Rang der Disziplin auseinander, zaehlt das Spiel 2 oder 3 Punkte, ist es ein Schluesselspiel. Gelesen wird ueber
 * `baueKartenLage` (Tabelle, Spielplan, Disziplinraenge, eigene Scoutberichte), also nur Wissen, das der Klub wirklich hat.
 *
 * NICHT VORHERSEHBAR (Chris 27.12.): „sobald das ein knappes Spiel ist, die KI immer volle Kanne reingeht … dann weiß ich ja, okay, es ist ein
 * knappes Spiel, die geben Vollgas“. Die Lage verschiebt nur die NEIGUNG: Vollgas ist eine Wahrscheinlichkeit aus Auftrag, Manager-Typ,
 * Frische, Verletzungsgefahr, Tabellenlage und naechstem Spieltag; dazu gelegentlich ein Bluff (offenes Duell liegen lassen, als
 * Aussenseiter alles riskieren). Seitengewicht und Schonung streuen ebenfalls.
 *
 * NICHT PERFEKT: jeder Manager verschaetzt sich (Fehler in Raengen) und uebersieht manchmal ein Duell (dann `normal` wie bisher),
 * je nach `kiManagerGuete`. Zufall nur geseedet (Saison, Klub, Spieltag, Disziplin): Neuladen aendert nichts.
 */
import { seededKarten, planeKartenStufen, stehtEtwasAufDemSpiel, type KartenCharakter, type KartenLage, type KartenSeiteId, type KartenStufe } from "@/lib/ai/ai-form-card-key-games";
import { baueKartenLage } from "@/lib/ai/ai-form-card-lage";
import { kiManagerGuete } from "@/lib/ai/ki-kraefte-schonen";
import { kiStufenProfilFuer } from "@/lib/ai/ki-stufe-werte";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { kiDuellAktivFuer } from "@/lib/resolve/ki-duell";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { KI_PUSH_DECKEL_SEITEN_FATIGUE, KI_SCHONEN_AB_SEITEN_FATIGUE, type KiIntensitaet } from "@/lib/ai/ki-schonung-reha-regeln";

/**
 * Stellschrauben. Startwerte, keine Deckel; gemessen mit `scripts/miss-ki-duell.ts` (Aufstellungen auf einer Kopie nachspielen).
 * @stellschraube
 */
export const KI_DUELL_WERTE = {
  /** Bis zu diesem Raengeabstand ist ein Duell offen (laut Befund 27.12. gewinnt der Bessere ab 5 Raengen 83 %). */
  offenBis: 4,
  /** Ab diesem Abstand ist es klar. */
  klarAb: 10,
  /** Seitengewicht der Zuteilung: offene Duelle ziehen die Besten an. Bei 3 Punkten zaehlt die offene Seite noch mehr. */
  gewicht: { offen: 1.35, offenDreiPunkte: 1.55, favorit: 0.85, favoritKlar: 0.6, aussenseiter: 0.65, aussenseiterKlar: 0.4 },
  /** Abzug (Anteil am Disziplinwert) fuer die Stammkraefte der Seite, damit Ersatz und Nachwuchs spielen. */
  schonAbzug: { favorit: 0, favoritKlar: 0.12, aussenseiter: 0.14, aussenseiterKlar: 0.3 },
  /** Entschiedene Duelle: muede Stammkraefte (ab dieser Erschoepfung) verlieren je Punkt darueber so viele Staerkepunkte. */
  muedeAb: 18,
  muedeAbzug: 0.6,
  /** Wer oft Vollgas gibt, rotiert in entschiedenen Duellen auch staerker (Chris 27.12.: der Draufgaenger „ist nicht dumm und weiß das“). */
  muedeTyp: { draufgaenger: 1.8, hitzkopf: 1.3, taktiker: 1, ruhig: 1 },
  /** Ab dieser Seiten-Erschoepfung wird in klaren Duellen meist geschont (conserve). */
  schonenAb: { favorit: 22, favoritKlar: 12, aussenseiter: 20, aussenseiterKlar: 10 },
  /** Wahrscheinlichkeit zu schonen: ueber der Schwelle bzw. darunter. */
  schonen: { ueber: 0.75, unter: 0.12 },
  /**
   * Grundneigung zu Vollgas je Auftrag. Bewusst nah beieinander (Chris 27.12.: „nicht so super vorhersehbar“): Manager-Typ, Tagesform,
   * Frische, Tabelle und naechster Spieltag entscheiden mehr als der Rangabstand.
   */
  vollgas: { offen: 0.78, favorit: 0.28, favoritKlar: 0.14, aussenseiter: 0.28, aussenseiterKlar: 0.14, normal: 0.3 },
  /** Verschiebung je Manager-Typ, in jeder Lage (in klaren Duellen mal `klarAnteil`). */
  vollgasTyp: { draufgaenger: 0.2, hitzkopf: 0.12, taktiker: -0.05, ruhig: -0.2 },
  klarAnteil: 0.35,
  /** Tagesform des Managers: ein fester Wurf je Klub und Spieltag, der die Neigung beider Seiten um bis zu so viel verschiebt. */
  tagesform: 0.25,
  /** Bluff je Manager-Typ: offenes Duell liegen lassen bzw. als Aussenseiter alles riskieren. */
  bluff: {
    schonen: { draufgaenger: 0.06, hitzkopf: 0.06, taktiker: 0.18, ruhig: 0.12 },
    alles: { draufgaenger: 0.14, hitzkopf: 0.1, taktiker: 0.07, ruhig: 0.03 },
  },
  /**
   * Kaderbelastung (Anteil muede oder verletzt): ab `bremseAb` nimmt der Manager Tempo heraus, ab `stoppAb` gibt er kein Vollgas mehr.
   * Der Draufgaenger haelt mehr aus und pusht bis zu einer etwas hoeheren Seiten-Erschoepfung, bremst aber auch (Chris 27.12.).
   */
  kader: {
    muedeAb: 40,
    bremseAb: { draufgaenger: 0.27, hitzkopf: 0.24, taktiker: 0.2, ruhig: 0.15 },
    stoppAb: { draufgaenger: 0.55, hitzkopf: 0.5, taktiker: 0.45, ruhig: 0.38 },
  },
  /** Vollgas nur bis zu diesem Seiten-Schnitt der Erschoepfung. */
  vollgasBis: { draufgaenger: 33, hitzkopf: 32, taktiker: KI_PUSH_DECKEL_SEITEN_FATIGUE, ruhig: 27 },
  /** Seitengewicht und Schonabzug streuen um diesen Anteil. */
  streuung: 0.25,
  /** Kapitaen: Neigung je Auftrag (offen zuerst). */
  kapitaen: { offen: 1.3, favorit: 0.75, favoritKlar: 0.5, aussenseiter: 0.55, aussenseiterKlar: 0.2, normal: 1 },
} as const;

export type KiDuellAuftrag = "offen" | "favorit" | "favoritKlar" | "aussenseiter" | "aussenseiterKlar" | "normal";

export type SpieltagsSeite = {
  side: KartenSeiteId;
  disciplineId: string;
  playerCount: number;
  eigenRang: number | null;
  gegnerRang: number | null;
  /** Abstand aus Sicht des Klubs (positiv = wir sind besser), samt Fehleinschaetzung; `null` = unbekannt. */
  abstand: number | null;
  punkte: 2 | 3;
  auftrag: KiDuellAuftrag;
  /** Bluff dieses Spieltags: `alles` = trotz Aussenseiterrolle voll, `zurueck` = offenes Duell liegen lassen. */
  bluff: "alles" | "zurueck" | null;
  /** Fester Zufallsfaktor um 1 fuer Gewicht und Schonabzug. */
  laune: number;
  /** Wie stark der Manager in entschiedenen Duellen Muede draussen laesst (`muedeTyp`); fehlt = 1. */
  rotation?: number;
};

export type SpieltagsLage = {
  stufe: KartenStufe;
  charakter: KartenCharakter;
  ligaGroesse: number;
  /** Der naechste Spieltag ist ein Schluesselspiel: heute eher Kraefte sparen. */
  naechstesIstSchluessel: boolean;
  /** Tagesform des Managers (-1 bis 1), gleich fuer beide Seiten des Spieltags. */
  tagesform: number;
  /** Fuer den Klub geht noch um etwas (Aufstieg, Klassenerhalt, Saisonziel in Reichweite). */
  stehtWasAufDemSpiel: boolean;
  seiten: Partial<Record<KartenSeiteId, SpieltagsSeite>>;
};

/** Seitengewicht der globalen Zuteilung. */
export function duellGewichtVon(seite: SpieltagsSeite | undefined): number {
  if (!seite || seite.auftrag === "normal") return 1;
  const basis = seite.auftrag === "offen" && seite.punkte === 3 ? KI_DUELL_WERTE.gewicht.offenDreiPunkte : KI_DUELL_WERTE.gewicht[seite.auftrag];
  return basis * seite.laune;
}

/** Abzug auf den Auswahlwert einer Stammkraft dieser Seite (Ersatz soll spielen). `staerke` = Disziplinwert, `erschoepfung` = Fatigue. */
export function duellSchonAbzug(seite: SpieltagsSeite | undefined, input: { staerke: number; erschoepfung: number }): number {
  if (!seite || seite.auftrag === "normal" || seite.auftrag === "offen") return 0;
  const anteil = KI_DUELL_WERTE.schonAbzug[seite.auftrag] * Math.max(0, input.staerke);
  // Aussenseiter schonen ihre Stammkraefte ohnehin (`schonAbzug`); dort zaehlt die Muedigkeit nur fuer Manager, die viel rotieren.
  const favorit = seite.auftrag === "favorit" || seite.auftrag === "favoritKlar";
  const rotation = favorit ? (seite.rotation ?? 1) : (seite.rotation ?? 1) - 1;
  const muede = Math.max(0, input.erschoepfung - KI_DUELL_WERTE.muedeAb) * KI_DUELL_WERTE.muedeAbzug * rotation;
  return (anteil + muede) * seite.laune;
}

/** Abstand in Raengen aus Sicht des Klubs; bei Vierer-Gruppen gegen den staerksten bzw. schwaechsten Gegner. */
export function duellAbstand(eigenRang: number, gegnerRaenge: readonly number[]): number {
  const bester = Math.min(...gegnerRaenge);
  const schwaechster = Math.max(...gegnerRaenge);
  if (eigenRang < bester) return bester - eigenRang;
  if (eigenRang > schwaechster) return schwaechster - eigenRang;
  return 0;
}

export function auftragAusAbstand(abstand: number): KiDuellAuftrag {
  const betrag = Math.abs(abstand);
  if (betrag <= KI_DUELL_WERTE.offenBis) return "offen";
  if (abstand > 0) return betrag >= KI_DUELL_WERTE.klarAb ? "favoritKlar" : "favorit";
  return betrag >= KI_DUELL_WERTE.klarAb ? "aussenseiterKlar" : "aussenseiter";
}

function baueLage(context: LegacyLineupLoadedContext): SpieltagsLage | null {
  const gameState = context.gameState;
  if (!gameState || !kiDuellAktivFuer(gameState, context.matchdayId)) return null;
  const karten: KartenLage | null = baueKartenLage(context);
  if (!karten) return null;
  const spiel = karten.spiele.find((s) => s.matchdayId === context.matchdayId);
  if (!spiel || spiel.gegnerIds.length === 0) return null;
  const stufen = planeKartenStufen(karten);
  const heuteIndex = stufen.findIndex((t) => t.matchdayId === context.matchdayId);
  const stufe = stufen[heuteIndex]?.stufe ?? "normal";
  const naechstesIstSchluessel = stufen[heuteIndex + 1]?.stufe === "schluessel";
  const guete = kiManagerGuete(gameState, karten.teamId);
  // Guete liegt zwischen 0,25 (grob) und 1,35 (sorgfaeltig).
  const stufenProfil = kiStufenProfilFuer(gameState, karten.teamId);
  const unschaerfe = stufenProfil?.unschaerfe ?? Math.max(0, Math.round(2.6 - 1.7 * guete));
  const uebersieht = stufenProfil?.uebersieht ?? Math.max(0.03, Math.min(0.25, 0.3 - 0.2 * guete));

  const seiten: SpieltagsLage["seiten"] = {};
  for (const seite of spiel.seiten) {
    const gegnerRaenge = seite.gegnerRaenge?.length ? seite.gegnerRaenge : seite.gegnerRang != null ? [seite.gegnerRang] : [];
    const basis = {
      side: seite.side,
      disciplineId: seite.disciplineId,
      playerCount: seite.playerCount,
      eigenRang: seite.eigenRang,
      gegnerRang: seite.gegnerRang,
      punkte: siegPunkteFuer(gameState, context.matchdayId, seite.playerCount) >= 3 ? (3 as const) : (2 as const),
      rotation: KI_DUELL_WERTE.muedeTyp[karten.charakter],
    };
    const saat = `duell|${karten.seed}|${karten.teamId}|${context.matchdayId}|${seite.disciplineId}`;
    const laune = 1 + (seededKarten(`laune|${saat}`) * 2 - 1) * KI_DUELL_WERTE.streuung;
    if (seite.eigenRang == null || gegnerRaenge.length === 0) {
      seiten[seite.side] = { ...basis, abstand: null, auftrag: "normal", bluff: null, laune };
      continue;
    }
    const fehler = Math.round((seededKarten(`fehler|${saat}`) * 2 - 1) * unschaerfe);
    // Ein gescouteter Ausnahmespieler dreht kleine Duelle.
    const peak = seite.gegnerPeak && seite.playerCount <= 3 ? 4 : 0;
    const abstand = duellAbstand(seite.eigenRang, gegnerRaenge) + fehler - peak;
    let auftrag = auftragAusAbstand(abstand);
    let bluff: SpieltagsSeite["bluff"] = null;
    const wurf = seededKarten(`bluff|${saat}`);
    if (auftrag === "aussenseiter" || auftrag === "aussenseiterKlar") {
      // Aussenseiter, die alles riskieren: im Schluesselspiel immer oefter, sonst nach Manager-Typ.
      const mut = KI_DUELL_WERTE.bluff.alles[karten.charakter] + (stufe === "schluessel" ? 0.3 : 0);
      if (wurf < mut) [auftrag, bluff] = ["offen", "alles"];
    } else if (auftrag === "offen" && stufe !== "schluessel" && wurf < KI_DUELL_WERTE.bluff.schonen[karten.charakter]) {
      bluff = "zurueck";
      auftrag = "normal";
    }
    if (bluff === null && seededKarten(`uebersehen|${saat}`) < uebersieht) auftrag = "normal";
    seiten[seite.side] = { ...basis, abstand, auftrag, bluff, laune };
  }
  return {
    stufe,
    charakter: karten.charakter,
    ligaGroesse: karten.ligaTeamIds.length,
    naechstesIstSchluessel,
    tagesform: seededKarten(`tagesform|${karten.seed}|${karten.teamId}|${context.matchdayId}`) * 2 - 1,
    stehtWasAufDemSpiel: stehtEtwasAufDemSpiel(karten),
    seiten,
  };
}

/**
 * Intensitaet einer Seite: aus Neigung und festem Zufall je Klub und Spieltag, nie allein aus dem Rangabstand. Ab
 * `KI_SCHONEN_AB_SEITEN_FATIGUE` immer geschont (R2), Vollgas nur bis `KI_PUSH_DECKEL_SEITEN_FATIGUE` und nie mit duennem Kader (R1).
 */
export function bestimmeDuellIntensitaet(input: {
  lage: Pick<SpieltagsLage, "stufe" | "charakter" | "naechstesIstSchluessel" | "stehtWasAufDemSpiel" | "tagesform">;
  seite: SpieltagsSeite;
  avgSideFatigue: number;
  /** Hoechstes Verletzungsrisiko (Prozent) unter den Aufgestellten der Seite. */
  maxVerletzungsRisiko: number;
  duennerKader: boolean;
  saat: string;
  /** Anteil des Kaders, der muede (ab `KI_DUELL_WERTE.kader.muedeAb`) oder verletzt ist (0 bis 1). */
  kaderBelastung?: number;
  /** `kiManagerGuete`: sorgfaeltige (hohe) Manager achten staerker auf die Verletzungsgefahr. */
  vorsichtig: number;
  pushDeckel?: number;
}): KiIntensitaet {
  const avg = Number.isFinite(input.avgSideFatigue) ? input.avgSideFatigue : 0;
  if (avg >= KI_SCHONEN_AB_SEITEN_FATIGUE) return "conserve";
  const { seite, lage } = input;
  const wurf = seededKarten(`intensitaet|${input.saat}`);
  if (seite.bluff === "zurueck") return wurf < 0.5 ? "conserve" : "normal";

  const offen = seite.auftrag === "offen";
  const anteil = offen || seite.auftrag === "normal" ? 1 : KI_DUELL_WERTE.klarAnteil;
  let vollgas = KI_DUELL_WERTE.vollgas[seite.auftrag] + (KI_DUELL_WERTE.vollgasTyp[lage.charakter] + KI_DUELL_WERTE.tagesform * lage.tagesform) * anteil;
  if (avg <= 12) vollgas += 0.1 * anteil;
  else if (avg > 24) vollgas -= 0.15;
  if (input.maxVerletzungsRisiko >= 10) vollgas -= 0.15 * input.vorsichtig;
  if (offen && lage.stufe === "schluessel") vollgas += 0.15;
  else if (lage.naechstesIstSchluessel) vollgas -= 0.2 * anteil;
  if (offen && !lage.stehtWasAufDemSpiel) vollgas -= 0.15;
  if (seite.bluff === "alles") vollgas = 0.8;
  // Auch ein Draufgaenger ist nicht dumm: bricht ihm der Kader weg, nimmt er das Tempo heraus.
  const belastung = input.kaderBelastung ?? 0;
  const bremseAb = KI_DUELL_WERTE.kader.bremseAb[lage.charakter];
  const stoppAb = KI_DUELL_WERTE.kader.stoppAb[lage.charakter];
  if (belastung >= stoppAb) vollgas = 0;
  else if (belastung > bremseAb) vollgas *= 1 - (belastung - bremseAb) / (stoppAb - bremseAb);
  // Duenner Kader sperrt Vollgas (R1). Nur der Draufgaenger traut sich trotzdem, solange kaum einer muede oder verletzt ist.
  const duennErlaubt = lage.charakter === "draufgaenger" && belastung <= bremseAb;
  const darfVollgas = (!input.duennerKader || duennErlaubt) && avg <= (input.pushDeckel ?? KI_DUELL_WERTE.vollgasBis[lage.charakter]);
  if (darfVollgas && wurf < Math.min(0.85, vollgas)) return "push";

  if (seite.auftrag === "offen" || seite.auftrag === "normal") return "normal";
  const ueber = avg >= KI_DUELL_WERTE.schonenAb[seite.auftrag];
  return seededKarten(`schonen|${input.saat}`) < (ueber ? KI_DUELL_WERTE.schonen.ueber : KI_DUELL_WERTE.schonen.unter) ? "conserve" : "normal";
}

const LAGE_MEMO = new WeakMap<LegacyLineupLoadedContext, { lage: SpieltagsLage | null }>();

/** Die Lage des Klubs an diesem Spieltag; `null`, wenn die Regel nicht gilt oder es keinen Gegner gibt (dann wie vorher). */
export function baueSpieltagsLage(context: LegacyLineupLoadedContext): SpieltagsLage | null {
  const gemerkt = LAGE_MEMO.get(context);
  if (gemerkt) return gemerkt.lage;
  const lage = baueLage(context);
  LAGE_MEMO.set(context, { lage });
  return lage;
}
