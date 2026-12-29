/**
 * KADER-AUSBLICK (29.12., Doku `docs/regeln/kader-ersatz.md`): wer kann in den nächsten zwei Saisons gehen, wie viel Wert hängt daran und wie hoch ist
 * das Alters-Risiko, gemessen am Volk. EINE Rechnung für die KI (Ersatz planen, Stempel `kaderErsatz`) und für den Kader-Ausblick der Menschen.
 * Rein und nur lesend, darf in den Browser. NEBEL: liest nie das verdeckte Karriereende-Alter, nur das Alter und das Volk.
 */
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";

export const KADER_AUSBLICK = {
  /** So viele Saisons voraus (1 = laufende, 2 = die nächste). */
  SAISONEN: 2,
  /** Ab diesem Alter (nach Volk verschoben) „mittel“ bzw. „hoch“. */
  RISIKO_MITTEL_AB: 31,
  RISIKO_HOCH_AB: 34,
  /** Ersatz kostet grob diesen Anteil vom Marktwert des Abgangs (Ablöse plus Handgeld). */
  ERSATZ_ANTEIL: 0.5,
  /** Nur die so vielen Wertvollsten brauchen einen Ersatz; der Rest ist Ergänzung. */
  ERSATZ_BIS_RANG: 12,
} as const;

export type AltersStufe = "niedrig" | "mittel" | "hoch";

export type KaderAusblickZeile = {
  playerId: string;
  /** 1 = höchster Marktwert im Kader. */
  rang: number;
  marktwert: number;
  alter: number | null;
  /** In wie vielen Saisons der Vertrag endet (1 = mit dieser Saison), `null` = läuft länger als `SAISONEN`. */
  vertragEndetIn: number | null;
  altersRisiko: AltersStufe;
  /** Dieselbe Stufe ein Jahr weiter: wer nächste Saison „hoch“ wird. */
  altersRisikoNaechste: AltersStufe;
  /** Warum er auf der Liste steht. */
  grund: "vertrag" | "alter" | "beides";
};

export type KaderAusblick = {
  zeilen: KaderAusblickZeile[];
  /** Marktwert aller Zeilen. */
  wertGefaehrdet: number;
  kaderWert: number;
  /** Geld, das für den Ersatz bereitliegen sollte. */
  ersatzBedarf: number;
};

/** Alters-Risiko relativ zum Volk: ein Elf darf älter sein als ein Ork. */
export function altersStufe(alter: number | null, volkStart: number): AltersStufe {
  if (alter == null) return "niedrig";
  const wirksam = alter - volkStart;
  return wirksam >= KADER_AUSBLICK.RISIKO_HOCH_AB ? "hoch" : wirksam >= KADER_AUSBLICK.RISIKO_MITTEL_AB ? "mittel" : "niedrig";
}

export function kaderAusblick(gameState: GameState, teamId: string): KaderAusblick {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => ({ eintrag: r, marktwert: marktwertFuer(gameState, spieler.get(r.playerId)) }))
    .sort((a, b) => b.marktwert - a.marktwert || (a.eintrag.playerId < b.eintrag.playerId ? -1 : 1));
  const zeilen: KaderAusblickZeile[] = [];
  let ersatzBedarf = 0;
  kader.forEach(({ eintrag, marktwert }, index) => {
    const rest = Math.max(0, Math.round(eintrag.contractLength ?? 0));
    const vertragEndetIn = rest <= KADER_AUSBLICK.SAISONEN ? Math.max(1, rest) : null;
    const alter = alterVonSpieler(gameState, eintrag.playerId);
    const volkStart = volkWerteFuer(gameState, eintrag.playerId).start;
    const altersRisiko = altersStufe(alter, volkStart);
    const altersRisikoNaechste = altersStufe(alter == null ? null : alter + 1, volkStart);
    if (vertragEndetIn == null && altersRisikoNaechste !== "hoch") return;
    const rang = index + 1;
    zeilen.push({ playerId: eintrag.playerId, rang, marktwert, alter, vertragEndetIn, altersRisiko, altersRisikoNaechste, grund: vertragEndetIn == null ? "alter" : altersRisikoNaechste === "hoch" ? "beides" : "vertrag" });
    // Ein Vertrag, der erst nächste Saison endet, ist noch verlängerbar: nur halb zurücklegen. Alte mit auslaufendem Vertrag ganz.
    if (rang <= KADER_AUSBLICK.ERSATZ_BIS_RANG) {
      const gewicht = vertragEndetIn === 1 || altersRisiko === "hoch" ? 1 : 0.5;
      ersatzBedarf += marktwert * KADER_AUSBLICK.ERSATZ_ANTEIL * gewicht;
    }
  });
  const summe = (w: number) => Math.round(w * 100) / 100;
  return {
    zeilen,
    wertGefaehrdet: summe(zeilen.reduce((s, z) => s + z.marktwert, 0)),
    kaderWert: summe(kader.reduce((s, k) => s + k.marktwert, 0)),
    ersatzBedarf: summe(ersatzBedarf),
  };
}
