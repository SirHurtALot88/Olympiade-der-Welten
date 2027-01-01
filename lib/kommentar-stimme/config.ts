/**
 * Stimmen-Dienst fuer den Arena-Kommentar (31.12., docs/design/kommentar-stimmen-dienst.md).
 * Nur Server. Standard AUS: erst `OLY_KOMMENTAR_STIMME=an` UND ein `FISH_API_KEY` schalten ihn ein.
 */
export const FISH_URL = "https://api.fish.audio/v1/tts";
/** Fest verdrahtet: das Gratis-Modell braucht rund 70 s je Satz und ist laut Fish nur fuer Tests. */
export const FISH_MODELL = "s3-pro";
export const USD_JE_BYTE = 15 / 1_000_000;
export const SAETZE_MAX_ZEICHEN = 220;
export const SAMPLE_RATE = 24000;

export type Sprecher = "gorrak" | "vex" | "kobold";
export type Stimmung = "neutral" | "begeistert" | "wuetend" | "trocken" | "ruhig";

type SprecherRegel = {
  stimme: string;
  tempo: number;
  marken: Record<Stimmung, string>;
  /** Kippt die Stimme ueber diese Grundfrequenz (Hz), wird einmal neu erzeugt, sonst weggelassen. */
  tonhoeheMaxHz: number | null;
  extra: Record<string, number>;
};

const MARKEN: Record<Stimmung, string> = {
  neutral: "",
  begeistert: "(excited)",
  wuetend: "(angry)",
  trocken: "(deadpan)",
  ruhig: "(calm)",
};

export const SPRECHER: Record<Sprecher, SprecherRegel> = {
  gorrak: { stimme: "f389411d1f424002b029075e2d9925a5", tempo: 1.12, marken: MARKEN, tonhoeheMaxHz: null, extra: {} },
  // Vex (Messung 31.12.): "(excited)" klingt dreimal so hoch (bis 420 Hz), normal sind 105-215 Hz.
  vex: { stimme: "d056e4cabd094165b66a1acd65e00cc0", tempo: 1.12, marken: { ...MARKEN, begeistert: "" }, tonhoeheMaxHz: 230, extra: {} },
  // Kobold: kleiner Detektiv fuer Zahlen-Einschuebe; niedrigere Temperatur gegen Stimm-Drift.
  kobold: { stimme: "5989484432f64ef39809c3c0e6ed176a", tempo: 1.0, marken: MARKEN, tonhoeheMaxHz: null, extra: { temperature: 0.6, top_p: 0.7 } },
};

export type StimmeEinstellung = {
  aktiv: boolean;
  schluessel: string;
  tagUsd: number;
  wocheUsd: number;
  speicherMb: number;
};

const zahl = (wert: string | undefined, standard: number) => {
  const n = Number.parseFloat((wert ?? "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : standard;
};

export function stimmeEinstellung(env: NodeJS.ProcessEnv = process.env): StimmeEinstellung {
  const schluessel = env.FISH_API_KEY?.trim() ?? "";
  return {
    aktiv: env.OLY_KOMMENTAR_STIMME?.trim().toLowerCase() === "an" && schluessel.length > 0,
    schluessel,
    tagUsd: zahl(env.OLY_KOMMENTAR_STIMME_TAG_USD, 0.4),
    wocheUsd: zahl(env.OLY_KOMMENTAR_STIMME_WOCHE_USD, 2),
    speicherMb: zahl(env.OLY_KOMMENTAR_STIMME_CACHE_MB, 200),
  };
}
