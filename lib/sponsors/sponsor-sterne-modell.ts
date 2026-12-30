/**
 * SPONSOREN MIT STERNEN: REINE RECHENSCHICHT (07.12., Konzept docs/design/sponsoren-sterne-konzept-07-12.md, Freigabe Chris 07.12.
 * „sponsorkonzept bitte bauen“; die 15 offenen Fragen gelten mit den Empfehlungen des Konzepts, Abschnitt 9).
 *
 * Kein GameState, kein IO, kein Zufall. Angebot, Anzeige, KI, Buchung und Messsonde rechnen ALLE mit diesen Funktionen (gezeigt = gebucht).
 * Der Liga-Topf selbst bleibt in `sponsor-topf-modell.ts` (`berechneTopf`): Sterne VERTEILEN um, sie schaffen kein Geld.
 *
 *   Sterne        feste Markeneigenschaft (`sponsor-marken-sterne.ts`): Grundbetrag -6 / -3 / 0 / +3 / +6 %, Vertragsarten, Ziel, Laufzeit, Treue, Termine
 *   Ruf           0..100 je Team; Saison 1: Beliebtheit 70 % + Ambition 30 % (Philosophie nach GM); ab Saison 2: Erfolg 30, Werbewert 25,
 *                 Beliebtheit 20, Ruhm 15, Verlaesslichkeit 10. Stufe 1 bis 5 nach dem Platz in der eigenen Liga (16 Teams: 2 / 3 / 6 / 3 / 2)
 *   Angebote      je Angebot ausgelost nach der Ruf-Stufe (`SPONSOR_LOS_CHANCEN`, Stempel `sponsorLos`);
 *                 ohne den Stempel: sicher (Stufe - 1), eigene Stufe, Griff nach oben (Stufe + 1)
 *   Fest          0,98 x G, egal welcher Rang
 *   Leistung      Sockel + 3 % von G je Platz gegen den Zielrang, hoechstens 4 Plaetze; Erwartung 1,00 x G
 *   Praemie       Garantie 0,85 x G + Marken Soll / Ueberraschung / Sensation (Trefferquote ~55 / 27 / 11 %, Anteil 8 / 5 / 4 % von G); Erwartung 1,02 x G
 *   Ziel          reiner Bonus bis 4 / 6 / 8 / 10 C (2 bis 5 Sterne), Plan 50 % Erfuellung vorab aus dem Topf
 *   Farbe         Hausfarbe = erster Farb-Partner; Farb-Staerke = Philosophie (ohne Kader 100 %, danach 40 %) + Kader (60 %), beides als Liga-Platz
 */
import { SPONSOR_MARKEN_STERNE, type SponsorMarkenProfil } from "@/lib/sponsors/sponsor-marken-sterne";
import { vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { RANG_VERTEILUNG_KUMULIERT, RANG_VERTEILUNG_N } from "@/lib/sponsors/sponsor-rang-verteilung";
import type {
  SponsorRegelStempel,
  SponsorAngebotsStufe,
  SponsorBlick,
  SponsorFarbe,
  SponsorPraemienMarke,
  SponsorRufStand,
  SponsorSterne,
  SponsorSterneProfil,
  SponsorVertragsart,
  SponsorZielTyp,
  SponsorVertragsformArt,
} from "@/lib/sponsors/sponsor-topf-typen";

// ── Stellschrauben ─────────────────────────────────────────────────────────────────────────────────

export type SternStufe = {
  label: string;
  /** Sternfaktor-Anteil am Grundbetrag (-6 % bis +6 %). */
  faktor: number;
  /** Vertragsarten; bei 3 Sternen haengt die zweite Art am Blick (`artenFuer`). */
  arten: SponsorVertragsart[];
  zielMax: number;
  laufzeiten: Array<1 | 2 | 3>;
  /** Treuebonus im 1. / 2. / 3. Vertragsjahr. */
  treue: [number, number, number];
  termine: number;
};

export const SPONSOR_STERNE = {
  stufen: {
    1: { label: "Lokal", faktor: -0.06, arten: ["fest"], zielMax: 0, laufzeiten: [1, 2, 3], treue: [0, 1.5, 3], termine: 0 },
    2: { label: "Regional", faktor: -0.03, arten: ["fest", "leistung"], zielMax: 4, laufzeiten: [1, 2, 3], treue: [0, 1, 2], termine: 1 },
    3: { label: "National", faktor: 0, arten: ["leistung"], zielMax: 6, laufzeiten: [1, 2, 3], treue: [0, 1, 2], termine: 1 },
    4: { label: "Premium", faktor: 0.03, arten: ["leistung", "praemie"], zielMax: 8, laufzeiten: [2, 3], treue: [0, 0.5, 1], termine: 2 },
    5: { label: "Weltmarke", faktor: 0.06, arten: ["leistung", "praemie"], zielMax: 10, laufzeiten: [2, 3], treue: [0, 0, 0], termine: 2 },
  } as Record<SponsorSterne, SternStufe>,
  /** Wagniszuschlag: Fest liegt 2 % unter Leistung, Praemie 2 % darueber (Erwartungswert in Vielfachen von G). */
  wagnis: { fest: 0.98, leistung: 1, praemie: 1.02 } as Record<SponsorVertragsart, number>,
  leistungJePlatz: 0.03,
  leistungDeckel: 4,
  praemieGarantie: 0.85,
  praemienMarken: [
    { name: "Soll", zielQuote: 0.55, anteil: 0.08 },
    { name: "Ueberraschung", zielQuote: 0.27, anteil: 0.05 },
    { name: "Sensation", zielQuote: 0.11, anteil: 0.04 },
  ] as ReadonlyArray<{ name: SponsorPraemienMarke["name"]; zielQuote: number; anteil: number }>,
  /** Praemien-Marken auf ganze 0,5 C (Konzept 4.4). */
  markenRaster: 0.5,
  rufSaison1: { beliebtheit: 0.7, ambition: 0.3 },
  rufAbSaison2: { erfolg: 0.3, werbewert: 0.25, beliebtheit: 0.2, ruhm: 0.15, verlaesslichkeit: 0.1 },
  /** Ruf-Stufen 5, 4, 3, 2, 1 je 16 Teams (Konzept 3.2); andere Ligagroessen proportional. */
  rufStufenJe16: [2, 3, 6, 3, 2] as readonly number[],
  /** Gewicht der Philosophie an der Farb-Staerke: ohne Kader 100 %, mit Kader 40 % (Kader 60 %). */
  farbPhilosophie: { ohneKader: 1, mitKader: 0.4 },
  /** Ab so vielen Spielern im Kader zaehlt der Kader in der Farb-Staerke (Pflichtkader steht). */
  farbKaderAb: 6,
  /** Planwert der Ziel-Erfuellung: so viel des Ziel-Bonus nimmt der Topf vorab heraus (der Rest laeuft in den Uebertrag). */
  zielPlan: 0.5,
  /** Uebertrag-Deckel unter "sterne" (Konzept Frage 5: 3 % -> 4 %, die Praemien-Marken streuen staerker). */
  uebertragDeckel: 0.04,
  /** Betrag eines Sponsorentermins bei Zusage (wie bisher). */
  terminBetrag: 1.5,
} as const;

/**
 * SPONSOR OHNE RANG-PRAEMIEN (21.12., Stempel `sponsorOhneRang`, `lib/sponsors/sponsor-ohne-rang.ts`): jeder Vertrag ist ein Sockel-Vertrag (Art `fest`); das Rang-Geld wandert zur Haelfte
 * in den Sockel (er ist jetzt sicher) und zur Haelfte in die Sonderziele. `zielMax` ist der neue Hoechstbetrag des Marken-Ziels je Stern (C je Saison, ohne Sponsorentermine, die extra
 * zaehlen): Bisher 4 / 6 / 8 / 10 C. Das Rang-Geld ist je Stern verschieden gross (Anteil an G: 2 Sterne 6 %, 3 Sterne 9 %, 4 Sterne 12 %, 5 Sterne 14 %: Platzgeld +-4 Plaetze x 3 %, Praemien-Marken
 * 17 %; Stufe 1 hatte nie Rang-Geld). Bei G um 44 C (Liga 1) sind das 2,6 / 4,0 / 5,3 / 6,2 C. Die Haelfte davon steckt bei Plan 50 % der Ziel-Erfuellung in einem Zuschlag von je Rang-Geld x 1 auf den
 * Hoechstbetrag (+3 / +4 / +5 / +6 C): 7 / 10 / 13 / 16 C. Der Topf bleibt gleich gross: die Ziel-Reserve nimmt `berechneTopf` vorab heraus, der Sockel ist der Rest des Hauptsponsor-Topfs.
 */
export const SPONSOR_OHNE_RANG = {
  zielMax: { 1: 0, 2: 7, 3: 10, 4: 13, 5: 16 } as Record<SponsorSterne, number>,
} as const;

/**
 * SPONSOR-TREUE (24.12., Stempel `sponsorTreue`, Chris: "finde treue wird zu wenig belohnt"): Treuebonus im 1. / 2. / 3. Jahr mit der Marke in C je Saison. Er zaehlt die Saisons mit der
 * Marke, auch ueber eine Verlaengerung hinweg (`treueUeberSaisons` am Angebot). Er kommt wie bisher vorab aus dem Topf.
 */
export const SPONSOR_TREUE_NEU: Record<SponsorSterne, [number, number, number]> = {
  1: [0, 2.5, 4],
  2: [0, 2, 3.5],
  3: [0, 2, 3.5],
  4: [0, 1.5, 3],
  5: [0, 1, 2],
};

/**
 * LIGA 2 (24.12., Stempel `sponsorTreue`, Chris: "denkst du 10,7 sponsor fuer 2. liga passt? aber dann 13 bonus fuer erreichen des ziels?"): kleinerer Ziel-Hoechstbetrag als in
 * `SPONSOR_OHNE_RANG.zielMax`. Der Plan-Wert (50 %) der Kuerzung kommt fest in den Sockel (`sockelPlus`), die Erwartung je Klub bleibt gleich, Liga 1 ist nicht betroffen.
 */
export const SPONSOR_LIGA2 = {
  zielMax: { 1: 0, 2: 4, 3: 5, 4: 7, 5: 8 } as Record<SponsorSterne, number>,
} as const;

/** Fester Sockel-Zuschlag der Liga 2 fuer diese Stern-Stufe: geplanter Wert der Ziel-Kuerzung. */
export function liga2SockelPlus(sterne: SponsorSterne): number {
  return r1(SPONSOR_STERNE.zielPlan * (SPONSOR_OHNE_RANG.zielMax[sterne] - SPONSOR_LIGA2.zielMax[sterne]));
}

/**
 * Grundbetrag eines Angebots: Vorab-Grundbetrag x Sternfaktor, dazu der feste Sockel-Zuschlag (so, dass der Festvertrag ihn voll zahlt).
 * Mit Vertragsform ist `grundTeam` der Basiswert bei 3 Sternen; der Festvertrag zahlt dann genau den festen Teil der Form.
 */
export function grundMitSockelPlus(grundTeam: number, profil: Pick<SponsorSterneProfil, "sterne" | "sockelPlus" | "form" | "mix" | "typWerte" | "sternGewicht">): number {
  if (profil.form) return vertragsformZahlen(grundTeam, profil.sterne, profil.form, profil.mix, profil.typWerte, profil.sternGewicht).fest / SPONSOR_STERNE.wagnis.fest;
  return grundTeam * sternfaktor(profil.sterne) + (profil.sockelPlus ?? 0) / SPONSOR_STERNE.wagnis.fest;
}

/** Ziel-Hoechstbetrag einer Stern-Stufe; mit `ohneRang` (Stempel `sponsorOhneRang`) die hoehere Tabelle. */
export function zielMaxFuer(sterne: SponsorSterne, ohneRang = false): number {
  return ohneRang ? SPONSOR_OHNE_RANG.zielMax[sterne] : SPONSOR_STERNE.stufen[sterne].zielMax;
}

export const STERNE_LISTE: readonly SponsorSterne[] = [1, 2, 3, 4, 5];

// ── Auslosung der Angebote (23.12., Stempel `sponsorLos`) ──────────────────────────────────────────

/**
 * DIE CHANCEN-TABELLE (hier aendern): Zeile = Ruf-Stufe des Teams, Spalte = 1 bis 5 Sterne, Wert in Prozent JE ANGEBOT. Jede Zeile ergibt 100,
 * kein Wert ist 0. Jedes der drei Angebote eines Teams wird einzeln daraus gezogen.
 */
export const SPONSOR_LOS_CHANCEN: Record<SponsorSterne, readonly [number, number, number, number, number]> = {
  1: [55, 30, 10, 4, 1],
  2: [25, 40, 25, 7, 3],
  3: [9, 23, 40, 20, 8],
  4: [3, 8, 25, 44, 20],
  5: [1, 4, 17, 43, 35],
};

/** Die Sterne zu einem Wurf `u` in [0, 1). */
export function sterneAusWurf(stufe: SponsorSterne, u: number): SponsorSterne {
  let summe = 0;
  for (const s of STERNE_LISTE) {
    summe += SPONSOR_LOS_CHANCEN[stufe][s - 1]! / 100;
    if (u < summe) return s;
  }
  return 5;
}

/**
 * Die Sterne der drei Angebote, aufsteigend sortiert. Fest je Spiel (`saat`), Saison und Team. Der Zusatz-Durchmischer ist noetig: der Namens-Hash
 * allein unterscheidet Schluessel, die nur im letzten Zeichen abweichen, kaum, die drei Zuege waeren sonst fast gleich.
 */
export function losSterne(saat: string, seasonId: string, teamId: string, stufe: SponsorSterne): [SponsorSterne, SponsorSterne, SponsorSterne] {
  const zuege = [0, 1, 2].map((i) => sterneAusWurf(stufe, mische(hash(`los:${saat}:${seasonId}:${teamId}:${i}`))));
  return zuege.sort((a, b) => a - b) as [SponsorSterne, SponsorSterne, SponsorSterne];
}

/**
 * Erwarteter Ziel-Hoechstbetrag des Angebots, das ein Team dieser Stufe unterschreibt (in der Regel das mit den meisten Sternen der drei Zuege).
 * Plan der Ziel-Reserve VOR dem Stichtag; am Stichtag zaehlt der wirklich unterschriebene Vertrag.
 */
export function erwartetesLosZielMax(stufe: SponsorSterne, ohneRang = false, zielMaxVon: (sterne: SponsorSterne) => number = (s) => zielMaxFuer(s, ohneRang)): number {
  let vor = 0;
  let kumuliert = 0;
  let erwartet = 0;
  for (const s of STERNE_LISTE) {
    kumuliert += SPONSOR_LOS_CHANCEN[stufe][s - 1]! / 100;
    const bisHier = Math.min(1, kumuliert) ** 3;
    erwartet += (bisHier - vor) * zielMaxVon(s);
    vor = bisHier;
  }
  return r1(erwartet);
}
export const BLICK_LABEL: Record<SponsorBlick, string> = {
  erfolg: "Erfolg",
  werbewert: "Werbewert",
  entwicklung: "Entwicklung",
  soliditaet: "Solidität",
  treue: "Treue",
};
export const STUFE_LABEL: Record<SponsorAngebotsStufe, string> = { sicher: "Sicher", eigen: "Deine Stufe", oben: "Griff nach oben" };
/** Die Kennzeichnung eines AUSGELOSTEN Angebots: seine Sterne gegen die Ruf-Stufe des Teams. */
export function losLabel(sterne: SponsorSterne, rufStufe: SponsorSterne): string {
  const d = sterne - rufStufe;
  return d >= 2 ? "Glückstreffer" : d > 0 ? "Über deiner Stufe" : d === 0 ? "Deine Stufe" : "Unter deiner Stufe";
}

export function r1(x: number): number {
  return Math.round(x * 10) / 10;
}
function aufRaster(x: number, raster: number): number {
  return Math.round(x / raster) * raster;
}
function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}
function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
/** Durchmischer (fmix32) ueber einem Hash-Wert in [0, 1). */
function mische(u: number): number {
  let h = Math.floor(u * 4294967296) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ── Marke ──────────────────────────────────────────────────────────────────────────────────────────

/** Profil einer Dachmarke. Unbekannte Marke (alter Spielstand): fest aus dem Namens-Hash, 3 Sterne. */
export function markenProfilVon(parentId: string | null | undefined): SponsorMarkenProfil {
  const p = parentId ? SPONSOR_MARKEN_STERNE[parentId] : undefined;
  if (p) return p;
  const farben: SponsorFarbe[] = ["pow", "spe", "men", "soc"];
  const h = hash(`marke:${parentId ?? ""}`);
  return { sterne: 3, hausfarbe: farben[Math.floor(h * 4) % 4]!, blick: "treue" };
}

/** Die Vertragsarten einer Marke. Mit `ohneRang` (Stempel `sponsorOhneRang`) nur der Sockel-Vertrag `fest`. 3 Sterne: Leistung plus Fest (Solidität, Treue, Entwicklung) oder Praemie (Erfolg, Werbewert). */
export function artenFuer(sterne: SponsorSterne, blick: SponsorBlick, ohneRang = false): SponsorVertragsart[] {
  if (ohneRang) return ["fest"];
  if (sterne !== 3) return [...SPONSOR_STERNE.stufen[sterne].arten];
  return blick === "erfolg" || blick === "werbewert" ? ["leistung", "praemie"] : ["fest", "leistung"];
}

/** Der Ziel-Typ einer Marke aus ihrem Blick. 1 Stern: kein Ziel. Treue ohne Termin (nicht moeglich ab 2 Sternen) faellt auf Werbegeld. */
export function zielTypFuer(sterne: SponsorSterne, blick: SponsorBlick): SponsorZielTyp | null {
  if (SPONSOR_STERNE.stufen[sterne].zielMax <= 0) return null;
  switch (blick) {
    case "werbewert":
      return "aushaengeschild";
    case "erfolg":
      return "farbplatz";
    case "entwicklung":
      return "entwicklung";
    case "soliditaet":
      return "saisonergebnis";
    case "treue":
      return SPONSOR_STERNE.stufen[sterne].termine > 0 ? "termine" : "werbegeld";
  }
}

/** Der Ziel-Typ unter Vertragsformen: Termine, Werbegeld und Saisonergebnis fallen als Hauptziel weg (Solidität und Treue spielen um den Farbplatz). */
export function vertragsformZielTyp(sterne: SponsorSterne, blick: SponsorBlick): SponsorZielTyp | null {
  if (sterne === 1) return null;
  return blick === "werbewert" ? "aushaengeschild" : blick === "entwicklung" ? "entwicklung" : "farbplatz";
}

export function sternfaktor(sterne: SponsorSterne): number {
  return 1 + SPONSOR_STERNE.stufen[sterne].faktor;
}

export function wagnisFaktor(art: SponsorVertragsart | null | undefined): number {
  return art ? SPONSOR_STERNE.wagnis[art] : 1;
}

/** Treuebonus im Vertragsjahr `jahr`; mit `treueUeberSaisons` zaehlen die Saisons mit der Marke vor der Unterschrift (`treueSaisons`) mit. */
export function treueBonusSterne(profil: Pick<SponsorSterneProfil, "treue" | "treueUeberSaisons">, jahr: number, treueSaisons = 0): number {
  const davor = profil.treueUeberSaisons ? Math.max(0, treueSaisons) : 0;
  return profil.treue[clamp(Math.round(jahr + davor), 1, 3) - 1] ?? 0;
}

/** Das vollstaendige Profil eines Angebots dieser Marke auf einer Angebotsstufe. */
export function sterneProfil(
  parentId: string | null | undefined,
  stufe: SponsorAngebotsStufe,
  warum: string,
  ohneRang = false,
  /** Stempel `sponsorTreue`: neue Treue-Tabelle; in Liga 2 dazu der kleinere Ziel-Hoechstbetrag mit festem Sockel-Zuschlag. */
  treueRegel: { liga2: boolean } | null = null,
  /** Stempel `sponsorVertragsform`: die Form des Angebots; der Zielbetrag kommt dann aus dem Sponsorwert (`profilMitBetraegen`), die Liga-2-Sonderregel entfaellt. */
  form: SponsorVertragsformArt | null = null,
): SponsorSterneProfil {
  const m = markenProfilVon(parentId);
  const s = SPONSOR_STERNE.stufen[m.sterne];
  const liga2 = Boolean(treueRegel?.liga2) && ohneRang && !form;
  return {
    sterne: m.sterne,
    hausfarbe: m.hausfarbe,
    blick: m.blick,
    stufe,
    arten: artenFuer(m.sterne, m.blick, ohneRang),
    laufzeiten: [...s.laufzeiten],
    zielTyp: form ? vertragsformZielTyp(m.sterne, m.blick) : zielTypFuer(m.sterne, m.blick),
    zielMax: liga2 ? SPONSOR_LIGA2.zielMax[m.sterne] : zielMaxFuer(m.sterne, ohneRang),
    ...(liga2 && liga2SockelPlus(m.sterne) > 0 ? { sockelPlus: liga2SockelPlus(m.sterne) } : {}),
    termine: s.termine,
    treue: [...(treueRegel ? SPONSOR_TREUE_NEU[m.sterne] : s.treue)] as [number, number, number],
    ...(treueRegel ? { treueUeberSaisons: true } : {}),
    ...(form ? { form } : {}),
    warum,
  };
}

// ── Ruf ────────────────────────────────────────────────────────────────────────────────────────────

export type RufEingabeSaison1 = { beliebtheit: number; ambition: number };
export type RufEingabeAbSaison2 = { erfolg: number; werbewert: number; beliebtheit: number; ruhm: number; verlaesslichkeit: number };

/** Ruf vor dem Draft (Saison 1): Philosophie samt GM, 0..10 je Achse. Black Panthers: 8,5 / 8,0 -> 84. */
export function rufSaison1(e: RufEingabeSaison1): Omit<SponsorRufStand, "stufe" | "platz"> {
  const g = SPONSOR_STERNE.rufSaison1;
  const teile: SponsorRufStand["teile"] = [
    { key: "beliebtheit", gewicht: g.beliebtheit, wert: r1(clamp(e.beliebtheit, 0, 10) * 10) },
    { key: "ambition", gewicht: g.ambition, wert: r1(clamp(e.ambition, 0, 10) * 10) },
  ];
  return { wert: Math.round(teile.reduce((s, t) => s + t.gewicht * t.wert, 0)), saison1: true, teile };
}

/** Ruf ab Saison 2: jede Groesse 0..100. */
export function rufAbSaison2(e: RufEingabeAbSaison2): Omit<SponsorRufStand, "stufe" | "platz"> {
  const g = SPONSOR_STERNE.rufAbSaison2;
  const teile: SponsorRufStand["teile"] = (["erfolg", "werbewert", "beliebtheit", "ruhm", "verlaesslichkeit"] as const).map((key) => ({
    key,
    gewicht: g[key],
    wert: r1(clamp(e[key], 0, 100)),
  }));
  return { wert: Math.round(teile.reduce((s, t) => s + t.gewicht * t.wert, 0)), saison1: false, teile };
}

/** Wie viele Teams einer Liga mit `n` Teams auf Stufe 5, 4, 3, 2, 1 stehen (16: 2 / 3 / 6 / 3 / 2; groesster Rest). */
export function rufStufenAnzahl(n: number): number[] {
  const roh = SPONSOR_STERNE.rufStufenJe16.map((a) => (a * n) / 16);
  const unten = roh.map((x) => Math.floor(x));
  let fehlt = n - unten.reduce((a, b) => a + b, 0);
  const reste = roh.map((x, i) => ({ i, rest: x - unten[i]! })).sort((a, b) => b.rest - a.rest || Math.abs(a.i - 2) - Math.abs(b.i - 2));
  for (let k = 0; fehlt > 0; k = (k + 1) % reste.length, fehlt -= 1) unten[reste[k]!.i]! += 1;
  return unten;
}

/** Ruf-Stufen je Liga nach dem Platz (Ruf absteigend, Gleichstand nach teamId). */
export function rufStufen(teams: ReadonlyArray<{ teamId: string; liga: number; wert: number }>): Record<string, { stufe: SponsorSterne; platz: number }> {
  const aus: Record<string, { stufe: SponsorSterne; platz: number }> = {};
  for (const liga of new Set(teams.map((t) => t.liga))) {
    const sortiert = teams.filter((t) => t.liga === liga).sort((a, b) => b.wert - a.wert || a.teamId.localeCompare(b.teamId));
    const anzahl = rufStufenAnzahl(sortiert.length);
    let i = 0;
    anzahl.forEach((a, k) => {
      for (let j = 0; j < a && i < sortiert.length; j += 1, i += 1) aus[sortiert[i]!.teamId] = { stufe: (5 - k) as SponsorSterne, platz: i + 1 };
    });
  }
  return aus;
}

/** Die Sterne der drei Angebote ohne Auslosung (Spielstand ohne `sponsorLos`). */
export function angebotsSterne(stufe: SponsorSterne): Record<SponsorAngebotsStufe, SponsorSterne> {
  return { sicher: Math.max(1, stufe - 1) as SponsorSterne, eigen: stufe, oben: Math.min(5, stufe + 1) as SponsorSterne };
}

// ── Rangverteilung (feste Tabelle) ─────────────────────────────────────────────────────────────────

/** P(Endrang <= k | Erwartungsrang e) fuer eine Liga mit n Teams (Tabelle fuer 16, andere Groessen skaliert, e interpoliert). */
export function rangKumuliert(e: number, k: number, n = 16, saison1 = false): number {
  if (k >= n) return 1;
  if (k < 1) return 0;
  const t = saison1 ? RANG_VERTEILUNG_KUMULIERT.saison1 : RANG_VERTEILUNG_KUMULIERT.abSaison2;
  const N = RANG_VERTEILUNG_N;
  const skala = n > 1 ? (N - 1) / (n - 1) : 1;
  const e16 = clamp(1 + (e - 1) * skala, 1, N);
  const k16 = clamp(1 + (k - 1) * skala, 1, N);
  const zeile = (ei: number, kk: number) => {
    const kl = Math.floor(kk);
    const kh = Math.min(N, kl + 1);
    const a = t[ei - 1]![kl - 1]!;
    const b = t[ei - 1]![kh - 1]!;
    return a + (b - a) * (kk - kl);
  };
  const el = Math.floor(e16);
  const eh = Math.min(N, el + 1);
  return zeile(el, k16) + (zeile(eh, k16) - zeile(el, k16)) * (e16 - el);
}

/** P(Endrang = r) fuer r = 1..n. */
export function rangVerteilung(e: number, n = 16, saison1 = false): number[] {
  const aus: number[] = [];
  let vor = 0;
  for (let r = 1; r <= n; r += 1) {
    const c = rangKumuliert(e, r, n, saison1);
    aus.push(Math.max(0, c - vor));
    vor = c;
  }
  return aus;
}

/** Zielrang: der Rang, den der Sponsor realistisch erwartet (Erwartungsrang mit Rueckfall zur Mitte, aus der festen Verteilung). */
export function zielrangVon(e: number, n = 16, saison1 = false): number {
  const p = rangVerteilung(e, n, saison1);
  return clamp(Math.round(p.reduce((s, x, i) => s + x * (i + 1), 0)), 1, n);
}

// ── Konditionen und Auszahlung ─────────────────────────────────────────────────────────────────────

export type SterneKonditionen = {
  grund: number;
  erwartungsrang: number;
  n: number;
  saison1: boolean;
  zielrang: number;
  fest: number;
  jePlatz: number;
  deckel: number;
  sockel: number;
  garantie: number;
  marken: SponsorPraemienMarke[];
};

/** Die Konditionen aller drei Arten fuer Grundbetrag G bei Erwartungsrang e (Vergleich der Arten auf der Seite, Buchung des gewaehlten). */
export function sterneKonditionen(grund: number, erwartungsrang: number, n = 16, saison1 = false): SterneKonditionen {
  const t = SPONSOR_STERNE;
  const G = Math.max(0, grund);
  const p = rangVerteilung(erwartungsrang, n, saison1);
  const zielrang = zielrangVon(erwartungsrang, n, saison1);
  const jePlatz = r1(t.leistungJePlatz * G);
  const platzgeld = (rang: number) => jePlatz * clamp(zielrang - rang, -t.leistungDeckel, t.leistungDeckel);
  const evPlatz = p.reduce((s, x, i) => s + x * platzgeld(i + 1), 0);
  const sockel = r1(G - evPlatz);
  const marken: SponsorPraemienMarke[] = [];
  for (const m of t.praemienMarken) {
    let best = 1;
    let abstand = Infinity;
    for (let k = 1; k <= n; k += 1) {
      const d = Math.abs(rangKumuliert(erwartungsrang, k, n, saison1) - m.zielQuote);
      if (d < abstand - 1e-12) {
        abstand = d;
        best = k;
      }
    }
    const letzte = marken[marken.length - 1] as (SponsorPraemienMarke & { anteil: number }) | undefined;
    if (letzte && best >= letzte.rang) {
      // Am Tabellenrand fallen Marken zusammen (der Favorit kann nicht besser als Meister werden): der Anteil wandert in die letzte Marke.
      letzte.anteil += m.anteil;
      letzte.name = m.name;
    } else {
      marken.push({ name: m.name, rang: best, quote: 0, betrag: 0, anteil: m.anteil } as SponsorPraemienMarke & { anteil: number });
    }
  }
  for (const m of marken as Array<SponsorPraemienMarke & { anteil: number }>) {
    m.quote = Math.round(rangKumuliert(erwartungsrang, m.rang, n, saison1) * 1000) / 1000;
    m.betrag = aufRaster((m.anteil * G) / Math.max(0.01, m.quote), t.markenRaster);
    delete (m as Partial<{ anteil: number }>).anteil;
  }
  return { grund: r1(G), erwartungsrang, n, saison1, zielrang, fest: r1(t.wagnis.fest * G), jePlatz, deckel: t.leistungDeckel, sockel, garantie: r1(t.praemieGarantie * G), marken };
}

/** Auszahlung der Vertragsart (ohne Ziel, Farbe, Treue, Termine) bei Endrang `rang`. */
export function sterneAuszahlung(k: SterneKonditionen, art: SponsorVertragsart, rang: number): number {
  if (art === "fest") return k.fest;
  if (art === "leistung") return r1(k.sockel + k.jePlatz * clamp(k.zielrang - rang, -k.deckel, k.deckel));
  return r1(k.garantie + k.marken.filter((m) => rang <= m.rang).reduce((s, m) => s + m.betrag, 0));
}

/** Der Teil, der sicher kommt (je Spieltag gebucht, vom Vorstand eingeplant): das Minimum ueber alle Endraenge. */
export function sterneGarantie(k: SterneKonditionen, art: SponsorVertragsart): number {
  let min = Infinity;
  for (let r = 1; r <= k.n; r += 1) min = Math.min(min, sterneAuszahlung(k, art, r));
  return r1(min);
}

export function sterneMaximum(k: SterneKonditionen, art: SponsorVertragsart): number {
  let max = -Infinity;
  for (let r = 1; r <= k.n; r += 1) max = Math.max(max, sterneAuszahlung(k, art, r));
  return r1(max);
}

/** Erwartungswert der Art aus der festen Rangverteilung. */
export function sterneErwartung(k: SterneKonditionen, art: SponsorVertragsart): number {
  const p = rangVerteilung(k.erwartungsrang, k.n, k.saison1);
  return r1(p.reduce((s, x, i) => s + x * sterneAuszahlung(k, art, i + 1), 0));
}

/** Auszahlungen bei den gezeigten Endraengen (Balken der Angebotskarte). */
export const STERNE_BALKEN_RAENGE = [1, 2, 4, 8, 12, 16] as const;

/** Ziel-Bonus: Hoechstbetrag x Erfuellung (kein Abzug bei Verfehlen). */
export function zielBonus(zielMax: number, erfuellung: number): number {
  if (!(zielMax > 0)) return 0;
  return r1(zielMax * clamp(erfuellung, 0, 1));
}

/** Erfuellung einer Messgroesse zwischen `nullWert` (0 %) und `ziel` (100 %). */
export function zielErfuellung(wert: number, nullWert: number, ziel: number): number {
  if (!Number.isFinite(wert)) return 0;
  if (Math.abs(ziel - nullWert) < 1e-9) return wert >= ziel ? 1 : 0;
  return clamp((wert - nullWert) / (ziel - nullWert), 0, 1);
}

// ── Farben ─────────────────────────────────────────────────────────────────────────────────────────

export const FARBEN: readonly SponsorFarbe[] = ["pow", "spe", "men", "soc"];

/** Farb-Staerke je Farbe als Liga-Platz (kleiner = besser): w x Philosophie + (1 - w) x Kader. Ohne Kader nur Philosophie. */
export function farbStaerkeMischung(
  philosophie: Record<SponsorFarbe, number>,
  kader: Record<SponsorFarbe, number> | null,
): { rang: Record<SponsorFarbe, number>; gewichtPhilosophie: number } {
  const w = kader ? SPONSOR_STERNE.farbPhilosophie.mitKader : SPONSOR_STERNE.farbPhilosophie.ohneKader;
  const rang = Object.fromEntries(FARBEN.map((f) => [f, Math.round((w * philosophie[f] + (1 - w) * (kader?.[f] ?? philosophie[f])) * 10) / 10])) as Record<
    SponsorFarbe,
    number
  >;
  return { rang, gewichtPhilosophie: w };
}

/** Die Farben eines Teams nach Staerke (bester Platz zuerst; Gleichstand: Philosophie-Wert, dann feste Reihenfolge). */
export function farbenNachStaerke(rang: Record<SponsorFarbe, number>, philosophieWert?: Partial<Record<SponsorFarbe, number>>): SponsorFarbe[] {
  return [...FARBEN].sort((a, b) => rang[a] - rang[b] || (philosophieWert?.[b] ?? 0) - (philosophieWert?.[a] ?? 0) || FARBEN.indexOf(a) - FARBEN.indexOf(b));
}

/** Zweite Farbe der KI: die staerkste Farbe ausser der Hausfarbe. */
export function kiZweiteFarbe(hausfarbe: SponsorFarbe, reihenfolge: readonly SponsorFarbe[]): SponsorFarbe {
  return reihenfolge.find((f) => f !== hausfarbe) ?? FARBEN.find((f) => f !== hausfarbe)!;
}

// ── KI ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Vertragsart der KI nach Risikobereitschaft (0..1, `kreditRisikoBereitschaft`: GM-/Strategie-Bias und Finanzwert), nicht nach Tabellenplatz
 * (Konzept 8): vorsichtig = die sicherste angebotene Art, mutig = die riskanteste, dazwischen Leistung (wenn angeboten).
 */
export function kiVertragsartSterne(arten: readonly SponsorVertragsart[], risiko: number): SponsorVertragsart {
  const reihe: SponsorVertragsart[] = ["fest", "leistung", "praemie"];
  const da = reihe.filter((a) => arten.includes(a));
  if (da.length === 0) return "leistung";
  if (risiko >= 0.58) return da[da.length - 1]!;
  if (risiko <= 0.42) return da[0]!;
  return da.includes("leistung") ? "leistung" : da[0]!;
}

/** Laufzeit der KI: lang bei hohem Finanzwert, kurz bei niedrigem; innerhalb der angebotenen Laufzeiten. */
export function kiLaufzeitSterne(finanzwert: number, laufzeiten: ReadonlyArray<1 | 2 | 3>): 1 | 2 | 3 {
  const wunsch: 1 | 2 | 3 = finanzwert >= 6 ? 3 : finanzwert < 4 ? 1 : 2;
  const sortiert = [...laufzeiten].sort((a, b) => Math.abs(a - wunsch) - Math.abs(b - wunsch) || b - a);
  return sortiert[0] ?? 1;
}

/**
 * Bewertung eines Angebots fuer die KI (und die Empfehlung auf der Seite), in C je Saison:
 *   Geld      (1 - s) x Erwartung + s x Garantie, s = Sicherheitsgewicht aus der Risikobereitschaft (vorsichtig: die Garantie zaehlt)
 *   Ziel      Hoechstbetrag x Plan-Erfuellung, vorsichtige Teams trauen sich weniger zu (0,5 x (0,5 + Risiko))
 *   Treue     mittlerer Treuebonus ueber die Laufzeit, dazu 0,5 C je Saison mit derselben Marke
 *   Termine   kosten Form (ein Spieler -1 am naechsten Spieltag): vorsichtige Teams rechnen sie als Last
 *   Farbe     +1,5 C, wenn die Hausfarbe zu den zwei staerksten Farben gehoert (der Farb-Partner zahlt dort im Mittel mehr)
 */
export function kiAngebotWert(input: {
  erwartung: number;
  garantie: number;
  zielMax: number;
  termine: number;
  treueMittel: number;
  hausfarbePasst: boolean;
  treueSaisons: number;
  risiko: number;
}): number {
  const r = clamp(input.risiko, 0, 1);
  const sicherheit = clamp(1.2 - 2 * r, 0, 1);
  const geld = (1 - sicherheit) * input.erwartung + sicherheit * input.garantie;
  const ziel = SPONSOR_STERNE.zielPlan * (0.5 + r) * input.zielMax;
  const termine = input.termine * (0.5 * SPONSOR_STERNE.terminBetrag - 1.2 * (1 - r));
  return r1(geld + ziel + termine + input.treueMittel + (input.hausfarbePasst ? 1.5 : 0) + 0.5 * Math.min(3, input.treueSaisons));
}

/** Verlaesslichkeit der Vorsaison 0..100 je Team aus dem Stempel der Vorsaison: Quote der zugesagten Sponsorentermine (ohne Termine: neutral 50). */
export function verlaesslichkeitAusStempel(vorher: Pick<SponsorRegelStempel, "termine"> | null | undefined): Record<string, number> {
  const je = new Map<string, { zu: number; alle: number }>();
  for (const t of vorher?.termine ?? []) {
    const e = je.get(t.teamId) ?? { zu: 0, alle: 0 };
    e.alle += 1;
    if (t.status === "zugesagt" || t.status === "truhe") e.zu += 1;
    je.set(t.teamId, e);
  }
  return Object.fromEntries([...je].map(([id, e]) => [id, Math.round((e.alle > 0 ? e.zu / e.alle : 0.5) * 100)]));
}
