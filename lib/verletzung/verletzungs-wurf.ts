/**
 * EINSATZVERLETZUNG WUERFELN (V1, 21.12., Stempel `verletzungsFolgen`, Papier Abschnitte 3, 4 und 7).
 *
 * Rein und deterministisch: gleiche Saat (Spielstand, Saison, Spieltag, Spieler, Disziplin-Seite), gleiche Eingaben, gleiches Ergebnis. Damit sehen Vorlauf, Replay (`isMatchdayReplay`)
 * und Buchung dasselbe. Kein `Math.random`, kein `process.env`, keine Importe aus dem Fatigue-Dienst (der ruft hierher).
 *
 * Ein Wurf je Spieler und Disziplin-Seite eines Spieltags, neben der Ausdauerverletzung (die bleibt unveraendert). Reihenfolge der Entscheidungen:
 *   1. tritt eine Einsatzverletzung ein? (Gefahr der Disziplin x Haeufigkeitsfaktor x Erschoepfung x Intensitaet x Reha-Faktor)
 *   2. wie schwer? (Anteile leicht/mittel/schwer/sehr schwer; „schwer“ und „sehr schwer“ steigen mit schwacher Gesundheit, Erschoepfung und Alter)
 *   3. wie lange? (gleichverteilt in der Spanne der Schwere, danach die relative Reha-Minderung mit Los-Rundung)
 *   4. welche Art? (Mischung der Disziplin), und der Moment innerhalb der Disziplin.
 * Der Attributschaden selbst folgt erst in V4; V1 liefert nur Schwere, Dauer, Art und Moment.
 */
import { zieheArt, type VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import { zieheAusdauerDiagnose, zieheDiagnose } from "@/lib/verletzung/verletzungs-diagnosen";
import { rehaChanceFaktor, rehaDauer } from "@/lib/verletzung/verletzungs-reha";
import { zieheImKatalog } from "@/lib/verletzung/verletzungs-zuordnung";
import {
  MOMENT_AUSDAUER,
  MOMENT_EINSATZ,
  SCHWEREN,
  SCHWERE,
  faktorAlter,
  faktorErschoepfungHaeufigkeit,
  faktorErschoepfungSchwere,
  faktorGesundheit,
  faktorIntensitaet,
  gefahrJeEinsatz,
  type VerletzungsSchwere,
} from "@/lib/verletzung/verletzungs-tabelle";

export type EinsatzWurfEingabe = {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  playerId: string;
  /** Die Disziplin-Seite, auf der der Spieler steht: ein eigener Wurf je Seite. */
  seite: "d1" | "d2";
  disziplinId: string | null | undefined;
  health: number | null | undefined;
  /** Erschoepfung vor dem Wurf (0 bis 100), dieselbe Zahl wie beim Ausdauerwurf. */
  erschoepfung: number | null | undefined;
  alter: number | null | undefined;
  intensitaet?: "conserve" | "normal" | "push" | null;
  /** REHA_VERLETZUNG (Stempel `rehaVerletzung`): relative Minderung in Prozent (0 bis 30) aus Reha-Stufe und Zustand; ohne Wert oder 0 wirkt nichts. */
  rehaMinderungPct?: number | null;
  /** Stempel `verletzungsKatalog`: "neu" zieht Koerperteil und Name aus dem Katalog je Disziplin (`verletzungs-zuordnung.ts`). Ob, wie schwer und wie lange bleibt gleich. */
  katalog?: "alt" | "neu";
  /** ALTERS_RISIKO (Stempel `altersRisiko`): Faktor aus Alter und Trainingshaerte (`alters-training-risiko.ts`); ohne Wert 1. */
  trainingsFaktor?: number;
};

export type EinsatzWurfErgebnis =
  | { verletzt: false; risikoProzent: number }
  | {
      verletzt: true;
      risikoProzent: number;
      schwere: VerletzungsSchwere;
      /** Ausfall in Spieltagen nach dem Spieltag der Verletzung (leicht 1, mittel 2 bis 3, schwer 4 bis 8, sehr schwer 9 bis 16). */
      dauer: number;
      /** Dauer ohne Reha-Minderung (gleich `dauer`, wenn keine Reha wirkt). */
      dauerOhneReha: number;
      art: VerletzungsArt;
      /** V3: Name der Verletzung (`verletzungs-diagnosen.ts`), passend zu Art, Schwere und Dauer ohne Reha. */
      diagnose: string;
      disziplinId: string;
      /** Anteil der Disziplin (0 bis 1), an dem es geschah. */
      moment: number;
    };

/** FNV-1a mit Murmur-Endmischung: gleichmaessig auch fuer Saaten, die sich nur im letzten Zeichen unterscheiden. */
function hash(eingabe: string): number {
  let h = 2166136261;
  for (let i = 0; i < eingabe.length; i += 1) {
    h ^= eingabe.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Gleichverteilt in [0, 1), eindeutig je Saat und Zweck. */
export function wurfZahl(saat: string, zweck: string): number {
  return hash(`${saat}:${zweck}`) / 4294967296;
}

function saatVon(e: Pick<EinsatzWurfEingabe, "saveId" | "seasonId" | "matchdayId" | "playerId">, seite: string): string {
  return `${e.saveId}:${e.seasonId}:${e.matchdayId}:${e.playerId}:${seite}:einsatz_verletzung_v1`;
}

/** Die Gewichte der vier Schweren fuer genau diesen Spieler (Summe nicht normiert). Leicht und mittel bleiben unveraendert, nur die schweren Stufen wandern. */
export function schwereGewichte(e: Pick<EinsatzWurfEingabe, "health" | "erschoepfung" | "alter">): Record<VerletzungsSchwere, number> {
  const schwerFaktor = faktorGesundheit(e.health) * faktorErschoepfungSchwere(e.erschoepfung) * faktorAlter(e.alter);
  return {
    leicht: SCHWERE.leicht.anteil,
    mittel: SCHWERE.mittel.anteil,
    schwer: SCHWERE.schwer.anteil * schwerFaktor,
    sehr_schwer: SCHWERE.sehr_schwer.anteil * schwerFaktor,
  };
}

/** Wahrscheinlichkeit (0 bis 1) einer Einsatzverletzung bei diesem Einsatz. */
export function einsatzRisiko(e: Pick<EinsatzWurfEingabe, "disziplinId" | "erschoepfung" | "intensitaet" | "rehaMinderungPct" | "trainingsFaktor">): number {
  return gefahrJeEinsatz(e.disziplinId) * faktorErschoepfungHaeufigkeit(e.erschoepfung) * faktorIntensitaet(e.intensitaet) * rehaChanceFaktor(e.rehaMinderungPct ?? 0) * (e.trainingsFaktor ?? 1);
}

export function wuerfleEinsatzVerletzung(e: EinsatzWurfEingabe): EinsatzWurfErgebnis {
  const risiko = einsatzRisiko(e);
  const risikoProzent = Math.round(risiko * 10000) / 100;
  if (risiko <= 0 || !e.disziplinId) return { verletzt: false, risikoProzent };
  const saat = saatVon(e, e.seite);
  if (wurfZahl(saat, "eintritt") >= risiko) return { verletzt: false, risikoProzent };

  const gewichte = schwereGewichte(e);
  const summe = SCHWEREN.reduce((s, name) => s + gewichte[name], 0);
  let ziel = wurfZahl(saat, "schwere") * summe;
  let schwere: VerletzungsSchwere = "sehr_schwer";
  for (const name of SCHWEREN) {
    if (ziel < gewichte[name]) {
      schwere = name;
      break;
    }
    ziel -= gewichte[name];
  }
  const zeile = SCHWERE[schwere];
  const dauerOhneReha = zeile.dauerMin + Math.floor(wurfZahl(saat, "dauer") * (zeile.dauerMax - zeile.dauerMin + 1));
  // REHA_VERLETZUNG: relative Minderung, Rundung per Los aus derselben Saat (Dauer 1 bleibt 1).
  const dauer = rehaDauer(dauerOhneReha, e.rehaMinderungPct ?? 0, wurfZahl(saat, "reha_dauer"));
  const katalog = e.katalog === "neu" ? zieheImKatalog({ disziplinId: e.disziplinId, schwere, dauer: dauerOhneReha }, wurfZahl(saat, "art"), wurfZahl(saat, "diagnose")) : null;
  const art = katalog?.art ?? zieheArt(e.disziplinId, wurfZahl(saat, "art"));
  if (!art) return { verletzt: false, risikoProzent };
  const moment = MOMENT_EINSATZ.von + wurfZahl(saat, "moment") * (MOMENT_EINSATZ.bis - MOMENT_EINSATZ.von);
  const diagnose = katalog?.diagnose ?? zieheDiagnose({ art, schwere, dauer: dauerOhneReha, disziplinId: e.disziplinId }, wurfZahl(saat, "diagnose")).name;
  return { verletzt: true, risikoProzent, schwere, dauer, dauerOhneReha, art, diagnose, disziplinId: e.disziplinId, moment: Math.round(moment * 1000) / 1000 };
}

/**
 * Der Moment einer Ausdauerverletzung (Papier Abschnitt 7): eher spaet, weil die Erschoepfung im Lauf der Disziplin steigt. Dichte steigt zum Ende hin
 * (Wurzel der Gleichverteilung), im letzten Drittel liegen rund 60 %.
 */
export function ausdauerMoment(e: Pick<EinsatzWurfEingabe, "saveId" | "seasonId" | "matchdayId" | "playerId">): number {
  const u = wurfZahl(saatVon(e, "ausdauer"), "moment");
  return Math.round((MOMENT_AUSDAUER.von + MOMENT_AUSDAUER.spanne * Math.sqrt(u)) * 1000) / 1000;
}

/** V3: Name einer Ausdauerverletzung, fest je Spieler und Spieltag. */
export function ausdauerDiagnose(e: Pick<EinsatzWurfEingabe, "saveId" | "seasonId" | "matchdayId" | "playerId" | "disziplinId">): string {
  return zieheAusdauerDiagnose(e.disziplinId, wurfZahl(saatVon(e, "ausdauer"), "diagnose")).name;
}
