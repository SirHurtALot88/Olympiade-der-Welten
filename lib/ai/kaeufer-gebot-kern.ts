/**
 * KÄUFER-BEWERTUNG, REINER KERN (Scheibe KB1a, 19.12.): Zahlungsbereitschaft, Gebot, Wettstreit. Ohne Spielstand und ohne IO,
 * damit Tests und die Probe dieselben Zahlen rechnen. Konzept `gesamtkonzept.md` Abschnitt 8c, Regel `docs/regeln/kaeufer-gebot.md`.
 *
 *   ZB     = der Preis, bei dem `buyUtility` gerade so groß ist wie `stopUtility` (mehr zahlt der Käufer nicht), gedeckelt.
 *   Gebot  = Richtpreis + Eifer × Wissensgrad × (ZB − Richtpreis)
 *   Eifer  = 0,35 allein, 0,80 im Wettstreit; danach Nachbieten in Schritten von 5 % des Marktwerts, höchstens bis zur eigenen ZB.
 *   Deckel = 2,5 × MW (Stufen 7 bis 9), 1,8 × (3 bis 6), 1,5 × (1 und 2); nie über dem freien Kaufbudget des Teams.
 */

export const KB_EIFER_ALLEIN = 0.35;
export const KB_EIFER_WETTSTREIT = 0.8;
/** Schrittweite beim Nachbieten, Anteil des Marktwerts. */
export const KB_SCHRITT_ANTEIL = 0.05;
export const KB_SCHRITT_MIN = 0.1;
/** Höchstens so viele Gebote je Team und Abschluss. */
export const KB_MAX_GEBOTE_JE_TEAM = 2;
/** Nachbiet-Runden im Wettstreit (Modell W1: 8 Runden). */
export const KB_MAX_RUNDEN = 8;
/** Wie viele der besten Ziele ein Team je Abschluss höchstens durchrechnet, bis seine zwei Gebote stehen. */
export const KB_MAX_ZIELE_PRUEFEN = 12;
export const KB_SUCH_SCHRITTE = 16;

/** Gebotsdeckel als Vielfaches des Marktwerts nach Marktwert-Stufe (Konzept 8c, „Gebotsdeckel nach Stufe“). */
export function kbDeckelFaktor(stufe: number | null | undefined): number {
  if (stufe == null) return 1.8;
  if (stufe >= 7) return 2.5;
  if (stufe >= 3) return 1.8;
  return 1.5;
}

/**
 * Wissensgrad aus der Wissensstufe 0 bis 5 (PM-Entscheidung 19.12.): öffentliche Zahlen (Marktwert, PP, Einsätze, Tabellen) zählen als
 * Grundwissen, jede Stufe Scouting kommt dazu. 0,4 + 0,12 × Stufe, höchstens 1 (Stufe 5 = 0,98 → 1). Gleiche Skala wie die Schatten-Klubs (0,4 bis 0,9).
 */
export function kbWissensgrad(wissensstufe: number): number {
  return Math.min(1, Math.max(0, 0.4 + 0.12 * Math.max(0, wissensstufe)));
}

export function kbSchritt(marktwert: number): number {
  return Math.max(KB_SCHRITT_MIN, KB_SCHRITT_ANTEIL * Math.max(0, marktwert));
}

function runde2(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/**
 * Die Zahlungsbereitschaft: der höchste Preis in [richtpreis, obergrenze], bei dem `nutzenBeiPreis(preis) > stopp` noch gilt.
 * `nutzenBeiPreis` fällt mit dem Preis (je teurer, desto kleiner der Kaufnutzen), also reicht die Halbierung.
 * `null`, wenn schon der Richtpreis „lieber nichts tun“ verliert oder der Richtpreis über der Obergrenze liegt (nicht zahlbar).
 */
export function kbZahlungsbereitschaft(nutzenBeiPreis: (preis: number) => number, stopp: number, richtpreis: number, obergrenze: number): number | null {
  if (!(richtpreis > 0) || obergrenze < richtpreis) return null;
  if (!(nutzenBeiPreis(richtpreis) > stopp)) return null;
  if (nutzenBeiPreis(obergrenze) > stopp) return runde2(obergrenze);
  let unten = richtpreis;
  let oben = obergrenze;
  for (let i = 0; i < KB_SUCH_SCHRITTE; i += 1) {
    const mitte = (unten + oben) / 2;
    if (nutzenBeiPreis(mitte) > stopp) unten = mitte;
    else oben = mitte;
  }
  return runde2(Math.max(richtpreis, unten));
}

/** Das Gebot eines Käufers aus ZB und Richtpreis. Wissensgrad 0 heißt: höchstens der Richtpreis (Nebel, Konzept 8c). */
export function kbGebot(richtpreis: number, zb: number, eifer: number, wissensgrad: number): number {
  const aufschlag = Math.max(0, zb - richtpreis) * Math.min(1, Math.max(0, eifer)) * Math.min(1, Math.max(0, wissensgrad));
  return runde2(richtpreis + aufschlag);
}

export type KbBieter = {
  teamId: string;
  zb: number;
  /** 0 bis 1: wie gut der Käufer den Spieler kennt (Wissensstufe / 5). */
  wissensgrad: number;
  /** KI_KLUB_WISSEN: der Wunschpreis, den DIESER Käufer erwartet; ohne gilt der gemeinsame Richtpreis. */
  richtpreis?: number;
};

export type KbWettstreitErgebnis = {
  sieger: KbBieter;
  /** Was der Sieger zahlt (sein letztes Gebot). */
  gebot: number;
  /** Höchstes Gebot der Unterlegenen, `null` ohne Mitbieter. */
  zweitesGebot: number | null;
  mitbieter: number;
  runden: number;
};

/**
 * Alle Gebote für EINEN Spieler laufen zusammen. Allein: Eifer 0,35. Mit Mitbietern: jeder eröffnet mit Eifer 0,80, danach heben alle,
 * die nicht vorne liegen, auf Spitze + Schritt, solange ihre ZB reicht (höchstens `KB_MAX_RUNDEN`). Sieger ist, wer am Ende vorne
 * liegt; bei Gleichstand gewinnt die höhere ZB, dann die kleinere Teamkennung (reproduzierbar, ohne Würfel).
 */
export function kbWettstreit(richtpreis: number, marktwert: number, bieter: readonly KbBieter[]): KbWettstreitErgebnis | null {
  if (bieter.length === 0) return null;
  // Der Wissensgrad begrenzt auch das Nachbieten: wer den Spieler kaum kennt, geht nie weit über den Richtpreis (Konzept 8c, „Nebel“).
  const boden = (b: KbBieter) => b.richtpreis ?? richtpreis;
  const decke = new Map<string, number>(
    bieter.map((b) => [b.teamId, runde2(boden(b) + Math.max(0, b.zb - boden(b)) * Math.min(1, Math.max(0, b.wissensgrad)))] as const),
  );
  const ordnung = (a: KbBieter, b: KbBieter) => decke.get(b.teamId)! - decke.get(a.teamId)! || (a.teamId < b.teamId ? -1 : 1);
  if (bieter.length === 1) {
    const b = bieter[0]!;
    return { sieger: b, gebot: kbGebot(boden(b), b.zb, KB_EIFER_ALLEIN, b.wissensgrad), zweitesGebot: null, mitbieter: 0, runden: 0 };
  }
  const gebote = new Map<string, number>(bieter.map((b) => [b.teamId, kbGebot(boden(b), b.zb, KB_EIFER_WETTSTREIT, b.wissensgrad)] as const));
  const schritt = kbSchritt(marktwert);
  const fuehrer = (): KbBieter => [...bieter].sort((a, b) => gebote.get(b.teamId)! - gebote.get(a.teamId)! || ordnung(a, b))[0]!;
  let runden = 0;
  for (; runden < KB_MAX_RUNDEN; runden += 1) {
    const vorn = fuehrer();
    const spitze = gebote.get(vorn.teamId)!;
    const ziel = runde2(spitze + schritt);
    let geboten = false;
    for (const b of bieter) {
      if (b.teamId === vorn.teamId) continue;
      const grenze = decke.get(b.teamId)!;
      if (grenze + 1e-9 >= ziel) {
        gebote.set(b.teamId, ziel);
        geboten = true;
      } else if (grenze > gebote.get(b.teamId)!) {
        // Knapp unter dem nächsten Schritt: einmal bis zur eigenen Grenze gehen, nie darüber.
        gebote.set(b.teamId, grenze);
      }
    }
    if (!geboten) break;
  }
  const sieger = fuehrer();
  const zweites = Math.max(...bieter.filter((b) => b.teamId !== sieger.teamId).map((b) => gebote.get(b.teamId)!));
  return { sieger, gebot: gebote.get(sieger.teamId)!, zweitesGebot: zweites, mitbieter: bieter.length - 1, runden };
}

export type KbZiel = {
  playerId: string;
  /** Rangordnung des Teams: Vorsprung des Kaufnutzens vor dem Stop-Nutzen beim Richtpreis. */
  vorsprung: number;
  richtpreis: number;
  /** Höchstpreis aus Deckel (ohne Budget). */
  deckelPreis: number;
};

/** Die Kaufbudget-Buchführung eines Teams in einem Abschluss: was in Geboten steckt, gilt als ausgegeben (kein Doppelversprechen). */
export class KbBudget {
  private reserviert = 0;
  constructor(readonly frei: number) {}
  get rest(): number {
    return Math.max(0, this.frei - this.reserviert);
  }
  /** MEHR_WECHSEL: ein ueberbotenes Gebot gibt sein Geld wieder frei. */
  gibFrei(betrag: number): void {
    this.reserviert = Math.max(0, this.reserviert - betrag);
  }
  reserviere(betrag: number): boolean {
    if (betrag > this.rest + 1e-9) return false;
    this.reserviert += betrag;
    return true;
  }
}
