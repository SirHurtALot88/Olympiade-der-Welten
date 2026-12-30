/**
 * Texte zum unsicheren Potenzial (29.12.): Tendenz beim letzten Saisonwechsel, ein Scout-Satz je Grund, Hinweis je Klarheit.
 * Reine Funktion; bekommt nur, was die Akte zeigen darf.
 */
import type { PlayerPotentialRecord, PotenzialBereiche, PotenzialGrund } from "@/lib/data/olyDataTypes";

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

/** Ab so vielen Deckenpunkten ist ein Bereich der Rede wert. */
const BEREICH_AB = 2;

/** „MEN fällt ab, POW hält.“ aus der Bewegung der Schätzung je Bereich; `null`, wenn nichts heraussticht. Ohne Zahlen. */
export function bereichSatz(bereiche: PotenzialBereiche | null | undefined): string | null {
  if (!bereiche) return null;
  const alle = (Object.entries(bereiche) as Array<[string, number]>).map(([b, w]) => ({ name: b.toUpperCase(), w }));
  const groesste = Math.max(...alle.map((e) => Math.abs(e.w)));
  const deutlich = alle.filter((e) => Math.abs(e.w) >= Math.max(BEREICH_AB, groesste / 2));
  const runter = deutlich.filter((e) => e.w < 0).map((e) => e.name);
  const hoch = deutlich.filter((e) => e.w > 0).map((e) => e.name);
  // Alle vier in dieselbe Richtung: die Gesamt-Tendenz sagt es schon.
  if (deutlich.length === 0 || runter.length === 4 || hoch.length === 4) return null;
  const teile: string[] = [];
  if (runter.length) teile.push(`${runter.join(", ")} ${runter.length > 1 ? "fallen" : "fällt"} ab`);
  if (hoch.length) teile.push(`${hoch.join(", ")} ${hoch.length > 1 ? "legen" : "legt"} zu`);
  const ruhig = [...alle].sort((a, b) => Math.abs(a.w) - Math.abs(b.w))[0]!;
  if (teile.length === 1 && Math.abs(ruhig.w) < 1) teile.push(`${ruhig.name} hält`);
  return `${teile.join(", ")}.`;
}

export type PotenzialTendenzText = {
  tendenz: { richtung: "hoch" | "runter" | "gleich"; text: string; satz: string; bereich: string | null } | null;
  hinweis: string | null;
};

export function potenzialTendenzText(input: {
  /** Veränderung der Schätzung auf der angezeigten Skala; `null` = noch kein Saisonwechsel. */
  delta: number | null;
  grund: PotenzialGrund | null;
  klarheit: PlayerPotentialRecord["potenzialKlarheit"] | null;
  /** Bewegung der Schätz-Decken je Bereich beim letzten Saisonwechsel. */
  bereiche?: PotenzialBereiche | null;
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
  return { tendenz: { richtung, text: `${input.mitBezug ? "Potenzial: " : ""}${wort}${zahl}`, satz: SATZ[input.grund], bereich: bereichSatz(input.bereiche) }, hinweis };
}
