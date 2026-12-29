/**
 * Texte zum unsicheren Potenzial (29.12.): Tendenz beim letzten Saisonwechsel, ein Scout-Satz je Grund, Hinweis je Klarheit.
 * Reine Funktion; bekommt nur, was die Akte zeigen darf.
 */
import type { PlayerPotentialRecord, PotenzialGrund } from "@/lib/data/olyDataTypes";

// Kurz halten: die Potenzial-Tafel hat bei 1920×1080 nur Platz für etwa eine Zeile je Satz.
const SATZ: Record<PotenzialGrund, string> = {
  leistung_stark: "Starke Leistungen überzeugen.",
  leistung_schwach: "Schwache Leistungen wecken Zweifel.",
  einsaetze_viele: "Viel Spielzeit hat gutgetan.",
  einsaetze_wenige: "Zu wenig Spielzeit bremst.",
  verletzung: "Die Verletzung hat Spuren hinterlassen.",
  einstellung_gut: "Gute Einstellung zahlt sich aus.",
  einstellung_schwach: "Die Einstellung macht Sorgen.",
  ueberschaetzt: "Die Scouts lagen anfangs zu hoch.",
  unterschaetzt: "Die Scouts lagen anfangs zu tief.",
  kein_klarer_grund: "Kein klarer Grund erkennbar.",
};

const HINWEIS: Record<NonNullable<PlayerPotentialRecord["potenzialKlarheit"]>, string> = {
  klar: "Klares Bild, kaum Überraschungen.",
  normal: "Noch in beide Richtungen offen.",
  wundertuete: "Wundertüte: Ausgang sehr offen.",
};

/** Dieselben Hinweise dort, wo keine Überschrift „Potenzial“ darüber steht (Kurzprofil, Verhandlungstisch). */
const HINWEIS_MIT_BEZUG: typeof HINWEIS = {
  klar: "Potenzial: klares Bild, kaum Überraschungen.",
  normal: "Potenzial: noch in beide Richtungen offen.",
  wundertuete: "Potenzial: Wundertüte, Ausgang sehr offen.",
};

export type PotenzialTendenzText = {
  tendenz: { richtung: "hoch" | "runter" | "gleich"; text: string; satz: string } | null;
  hinweis: string | null;
};

export function potenzialTendenzText(input: {
  /** Veränderung der Schätzung auf der angezeigten Skala; `null` = noch kein Saisonwechsel. */
  delta: number | null;
  grund: PotenzialGrund | null;
  klarheit: PlayerPotentialRecord["potenzialKlarheit"] | null;
  /** Fremde im Nebel: Richtung ja, Zahl nein. */
  ohneZahl?: boolean;
  /** Jeder Satz nennt „Potenzial“ selbst. */
  mitBezug?: boolean;
}): PotenzialTendenzText {
  const hinweis = input.klarheit ? (input.mitBezug ? HINWEIS_MIT_BEZUG : HINWEIS)[input.klarheit] : null;
  if (input.delta == null || !input.grund) return { tendenz: null, hinweis };
  const d = Math.round(input.delta);
  const richtung = d > 0 ? "hoch" : d < 0 ? "runter" : "gleich";
  const wort = richtung === "hoch" ? "▲ Nach oben" : richtung === "runter" ? "▼ Nach unten" : "● Gleich geblieben";
  const zahl = d === 0 || input.ohneZahl ? "" : ` (${d > 0 ? "+" : "−"}${Math.abs(d)})`;
  return { tendenz: { richtung, text: `${input.mitBezug ? "Potenzial: " : ""}${wort}${zahl}`, satz: SATZ[input.grund] }, hinweis };
}
