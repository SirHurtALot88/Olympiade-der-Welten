/**
 * „ZU HABEN“ (27.12., Konzept Transfermarkt 4.10, Doku `docs/regeln/zu-haben.md`): höchstens drei Spieler, die KI-Klubs von sich aus loswerden wollen und die
 * DIESEM Team helfen. Reine Auswahl und Texte; keine zweite Liste und keine zweite Preisrechnung (Liste: `ki-markt-liste.ts`, Preis: `nimmtAb` aus dem Markt).
 */
import { pronomen } from "@/lib/text/pronomen";
import type { TransferlisteGrund } from "@/lib/market/transferliste";

export const ZU_HABEN = {
  /** Höchstens so viele je Marktwoche. */
  hoechstens: 3,
  /** „Schwach“ sind die Disziplinen mit den schlechtesten Liga-Rängen des Teams, so viele zählen. */
  schwaecheDisziplinen: 6,
  /** So viele Ränge muss er in einer davon mindestens heben, sonst lieber keiner als ein beliebiger. */
  mindestSprung: 2,
  /** So viel zählt ein günstiger Preis (Abstand unter Marktwert) gegen gewonnene Ränge. */
  preisGewicht: 10, billigOhneHaken: 0.7,
} as const;

/** Die schwächsten Disziplinen eines Teams nach Liga-Rang (1 = bester); bei Gleichstand zählt die Kennung. */
export function schwacheDisziplinen(raenge: ReadonlyArray<{ disziplinId: string; rang: number }>, anzahl: number = ZU_HABEN.schwaecheDisziplinen): Set<string> {
  return new Set([...raenge].sort((a, b) => b.rang - a.rang || a.disziplinId.localeCompare(b.disziplinId)).slice(0, anzahl).map((r) => r.disziplinId));
}

export type ZuHabenSprung = { disziplinId: string; vorher: number; nachher: number };

export type ZuHabenKandidat = {
  playerId: string;
  preis: number;
  marktwert: number;
  /** Ränge in den schwachen Disziplinen (vorsichtig gerechnet, nur aus dem, was das Team sieht). */
  spruenge: ZuHabenSprung[];
  /** Heute bezahlbar (Kasse, Vorstand, Gehalt, Kaderplatz)? */
  bezahlbar: boolean;
  /** Erst mit dem Erlös eines Angebots bezahlbar, das auf dem Tisch liegt. */
  mitErloes: boolean;
  /** Ein anderer Klub ist sich mit ihm schon einig. */
  weg: boolean;
};

export type ZuHabenWahl = ZuHabenKandidat & { bester: ZuHabenSprung };

/**
 * Die Auswahl: nur wer in einer schwachen Disziplin genug hebt und bezahlbar ist; höchstens EINER darf erst mit einem Angebot bezahlbar sein.
 * Zuerst verschiedene Disziplinen, dann der größte Gewinn. Passt niemand, ist die Liste leer („Diese Runde nichts für dich“).
 */
export function waehleZuHaben(kandidaten: readonly ZuHabenKandidat[]): ZuHabenWahl[] {
  const wertung = (k: ZuHabenWahl) => {
    const gewinn = k.spruenge.reduce((summe, s) => summe + Math.max(0, s.vorher - s.nachher), 0);
    const guenstig = k.marktwert > 0 ? Math.max(0, 1 - k.preis / k.marktwert) : 0;
    return gewinn + guenstig * ZU_HABEN.preisGewicht;
  };
  const passend = kandidaten.flatMap((k): ZuHabenWahl[] => {
    if (!k.bezahlbar && !k.mitErloes) return [];
    const bester = [...k.spruenge].sort((a, b) => b.vorher - b.nachher - (a.vorher - a.nachher) || a.disziplinId.localeCompare(b.disziplinId))[0];
    return bester && bester.vorher - bester.nachher >= ZU_HABEN.mindestSprung ? [{ ...k, bester }] : [];
  });
  passend.sort((a, b) => wertung(b) - wertung(a) || a.preis - b.preis || a.playerId.localeCompare(b.playerId));

  const gewaehlt: ZuHabenWahl[] = [];
  let teure = 0;
  const passtNoch = (k: ZuHabenWahl) => gewaehlt.length < ZU_HABEN.hoechstens && !gewaehlt.includes(k) && (k.bezahlbar || teure === 0);
  const nimm = (k: ZuHabenWahl) => {
    gewaehlt.push(k);
    if (!k.bezahlbar) teure += 1;
  };
  for (const k of passend) if (passtNoch(k) && !gewaehlt.some((g) => g.bester.disziplinId === k.bester.disziplinId)) nimm(k);
  for (const k of passend) if (passtNoch(k)) nimm(k);
  return gewaehlt.sort((a, b) => passend.indexOf(a) - passend.indexOf(b));
}

/** Das kurze Wort auf der Karte. */
export function zuHabenGrundKurz(grund: TransferlisteGrund | null | undefined, sinkt: boolean, gender: string | null = "m"): string {
  const wort: Record<TransferlisteGrund, string> = {
    ueberzaehlig: "Kader voll",
    geld: "Geldnot",
    leistung: `Unzufrieden mit ${pronomen(gender).ihm}`,
    gehalt: "Wollen Gehalt sparen",
    "letztes-jahr": "Letztes Vertragsjahr",
    "hoch-im-kurs": "Steht hoch im Kurs",
    ersatz: "Macht Platz",
    fehlkauf: "Fehlkauf",
    "star-verkauf": "Verlängert nicht",
    notbremse: "Zu teuer geworden",
  };
  if (!grund) return "Steht auf der Liste";
  return sinkt ? `${wort[grund]}, Preis sinkt` : wort[grund];
}

export type ZuHabenFakten = {
  klub: string;
  spieler: string;
  kader: number;
  /** Einsätze dieser Saison und Spieltage, an denen er hätte spielen können; `null` = unbekannt. */
  einsaetze: { gespielt: number; moeglich: number } | null;
  restSaisons: number;
  /** Geschlecht des Spielers für „er/sie“ (ohne Angabe männlich). */
  gender?: string | null;
};

/** Warum der Klub ihn abgibt: nur Tatsachen aus dem Spielstand, nichts Erfundenes. */
export function zuHabenGrundLang(grund: TransferlisteGrund | null | undefined, f: ZuHabenFakten): string {
  const bank = f.einsaetze && f.einsaetze.moeglich > 0 ? `${f.spieler} kam diese Saison auf ${f.einsaetze.gespielt} von ${f.einsaetze.moeglich} Einsätzen.` : "";
  const pr = pronomen(f.gender ?? "m");
  const satz: Record<TransferlisteGrund, string> = {
    ueberzaehlig: `Bei ${f.klub} stehen ${f.kader} Spieler im Kader, einer muss gehen.`,
    geld: `${f.klub} braucht Geld in der Kasse.`,
    leistung: `${f.klub} ist mit ${pr.sein("er")} Leistung nicht zufrieden.`,
    gehalt: `${f.klub} will Gehalt sparen. Für das, was ${pr.er} bringt, ist ${pr.er} dort zu teuer.`,
    "letztes-jahr": `${pr.Sein()} Vertrag läuft nur noch diese Saison, und ${f.klub} plant nicht fest mit ${pr.ihm}.`,
    "hoch-im-kurs": `${pr.Er} steht gerade hoch im Kurs, und ${f.klub} will das nutzen.`,
    ersatz: `${f.klub} will Platz für einen Zugang schaffen.`,
    fehlkauf: `${f.klub} sieht in ${pr.ihm} einen Fehlkauf.`,
    "star-verkauf": `${pr.Er} hat nicht verlängert, und ${f.klub} will jetzt den vollen Preis.`,
    notbremse: `${f.klub} ist zu teuer aufgestellt und gibt ${pr.ihn} lieber ab.`,
  };
  return [grund ? satz[grund] : `${f.klub} hat ${pr.ihn} auf die Liste gesetzt.`, bank].filter(Boolean).join(" ");
}

export type ZuHabenHaken = { titel: string; text: string };

/** Der Haken: ein echter Nachteil aus den Daten, und nur, was das Team wissen kann. Ein Karriereende zählt nie und wird nie angedeutet. */
export function zuHabenHaken(f: {
  /** Vom Scouting aufgedeckte schlechte Wesenszüge. */
  zuege: readonly string[];
  /** Noch verdeckte schlechte Wesenszüge. */
  verdeckt: number;
  verletzt: boolean;
  /** Obergrenze seiner Gehaltsforderung (so weit man sie kennt) und was frei ist (`null` = ohne Deckel). */
  gehaltBis: number | null;
  gehaltFrei: number | null;
  restSaisons: number;
  gender?: string | null;
}): ZuHabenHaken {
  const pr = pronomen(f.gender ?? "m");
  if (f.verletzt) return { titel: "Verletzt", text: `${pr.Er} kann zurzeit nicht eingesetzt werden.` };
  if (f.zuege.length > 0) return { titel: f.zuege[0]!, text: "Diesen Wesenszug hat dein Scout gesehen." };
  if (f.gehaltBis != null && f.gehaltFrei != null && f.gehaltBis > f.gehaltFrei * 0.5) {
    return { titel: `${f.gehaltBis.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C Gehalt`, text: "Viel für deinen Rahmen." };
  }
  if (f.restSaisons <= 1) return { titel: "Wenig Vertrag", text: "Nur noch eine Saison, dann ablösefrei." };
  if (f.verdeckt > 0) return { titel: "unbekannt", text: `Dein Scout kennt ${pr.ihn} noch nicht ganz. Ein Auftrag lohnt sich.` };
  return { titel: "Kein Haken bekannt", text: "Dein Scout hat nichts Auffälliges gefunden." };
}

/** Weit unter Marktwert zeigen wir nur, wenn ein echter Haken dabeisteht („unbekannt“ und „Kein Haken bekannt“ sind keiner). */
export function zuBilligOhneHaken(preis: number, marktwert: number, haken: ZuHabenHaken): boolean {
  if (!(marktwert > 0) || preis >= marktwert * ZU_HABEN.billigOhneHaken) return false;
  return haken.titel === "unbekannt" || haken.titel === "Kein Haken bekannt";
}

/** Der Satz in der Wochenspalte, wenn nichts zu entscheiden ist, links aber Spieler zu haben sind. */
export function zuHabenWochenSatz(anzahl: number): string | null {
  if (anzahl <= 0) return null;
  if (anzahl === 1) return "Du musst nichts entscheiden, aber ein Spieler ist zu haben.";
  return `Du musst nichts entscheiden, aber ${anzahl === 2 ? "zwei" : "drei"} Spieler sind zu haben.`;
}
