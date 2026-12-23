/**
 * KI ALS KAEUFER (S6, 21.12., Stempel `kiKaeufer`, Doku `docs/regeln/ki-kaeufer.md`). Reine Entscheidungen, ohne den Angebotsvorgang zu kennen (der ruft diese Funktionen).
 *
 * Richtschnur Football Manager (Chris 21.12.): ein KI-Klub bietet nicht sofort seinen Hoechstpreis. Er eroeffnet unter dem Richtpreis des Verkaeufers, kommt dem Verkaeufer auf die halbe Strecke
 * entgegen, nennt hoechstens in der zweiten eigenen Runde sein Maximum (seine Zahlungsbereitschaft aus `kiGebote`, KB1a) und geht, wenn der Verkaeufer mehr will. Fehlt ihm das Sofortgeld,
 * oder bevorzugt der Verkaeufer Raten, zahlt er in Raten (`kiRatenGebot`, Abzinsung des Verkaeufers); bevorzugt der Verkaeufer Geld jetzt, zahlt er sofort, wenn er kann. Fehlen ihm ein paar C zum
 * Preis, bietet er einem Talent statt Bargeld einen Weiterverkaufsanteil (S7); ein Spieler mit gueltiger Ausstiegsklausel (S8) wird zur Klausel geholt, wenn sie in seine Zahlungsbereitschaft passt.
 * Alle Zahlen sind Vorschlaege, ungemessen (Messung nur nach Chris' Ja).
 */
import type { AngebotKlauseln, AngebotVorgangRecord, GameState, KiGebot } from "@/lib/data/olyDataTypes";
import { abloeseRatenBegrenzen, abzinsungssatz, kiRatenGebot, ratenFaktor, ABLOESE_ABZINSUNG, verkaeuferKassenlage, type VerkaeuferKassenlage } from "@/lib/finance/abloese-raten";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import { REGLER, SPIELRAUM, verkaeuferVorliebe, type VerkaeuferVorliebe } from "@/lib/market/angebot-verhandlung";
import { sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { KLAUSELN, jeSpieltagMaxFuer } from "@/lib/market/klauseln";
import { klauselnWertFuer, spieltagBonusWert } from "@/lib/market/klauseln-wert";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { einsatzBoniAktivFuer } from "@/lib/resolve/einsatz-boni";
import { abloeseRatenAktivFuer } from "@/lib/resolve/abloese-raten";

export const KI_KAEUFER = {
  /** Eroeffnung = Richtpreis x (min + spanne x Eifer); Eifer 0 bis 1 aus dem Gebot (wie nah es an der Zahlungsbereitschaft liegt). */
  eroeffnungMin: 0.9,
  eroeffnungSpanne: 0.07,
  /** So viele eigene Nachbesserungen hat der Kaeufer (Chris/Plan V3: hoechstens 2 Runden). */
  nachbessernRunden: 2,
  /** Er kommt dem Verkaeufer auf diesen Teil der Luecke entgegen. */
  entgegen: 0.5,
  /** Ist der Abstand zur Forderung kleiner als dieser Anteil des Gebots, nimmt er sie an, statt zu feilschen. */
  nahGenug: 0.01,
  /** Bevorzugt der Verkaeufer Raten und ist die freie Kasse kleiner als so viele Preise, zahlt der Kaeufer in Raten und behaelt Kasse. */
  ratenWennKasseUnter: 1.5,
  /** Hoechster Weiterverkaufsanteil, den ein KI-Klub anbietet (in 5-%-Schritten). */
  klauselProzentMax: 20,
  /** Stempel `einsatzBoni`: hoechstens so viel der Zahlungsbereitschaft verspricht er als Bonus je Spieltag (alle Zahlungen zusammen). */
  bonusAnteilMax: 0.15,
  /** Neue Angebote je KI-Klub und Spieltagsabschluss, und je menschlichem Verkaeufer (Postfach nicht fluten). */
  maxNeueJeTeam: 1,
  maxAnMenschJeAbschluss: 2,
  eps: 1e-6,
} as const;

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Auf den Regler-Raster (0,5) abrunden: der Kaeufer ueberschreitet seine Zahlungsbereitschaft durch Runden nie. */
export function abRaster(wert: number): number {
  return r2(Math.floor(wert / REGLER.abloeseSchritt + KI_KAEUFER.eps) * REGLER.abloeseSchritt);
}

/** Wert eines Gebots in Sofortgeld bei mittlerem Abzinsungssatz (wie `angebotWert` im Vorgang): Raten sind weniger wert als gleich viel sofort. */
export function sofortWert(gebot: { betrag: number; sofort?: number | null; raten?: number | null }): number {
  const b = abloeseRatenBegrenzen(gebot.raten, gebot.sofort, gebot.betrag);
  if (b.raten === 0) return gebot.betrag;
  return b.sofort + (gebot.betrag - b.sofort) * ratenFaktor(b.raten, ABLOESE_ABZINSUNG.satzNormal, 0);
}

export type VerkaeuferSicht = { lage: VerkaeuferKassenlage; vorliebe: VerkaeuferVorliebe; satz: number };

/** Kassenlage, Vorliebe (nur als Wort sichtbar, auch fuer Menschen) und Abzinsungssatz des Verkaeufers: so rechnet der KI-Kaeufer seine Zahlweise. */
export function verkaeuferSicht(gameState: GameState, verkaeuferTeamId: string): VerkaeuferSicht {
  const stand = sichtFuerVerein(gameState, verkaeuferTeamId); // Auslandsklub: seine Kasse und sein Kader
  const kasse = stand.teams.find((team) => team.teamId === verkaeuferTeamId)?.cash ?? 0;
  const lage = verkaeuferKassenlage(kasse, kaderJahresgehaltAmSpieltag(stand, verkaeuferTeamId, null));
  const vorliebe = verkaeuferVorliebe(lage, verkaeuferTeamId);
  const faktor = vorliebe === "cash" ? SPIELRAUM.satzCash : vorliebe === "raten" ? SPIELRAUM.satzRaten : 1;
  return { lage, vorliebe, satz: Math.round(abzinsungssatz(lage) * faktor * 10000) / 10000 };
}

export type KiZahlweise = { betrag: number; sofort: number; raten: number };

/**
 * Wie zahlt der KI-Kaeufer einen Preis `wert` (Sofortgeld), hoechstens aber `zb`? Reicht die freie Kasse und will der Verkaeufer nicht ausdruecklich Raten, alles sofort (auf 0,5 abgerundet).
 * Sonst in Raten (Sofortbetrag = halbe freie Kasse, Rest auf so wenige Jahresraten wie noetig, mit dem Abzinsungssatz des Verkaeufers); ein Verkaeufer in Geldnot nimmt keine Raten.
 * `null`, wenn er es nicht zahlen kann.
 */
export function kiZahlweise(
  gameState: GameState,
  eingabe: { wert: number; zb: number; kasseFrei: number; jahresRahmen: number; sicht: VerkaeuferSicht },
): KiZahlweise | null {
  const preis = abRaster(Math.min(eingabe.wert, eingabe.zb));
  if (!(preis > 0)) return null;
  const sofortMoeglich = eingabe.kasseFrei >= preis - KI_KAEUFER.eps;
  const ratenErlaubt = abloeseRatenAktivFuer(gameState) && eingabe.sicht.lage !== "geldnot";
  const willRaten = eingabe.sicht.vorliebe === "raten" && eingabe.kasseFrei < preis * KI_KAEUFER.ratenWennKasseUnter;
  if (sofortMoeglich && !(ratenErlaubt && willRaten)) return { betrag: preis, sofort: preis, raten: 0 };
  if (!ratenErlaubt) return sofortMoeglich ? { betrag: preis, sofort: preis, raten: 0 } : null;
  // Ratenweg: mit der Kasse, die er hat (hoechstens 90 % des Preises, sonst waere es kein Ratenkauf).
  const kasse = Math.min(Math.max(0, eingabe.kasseFrei), preis * 0.9);
  let gebot = kiRatenGebot(gameState, { preis, kasseFrei: kasse, jahresRahmen: eingabe.jahresRahmen, satz: eingabe.sicht.satz });
  if (!gebot) return sofortMoeglich ? { betrag: preis, sofort: preis, raten: 0 } : null;
  // Die Ratensumme traegt den Abschlag des Verkaeufers; zaehlt sie ueber seine Zahlungsbereitschaft, wird der Preis entsprechend kleiner gerechnet.
  let w = sofortWert(gebot);
  if (w > eingabe.zb + KI_KAEUFER.eps) {
    gebot = kiRatenGebot(gameState, { preis: preis * (eingabe.zb / w), kasseFrei: kasse, jahresRahmen: eingabe.jahresRahmen, satz: eingabe.sicht.satz });
    if (!gebot) return sofortMoeglich ? { betrag: preis, sofort: preis, raten: 0 } : null;
    w = sofortWert(gebot);
    if (w > eingabe.zb + KI_KAEUFER.eps) return sofortMoeglich ? { betrag: preis, sofort: preis, raten: 0 } : null;
  }
  return { betrag: gebot.betrag, sofort: gebot.sofort, raten: gebot.raten };
}

/** Eifer des Gebots: wie weit liegt es zwischen Richtpreis und Zahlungsbereitschaft (0 bis 1; ohne Spielraum 0,5). */
export function kiEifer(gebot: Pick<KiGebot, "betrag" | "richtpreis" | "zahlungsbereitschaft">): number {
  const spanne = gebot.zahlungsbereitschaft - gebot.richtpreis;
  if (!(spanne > KI_KAEUFER.eps)) return 0.5;
  return Math.max(0, Math.min(1, (gebot.betrag - gebot.richtpreis) / spanne));
}

/** Die Eroeffnung des KI-Kaeufers in Sofortgeld: unter dem Richtpreis des Verkaeufers, naeher dran, je eifriger er ist. */
export function kiEroeffnung(gebot: Pick<KiGebot, "betrag" | "richtpreis" | "zahlungsbereitschaft" | "eroeffnungFaktor">): number {
  return abRaster(gebot.richtpreis * (KI_KAEUFER.eroeffnungMin + KI_KAEUFER.eroeffnungSpanne * kiEifer(gebot)) * (gebot.eroeffnungFaktor ?? 1));
}

export type KiEntscheidung =
  | { art: "annehmen" }
  | { art: "nachbessern"; betrag: number; sofort: number | null; raten: number | null; klauseln?: AngebotKlauseln }
  | { art: "ablehnen"; grund: "zu_teuer" | "keine_kasse" };

/** Der kleinste Bonus je Spieltag, der die Luecke deckt; hoechstens `bonusAnteilMax` der Zahlungsbereitschaft an moeglichen Zahlungen. `null`, wenn keiner passt. */
export function kiSpieltagBonus(gameState: GameState, angebot: Pick<AngebotVorgangRecord, "playerId" | "kaeuferTeamId">, eingabe: { luecke: number; zb: number }): { spieltage: number; betrag: number } | null {
  const spieler = gameState.players.find((p) => p.id === angebot.playerId);
  const maxJe = jeSpieltagMaxFuer(spieler ? marktwertFuer(gameState, spieler) : 0);
  let beste: { spieltage: number; betrag: number; gesamt: number } | null = null;
  for (let spieltage = 10; spieltage <= KLAUSELN.spieltageMax; spieltage += KLAUSELN.spieltageSchritt) {
    for (let zehntel = 1; zehntel <= Math.round(maxJe * 10); zehntel += 1) {
      const betrag = zehntel / 10;
      const gesamt = betrag * spieltage;
      if (gesamt > eingabe.zb * KI_KAEUFER.bonusAnteilMax + 1e-9) break;
      if (spieltagBonusWert(gameState, angebot.playerId, angebot.kaeuferTeamId, { spieltage, betrag }) < eingabe.luecke) continue;
      if (!beste || gesamt < beste.gesamt - 1e-9) beste = { spieltage, betrag, gesamt };
      break;
    }
  }
  return beste ? { spieltage: beste.spieltage, betrag: beste.betrag } : null;
}

/**
 * Antwort des KI-Kaeufers auf eine Gegenforderung. `null` = nicht sein Vorgang (keine Zahlungsbereitschaft vermerkt, also kein Angebot der KI-Planung).
 *  - Forderung (in Sofortgeld) innerhalb der Zahlungsbereitschaft: annehmen, wenn es das „letzte Angebot“ ist, nur noch ein Rest bleibt oder keine Runde mehr frei ist; sonst auf halber Strecke entgegenkommen.
 *  - Darueber: bei einem Talent und kleiner Luecke sein Maximum plus Weiterverkaufsanteil (S7, hoechstens `klauselProzentMax`); sonst einmal sein Maximum nennen; danach (oder beim letzten Angebot) ablehnen.
 */
export function kiKaeuferEntscheidung(
  gameState: GameState,
  angebot: AngebotVorgangRecord,
  kontext: { kasseFrei: number; jahresRahmen: number; klauselnErlaubt: boolean },
): KiEntscheidung | null {
  // KI_KLUB_WISSEN: mit der Forderung kennt er den Preis; hatte er zu niedrig geschaetzt, geht er bis zu seiner Lerngrenze mit (Kasse und Gehaltsrahmen gelten weiter).
  const zb = angebot.kiZahlung == null ? null : Math.max(angebot.kiZahlung, angebot.kiLernGrenze ?? 0);
  if (zb == null || !(zb > 0) || angebot.status !== "gegenforderung" || angebot.gegenBetrag == null) return null;
  // Gleiche Zahlweise der Gegenforderung wie im Vorgang (`antworteAufGegenforderung`).
  const gegenRaten = angebot.gegenRaten ?? angebot.raten ?? null;
  const gegenSofort = angebot.gegenRaten != null || angebot.gegenSofort != null ? (angebot.gegenSofort ?? null) : (angebot.sofort ?? null);
  const wertG = sofortWert({ betrag: angebot.gegenBetrag, sofort: gegenSofort, raten: gegenRaten });
  const gebot = sofortWert(angebot);
  const kannNachbessern = !angebot.letztes && (angebot.runde ?? 1) <= KI_KAEUFER.nachbessernRunden;
  const sicht = verkaeuferSicht(gameState, angebot.verkaeuferTeamId);
  const eps = KI_KAEUFER.eps;

  const nachbessern = (wert: number, klauseln?: AngebotKlauseln): KiEntscheidung => {
    const z = kiZahlweise(gameState, { wert, zb, kasseFrei: kontext.kasseFrei, jahresRahmen: kontext.jahresRahmen, sicht });
    // Nichts Besseres als sein Gebot moeglich: annehmen, wenn es sich lohnt, sonst gehen.
    if (!z || sofortWert(z) <= gebot + 0.01) return wertG <= zb + eps ? { art: "annehmen" } : { art: "ablehnen", grund: z ? "zu_teuer" : "keine_kasse" };
    return { art: "nachbessern", betrag: z.betrag, sofort: z.raten > 0 ? z.sofort : null, raten: z.raten > 0 ? z.raten : null, ...(klauseln ? { klauseln } : {}) };
  };

  if (wertG <= zb + eps) {
    const luecke = wertG - gebot;
    if (!kannNachbessern || luecke <= gebot * KI_KAEUFER.nahGenug) return { art: "annehmen" };
    return nachbessern(Math.min(zb, gebot + KI_KAEUFER.entgegen * luecke));
  }
  if (!kannNachbessern) return { art: "ablehnen", grund: "zu_teuer" };
  // Zu teuer: ein Talent mit kleiner Luecke bezahlt einen Teil spaeter (Weiterverkaufsanteil), statt mehr Bargeld zu bieten.
  const luecke = wertG - zb;
  if (kontext.klauselnErlaubt && !(angebot.klauseln?.weiterverkaufProzent ?? 0)) {
    for (let prozent = KLAUSELN.weiterverkaufSchritt; prozent <= KI_KAEUFER.klauselProzentMax; prozent += KLAUSELN.weiterverkaufSchritt) {
      const klauseln: AngebotKlauseln = { weiterverkaufProzent: prozent };
      const wert = klauselnWertFuer(gameState, { playerId: angebot.playerId, kaeuferTeamId: angebot.kaeuferTeamId, betrag: zb, klauseln }).weiterverkauf;
      if (wert >= luecke) return nachbessern(zb, klauseln);
    }
  }
  // EINSATZ_BONI: statt Bargeld einen Bonus je Spieltag (er kostet nur, wenn der Spieler wirklich spielt), bewertet mit derselben Rechnung wie beim Menschen.
  if (kontext.klauselnErlaubt && einsatzBoniAktivFuer(gameState) && !angebot.klauseln?.spieltagBonus) {
    const bonus = kiSpieltagBonus(gameState, angebot, { luecke, zb });
    if (bonus) return nachbessern(zb, { ...(angebot.klauseln ?? {}), spieltagBonus: bonus });
  }
  if (gebot < zb * (1 - 0.005)) return nachbessern(zb);
  return { art: "ablehnen", grund: "zu_teuer" };
}
