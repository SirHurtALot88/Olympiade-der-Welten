/**
 * KADER-AUSBLICK, ANZEIGE (29.12.): verteilt die Spieler auf „Ende dieser Saison“, „Ende der Saison danach“ und „danach noch da“.
 *
 * WER gefaehrdet ist und wie hoch das Alters-Risiko ist, rechnet allein `kaderAusblick` (`lib/contracts/kader-ausblick.ts`), dieselbe
 * Funktion wie fuer die KI. Hier kommt nur dazu, was der eigene Klub zusaetzlich weiss: angekuendigtes Karriereende und schon
 * zugesagte Verlaengerung. Jeder Spieler steht genau einmal, in der ersten Saison, die ihn treffen kann.
 */
import type { AltersStufe, KaderAusblickZeile } from "@/lib/contracts/kader-ausblick";

export type SpaltenEingabe = {
  playerId: string;
  mw: number | null;
  angekuendigt: boolean;
  verlaengert: boolean;
};

export type AusblickPosten<T> = {
  zeile: T;
  art: "karriereende" | "vertrag" | "alter";
  risiko: AltersStufe;
};

export type AusblickSaison<T> = {
  posten: AusblickPosten<T>[];
  /** Marktwert nach Grund (Karriereende zaehlt zum Alter). */
  vertragMw: number;
  alterMw: number;
  summeMw: number;
  /** Anteil am Kaderwert in Prozent. */
  anteil: number;
};

export function baueAusblickSpalten<T extends SpaltenEingabe>(
  zeilen: ReadonlyArray<T>,
  gefaehrdet: ReadonlyArray<Pick<KaderAusblickZeile, "playerId" | "vertragEndetIn" | "altersRisiko">>,
  /** Alters-Risiko je Ausblick-Saison, auch fuer Spieler, die nicht auf der Liste stehen (gleiche Stufen-Funktion). */
  risikoVon: (zeile: T) => readonly [AltersStufe, AltersStufe],
) {
  const liste = new Map(gefaehrdet.map((g) => [g.playerId, g] as const));
  const kaderMw = zeilen.reduce((s, z) => s + (z.mw ?? 0), 0);
  const posten: [AusblickPosten<T>[], AusblickPosten<T>[]] = [[], []];
  const sicher: AusblickPosten<T>[] = [];
  for (const zeile of zeilen) {
    const [risiko, naechstes] = risikoVon(zeile);
    const endetIn = zeile.verlaengert ? null : (liste.get(zeile.playerId)?.vertragEndetIn ?? null);
    if (zeile.angekuendigt) posten[0].push({ zeile, art: "karriereende", risiko });
    else if (endetIn === 1) posten[0].push({ zeile, art: "vertrag", risiko });
    else if (risiko === "hoch") posten[0].push({ zeile, art: "alter", risiko });
    else if (endetIn === 2) posten[1].push({ zeile, art: "vertrag", risiko: naechstes });
    else if (naechstes === "hoch") posten[1].push({ zeile, art: "alter", risiko: naechstes });
    else sicher.push({ zeile, art: "vertrag", risiko: naechstes });
  }
  const rang = { karriereende: 0, vertrag: 1, alter: 2 } as const;
  const saisons: AusblickSaison<T>[] = posten.map((p) => {
    const sortiert = [...p].sort((a, b) => rang[a.art] - rang[b.art] || (b.zeile.mw ?? 0) - (a.zeile.mw ?? 0));
    const vertragMw = sortiert.filter((x) => x.art === "vertrag").reduce((s, x) => s + (x.zeile.mw ?? 0), 0);
    const summeMw = sortiert.reduce((s, x) => s + (x.zeile.mw ?? 0), 0);
    return { posten: sortiert, vertragMw, alterMw: summeMw - vertragMw, summeMw, anteil: kaderMw > 0 ? (summeMw / kaderMw) * 100 : 0 };
  });
  return { saisons, sicher: sicher.sort((a, b) => (b.zeile.mw ?? 0) - (a.zeile.mw ?? 0)), kaderMw };
}
