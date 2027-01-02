/**
 * WOCHEN OHNE SPIEL (Gesamtkonzept Etappe 1, Pakete P4 bis P6): die reinen Teile, die Preseason, Winterpause und Postseason gemeinsam
 * haben (Mockups saison-26-12 und saisonwochen-26-12): Wochenstreifen, Kopfzeile, der eine „Weiter“-Knopf und die Zeilen der Mitspieler.
 */
import { MARKT_RUNDEN_ZIEL } from "@/lib/foundation/saison-woche/markt-runden";
import type { KalenderHaltMensch, KalenderHaltStand } from "@/lib/season/kalender-halt";
import type { KalenderWoche, KalenderWocheArt, Saisonkalender } from "@/lib/season/saison-kalender";

export type WochenHaltArt = Exclude<KalenderWocheArt, "spieltag">;

/** Schlüssel einer Wochenseite, z. B. `preseason-2`. */
export type WochenSeitenId = `${WochenHaltArt}-${1 | 2 | 3}`;

export const WOCHEN_PHASE_NAME: Record<WochenHaltArt, string> = {
  preseason: "Preseason",
  winterpause: "Winterpause",
  postseason: "Postseason",
};

/** Name und Unterzeile jeder Woche ohne Spiel. Der Kalender der Startseite nennt dieselben Namen. */
export const WOCHEN_TITEL: Record<WochenHaltArt, readonly (readonly [titel: string, unter: string])[]> = {
  preseason: [
    ["Vorstand und Sponsor", "Was er von dir will, wer bezahlt"],
    ["Der große Markt", "Kaufen, verkaufen, verhandeln"],
    ["Der Kader steht", "Kapitän, Dauerkarten, Training. Dann schließt das Fenster"],
  ],
  winterpause: [
    ["Anbieten", "Preise nennen, Gebote abgeben"],
    ["Verhandeln", "Die Klubs antworten"],
    ["Letztes Wort", "Dann schließt das Fenster"],
  ],
  postseason: [
    ["Aufstiegsspiele", "Wer spielt nächste Saison wo"],
    ["Der große Abend", "Tabelle, Ehrungen, deine drei Momente"],
    ["Abschiede", "Karriereenden und Verträge"],
  ],
};

export function wochenSeitenId(woche: Pick<KalenderWoche, "art" | "imBlock">): WochenSeitenId | null {
  if (woche.art === "spieltag" || woche.imBlock < 1 || woche.imBlock > 3) return null;
  return `${woche.art}-${woche.imBlock as 1 | 2 | 3}`;
}

export type WochenStreifenFeld = { nr: number; titel: string; unter: string; stand: "erledigt" | "jetzt" | "kommt" };

/** Die drei Kacheln über der Seite. `ergebnisse` ersetzt bei erledigten Wochen die Beschreibung durch das, was passiert ist. */
export function wochenStreifen(art: WochenHaltArt, imBlock: number, ergebnisse: Partial<Record<number, string>> = {}): WochenStreifenFeld[] {
  return WOCHEN_TITEL[art].map(([titel, unter], index) => {
    const nr = index + 1;
    const stand = nr < imBlock ? "erledigt" : nr === imBlock ? "jetzt" : "kommt";
    return { nr, titel, unter: stand === "erledigt" ? ergebnisse[nr] ?? unter : unter, stand };
  });
}

export type WochenKopfDaten = { klein: string; gross: string; striche: string[]; group: string; view: string };

/** Kopfzeile einer Spieltag-Woche: „Saison 1 · Spieltag 9“, „Woche 12 / 29“. */
export function kalenderKopfDaten(kalender: Saisonkalender, saisonNr: number): Pick<WochenKopfDaten, "klein" | "gross" | "striche"> {
  const woche = kalender.aktuell;
  return {
    klein: `Saison ${saisonNr} · Spieltag ${woche.spieltag}`,
    gross: `Woche ${woche.nr} / ${kalender.wochen.length}`,
    striche: kalender.wochen.map(
      (w) => `${w.art === "spieltag" ? "" : "is-pause "}${w.nr < woche.nr ? "is-gespielt" : w.nr === woche.nr ? "is-jetzt" : ""}`,
    ),
  };
}

/** Was die eine Kopfzeile der App während einer Woche ohne Spiel trägt (Muster „Die Besten“). */
export function wochenKopfDaten(kalender: Saisonkalender, saisonNr: number): WochenKopfDaten | null {
  const woche = kalender.aktuell;
  if (woche.art === "spieltag") return null;
  const phase = WOCHEN_PHASE_NAME[woche.art];
  return {
    klein: `Saison ${saisonNr} · ${phase}, Woche ${woche.imBlock}`,
    gross: `Woche ${woche.nr} / ${kalender.wochen.length}`,
    striche: kalender.wochen.map(
      (w) => `${w.art === "spieltag" ? "" : "is-pause "}${w.nr < woche.nr ? "is-gespielt" : w.nr === woche.nr ? "is-jetzt" : ""}`,
    ),
    group: woche.art === "preseason" ? `Vor Saison ${saisonNr}` : woche.art === "postseason" ? `Nach Saison ${saisonNr}` : `Saison ${saisonNr}`,
    view: phase,
  };
}

export type WochenAufgabe = {
  id: string;
  titel: string;
  hinweis: string;
  /** `offen`: erst entscheiden, dann „Fertig“. `frei`: darf man, muss man nicht. */
  stand: "offen" | "frei" | "erledigt";
  /** Kurzname für den Knopf oben (die Kopfzeile schreibt selbst „Weiter“ davor); ohne Angabe der Titel. */
  kurz?: string;
  /** Beschriftung unten in der Spalte, solange diese Aufgabe offen ist (sagt, wohin „Weiter“ springt); ohne Angabe „Weiter“. */
  knopf?: string;
  /** Zeile unter dem Knopf oben, solange diese Aufgabe offen ist; ohne Angabe „Bereit zum Weiter“. */
  status?: string;
  /** Springt zur Entscheidung. */
  oeffnen?: () => void;
};

export type WochenKnopf = {
  art: "weiter" | "fertig" | "warten" | "gesperrt";
  /** Beschriftung unten in der rechten Spalte. */
  label: string;
  /** Beschriftung oben in der Kopfzeile. */
  kopfLabel: string;
  /** Nur bei `weiter`: die erste offene Aufgabe. */
  aufgabe: WochenAufgabe | null;
};

const meinMensch = (halt: KalenderHaltStand, teamId: string) => halt.menschen.find((m) => m.teamIds.includes(teamId)) ?? null;

/** Der eine Knopf der Woche: erst zur ersten offenen Entscheidung, dann „Fertig“, danach warten (mit Rücknahme). */
export function wochenKnopf(halt: KalenderHaltStand, teamId: string, aufgaben: readonly WochenAufgabe[]): WochenKnopf {
  // Die Kopfzeile schreibt selbst „Weiter“ davor: `kopfLabel` ist nur, was danach kommt.
  let danach = halt.woche.imBlock < 3 ? `zu Woche ${halt.woche.imBlock + 1}` : halt.woche.art === "preseason" ? "zu Spieltag 1" : halt.woche.art === "winterpause" ? "zur Rückrunde" : "in die neue Saison";
  let fertig = `Fertig mit Woche ${halt.woche.imBlock}`;
  // MARKTRUNDEN: der Knopf sagt, wohin es geht (nächste Runde, nach der dritten die nächste Woche).
  if (halt.marktRunde != null) {
    danach = MARKT_RUNDEN_ZIEL[halt.marktRunde - 1] ?? danach;
    fertig = `${danach.charAt(0).toUpperCase()}${danach.slice(1)}`;
  }
  if (halt.gesperrt === "draft") return { art: "gesperrt", label: "Erst der Draft", kopfLabel: "nach dem Draft", aufgabe: null };
  if (meinMensch(halt, teamId)?.status === "fertig") {
    return { art: "warten", label: "Doch noch nicht fertig", kopfLabel: `erst ${namen(halt.wartetAuf)}`, aufgabe: null };
  }
  const offen = aufgaben.find((a) => a.stand === "offen") ?? null;
  if (offen) return { art: "weiter", label: offen.knopf ?? "Weiter", kopfLabel: kopfText(offen), aufgabe: offen };
  return { art: "fertig", label: fertig, kopfLabel: danach, aufgabe: null };
}

/** „Weiter · Tempest“ sagt nichts: wo der Kurzname ein Spieler ist, steht davor, worum es geht. */
function kopfText(aufgabe: WochenAufgabe): string {
  const kurz = aufgabe.kurz ?? aufgabe.titel;
  if (aufgabe.id === "markt" && kurz !== "Markt") return `Entscheidung zu ${kurz}`;
  if (aufgabe.id.startsWith("vertrag")) return `Vertrag mit ${kurz}`;
  return kurz;
}

const namen = (liste: readonly string[]) =>
  liste.length === 0 ? "die anderen" : liste.length === 1 ? liste[0]! : `${liste.slice(0, -1).join(", ")} und ${liste[liste.length - 1]}`;

export type WochenMitspieler = {
  id: string;
  teamId: string;
  status: KalenderHaltMensch["status"];
  titel: string;
  text: string;
};

/** Je weiterem Menschen eine Zeile, Namen aus Raum bzw. Spielstand. Allein leer. */
export function wochenMitspieler(halt: KalenderHaltStand, teamId: string): WochenMitspieler[] {
  const ich = meinMensch(halt, teamId);
  return halt.menschen
    .filter((m) => m !== ich)
    .map((m) => {
      const basis = { id: m.id, teamId: m.teamIds[0]!, status: m.status };
      if (m.status === "delegiert") return { ...basis, titel: `${m.name} lässt die KI machen`, text: "Auf diese Woche wird nicht gewartet." };
      if (m.status === "fertig") {
        return { ...basis, titel: `${m.name} ist fertig`, text: ich?.status === "fertig" ? "Es geht gleich weiter." : "Es geht weiter, sobald du es auch bist." };
      }
      return {
        ...basis,
        titel: m.offline ? `${m.name} ist gerade nicht da` : `${m.name} ist noch dabei`,
        text: ich?.status === "fertig" ? `Es geht weiter, wenn ${m.name} fertig ist.` : "Ihr geht zusammen weiter.",
      };
    });
}
