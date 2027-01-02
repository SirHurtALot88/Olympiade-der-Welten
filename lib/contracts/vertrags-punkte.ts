/**
 * VERTRAGSPUNKTE: die EINE Liste dessen, was an einem Verhandlungstisch mit dem Spieler vereinbart werden kann (Chris 24.12.,
 * Doku `docs/regeln/vertrags-punkte.md`). Kauf, Draft, Verlaengerung und Vertragslose bieten dieselben Punkte an; was ein Weg nicht
 * hat, steht mit Grund in `VERTRAGS_WEGE`. `tests/vertrags-punkte-wege.test.ts` prueft alle vier Wege gegen diese Liste.
 *
 * Nur Typen und reine Helfer, ohne Spielstand: der Browser darf das Modul laden.
 */
import type { KaderRolle } from "@/lib/data/olyDataTypes";
import { istKaderRolle } from "@/lib/market/kaderrolle";
import { ausstiegVielfachesBegrenzen, AUSSTIEG } from "@/lib/market/klauseln";
import { lesePraemienWahl, praemienKennung, type PraemienWahl } from "@/lib/contracts/einsatz-praemie";
import { leseErfolgsBoni, type ErfolgsAnsicht, type ErfolgsBonus } from "@/lib/contracts/erfolgsgehalt";

export const VERTRAGS_PUNKTE = ["gehalt", "laufzeit", "vertragsform", "werbeklausel", "handgeld", "rolle", "ausstiegsklausel", "einsatzpraemie"] as const;
export type VertragsPunkt = (typeof VERTRAGS_PUNKTE)[number];

export type VertragsWeg = "draft" | "kauf" | "verlaengerung" | "vertragslos";

/** Was ein Weg NICHT anbietet, mit dem Grund. Alles andere aus `VERTRAGS_PUNKTE` muss er anbieten. */
export const VERTRAGS_WEGE: Record<VertragsWeg, { ohne: Partial<Record<VertragsPunkt, string>> }> = {
  draft: { ohne: {} },
  kauf: {
    ohne: {
      werbeklausel: "am Spielergespräch nicht wählbar (Werbung läuft in neuen Spielen teamweit)",
      handgeld: "bei einem Wechsel mit Ablöse gibt es kein Handgeld",
    },
  },
  verlaengerung: { ohne: { handgeld: "bei einer Verlängerung gibt es kein Handgeld" } },
  vertragslos: { ohne: {} },
};

/** Was der Mensch ueber Gehalt, Laufzeit und Form hinaus zusagt. `ausstiegVielfaches`: `null` = keine Ausstiegsklausel. */
export type VertragsPunkteWahl = {
  rolle: KaderRolle | null;
  ausstiegVielfaches: number | null;
  einsatzPraemie: boolean;
  /** Frei gewählte Prämie (nur Stempel `angebotsRegel`); fehlt = Standard je Einsatz. */
  praemie?: PraemienWahl;
  /** Erfolgsgehalt: Boni nach Endplatz (hoechstens drei). */
  erfolg?: ErfolgsBonus[];
};

export type VertragsRollenOption = {
  key: KaderRolle;
  name: string;
  satz: string;
  einsaetze: number;
  /** Was die Rolle an seiner Forderung aendert, in Prozent (0 bei der erwarteten). */
  prozent: number;
};

/** Was der Tisch zeigt (vom Server gerechnet, gezeigt = gebucht). */
export type VertragsPunkteAnsicht = {
  kennung: string;
  wahl: VertragsPunkteWahl;
  rolle: {
    erwartet: KaderRolle;
    /** Auch „keine Zusage“ ist waehlbar (Spielstaende, in denen er von sich aus keine Rolle verlangt). */
    offen?: boolean;
    optionen: VertragsRollenOption[];
    /** Schon versprochene Rollen im eigenen Kader (ohne diesen Spieler). */
    versprochen: { star: number; schluessel: number; stamm: number };
  } | null;
  ausstieg: {
    /** Er verlangt sie selbst: ohne sie fordert er mehr. */
    gefordert: boolean;
    basis: number;
    wunsch: number;
    min: number;
    max: number;
    schritt: number;
    /** Gehaltsfolge in Prozent: mit der gewaehlten Hoehe bzw. ohne Klausel. */
    prozentMit: number;
    prozentOhne: number;
  } | null;
  praemie: {
    gefordert: boolean;
    einsaetze: number;
    prozentMit: number;
    prozentOhne: number;
    /** Betrag je Einsatz beim gebotenen Gehalt (setzt die Vorschau). */
    jeEinsatz?: number;
    /** Das gebotene Saisongehalt, zu dem `jeEinsatz` gehört (für Ersparnis gegen Kosten). */
    gehalt?: number;
    /** Stempel `angebotsRegel`: `einsaetze` sind die garantierten Einsätze je Saison der gewählten Rolle. */
    neu?: boolean;
    /** Nur mit `neu`: Bezugsgehalt und Spieltage für die freie Wahl (`einsatz-praemie.ts`). */
    bezug?: number;
    spieltage?: number;
    laufzeit?: number;
  } | null;
  erfolg?: ErfolgsAnsicht | null;
  /** Gehaltsfaktor von Rolle und Klauseln (1 = wie ohne), ohne Erfolgsgehalt; zusammen siehe `gesamtPunkteFaktor`. */
  faktor: number;
  /** Untergrenze des Faktors (Stempel `angebotsRegel`: die Prämie darf mehr nachlassen). */
  faktorMin?: number;
};

/** Der Faktor auf seine Forderung: Rolle/Klauseln in ihren Grenzen, mal Erfolgsgehalt. */
export function gesamtPunkteFaktor(ansicht: VertragsPunkteAnsicht | null | undefined): number {
  return Math.min(1.6, Math.max(ansicht?.faktorMin ?? 0.85, ansicht?.faktor ?? 1)) * (ansicht?.erfolg?.faktor ?? 1);
}

/** Gleiche Zusagen = gleiche Kennung. Aendert sie sich, beginnt die Verhandlung sachlich neu (kein „Rückzieher“). */
export function vertragsKennung(wahl: VertragsPunkteWahl): string {
  return `${wahl.rolle ?? "-"}|${wahl.ausstiegVielfaches ?? "-"}|${wahl.einsatzPraemie ? 1 : 0}${wahl.einsatzPraemie ? praemienKennung(wahl.praemie) : ""}${wahl.erfolg?.length ? `|${wahl.erfolg.map((b) => `${b.ziel}:${b.betrag}`).join(",")}` : ""}`;
}

/**
 * Eingabe aus dem Netz pruefen (Server). `undefined`: keine Angabe (der Tisch nimmt seine Forderung). Alles Unbekannte faellt weg,
 * die Hoehe der Klausel wird auf das Raster und in die Grenzen gebracht.
 */
export function leseVertragsPunkteWahl(roh: unknown): VertragsPunkteWahl | undefined {
  if (!roh || typeof roh !== "object") return undefined;
  const w = roh as Record<string, unknown>;
  const v = typeof w.ausstiegVielfaches === "number" && Number.isFinite(w.ausstiegVielfaches) ? w.ausstiegVielfaches : null;
  return {
    rolle: istKaderRolle(w.rolle) ? w.rolle : null,
    ausstiegVielfaches: v == null ? null : ausstiegVielfachesBegrenzen(v, AUSSTIEG.vielfachesMin),
    einsatzPraemie: w.einsatzPraemie === true,
    ...(w.einsatzPraemie === true && lesePraemienWahl(w.praemie) ? { praemie: lesePraemienWahl(w.praemie)! } : {}),
    ...(w.erfolg !== undefined ? { erfolg: leseErfolgsBoni(w.erfolg) } : {}),
  };
}
