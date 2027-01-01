/**
 * SCHATTEN-WELT, REINER KERN (T1, 19.12.): Erstverteilung und Jahresabschluss ohne Spielstand-Typen, damit Test und Messskript
 * ihn mit erfundenen oder echten Zahlen fuettern koennen. Alles deterministisch aus einem Saatwert (kein Math.random).
 *
 * Leitplanken (Konzept 11a): Kaufbudget aus der Kasse, Kappe auf die Top-6-Summe je Klub gegen das beste eigene Team (schwache
 * Kontinente nehmen schwaechere Spieler), Notverkauf bei Schulden, Nachfuellen nur aus dem freien Pool, nie frisches Geld.
 */
import { gehaltBeiAbstieg, gehaltBeiAufstieg } from "@/lib/contracts/abstiegs-klausel";
import { kaufRolle } from "@/lib/schatten/kauf-rolle";
import { auslandsGm, GM_MUT, gmAusgabeAnteil, gmMut, gmReserve, gmSparBremse, ligaAusgeglichen } from "@/lib/schatten/auslands-gm";
import { beraterHaken } from "@/lib/ai/berater-haken";
import { laufzeitBand, waehleStaffelLaufzeit } from "@/lib/contracts/laufzeit-plan";
import {
  ABFINDUNG_FAKTOR,
  AUSLAND_GEHALT_ZIELQUOTE,
  AUSLAND_TV_GEBIET,
  AUSLAND_AUF_AB_TV_VERSCHIEBUNG,
  AUSLAND_TV_LANDLOHN,
  LAND_ABSAGE_UEBER_KLUB,
  LAND_BREITE_ZUSCHLAG,
  AUSLAND_TV_VIELFACHES,
  AUSLAND_GELD_FUELL_MW,
  AUSLAND_KASSE_ANTEIL_MAX,
  AUSLAND_SCHUTZ_ABLOESE_ANTEIL,
  AUSLAND_TOPF_BREMSE,
  AUSLAND_TOPF_SATZ,
  AUSLAND_TOPF_UEBERSCHUSS,
  AUSLAND_UEBERSCHUSS_ELASTIZITAET,
  HANDEL_PREIS_FAKTOR, HANDEL_VERKAUF_MIN_REST,
  PASSUNG_SCHWACH_MAX,
  PASSUNG_STARK_MIN,
  FUELL_MW,
  FUELL_MW_WELT,
  GEHALT_ANTEIL_FUELLEN,
  GEHALT_ANTEIL_MAX,
  GEHALT_ANTEIL_START,
  GUT_MW,
  SELBST_ANGEBOT_GUT_ANTEIL,
  KADER_MAX_GEBIET,
  KADER_MAX_NEU,
  KADER_ZIEL_GEBIET,
  KADER_ZIEL_NACH_BEDARF,
  KADER_ZIEL_NEU,
  VOLLE_KADER_BREITE,
  VOLLE_KADER_FREI_REST,
  VOLLE_KADER_RANG,
  VOLLE_KADER_TV_VERSCHIEBUNG,
  VOLLE_KADER_VORAB_ANTEIL,
  VOLLE_KADER_ZIEL,
  TOP6_GEHALT_ANTEIL,
  VERLAENGERN_GUT,
  VERLAENGERN_KERN_NEU,
  VERLAENGERN_REST,
  VERLAENGERN_ZU_TEUER,
  ZU_TEUER_FAKTOR,
  PASSUNG_AUFFUELLEN_MW,
  PASSUNG_ERSTVERTEILUNG,
  PASSUNG_STARK_STAERKE,
  START_KASSE_EINNAHMEN,
  BIET_GEWICHT_EXPONENT,
  BIET_PASSUNG_VOLL,
  BIET_SPIELRAUM,
  GEHALT_GELDKRAFT_MAX,
  GEHALT_WELT_AUFSCHLAG,
  GEHALT_QUOTE,
  GELDKRAFT,
  GELDKRAFT_WELT,
  GRUNDWERT_EINNAHMEN,
  FREI_ANTEIL,
  KADER_MIN,
  KADER_MIN_UEBERSTAERKE,
  KADER_START,
  KADER_ZIEL,
  KAPPE_LIGA2,
  NIVEAU_AUFFUELLEN_MW,
  NIVEAU_BREITE_OBEN,
  NIVEAU_BREITE_UNTEN,
  NIVEAU_LIGA2_PLUS,
  NIVEAU_MITTE,
  NIVEAU_PFLICHTKADER,
  NIVEAU_RUF_WIRKUNG,
  NIVEAU_SPITZE,
  NIVEAU_SPITZE_LAGE,
  HANDGELD_ANTEIL,
  KERN_GROESSE,
  LAUFZEIT_GEWICHTE,
  LIGA2_EINNAHMEN_FAKTOR,
  NOTVERKAUF_AB,
  RUECKLAGE_ANTEIL,
  TOP6_KAPPE,
  REICHTUM,
  REICHTUM_NIVEAU,
  UEBERSTAERKE,
  VERKAUF_ANTEIL,
  VERLAUF_SAISONS,
  VERLAENGERN_KERN,
  VERWALTUNG,
  ZINS,
} from "./schatten-parameter";
import { bucheKonto, kontoSaison } from "./kontobuch";
import { GELD_VERTEILUNG } from "@/lib/resolve/geld-verteilung";
import { bedieneKredite, schattenJahresRaten, schattenRestschuld } from "./schatten-kredit";
import { computeBorrowingCapacity } from "@/lib/finance/kredit-konditionen-rein";
import { KADER_SICHERUNG_ZIEL } from "@/lib/resolve/kader-sicherung";
import { WECHSEL_AUFSCHLAG_MIN } from "@/lib/market/spieler-zustimmung";
import { LOHN_FAKTOR_LAND, lohnFaktorLand } from "./lohn-land";
import { auslandFesteEinnahmen, auslandGeldTeile } from "./auslands-geld";
import { STARTBUDGET_LIGAGELD_AUSLAND_LIGA2 } from "@/lib/resolve/startbudget-ligageld";
import { lohnWachstumEinnahmenFaktor } from "@/lib/sponsors/geld-rest-modell";
import { LIGAGELD, ligageldMitte, ligageldPreisgeld, ligageldSockel } from "@/lib/sponsors/ligageld-modell";
import { APRON_LINE_1_MEDIAN_FACTOR_NEU, APRON_LINE_1_MEDIAN_FACTOR_SCHARF, APRON_LINE_2_MEDIAN_FACTOR_NEU, APRON_LINE_2_MEDIAN_FACTOR_SCHARF, computeApronSettlement } from "@/lib/season/apron-service";
import type { AuslandBuchungModus, GeldKreislaufModus, SchattenBremseModus } from "./schatten-parameter";
import type { KlubDarlehenBuchung, KontinentId, SchattenKontinentJahr, SchattenTeam, SchattenTeamStamm, SchattenVertrag, SchattenWeltDaten } from "./schatten-typen";

/** Wie viel mehr als das Durchschnitts-Budget der offenen Top-6-Plaetze ein Neuzugang kosten darf, je belegtem Platz (0 bis 5). */
const PLATZ_FAKTOR = [2.0, 1.6, 1.4, 1.25, 1.25, 1.25] as const;

export type SpielerMw = { id: string; mw: number };

/**
 * Was die Kasse erlebt, wenn ein Klub einen Spieler an den freien Pool abgibt (Ersetzen, Rueckfederung, Notverkauf).
 * "alt": `VERKAUF_ANTEIL` x Marktwert kommen aus dem Nichts herein. "neu" (Stempel `geldKreislauf`): nichts kommt herein, ein Spieler mit
 * laufendem Vertrag kostet eine Abfindung (`ABFINDUNG_FAKTOR` x Restgehalt, mindestens ein halbes Jahr), die an niemanden geht.
 */
export function poolAbgabe(
  modus: GeldKreislaufModus,
  alt: "pool_erloes_rueckfederung" | "pool_erloes_notverkauf" | "pool_erloes_ersetzt",
  mwWert: number,
  vertrag: SchattenVertrag | undefined,
  saison: number,
  anteil: number = ABFINDUNG_FAKTOR,
): { art: "pool_erloes_rueckfederung" | "pool_erloes_notverkauf" | "pool_erloes_ersetzt" | "abfindung"; betrag: number } {
  if (modus !== "neu") return { art: alt, betrag: VERKAUF_ANTEIL * mwWert };
  if (!vertrag) return { art: "abfindung", betrag: 0 };
  return { art: "abfindung", betrag: -anteil * vertrag.g * Math.max(0.5, vertrag.e - saison) };
}

/** KAUF_MIT_ABFINDUNG (Stempel `kaufMitAbfindung`): wie die anderen Schalter fuer die Dauer EINES Kern-Aufrufs hereingereicht (`mitLohnKurve`). */
let aktiveKaufAbfindung: { anteil: number; saison: number } | null = null;
export function kaufAbfindungWirkt(): boolean {
  return aktiveKaufAbfindung !== null;
}
/** Abfindung, die die Aufloesung dieses Vertrags kostet; 0 ohne die Regel. */
export function abgabeKosten(vertrag: { g: number; e: number }): number {
  return aktiveKaufAbfindung ? aktiveKaufAbfindung.anteil * vertrag.g * Math.max(0.5, vertrag.e - aktiveKaufAbfindung.saison) : 0;
}
/** Ist der Neue die Zusatzkosten wert? Ohne Abfindung immer, sonst muss der Zugewinn an Marktwert sie (samt `handgeld`) decken. */
export function abgabeLohnt(mwNeu: number, mwAlt: number, abfindung: number, handgeld = 0): boolean {
  return abfindung <= 0 || mwNeu - mwAlt >= abfindung + handgeld;
}

/** GELD_LUECKEN: `betrag` > 0 ging ohne Empfaenger aus der Welt (Handgeld, Abfindung), < 0 kam davon zurueck. */
export function merkeOhneGegenueber(team: SchattenTeam, betrag: number): void {
  if (betrag !== 0 && Number.isFinite(betrag)) team.ohneGegenueber = runde((team.ohneGegenueber ?? 0) + betrag);
}

/**
 * HANDSCHRIFT (20.12., Stempel `schattenHandschrift`): eine Zahl je Klub und Spieler (0 = egal, positiv = passt zur Identität des Klubs,
 * negativ = passt nicht; `lib/schatten/schatten-profil.ts`). Sie verschiebt nur Gewichte und Rangfolgen beim Einkauf, sie schließt nie aus.
 * Ohne diese Funktion rechnet der Kern genau wie vorher (gleiche Zufallsfolge, gleiche Wahl).
 */
export type PassungFn = (teamId: string, spielerId: string) => number;
export type TeamStammKurz = Pick<SchattenTeamStamm, "id" | "kontinent" | "ligaStufe" | "ruf">;

export const KONTINENTE: readonly KontinentId[] = ["AUR", "SOL", "BRU", "VES"];

/** Saatwert aus einem Text (FNV-1a). */
export function saatAus(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Kleiner, schneller, deterministischer Zufall (mulberry32). */
export function zufall(saat: number): () => number {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function einnahmenVon(stamm: TeamStammKurz, faktor: number, liga2Faktor: number = LIGA2_EINNAHMEN_FAKTOR): number {
  return GRUNDWERT_EINNAHMEN * geldkraftVon(stamm.kontinent) * (0.7 + (0.6 * stamm.ruf) / 100) * (stamm.ligaStufe === 1 ? 1 : liga2Faktor) * faktor;
}

/** Liga-Schluessel eines Auslandsklubs fuer den Sponsor-Topf: "AUR-1". */
export function ligaSchluessel(stamm: Pick<SchattenTeamStamm, "kontinent" | "ligaStufe">): string {
  return `${stamm.kontinent}-${stamm.ligaStufe}`;
}

/**
 * EINNAHMEN DER AUSLANDSKLUBS (Stempel `auslandBuchung`, 20.12.): "alt" = freie Formel `einnahmenVon`. "neu" = wie bei uns ein Sponsor-Topf je Liga:
 * Topf = `AUSLAND_TOPF_SATZ` x Summe der Ligagehaelter (hoechstens +-`AUSLAND_TOPF_BREMSE` gegen den Topf der Vorsaison), nach Ruf-Gewicht (0,8 bis 1,2) auf die
 * Klubs verteilt, dazu ein fester Ueberschuss je Klub. Der Topf folgt dem Weltfaktor voll, der Ueberschuss mit `AUSLAND_UEBERSCHUSS_ELASTIZITAET`.
 * `plan` = Einnahmen bei Faktor 1 (Bezug fuer Gehaltsrahmen und Rücklage), `ist` = mit dem Faktor der Saison, `topf` = neue Topfwerte je Liga (Bezug der naechsten Bremse).
 */
export function auslandsEinnahmen(input: {
  teams: readonly SchattenTeam[];
  stammVon: ReadonlyMap<string, TeamStammKurz>;
  faktor: number;
  topfAlt?: Record<string, number>;
  modus: AuslandBuchungModus;
  /**
   * LIGAGELD (Stempel `ligageld`, nur mit `modus` "neu"): zwei Drittel des Sponsor-Topfs zahlt das Ligageld (Sockel gleich fuer alle, Preisgeld nach `plaetze`, Liga 2 halb, Geldkraft des
   * Kontinents), der eigene Topf behaelt ein Drittel. `plaetze` = Platz je Klub in der eigenen Liga (fehlt: Ligamitte, also Preisgeld im Mittel).
   */
  ligageld?: { plaetze?: ReadonlyMap<string, number> } | null;
}): { ist: Map<string, number>; plan: Map<string, number>; topf: Record<string, number> } {
  const ist = new Map<string, number>();
  const plan = new Map<string, number>();
  const topf: Record<string, number> = {};
  const gewicht = (stamm: TeamStammKurz) => 0.8 + (0.4 * stamm.ruf) / 100;
  if (input.modus !== "neu") {
    for (const t of input.teams) {
      const stamm = input.stammVon.get(t.id);
      if (!stamm) continue;
      ist.set(t.id, einnahmenVon(stamm, input.faktor) * lohnWachstumEinnahmenFaktor(aktiveLohnStufen));
      plan.set(t.id, einnahmenVon(stamm, 1) * lohnWachstumEinnahmenFaktor(aktiveLohnStufen));
    }
    return { ist, plan, topf };
  }
  // Feste Einnahmen ziehen mit dem Lohnwachstum (1 ohne Regel).
  const mitwachsen = lohnWachstumEinnahmenFaktor(aktiveLohnStufen);
  const ligen = new Map<string, Array<{ team: SchattenTeam; stamm: TeamStammKurz }>>();
  for (const team of input.teams) {
    const stamm = input.stammVon.get(team.id);
    if (!stamm) continue;
    const schluessel = ligaSchluessel(stamm);
    const liste = ligen.get(schluessel) ?? [];
    liste.push({ team, stamm });
    ligen.set(schluessel, liste);
  }
  for (const [schluessel, liste] of ligen) {
    if (aktiveAuslandGeld && input.ligageld) {
      // AUSLAND-GELD (Stempel `auslandGeld`): feste Einnahmen wie bei uns, nicht mehr der Gehaelter-Topf. `plan` ist die RAHMENBASIS: `GEHALT_ANTEIL_FUELLEN x plan` = `AUSLAND_GEHALT_ZIELQUOTE` x feste
      // Einnahmen (TV-Geld + Sponsoren), `GEHALT_ANTEIL_MAX x plan` etwa die harte Sperre 110 % unseres Vorstands. Der Puffer (Fans) zaehlt nicht zum Rahmen, er steckt nur in `ist`.
      const k = liste[0]!.stamm.kontinent;
      const n1 = ligen.get(`${k}-1`)?.length ?? 0;
      const n2 = ligen.get(`${k}-2`)?.length ?? 0;
      const summeGewicht = liste.reduce((a, { stamm }) => a + gewicht(stamm), 0);
      let festSumme = 0;
      for (const { team, stamm } of liste) {
        const teile = auslandGeldTeile({ kontinent: k, liga: stamm.ligaStufe === 2 ? 2 : 1, n1, n2, gewicht: gewicht(stamm), summeGewicht, platz: input.ligageld.plaetze?.get(team.id), faktor: input.faktor, tvVielfaches: tvVielfachesVon(k), liga2Anteil: liga2AnteilVon(k) });
        const zuwachs = (teile.tv + teile.sponsor) * (mitwachsen - 1);
        plan.set(team.id, (AUSLAND_GEHALT_ZIELQUOTE * teile.fest * mitwachsen) / GEHALT_ANTEIL_FUELLEN);
        ist.set(team.id, teile.ist + zuwachs);
        festSumme += teile.fest * mitwachsen;
      }
      topf[schluessel] = runde(festSumme);
      continue;
    }
    let roh = AUSLAND_TOPF_SATZ * liste.reduce((a, { team }) => a + team.spieler.reduce((b, v) => b + v.g, 0), 0);
    const alt = input.topfAlt?.[schluessel];
    if (alt && alt > 0) roh = Math.min(alt * (1 + AUSLAND_TOPF_BREMSE), Math.max(alt * (1 - AUSLAND_TOPF_BREMSE), roh));
    // Der Bezug der naechsten Bremse bleibt der volle Topf; mit Ligageld wird nur der eigene Teil (ein Drittel) als Sponsor gezahlt.
    topf[schluessel] = runde(roh);
    const eigenRoh = input.ligageld ? roh * LIGAGELD.eigenAnteil : roh;
    const summeGewicht = liste.reduce((a, { stamm }) => a + gewicht(stamm), 0);
    for (const { team, stamm } of liste) {
      const sponsor = (eigenRoh * gewicht(stamm)) / summeGewicht;
      const rest = AUSLAND_TOPF_UEBERSCHUSS * GRUNDWERT_EINNAHMEN * geldkraftVon(stamm.kontinent) * (stamm.ligaStufe === 1 ? 1 : LIGA2_EINNAHMEN_FAKTOR) * gewicht(stamm);
      let lgPlan = 0;
      let lgIst = 0;
      if (input.ligageld) {
        // Gleiche Rechnung wie bei uns (`lib/sponsors/ligageld-modell.ts`), je Kontinent mit seinen beiden Ligen und seiner Geldkraft.
        const n1 = ligen.get(`${stamm.kontinent}-1`)?.length ?? 0;
        const n2 = ligen.get(`${stamm.kontinent}-2`)?.length ?? 0;
        const mitte = ligageldMitte({ liga: stamm.ligaStufe === 2 ? 2 : 1, n1, n2, faktor: 1, geldkraft: geldkraftVon(stamm.kontinent) });
        const groesse = stamm.ligaStufe === 2 ? n2 : n1;
        const platz = input.ligageld.plaetze?.get(team.id) ?? (groesse + 1) / 2;
        lgPlan = mitte * mitwachsen;
        lgIst = (ligageldSockel(mitte) + ligageldPreisgeld(mitte, platz, groesse)) * input.faktor * mitwachsen;
      }
      plan.set(team.id, sponsor + rest + lgPlan);
      ist.set(team.id, sponsor * input.faktor + rest * (1 + AUSLAND_UEBERSCHUSS_ELASTIZITAET * (input.faktor - 1)) + lgIst);
    }
  }
  return { ist, plan, topf };
}

/** AUSLAND-SCHUTZ (Stempel `auslandSchutz`): schwache Laender zahlen reichen Laendern keine Abloese fuer Aussortierte. */
let aktiverAuslandSchutz = false;
export function mitAuslandSchutz<T>(aktiv: boolean, arbeit: () => T): T {
  const vorher = aktiverAuslandSchutz;
  aktiverAuslandSchutz = aktiv;
  try {
    return arbeit();
  } finally {
    aktiverAuslandSchutz = vorher;
  }
}
const istReichesLand = (k: KontinentId): boolean => k === "AUR" || k === "SOL";

type ErsetztenEingabe = {
  teams: readonly SchattenTeam[];
  stammVon: ReadonlyMap<string, TeamStammKurz>;
  verkaeufer: SchattenTeam;
  vertrag: SchattenVertrag;
  mw: (id: string) => number;
  einPlan: (teamId: string) => number | undefined;
  saison: number;
  rng: () => number;
  bremse?: SchattenBremseModus;
};

/** Wer wuerde den Ersetzten zu diesem Preis nehmen? Rein (keine Buchung). `preisFaktor` ohne Angabe: der Handelspreis des Kaeufer-Kontinents. */
function sucheKaeuferFuerErsetzten(input: ErsetztenEingabe & { preisFaktor?: number }): { kaeufer: SchattenTeam; preis: number; gehaltNeu: number } | null {
  if (input.bremse !== "neu") return null;
  const wert = input.mw(input.vertrag.p);
  if (!(wert > 0)) return null;
  const reihe = [...input.teams].filter((t) => t.id !== input.verkaeufer.id).sort((a, b) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1));
  for (const kaeufer of reihe) {
    const stamm = input.stammVon.get(kaeufer.id);
    if (!stamm || !nimmtDazu(kaeufer, wert, input.mw, input.bremse)) continue;
    const schutz = aktiverAuslandSchutz && istReichesLand(input.verkaeufer.k) && !istReichesLand(kaeufer.k) ? AUSLAND_SCHUTZ_ABLOESE_ANTEIL : 1;
    const preis = runde((input.preisFaktor ?? HANDEL_PREIS_FAKTOR[kaeufer.k]) * wert * schutz);
    const gehaltNeu = aktiverAuslandMarkt ? Math.max(gehaltZiel(wert, kaeufer.k, input.vertrag.p), input.vertrag.g) : gehaltZiel(wert, kaeufer.k, input.vertrag.p);
    const gehaltAlle = kaeufer.spieler.reduce((a, v) => a + v.g, 0);
    const plan = input.einPlan(kaeufer.id) ?? einnahmenVon(stamm, 1);
    if (aktiveGehaltPuffer) {
      if (!pufferTraegtKauf(kaufKasse(kaeufer, plan), gehaltAlle + gehaltNeu, preis, plan)) continue;
    } else {
      if (gehaltAlle + gehaltNeu > GEHALT_ANTEIL_FUELLEN * plan) continue;
      const ruecklage = RUECKLAGE_ANTEIL * (gehaltAlle + gehaltNeu);
      if (kaufKasse(kaeufer, plan) - preis < ruecklage || preis > AUSLAND_KASSE_ANTEIL_MAX * Math.max(0, kaufKasse(kaeufer, plan) - ruecklage)) continue;
    }
    if (kaeufer.spieler.length > 0) {
      const slot = summeBesteSechs(kaeufer.spieler.map((v) => input.mw(v.p))) / Math.min(6, kaeufer.spieler.length);
      const stark = kaeufer.k === "AUR" || kaeufer.k === "SOL";
      if (stark ? wert < PASSUNG_STARK_MIN * slot : wert > PASSUNG_SCHWACH_MAX * slot) continue;
    }
    return { kaeufer, preis, gehaltNeu };
  }
  return null;
}

/** KAUF_MIT_ABFINDUNG: erst zum Handelspreis, sonst zum Reservisten-Preis (billiger verkaufen ist besser als aufloesen). */
export function findeKaeuferFuerErsetzten(input: ErsetztenEingabe): { kaeufer: SchattenTeam; preis: number; gehaltNeu: number } | null {
  return sucheKaeuferFuerErsetzten(input) ?? (aktiveKaufAbfindung ? sucheKaeuferFuerErsetzten({ ...input, preisFaktor: HANDEL_VERKAUF_MIN_REST }) : null);
}

/**
 * ERSETZTEN WEITERGEBEN (Stempel `auslandBuchung`, 20.12.): ein Auslandsklub, der aufruestet, wirft den Ersetzten nicht in den Pool (Abfindung, Geld weg), sondern verkauft
 * ihn wie unsere Teams: der kassenstaerkste Klub, der ihn bezahlen kann (Platz im Kader, Gehalt unter dem Rahmen, Ablöse aus freier Kasse nach Rücklage, Passung), zahlt
 * `HANDEL_PREIS_FAKTOR` x Marktwert und uebernimmt den Vertrag zum Ziel-Gehalt. Gibt `false` zurueck, wenn niemand kauft (dann bleibt der Pool mit Abfindung der letzte Weg).
 * Nur mit `bremse` "neu" (ohne Top-6-Kappe). Aendert `teams` an Ort und Stelle (Kasse, Kader) und bucht beide Seiten im Kontobuch.
 */
export function vermittleErsetzten(input: ErsetztenEingabe): boolean {
  const fund = findeKaeuferFuerErsetzten(input);
  if (!fund) return false;
  const { kaeufer, preis, gehaltNeu } = fund;
  const wert = input.mw(input.vertrag.p);
  const konto = { gegenpartei: input.verkaeufer.id, gruppe: `${input.saison}:ersetzt:${input.vertrag.p}` };
  bucheKonto(kaeufer.id, "abloese_gezahlt", -preis, konto);
  bucheKonto(input.verkaeufer.id, "abloese_erhalten", preis, { gegenpartei: kaeufer.id, gruppe: konto.gruppe });
  kaeufer.kasse = runde(kaeufer.kasse - preis);
  kaeufer.spieler.push({ p: input.vertrag.p, g: runde(gehaltNeu), e: input.saison + laufzeitFuerKlub(input.rng, { spielerId: input.vertrag.p, kader: kaeufer.spieler, saison: input.saison, mw: input.mw }), ...(aktiverAuslandMarkt ? { f: 1 as const } : {}) });
  input.verkaeufer.kasse = runde(input.verkaeufer.kasse + preis);
  return true;
}

/**
 * LOHN JE LAND (Stempel `auslandLohn`): was der Spieler bei uns fordern wuerde, mal Faktor des Landes. `spielerId` ohne Angabe (oder ohne Forderung)
 * nimmt nur fuer Platzhalter (Fuellspieler im Plan) das uebliche Verhaeltnis Forderung zu Marktwert.
 */
export function gehaltZiel(mw: number, kontinent: KontinentId, spielerId?: string): number {
  if (aktiverLandLohn) {
    const forderung = spielerId ? aktiverLandLohn.forderung(spielerId) : 0;
    return (forderung > 0 ? forderung : aktiverLandLohn.fuellJeMw * mw) * lohnFaktorLand(kontinent, true);
  }
  const lohn = aktiveLohnKurve ? aktiveLohnKurve(mw, kontinent) : 1;
  // Stempel `auslandGehaltWelt` "neu": Weltpreis (ueberall gleich, reiche Laender nur ein paar Prozent mehr); sonst wie bisher Gehalt x Geldkraft.
  // Stempel `lohnGebiet`: der Aufschlag nach Geld steckt schon in der Lohnkurve des Gebiets (`aktiveLohnKurve(mw, kontinent)`), hier ist die Kraft 1.
  const kraft = aktiveGebietLohn ? 1 : aktiveGehaltWelt ? GEHALT_WELT_AUFSCHLAG[kontinent] : Math.min(GEHALT_GELDKRAFT_MAX, GELDKRAFT[kontinent]);
  return GEHALT_QUOTE * mw * kraft * (Number.isFinite(lohn) && lohn > 0 ? lohn : 1);
}

/**
 * WELTPREIS und BIET-SPIELRAUM (Stempel `auslandGehaltWelt`): wie die Lohnkurve reicht der Aufrufer den Modus fuer die Dauer EINES (synchronen) Kern-Aufrufs herein
 * (`mitLohnKurve(kurve, arbeit, true)`); ohne ihn rechnet alles wie bisher.
 */
let aktiveGehaltWelt = false;
/** AUSLAND-GELD (Stempel `auslandGeld`): wie `aktiveGehaltWelt` fuer die Dauer EINES Kern-Aufrufs hereingereicht (`mitLohnKurve`). */
let aktiveAuslandGeld = false;
/** LEICHTES WACHSTUM (Stempel `lohnWachstum`): Lohnstufen dieser Saison; die festen Auslands-Einnahmen (TV und Sponsoren) ziehen mit. Wie die anderen Schalter hereingereicht. */
let aktiveLohnStufen = 0;
/** GELD JE GEBIET (Stempel `geldGebiet`): TV-Vielfache nach Endmodell (`AUSLAND_TV_GEBIET`); wie die anderen Schalter fuer die Dauer EINES Kern-Aufrufs hereingereicht. */
let aktiveGeldGebiet = false;

/** GELD_VERTEILUNG (Stempel `geldVerteilung`): Schere Liga 1 zu 2 je Land und TV-Geld Aurelien, wie die anderen Schalter fuer die Dauer EINES Kern-Aufrufs hereingereicht. */
let aktiveGeldVerteilung = false;

/** GEHALT_PUFFER (Stempel `gehaltPuffer`): wie bei unseren KI-Klubs darf Gehalt ueber den festen Einnahmen aus dem Geld ueber der Ruecklage kommen, gerechnet nur fuers laufende Jahr. */
let aktiveGehaltPuffer = false;
export function gehaltPufferWirkt(): boolean {
  return aktiveGehaltPuffer;
}

/** Freies Geld ueber der Ruecklage nach den einmaligen Kosten eines Zugangs; 0 ohne die Regel (dann rechnet alles wie bisher). */
export function pufferRaum(kasse: number, gehaltSumme: number, einmalig = 0, reserve = 1): number {
  return aktiveGehaltPuffer ? Math.max(0, kasse - RUECKLAGE_ANTEIL * reserve * gehaltSumme - einmalig) : 0;
}

/**
 * GEHALT_PUFFER, Kauf mit Abloese: Abloese plus das Gehalt dieses Jahres ueber den festen Einnahmen (`GEHALT_ANTEIL_FUELLEN x plan`) muss aus dem Geld ueber der Ruecklage kommen.
 * Keine Prozent-Sperre mehr. `true` = bezahlbar.
 */
export function pufferTraegtKauf(kasse: number, gehaltNachKauf: number, preis: number, plan: number, reserve = 1): boolean {
  return preis + Math.max(0, gehaltNachKauf - GEHALT_ANTEIL_FUELLEN * plan) <= kasse - RUECKLAGE_ANTEIL * reserve * gehaltNachKauf + 1e-9;
}

/** TV-Vielfaches eines Kontinents (Stempel `geldGebiet` neu: Endmodell, sonst `AUSLAND_TV_VIELFACHES`). */
export function tvVielfachesVon(kontinent: KontinentId): number {
  if (aktiverLandLohn) return AUSLAND_TV_LANDLOHN[kontinent] + (aktiveVolleKader ? VOLLE_KADER_TV_VERSCHIEBUNG[kontinent] : 0) + (aktivesAufAbTv ? AUSLAND_AUF_AB_TV_VERSCHIEBUNG[kontinent] : 0);
  if (!aktiveGeldGebiet) return AUSLAND_TV_VIELFACHES[kontinent];
  return aktiveGeldVerteilung && kontinent === "AUR" ? GELD_VERTEILUNG.tvAurelien : AUSLAND_TV_GEBIET[kontinent];
}

/** Liga 2 im Verhaeltnis zu Liga 1 (TV-Geld und Sponsoren) je Kontinent; `undefined` ohne die Regel (dann 0,5). */
export function liga2AnteilVon(kontinent: KontinentId): number | undefined {
  return aktiveGeldVerteilung ? GELD_VERTEILUNG.liga2Anteil[kontinent] : undefined;
}

/** Geldkraft der Einnahmen: mit Weltpreis die etwas engere Tabelle der armen Kontinente (`GELDKRAFT_WELT`), sonst die alte. */
export function geldkraftVon(kontinent: KontinentId): number {
  return aktiveGehaltWelt ? GELDKRAFT_WELT[kontinent] : GELDKRAFT[kontinent];
}

/** Spielraum eines Klubs im Wettbieten um einen Star (0 ohne Weltpreis-Modus oder unter `GUT_MW`). Passung ab `BIET_PASSUNG_VOLL` voll, sonst (auch ohne Handschrift) die Haelfte. */
export function bietSpielraum(kontinent: KontinentId, mw: number, passung?: number): number {
  if (!aktiveGehaltWelt || aktiverLandLohn || mw < GUT_MW) return 0;
  return BIET_SPIELRAUM[kontinent] * (passung !== undefined && passung >= BIET_PASSUNG_VOLL ? 1 : 0.5);
}

/** Aufschlag des Gewinners: so viel, wie er braucht, um den zweiten Bieter zu schlagen (hoechstens sein eigener Spielraum); ohne zweiten Bieter keiner. */
export function bietAufschlag(eigen: number, andere: readonly number[]): number {
  if (andere.length === 0) return 0;
  return Math.min(eigen, Math.max(...andere));
}

/**
 * FUELL-RESERVE (Stempel `auslandGeld`): wer einen Stern kauft, legt Gehalt fuer die noch offenen Kaderplaetze zurueck (Fuellspieler bei `FUELL_MW_WELT`), sonst frisst der Stern den ganzen Rahmen und der
 * Kader bleibt bei zehn. `neuerPlatz` = der Kauf besetzt einen Platz. 0 ohne `auslandGeld` und ohne Zielkader-Angabe.
 */
export function fuellReserve(kontinent: KontinentId, kaderGroesse: number, bremse: SchattenBremseModus | undefined, neuerPlatz = true, klub?: KaderKlub): number {
  if (!aktiveAuslandGeld) return 0;
  const offen = Math.max(0, kaderWunschVon(kontinent, bremse, klub) - kaderGroesse - (neuerPlatz ? 1 : 0));
  return offen * gehaltZiel(AUSLAND_GELD_FUELL_MW, kontinent);
}

/**
 * LOHNKLASSEN (Stempel `lohnKlassen`, Schritt 4): der Kern liest nie den Spielstand. Der Aufrufer (Spielstand-Anbindung) reicht die Kurve „Niveau jetzt zu Niveau beim Start“ fuer die Dauer EINES
 * (synchronen) Kern-Aufrufs herein; ohne sie ist das Gehalt wie bisher. Verschachtelt sich sauber (der alte Wert kommt zurueck), auch bei einer Stoerung.
 */
let aktiveLohnKurve: ((marktwert: number, kontinent?: KontinentId) => number) | null = null;
/** LOHN JE GEBIET (Stempel `lohnGebiet`): die Kurve kennt den Kontinent (eigene Hoehe, Aufschlag nach Geld), `gehaltZiel` rechnet dann keine zweite Geldkraft ein. */
let aktiveGebietLohn = false;
/** AUSLAND_KADER (Stempel `auslandKader`): Zielkader je Gebiet und Liga, Hoechstkader 18 (mit Entwicklungsplaetzen). */
let aktiveKaderGebiet = false;
let aktiveKaderSicherung = false;
/** KADER_NACH_BEDARF (Stempel `kaderNachBedarf`): Ersetzte und gute Freie nur bei Bedarf, Randspieler ueber dem Ziel laufen aus. */
let aktiverNachBedarf = false;
/** AUSLAND_VOLLE_KADER (Stempel `auslandVolleKader`): groessere Wunschkader in Liga 1 (`kaderWunschVon`, `fuelleVolleKader`). */
let aktiveVolleKader = false;
/** AUSLAND_BESTE_FREIE (Stempel `auslandBesteFreie`): beim Auffuellen die besten bezahlbaren Freien zuerst (`tauscheAufBesteFreie`). */
let aktiveBesteFreie = false;
/** AUSLAND_AUF_ABSTIEG (Stempel `auslandAufAbstieg`): TV-Geld von Aurelien und Solmara zu Brumeval und Vesperia. */
let aktivesAufAbTv = false;

/** KADER_SICHERUNG (22.12.): Kredite, Verlaengern ohne Ruecklage, Raten und Unterhalt gehen vom Kaufgeld ab. */
export function kaderSicherungWirkt(): boolean {
  return aktiveKaderSicherung;
}

/**
 * KADER_SICHERUNG: ein Klub mit 12 oder mehr Spielern nimmt nichts mehr aus dem Pool, wenn dort nur noch so viele sind, wie den kleineren Klubs bis 12 fehlen
 * (sonst kaufen die reichen den Pool leer, und das Auffuellen findet niemanden; Probe 22.12.).
 */
export function poolReserviert(teams: readonly SchattenTeam[], team: SchattenTeam, poolGroesse: number): boolean {
  if (!aktiveKaderSicherung || team.spieler.length < KADER_SICHERUNG_ZIEL) return false;
  return poolGroesse <= teams.reduce((a, t) => a + Math.max(0, KADER_SICHERUNG_ZIEL - t.spieler.length), 0);
}

/** Kasse, die fuer einen Kauf mit Abloese zaehlt: ohne die Kreditraten und den Unterhalt (Verwaltung) dieser Saison (wie `abloeseGrenze` bei uns). */
export function kaufKasse(team: Pick<SchattenTeam, "kasse" | "kredite">, plan: number): number {
  return aktiveKaderSicherung ? team.kasse - schattenJahresRaten(team) - VERWALTUNG * plan : team.kasse;
}

/** Was der Kern fuer den Lohn je Land aus dem Spielstand braucht (Stempel `auslandLohn`, gebaut in `schatten-lohn.ts`). */
export type LandLohn = {
  /** Unsere normale Gehaltsforderung des Spielers, 0 wenn unbekannt. */
  forderung: (spielerId: string) => number;
  /** Forderung je C Marktwert bei guenstigen Spielern, nur fuer Platzhalter ohne Spieler. */
  fuellJeMw: number;
  /** Handgeld bei der Unterschrift eines Vertragslosen (wie bei uns nach seiner Marktklasse). */
  handgeld: (spielerId: string, jahresgehalt: number) => number;
  /** Treue Spieler bleiben, auch wenn anderswo mehr gezahlt wird. */
  loyal: (spielerId: string) => boolean;
  /** Seine Wunschlaufzeit in Saisons. */
  wunschLaufzeit: (spielerId: string) => number | null;
};
let aktiverLandLohn: LandLohn | null = null;
/** Gilt der Lohn je Land fuer den laufenden Kern-Aufruf? */
export function landLohnWirkt(): boolean {
  return aktiverLandLohn !== null;
}

/** Mit Lohn je Land: so viele billige Plaetze fuellt ein armer Klub vorab (Rest bis zum Mindestkader bleibt fuer bessere Spieler). */
const LAND_GRUNDSTOCK = KADER_MIN - 3;
/** Mit Lohn je Land geht der Mindestkader (wie bei uns) vor dem Gehaltsrahmen, sonst der alte Pflichtkader. */
function pflichtkaderVon(): number {
  return aktiverLandLohn ? KADER_MIN : NIVEAU_PFLICHTKADER;
}
function medianVon(werte: number[]): number {
  if (werte.length === 0) return 0;
  const reihe = [...werte].sort((a, b) => a - b);
  return reihe[Math.floor(reihe.length / 2)]!;
}

/** Stempel `auslandMarkt`: wer weiterverkauft wird, verdient beim neuen Klub nicht weniger als vorher. */
let aktiverAuslandMarkt = false;
/** Handgeld beim Verpflichten eines Vertragslosen: mit Lohn je Land wie bei uns, sonst das halbe Jahresgehalt. */
export function handgeldVon(spielerId: string, jahresgehalt: number): number {
  return aktiverLandLohn ? aktiverLandLohn.handgeld(spielerId, jahresgehalt) : HANDGELD_ANTEIL * jahresgehalt;
}
/** Zahlt irgendwo (auch bei uns, Faktor 1) jemand so viel mehr, wie ein Spieler fuer einen Wechsel verlangt? */
function anderswoDeutlichMehr(kontinent: KontinentId): boolean {
  return Math.max(1, ...Object.values(LOHN_FAKTOR_LAND)) >= lohnFaktorLand(kontinent, true) * (1 + WECHSEL_AUFSCHLAG_MIN) - 1e-9;
}

export function mitLohnKurve<T>(kurve: ((marktwert: number, kontinent?: KontinentId) => number) | null | undefined, arbeit: () => T, gehaltWelt = false, auslandGeld = false, gebietLohn = false, geldGebiet = false, kaderGebiet = false, gehaltPuffer = false, kaderSicherung = false, geldVerteilung = false, auslandMarkt = false, landLohn: LandLohn | null = null, nachBedarf = false, volleKader = false, besteFreie = false, lohnWachstumStufen = 0, kaufAbfindung: { anteil: number; saison: number } | null = null, aufAbTv = false): T {
  const altKaufAbfindung = aktiveKaufAbfindung;
  aktiveKaufAbfindung = kaufAbfindung;
  const altStufen = aktiveLohnStufen;
  aktiveLohnStufen = lohnWachstumStufen;
  const altBedarf = aktiverNachBedarf;
  const altVolle = aktiveVolleKader;
  const altBeste = aktiveBesteFreie;
  aktiveBesteFreie = besteFreie;
  aktiverNachBedarf = nachBedarf;
  aktiveVolleKader = volleKader;
  const altMarkt = aktiverAuslandMarkt;
  aktiverAuslandMarkt = auslandMarkt;
  const alt = aktiveLohnKurve;
  const altWelt = aktiveGehaltWelt;
  const altGeld = aktiveAuslandGeld;
  const altGebiet = aktiveGebietLohn;
  const altGeldGebiet = aktiveGeldGebiet;
  const altKaderGebiet = aktiveKaderGebiet;
  const altPuffer = aktiveGehaltPuffer;
  const altVerteilung = aktiveGeldVerteilung;
  const altSicherung = aktiveKaderSicherung;
  const altLandLohn = aktiverLandLohn;
  const altAufAbTv = aktivesAufAbTv;
  aktivesAufAbTv = aufAbTv;
  aktiverLandLohn = auslandGeld ? landLohn : null;
  aktiveLohnKurve = kurve ?? null;
  aktiveGehaltWelt = gehaltWelt;
  aktiveAuslandGeld = auslandGeld;
  aktiveGebietLohn = Boolean(kurve) && gebietLohn;
  aktiveGeldGebiet = auslandGeld && geldGebiet;
  aktiveKaderGebiet = kaderGebiet;
  aktiveGehaltPuffer = auslandGeld && gehaltPuffer;
  aktiveGeldVerteilung = auslandGeld && geldVerteilung;
  aktiveKaderSicherung = kaderSicherung;
  try {
    return arbeit();
  } finally {
    aktiveLohnStufen = altStufen;
    aktiveKaufAbfindung = altKaufAbfindung;
    aktiveLohnKurve = alt;
    aktiveGehaltWelt = altWelt;
    aktiveAuslandGeld = altGeld;
    aktiveGehaltPuffer = altPuffer;
    aktiveGeldVerteilung = altVerteilung;
    aktiveKaderSicherung = altSicherung;
    aktiverLandLohn = altLandLohn;
    aktivesAufAbTv = altAufAbTv;
    aktiveGebietLohn = altGebiet;
    aktiveGeldGebiet = altGeldGebiet;
    aktiveKaderGebiet = altKaderGebiet;
    aktiverAuslandMarkt = altMarkt;
    aktiverNachBedarf = altBedarf;
    aktiveVolleKader = altVolle;
    aktiveBesteFreie = altBeste;
  }
}

/** Der Klub, dessen Kader gemeint ist (Kennung und Liga), fuer den Zielkader je Gebiet und Liga. `liga` (Teams der Welt) oder `ligaStufe` (Stamm). */
export type KaderKlub = { id: string; liga?: number; ligaStufe?: number };

/** Ganzzahliger Zielkader eines Klubs aus einer Kommazahl: ein fester Hash je Klub entscheidet, wer den Platz mehr hat (Mittel = Kommazahl, kein Zufall). */
export function kaderZielKlub(basis: number, klubId: string): number {
  const ganz = Math.floor(basis);
  const rest = basis - ganz;
  return ganz + (rest > 0 && (saatAus(`kader:${klubId}`) % 1000) / 1000 < rest ? 1 : 0);
}

/**
 * Zielkader eines Klubs: "alt" 14/12, "neu" 14/14/13/12 (Chris 20.12.: 13 bis 14 im Schnitt, Hoechstkader 16 als Puffer). Mit Stempel `auslandKader` je Gebiet UND Liga (`KADER_ZIEL_GEBIET`, mit Entwicklungsplaetzen);
 * ohne Klub-Angabe der gerundete Wert der Liga 1.
 */
export function kaderZielVon(k: KontinentId, bremse: SchattenBremseModus | undefined, klub?: KaderKlub): number {
  if (bremse === "neu" && aktiveKaderGebiet) {
    const zweite = (klub?.ligaStufe ?? klub?.liga ?? 1) === 2;
    const gebiet = (aktiverNachBedarf ? KADER_ZIEL_NACH_BEDARF : KADER_ZIEL_GEBIET)[k][zweite ? 1 : 0];
    // Stempel `auslandVolleKader`: liegt das Ziel der Liga 1 unter dem Gebietswert (Aurelien, Solmara), gilt das Ziel.
    const basis = aktiveVolleKader && !zweite ? Math.min(gebiet, VOLLE_KADER_ZIEL[k]) : gebiet;
    return klub ? kaderZielKlub(basis, klub.id) : Math.round(basis);
  }
  return bremse === "neu" ? KADER_ZIEL_NEU[k] : KADER_ZIEL[k];
}

/**
 * WUNSCHKADER (Stempel `auslandVolleKader`, nur mit `auslandKader`): Liga 1 will mehr Spieler als ihren Zielkader (`VOLLE_KADER_ZIEL`). Dafuer legt der Klub Gehalt zurueck, haelt Vertraege und baut erst danach;
 * geholt werden die zusaetzlichen Spieler nur in `fuelleVolleKader` (Rangfolge, freier Markt bleibt). Sonst dasselbe wie `kaderZielVon`.
 */
export function kaderWunschVon(k: KontinentId, bremse: SchattenBremseModus | undefined, klub?: KaderKlub): number {
  const basis = kaderZielVon(k, bremse, klub);
  if (!aktiveVolleKader || !aktiveKaderGebiet || bremse !== "neu" || !klub || (klub.ligaStufe ?? klub.liga ?? 1) !== 1) return basis;
  return Math.max(basis, kaderZielKlub(VOLLE_KADER_ZIEL[k], klub.id));
}

/** Hoechstkader, bis zu dem ein Kauf (Angebot, Handel, wertvoller Freier) den Kader noch aufstocken darf. "alt": der Zielkader. Mit Stempel `auslandKader` 18 (16 + 2 Entwicklungsplaetze). */
export function kaderMaxVon(k: KontinentId, bremse: SchattenBremseModus | undefined): number {
  if (bremse === "neu" && aktiveKaderGebiet) return KADER_MAX_GEBIET;
  return bremse === "neu" ? KADER_MAX_NEU : KADER_ZIEL[k];
}

/**
 * Bis zu welcher Groesse ein Klub einen Ersetzten oder guten Freien OHNE weiteres dazunimmt. Mit `kaderNachBedarf` sein Zielkader (darueber nur bei Bedarf, `nimmtDazu`);
 * gezielte Kaeufe gehen immer bis zum Hoechstkader. Ohne den Stempel wie bisher bis zum Hoechstkader.
 */
export function aufnahmeGrenzeVon(k: KontinentId, bremse: SchattenBremseModus | undefined, klub?: KaderKlub): number {
  return aktiverNachBedarf && bremse === "neu" && aktiveKaderGebiet ? kaderZielVon(k, bremse, klub) : kaderMaxVon(k, bremse);
}

/**
 * AUFNAHME (Chris 22.12.: jedes Team darf 16 plus 2, in jedem Land): der Zielkader ist nur eine Neigung, keine Obergrenze. Darunter nimmt ein Klub jeden bezahlbaren Abgegebenen oder
 * Vereinslosen dazu, darueber bis zum Hoechstkader nur bei echtem Bedarf (der Neue waere bei ihm Stammspieler). Geld und Gehalt prueft der Aufrufer.
 */
export function nimmtDazu(team: SchattenTeam, mwNeu: number, mw: (id: string) => number, bremse: SchattenBremseModus | undefined): boolean {
  const groesse = team.spieler.length;
  if (groesse < aufnahmeGrenzeVon(team.k, bremse, team)) return true;
  return groesse < kaderMaxVon(team.k, bremse) && kaufRolle(team.spieler.map((v) => mw(v.p)), mwNeu) === "stamm";
}

/** Wahrscheinlichkeit, einen auslaufenden Vertrag zu verlaengern ("neu"): gute Spieler fast immer, zu teure und schwache meist nicht. */
export function verlaengernWahrscheinlichkeit(mw: number, gehalt: number, ziel: number, imKern: boolean): number {
  if (gehalt > ZU_TEUER_FAKTOR * ziel) return VERLAENGERN_ZU_TEUER;
  if (mw >= GUT_MW) return VERLAENGERN_GUT;
  return imKern ? VERLAENGERN_KERN_NEU : VERLAENGERN_REST;
}

/**
 * GEHALT_PUFFER, Verlaengern im Ausland (Chris 22.12.: „eigene verlängern darf davon niemals geblockt sein“): keine Sperre mehr. Der Klub waehlt nur noch aus: der Kern, alles bis zum Mindestkader
 * und jeder Vertrag bis zum Kaderschnitt geht immer; nur ein teurer Bankspieler laeuft aus, wenn das Gehalt dieses Jahres nicht mehr aus Rahmen und freiem Geld bezahlbar waere.
 */
export function auslandVerlaengerungSinnvoll(i: { imKern: boolean; kader: number; gehaltBisher: number; gehaltNeu: number; schnitt: number; tragbar: number }): boolean {
  return i.imKern || i.kader < KADER_MIN || i.gehaltNeu <= i.schnitt || i.gehaltBisher + i.gehaltNeu <= i.tragbar;
}

/** Obergrenze der Top-6-Marktwertsumme dieses Klubs. "neu" (Stempel `schattenBremse`): keine Kappe, das Geld bremst. */
export function kappeVon(stamm: TeamStammKurz, unserBestes6: number, bremse?: SchattenBremseModus): number {
  if (bremse === "neu") return Number.POSITIVE_INFINITY;
  return TOP6_KAPPE[stamm.kontinent] * unserBestes6 * (stamm.ligaStufe === 1 ? 1 : KAPPE_LIGA2) * (0.7 + (0.3 * stamm.ruf) / 100);
}

/**
 * AUSLAND_NIVEAU (Stempel `auslandNiveau`): jeder Auslandsklub hat ein WEICHES Zielband in der Rangfolge der Spieler ohne Kader (Pool). `lage(mw)` ist der Anteil der
 * Spieler ohne Kader, die staerker sind (0 = der Staerkste, 1 = der Schwaechste). Reiche Kontinente zielen auf die obere, arme auf die untere Haelfte; wer zu stark fuer
 * das Band ist, wird nur mit sinkender Wahrscheinlichkeit genommen und bleibt sonst frei, wer schwaecher ist, wird kaum gebremst (die Baenke muessen voll werden).
 * Ohne diese Angabe rechnet der Kern genau wie vorher (keine Zufallszahl mehr oder weniger, gleiche Wahl).
 */
export type NiveauEingabe = {
  lage: (mw: number) => number;
  /** Ein Spitzenspieler (die staerksten Spieler ohne Kader): er wird nie abgelehnt, nur Geld und Kader entscheiden, bei welchem Klub er landet. */
  spitze?: (mw: number) => boolean;
};

/** Lage fuer das Zielband: die allerstaerksten Spieler zaehlen als Spieler der Mitte des Bands der reichen Kontinente (sie muessen ein Team finden). */
export function niveauLageMitSpitze(lageRoh: number): number {
  return lageRoh < NIVEAU_SPITZE ? NIVEAU_SPITZE_LAGE : lageRoh;
}

/** Mitte des Zielbands (Lage im Pool) eines Auslandsklubs: Kontinent, Liga 2 weiter unten, hoher Ruf etwas weiter oben. */
export function niveauMitteVon(stamm: TeamStammKurz): number {
  return NIVEAU_MITTE[stamm.kontinent] + (stamm.ligaStufe === 1 ? 0 : NIVEAU_LIGA2_PLUS) - NIVEAU_RUF_WIRKUNG * (stamm.ruf / 100 - 0.5);
}

/** Annahme-Wahrscheinlichkeit: nur ZU STARKE Spieler werden gebremst; wer schwaecher als das Band ist, wird immer genommen (die Baenke muessen voll werden). */
export function niveauAnnahme(stamm: TeamStammKurz, lage: number): number {
  return lage >= niveauMitteVon(stamm) ? 1 : niveauPassung(stamm, lage);
}

/** Passung eines Spielers (seine Lage im Pool) zum Zielband des Klubs: 1 im Band, sinkt weich, nie hart null. Zu starke Spieler fallen steil ab, zu schwache flach. */
export function niveauPassung(stamm: TeamStammKurz, lage: number): number {
  const d = lage - niveauMitteVon(stamm);
  const breite = d < 0 ? NIVEAU_BREITE_OBEN : NIVEAU_BREITE_UNTEN;
  return Math.exp(-((d / breite) ** 2));
}

/** Reichtum eines Auslandsklubs fuer die Erstverteilung (`auslandReichtum`): 1 = Aurelien Liga 1, Liga 2 deutlich darunter, Ruf +-`REICHTUM.ruf`/2. */
export function reichtumVon(stamm: TeamStammKurz): number {
  const spitze = Math.max(...Object.values(REICHTUM_NIVEAU));
  return (REICHTUM_NIVEAU[stamm.kontinent] / spitze) * (stamm.ligaStufe === 1 ? 1 : REICHTUM.liga2) * (1 + REICHTUM.ruf * (stamm.ruf / 100 - 0.5));
}

/**
 * Zielstaerke je Klub (1 = staerkster Spieler ohne Kader, 0 = schwaechster) bei einer Reihenfolge nach Reichtum: der Klub steht an Platz c der Kaderplaetze aller Klubs und
 * bekommt die Spieler um den Rang c im Pool. Die Mitte der eigenen Plaetze zaehlt.
 */
export function reichtumZiele(stamm: readonly TeamStammKurz[], plaetze: (k: KontinentId, klub?: TeamStammKurz) => number, poolGroesse: number): Map<string, number> {
  const geordnet = [...stamm].sort((a, b) => reichtumVon(b) - reichtumVon(a) || (a.id < b.id ? -1 : 1));
  const ziele = new Map<string, number>();
  let davor = 0;
  for (const klub of geordnet) {
    const eigene = plaetze(klub.kontinent, klub);
    ziele.set(klub.id, 1 - (davor + eigene / 2) / Math.max(1, poolGroesse));
    davor += eigene;
  }
  return ziele;
}

/** Gewicht eines Klubs mit Zielstaerke `ziel` fuer einen Spieler der Staerke `staerke01`: exp(-(Abstand/Breite)^2), nie unter `REICHTUM.boden`. */
export function reichtumGewicht(ziel: number, staerke01: number): number {
  return Math.max(REICHTUM.boden, Math.exp(-(((staerke01 - ziel) / REICHTUM.breite) ** 2)));
}

export function summeBesteSechs(mws: number[]): number {
  return [...mws].sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
}

export function laufzeitZiehen(rng: () => number): number {
  const r = rng();
  let acc = 0;
  for (const [laufzeit, gewicht] of LAUFZEIT_GEWICHTE) {
    acc += gewicht;
    if (r < acc) return laufzeit;
  }
  return LAUFZEIT_GEWICHTE[LAUFZEIT_GEWICHTE.length - 1]![0];
}

/** LAUFZEIT-PLAN (Stempel `laufzeitPlan`): liefert Alter und Potenzial eines Spielers, solange der Kern-Aufruf laeuft; `null` = die alte Zufallsziehung. */
export type SchattenLaufzeitSpieler = (spielerId: string) => { alter: number | null; klaresPotenzial: boolean };
let aktiveLaufzeitSpieler: SchattenLaufzeitSpieler | null = null;
export function mitSchattenLaufzeitPlan<T>(spieler: SchattenLaufzeitSpieler | null, arbeit: () => T): T {
  const alt = aktiveLaufzeitSpieler;
  aktiveLaufzeitSpieler = spieler;
  try {
    return arbeit();
  } finally {
    aktiveLaufzeitSpieler = alt;
  }
}

/**
 * Laufzeit eines neuen Vertrags im Ausland: wie bei uns nach Rolle und Alter, mit verteilten Vertragsenden. Der Wurf wird immer verbraucht, damit die uebrige Zufallsfolge
 * gleich bleibt. `kader` sind die Vertraege des Klubs (ohne oder mit dem Spieler selbst), `e` = Saison, nach der ein Vertrag endet.
 */
export function laufzeitFuerKlub(
  rng: () => number,
  input: { spielerId: string; kader: ReadonlyArray<{ p: string; e: number }>; saison: number; mw: (id: string) => number },
): number {
  const gewuerfelt = laufzeitZiehen(rng);
  if (!aktiveLaufzeitSpieler) return gewuerfelt;
  const andere = input.kader.filter((v) => v.p !== input.spielerId);
  const wert = input.mw(input.spielerId);
  const rang = 1 + andere.filter((v) => input.mw(v.p) > wert).length;
  const enden = new Map<number, number>();
  for (const v of andere) {
    const offset = v.e - input.saison;
    if (offset >= 1) enden.set(offset, (enden.get(offset) ?? 0) + 1);
  }
  return waehleStaffelLaufzeit(laufzeitBand({ ...aktiveLaufzeitSpieler(input.spielerId), rang }), enden);
}

export function runde(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/** Erstverteilung: die Spieler des freien Pools gehen von stark nach schwach an Klubs mit Platz unter der Kappe; der Rest bleibt frei. */
/**
 * NACHRUECKEN (Stempel `auslandLohn`, Chris 22.12.: die Topligen machen ihre Plaetze voll): reihum holt jeder Klub unter seinem Zielkader den billigsten freien Spieler, den er noch bezahlen kann, der Klub
 * mit dem meisten Rest zuerst. Keine Rollen und keine Vorschrift: Budget und Preis entscheiden, wie weit ein Klub kommt. Gilt bei der Erstverteilung und bei jedem Jahresabschluss.
 */
function rueckeNach<T>(input: {
  teams: readonly T[];
  frei: readonly SpielerMw[];
  preis: (spieler: SpielerMw) => number;
  rest: (team: T) => number;
  offen: (team: T) => boolean;
  kennung: (team: T) => string;
  passt: (team: T, spieler: SpielerMw, rest: number) => boolean;
  nimm: (team: T, spieler: SpielerMw) => void;
}): void {
  const frei = input.frei.filter((s) => input.preis(s) > 0).sort((a, b) => input.preis(a) - input.preis(b) || (a.id < b.id ? -1 : 1));
  let geholt = true;
  while (geholt) {
    geholt = false;
    for (const team of [...input.teams].sort((a, b) => input.rest(b) - input.rest(a) || (input.kennung(a) < input.kennung(b) ? -1 : 1))) {
      if (!input.offen(team)) continue;
      const rest = input.rest(team);
      const stelle = frei.findIndex((s) => input.passt(team, s, rest));
      if (stelle < 0) continue;
      input.nimm(team, frei.splice(stelle, 1)[0]!);
      geholt = true;
    }
  }
}

/**
 * VOLLE KADER (Stempel `auslandVolleKader`): Liga-1-Klubs holen reihum weitere freie Spieler bis zu ihrem Wunschkader, erst Rang 1 (Aurelien, Solmara), dann Brumeval, dann Vesperia
 * (`VOLLE_KADER_RANG`), und nur solange mehr als `VOLLE_KADER_FREI_REST` Spieler frei bleiben. Regeln je Kauf wie in `rueckeNach`.
 */
function fuelleVolleKader<T>(input: Parameters<typeof rueckeNach<T>>[0] & { kontinent: (team: T) => KontinentId; uebrigBis?: number }): void {
  if (!aktiveVolleKader) return;
  const geholt = new Set<string>();
  // So viele Spieler duerfen noch genommen werden (Standard: alles ueber dem freien Markt).
  let frei = input.uebrigBis ?? input.frei.length - VOLLE_KADER_FREI_REST;
  for (const rang of [...new Set(Object.values(VOLLE_KADER_RANG))].sort((a, b) => a - b)) {
    rueckeNach({
      ...input,
      teams: input.teams.filter((t) => VOLLE_KADER_RANG[input.kontinent(t)] === rang),
      frei: input.frei.filter((s) => !geholt.has(s.id)),
      offen: (t) => frei > 0 && input.offen(t),
      nimm: (t, s) => {
        geholt.add(s.id);
        frei -= 1;
        input.nimm(t, s);
      },
    });
  }
}

/**
 * BESTE FREIE ZUERST (Stempel `auslandBesteFreie`, Chris 22.12.: frei bleibt nur eine Resterampe): reihum gibt jeder Klub seinen schwaechsten gerade erst geholten Spieler gegen den staerksten freien ab, den er sich
 * leisten kann, der Klub mit dem meisten Rest zuerst. Die Kadergroesse bleibt, der Abgegebene ist danach selbst wieder frei. Endet, weil jeder Tausch den Kader staerker macht.
 */
function tauscheAufBesteFreie<T>(input: {
  teams: readonly T[];
  frei: readonly SpielerMw[];
  rest: (team: T) => number;
  kennung: (team: T) => string;
  /** Der schwaechste Spieler, den der Klub noch tauschen darf (`null` = keiner). */
  schwaechster: (team: T) => SpielerMw | null;
  passt: (team: T, neu: SpielerMw, alt: SpielerMw) => boolean;
  tausche: (team: T, neu: SpielerMw, alt: SpielerMw) => void;
}): void {
  if (!aktiveBesteFreie) return;
  const staerksteZuerst = (a: SpielerMw, b: SpielerMw) => b.mw - a.mw || (a.id < b.id ? -1 : 1);
  const frei = [...input.frei].sort(staerksteZuerst);
  let getauscht = true;
  while (getauscht) {
    getauscht = false;
    for (const team of [...input.teams].sort((a, b) => input.rest(b) - input.rest(a) || (input.kennung(a) < input.kennung(b) ? -1 : 1))) {
      const alt = input.schwaechster(team);
      if (!alt) continue;
      const stelle = frei.findIndex((s) => s.mw > alt.mw && input.passt(team, s, alt));
      if (stelle < 0) continue;
      const neu = frei.splice(stelle, 1)[0]!;
      input.tausche(team, neu, alt);
      frei.push(alt);
      frei.sort(staerksteZuerst);
      getauscht = true;
    }
  }
}

export function erzeugeSchattenWelt(input: {
  stamm: readonly TeamStammKurz[];
  pool: readonly SpielerMw[];
  unserBestes6: number;
  /** Saisonnummer, NACH der die Welt entsteht; die Vertraege beginnen mit der naechsten Saison. */
  saison: number;
  seed: string;
  passung?: PassungFn;
  /** Stempel `schattenBremse`: "neu" = keine Top-6-Kappe, das Geld bremst; Zielkader 14/14/13/12. Ohne Angabe die alte Rechnung. */
  bremse?: SchattenBremseModus;
  /** Stempel `auslandNiveau`: weiches Zielband je Klub (Lage im Pool). Ohne Angabe die alte Rechnung. */
  niveau?: NiveauEingabe;
  /** Stempel `auslandReichtum`: die Staerksten gehen in die reichsten Ligen (Gewicht Reichtum^(Exponent x Staerke^Form)), kein Deckel. Ohne Angabe die alte Rechnung. */
  reichtum?: boolean;
  /**
   * Stempel `ligageld` (Gehaltskonzept Schritt 7): die Startkasse einer Auslandsliga 2 folgt dem Ligageld (gut die Haelfte von Liga 1, wie bei uns das Startbudget), die Geldkraft des
   * Kontinents steckt wie immer in `einnahmenVon`. Das Start-Gehalt (Kadergroesse) bleibt wie es ist: ein knapperer Start-Kader unterschritte die 12 (Probe 20.12.); die Gehaelter stellen
   * sich ueber die Jahre auf das Ligageld ein. Ohne Angabe die alte Rechnung (Liga 2 = 0,85).
   */
  ligageld?: boolean;
  /**
   * Stempel `auslandsGm`: GM je Klub (`verteileAuslandsGms`). Er verschiebt Startkasse (Sparer viel, Mutige wenig) und Gehaltsrahmen (Mutige mehr),
   * je Liga ausgeglichen, und bietet mutiger oder zoegerlicher. Ohne Angabe die alte Rechnung.
   */
  gms?: ReadonlyMap<string, string>;
}): SchattenWeltDaten {
  const neu = input.bremse === "neu";
  const liga2Start = input.ligageld ? STARTBUDGET_LIGAGELD_AUSLAND_LIGA2 : LIGA2_EINNAHMEN_FAKTOR;
  const kaderStart = (k: KontinentId, klub?: KaderKlub): number => (neu ? kaderZielVon(k, "neu", klub) : KADER_START[k]);
  const rng = zufall(saatAus(`${input.seed}:erzeugen`));
  const sortiert = [...input.pool].sort((a, b) => b.mw - a.mw || (a.id < b.id ? -1 : 1));
  // Staerke im Pool (1 = der staerkste Spieler ohne Kader) fuer die Reichtums-Gewichtung (Stempel `auslandReichtum`).
  const staerkeImPool = new Map<string, number>(input.reichtum ? sortiert.map((s, i) => [s.id, 1 - i / Math.max(1, sortiert.length - 1)] as const) : []);
  const reichtumZiel = input.reichtum ? reichtumZiele(input.stamm, kaderStart, sortiert.length) : new Map<string, number>();
  type Arbeit = { stamm: TeamStammKurz; kappe: number; kader: Array<{ p: string; mw: number; auf: number }>; top6: number; gehalt: number; gehaltMax: number; rahmen: number };
  // AUSLAND-GELD (Stempel `auslandGeld`, nur mit `ligageld`): Gehaltsrahmen der Erstverteilung = feste Einnahmen (TV-Geld + Sponsoren), Startkasse nach allen Einnahmen.
  const geldNeuStart = aktiveAuslandGeld && Boolean(input.ligageld);
  // LOHN JE LAND (Stempel `auslandLohn`): billige Spieler sind bei unseren Forderungen knapp, darum legt der Klub je offenem Platz die mittlere Forderung im Pool zurueck.
  const mittlereForderung = aktiverLandLohn ? medianVon(input.pool.map((s) => aktiverLandLohn!.forderung(s.id)).filter((x) => x > 0)) : 0;
  const platzReserve = (k: KontinentId) => (aktiverLandLohn ? mittlereForderung * lohnFaktorLand(k, true) : gehaltZiel(aktiveAuslandGeld ? AUSLAND_GELD_FUELL_MW : aktiveGehaltWelt ? FUELL_MW_WELT : FUELL_MW, k));
  const ligaZahl = (k: KontinentId, stufe: number) => input.stamm.filter((s) => s.kontinent === k && s.ligaStufe === stufe).length;
  const gewichtStart = (s: TeamStammKurz) => 0.8 + (0.4 * s.ruf) / 100;
  const festStart = (s: TeamStammKurz) => auslandFesteEinnahmen(s.kontinent, s.ligaStufe === 2 ? 2 : 1, ligaZahl(s.kontinent, 1), ligaZahl(s.kontinent, 2), gewichtStart(s), tvVielfachesVon(s.kontinent), liga2AnteilVon(s.kontinent));
  const gesamtStart = (s: TeamStammKurz) => auslandGeldTeile({ kontinent: s.kontinent, liga: s.ligaStufe === 2 ? 2 : 1, n1: ligaZahl(s.kontinent, 1), n2: ligaZahl(s.kontinent, 2), gewicht: gewichtStart(s), summeGewicht: 0, faktor: 1, tvVielfaches: tvVielfachesVon(s.kontinent), liga2Anteil: liga2AnteilVon(s.kontinent) }).ist;
  const gmVon = (klubId: string) => auslandsGm(input.gms?.get(klubId));
  const jeLiga = (roh: (klubId: string) => number) => ligaAusgeglichen(input.stamm.map((s) => ({ id: s.id, liga: `${s.kontinent}-${s.ligaStufe}`, roh: roh(s.id) })));
  // Sparer bekommen nicht weniger Gehaltsrahmen (sie kaufen guenstig, nicht wenig); ihr Geld-Vorsprung in der Startkasse ist weich gebremst.
  const gmGehalt = jeLiga((id) => 1 + GM_MUT.gehaltStart * Math.max(0, gmVon(id)?.mut ?? 0) + GM_MUT.gehaltStart * Math.max(0, (gmVon(id)?.reserve ?? 1) - 1));
  const gmKasse = jeLiga((id) => gmSparBremse(gmVon(id)?.reserve ?? 1));
  const arbeit: Arbeit[] = input.stamm.map((stamm) => {
    // `rahmen` = der Gehaltsrahmen, wie er ist; `gehaltMax` kann die Verteilung kuerzen (vorab belegte Plaetze).
    const rahmen = (geldNeuStart ? AUSLAND_GEHALT_ZIELQUOTE * festStart(stamm) : GEHALT_ANTEIL_START * einnahmenVon(stamm, 1)) * gmGehalt.get(stamm.id)!;
    return { stamm, kappe: kappeVon(stamm, input.unserBestes6, input.bremse), kader: [], top6: 0, gehalt: 0, gehaltMax: rahmen, rahmen };
  });
  const top6Neu = (team: Arbeit, mw: number): number => {
    if (team.kader.length < 6) return team.top6 + mw;
    const kleinster = team.kader[5]!.mw;
    return mw > kleinster ? team.top6 + mw - kleinster : team.top6;
  };
  const einsetzen = (team: Arbeit, spieler: SpielerMw, aufschlag = 0) => {
    team.top6 = top6Neu(team, spieler.mw);
    team.gehalt += gehaltZiel(spieler.mw, team.stamm.kontinent, spieler.id) * (1 + aufschlag);
    const stelle = team.kader.findIndex((eintrag) => eintrag.mw < spieler.mw);
    const eintrag = { p: spieler.id, mw: spieler.mw, auf: aufschlag };
    if (stelle < 0) team.kader.push(eintrag);
    else team.kader.splice(stelle, 0, eintrag);
  };

  // Mehrere Durchgaenge: im ersten haben die teuren Spieler noch keinen Klub mit Platz-Budget; spaeter nehmen Klubs mit vollen Top-6-Plaetzen sie nur auf, wenn die Kappe haelt.
  // "neu": ein guter Spieler (ab GUT_MW) bleibt nie absichtlich frei (Chris 20.12.); die 5 % Freie kommen nur aus der Masse darunter. Gleiche Zufallsfolge wie "alt".
  let uebrig = sortiert.filter((s) => {
    const r = rng();
    // Mit Zielband (Stempel `auslandNiveau`) liefern die zu starken Spieler den freien Pool; die 5 % Zufall entfallen, damit die Kader voll werden.
    return (neu && s.mw >= GUT_MW) || input.niveau ? true : r >= FREI_ANTEIL;
  });
  // LOHN JE LAND: wer sich keinen Kader aus mittleren Spielern leisten kann, holt zuerst die billigsten (reihum, aermster Klub zuerst), bevor die reichen sie als Bank wegnehmen.
  if (aktiverLandLohn) {
    const arm = arbeit.filter((t) => t.gehaltMax < KADER_MIN * platzReserve(t.stamm.kontinent)).sort((a, b) => a.gehaltMax - b.gehaltMax || (a.stamm.id < b.stamm.id ? -1 : 1));
    const billigste = [...uebrig].sort((a, b) => aktiverLandLohn!.forderung(a.id) - aktiverLandLohn!.forderung(b.id) || (a.id < b.id ? -1 : 1));
    const genommen = new Set<string>();
    let stelle = 0;
    for (let platz = 0; platz < LAND_GRUNDSTOCK; platz += 1) {
      for (const team of arm) {
        const spieler = billigste[stelle];
        if (!spieler) break;
        stelle += 1;
        genommen.add(spieler.id);
        einsetzen(team, spieler);
      }
    }
    uebrig = uebrig.filter((s) => !genommen.has(s.id));
  }
  // VOLLE KADER (Stempel `auslandVolleKader`): die zusaetzlichen Plaetze der Liga 1 (Wunschkader minus Zielkader) werden VOR der Verteilung mit den billigsten freien Spielern belegt, in der Rangfolge
  // `VOLLE_KADER_RANG` und nur aus dem, was nach allen Zielkadern und dem freien Markt uebrig waere. Ihr Gehalt fehlt der Verteilung (sie kauft etwas weniger teuer); in den Kader kommen sie am Schluss.
  const vorab = new Map<Arbeit, SpielerMw[]>();
  if (aktiveVolleKader && aktiverLandLohn) {
    const belegt = new Set(arbeit.flatMap((t) => t.kader.map((e) => e.p)));
    const zielSumme = arbeit.reduce((a, t) => a + kaderStart(t.stamm.kontinent, t.stamm), 0);
    fuelleVolleKader({
      teams: arbeit,
      frei: input.pool.filter((x) => !belegt.has(x.id)),
      uebrigBis: input.pool.length - zielSumme - VOLLE_KADER_FREI_REST,
      preis: (x) => aktiverLandLohn!.forderung(x.id),
      rest: (t) => VOLLE_KADER_VORAB_ANTEIL * t.gehaltMax - (vorab.get(t) ?? []).reduce((a, x) => a + gehaltZiel(x.mw, t.stamm.kontinent, x.id), 0),
      offen: (t) => (vorab.get(t)?.length ?? 0) < kaderWunschVon(t.stamm.kontinent, "neu", t.stamm) - kaderStart(t.stamm.kontinent, t.stamm),
      kennung: (t) => t.stamm.id,
      passt: (t, x, rest) => gehaltZiel(x.mw, t.stamm.kontinent, x.id) <= rest,
      nimm: (t, x) => {
        vorab.set(t, [...(vorab.get(t) ?? []), x]);
      },
      kontinent: (t) => t.stamm.kontinent,
    });
    for (const [team, spieler] of vorab) team.gehaltMax -= spieler.reduce((a, x) => a + gehaltZiel(x.mw, team.stamm.kontinent, x.id), 0);
    const genommen = new Set([...vorab.values()].flat().map((x) => x.id));
    uebrig = uebrig.filter((s) => !genommen.has(s.id));
  }
  const abgelehnt: SpielerMw[] = [];
  for (let durchgang = 0; durchgang < 4 && uebrig.length > 0; durchgang += 1) {
    const nichtVergeben: SpielerMw[] = [];
    for (const spieler of uebrig) {
      let summe = 0;
      let besteAnnahme = 0;
      const kandidaten: Array<{ team: Arbeit; gewicht: number; spielraum: number }> = [];
      for (const team of arbeit) {
        const n = team.kader.length;
        if (n >= kaderStart(team.stamm.kontinent, team.stamm)) continue;
        if (top6Neu(team, spieler.mw) > team.kappe) continue;
        if (team.gehalt + gehaltZiel(spieler.mw, team.stamm.kontinent, spieler.id) > team.gehaltMax) continue;
        // "neu": der Klub plant seinen Kader und legt fuer die noch offenen Plaetze Fuellspieler-Gehalt zurueck (sonst verbrauchen die Stars das ganze Budget und der Kader bleibt klein).
        if (neu && team.gehalt + gehaltZiel(spieler.mw, team.stamm.kontinent, spieler.id) + Math.max(0, kaderStart(team.stamm.kontinent, team.stamm) - n - 1) * platzReserve(team.stamm.kontinent) > team.gehaltMax) continue;
        let gewicht: number;
        if (neu && n < 6) {
          // Geld statt Kappe: die besten sechs Plaetze teilen sich einen Anteil des Gehaltsrahmens; ein Spieler darf nur ein Vielfaches des Rests je offenem Platz kosten.
          const rahmen6 = TOP6_GEHALT_ANTEIL * team.gehaltMax;
          const rest = rahmen6 - team.gehalt;
          if (gehaltZiel(spieler.mw, team.stamm.kontinent, spieler.id) > (PLATZ_FAKTOR[n]! * Math.max(0, rest)) / (6 - n)) continue;
          gewicht = 2 * (0.5 + Math.max(0, rest) / rahmen6) * (team.stamm.ruf / 100) ** 1.5;
        } else if (n < 6) {
          // Platz-Budget: ein Spieler darf nur ein Vielfaches (PLATZ_FAKTOR) des restlichen Durchschnitts-Budgets der offenen Top-6-Plaetze kosten,
          // sonst bleibt dem Klub fuer die letzten Plaetze nichts mehr (Fehler der ersten Probe: 126 von 160 Klubs blieben bei fuenf Spielern).
          if (spieler.mw > (PLATZ_FAKTOR[n]! * (team.kappe - team.top6)) / (6 - n)) continue;
          // Klubs mit offenen Top-6-Plaetzen gehen vor (sonst nehmen volle Klubs die billigen Spieler weg und bleiben andere bei fuenf stehen).
          gewicht = 2 * (0.5 + (team.kappe - team.top6) / team.kappe) * (team.stamm.ruf / 100) ** 1.5;
        } else {
          gewicht = 0.5 * ((kaderStart(team.stamm.kontinent, team.stamm) - n) / kaderStart(team.stamm.kontinent, team.stamm)) * (team.stamm.ruf / 100);
        }
        if (input.passung) gewicht *= Math.exp(PASSUNG_ERSTVERTEILUNG * input.passung(team.stamm.id, spieler.id));
        if (input.reichtum) gewicht *= reichtumGewicht(reichtumZiel.get(team.stamm.id) ?? 0, staerkeImPool.get(spieler.id) ?? 0);
        if (input.niveau) {
          const passt = niveauPassung(team.stamm, input.niveau.lage(spieler.mw));
          gewicht *= passt;
          besteAnnahme = Math.max(besteAnnahme, input.niveau.spitze?.(spieler.mw) ? 1 : niveauAnnahme(team.stamm, input.niveau.lage(spieler.mw)));
        }
        kandidaten.push({ team, gewicht, spielraum: bietSpielraum(team.stamm.kontinent, spieler.mw, input.passung?.(team.stamm.id, spieler.id)) * (1 + GM_MUT.bieten * (gmVon(team.stamm.id)?.mut ?? 0)) });
        summe += gewicht;
      }
      // WELTPREIS (Stempel `auslandGehaltWelt`): im Wettbieten um einen Star (mindestens zwei Bieter) ist der Spielraum ein Gewicht, kein harter Deckel.
      if (kandidaten.length >= 2 && kandidaten.some((x) => x.spielraum > 0)) {
        summe = 0;
        for (const kandidat of kandidaten) {
          kandidat.gewicht *= (1 + kandidat.spielraum) ** BIET_GEWICHT_EXPONENT;
          summe += kandidat.gewicht;
        }
      }
      if (kandidaten.length === 0) {
        nichtVergeben.push(spieler);
        continue;
      }
      // Passt der Spieler zu keinem Klub gut (er ist fuer alle zu stark), bleibt er mit der Gegenwahrscheinlichkeit frei und steht auch unseren Teams offen.
      if (input.niveau && rng() >= besteAnnahme) {
        abgelehnt.push(spieler);
        continue;
      }
      let r = rng() * summe;
      let gewaehlt = kandidaten[kandidaten.length - 1]!;
      for (const kandidat of kandidaten) {
        r -= kandidat.gewicht;
        if (r <= 0) {
          gewaehlt = kandidat;
          break;
        }
      }
      // Aufschlag des Gewinners: so viel, wie er braucht, um den zweiten Bieter zu schlagen; passt er nicht mehr in den Gehaltsrahmen, zahlt er den Weltpreis.
      let aufschlag = kandidaten.length >= 2 ? bietAufschlag(gewaehlt.spielraum, kandidaten.filter((x) => x !== gewaehlt).map((x) => x.spielraum)) : 0;
      // GM (Stempel `auslandsGm`): wer mutig bietet, darf sich damit nicht die offenen Kaderplaetze leer kaufen.
      const offeneReserve = gmVon(gewaehlt.team.stamm.id) ? Math.max(0, kaderStart(gewaehlt.team.stamm.kontinent, gewaehlt.team.stamm) - gewaehlt.team.kader.length - 1) * platzReserve(gewaehlt.team.stamm.kontinent) : 0;
      if (aufschlag > 0 && gewaehlt.team.gehalt + gehaltZiel(spieler.mw, gewaehlt.team.stamm.kontinent, spieler.id) * (1 + aufschlag) + offeneReserve > gewaehlt.team.gehaltMax) aufschlag = 0;
      einsetzen(gewaehlt.team, spieler, aufschlag);
    }
    if (nichtVergeben.length === uebrig.length) break;
    uebrig = nichtVergeben;
  }

  // Pflichtkader (Zielband): ein Klub unter dem Pflichtkader nimmt von den zu starken Abgelehnten die SCHWAECHSTEN (sie heben das Niveau am wenigsten); sonst bleiben sie frei.
  if (input.niveau && abgelehnt.length > 0) {
    for (const spieler of [...abgelehnt].sort((a, b) => a.mw - b.mw || (a.id < b.id ? -1 : 1))) {
      let beste: Arbeit | undefined;
      for (const team of arbeit) {
        const n = team.kader.length;
        if (n >= NIVEAU_PFLICHTKADER || team.gehalt + gehaltZiel(spieler.mw, team.stamm.kontinent, spieler.id) > team.gehaltMax) continue;
        if (!beste || n < beste.kader.length) beste = team;
      }
      if (beste) einsetzen(beste, spieler);
    }
  }

  // PFLICHTKADER im Weltpreis-Modus (Stempel `auslandGehaltWelt`): bei gleichem Gehalt fuer alle koennen sich arme Klubs nach den Stars nur noch wenige Spieler leisten. Ein Klub unter
  // dem Pflichtkader nimmt die BILLIGSTEN Spieler ohne Klub, solange sein Gehaltsrahmen es hergibt (billige Fueller, Chris 21.12.).
  if (aktiveGehaltWelt) {
    const vergeben = new Set([...arbeit.flatMap((team) => team.kader.map((eintrag) => eintrag.p)), ...[...vorab.values()].flat().map((x) => x.id)]);
    const billigste = sortiert.filter((spieler) => !vergeben.has(spieler.id)).reverse();
    for (const team of [...arbeit].sort((a, b) => a.kader.length - b.kader.length)) {
      for (const spieler of billigste) {
        if (team.kader.length >= pflichtkaderVon()) break;
        // Mit `auslandGeld` geht ein spielfaehiger Kader vor dem Gehaltsrahmen (wie bei uns die Kaderpflicht-Freigabe).
        if (vergeben.has(spieler.id) || (!aktiveAuslandGeld && team.gehalt + gehaltZiel(spieler.mw, team.stamm.kontinent, spieler.id) > team.gehaltMax)) continue;
        einsetzen(team, spieler);
        vergeben.add(spieler.id);
      }
    }
  }

  if (aktiverLandLohn) {
    const belegt = new Set([...arbeit.flatMap((t) => t.kader.map((e) => e.p)), ...[...vorab.values()].flat().map((x) => x.id)]);
    rueckeNach({
      teams: arbeit,
      frei: input.pool.filter((x) => !belegt.has(x.id)),
      preis: (x) => aktiverLandLohn!.forderung(x.id),
      rest: (t) => t.gehaltMax * (1 + LAND_BREITE_ZUSCHLAG[t.stamm.kontinent]) - t.gehalt,
      offen: (t) => t.kader.length < kaderStart(t.stamm.kontinent, t.stamm),
      kennung: (t) => t.stamm.id,
      passt: (t, x, rest) => gehaltZiel(x.mw, t.stamm.kontinent, x.id) <= rest,
      nimm: einsetzen,
    });
  }

  for (const [team, spieler] of vorab) for (const x of spieler) einsetzen(team, x);
  // Wer trotzdem unter seinem Wunschkader liegt (die Verteilung hat das Geld fuer teurere Spieler gebraucht), holt jetzt noch billige nach.
  if (aktiveVolleKader && aktiverLandLohn) {
    const belegt = new Set(arbeit.flatMap((t) => t.kader.map((e) => e.p)));
    fuelleVolleKader({
      teams: arbeit,
      frei: input.pool.filter((x) => !belegt.has(x.id)),
      preis: (x) => aktiverLandLohn!.forderung(x.id),
      rest: (t) => t.gehaltMax * (1 + VOLLE_KADER_BREITE[t.stamm.kontinent]) - t.gehalt,
      offen: (t) => t.kader.length < kaderWunschVon(t.stamm.kontinent, "neu", t.stamm),
      kennung: (t) => t.stamm.id,
      passt: (t, x, rest) => gehaltZiel(x.mw, t.stamm.kontinent, x.id) <= rest,
      nimm: einsetzen,
      kontinent: (t) => t.stamm.kontinent,
    });
  }
  // BESTE FREIE ZUERST (Stempel `auslandBesteFreie`): Gehaltssumme bis zum Saison-Plan (`rahmen / GEHALT_ANTEIL_FUELLEN`, gut 11 % ueber den festen Einnahmen, aus der Kasse); mit dem blossen Rahmen blieben die Guten liegen.
  if (aktiveBesteFreie && aktiverLandLohn && neu) {
    const belegt = new Set(arbeit.flatMap((t) => t.kader.map((e) => e.p)));
    const lohnVon = (t: Arbeit, e: { p: string; mw: number; auf: number }) => gehaltZiel(e.mw, t.stamm.kontinent, e.p) * (1 + e.auf);
    tauscheAufBesteFreie({
      teams: arbeit,
      frei: input.pool.filter((x) => !belegt.has(x.id)),
      rest: (t) => t.rahmen / GEHALT_ANTEIL_FUELLEN - t.gehalt,
      kennung: (t) => t.stamm.id,
      // Der Kader ist nach Staerke geordnet, der letzte ist der schwaechste.
      schwaechster: (t) => (t.kader.length > 0 ? { id: t.kader[t.kader.length - 1]!.p, mw: t.kader[t.kader.length - 1]!.mw } : null),
      passt: (t, x) => t.gehalt - lohnVon(t, t.kader[t.kader.length - 1]!) + gehaltZiel(x.mw, t.stamm.kontinent, x.id) <= t.rahmen / GEHALT_ANTEIL_FUELLEN,
      tausche: (t, x) => {
        t.gehalt -= lohnVon(t, t.kader.pop()!);
        einsetzen(t, x);
      },
    });
  }

  kontoSaison(input.saison);
  const teams: SchattenTeam[] = arbeit.map((team) => {
    const mwImKader = new Map(team.kader.map((eintrag) => [eintrag.p, eintrag.mw] as const));
    const spieler: SchattenVertrag[] = [];
    for (const eintrag of team.kader) {
      // Die schon unterschriebenen Vertraege zaehlen fuer die Verteilung; der Rang kommt aus dem ganzen Kader.
      const kader = team.kader.map((k) => spieler.find((v) => v.p === k.p) ?? { p: k.p, e: input.saison });
      spieler.push({
        p: eintrag.p,
        g: runde(gehaltZiel(eintrag.mw, team.stamm.kontinent, eintrag.p) * (1 + eintrag.auf)),
        e: input.saison + laufzeitFuerKlub(rng, { spielerId: eintrag.p, kader, saison: input.saison, mw: (id) => mwImKader.get(id) ?? 0 }),
      });
    }
    const gehalt = spieler.reduce((a, v) => a + v.g, 0);
    const startkasse = runde(
      RUECKLAGE_ANTEIL * gmSparBremse(gmVon(team.stamm.id)?.reserve ?? 1) * gehalt + START_KASSE_EINNAHMEN * (geldNeuStart ? gesamtStart(team.stamm) : einnahmenVon(team.stamm, 1, liga2Start)) * gmSparBremse(gmKasse.get(team.stamm.id)!),
    );
    bucheKonto(team.stamm.id, "startkasse", startkasse);
    return {
      id: team.stamm.id,
      k: team.stamm.kontinent,
      liga: team.stamm.ligaStufe,
      kasse: startkasse,
      spieler,
      ...(input.gms?.has(team.stamm.id) ? { gm: input.gms.get(team.stamm.id)! } : {}),
    };
  });
  return { version: 1, angelegtNach: input.saison, letzterAbschluss: input.saison, teams, verlauf: [] };
}

export type AbschlussErgebnis = {
  welt: SchattenWeltDaten;
  /** Spieler, die durch Vertragsende, Notverkauf oder Tausch jetzt ohne Klub sind (nur Anzeige und Messung). */
  freigesetzt: number;
  verpflichtet: number;
  verlaengert: number;
  /** Stempel `auslandLohn`: wer bei welchem Klub die Verlaengerung abgesagt hat (dorthin kommt er im selben Fenster nicht zurueck). */
  absagen?: ReadonlyMap<string, string>;
};

/** Jahresabschluss am Saisonende: Bilanz, Vertraege, Notverkauf, Nachfuellen, Aufruesten, Verlauf. Genau einmal je Saison. */
export function schattenJahresabschluss(input: {
  welt: SchattenWeltDaten;
  stamm: readonly TeamStammKurz[];
  /** Marktwert eines Spielers nach der Entwicklung dieser Saison (`undefined` = Spieler unbekannt, Vertrag faellt weg). */
  mwVon: (id: string) => number | undefined;
  /** Spieler, die nirgends unter Vertrag stehen (weder bei uns noch im Ausland). */
  freiePool: readonly SpielerMw[];
  /** Spieler, die inzwischen bei einem unserer Teams stehen (aus allen Kadern des Auslands entfernt). */
  besetzt: ReadonlySet<string>;
  unserBestes6: number;
  faktor: number;
  saison: number;
  seed: string;
  passung?: PassungFn;
  /** Stempel `geldKreislauf`: "neu" = keine 36 % vom Pool, Abfindung statt Erloes. Ohne Angabe die alte Rechnung. */
  geldKreislauf?: GeldKreislaufModus;
  /** Stempel `vertragAufloesen`: Anteil des Restgehalts, den ein Abgang an den Pool kostet (`abfindungAnteilFuer`); ohne Angabe 50 %. */
  abfindungAnteil?: number;
  /** Stempel `schattenBremse`: "neu" = keine Top-6-Kappe (das Geld bremst), Zielkader 14/14/13/12, gute Spieler fruehzeitig verlaengern und sofort neu verpflichten. */
  bremse?: SchattenBremseModus;
  /** Stempel `apronRegel`: "neu" = auch die Auslandsligen haben ihren Apron (Linien 1,05/1,20 x Median, je Liga eigener Topf). Ohne Angabe wie bisher keiner. */
  apron?: "alt" | "neu";
  /** Stempel `apronScharf` (nur mit `apron` = "neu"): Linien Median x 1,00/1,15 statt 1,05/1,20. */
  apronScharf?: "alt" | "neu";
  /** Stempel `auslandNiveau`: weiches Zielband je Klub beim Nachfuellen, Aufruesten und bei guten Freien. Ohne Angabe die alte Rechnung. */
  niveau?: NiveauEingabe;
  /** Stempel `auslandBuchung`: "neu" = Sponsor-Topf als Einnahmen und Ersetzte werden verkauft statt in den Pool geworfen. Ohne Angabe die alte Rechnung. */
  buchung?: AuslandBuchungModus;
  /** Stempel `ligageld` (mit `welt.ligageld`): Platz je Klub in der eigenen Liga aus der Schnell-Wertung dieser Saison fuer das Preisgeld; fehlt: Ligamitte. */
  ligageldPlaetze?: ReadonlyMap<string, number>;
  /** KI_DIREKT_AUSLAND (22.12.): kein Klub gibt ab, wenn er danach weniger als so viele Spieler haette (ohne Angabe wie bisher). */
  abgabeMindestKader?: number;
  /** Stempel `auslandAufAbstieg`: wer nach dieser Saison die Liga wechselt. Gebucht wird die Saison noch in der alten Liga, alles danach in der neuen. */
  aufAb?: { auf: readonly string[]; ab: readonly string[] };
}): AbschlussErgebnis {
  if (input.welt.letzterAbschluss >= input.saison) return { welt: input.welt, freigesetzt: 0, verpflichtet: 0, verlaengert: 0 };
  kontoSaison(input.saison);
  const modus: GeldKreislaufModus = input.geldKreislauf ?? "alt";
  const neu = input.bremse === "neu";
  const rng = zufall(saatAus(`${input.seed}:abschluss:${input.saison}`));
  const stammVon = new Map(input.stamm.map((s) => [s.id, s] as const));
  const pool: SpielerMw[] = [...input.freiePool].sort((a, b) => b.mw - a.mw || (a.id < b.id ? -1 : 1));
  const mw = (id: string) => input.mwVon(id) ?? 0;
  let freigesetzt = 0;
  let verpflichtet = 0;
  let verlaengert = 0;
  const einPlan = new Map<string, number>();
  const einIst = new Map<string, number>();
  const darlehen: KlubDarlehenBuchung[] = [];
  const gehaltIst = new Map<string, number>();

  const teams: SchattenTeam[] = input.welt.teams.map((alt) => ({ ...alt, spieler: alt.spieler.map((v) => ({ ...v })) }));
  const buchungModus: AuslandBuchungModus = input.buchung ?? "alt";
  // Einnahmen einmal vor dem Abschluss gerechnet (Ligagehaelter der laufenden Saison): "alt" die freie Formel, "neu" der Sponsor-Topf je Liga.
  const einnahmen = auslandsEinnahmen({ teams, stammVon, faktor: input.faktor, topfAlt: input.welt.topf, modus: buchungModus, ligageld: input.welt.ligageld ? { plaetze: input.ligageldPlaetze } : null });
  const poolLegen = (id: string) => {
    const wert = mw(id);
    const stelle = pool.findIndex((eintrag) => eintrag.mw < wert);
    const eintrag = { id, mw: wert };
    if (stelle < 0) pool.push(eintrag);
    else pool.splice(stelle, 0, eintrag);
    freigesetzt += 1;
  };

  // APRON IM AUSLAND (Stempel `apronRegel` "neu", Chris 20.12.): je Liga (Kontinent und Stufe) rechnet derselbe Apron wie bei uns (`computeApronSettlement`),
  // Median der Jahresgehaelter, Linien 1,05/1,20, Saetze und Konjunkturhebel (Weltfaktor der Saison) wie im Spiel. Der Deckel hat im Ausland keinen Endrang, er
  // nimmt 30 % der Einnahmen als Wertungsanteil (wie das Rechenmodell). Der Topf bleibt in der Liga (Umlauf). Vor der Saisonrechnung, damit die Gehaelter
  // des Jahres zaehlen, die gleich gebucht werden.
  if (input.apron === "neu") {
    const gruppen = new Map<string, SchattenTeam[]>();
    for (const t of teams) gruppen.set(`${t.k}-${t.liga}`, [...(gruppen.get(`${t.k}-${t.liga}`) ?? []), t]);
    for (const schluessel of [...gruppen.keys()].sort()) {
      const gruppe = gruppen.get(schluessel)!;
      const gehaltVon = (t: SchattenTeam) => t.spieler.filter((v) => !input.besetzt.has(v.p) && input.mwVon(v.p) !== undefined).reduce((a, v) => a + v.g, 0);
      const gehaelter = gruppe.map(gehaltVon).sort((a, b) => a - b);
      if (gehaelter.length === 0) continue;
      const mitte = Math.floor(gehaelter.length / 2);
      const median = gehaelter.length % 2 ? gehaelter[mitte]! : (gehaelter[mitte - 1]! + gehaelter[mitte]!) / 2;
      const erg = computeApronSettlement({
        lines: input.apronScharf === "neu" ? { line1: median * APRON_LINE_1_MEDIAN_FACTOR_SCHARF, line2: median * APRON_LINE_2_MEDIAN_FACTOR_SCHARF } : { line1: median * APRON_LINE_1_MEDIAN_FACTOR_NEU, line2: median * APRON_LINE_2_MEDIAN_FACTOR_NEU },
        salaryFactor: input.faktor,
        teams: gruppe.map((t) => {
          const stammT = stammVon.get(t.id);
          return { teamId: t.id, salary: gehaltVon(t), rankShare: stammT ? 0.3 * einnahmenVon(stammT, input.faktor) : 0 };
        }),
      });
      const konto = { gruppe: `apron:${input.saison}:${schluessel}` };
      for (const zeile of erg.rows) {
        const t = gruppe.find((x) => x.id === zeile.teamId)!;
        bucheKonto(t.id, "apron_gezahlt", -zeile.abgabe, konto);
        bucheKonto(t.id, "apron_erhalten", zeile.ausgleich, konto);
        t.kasse = runde(t.kasse + zeile.nettoDelta);
      }
    }
  }

  // AUF-/ABSTIEG: die Plan-Einnahmen der NEUEN Liga (Kaeufe und Verlaengerungen der kommenden Saison rechnen damit).
  const auf = new Set(input.aufAb?.auf ?? []);
  const ab = new Set(input.aufAb?.ab ?? []);
  const stammNeu = new Map([...stammVon].map(([id, s]) => [id, auf.has(id) ? { ...s, ligaStufe: 1 as const } : ab.has(id) ? { ...s, ligaStufe: 2 as const } : s] as const));
  const planNeu =
    auf.size + ab.size > 0
      ? auslandsEinnahmen({ teams: teams.map((t) => ({ ...t, liga: stammNeu.get(t.id)?.ligaStufe ?? t.liga })), stammVon: stammNeu, faktor: 1, topfAlt: input.welt.topf, modus: buchungModus, ligageld: input.welt.ligageld ? {} : null }).plan
      : null;

  /** Wer bei welchem Klub abgesagt hat: dorthin kommt er in diesem Abschluss nicht zurueck. */
  const absagen = new Map<string, string>();
  for (const team of teams) {
    let stamm = stammVon.get(team.id);
    if (!stamm) continue;
    // Spieler, die bei uns gelandet oder unbekannt sind, fallen weg (kein Doppelbesitz).
    // Der Schutz frisch Gekaufter (`fest`) endet mit der Saison.
    team.spieler = team.spieler.filter((v) => !input.besetzt.has(v.p) && input.mwVon(v.p) !== undefined).map((v) => (v.fest ? { p: v.p, g: v.g, e: v.e, ...(v.f ? { f: v.f } : {}) } : v));
    const ein = einnahmen.ist.get(team.id) ?? einnahmenVon(stamm, input.faktor);
    einPlan.set(team.id, einnahmen.plan.get(team.id) ?? einnahmenVon(stamm, 1));
    // Gehalt der laufenden Saison wird gebucht, dann werden die Gehaelter zur Haelfte an den neuen Marktwert angeglichen.
    const gehalt = team.spieler.reduce((a, v) => a + v.g, 0);
    const zins = ZINS * Math.max(0, -team.kasse);
    bucheKonto(team.id, "einnahmen", ein);
    bucheKonto(team.id, "gehalt", -gehalt);
    bucheKonto(team.id, "verwaltung", -VERWALTUNG * ein);
    bucheKonto(team.id, "zinsen", -zins);
    team.kasse = runde(team.kasse + ein - gehalt - VERWALTUNG * ein - zins);
    darlehen.push(...bedieneKredite(team, input.saison));
    einIst.set(team.id, ein);
    gehaltIst.set(team.id, gehalt);
    // Mit Lohn je Land steht das Gehalt bis Vertragsende fest (wie bei uns).
    if (!aktiverLandLohn) for (const v of team.spieler) if (!v.f) v.g = runde(0.5 * v.g + 0.5 * gehaltZiel(mw(v.p), team.k));
    // AUF-/ABSTIEG wie bei uns: ab jetzt die neue Liga, alle Vertraege +33 % bzw. -25 % (Leihspieler zahlt ihr Verleiher, die bleiben).
    const ligaFaktor = auf.has(team.id) ? gehaltBeiAufstieg : ab.has(team.id) ? gehaltBeiAbstieg : null;
    if (ligaFaktor) {
      stamm = stammNeu.get(team.id)!;
      stammVon.set(team.id, stamm);
      team.liga = stamm.ligaStufe;
      einPlan.set(team.id, planNeu!.get(team.id) ?? einnahmenVon(stamm, 1));
      for (const v of team.spieler) if (!v.lh) v.g = runde(ligaFaktor(v.g));
    }
    // Vertragsende: die besten acht werden meist verlaengert, alle anderen gehen ablösefrei in den freien Pool.
    const rang = [...team.spieler].sort((a, b) => mw(b.p) - mw(a.p));
    const kern = new Set(rang.slice(0, KERN_GROESSE).map((v) => v.p));
    const bleiben: SchattenVertrag[] = [];
    // AUSLAND-GELD (Stempel `auslandGeld`): eine Verlaengerung braucht Platz im Rahmen (wie bei uns: Verlaengern ist ein Kauf und geht ueber den Vorstand). Klubs ueber der Sperre lassen auslaufen.
    let laufendeGehaelter = aktiveAuslandGeld ? team.spieler.filter((v) => v.e > input.saison).reduce((a, v) => a + v.g, 0) : 0;
    const planLiga = planNeu?.get(team.id) ?? einnahmen.plan.get(team.id) ?? Number.POSITIVE_INFINITY;
    const sperreGehalt = GEHALT_ANTEIL_MAX * planLiga;
    // GEHALT_PUFFER: statt der Sperre nur noch Auswahl (`auslandVerlaengerungSinnvoll`), die Wertvollsten zuerst.
    let kaderBleibt = team.spieler.filter((v) => v.e > input.saison).length;
    const schnitt = team.spieler.length > 0 ? team.spieler.reduce((a, v) => a + gehaltZiel(mw(v.p), team.k, v.p), 0) / team.spieler.length : 0;
    const kaderMw = team.spieler.reduce((a, v) => a + mw(v.p), 0);
    const ligaGehaltNeu = (g: number): number => (ligaFaktor ? ligaFaktor(g) : g);
    const passtInsJahr = (v: SchattenVertrag): boolean => {
      if (!aktiveAuslandGeld) return true;
      const gehaltNeu = ligaGehaltNeu(gehaltZiel(mw(v.p), team.k, v.p));
      // KADER_SICHERUNG: keine Ruecklage, keine Prozentgrenze. Jahresrechnung wie bei uns (feste Einnahmen + Kasse + Kreditrahmen), nur fuer teure Bankspieler.
      if (aktiveKaderSicherung) {
        const rahmen = computeBorrowingCapacity({ cash: team.kasse, marketValueTotal: kaderMw, annualRevenue: 0, currentOutstandingDebt: schattenRestschuld(team) });
        const tragbar = planLiga + team.kasse + rahmen;
        return auslandVerlaengerungSinnvoll({ imKern: kern.has(v.p), kader: kaderBleibt, gehaltBisher: laufendeGehaelter, gehaltNeu, schnitt, tragbar });
      }
      if (!aktiveGehaltPuffer) return laufendeGehaelter + gehaltNeu <= sperreGehalt;
      const tragbar = GEHALT_ANTEIL_FUELLEN * planLiga + pufferRaum(team.kasse, laufendeGehaelter, 0, gmReserve(team));
      return auslandVerlaengerungSinnvoll({ imKern: kern.has(v.p), kader: kaderBleibt, gehaltBisher: laufendeGehaelter, gehaltNeu, schnitt, tragbar });
    };
    // Lohn je Land: wer seinem Klub deutlich voraus ist und anderswo deutlich mehr bekaeme, sagt ab und geht (ausser er ist treu).
    const besteSechsSchnitt = summeBesteSechs(team.spieler.map((v) => mw(v.p))) / Math.max(1, Math.min(6, team.spieler.length));
    const sagtAb = (v: SchattenVertrag): boolean =>
      aktiverLandLohn !== null && anderswoDeutlichMehr(team.k) && mw(v.p) > LAND_ABSAGE_UEBER_KLUB * besteSechsSchnitt && !aktiverLandLohn.loyal(v.p);
    for (const v of aktiveGehaltPuffer || aktiveKaderSicherung ? rang : team.spieler) {
      if (v.e > input.saison) {
        bleiben.push(v);
        continue;
      }
      const regel = (neu ? rng() < verlaengernWahrscheinlichkeit(mw(v.p), v.g, gehaltZiel(mw(v.p), team.k, v.p), kern.has(v.p)) : kern.has(v.p) && rng() < VERLAENGERN_KERN) && passtInsJahr(v);
      // MESS-HAKEN: im Spiel immer `regel` (der Wuerfel oben laeuft in jedem Fall, damit die Folge fuer alle anderen gleich bleibt).
      // KADER_NACH_BEDARF: ein Randspieler (nicht im Kern) wird nicht verlaengert, wenn der Klub seinen Zielkader schon ohne ihn hat.
      const ohneBedarf = aktiverNachBedarf && neu && !kern.has(v.p) && kaderBleibt >= kaderWunschVon(team.k, input.bremse, team);
      if (beraterHaken()?.auslandVerlaengert?.(team.id, v.p, regel) ?? (regel && !ohneBedarf)) {
        if (sagtAb(v)) {
          absagen.set(v.p, team.id);
          poolLegen(v.p);
          continue;
        }
        // Lohn je Land: er unterschreibt so lange, wie er es sich wuenscht (der Wurf bleibt, damit die Zufallsfolge gleich ist).
        const gewuerfelt = laufzeitFuerKlub(rng, { spielerId: v.p, kader: team.spieler.map((x) => bleiben.find((b) => b.p === x.p) ?? x), saison: input.saison, mw });
        const laufzeit = aktiverLandLohn?.wunschLaufzeit(v.p) ?? gewuerfelt;
        bleiben.push({ p: v.p, g: runde(ligaGehaltNeu(gehaltZiel(mw(v.p), team.k, v.p))), e: input.saison + laufzeit });
        laufendeGehaelter += ligaGehaltNeu(gehaltZiel(mw(v.p), team.k, v.p));
        kaderBleibt += 1;
        verlaengert += 1;
      } else {
        poolLegen(v.p);
      }
    }
    team.spieler = bleiben;
    // Rueckfederung: ueberragt die Top-6-Summe die Kappe um mehr als 20 %, wird der teuerste Spieler an den Pool abgegeben (90 % Marktwert).
    const kappeTeam = kappeVon(stamm, input.unserBestes6, input.bremse);
    while (team.spieler.length > Math.max(KADER_MIN_UEBERSTAERKE, input.abgabeMindestKader ?? 0) && summeBesteSechs(team.spieler.map((v) => mw(v.p))) > UEBERSTAERKE * kappeTeam) {
      const star = team.spieler.reduce((a, b) => (mw(b.p) > mw(a.p) ? b : a));
      team.spieler = team.spieler.filter((v) => v !== star);
      const abgabe = poolAbgabe(modus, "pool_erloes_rueckfederung", mw(star.p), star, input.saison, input.abfindungAnteil);
      bucheKonto(team.id, abgabe.art, abgabe.betrag);
      team.kasse = runde(team.kasse + abgabe.betrag);
      if (abgabe.art === "abfindung") merkeOhneGegenueber(team, -abgabe.betrag);
      poolLegen(star.p);
    }
    // Notverkauf: tief im Minus wird der teuerste Nicht-Kern-Spieler an den Pool abgegeben (90 % Marktwert).
    while (team.kasse < NOTVERKAUF_AB * ein && team.spieler.length > KADER_MIN) {
      const top6 = new Set([...team.spieler].sort((a, b) => mw(b.p) - mw(a.p)).slice(0, 6).map((v) => v.p));
      const kandidaten = team.spieler.filter((v) => !top6.has(v.p));
      const teuerster = (kandidaten.length > 0 ? kandidaten : team.spieler).reduce((a, b) => (b.g > a.g ? b : a));
      team.spieler = team.spieler.filter((v) => v !== teuerster);
      const abgabe = poolAbgabe(modus, "pool_erloes_notverkauf", mw(teuerster.p), teuerster, input.saison, input.abfindungAnteil);
      bucheKonto(team.id, abgabe.art, abgabe.betrag);
      team.kasse = runde(team.kasse + abgabe.betrag);
      if (abgabe.art === "abfindung") merkeOhneGegenueber(team, -abgabe.betrag);
      poolLegen(teuerster.p);
      // Neu bringt der Abgang kein Geld herein (nur die Gehaelter der Folgejahre fallen weg): eine Entlassung je Klub und Jahr, sonst
      // wuerde ein Klub im Minus seinen Kader bis zum Mindestkader leerraeumen.
      if (modus === "neu") break;
    }
  }

  const naechsteSaison = input.saison;
  const nachKasse = [...teams].sort((a, b) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1));
  const nimmFuer = (team: SchattenTeam, spieler: SpielerMw, ersetzt?: SchattenVertrag) => {
    const stelle = pool.findIndex((eintrag) => eintrag.id === spieler.id);
    if (stelle >= 0) pool.splice(stelle, 1);
    team.spieler.push({ p: spieler.id, g: runde(gehaltZiel(spieler.mw, team.k, spieler.id)), e: naechsteSaison + laufzeitFuerKlub(rng, { spielerId: spieler.id, kader: team.spieler, saison: naechsteSaison, mw }) });
    bucheKonto(team.id, "handgeld", -handgeldVon(spieler.id, gehaltZiel(spieler.mw, team.k, spieler.id)));
    team.kasse = runde(team.kasse - handgeldVon(spieler.id, gehaltZiel(spieler.mw, team.k, spieler.id)));
    merkeOhneGegenueber(team, handgeldVon(spieler.id, gehaltZiel(spieler.mw, team.k, spieler.id)));
    verpflichtet += 1;
    if (ersetzt) {
      team.spieler = team.spieler.filter((v) => v !== ersetzt);
      // Stempel `auslandBuchung` "neu": zuerst ein Kaeufer (Ablöse), nur ohne Kaeufer der Pool mit Abfindung.
      const verkauft =
        buchungModus === "neu" && vermittleErsetzten({ teams, stammVon, verkaeufer: team, vertrag: ersetzt, mw, einPlan: (id) => einPlan.get(id), saison: input.saison, rng, bremse: input.bremse });
      if (!verkauft) {
        const abgabe = poolAbgabe(modus, "pool_erloes_ersetzt", mw(ersetzt.p), ersetzt, input.saison, input.abfindungAnteil);
        bucheKonto(team.id, abgabe.art, abgabe.betrag);
        team.kasse = runde(team.kasse + abgabe.betrag);
        if (abgabe.art === "abfindung") merkeOhneGegenueber(team, -abgabe.betrag);
        poolLegen(ersetzt.p);
      }
    }
  };
  if (neu) {
    verpflichteGuteFreie({ teams: nachKasse, stammVon, pool, mw, einPlan: (id) => einPlan.get(id), saison: input.saison, rng, modus, bremse: input.bremse, niveau: input.niveau, buchung: buchungModus, passung: input.passung, absagen, abfindungAnteil: input.abfindungAnteil });
  }
  for (const team of nachKasse) {
    const stamm = stammVon.get(team.id);
    if (!stamm) continue;
    const kappe = kappeVon(stamm, input.unserBestes6, input.bremse);
    const gehaltGrenze = neu ? GEHALT_ANTEIL_FUELLEN : GEHALT_ANTEIL_MAX;
    const plan = einPlan.get(team.id) ?? einnahmenVon(stamm, 1);
    const gehaltSumme = () => team.spieler.reduce((a, v) => a + v.g, 0);
    const top6Mit = (extra: number, ohne?: string) => summeBesteSechs([...team.spieler.filter((v) => v.p !== ohne).map((v) => mw(v.p)), extra]);
    const nimm = (spieler: SpielerMw, ersetzt?: SchattenVertrag) => nimmFuer(team, spieler, ersetzt);
    const passungVon = (s: SpielerMw): number => (input.passung ? input.passung(team.id, s.id) : 0);
    // Auffuellen auf den Zielkader: bis zum Mindestkader der staerkste bezahlbare, danach der guenstige. Mit Handschrift zaehlt die Passung
    // mit (Marktwert-Einheiten bzw. Staerke-Faktor); ohne sie sind beide Rechnungen die alten.
    // Weiches Zielband (Stempel `auslandNiveau`): wer fuer das Band des Klubs zu stark ist, verliert Punkte, ohne ausgeschlossen zu sein.
    const passt = (s: SpielerMw): number => (input.niveau ? niveauPassung(stamm, input.niveau.lage(s.mw)) : 1);
    const naehe = (s: SpielerMw): number => -Math.abs(s.mw - 20) + PASSUNG_AUFFUELLEN_MW * passungVon(s) + NIVEAU_AUFFUELLEN_MW * Math.log(passt(s));
    const staerke = (s: SpielerMw): number => s.mw * Math.exp(PASSUNG_STARK_STAERKE * passungVon(s)) * passt(s);
    while (team.spieler.length < kaderZielVon(team.k, input.bremse, team) && pool.length > 0 && !poolReserviert(teams, team, pool.length)) {
      const aktuell = gehaltSumme();
      const bezahlbar = pool.filter(
        (s) =>
          absagen.get(s.id) !== team.id &&
          (aktuell + gehaltZiel(s.mw, team.k, s.id) + fuellReserve(team.k, team.spieler.length, input.bremse, true, team) <= gehaltGrenze * plan + pufferRaum(team.kasse, aktuell, handgeldVon(s.id, gehaltZiel(s.mw, team.k, s.id)), gmReserve(team)) || (aktiveAuslandGeld && team.spieler.length < pflichtkaderVon())) &&
          handgeldVon(s.id, gehaltZiel(s.mw, team.k, s.id)) <= team.kasse + 0.3 * plan &&
          top6Mit(s.mw) <= kappe,
      );
      if (bezahlbar.length === 0) break;
      // Mit `auslandGeld` und ohne Platz im Rahmen (nur der Pflichtkader geht vor) nimmt ein Klub den guenstigsten Spieler.
      const billigster = aktiveAuslandGeld ? bezahlbar.reduce((a, b) => (b.mw < a.mw ? b : a)) : null;
      const imRahmen = !billigster || aktuell + gehaltZiel(billigster.mw, team.k, billigster.id) <= gehaltGrenze * plan + pufferRaum(team.kasse, aktuell, 0, gmReserve(team));
      const wahl = !imRahmen
        ? bezahlbar.reduce((a, b) => (b.mw < a.mw ? b : a))
        : team.spieler.length >= KADER_MIN && !aktiveBesteFreie
          ? bezahlbar.reduce((a, b) => (naehe(b) > naehe(a) ? b : a))
          : bezahlbar.reduce((a, b) => (staerke(b) > staerke(a) ? b : a));
      nimm(wahl);
    }
    // Aufruesten: bis zu zwei Tausche des Schwaechsten gegen einen deutlich besseren, solange Kasse, Gehalt und Kappe es hergeben.
    // GM (Stempel `auslandsGm`): Mutige tauschen dreimal und auch fuer kleinere Verbesserungen, Sparer geben nur einen Teil des freien Geldes aus.
    const mut = gmMut(team);
    const reserve = gmReserve(team);
    // Sparer (Ruecklage ueber 1) tauschen oefter und schon fuer kleine, billige Verbesserungen.
    const schwelle = 1.15 - GM_MUT.tauschSchwelle * (reserve > 1 ? 1 : mut);
    for (let runde2 = 0; runde2 < (mut > 0.4 || reserve > 1 ? 3 : 2); runde2 += 1) {
      const ruecklage = RUECKLAGE_ANTEIL * reserve * gehaltSumme();
      // Mit `gehaltPuffer` steht alles ueber der Ruecklage zur Verfuegung (keine halbe Kasse).
      const budget = (aktiveGehaltPuffer ? 1 : 0.5) * gmAusgabeAnteil(reserve) * Math.max(0, team.kasse - ruecklage);
      if (budget < 5 || team.spieler.length === 0) break;
      const eigeneStaerke = (v: SchattenVertrag): number => mw(v.p) * Math.exp(PASSUNG_STARK_STAERKE * (input.passung ? input.passung(team.id, v.p) : 0));
      const schwach = team.spieler.reduce((a, b) => (eigeneStaerke(b) < eigeneStaerke(a) ? b : a));
      // Neu kostet der Tausch zusaetzlich die Abfindung des Schwaechsten (alt: er brachte noch Geld herein).
      const abfindungKosten = modus === "neu" ? -poolAbgabe(modus, "pool_erloes_ersetzt", mw(schwach.p), schwach, input.saison, input.abfindungAnteil).betrag : 0;
      const kaufAbfindung = abgabeKosten(schwach);
      const verkaeuflich = kaufAbfindung > 0 && buchungModus === "neu" && findeKaeuferFuerErsetzten({ teams, stammVon, verkaeufer: team, vertrag: schwach, mw, einPlan: (id) => einPlan.get(id), saison: input.saison, rng, bremse: input.bremse }) !== null;
      const kandidaten = pool.filter(
        (s) =>
          absagen.get(s.id) !== team.id &&
          handgeldVon(s.id, gehaltZiel(s.mw, team.k, s.id)) + abfindungKosten <= budget &&
          (verkaeuflich || abgabeLohnt(s.mw, mw(schwach.p), kaufAbfindung, handgeldVon(s.id, gehaltZiel(s.mw, team.k, s.id)))) &&
          (input.niveau ? s.mw * passt(s) : s.mw) > schwelle * (input.niveau ? mw(schwach.p) * passt({ id: schwach.p, mw: mw(schwach.p) }) : mw(schwach.p)) &&
          gehaltSumme() - schwach.g + gehaltZiel(s.mw, team.k, s.id) <= gehaltGrenze * plan + pufferRaum(team.kasse, gehaltSumme(), handgeldVon(s.id, gehaltZiel(s.mw, team.k, s.id)) + abfindungKosten, reserve) &&
          top6Mit(s.mw, schwach.p) <= kappe,
      );
      if (kandidaten.length === 0) break;
      nimm(kandidaten.reduce((a, b) => (staerke(b) > staerke(a) ? b : a)), schwach);
    }
  }

  // Verlauf: eine Zeile je Kontinent.
  const neueZeilen: SchattenKontinentJahr[] = KONTINENTE.map((k) => {
    const ts = teams.filter((t) => t.k === k);
    const top6 = ts.map((t) => summeBesteSechs(t.spieler.map((v) => mw(v.p)))).sort((a, b) => b - a);
    const bezug = input.unserBestes6 > 0 ? input.unserBestes6 : 1;
    const einSumme = ts.reduce((a, t) => a + (einIst.get(t.id) ?? 0), 0);
    const gehSumme = ts.reduce((a, t) => a + (gehaltIst.get(t.id) ?? 0), 0);
    return {
      saison: input.saison,
      k,
      vermoegen: runde(ts.reduce((a, t) => a + t.kasse - schattenRestschuld(t) + t.spieler.reduce((b, v) => b + mw(v.p), 0), 0)),
      kasse: runde(ts.reduce((a, t) => a + t.kasse, 0)),
      schulden: runde(ts.reduce((a, t) => a + Math.max(0, -t.kasse) + schattenRestschuld(t), 0)),
      imMinus: ts.filter((t) => t.kasse < 0).length,
      teams: ts.length,
      top1: runde((top6[0] ?? 0) / bezug),
      top3: runde(top6.slice(0, 3).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(3, top6.length)) / bezug),
      schnitt: runde(top6.reduce((a, b) => a + b, 0) / Math.max(1, top6.length) / bezug),
      kaderSchnitt: runde(ts.reduce((a, t) => a + t.spieler.length, 0) / Math.max(1, ts.length)),
      gehaltsquote: einSumme > 0 ? runde(gehSumme / einSumme) : 0,
      freiePool: pool.length,
      faktor: input.faktor,
    };
  });
  const verlauf = [...input.welt.verlauf.filter((z) => z.saison !== input.saison), ...neueZeilen].filter((z) => z.saison > input.saison - VERLAUF_SAISONS);
  return {
    welt: { ...input.welt, teams, verlauf, letzterAbschluss: input.saison, ...(auf.size + ab.size > 0 ? { aufAbstieg: [...(input.welt.aufAbstieg ?? []), { saison: input.saison, auf: [...auf], ab: [...ab] }] } : {}), ...(buchungModus === "neu" ? { topf: einnahmen.topf } : {}), ...(darlehen.length > 0 ? { darlehenBuchungen: [...(input.welt.darlehenBuchungen ?? []), ...darlehen] } : {}) },
    freigesetzt,
    verpflichtet,
    verlaengert,
    absagen,
  };
}

/**
 * GUTE FREIE SOFORT VERPFLICHTEN ("neu", Stempel `schattenBremse`, Chris 20.12.): „Ein guter Spieler bleibt nicht eine Saison arbeitslos.“ Jeder freie Spieler ab
 * `GUT_MW` geht an den ersten Klub (kassenstaerkster zuerst), der ihn bezahlen kann (Gehalt unter `GEHALT_ANTEIL_FUELLEN` x Einnahmen, Handgeld aus Kasse) und noch Platz
 * bis zum Hoechstkader hat. Reicht das Gehalt nirgends, tauscht der erste Klub, bei dem es mit dem Weggang seines Schwaechsten (mindestens 1,5 x schlechter) aufgeht.
 * Gewicht statt Kappe: Gehalt, Handgeld und Kasse entscheiden. Aendert `teams` (Spieler, Kasse) und `pool` an Ort und Stelle; gibt die Zahl der Verpflichtungen zurueck.
 */
export function verpflichteGuteFreie(input: {
  teams: readonly SchattenTeam[];
  stammVon: ReadonlyMap<string, TeamStammKurz>;
  pool: SpielerMw[];
  mw: (id: string) => number;
  einPlan: (teamId: string) => number | undefined;
  saison: number;
  rng: () => number;
  modus: GeldKreislaufModus;
  abfindungAnteil?: number;
  bremse?: SchattenBremseModus;
  /**
   * Stempel `vertragsloseAngebot` (Chris 20.12.): Spieler, die sich selbst anbieten, mit ihrem Gehaltsabschlag (höchstens 1). Das ist ein Gewicht in der Kaufentscheidung:
   * Ihr Gehalt ist niedriger (so passt es eher unter die Grenze), und sie zaehlen schon ab der Haelfte von `GUT_MW` als gut genug. Ohne Angabe wie bisher.
   */
  selbstAngebot?: ReadonlyMap<string, number>;
  /** Stempel `auslandNiveau`: ein Klub, fuer den ein guter Freier zu stark ist, nimmt ihn nur mit sinkender Wahrscheinlichkeit. */
  niveau?: NiveauEingabe;
  /** Stempel `auslandBuchung`: "neu" = ein Ersetzter wird zuerst verkauft (Ablöse), nicht in den Pool geworfen. */
  buchung?: AuslandBuchungModus;
  /** Handschrift: Passung eines Klubs zu einem Spieler (fuer den Biet-Spielraum, Stempel `auslandGehaltWelt`). Ohne Angabe zaehlt der halbe Spielraum. */
  passung?: PassungFn;
  /** Stempel `auslandLohn`: Spieler und der Klub, bei dem sie abgesagt haben. */
  absagen?: ReadonlyMap<string, string>;
}): number {
  const { pool, mw } = input;
  // Wuerfel nur mit Niveau (sonst bleibt die Zufallsfolge wie vorher): ein Klub, fuer den der Spieler zu stark ist, gibt ihn mit der Gegenwahrscheinlichkeit weiter.
  const niveauNimmt = (stamm: TeamStammKurz, gutMw: number): boolean => !input.niveau || input.niveau.spitze?.(gutMw) === true || input.rng() < niveauAnnahme(stamm, input.niveau.lage(gutMw));
  let anzahl = 0;
  const abschlag = (id: string) => input.selbstAngebot?.get(id) ?? 1;
  const gutGenug = (x: SpielerMw) => x.mw >= GUT_MW || (input.selbstAngebot?.has(x.id) === true && x.mw >= GUT_MW * SELBST_ANGEBOT_GUT_ANTEIL);
  const nimm = (team: SchattenTeam, spieler: SpielerMw, ersetzt?: SchattenVertrag, aufschlag = 0) => {
    const stelle = pool.findIndex((eintrag) => eintrag.id === spieler.id);
    if (stelle >= 0) pool.splice(stelle, 1);
    const gehaltNeu = gehaltZiel(spieler.mw, team.k, spieler.id) * abschlag(spieler.id) * (1 + aufschlag);
    team.spieler.push({ p: spieler.id, g: runde(gehaltNeu), e: input.saison + laufzeitFuerKlub(input.rng, { spielerId: spieler.id, kader: team.spieler, saison: input.saison, mw }) });
    bucheKonto(team.id, "handgeld", -handgeldVon(spieler.id, gehaltNeu));
    team.kasse = runde(team.kasse - handgeldVon(spieler.id, gehaltNeu));
    merkeOhneGegenueber(team, handgeldVon(spieler.id, gehaltNeu));
    anzahl += 1;
    if (ersetzt) {
      team.spieler = team.spieler.filter((v) => v !== ersetzt);
      if (
        input.buchung === "neu" &&
        vermittleErsetzten({ teams: input.teams, stammVon: input.stammVon, verkaeufer: team, vertrag: ersetzt, mw, einPlan: input.einPlan, saison: input.saison, rng: input.rng, bremse: input.bremse })
      )
        return;
      const abgabe = poolAbgabe(input.modus, "pool_erloes_ersetzt", mw(ersetzt.p), ersetzt, input.saison, input.abfindungAnteil);
      bucheKonto(team.id, abgabe.art, abgabe.betrag);
      team.kasse = runde(team.kasse + abgabe.betrag);
      if (abgabe.art === "abfindung") merkeOhneGegenueber(team, -abgabe.betrag);
      const wert = mw(ersetzt.p);
      const platz = pool.findIndex((eintrag) => eintrag.mw < wert);
      if (platz < 0) pool.push({ id: ersetzt.p, mw: wert });
      else pool.splice(platz, 0, { id: ersetzt.p, mw: wert });
    }
  };
  const reihe = [...input.teams].sort((a, b) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1));
  for (const gut of pool.filter(gutGenug)) {
    const bieter: Array<{ team: SchattenTeam; spielraum: number; plan: number }> = [];
    for (const team of reihe) {
      const stamm = input.stammVon.get(team.id);
      if (!stamm || !nimmtDazu(team, gut.mw, mw, input.bremse) || poolReserviert(input.teams, team, pool.length) || input.absagen?.get(gut.id) === team.id) continue;
      const plan = input.einPlan(team.id) ?? einnahmenVon(stamm, 1);
      const gehalt = gehaltZiel(gut.mw, team.k, gut.id) * abschlag(gut.id);
      const laufend = team.spieler.reduce((a, v) => a + v.g, 0);
      if (laufend + gehalt + fuellReserve(team.k, team.spieler.length, input.bremse, true, team) > GEHALT_ANTEIL_FUELLEN * plan + pufferRaum(team.kasse, laufend, handgeldVon(gut.id, gehalt), gmReserve(team))) continue;
      if (handgeldVon(gut.id, gehalt) > team.kasse + 0.3 * plan) continue;
      if (!niveauNimmt(stamm, gut.mw)) continue;
      const spielraum = bietSpielraum(team.k, gut.mw, input.passung?.(team.id, gut.id)) * (1 + GM_MUT.bieten * gmMut(team));
      if (spielraum <= 0) {
        nimm(team, gut);
        break;
      }
      // WELTPREIS (Stempel `auslandGehaltWelt`): alle Bieter sammeln, der hoechste Spielraum gewinnt (bei Gleichstand der kassenstaerkere), der Aufschlag reicht gerade zum zweiten.
      bieter.push({ team, spielraum, plan });
    }
    if (bieter.length > 0) {
      const sieger = bieter.reduce((a, b) => (b.spielraum > a.spielraum ? b : a));
      let aufschlag = bietAufschlag(sieger.spielraum, bieter.filter((x) => x !== sieger).map((x) => x.spielraum));
      const grundGehalt = gehaltZiel(gut.mw, sieger.team.k, gut.id) * abschlag(gut.id);
      const siegerLaufend = sieger.team.spieler.reduce((a, v) => a + v.g, 0);
      if (aufschlag > 0 && (siegerLaufend + grundGehalt * (1 + aufschlag) + fuellReserve(sieger.team.k, sieger.team.spieler.length, input.bremse, true, sieger.team) > GEHALT_ANTEIL_FUELLEN * sieger.plan + pufferRaum(sieger.team.kasse, siegerLaufend, handgeldVon(gut.id, grundGehalt * (1 + aufschlag)), gmReserve(sieger.team)) || handgeldVon(gut.id, grundGehalt * (1 + aufschlag)) > sieger.team.kasse + 0.3 * sieger.plan)) aufschlag = 0;
      nimm(sieger.team, gut, undefined, aufschlag);
    }
  }
  for (const gut of pool.filter(gutGenug)) {
    for (const team of reihe) {
      const stamm = input.stammVon.get(team.id);
      if (!stamm || team.spieler.length === 0 || input.absagen?.get(gut.id) === team.id) continue;
      const plan = input.einPlan(team.id) ?? einnahmenVon(stamm, 1);
      const gehalt = gehaltZiel(gut.mw, team.k, gut.id) * abschlag(gut.id);
      const abgebbar = team.spieler.filter((v) => !v.fest);
      if (abgebbar.length === 0) continue;
      const schwach = abgebbar.reduce((a, b) => (mw(b.p) < mw(a.p) ? b : a));
      if (mw(schwach.p) * 1.5 > gut.mw) continue;
      const abfindungKosten = input.modus === "neu" ? -poolAbgabe(input.modus, "pool_erloes_ersetzt", mw(schwach.p), schwach, input.saison, input.abfindungAnteil).betrag : 0;
      const laufend = team.spieler.reduce((a, v) => a + v.g, 0);
      if (laufend - schwach.g + gehalt > GEHALT_ANTEIL_FUELLEN * plan + pufferRaum(team.kasse, laufend, handgeldVon(gut.id, gehalt) + abfindungKosten, gmReserve(team))) continue;
      if (handgeldVon(gut.id, gehalt) + abfindungKosten > team.kasse + 0.3 * plan) continue;
      const kaufAbfindung = abgabeKosten(schwach);
      if (
        !abgabeLohnt(gut.mw, mw(schwach.p), kaufAbfindung, handgeldVon(gut.id, gehalt)) &&
        !(input.buchung === "neu" && findeKaeuferFuerErsetzten({ teams: input.teams, stammVon: input.stammVon, verkaeufer: team, vertrag: schwach, mw, einPlan: input.einPlan, saison: input.saison, rng: input.rng, bremse: input.bremse }))
      )
        continue;
      if (!niveauNimmt(stamm, gut.mw)) continue;
      nimm(team, gut, schwach);
      break;
    }
  }
  return anzahl;
}

/**
 * NACHRUECKEN NACH EINEM FENSTER (Stempel `auslandLohn`): Jahresabschluss und Handel lassen Plaetze offen (wer ersetzt oder verkauft wurde, ist weg). Am Ende des Fensters rueckt nach, wer unter seinem
 * Zielkader liegt, nach derselben Regel wie bei der Erstverteilung (`rueckeNach`). Ohne den Stempel oder ohne offene Plaetze kommt dieselbe Welt zurueck.
 */
export function schattenNachruecken(input: {
  welt: SchattenWeltDaten;
  stamm: readonly TeamStammKurz[];
  /** Spieler, die nirgends unter Vertrag stehen. */
  freiePool: readonly SpielerMw[];
  saison: number;
  kennung: string;
  seed: string;
  bremse?: SchattenBremseModus;
  buchung?: AuslandBuchungModus;
  /** Wer bei einem Klub abgesagt hat, geht in diesem Fenster nicht zu ihm zurueck. */
  absagen?: ReadonlyMap<string, string>;
}): SchattenWeltDaten {
  const lohn = aktiverLandLohn;
  if (!lohn) return input.welt;
  kontoSaison(input.saison);
  const rng = zufall(saatAus(`${input.seed}:nachruecken:${input.kennung}`));
  const stammVon = new Map(input.stamm.map((s) => [s.id, s] as const));
  const teams: SchattenTeam[] = input.welt.teams.map((t) => ({ ...t, spieler: [...t.spieler] }));
  const plan = auslandsEinnahmen({ teams, stammVon, faktor: 1, topfAlt: input.welt.topf, modus: input.buchung ?? "alt", ligageld: input.welt.ligageld ? {} : null }).plan;
  const planVon = (t: SchattenTeam) => plan.get(t.id) ?? einnahmenVon(stammVon.get(t.id)!, 1);
  const summe = (t: SchattenTeam) => t.spieler.reduce((a, v) => a + v.g, 0);
  let geholt = 0;
  const vergeben = new Set<string>();
  // Wer in DIESEM Schritt nachgerueckt ist (nur sie duerfen gegen bessere Freie getauscht werden).
  const geradeGeholt = new Map<string, SpielerMw[]>();
  const nachruecken: Parameters<typeof rueckeNach<SchattenTeam>>[0] = {
    teams: teams.filter((t) => stammVon.has(t.id)),
    frei: input.freiePool,
    preis: (x) => lohn.forderung(x.id),
    rest: (t) => (GEHALT_ANTEIL_FUELLEN + LAND_BREITE_ZUSCHLAG[t.k]) * planVon(t) + pufferRaum(t.kasse, summe(t), 0, gmReserve(t)) - summe(t),
    offen: (t) => t.spieler.length < kaderZielVon(t.k, input.bremse, t),
    kennung: (t) => t.id,
    passt: (t, x, rest) => {
      const gehalt = gehaltZiel(x.mw, t.k, x.id);
      return input.absagen?.get(x.id) !== t.id && gehalt <= rest && handgeldVon(x.id, gehalt) <= t.kasse + 0.3 * planVon(t);
    },
    nimm: (t, x) => {
      const gehalt = gehaltZiel(x.mw, t.k, x.id);
      t.spieler.push({ p: x.id, g: runde(gehalt), e: input.saison + (lohn.wunschLaufzeit(x.id) ?? laufzeitZiehen(rng)) });
      bucheKonto(t.id, "handgeld", -handgeldVon(x.id, gehalt));
      t.kasse = runde(t.kasse - handgeldVon(x.id, gehalt));
      merkeOhneGegenueber(t, handgeldVon(x.id, gehalt));
      vergeben.add(x.id);
      geradeGeholt.set(t.id, [...(geradeGeholt.get(t.id) ?? []), x]);
      geholt += 1;
    },
  };
  rueckeNach(nachruecken);
  fuelleVolleKader({
    ...nachruecken,
    frei: input.freiePool.filter((x) => !vergeben.has(x.id)),
    rest: (t) => (GEHALT_ANTEIL_FUELLEN + VOLLE_KADER_BREITE[t.k]) * planVon(t) + pufferRaum(t.kasse, summe(t), 0, gmReserve(t)) - summe(t),
    offen: (t) => t.spieler.length < kaderWunschVon(t.k, input.bremse, t),
    kontinent: (t) => t.k,
  });
  // BESTE FREIE ZUERST (Stempel `auslandBesteFreie`): nur die eben besetzten Plaetze; niemand mit laufendem Vertrag geht dafuer.
  const vertragVon = (t: SchattenTeam, id: string) => t.spieler.find((v) => v.p === id)!;
  const schwaechster = (t: SchattenTeam) => [...(geradeGeholt.get(t.id) ?? [])].sort((a, b) => a.mw - b.mw || (a.id < b.id ? -1 : 1))[0] ?? null;
  tauscheAufBesteFreie({
    teams: nachruecken.teams,
    frei: input.freiePool.filter((x) => !vergeben.has(x.id)),
    rest: (t) => planVon(t) + pufferRaum(t.kasse, summe(t), 0, gmReserve(t)) - summe(t),
    kennung: (t) => t.id,
    schwaechster,
    passt: (t, x, alt) => {
      const vertrag = vertragVon(t, alt.id);
      const gehalt = gehaltZiel(x.mw, t.k, x.id);
      const ohne = summe(t) - vertrag.g;
      return (
        input.absagen?.get(x.id) !== t.id &&
        ohne + gehalt <= planVon(t) + pufferRaum(t.kasse, ohne, 0, gmReserve(t)) &&
        handgeldVon(x.id, gehalt) <= t.kasse + handgeldVon(alt.id, vertrag.g) + 0.3 * planVon(t)
      );
    },
    tausche: (t, x, alt) => {
      const vertrag = vertragVon(t, alt.id);
      // Der eben Geholte hat noch nicht gespielt: sein Handgeld kommt zurueck.
      const zurueck = handgeldVon(alt.id, vertrag.g);
      bucheKonto(t.id, "handgeld", zurueck);
      t.kasse = runde(t.kasse + zurueck);
      merkeOhneGegenueber(t, -zurueck);
      t.spieler = t.spieler.filter((v) => v !== vertrag);
      geradeGeholt.set(t.id, (geradeGeholt.get(t.id) ?? []).filter((s) => s.id !== alt.id));
      nachruecken.nimm(t, x);
    },
  });
  return geholt > 0 ? { ...input.welt, teams } : input.welt;
}

/**
 * Dasselbe als eigener Schritt auf einer fertigen Welt (nach dem Handel am Saisonende und nach dem Handel zur Saisonmitte): wer dort ersetzt wurde und gut ist, findet
 * noch im selben Fenster einen Klub. Rein; ohne "neu" und ohne Treffer dieselbe Welt zurueck.
 */
export function schattenGuteFreieAmFenster(input: {
  welt: SchattenWeltDaten;
  stamm: readonly TeamStammKurz[];
  mwVon: (id: string) => number | undefined;
  /** Spieler, die nirgends unter Vertrag stehen (weder bei uns noch im Ausland). */
  freiePool: readonly SpielerMw[];
  saison: number;
  kennung: string;
  seed: string;
  geldKreislauf?: GeldKreislaufModus;
  /** Stempel `vertragAufloesen`: Anteil des Restgehalts, den ein Abgang an den Pool kostet (`abfindungAnteilFuer`); ohne Angabe 50 %. */
  abfindungAnteil?: number;
  bremse?: SchattenBremseModus;
  /** Stempel `vertragsloseAngebot`: wer sich selbst anbietet, mit Gehaltsabschlag (siehe `verpflichteGuteFreie`). */
  selbstAngebot?: ReadonlyMap<string, number>;
  niveau?: NiveauEingabe;
  buchung?: AuslandBuchungModus;
  /** Handschrift-Passung fuer den Biet-Spielraum (Stempel `auslandGehaltWelt`). */
  passung?: PassungFn;
  absagen?: ReadonlyMap<string, string>;
}): SchattenWeltDaten {
  if (input.bremse !== "neu") return input.welt;
  const pool = [...input.freiePool].sort((a, b) => b.mw - a.mw || (a.id < b.id ? -1 : 1));
  if (!pool.some((x) => x.mw >= GUT_MW || (input.selbstAngebot?.has(x.id) === true && x.mw >= GUT_MW * SELBST_ANGEBOT_GUT_ANTEIL))) return input.welt;
  kontoSaison(input.saison);
  const teams: SchattenTeam[] = input.welt.teams.map((alt) => ({ ...alt, spieler: alt.spieler.map((v) => ({ ...v })) }));
  const stammVon = new Map(input.stamm.map((s) => [s.id, s] as const));
  const planBuch = auslandsEinnahmen({ teams, stammVon, faktor: 1, topfAlt: input.welt.topf, modus: input.buchung ?? "alt", ligageld: input.welt.ligageld ? {} : null }).plan;
  const n = verpflichteGuteFreie({
    teams,
    stammVon,
    pool,
    mw: (id) => input.mwVon(id) ?? 0,
    einPlan: (id) => {
      const st = stammVon.get(id);
      return planBuch.get(id) ?? (st ? einnahmenVon(st, 1) : undefined);
    },
    saison: input.saison,
    rng: zufall(saatAus(`${input.seed}:gutefreie:${input.kennung}`)),
    modus: input.geldKreislauf ?? "alt",
    abfindungAnteil: input.abfindungAnteil,
    bremse: input.bremse,
    selbstAngebot: input.selbstAngebot,
    niveau: input.niveau,
    buchung: input.buchung,
    passung: input.passung,
    absagen: input.absagen,
  });
  return n > 0 ? { ...input.welt, teams } : input.welt;
}
