/**
 * AUSLANDS-KERN (T5 bis T7, 19.12.): wer im Ausland kaufen DARF (Kassenpruefung, Kappe, Kader, Passung), wie der Kauf in der Welt
 * gebucht wird und wie die Auslands-Klubs untereinander handeln. Rein, ohne Spielstand-Typen und ohne Zufall ausser dem Saatwert.
 *
 * Leitplanken (Konzept 11/11a, Chris 18.12./19.12.): nur ECHTE Kaeufer mit Kassenpruefung (kein Geister-Transfer); starke Kontinente
 * zahlen mehr und nehmen bessere Spieler, schwache nehmen schwaechere; jeder Kauf haelt die Kappe auf die Top-6-Summe; Geld bewegt sich
 * nur zwischen Kassen der Welt (Handel) oder als gedeckelter Zufluss in unsere Liga (Angebote, Deckel im Spielstand-Modul).
 */
import { beraterHaken } from "@/lib/ai/berater-haken";
import { MW_PARAMETER } from "@/lib/ai/mehr-wechsel-parameter";
import {
  AUSLAND_KASSE_ANTEIL_MAX,
  GEHALT_ANTEIL_MAX,
  HANDEL_KAEUFER_ANTEIL,
  HANDEL_PREIS_FAKTOR,
  HANDEL_VERKAUF_MIN_REST,
  HANDEL_VERKAUF_MIN_TOP6,
  KADER_MIN_UEBERSTAERKE,
  PASSUNG_SCHWACH_MAX,
  PASSUNG_STARK_MIN,
  RUECKLAGE_ANTEIL,
  VERLAUF_SAISONS,
  type AuslandBuchungModus,
  type GeldKreislaufModus,
  type SchattenBremseModus,
} from "./schatten-parameter";
import {
  auslandsEinnahmen,
  einnahmenVon,
  vermittleErsetzten,
  gehaltPufferWirkt,
  gehaltZiel,
  landLohnWirkt,
  pufferTraegtKauf,
  kaderMaxVon,
  kaufKasse,
  kappeVon,
  laufzeitFuerKlub,
  poolAbgabe,
  merkeOhneGegenueber,
  kaufAbfindungWirkt,
  abgabeKosten,
  abgabeLohnt,
  findeKaeuferFuerErsetzten,
  runde,
  saatAus,
  summeBesteSechs,
  zufall,
  type TeamStammKurz,
} from "./schatten-kern";
import { bucheKonto, kontoSaison } from "./kontobuch";
import { angebotsGehaltBeimWechsel, wechselAusnahme } from "@/lib/market/spieler-zustimmung";
import { kaufRolle } from "./kauf-rolle";
import { GM_MUT, gmMut, gmReserve, gmRollen, gmVonKlub } from "./auslands-gm";
import { bedarfsRunde } from "./bedarf-runde";
import type { FremdBild } from "./fremde-werte";
import type { SchattenHandelJahr, SchattenTeam, SchattenVertrag, SchattenWeltDaten } from "./schatten-typen";

export type KaufPruefung =
  | { ok: true; /** Spieler, der fuer den Neuzugang geht (Kader schon voll); sonst `null`. */ ersetzt: string | null }
  | { ok: false; grund: "kader_voll" | "kappe" | "passung" | "gehalt" | "kasse" | "mw_unbekannt" };

export type KaufEingabe = {
  team: SchattenTeam;
  stamm: TeamStammKurz;
  /** Stempel `auslandBuchung`: Plan-Einnahmen aus dem Sponsor-Topf (`auslandsPlanEinnahmen`); ohne Angabe die freie Formel. */
  einnahmenPlan?: number;
  /** Marktwert des Spielers, der kommen soll. */
  mw: number;
  /** Ablöse in C, die der Klub zahlt. */
  preis: number;
  mwVon: (id: string) => number | undefined;
  unserBestes6: number;
  /** Stempel `schattenBremse`: "neu" = keine Top-6-Kappe, Kauf bis zum Hoechstkader 16. Ohne Angabe die alte Rechnung. */
  bremse?: SchattenBremseModus;
  /** Stempel `auslandMarkt`: Kauf nach Rolle; dazu das zugesagte Gehalt. */
  markt?: boolean;
  gehalt?: number;
  /** Stempel `auslandLohn`: fuer das Gehalt aus seiner eigenen Forderung. */
  spielerId?: string;
  /** Stempel `kaufBedarf`: gezielt gesucht, die Staerkepruefung entfaellt. */
  nachBedarf?: boolean;
};

function istStark(k: SchattenTeam["k"]): boolean {
  return k === "AUR" || k === "SOL";
}

/** Die Sicht eines Klubs auf seinen eigenen Kader, einmal gerechnet und fuer viele Kaufpruefungen benutzt (der Handel prueft Tausende). */
export type KaeuferSicht = {
  /** KAUF_MIT_ABFINDUNG: findet sich fuer diesen eigenen Spieler ein Kaeufer (dann keine Abfindung)? Ohne Angabe wird mit Aufloesung gerechnet. */
  verkaeuflich?: (playerId: string) => boolean;
  team: SchattenTeam;
  kappe: number;
  einnahmen: number;
  gehaltAlle: number;
  /** Kader nach Marktwert aufsteigend, mit dem Vertragsgehalt. */
  aufsteigend: Array<{ p: string; mw: number; g: number; e: number; fest?: 1 }>;
  voll: boolean;
  stark: boolean;
  /** Durchschnitt je Top-6-Platz ohne Abgang. */
  slotSchnitt: number;
  /** Stempel `auslandMarkt`: starke Klubs prüfen die Rolle des Neuen (`kauf-rolle.ts`) statt den Schnitt der besten sechs. */
  markt: boolean;
};

export function bereiteKaeufer(input: { team: SchattenTeam; stamm: TeamStammKurz; mwVon: (id: string) => number | undefined; unserBestes6: number; bremse?: SchattenBremseModus; /** Stempel `auslandBuchung`: Plan-Einnahmen aus dem Sponsor-Topf statt der freien Formel. */ einnahmenPlan?: number; /** Stempel `auslandMarkt`. */ markt?: boolean }): KaeuferSicht {
  const { team, stamm } = input;
  const aufsteigend = team.spieler.map((v) => ({ p: v.p, mw: input.mwVon(v.p) ?? 0, g: v.g, e: v.e, ...(v.fest ? { fest: v.fest } : {}) })).sort((a, b) => a.mw - b.mw);
  const kappe = kappeVon(stamm, input.unserBestes6, input.bremse);
  const mws = aufsteigend.map((v) => v.mw);
  return {
    team,
    kappe,
    einnahmen: input.einnahmenPlan ?? einnahmenVon(stamm, 1),
    gehaltAlle: team.spieler.reduce((a, v) => a + v.g, 0),
    aufsteigend,
    // HOECHSTKADER (Chris 22.12.): wer kauft, darf bis 18, solange Geld und Gehalt reichen; abgegeben wird erst bei vollem Kader oder wenn es sonst nicht bezahlbar ist.
    // Der Zielkader (`kaderNachBedarf`) bremst nur das Einsammeln abgegebener und vereinsloser Spieler (`aufnahmeGrenzeVon` in `schatten-kern.ts`).
    voll: team.spieler.length >= kaderMaxVon(team.k, input.bremse),
    stark: istStark(team.k),
    markt: input.markt === true,
    slotSchnitt: mws.length > 0 ? summeBesteSechs(mws) / Math.min(6, mws.length) : Number.isFinite(kappe) ? kappe / 6 : 0,
  };
}

/**
 * Darf dieser Klub diesen Spieler zu diesem Preis kaufen? Alle Pruefungen am Stand JETZT (Kasse, Kader, Marktwerte), damit ein Kauf
 * beim Vollzug genauso geprueft wird wie beim Angebot. Die Top-6-Kappe haelt der Klub, indem er einen schwaecheren Spieler abgibt
 * (der geht in den freien Pool: alt gegen `VERKAUF_ANTEIL` seines Marktwerts, neu gegen eine Abfindung): gewaehlt wird der SCHWAECHSTE, mit dem alles passt (ein Klub an
 * seiner Kappe tauscht einen fast gleich guten Spieler, er stockt nicht auf). Ein voller Kader muss ohnehin jemanden abgeben.
 */
export function pruefeKaufMitSicht(sicht: KaeuferSicht, mwNeu: number, preis: number, /** Zugesagtes Gehalt (Stempel `auslandMarkt`); ohne Angabe das übliche. */ gehalt?: number, spielerId?: string, /** Kauf nach Bedarf (Stempel `kaufBedarf`): der Bedarf begruendet den Kauf, "zu schwach" zaehlt nicht. */ ohnePassung = false): KaufPruefung {
  if (!(mwNeu > 0)) return { ok: false, grund: "mw_unbekannt" };
  const { team, aufsteigend } = sicht;
  const n = aufsteigend.length;
  // Billige Vorabpruefung der Passung (die genaue folgt mit dem Abgang): spart bei Tausenden Paaren fast alles.
  const nachRolle = sicht.markt && sicht.stark;
  if (n > 0 && !nachRolle && !(ohnePassung && sicht.stark) && (sicht.stark ? mwNeu < 0.8 * PASSUNG_STARK_MIN * sicht.slotSchnitt : mwNeu > 1.3 * PASSUNG_SCHWACH_MAX * sicht.slotSchnitt)) return { ok: false, grund: "passung" };
  const gehaltNeu = gehalt ?? gehaltZiel(mwNeu, team.k, spielerId);
  const wertungen = aufsteigend.map((v) => v.mw);
  const abgaenge: Array<number | null> = sicht.voll ? [] : [null];
  for (let i = 0; i < n; i += 1) {
    if (wertungen[i]! > mwNeu) break;
    // TAUSCH: gezaehlt wird nach Abgang UND Zugang (dann wieder n), sonst koennte ein voller 12er-Kader nie tauschen.
    if (n >= KADER_MIN_UEBERSTAERKE && !aufsteigend[i]!.fest) abgaenge.push(i);
  }
  let letzterGrund: Extract<KaufPruefung, { ok: false }>["grund"] = sicht.voll ? "kader_voll" : "kappe";
  for (const index of abgaenge) {
    const rest = index == null ? wertungen : wertungen.filter((_, i) => i !== index);
    if (summeBesteSechs([...rest, mwNeu]) > sicht.kappe) {
      letzterGrund = "kappe";
      continue;
    }
    const slotSchnitt = rest.length > 0 ? summeBesteSechs(rest) / Math.min(6, rest.length) : Number.isFinite(sicht.kappe) ? sicht.kappe / 6 : mwNeu;
    if (ohnePassung && sicht.stark) {
      // Der Bedarf ersetzt die Rollen- bzw. Staerkepruefung.
    } else if (nachRolle ? !kaufRolle(rest, mwNeu, gmRollen(gmVonKlub(team)).breiteUnter) : sicht.stark ? mwNeu < PASSUNG_STARK_MIN * slotSchnitt : mwNeu > PASSUNG_SCHWACH_MAX * slotSchnitt) {
      letzterGrund = "passung";
      continue;
    }
    // KAUF_MIT_ABFINDUNG: wird der Abgegebene aufgeloest (kein Kaeufer), zaehlt die Abfindung zum Preis und der Neue muss sie wert sein.
    const abgang = index == null ? null : aufsteigend[index]!;
    const abfindung = abgang && !sicht.verkaeuflich?.(abgang.p) ? abgabeKosten(abgang) : 0;
    if (abgang && !abgabeLohnt(mwNeu, abgang.mw, abfindung)) {
      letzterGrund = "kasse";
      continue;
    }
    const gesamtPreis = preis + abfindung;
    const gehaltSumme = sicht.gehaltAlle - (index == null ? 0 : aufsteigend[index]!.g) + gehaltNeu;
    // GEHALT_PUFFER: ein Kauf mit Abloese wird nur noch daran gemessen, ob Abloese und Mehrgehalt dieses Jahres aus dem Geld ueber der Ruecklage kommen.
    if (gehaltPufferWirkt()) {
      if (!pufferTraegtKauf(kaufKasse(team, sicht.einnahmen), gehaltSumme, gesamtPreis, sicht.einnahmen, gmReserve(team))) {
        letzterGrund = gehaltSumme > GEHALT_ANTEIL_MAX * sicht.einnahmen ? "gehalt" : "kasse";
        continue;
      }
      return { ok: true, ersetzt: index == null ? null : aufsteigend[index]!.p };
    }
    if (gehaltSumme > GEHALT_ANTEIL_MAX * sicht.einnahmen) {
      letzterGrund = "gehalt";
      continue;
    }
    const ruecklage = RUECKLAGE_ANTEIL * gmReserve(team) * gehaltSumme;
    const kasse = kaufKasse(team, sicht.einnahmen);
    const frei = Math.max(0, kasse - ruecklage);
    if (kasse - gesamtPreis < ruecklage || gesamtPreis > AUSLAND_KASSE_ANTEIL_MAX * (1 + GM_MUT.kasseJeKauf * gmMut(team)) * frei) {
      letzterGrund = "kasse";
      continue;
    }
    return { ok: true, ersetzt: index == null ? null : aufsteigend[index]!.p };
  }
  return { ok: false, grund: letzterGrund };
}

export function pruefeKauf(e: KaufEingabe): KaufPruefung {
  return pruefeKaufMitSicht(bereiteKaeufer({ team: e.team, stamm: e.stamm, mwVon: e.mwVon, unserBestes6: e.unserBestes6, bremse: e.bremse, einnahmenPlan: e.einnahmenPlan, markt: e.markt }), e.mw, e.preis, e.gehalt, e.spielerId, e.nachBedarf);
}

/**
 * Bucht einen geprueften Kauf in der Welt: Spieler kommt mit neuem Vertrag in den Klub, die Ablöse verlaesst die Kasse, ein ersetzter
 * Spieler geht in den freien Pool (alt gegen `VERKAUF_ANTEIL` seines Marktwerts, neu gegen Abfindung, siehe `poolAbgabe`). Gibt den neuen Klub und die freigesetzte Kennung zurueck.
 */
export function bucheKauf(input: {
  team: SchattenTeam;
  spielerId: string;
  mw: number;
  preis: number;
  ersetzt: string | null;
  /** Letzte Saison des neuen Vertrags (Saisonnummer, einschliesslich). */
  vertragsEnde: number;
  mwVon: (id: string) => number | undefined;
  /** Nur fuer das Kontobuch (`kontobuch.ts`): Gegenseite der Ablöse und Gruppe des Umlaufs. Ohne eingeschaltetes Kontobuch ohne Wirkung. */
  konto?: { gegenpartei: string; gruppe: string };
  /** Stempel `geldKreislauf` (Scheibe W1): "neu" = der ersetzte Spieler bringt kein Geld vom Pool, der Klub zahlt Abfindung. Dazu gehoert `saison`. */
  geldKreislauf?: GeldKreislaufModus;
  saison?: number;
  /** Stempel `vertragAufloesen`: Anteil des Restgehalts fuer den Ersetzten (`abfindungAnteilFuer`). */
  abfindungAnteil?: number;
  /** Stempel `auslandBuchung`: versucht, den Ersetzten an einen anderen Klub zu verkaufen; `true` = verkauft (keine Pool-Abgabe, keine Abfindung). */
  ersetzenWeiter?: (verkaeufer: SchattenTeam, vertrag: SchattenVertrag) => boolean;
  /** Stempel `auslandMarkt`: dem Spieler zugesagtes Gehalt; es bleibt bis Vertragsende stehen. */
  gehalt?: number;
}): { team: SchattenTeam; freigesetzt: string | null } {
  const { team } = input;
  let kasse = team.kasse - input.preis;
  bucheKonto(team.id, "abloese_gezahlt", -input.preis, input.konto);
  let spieler = team.spieler;
  let weitergegeben = false;
  let abfindung = 0;
  if (input.ersetzt && input.ersetzenWeiter) {
    const vertrag = team.spieler.find((v) => v.p === input.ersetzt);
    if (vertrag) {
      // Kasse und Kader des Kaeufers sind hier noch nicht eingetragen; die Vermittlung bucht nur Dritte (der Verkaeufer ist `team`).
      const verkaeufer: SchattenTeam = { ...team, kasse, spieler: team.spieler.filter((v) => v !== vertrag) };
      if (input.ersetzenWeiter(verkaeufer, vertrag)) {
        weitergegeben = true;
        kasse = verkaeufer.kasse;
      }
    }
  }
  if (input.ersetzt && !weitergegeben) {
    const abgabe = poolAbgabe(
      input.geldKreislauf ?? "alt",
      "pool_erloes_ersetzt",
      input.mwVon(input.ersetzt) ?? 0,
      team.spieler.find((v) => v.p === input.ersetzt),
      input.saison ?? 0,
      input.abfindungAnteil,
    );
    bucheKonto(team.id, abgabe.art, abgabe.betrag);
    kasse += abgabe.betrag;
    if (abgabe.art === "abfindung") abfindung = -abgabe.betrag;
    spieler = spieler.filter((v) => v.p !== input.ersetzt);
  }
  spieler = [...spieler, input.gehalt != null ? { p: input.spielerId, g: runde(input.gehalt), e: input.vertragsEnde, f: 1 } : { p: input.spielerId, g: runde(gehaltZiel(input.mw, team.k, input.spielerId)), e: input.vertragsEnde }];
  if (weitergegeben) spieler = spieler.filter((v) => v.p !== input.ersetzt);
  const ergebnis: SchattenTeam = { ...team, kasse: runde(kasse), spieler };
  merkeOhneGegenueber(ergebnis, abfindung);
  return { team: ergebnis, freigesetzt: weitergegeben ? null : input.ersetzt };
}

/** Zeile fuer die Handelsbilanz einer Saison (ersetzt oder erweitert die Zeile der Saison). */
export function handelAddieren(welt: SchattenWeltDaten, saison: number, teil: Partial<Omit<SchattenHandelJahr, "saison">>): SchattenWeltDaten {
  const alt = welt.handel ?? [];
  const zeile: SchattenHandelJahr = alt.find((z) => z.saison === saison) ?? { saison, intern: 0, internVolumen: 0, vonUns: 0, vonUnsVolumen: 0 };
  const neu: SchattenHandelJahr = {
    saison,
    intern: zeile.intern + (teil.intern ?? 0),
    internVolumen: runde(zeile.internVolumen + (teil.internVolumen ?? 0)),
    vonUns: zeile.vonUns + (teil.vonUns ?? 0),
    vonUnsVolumen: runde(zeile.vonUnsVolumen + (teil.vonUnsVolumen ?? 0)),
  };
  const handel = [...alt.filter((z) => z.saison !== saison), neu].filter((z) => z.saison > saison - VERLAUF_SAISONS).sort((a, b) => a.saison - b.saison);
  return { ...welt, handel };
}

export type HandelErgebnis = {
  welt: SchattenWeltDaten;
  kaeufe: number;
  volumen: number;
  /** Spieler, die dabei ohne Klub wurden (ersetzte Schwache): gehoeren dem freien Pool. */
  freigesetzt: string[];
};

/**
 * HANDEL UNTER DEN AUSLANDS-KLUBS (T7): die kassenstaerksten Klubs kaufen je einen Spieler von einem anderen Klub der Welt. Das Geld
 * geht vom Kaeufer zum Verkaeufer (Kreislauf, nichts entsteht). Starke Kontinente zahlen mehr (HANDEL_PREIS_FAKTOR) und nehmen den
 * besten Spieler, den sie sich leisten duerfen; schwache zahlen weniger und kommen so nur an Spieler unterhalb der Top-6-Linie ihres
 * Verkaeufers. Jeder Klub kauft hoechstens einmal und verkauft hoechstens einmal je Runde. Genau einmal je Kennung.
 *
 * MEHR_WECHSEL (Stempel `mehrWechsel`): keine feste Zahl an Kaeufern mehr. Jeder Klub mit Geld kauft, in mehreren Durchgaengen (je Durchgang hoechstens einmal), bis niemand mehr kann; die Menge
 * folgt aus Kasse, Gehalt, Kaderplatz und Passung. Kein Verkaeufer faellt unter 11, ab 14 Spielern zaehlt nur eine echte Verbesserung; der weitervermittelte Ersetzte ist ein eigener Wechsel.
 */
export function schattenHandelsrunde(input: {
  welt: SchattenWeltDaten;
  stamm: readonly TeamStammKurz[];
  mwVon: (id: string) => number | undefined;
  unserBestes6: number;
  saison: number;
  /** z. B. `3:ende` oder `3:mitte`; dieselbe Kennung rechnet nie zweimal. */
  kennung: string;
  seed: string;
  /** Stempel `geldKreislauf` (Scheibe W1); ohne Angabe die alte Rechnung. */
  geldKreislauf?: GeldKreislaufModus;
  abfindungAnteil?: number;
  /** Stempel `schattenBremse` (ohne Angabe: alte Rechnung mit Kappe). */
  bremse?: SchattenBremseModus;
  /** Stempel `auslandBuchung`: "neu" = Plan-Einnahmen aus dem Sponsor-Topf, ein Ersetzter wird verkauft statt in den Pool geworfen. */
  buchung?: AuslandBuchungModus;
  /** Stempel `mehrWechsel` (der Aufrufer fragt ihn). */
  mehrWechsel?: boolean;
  /** Stempel `auslandMarkt` (der Aufrufer fragt ihn): Spieler wechseln nur für mehr Gehalt, Kauf nach Rolle. */
  markt?: boolean;
  /** Wert eines Spielers bei einem anderen Klub, wie der Kaeufer ihn sieht (`fremde-werte.ts`); ohne Angabe `mwVon`. */
  fremdMwVon?: (klubId: string, playerId: string) => number | undefined;
  /** Mit `markt`: normale Gehaltsforderung eines Spielers (Grundlage des Gebots, mal Lohnfaktor des Landes). */
  forderungVon?: (id: string) => number;
  /** KI_DIREKT_AUSLAND (22.12.): kein Klub gibt ab, wenn er danach weniger als so viele Spieler haette (ohne Angabe wie bisher). */
  abgabeMindestKader?: number;
  /** Stempel `kaufBedarf` (der Aufrufer fragt ihn): nach dem Handel nach Marktwert kaufen die Klubs gezielt, was ihnen fehlt. */
  bedarfBild?: FremdBild;
}): HandelErgebnis {
  if (input.welt.letzteHandelsrunde === input.kennung) return { welt: input.welt, kaeufe: 0, volumen: 0, freigesetzt: [] };
  kontoSaison(input.saison);
  const rng = zufall(saatAus(`${input.seed}:handel:${input.kennung}`));
  const stammVon = new Map(input.stamm.map((s) => [s.id, s] as const));
  const mw = (id: string) => input.mwVon(id) ?? 0;
  const teams: SchattenTeam[] = input.welt.teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v })) }));
  const nachId = new Map(teams.map((t, i) => [t.id, i] as const));
  const reihe = [...teams].sort((a, b) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1));
  const mehr = input.mehrWechsel === true;
  const maxKaeufer = mehr ? Number.POSITIVE_INFINITY : Math.round(HANDEL_KAEUFER_ANTEIL * teams.length);
  const durchgaenge = mehr ? MW_PARAMETER.auslandDurchgaenge : 1;
  const verkaeufeJeKlub = mehr ? MW_PARAMETER.auslandVerkaeufeJeKlub : 1;
  const planBuch = auslandsEinnahmen({ teams, stammVon, faktor: 1, topfAlt: input.welt.topf, modus: input.buchung ?? "alt", ligageld: input.welt.ligageld ? {} : null }).plan;
  const verkauft = new Map<string, number>();
  const gekauft = new Set<string>();
  const freigesetzt: string[] = [];
  let kaeufe = 0;
  let volumen = 0;

  /** KAUF_MIT_ABFINDUNG: findet sich fuer den Abgegebenen ein Kaeufer? Je Pruefung eines Kaeufers einmal gerechnet (dieselbe Suche wie beim Vollzug). */
  const verkaeuflichFuer = (team: SchattenTeam): ((playerId: string) => boolean) | undefined => {
    if (input.buchung !== "neu" || !kaufAbfindungWirkt()) return undefined;
    const gemerkt = new Map<string, boolean>();
    return (playerId) => {
      let ja = gemerkt.get(playerId);
      if (ja === undefined) {
        const vertrag = team.spieler.find((v) => v.p === playerId);
        ja = vertrag !== undefined && findeKaeuferFuerErsetzten({ teams, stammVon, verkaeufer: team, vertrag, mw, einPlan: (id) => planBuch.get(id), saison: input.saison, rng, bremse: input.bremse }) !== null;
        gemerkt.set(playerId, ja);
      }
      return ja;
    };
  };

  type Kauf = { verkaeufer: SchattenTeam; vertragIndex: number; mw: number; preis: number; ersetzt: string | null; gehalt?: number };
  const vollziehe = (kaeufer: SchattenTeam, b: Kauf): void => {
    const spielerId = b.verkaeufer.spieler[b.vertragIndex]!.p;
    const gebucht = bucheKauf({
      team: kaeufer,
      spielerId,
      mw: b.mw,
      preis: b.preis,
      ersetzt: b.ersetzt,
      gehalt: b.gehalt,
      vertragsEnde: input.saison + laufzeitFuerKlub(rng, { spielerId, kader: kaeufer.spieler, saison: input.saison, mw: (id) => input.mwVon(id) ?? 0 }),
      mwVon: input.mwVon,
      konto: { gegenpartei: b.verkaeufer.id, gruppe: `${input.kennung}:${spielerId}` },
      geldKreislauf: input.geldKreislauf,
      abfindungAnteil: input.abfindungAnteil,
      saison: input.saison,
      ersetzenWeiter:
        input.buchung === "neu"
          ? (verkaeufer, vertrag) => {
              const verkauftWeiter = vermittleErsetzten({ teams, stammVon, verkaeufer, vertrag, mw, einPlan: (id) => planBuch.get(id), saison: input.saison, rng, bremse: input.bremse });
              if (verkauftWeiter && mehr) {
                kaeufe += 1;
                volumen += runde(HANDEL_PREIS_FAKTOR[teams.find((t) => t.spieler.some((v) => v.p === vertrag.p))?.k ?? kaeufer.k] * mw(vertrag.p));
                gekauft.add(vertrag.p);
              }
              return verkauftWeiter;
            }
          : undefined,
    });
    teams[nachId.get(kaeufer.id)!] = gebucht.team;
    bucheKonto(b.verkaeufer.id, "abloese_erhalten", b.preis, { gegenpartei: kaeufer.id, gruppe: `${input.kennung}:${spielerId}` });
    const vi = nachId.get(b.verkaeufer.id)!;
    teams[vi] = { ...teams[vi]!, kasse: runde(teams[vi]!.kasse + b.preis), spieler: teams[vi]!.spieler.filter((v) => v.p !== spielerId) };
    if (gebucht.freigesetzt) freigesetzt.push(gebucht.freigesetzt);
    verkauft.set(b.verkaeufer.id, (verkauft.get(b.verkaeufer.id) ?? 0) + 1);
    gekauft.add(kaeufer.id);
    gekauft.add(spielerId);
    kaeufe += 1;
    volumen += b.preis;
  };

  for (let durchgang = 0; durchgang < durchgaenge; durchgang += 1) {
    const vorher = kaeufe;
    // Je Durchgang kauft ein Klub hoechstens einmal (seine Kennung steht in `gekauft`).
    for (const t of teams) gekauft.delete(t.id);
    for (const kaeuferAlt of reihe) {
      if (kaeufe >= maxKaeufer) break;
      const stamm = stammVon.get(kaeuferAlt.id);
      const kaeufer = teams[nachId.get(kaeuferAlt.id)!]!;
      if (!stamm || gekauft.has(kaeufer.id)) continue;
      // Einen zweiten Kauf in derselben Runde gibt es nur bei Bedarf (duenner Kader).
      if (durchgang > 0 && kaeufer.spieler.length >= MW_PARAMETER.auslandZweitkaufUnter) continue;
      const schwaechster = mehr && kaeufer.spieler.length >= MW_PARAMETER.auslandNurBesserAb ? Math.min(...kaeufer.spieler.map((v) => mw(v.p))) : 0;
      const faktor = HANDEL_PREIS_FAKTOR[kaeufer.k];
      const sicht = bereiteKaeufer({ team: kaeufer, stamm, mwVon: input.mwVon, unserBestes6: input.unserBestes6, bremse: input.bremse, einnahmenPlan: planBuch.get(kaeufer.id), markt: input.markt });
      sicht.verkaeuflich = verkaeuflichFuer(kaeufer);
      let beste: { verkaeufer: SchattenTeam; vertragIndex: number; mw: number; preis: number; ersetzt: string | null; gehalt?: number } | null = null;
      for (const verkaeufer of teams) {
        if (verkaeufer.id === kaeufer.id || (verkauft.get(verkaeufer.id) ?? 0) >= verkaeufeJeKlub || verkaeufer.spieler.length - 1 < Math.max(mehr ? MW_PARAMETER.mindestKader : KADER_MIN_UEBERSTAERKE, input.abgabeMindestKader ?? 0)) continue;
        const verkaeuferMws = verkaeufer.spieler.map((v) => mw(v.p)).sort((a, b) => b - a);
        const top6Grenze = verkaeuferMws[Math.min(5, verkaeuferMws.length - 1)] ?? 0;
        verkaeufer.spieler.forEach((v, index) => {
          if (gekauft.has(v.p) || v.fest) return;
          const wert = input.fremdMwVon?.(kaeufer.id, v.p) ?? mw(v.p);
          if (wert <= 0 || (beste && wert <= beste.mw)) return;
          if (schwaechster > 0 && wert < MW_PARAMETER.auslandBesserFaktor * schwaechster) return;
          const preis = runde(faktor * wert);
          // MESS-HAKEN: ein von Claude gefuehrter Klub kauft nur, was auf seiner Liste steht, und nur bis zu seinem Hoechstpreis.
          const hoechst = beraterHaken()?.auslandKauft?.(kaeufer.id, v.p);
          if (hoechst === null || (hoechst !== undefined && preis > hoechst + 1e-9)) return;
          // Der Verkaeufer gibt einen Top-6-Spieler nur zum vollen Marktwert ab, einen Reservisten (oder einen auslaufenden Vertrag) billiger.
          const untergrenze = wert >= top6Grenze && v.e > input.saison ? HANDEL_VERKAUF_MIN_TOP6 : HANDEL_VERKAUF_MIN_REST;
          if (preis < untergrenze * wert) return;
          const gehalt = input.markt ? angebotsGehaltBeimWechsel({ ueblich: landLohnWirkt() ? gehaltZiel(wert, kaeufer.k, v.p) : (input.forderungVon?.(v.p) ?? gehaltZiel(wert, kaeufer.k)), gehaltJetzt: v.g, ausnahme: wechselAusnahme({ gehaltJetzt: v.g, mw: wert }) }) : undefined;
          const pruefung = pruefeKaufMitSicht(sicht, wert, preis, gehalt);
          if (!pruefung.ok || (pruefung.ersetzt && gekauft.has(pruefung.ersetzt))) return;
          beste = { verkaeufer, vertragIndex: index, mw: wert, preis, ersetzt: pruefung.ersetzt, gehalt };
        });
      }
      if (!beste) continue;
      vollziehe(kaeufer, beste);
    }
    if (kaeufe === vorher) break;
  }
  // KAUF NACH BEDARF: wer noch Geld hat, holt sich gezielt, was fehlt (`bedarf-runde.ts`); Verkaeufer und Preis wie im Handel oben.
  if (input.bedarfBild) {
    const klubVon = new Map(teams.flatMap((t) => t.spieler.map((v) => [v.p, t.id] as const)));
    gekauft.clear();
    bedarfsRunde({
      teams,
      bild: input.bedarfBild,
      ziele: [...klubVon.keys()],
      aktuell: (klubId) => teams[nachId.get(klubId)!]!,
      versuche: (team, spielerId) => {
        const verkaeufer = teams[nachId.get(klubVon.get(spielerId)!)!]!;
        const stamm = stammVon.get(team.id);
        const index = verkaeufer.spieler.findIndex((v) => v.p === spielerId);
        if (!stamm || index < 0 || verkaeufer.id === team.id || gekauft.has(spielerId) || (verkauft.get(verkaeufer.id) ?? 0) >= verkaeufeJeKlub) return false;
        if (verkaeufer.spieler.length - 1 < Math.max(mehr ? MW_PARAMETER.mindestKader : KADER_MIN_UEBERSTAERKE, input.abgabeMindestKader ?? 0)) return false;
        const vertrag = verkaeufer.spieler[index]!;
        if (vertrag.fest) return false;
        const wert = input.fremdMwVon?.(team.id, spielerId) ?? mw(spielerId);
        const preis = runde(HANDEL_PREIS_FAKTOR[team.k] * wert);
        // MESS-HAKEN wie im Handel oben: ein von Claude gefuehrter Klub kauft nur, was auf seiner Liste steht.
        const hoechst = beraterHaken()?.auslandKauft?.(team.id, spielerId);
        if (hoechst === null || (hoechst !== undefined && preis > hoechst + 1e-9)) return false;
        const top6Grenze = verkaeufer.spieler.map((v) => mw(v.p)).sort((a, b) => b - a)[Math.min(5, verkaeufer.spieler.length - 1)] ?? 0;
        if (wert <= 0 || preis < (wert >= top6Grenze && vertrag.e > input.saison ? HANDEL_VERKAUF_MIN_TOP6 : HANDEL_VERKAUF_MIN_REST) * wert) return false;
        const gehalt = input.markt ? angebotsGehaltBeimWechsel({ ueblich: landLohnWirkt() ? gehaltZiel(wert, team.k, spielerId) : (input.forderungVon?.(spielerId) ?? gehaltZiel(wert, team.k)), gehaltJetzt: vertrag.g, ausnahme: wechselAusnahme({ gehaltJetzt: vertrag.g, mw: wert }) }) : undefined;
        const sicht = bereiteKaeufer({ team, stamm, mwVon: input.mwVon, unserBestes6: input.unserBestes6, bremse: input.bremse, einnahmenPlan: planBuch.get(team.id), markt: input.markt });
        sicht.verkaeuflich = verkaeuflichFuer(team);
        const pruefung = pruefeKaufMitSicht(sicht, wert, preis, gehalt, spielerId, true);
        if (!pruefung.ok || (pruefung.ersetzt && gekauft.has(pruefung.ersetzt))) return false;
        vollziehe(team, { verkaeufer, vertragIndex: index, mw: wert, preis, ersetzt: pruefung.ersetzt, gehalt });
        return true;
      },
    });
  }
  const welt = handelAddieren({ ...input.welt, teams, letzteHandelsrunde: input.kennung }, input.saison, { intern: kaeufe, internVolumen: volumen });
  return { welt, kaeufe, volumen: runde(volumen), freigesetzt };
}
