/**
 * SCHATTEN-WELT, REINER KERN (T1, 19.12.): Erstverteilung und Jahresabschluss ohne Spielstand-Typen, damit Test und Messskript
 * ihn mit erfundenen oder echten Zahlen fuettern koennen. Alles deterministisch aus einem Saatwert (kein Math.random).
 *
 * Leitplanken (Konzept 11a): Kaufbudget aus der Kasse, Kappe auf die Top-6-Summe je Klub gegen das beste eigene Team (schwache
 * Kontinente nehmen schwaechere Spieler), Notverkauf bei Schulden, Nachfuellen nur aus dem freien Pool, nie frisches Geld.
 */
import {
  ABFINDUNG_FAKTOR,
  GEHALT_ANTEIL_MAX,
  GEHALT_ANTEIL_START,
  PASSUNG_AUFFUELLEN_MW,
  PASSUNG_ERSTVERTEILUNG,
  PASSUNG_STARK_STAERKE,
  START_KASSE_EINNAHMEN,
  GEHALT_GELDKRAFT_MAX,
  GEHALT_QUOTE,
  GELDKRAFT,
  GRUNDWERT_EINNAHMEN,
  FREI_ANTEIL,
  KADER_MIN,
  KADER_MIN_UEBERSTAERKE,
  KADER_START,
  KADER_ZIEL,
  KAPPE_LIGA2,
  HANDGELD_ANTEIL,
  KERN_GROESSE,
  LAUFZEIT_GEWICHTE,
  LIGA2_EINNAHMEN_FAKTOR,
  NOTVERKAUF_AB,
  RUECKLAGE_ANTEIL,
  TOP6_KAPPE,
  UEBERSTAERKE,
  VERKAUF_ANTEIL,
  VERLAUF_SAISONS,
  VERLAENGERN_KERN,
  VERWALTUNG,
  ZINS,
} from "./schatten-parameter";
import { bucheKonto, kontoSaison } from "./kontobuch";
import type { GeldKreislaufModus } from "./schatten-parameter";
import type { KontinentId, SchattenKontinentJahr, SchattenTeam, SchattenTeamStamm, SchattenVertrag, SchattenWeltDaten } from "./schatten-typen";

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
): { art: "pool_erloes_rueckfederung" | "pool_erloes_notverkauf" | "pool_erloes_ersetzt" | "abfindung"; betrag: number } {
  if (modus !== "neu") return { art: alt, betrag: VERKAUF_ANTEIL * mwWert };
  if (!vertrag) return { art: "abfindung", betrag: 0 };
  return { art: "abfindung", betrag: -ABFINDUNG_FAKTOR * vertrag.g * Math.max(0.5, vertrag.e - saison) };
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

export function einnahmenVon(stamm: TeamStammKurz, faktor: number): number {
  return GRUNDWERT_EINNAHMEN * GELDKRAFT[stamm.kontinent] * (0.7 + (0.6 * stamm.ruf) / 100) * (stamm.ligaStufe === 1 ? 1 : LIGA2_EINNAHMEN_FAKTOR) * faktor;
}

export function gehaltZiel(mw: number, kontinent: KontinentId): number {
  return GEHALT_QUOTE * mw * Math.min(GEHALT_GELDKRAFT_MAX, GELDKRAFT[kontinent]);
}

/** Obergrenze der Top-6-Marktwertsumme dieses Klubs. */
export function kappeVon(stamm: TeamStammKurz, unserBestes6: number): number {
  return TOP6_KAPPE[stamm.kontinent] * unserBestes6 * (stamm.ligaStufe === 1 ? 1 : KAPPE_LIGA2) * (0.7 + (0.3 * stamm.ruf) / 100);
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

export function runde(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/** Erstverteilung: die Spieler des freien Pools gehen von stark nach schwach an Klubs mit Platz unter der Kappe; der Rest bleibt frei. */
export function erzeugeSchattenWelt(input: {
  stamm: readonly TeamStammKurz[];
  pool: readonly SpielerMw[];
  unserBestes6: number;
  /** Saisonnummer, NACH der die Welt entsteht; die Vertraege beginnen mit der naechsten Saison. */
  saison: number;
  seed: string;
  passung?: PassungFn;
}): SchattenWeltDaten {
  const rng = zufall(saatAus(`${input.seed}:erzeugen`));
  const sortiert = [...input.pool].sort((a, b) => b.mw - a.mw || (a.id < b.id ? -1 : 1));
  type Arbeit = { stamm: TeamStammKurz; kappe: number; kader: Array<{ p: string; mw: number }>; top6: number; gehalt: number; gehaltMax: number };
  const arbeit: Arbeit[] = input.stamm.map((stamm) => ({
    stamm,
    kappe: kappeVon(stamm, input.unserBestes6),
    kader: [],
    top6: 0,
    gehalt: 0,
    gehaltMax: GEHALT_ANTEIL_START * einnahmenVon(stamm, 1),
  }));
  const top6Neu = (team: Arbeit, mw: number): number => {
    if (team.kader.length < 6) return team.top6 + mw;
    const kleinster = team.kader[5]!.mw;
    return mw > kleinster ? team.top6 + mw - kleinster : team.top6;
  };
  const einsetzen = (team: Arbeit, spieler: SpielerMw) => {
    team.top6 = top6Neu(team, spieler.mw);
    team.gehalt += gehaltZiel(spieler.mw, team.stamm.kontinent);
    const stelle = team.kader.findIndex((eintrag) => eintrag.mw < spieler.mw);
    const eintrag = { p: spieler.id, mw: spieler.mw };
    if (stelle < 0) team.kader.push(eintrag);
    else team.kader.splice(stelle, 0, eintrag);
  };

  // Mehrere Durchgaenge: im ersten haben die teuren Spieler noch keinen Klub mit Platz-Budget; spaeter nehmen Klubs mit vollen Top-6-Plaetzen sie nur auf, wenn die Kappe haelt.
  let uebrig = sortiert.filter(() => rng() >= FREI_ANTEIL);
  for (let durchgang = 0; durchgang < 4 && uebrig.length > 0; durchgang += 1) {
    const nichtVergeben: SpielerMw[] = [];
    for (const spieler of uebrig) {
      let summe = 0;
      const kandidaten: Array<{ team: Arbeit; gewicht: number }> = [];
      for (const team of arbeit) {
        const n = team.kader.length;
        if (n >= KADER_START[team.stamm.kontinent]) continue;
        if (top6Neu(team, spieler.mw) > team.kappe) continue;
        if (team.gehalt + gehaltZiel(spieler.mw, team.stamm.kontinent) > team.gehaltMax) continue;
        let gewicht: number;
        if (n < 6) {
          // Platz-Budget: ein Spieler darf nur ein Vielfaches (PLATZ_FAKTOR) des restlichen Durchschnitts-Budgets der offenen Top-6-Plaetze kosten,
          // sonst bleibt dem Klub fuer die letzten Plaetze nichts mehr (Fehler der ersten Probe: 126 von 160 Klubs blieben bei fuenf Spielern).
          if (spieler.mw > (PLATZ_FAKTOR[n]! * (team.kappe - team.top6)) / (6 - n)) continue;
          // Klubs mit offenen Top-6-Plaetzen gehen vor (sonst nehmen volle Klubs die billigen Spieler weg und bleiben andere bei fuenf stehen).
          gewicht = 2 * (0.5 + (team.kappe - team.top6) / team.kappe) * (team.stamm.ruf / 100) ** 1.5;
        } else {
          gewicht = 0.5 * ((KADER_START[team.stamm.kontinent] - n) / KADER_START[team.stamm.kontinent]) * (team.stamm.ruf / 100);
        }
        if (input.passung) gewicht *= Math.exp(PASSUNG_ERSTVERTEILUNG * input.passung(team.stamm.id, spieler.id));
        kandidaten.push({ team, gewicht });
        summe += gewicht;
      }
      if (kandidaten.length === 0) {
        nichtVergeben.push(spieler);
        continue;
      }
      let r = rng() * summe;
      let gewaehlt = kandidaten[kandidaten.length - 1]!.team;
      for (const kandidat of kandidaten) {
        r -= kandidat.gewicht;
        if (r <= 0) {
          gewaehlt = kandidat.team;
          break;
        }
      }
      einsetzen(gewaehlt, spieler);
    }
    if (nichtVergeben.length === uebrig.length) break;
    uebrig = nichtVergeben;
  }

  kontoSaison(input.saison);
  const teams: SchattenTeam[] = arbeit.map((team) => {
    const spieler: SchattenVertrag[] = team.kader.map((eintrag) => ({
      p: eintrag.p,
      g: runde(gehaltZiel(eintrag.mw, team.stamm.kontinent)),
      e: input.saison + laufzeitZiehen(rng),
    }));
    const gehalt = spieler.reduce((a, v) => a + v.g, 0);
    const startkasse = runde(RUECKLAGE_ANTEIL * gehalt + START_KASSE_EINNAHMEN * einnahmenVon(team.stamm, 1));
    bucheKonto(team.stamm.id, "startkasse", startkasse);
    return {
      id: team.stamm.id,
      k: team.stamm.kontinent,
      liga: team.stamm.ligaStufe,
      kasse: startkasse,
      spieler,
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
}): AbschlussErgebnis {
  if (input.welt.letzterAbschluss >= input.saison) return { welt: input.welt, freigesetzt: 0, verpflichtet: 0, verlaengert: 0 };
  kontoSaison(input.saison);
  const modus: GeldKreislaufModus = input.geldKreislauf ?? "alt";
  const rng = zufall(saatAus(`${input.seed}:abschluss:${input.saison}`));
  const stammVon = new Map(input.stamm.map((s) => [s.id, s] as const));
  const pool: SpielerMw[] = [...input.freiePool].sort((a, b) => b.mw - a.mw || (a.id < b.id ? -1 : 1));
  const mw = (id: string) => input.mwVon(id) ?? 0;
  let freigesetzt = 0;
  let verpflichtet = 0;
  let verlaengert = 0;
  const einPlan = new Map<string, number>();
  const einIst = new Map<string, number>();
  const gehaltIst = new Map<string, number>();

  const teams: SchattenTeam[] = input.welt.teams.map((alt) => ({ ...alt, spieler: alt.spieler.map((v) => ({ ...v })) }));
  const poolLegen = (id: string) => {
    const wert = mw(id);
    const stelle = pool.findIndex((eintrag) => eintrag.mw < wert);
    const eintrag = { id, mw: wert };
    if (stelle < 0) pool.push(eintrag);
    else pool.splice(stelle, 0, eintrag);
    freigesetzt += 1;
  };

  for (const team of teams) {
    const stamm = stammVon.get(team.id);
    if (!stamm) continue;
    // Spieler, die bei uns gelandet oder unbekannt sind, fallen weg (kein Doppelbesitz).
    team.spieler = team.spieler.filter((v) => !input.besetzt.has(v.p) && input.mwVon(v.p) !== undefined);
    const ein = einnahmenVon(stamm, input.faktor);
    einPlan.set(team.id, einnahmenVon(stamm, 1));
    // Gehalt der laufenden Saison wird gebucht, dann werden die Gehaelter zur Haelfte an den neuen Marktwert angeglichen.
    const gehalt = team.spieler.reduce((a, v) => a + v.g, 0);
    const zins = ZINS * Math.max(0, -team.kasse);
    bucheKonto(team.id, "einnahmen", ein);
    bucheKonto(team.id, "gehalt", -gehalt);
    bucheKonto(team.id, "verwaltung", -VERWALTUNG * ein);
    bucheKonto(team.id, "zinsen", -zins);
    team.kasse = runde(team.kasse + ein - gehalt - VERWALTUNG * ein - zins);
    einIst.set(team.id, ein);
    gehaltIst.set(team.id, gehalt);
    for (const v of team.spieler) v.g = runde(0.5 * v.g + 0.5 * gehaltZiel(mw(v.p), team.k));
    // Vertragsende: die besten acht werden meist verlaengert, alle anderen gehen ablösefrei in den freien Pool.
    const rang = [...team.spieler].sort((a, b) => mw(b.p) - mw(a.p));
    const kern = new Set(rang.slice(0, KERN_GROESSE).map((v) => v.p));
    const bleiben: SchattenVertrag[] = [];
    for (const v of team.spieler) {
      if (v.e > input.saison) {
        bleiben.push(v);
      } else if (kern.has(v.p) && rng() < VERLAENGERN_KERN) {
        bleiben.push({ p: v.p, g: runde(gehaltZiel(mw(v.p), team.k)), e: input.saison + laufzeitZiehen(rng) });
        verlaengert += 1;
      } else {
        poolLegen(v.p);
      }
    }
    team.spieler = bleiben;
    // Rueckfederung: ueberragt die Top-6-Summe die Kappe um mehr als 20 %, wird der teuerste Spieler an den Pool abgegeben (90 % Marktwert).
    const kappeTeam = kappeVon(stamm, input.unserBestes6);
    while (team.spieler.length > KADER_MIN_UEBERSTAERKE && summeBesteSechs(team.spieler.map((v) => mw(v.p))) > UEBERSTAERKE * kappeTeam) {
      const star = team.spieler.reduce((a, b) => (mw(b.p) > mw(a.p) ? b : a));
      team.spieler = team.spieler.filter((v) => v !== star);
      const abgabe = poolAbgabe(modus, "pool_erloes_rueckfederung", mw(star.p), star, input.saison);
      bucheKonto(team.id, abgabe.art, abgabe.betrag);
      team.kasse = runde(team.kasse + abgabe.betrag);
      poolLegen(star.p);
    }
    // Notverkauf: tief im Minus wird der teuerste Nicht-Kern-Spieler an den Pool abgegeben (90 % Marktwert).
    while (team.kasse < NOTVERKAUF_AB * ein && team.spieler.length > KADER_MIN) {
      const top6 = new Set([...team.spieler].sort((a, b) => mw(b.p) - mw(a.p)).slice(0, 6).map((v) => v.p));
      const kandidaten = team.spieler.filter((v) => !top6.has(v.p));
      const teuerster = (kandidaten.length > 0 ? kandidaten : team.spieler).reduce((a, b) => (b.g > a.g ? b : a));
      team.spieler = team.spieler.filter((v) => v !== teuerster);
      const abgabe = poolAbgabe(modus, "pool_erloes_notverkauf", mw(teuerster.p), teuerster, input.saison);
      bucheKonto(team.id, abgabe.art, abgabe.betrag);
      team.kasse = runde(team.kasse + abgabe.betrag);
      poolLegen(teuerster.p);
      // Neu bringt der Abgang kein Geld herein (nur die Gehaelter der Folgejahre fallen weg): eine Entlassung je Klub und Jahr, sonst
      // wuerde ein Klub im Minus seinen Kader bis zum Mindestkader leerraeumen.
      if (modus === "neu") break;
    }
  }

  const naechsteSaison = input.saison;
  const nachKasse = [...teams].sort((a, b) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1));
  for (const team of nachKasse) {
    const stamm = stammVon.get(team.id);
    if (!stamm) continue;
    const kappe = kappeVon(stamm, input.unserBestes6);
    const plan = einPlan.get(team.id) ?? einnahmenVon(stamm, 1);
    const gehaltSumme = () => team.spieler.reduce((a, v) => a + v.g, 0);
    const top6Mit = (extra: number, ohne?: string) => summeBesteSechs([...team.spieler.filter((v) => v.p !== ohne).map((v) => mw(v.p)), extra]);
    const nimm = (spieler: SpielerMw, ersetzt?: SchattenVertrag) => {
      const stelle = pool.findIndex((eintrag) => eintrag.id === spieler.id);
      if (stelle >= 0) pool.splice(stelle, 1);
      team.spieler.push({ p: spieler.id, g: runde(gehaltZiel(spieler.mw, team.k)), e: naechsteSaison + laufzeitZiehen(rng) });
      bucheKonto(team.id, "handgeld", -HANDGELD_ANTEIL * gehaltZiel(spieler.mw, team.k));
      team.kasse = runde(team.kasse - HANDGELD_ANTEIL * gehaltZiel(spieler.mw, team.k));
      verpflichtet += 1;
      if (ersetzt) {
        team.spieler = team.spieler.filter((v) => v !== ersetzt);
        const abgabe = poolAbgabe(modus, "pool_erloes_ersetzt", mw(ersetzt.p), ersetzt, input.saison);
        bucheKonto(team.id, abgabe.art, abgabe.betrag);
        team.kasse = runde(team.kasse + abgabe.betrag);
        poolLegen(ersetzt.p);
      }
    };
    const passungVon = (s: SpielerMw): number => (input.passung ? input.passung(team.id, s.id) : 0);
    // Auffuellen auf den Zielkader: bis zum Mindestkader der staerkste bezahlbare, danach der guenstige. Mit Handschrift zaehlt die Passung
    // mit (Marktwert-Einheiten bzw. Staerke-Faktor); ohne sie sind beide Rechnungen die alten.
    const naehe = (s: SpielerMw): number => -Math.abs(s.mw - 20) + PASSUNG_AUFFUELLEN_MW * passungVon(s);
    const staerke = (s: SpielerMw): number => s.mw * Math.exp(PASSUNG_STARK_STAERKE * passungVon(s));
    while (team.spieler.length < KADER_ZIEL[team.k] && pool.length > 0) {
      const aktuell = gehaltSumme();
      const bezahlbar = pool.filter(
        (s) =>
          aktuell + gehaltZiel(s.mw, team.k) <= GEHALT_ANTEIL_MAX * plan &&
          HANDGELD_ANTEIL * gehaltZiel(s.mw, team.k) <= team.kasse + 0.3 * plan &&
          top6Mit(s.mw) <= kappe,
      );
      if (bezahlbar.length === 0) break;
      const wahl =
        team.spieler.length >= KADER_MIN
          ? bezahlbar.reduce((a, b) => (naehe(b) > naehe(a) ? b : a))
          : bezahlbar.reduce((a, b) => (staerke(b) > staerke(a) ? b : a));
      nimm(wahl);
    }
    // Aufruesten: bis zu zwei Tausche des Schwaechsten gegen einen deutlich besseren, solange Kasse, Gehalt und Kappe es hergeben.
    for (let runde2 = 0; runde2 < 2; runde2 += 1) {
      const ruecklage = RUECKLAGE_ANTEIL * gehaltSumme();
      const budget = 0.5 * Math.max(0, team.kasse - ruecklage);
      if (budget < 5 || team.spieler.length === 0) break;
      const eigeneStaerke = (v: SchattenVertrag): number => mw(v.p) * Math.exp(PASSUNG_STARK_STAERKE * (input.passung ? input.passung(team.id, v.p) : 0));
      const schwach = team.spieler.reduce((a, b) => (eigeneStaerke(b) < eigeneStaerke(a) ? b : a));
      // Neu kostet der Tausch zusaetzlich die Abfindung des Schwaechsten (alt: er brachte noch Geld herein).
      const abfindungKosten = modus === "neu" ? -poolAbgabe(modus, "pool_erloes_ersetzt", mw(schwach.p), schwach, input.saison).betrag : 0;
      const kandidaten = pool.filter(
        (s) =>
          HANDGELD_ANTEIL * gehaltZiel(s.mw, team.k) + abfindungKosten <= budget &&
          s.mw > 1.15 * mw(schwach.p) &&
          gehaltSumme() - schwach.g + gehaltZiel(s.mw, team.k) <= GEHALT_ANTEIL_MAX * plan &&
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
      vermoegen: runde(ts.reduce((a, t) => a + t.kasse + t.spieler.reduce((b, v) => b + mw(v.p), 0), 0)),
      kasse: runde(ts.reduce((a, t) => a + t.kasse, 0)),
      schulden: runde(ts.reduce((a, t) => a + Math.max(0, -t.kasse), 0)),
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
    welt: { ...input.welt, teams, verlauf, letzterAbschluss: input.saison },
    freigesetzt,
    verpflichtet,
    verlaengert,
  };
}
