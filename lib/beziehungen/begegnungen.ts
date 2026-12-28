/**
 * SPIELER-BEZIEHUNGEN, SCHEIBE B2 (15.12.): BEGEGNUNGEN = die Ereignisse, aus denen Beziehungen entstehen.
 * Konzept `docs/design/beziehungen-15-12.md` Abschnitt 4 (Ereignistabelle), Bau `docs/design/beziehungen-b2-bau-15-12.md`.
 *
 * Eine Begegnung ist ein Ereignis ZWISCHEN ZWEI SPIELERN, das die Engine schon rechnet und zeigt (Rausschub, Sturz, Hilfe ...). Sie traegt Akteur, Ziel
 * und den ABSTAND in Metern. Ohne Abstand oder zu weit auseinander zaehlt sie nicht (Chris 13.12.: Interaktion nur bei echter Naehe, Bild = Wertung).
 *
 * WERTUNGSNEUTRAL: dieses Modul rechnet nur Tabellen und Grenzen; es liest die Engine nicht und aendert keine Wertung.
 */
import { SICHT_GRENZEN } from "@/lib/battle/sicht-waechter";

/** Welche Art Ereignis. Akteur = Taeter bzw. Helfer, Ziel = Opfer bzw. Empfaenger (bei gleichen Werten egal). */
export type BegegnungsArt =
  | "rempler" // Tackle trifft (Zeitfahren: Rausschub)
  | "sturz" // Sturz durch Tackle (Zeitfahren: Lava-Sturz)
  | "foul" // Foul mit Pfiff
  | "foul-verletzung" // Foul, das verletzt
  | "schlag" // Stockschlag, Faustkampf (beide gleich)
  | "weggeschnappt" // Beute, Stab, Sieg-Moment, Seil gekappt
  | "verrat" // Buendnis gebrochen
  | "ausgeschaltet" // TDM: kommt zurueck, deshalb klein
  | "hilfe" // heilen, anschieben, hochziehen, Windschatten geben
  | "rettung" // aus Gefahr geholt
  | "zweierakt" // Rammbock zu zweit, Tandem, Duett
  | "respekt" // knappes, faires Duell
  // Streit im eigenen Team (arena-engine/20-09, Frust). Akteur = wer ausrastet bzw. beruhigt.
  | "angebruellt" // eigenen Mitspieler angeschrien
  | "eigenrempler" // eigenen Mitspieler umgestossen
  | "aufgerichtet"; // eigenen Mitspieler beruhigt oder aufgebaut

export type Begegnung = {
  art: BegegnungsArt;
  /** Spieler-ID des Taeters bzw. Helfers. */
  akteurId: string;
  /** Spieler-ID des Opfers bzw. Empfaengers. */
  zielId: string;
  /** Abstand beider Figuren in Metern zum Zeitpunkt des Ereignisses; ohne Angabe zaehlt die Begegnung nicht. */
  abstandM?: number | null;
  /** Teams der beiden (fuer das Gewicht aus der Team-Matrix); fehlt eines, gilt Gewicht 1. */
  akteurTeamId?: string | null;
  zielTeamId?: string | null;
  /** Nur Frust im eigenen Team: was ihn ausgeloest hat ("allein", "patzer" ...). */
  grund?: string | null;
};

/** Aenderung einer Sicht: laufender Anteil und, wo die Tabelle es sagt, die Narbe. */
export type BegegnungsWirkung = { laufend: number; narbe?: number };

export type BegegnungsRegel = {
  /** Was das Ziel (Opfer/Empfaenger) vom Akteur haelt. */
  ziel: BegegnungsWirkung;
  /** Was der Akteur (Taeter/Helfer) vom Ziel haelt. */
  akteur: BegegnungsWirkung;
  /** Grosse Ereignisse zaehlen voll (kein Tagesdeckel), aber hoechstens eines je gerichtetem Paar und Spieltag. */
  gross: boolean;
  /** Ein grosses Gegenereignis (positiv) baut eine bestehende NEGATIVE Narbe ab (5 je Ereignis). Rettung: die Narbe +5 beim Geretteten ist schon der Abbau. */
  baueNarbeAb?: "akteur" | "beide";
};

/**
 * Die Tabelle aus Abschnitt 4 des Konzepts. ZAHLEN SIND VORSCHLAG (Startwerte, nicht gemessen). Nicht hier: "Gemeinsame Saison" (+3 je Saison, kommt beim Saisonwechsel)
 * und "Titel zusammen" (+5, kommt mit der Titelvergabe); beide sind keine Begegnungen in der Arena.
 */
export const BEGEGNUNGS_TABELLE: Readonly<Record<BegegnungsArt, BegegnungsRegel>> = Object.freeze({
  rempler: { ziel: { laufend: -4 }, akteur: { laufend: -1 }, gross: false },
  sturz: { ziel: { laufend: -6 }, akteur: { laufend: -1 }, gross: false },
  foul: { ziel: { laufend: -8 }, akteur: { laufend: -2 }, gross: false },
  "foul-verletzung": { ziel: { laufend: -20, narbe: -10 }, akteur: { laufend: -5 }, gross: true },
  schlag: { ziel: { laufend: -12 }, akteur: { laufend: -12 }, gross: false },
  weggeschnappt: { ziel: { laufend: -5 }, akteur: { laufend: -1 }, gross: false },
  verrat: { ziel: { laufend: -30, narbe: -30 }, akteur: { laufend: -10 }, gross: true },
  ausgeschaltet: { ziel: { laufend: -2 }, akteur: { laufend: 0 }, gross: false },
  hilfe: { ziel: { laufend: 4 }, akteur: { laufend: 2 }, gross: false },
  rettung: { ziel: { laufend: 10, narbe: 5 }, akteur: { laufend: 4 }, gross: true, baueNarbeAb: "akteur" },
  zweierakt: { ziel: { laufend: 3 }, akteur: { laufend: 3 }, gross: false, baueNarbeAb: "beide" },
  respekt: { ziel: { laufend: 2 }, akteur: { laufend: 2 }, gross: false },
  angebruellt: { ziel: { laufend: -5 }, akteur: { laufend: -2 }, gross: false },
  eigenrempler: { ziel: { laufend: -8 }, akteur: { laufend: -2 }, gross: false },
  aufgerichtet: { ziel: { laufend: 4 }, akteur: { laufend: 2 }, gross: false },
});

/** Gewoehnliche Ereignisse zaehlen je gerichtetem Paar und Spieltag hoechstens +-12 (eine wilde Partie kippt keine Welt). */
export const BEGEGNUNG_TAGESDECKEL = 12;

/** Eine Rechnung des Zeitfahrens misst in Weltmetern; dort gilt die engere Grenze (Chris 13.12.: Zeitfahren hoechstens 1,4 m). */
export const NAEHE_ZEITFAHREN_M = 1.4;

/** Hoechster erlaubter Abstand in Metern fuer eine Disziplin (Zeitfahren 1,4 m, sonst eine Koerperlaenge = 2,0 m wie im Sicht-Waechter). */
export function naeheGrenzeM(disziplinId: string): number {
  return disziplinId === "time-trial" ? NAEHE_ZEITFAHREN_M : SICHT_GRENZEN.koerperlaengeM;
}

/** Steht die Begegnung in echter Naehe? Ohne Abstandsangabe: nein (nicht belegt = nicht passiert). Die Grenze selbst gilt noch. */
export function istEchteNaehe(b: Pick<Begegnung, "abstandM">, disziplinId: string): boolean {
  const abstand = b.abstandM;
  return typeof abstand === "number" && Number.isFinite(abstand) && abstand >= 0 && abstand <= naeheGrenzeM(disziplinId) + 1e-9;
}

/** Eine Zeile des Kontakt-Protokolls, wie `spieleBahnMitSupport` bzw. `spieleTdmGefechtMitBeziehungen` sie als `begegnungen` ausgeben (Namen statt IDs). */
export type RoheZeitfahrenBegegnung = { art?: unknown; a?: unknown; b?: unknown; abstandM?: unknown; grund?: unknown };

/**
 * Protokoll-Arten des Motors -> Art in der Tabelle.
 * Zeitfahren: Rausschub = Tackle trifft, Lava-Sturz = Sturz, Anschieben/Hochziehen = Hilfe. Platz machen, Tuer zumachen, Vorbeifahren und Abprall sind keine Beziehungs-Ereignisse.
 * Takeshi (Sozial-Baustein, 23.12.): Raeuberleiter/Zufluestern/Bluff = hilfe, Schubsen/Leiter umgestossen = raus, Halteseil gekappt = gekappt (weggeschnappt).
 * TDM (B4, `spieleTdmGefechtMitBeziehungen`): ausgeschaltet, hilfe (Heilung, Abfangen), rettung (Heilung bei Patient unter 30 %) tragen die Tabellen-Art schon im Protokoll.
 */
const PROTOKOLL_ART: Readonly<Record<string, BegegnungsArt>> = Object.freeze({
  raus: "rempler",
  sturz: "sturz",
  anschieben: "hilfe",
  hilfe: "hilfe",
  ausgeschaltet: "ausgeschaltet",
  rettung: "rettung",
  gekappt: "weggeschnappt",
  angebruellt: "angebruellt",
  eigenrempler: "eigenrempler",
  aufgerichtet: "aufgerichtet",
});

/**
 * Wandelt das rohe Protokoll des Motors (Namen) in Begegnungen (IDs). (Frueher `begegnungenAusZeitfahrenProtokoll`; der alte Name bleibt als Alias.) `idVonName` liefert Spieler-ID und Team zu einem Namen (oder `null`, wenn der Name nicht eindeutig ist:
 * dann wird nicht geraten, die Begegnung faellt weg). Unbekannte Arten fallen weg.
 */
export function begegnungenAusProtokoll(
  roh: unknown,
  idVonName: (name: string) => { playerId: string; teamId: string | null } | null,
): Begegnung[] {
  if (!Array.isArray(roh)) return [];
  const aus: Begegnung[] = [];
  for (const zeile of roh as RoheZeitfahrenBegegnung[]) {
    if (!zeile || typeof zeile !== "object") continue;
    const art = typeof zeile.art === "string" ? PROTOKOLL_ART[zeile.art] : undefined;
    if (!art || typeof zeile.a !== "string" || typeof zeile.b !== "string") continue;
    const akteur = idVonName(zeile.a);
    const ziel = idVonName(zeile.b);
    if (!akteur || !ziel || akteur.playerId === ziel.playerId) continue;
    aus.push({
      art,
      akteurId: akteur.playerId,
      zielId: ziel.playerId,
      abstandM: typeof zeile.abstandM === "number" && Number.isFinite(zeile.abstandM) ? zeile.abstandM : null,
      akteurTeamId: akteur.teamId,
      zielTeamId: ziel.teamId,
      ...(typeof zeile.grund === "string" ? { grund: zeile.grund } : {}),
    });
  }
  return aus;
}

/** Alter Name aus B2. */
export const begegnungenAusZeitfahrenProtokoll = begegnungenAusProtokoll;

/** Prueft ein persistiertes/durchgereichtes Feld und gibt nur wohlgeformte Begegnungen zurueck (fuer Vorlauf-Ablage und Preview). */
export function leseBegegnungen(roh: unknown): Begegnung[] {
  if (!Array.isArray(roh)) return [];
  const aus: Begegnung[] = [];
  for (const z of roh as Array<Partial<Begegnung> | null>) {
    if (!z || typeof z !== "object") continue;
    if (!z.art || !(z.art in BEGEGNUNGS_TABELLE) || typeof z.akteurId !== "string" || typeof z.zielId !== "string") continue;
    aus.push({
      art: z.art,
      akteurId: z.akteurId,
      zielId: z.zielId,
      abstandM: typeof z.abstandM === "number" && Number.isFinite(z.abstandM) ? z.abstandM : null,
      akteurTeamId: typeof z.akteurTeamId === "string" ? z.akteurTeamId : null,
      zielTeamId: typeof z.zielTeamId === "string" ? z.zielTeamId : null,
      ...(typeof z.grund === "string" ? { grund: z.grund } : {}),
    });
  }
  return aus;
}
