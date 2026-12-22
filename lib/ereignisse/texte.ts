/** Anzeige-Texte zu den Folgen. Liest dieselben Folgen, die gebucht werden. */
import type { EreignisFolge } from "@/lib/ereignisse/typen";

export type FolgeMarke = { text: string; ton: "p" | "m" | "n" };

const zahl = (x: number) => Math.abs(x).toLocaleString("de-DE", { maximumFractionDigits: 1 });
const vz = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${zahl(x)}`;

export function folgeMarke(f: EreignisFolge): FolgeMarke {
  switch (f.art) {
    case "kasse":
      return { text: `${f.betrag > 0 ? "−" : "+"}${Math.abs(f.betrag).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C ${f.an}`, ton: f.betrag > 0 ? "m" : "p" };
    case "moral":
      return { text: `${f.wer} Moral ${vz(f.punkte)}${f.grund ? `: ${f.grund}` : ""}`, ton: f.punkte > 0 ? "p" : f.punkte < 0 ? "m" : "n" };
    case "vertrauen":
      return { text: `Vorstand Vertrauen ${vz(f.punkte)}`, ton: f.punkte >= 0 ? "p" : "m" };
    case "fans":
      return { text: `Fans ${vz(f.prozent)} %${f.grund ? `: ${f.grund}` : ""}`, ton: f.prozent >= 0 ? "p" : "m" };
    case "beziehung": {
      const punkte = f.paare[0]?.punkte ?? 0;
      return { text: `${f.wer} Beziehung ${vz(punkte)}`, ton: punkte > 0 ? "p" : "m" };
    }
    case "kapitaen":
      return { text: `${f.wer} wird ${f.rolle === "vize" ? "Vize-Kapitän" : "Kapitän"}`, ton: "n" };
    case "training":
      return { text: `${f.wer} trainieren ${f.modus}`, ton: "n" };
    case "zustand":
      return f.sperren ? { text: `${f.wer}: abgesperrt, ohne Wirkung`, ton: "m" } : { text: `${f.wer}: Zustand ${vz(f.punkte)}`, ton: f.punkte > 0 ? "p" : "m" };
    case "vormerken":
      return { text: `${f.wer} zum Verkauf gemerkt`, ton: "n" };
    case "wette":
      return { text: f.satz, ton: "n" };
    case "zusage":
      return { text: `Zusage: ${f.einsaetze} Einsätze in ${f.spieltage} Spieltagen (gehalten Moral ${vz(f.gehalten)}, gebrochen ${vz(f.gebrochen)})`, ton: "n" };
  }
}

export function folgenMarkenVon(folgen: EreignisFolge[]): FolgeMarke[] {
  return folgen.length ? folgen.map(folgeMarke) : [{ text: "keine Folgen", ton: "n" }];
}
