/**
 * VERHANDLUNG MIT GEDULD (21.12., Stempel `seasonState.verhandlungGeduld`, Regel `lib/resolve/verhandlung-geduld.ts`, Doku `docs/regeln/verhandlung-geduld.md`).
 *
 * Chris 21.12.: Transfers sind wie im Football Manager eine Verhandlung in mehreren Runden. Die Verkaeufer-KI macht ihren Wunschvorschlag, der Spieler schiebt Regler und verhandelt nach.
 * Kleine Abweichungen nimmt das Team an oder beantwortet sie mit einem Gegenangebot, groessere kosten Geduld, bei grossem Abstand kommt ein „letztes Angebot“, ist es weit daneben,
 * scheitert die Verhandlung und das Team ist fuer eine Weile gesperrt. Nicht zu leicht und nicht unschaffbar. Ohne Wuerfel: dieselbe Eingabe gibt dieselbe Antwort.
 *
 * Gemessen wird der ABSTAND = 1 - Barwert des Gebots / Richtpreis (Barwert = Sofortbetrag voll, Raten abgezinst nach Kassenlage des Verkaeufers, `ratenBarwert`).
 * Alle Schwellen stehen an EINER Stelle (`VERHANDLUNG`), sind Vorschlaege und ungemessen. Rein, ohne schwere Abhaengigkeiten: das Profil darf das Modul im Browser laden.
 *
 * VERDECKTER SPIELRAUM (Stempel `verhandlungSpielraum`, `SPIELRAUM`, `verhandlungsKontext`): jeder Verkaeufer hat eine Schmerzgrenze UNTER seinem Wunschpreis (Spielraum je Klub, Kassenlage, Abgabedruck und
 * Paar-Laune verschieden, nie sichtbar). Bis zur Schmerzgrenze nimmt er an; darueber bewegt sich sein Gegenangebot Runde fuer Runde auf den Kaeufer zu (nie sofort der volle Preis, nie unter der Schmerzgrenze).
 * Dazu eine Vorliebe je Klub (Geld jetzt oder Raten), die den Abzinsungssatz der Raten verschiebt und in einem Satz angedeutet wird. Ohne den Stempel gilt die alte feste Toleranz (`annehmenBis`).
 */
import { KLUB_GEDAECHTNIS_ZAHLEN, klubTischWirkung } from "@/lib/klub/klub-beziehung";
import type { GameState, VerhandlungsStand, ContractShape } from "@/lib/data/olyDataTypes";
import {
  abloeseSaisonNr,
  abzinsungssatz,
  ratenAnteilDerSaison,
  ratenBarwert,
  ratenFaktor,
  verkaeuferKassenlage,
  verkaeuferRatenUrteil,
  type VerkaeuferKassenlage,
} from "@/lib/finance/abloese-raten";

export const VERHANDLUNG = {
  /** Bis zu diesem Abstand nimmt das Team das Gebot an (kleine Abweichung gibt es geschenkt). */
  annehmenBis: 0.03,
  /** Bis hier ist es ein kleiner Abstand: Gegenangebot, kostet wenig Geduld. */
  kleinBis: 0.10,
  /** Bis hier ein mittlerer Abstand: Gegenangebot, kostet viel Geduld. Darueber (bis `letztesBis`) kommt das „letzte Angebot“. */
  mittelBis: 0.20,
  /** Darueber scheitert die Verhandlung sofort (das Team bricht ab und ist gesperrt). */
  letztesBis: 0.30,
  geduldStart: 100,
  kostenKlein: 10,
  kostenMittel: 25,
  /** Zusatzkosten, wenn das neue Gebot weniger wert ist als das vorige (das Team fuehlt sich veralbert). */
  kostenVerschlechterung: 25,
  /** So viel Geduld kehrt je gespieltem Spieltag zurueck (auch zwischen zwei Verhandlungen mit demselben Team). */
  erholungJeSpieltag: 10,
  /** Geduld nach einem Abbruch durch das Team; dazu Sperre. */
  geduldNachAbbruch: 30,
  sperreSpieltageAbbruch: 3,
  /** Wer ein „letztes Angebot“ ablehnt, muss einen Spieltag warten. */
  sperreSpieltageAbgelehnt: 1,
} as const;

/** Regler im Angebotskasten (Chris 21.12.): Ablöse, Sofortbetrag und Boni in 0,5er-Schritten, Gehalt in 0,1er-Schritten (Vertragsgespraech), Weiterverkaufsanteil in 5-%-Schritten (nur vorbereitet, noch kein Baustein). */
export const REGLER = {
  abloeseSchritt: 0.5,
  bonusSchritt: 0.5,
  gehaltSchritt: 0.1,
  weiterverkaufProzentSchritt: 5,
  ratenMax: 5,
} as const;

/**
 * VERDECKTER SPIELRAUM (Vorschlag, ungemessen). Spielraum = Anteil des Wunschpreises, den der Verkaeufer noch nachlaesst: Basis + Kassenlage + Abgabedruck + Paar-Laune, zwischen `min` und `max`.
 * Die Baender (klein, mittel, letztes) liegen ueber dem Spielraum (bei typischen 3 % wie die alten 10/20/30 %). Das Gegenangebot gibt je Runde einen Teil der Luecke zwischen seiner letzten
 * Forderung und seiner Schmerzgrenze nach: `nachgebenFern` bei weitem Abstand, `nachgebenNah` nahe der Schmerzgrenze, mit schwindender Geduld (unter `ermuedungUnter`) nur noch `ermuedung` davon.
 */
export const SPIELRAUM = {
  basis: 0.02,
  lage: { komfortabel: 0, normal: 0.01, knapp: 0.02, geldnot: 0.04 },
  druck: 0.03,
  laune: 0.015,
  min: 0.005,
  max: 0.1,
  kleinPlus: 0.07,
  mittelPlus: 0.17,
  letztesPlus: 0.27,
  nachgebenFern: 0.3,
  nachgebenNah: 0.7,
  ermuedung: 0.6,
  ermuedungUnter: 50,
  /** Das „letzte Angebot“ liegt um diesen Anteil des Spielraums unter dem Wunschpreis (also knapp ueber der Schmerzgrenze). */
  letztesAnteil: 0.5,
  /** Vorliebe Geld jetzt: Raten werden strenger abgezinst (Faktor auf den Satz); Vorliebe Raten: milder. */
  satzCash: 1.5,
  satzRaten: 0.5,
} as const;

export type VerkaeuferVorliebe = "cash" | "raten" | "neutral";

/** Stabiler Hash 0 bis 1 aus Text (FNV-1a, kein Wuerfel): dieselbe Eingabe gibt immer dieselbe Zahl. */
export function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Die Vorliebe eines Klubs fuer Zahlweisen. Aus Kasse und Klubwesen (Hash der Team-Id, bleibt ueber die Saisons gleich): Geldnot und knappe Kasse wollen Geld jetzt (investieren, Loecher stopfen),
 * ein reicher Klub plant meist ueber Raten (mehr Gehalt ausgeben) oder will mit dem Bargeld investieren, ein Klub im Mittelfeld ist je nach Wesen so oder so.
 */
export function verkaeuferVorliebe(lage: VerkaeuferKassenlage, teamId: string): VerkaeuferVorliebe {
  if (lage === "geldnot" || lage === "knapp") return "cash";
  const wesen = hash01(`klub:${teamId}`);
  if (lage === "komfortabel") return wesen < 0.6 ? "raten" : "cash";
  return wesen < 0.3 ? "raten" : wesen < 0.7 ? "neutral" : "cash";
}

export type VerhandlungsKontext = {
  /** Gilt der Stempel `verhandlungSpielraum`? Sonst feste Toleranz und voller Richtpreis als Gegenangebot. */
  neu: boolean;
  lage: VerkaeuferKassenlage;
  vorliebe: VerkaeuferVorliebe;
  /** Jaehrlicher Abzinsungssatz der Raten dieses Klubs (nach Kassenlage und Vorliebe). */
  satz: number;
  /** Verdeckt: Anteil des Wunschpreises, den der Verkaeufer nachlaesst. */
  spielraum: number;
  richtpreis: number;
};

/** Der Spielraum dieses Verkaeufers gegenueber diesem Kaeufer (Hash aus Kaeufer, Verkaeufer, Spieler, Saison; kein Wuerfel). */
export function spielraumFuer(eingabe: { lage: VerkaeuferKassenlage; druck: boolean; verkaeuferTeamId: string; kaeuferTeamId: string; playerId: string; seasonId: string }): number {
  const laune = (hash01(`${eingabe.kaeuferTeamId}|${eingabe.verkaeuferTeamId}|${eingabe.playerId}|${eingabe.seasonId}`) * 2 - 1) * SPIELRAUM.laune;
  const roh = SPIELRAUM.basis + SPIELRAUM.lage[eingabe.lage] + (eingabe.druck ? SPIELRAUM.druck : 0) + laune;
  return Math.round(Math.max(SPIELRAUM.min, Math.min(SPIELRAUM.max, roh)) * 10000) / 10000;
}

/**
 * Alles, was der Verkaeufer fuer dieses Geschaeft mitbringt (Kassenlage, Vorliebe, Satz, verdeckter Spielraum). `neu: false` = alte Regel (Satz nach Kassenlage, feste Toleranz).
 * `druck`: der Verkaeufer will ihn loswerden (gelistet oder Abgabedruck).
 */
export function verhandlungsKontext(eingabe: {
  neu: boolean;
  richtpreis: number;
  kasse: number;
  jahresgehalt: number;
  verkaeuferTeamId: string;
  kaeuferTeamId: string;
  playerId: string;
  seasonId: string;
  druck: boolean;
  /** VERHANDLUNG-INTERESSEN: Faktor auf den Spielraum (Mitbieter, Rivale: der Verkaeufer gibt weniger nach); fehlt = 1. */
  spielraumFaktor?: number;
}): VerhandlungsKontext {
  const lage = verkaeuferKassenlage(eingabe.kasse, eingabe.jahresgehalt);
  if (!eingabe.neu) return { neu: false, lage, vorliebe: "neutral", satz: abzinsungssatz(lage), spielraum: VERHANDLUNG.annehmenBis, richtpreis: eingabe.richtpreis };
  const vorliebe = verkaeuferVorliebe(lage, eingabe.verkaeuferTeamId);
  const faktor = vorliebe === "cash" ? SPIELRAUM.satzCash : vorliebe === "raten" ? SPIELRAUM.satzRaten : 1;
  return {
    neu: true,
    lage,
    vorliebe,
    satz: Math.round(abzinsungssatz(lage) * faktor * 10000) / 10000,
    spielraum: Math.max(SPIELRAUM.min, Math.round(spielraumFuer({ lage, druck: eingabe.druck, verkaeuferTeamId: eingabe.verkaeuferTeamId, kaeuferTeamId: eingabe.kaeuferTeamId, playerId: eingabe.playerId, seasonId: eingabe.seasonId }) * (eingabe.spielraumFaktor ?? 1) * 10000) / 10000),
    richtpreis: eingabe.richtpreis,
  };
}

export type Zahlweise = { betrag: number; sofort: number; raten: number };

const EPS = 1e-9;
const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Aufrunden auf den Regler-Raster (0,5), damit Wunsch und Gegenangebote auf den Reglern liegen und das Team nie unter seinem Richtpreis landet. */
export function aufRaster(wert: number, schritt: number = REGLER.abloeseSchritt): number {
  return r2(Math.ceil(wert / schritt - EPS) * schritt);
}

/** Der Wunschvorschlag des Verkaeufers: sein Richtpreis, alles sofort (Sofortgeld ist immer mehr wert als Raten). */
export function verhandlungsWunsch(richtpreis: number): Zahlweise {
  const betrag = aufRaster(richtpreis);
  return { betrag, sofort: betrag, raten: 0 };
}

/** Der Wunschvorschlag des Verkaeufers samt Kassenlage, Abzinsungssatz, Geduld und Sperre (Antwort der Route „wunsch“); bei `ok: false` der Grund (`nicht_zu_haben`, `verhandlung_gesperrt`, ...). */
export type VerhandlungsWunsch =
  | {
      ok: true;
      richtpreis: number;
      wunsch: Zahlweise;
      /** Marktwert-Nebel: der Richtpreis ist nur als Spanne bekannt, `richtpreis` und `wunsch` stehen auf ihrer Mitte (`lib/market/richtpreis-nebel.ts`). */
      richtpreisSpanne?: { von: number; bis: number };
      lage: VerkaeuferKassenlage;
      satz: number;
      geduld: number;
      sperreRest: number;
      /** VERHANDLUNG-SPIELRAUM: Vorliebe des Klubs (nur als Wort sichtbar, nie der Spielraum) und der angedeutete Satz dazu; ohne Stempel `neutral` und `null`. */
      vorliebe?: VerkaeuferVorliebe;
      hinweis?: string | null;
      /** S1: was der Spieler bei diesem Wechsel wollen wuerde (Gehalt, Laufzeit, Handgeld) und was der Vorstand des Kaeufers freigibt; nur von der Route gefuellt. */
      paket?: AngebotPaket | null;
      /** VERHANDLUNG-INTERESSEN: die Saetze zu Mitbietern, Rivale und Wechselwunsch dieses Geschaefts (ohne Zahlen); leer ohne Stempel. */
      interessen?: Array<{ art: "mitbieter" | "rivale" | "wechselwunsch" | "ehrgeiz" | "wichtigkeit"; text: string }>;
      /** VERHANDLUNG-KLAUSELN (S7): WORTE (nie Zahlen), wie viel dem Verkaeufer die gerade eingestellten Klauseln wert sind; nur wenn der Kasten sie angefragt hat. */
      klauselWorte?: { weiterverkauf: "kaum" | "etwas" | "spuerbar" | "viel" | null; bonus: "kaum" | "etwas" | "spuerbar" | "viel" | null; spieltag?: "kaum" | "etwas" | "spuerbar" | "viel" | null };
      /** VERHANDLUNG-KLAUSELN (S8): der Spieler hat eine gueltige Ausstiegsklausel; wer mindestens `betrag` sofort bietet, holt ihn ohne Verhandlung (bis Saison `bisSaisonNr`). */
      ausstieg?: { betrag: number; bisSaisonNr: number };
    }
  | { ok: false; grund: string; sperreRest?: number; satz?: string };

/** S1: der Spieler im Angebotskasten. Alles in C je Saison (Gehalt), Handgeld einmalig; `rahmen` = was der Vorstand des Kaeufers fuer diese Saison freigibt (`null` = kein Deckel). */
export type AngebotPaket = {
  gehalt: number;
  laufzeit: number;
  /** Sein Wunsch beim Zahlungsplan (Vorbelegung) und der, den der Wechsel ohne Gespraech bucht. */
  form?: ContractShape;
  standardForm?: ContractShape;
  handgeld: number;
  handgeldKlasse: string | null;
  kasseFrei: number;
  /** Was das eigene laufende Angebot fuer diesen Spieler schon festhaelt (in `kasseFrei` abgezogen), aus demselben Stand. */
  eigenReserviert?: number;
  rahmen: { abloeseFrei: number; gehaltFrei: number } | null;
  /** Der Kaeufer steht unter dem Pflichtkader: dort sperrt der Vorstand nie. */
  unterPflichtkader: boolean;
};

export type VerhandlungsUrteil =
  | { art: "annehmen"; abstand: number; barwert: number }
  | { art: "gegenangebot"; gegen: Zahlweise; geduld: number; abstand: number; barwert: number; stufe: "klein" | "mittel"; forderung?: number }
  | { art: "letztes"; gegen: Zahlweise; geduld: number; abstand: number; barwert: number; forderung?: number }
  | { art: "scheitert"; abstand: number; barwert: number };

/** Abstand eines Gebots zum Richtpreis (0 = der Verkaeufer ist zufrieden, 0,3 = 30 % zu wenig in Sofortgeld gerechnet). */
export function verhandlungsAbstand(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: { betrag: number; sofort?: number | null; raten?: number | null; richtpreis: number; lage: VerkaeuferKassenlage; satz?: number | null; ersteRateSaison?: number | null },
): { abstand: number; barwert: number; sofortAbstand: number; mitRaten: boolean } {
  const z = ratenAnteilDerSaison(gameState, { betrag: eingabe.betrag, raten: eingabe.raten, sofort: eingabe.sofort, ersteRateSaison: eingabe.ersteRateSaison }).zerlegung;
  const barwert = ratenBarwert(z, abloeseSaisonNr(gameState.season.id), eingabe.satz ?? abzinsungssatz(eingabe.lage));
  const richt = Math.max(eingabe.richtpreis, EPS);
  return {
    abstand: Math.max(0, 1 - barwert / richt),
    barwert,
    sofortAbstand: Math.max(0, 1 - z.sofort / richt),
    mitRaten: z.raten.length > 0,
  };
}

/**
 * Das Urteil des Verkaeufers ueber ein Gebot in der laufenden Verhandlung. `geduld` ist die Geduld VOR dieser Antwort (0 bis 100), `vorherBarwert` der Barwert des vorigen Gebots
 * (nur wenn der Kaeufer schon einmal geboten hat). Gegenangebot und letztes Angebot behalten die Zahlweise des Gebots (gleicher Sofortbetrag, gleiche Ratenzahl, hoehere Ratensumme;
 * bei Geldnot alles sofort), auf den Regler-Raster aufgerundet.
 */
export function verhandlungsUrteil(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: {
    betrag: number;
    sofort?: number | null;
    raten?: number | null;
    richtpreis: number;
    lage: VerkaeuferKassenlage;
    geduld: number;
    vorherBarwert?: number | null;
    /** VERHANDLUNG-SPIELRAUM: Kontext des Verkaeufers (verdeckter Spielraum, Vorliebe) und seine letzte Forderung in Sofortgeld; ohne `kontext.neu` gilt die alte feste Toleranz. */
    kontext?: VerhandlungsKontext | null;
    vorherForderung?: number | null;
    ersteRateSaison?: number | null;
  },
): VerhandlungsUrteil {
  if (eingabe.kontext?.neu) return urteilMitSpielraum(gameState, eingabe, eingabe.kontext);
  const a = verhandlungsAbstand(gameState, eingabe);
  const basis = verkaeuferRatenUrteil(gameState, {
    betrag: eingabe.betrag,
    sofort: eingabe.sofort,
    raten: eingabe.raten,
    richtpreis: eingabe.richtpreis,
    lage: eingabe.lage,
    bandUnten: 0,
    ersteRateSaison: eingabe.ersteRateSaison,
  });
  // Bei Geldnot nimmt das Team keine Raten: die Toleranz gilt dort nur fuer den Sofortbetrag.
  const geldnotMitRaten = eingabe.lage === "geldnot" && a.mitRaten;
  const abstand = geldnotMitRaten && a.sofortAbstand > VERHANDLUNG.annehmenBis + EPS ? Math.max(a.abstand, VERHANDLUNG.annehmenBis + 0.001) : a.abstand;
  if (basis.art === "annehmen" || abstand <= VERHANDLUNG.annehmenBis + EPS) return { art: "annehmen", abstand, barwert: a.barwert };
  if (abstand > VERHANDLUNG.letztesBis + EPS) return { art: "scheitert", abstand, barwert: a.barwert };

  const roh: Zahlweise = basis.art === "gegenfordern" ? { betrag: basis.betrag, sofort: basis.sofort, raten: basis.raten } : { betrag: eingabe.richtpreis, sofort: eingabe.richtpreis, raten: 0 };
  const betrag = aufRaster(roh.betrag);
  const gegen: Zahlweise = { betrag, sofort: roh.raten === 0 ? betrag : roh.sofort, raten: roh.raten };

  const verschlechtert = eingabe.vorherBarwert != null && a.barwert < eingabe.vorherBarwert - 0.05;
  const kosten = (abstand <= VERHANDLUNG.kleinBis + EPS ? VERHANDLUNG.kostenKlein : VERHANDLUNG.kostenMittel) + (verschlechtert ? VERHANDLUNG.kostenVerschlechterung : 0);
  const geduld = Math.max(0, Math.min(VERHANDLUNG.geduldStart + KLUB_GEDAECHTNIS_ZAHLEN.geduld.befreundet, eingabe.geduld) - kosten);
  if (abstand > VERHANDLUNG.mittelBis + EPS || geduld <= 0) return { art: "letztes", gegen, geduld: 0, abstand, barwert: a.barwert };
  return { art: "gegenangebot", gegen, geduld, abstand, barwert: a.barwert, stufe: abstand <= VERHANDLUNG.kleinBis + EPS ? "klein" : "mittel" };
}

/** Eine Zahlweise, deren Barwert (fuer diesen Verkaeufer) `ziel` deckt: gleicher Sofortbetrag und gleiche Ratenzahl wie das Gebot, hoehere Ratensumme; bei Geldnot oder ohne Raten alles sofort. Auf den Raster aufgerundet. */
function zahlweiseFuerBarwert(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: { betrag: number; sofort?: number | null; raten?: number | null; ersteRateSaison?: number | null },
  kontext: VerhandlungsKontext,
  ziel: number,
): Zahlweise {
  const z = ratenAnteilDerSaison(gameState, { betrag: eingabe.betrag, raten: eingabe.raten, sofort: eingabe.sofort, ersteRateSaison: eingabe.ersteRateSaison }).zerlegung;
  if (z.raten.length === 0 || kontext.lage === "geldnot") {
    const betrag = aufRaster(ziel);
    return { betrag, sofort: betrag, raten: 0 };
  }
  const kaufSaison = abloeseSaisonNr(gameState.season.id);
  const wartezeit = Math.max(0, z.raten[0]!.saison - kaufSaison);
  const faktor = ratenFaktor(z.raten.length, kontext.satz, wartezeit);
  const ratenSumme = Math.max(0, (ziel - z.sofort) / faktor);
  return { betrag: aufRaster(z.sofort + ratenSumme), sofort: z.sofort, raten: z.raten.length };
}

/**
 * Das Urteil mit verdecktem Spielraum. Schmerzgrenze P = Wunschpreis x (1 - Spielraum): bis dahin Annahme. Darueber gibt der Verkaeufer je Runde einen Teil der Luecke zwischen seiner letzten
 * Forderung und P nach (mehr, je naeher das Gebot an P liegt; mit schwindender Geduld weniger), nie unter P. Das „letzte Angebot“ liegt knapp ueber P und kommt bei grossem Abstand oder
 * leerer Geduld. Baender und Kosten wie bei der festen Toleranz, nur ueber dem Spielraum.
 */
function urteilMitSpielraum(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: {
    betrag: number;
    sofort?: number | null;
    raten?: number | null;
    richtpreis: number;
    lage: VerkaeuferKassenlage;
    geduld: number;
    vorherBarwert?: number | null;
    vorherForderung?: number | null;
    ersteRateSaison?: number | null;
  },
  kontext: VerhandlungsKontext,
): VerhandlungsUrteil {
  const s = kontext.spielraum;
  const a = verhandlungsAbstand(gameState, { ...eingabe, lage: kontext.lage, satz: kontext.satz });
  // Bei Geldnot nimmt das Team keine Raten: die Toleranz gilt dort nur fuer den Sofortbetrag.
  const geldnotMitRaten = kontext.lage === "geldnot" && a.mitRaten;
  const abstand = geldnotMitRaten && a.sofortAbstand > s + EPS ? Math.max(a.abstand, s + 0.001) : a.abstand;
  if (abstand <= s + EPS) return { art: "annehmen", abstand, barwert: a.barwert };
  if (abstand > s + SPIELRAUM.letztesPlus + EPS) return { art: "scheitert", abstand, barwert: a.barwert };

  const richt = eingabe.richtpreis;
  const schmerz = richt * (1 - s);
  const vorher = Math.min(richt, Math.max(schmerz, eingabe.vorherForderung ?? richt));
  const luecke = vorher - schmerz;
  const nahe = Math.max(0, Math.min(1, 1 - (abstand - s) / SPIELRAUM.letztesPlus));

  const verschlechtert = eingabe.vorherBarwert != null && a.barwert < eingabe.vorherBarwert - 0.05;
  const kosten = (abstand <= s + SPIELRAUM.kleinPlus + EPS ? VERHANDLUNG.kostenKlein : VERHANDLUNG.kostenMittel) + (verschlechtert ? VERHANDLUNG.kostenVerschlechterung : 0);
  const geduld = Math.max(0, Math.min(VERHANDLUNG.geduldStart, eingabe.geduld) - kosten);
  const letzt = abstand > s + SPIELRAUM.mittelPlus + EPS || geduld <= 0;

  let ziel: number;
  if (letzt) {
    ziel = Math.min(vorher, Math.max(schmerz, richt * (1 - s * SPIELRAUM.letztesAnteil)));
  } else {
    let anteil = SPIELRAUM.nachgebenFern + (SPIELRAUM.nachgebenNah - SPIELRAUM.nachgebenFern) * nahe;
    if (eingabe.geduld < SPIELRAUM.ermuedungUnter) anteil *= SPIELRAUM.ermuedung;
    ziel = Math.max(schmerz, vorher - anteil * luecke);
  }
  // Nie ueber seiner letzten Forderung (der Raster rundet auf, bei billigen Spielern grob).
  const gegen = zahlweiseFuerBarwert(gameState, eingabe, kontext, ziel);
  if (letzt) return { art: "letztes", gegen, geduld: 0, abstand, barwert: a.barwert, forderung: ziel };
  return { art: "gegenangebot", gegen, geduld, abstand, barwert: a.barwert, stufe: abstand <= s + SPIELRAUM.kleinPlus + EPS ? "klein" : "mittel", forderung: ziel };
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// GEDULD UND SPERRE JE PAAR (Kaeufer, Verkaeufer)
// ---------------------------------------------------------------------------------------------------------------------------------------

type StandQuelle = Pick<GameState, "season" | "seasonState">;

function spieltagJetzt(gameState: Pick<GameState, "season">): number {
  const tag = Number(gameState.season?.currentMatchday);
  return Number.isFinite(tag) ? tag : 0;
}

function standDesPaars(gameState: StandQuelle, kaeuferTeamId: string, verkaeuferTeamId: string): VerhandlungsStand | null {
  return (
    (gameState.seasonState?.verhandlungsStaende ?? []).find(
      (s) => s.seasonId === gameState.season.id && s.kaeuferTeamId === kaeuferTeamId && s.verkaeuferTeamId === verkaeuferTeamId,
    ) ?? null
  );
}

/** Geduld (0 bis 100, mit Erholung je Spieltag) und Sperre (Spieltage, die noch zu warten sind; 0 = keine) dieses Teams gegenueber diesem Kaeufer. */
export function verhandlungsStandFuer(gameState: StandQuelle, kaeuferTeamId: string, verkaeuferTeamId: string): { geduld: number; sperreRest: number } {
  const stand = standDesPaars(gameState, kaeuferTeamId, verkaeuferTeamId);
  // KLUB_GEDAECHTNIS (27.12.): Groll kostet Geduld zu Beginn, Freundschaft bringt etwas mehr.
  const start = VERHANDLUNG.geduldStart + klubTischWirkung(gameState as GameState, verkaeuferTeamId, kaeuferTeamId).geduld;
  if (!stand) return { geduld: start, sperreRest: 0 };
  const jetzt = spieltagJetzt(gameState);
  const geduld = Math.min(start, stand.geduld + VERHANDLUNG.erholungJeSpieltag * Math.max(0, jetzt - stand.spieltag));
  return { geduld, sperreRest: stand.sperreBis != null ? Math.max(0, stand.sperreBis - jetzt) : 0 };
}

/** Schreibt Geduld (und optional eine Sperre in Spieltagen) fuer das Paar. Rein; Staende anderer Saisons fallen weg. */
export function schreibeVerhandlungsStand<T extends StandQuelle>(
  gameState: T,
  kaeuferTeamId: string,
  verkaeuferTeamId: string,
  neu: { geduld: number; sperreSpieltage?: number | null },
): T {
  const jetzt = spieltagJetzt(gameState);
  const alt = standDesPaars(gameState, kaeuferTeamId, verkaeuferTeamId);
  const altSperre = alt?.sperreBis != null && alt.sperreBis > jetzt ? alt.sperreBis : null;
  const sperreBis = neu.sperreSpieltage != null ? Math.max(altSperre ?? 0, jetzt + neu.sperreSpieltage) : altSperre;
  const eintrag: VerhandlungsStand = {
    seasonId: gameState.season.id,
    kaeuferTeamId,
    verkaeuferTeamId,
    geduld: Math.round(Math.max(0, Math.min(VERHANDLUNG.geduldStart + KLUB_GEDAECHTNIS_ZAHLEN.geduld.befreundet, neu.geduld))),
    spieltag: jetzt,
    sperreBis,
  };
  const uebrige = (gameState.seasonState.verhandlungsStaende ?? []).filter(
    (s) => s.seasonId === gameState.season.id && !(s.kaeuferTeamId === kaeuferTeamId && s.verkaeuferTeamId === verkaeuferTeamId),
  );
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungsStaende: [...uebrige, eintrag] } };
}
