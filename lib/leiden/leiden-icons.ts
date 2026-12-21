/**
 * Symbole der 14 Langzeit-Leiden (Konzept `docs/regeln/spieler-leiden.md`, Abschnitt 3).
 * Gleicher Stil wie `BcIcon`: 24er-Raster, Strichstärke 2 (kommt vom Aufrufer), runde Enden, `currentColor`.
 * Nur Zeichnung, keine Spiel-Logik. Die Teile sind Daten, damit Komponente und Übersichts-Skript dieselbe Quelle lesen.
 */
export type LeidenIconTeil =
  | { t: "pfad"; d: string }
  | { t: "kreis"; cx: number; cy: number; r: number; strich?: string };

export type LeidenId =
  | "chronische-schmerzen" | "auszehrung" | "kreislaufschwaeche"
  | "grobmotorik" | "feinmotorik" | "sehschwaeche" | "gleichgewicht"
  | "depression" | "angststoerung" | "ptbs" | "konzentrationsnebel"
  | "abschottung" | "sucht" | "heimweh";

const p = (d: string): LeidenIconTeil => ({ t: "pfad", d });

export const LEIDEN_ICONS: Record<LeidenId, readonly LeidenIconTeil[]> = {
  // Power
  "chronische-schmerzen": [
    p("M6 3l5 9-4 9"),
    { t: "kreis", cx: 11, cy: 12, r: 2 },
    p("M18 4.5l-2.5 5.5h4L17 16.5"),
  ],
  auszehrung: [p("M2.5 7h16a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-16A1.5 1.5 0 0 1 1 15.5v-7A1.5 1.5 0 0 1 2.5 7z"), p("M22.5 10.5v3"), p("M4.5 10.5v3")],
  kreislaufschwaeche: [
    p("M12 20.5S3.5 15.8 3.5 9.8A4.6 4.6 0 0 1 12 7.4a4.6 4.6 0 0 1 8.5 2.4c0 6-8.5 10.7-8.5 10.7z"),
    p("M7 12.5h2.5l1.5-3 2 5 1.5-2H17"),
  ],
  // Speed
  grobmotorik: [p("M12 3v18"), p("M7.5 6.5c-2 2-2 4 0 5.5s2 3.5 0 5.5"), p("M16.5 6.5c2 2 2 4 0 5.5s-2 3.5 0 5.5")],
  feinmotorik: [p("M15.5 3.5l5 5-10.5 10.5-5.5.5.5-5.5z"), p("M3 22c1.5-2 3 2 4.5 0s3 2 4.5 0 3 2 4.5 0 3 2 4.5 0")],
  sehschwaeche: [p("M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"), { t: "kreis", cx: 12, cy: 12, r: 3 }, p("M4 4l16 16")],
  gleichgewicht: [p("M12 12a2 2 0 0 1 4 0 4 4 0 0 1-8 0 6 6 0 0 1 12 0 8 8 0 0 1-16 0")],
  // Mental
  depression: [
    p("M7 8.5a3 3 0 0 1 .5-5.9 4 4 0 0 1 7.7 1A2.5 2.5 0 0 1 15.5 8.5z"),
    { t: "kreis", cx: 13, cy: 13.5, r: 2.5 },
    p("M5.5 22c0-3 2.7-5 6.5-5s6.5 2 6.5 5"),
  ],
  angststoerung: [{ t: "kreis", cx: 12, cy: 12, r: 6 }, p("M12 9v3.5"), p("M12 15.2v.1"), p("M4.5 8c-1 2.5-1 5.5 0 8"), p("M19.5 8c1 2.5 1 5.5 0 8")],
  ptbs: [{ t: "kreis", cx: 12, cy: 12, r: 9 }, p("M13.5 3.2l-3 6 4 2.3-3.5 4.5 2.5 4.8")],
  konzentrationsnebel: [{ t: "kreis", cx: 15, cy: 8, r: 3.5 }, p("M3 13.5h13"), p("M7 17.5h14"), p("M3 21.5h9")],
  // Social
  abschottung: [{ t: "kreis", cx: 12, cy: 12, r: 9.5, strich: "5 5" }, { t: "kreis", cx: 12, cy: 9.8, r: 2.4 }, p("M7.6 17c.4-2.6 2.2-4 4.4-4s4 1.4 4.4 4")],
  sucht: [p("M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"), p("M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1")],
  heimweh: [p("M3 11.5L12 4l9 7.5"), p("M5.5 10v10h13V10"), p("M10 20v-5.5h4V20")],
};
