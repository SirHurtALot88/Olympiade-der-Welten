/** Kleine Bausteine des Reiters „Leistung“: Zahlenformat, Hover-Zelle, Stufen-Kästchen für Ränge, Sortierkopf. */
import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { STUFE7_FARBE, stufe7AusAnteil, type StufenFarbe } from "@/lib/foundation/stufen-farbe";

export const NIX = "–";

export function de(wert: number | null | undefined, stellen = 1): string {
  return wert == null || !Number.isFinite(wert) ? NIX : wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

/** Mit Vorzeichen: „+0,8“, „−1,4“, „±0,0“. */
export function vz(wert: number | null | undefined, stellen = 1): string {
  if (wert == null || !Number.isFinite(wert)) return NIX;
  const rund = Number(wert.toFixed(stellen));
  return `${rund > 0 ? "+" : rund < 0 ? "−" : "±"}${de(Math.abs(rund), stellen)}`;
}

export function Nix() {
  return <span className="spl-nix">{NIX}</span>;
}

/** Veränderung als Pfeil mit Vorzeichen, Grün nach oben, Rot nach unten. */
export function Delta({ wert, stellen = 1 }: { wert: number | null | undefined; stellen?: number }) {
  if (wert == null || !Number.isFinite(wert)) return null;
  const rund = Number(wert.toFixed(stellen));
  return (
    <span className={`spl-dl ${rund > 0 ? "is-auf" : rund < 0 ? "is-ab" : "is-null"}`}>
      {rund > 0 ? "▲ " : rund < 0 ? "▼ " : ""}
      {vz(rund, stellen)}
    </span>
  );
}

/** Zelle oder Zahl mit Auflistung im Hover (`HoverListe`); ohne Inhalt nur der Inhalt. */
export function Tipp({ inhalt, className, children, testId }: { inhalt: ReactNode | null; className?: string; children: ReactNode; testId?: string }) {
  return (
    <HoverKarte<HTMLSpanElement> inhalt={inhalt}>
      {(p) => (
        <span {...p} className={["spl-tip", className].filter(Boolean).join(" ")} data-testid={testId}>
          {children}
        </span>
      )}
    </HoverKarte>
  );
}

/** Stufenfarbe eines Rangs im Feld (Rang 1 ist der beste). */
export function rangFarbe(rang: number, von: number): StufenFarbe {
  return STUFE7_FARBE[stufe7AusAnteil((rang - 1) / Math.max(1, von)) - 1]!;
}

/** Rang als Kästchen in den sieben Stufen; der Hover kommt vom Aufrufer (`Tipp`). */
export function RangKaestchen({ rang, von }: { rang: number; von: number }) {
  return <WertKaestchen wert={rang} skala="liga" feld={Array.from({ length: Math.max(von, rang) }, (_, i) => i + 1)} wenigerIstBesser text={rang} ohneHover />;
}

export type Richtung = 1 | -1;

export function SortKopf<S extends string>({
  spalte,
  sort,
  onSort,
  titel,
  className,
  testId,
  children,
}: {
  spalte: S;
  sort: { spalte: S; richtung: Richtung };
  onSort: (spalte: S) => void;
  titel: string;
  className?: string;
  /** Vorsilbe der Test-ID je Tabelle („einsatz“, „kader“, „bilanz“). */
  testId: string;
  children: ReactNode;
}) {
  const an = sort.spalte === spalte;
  return (
    <span role="columnheader" aria-sort={an ? (sort.richtung === 1 ? "ascending" : "descending") : "none"} className={className}>
      <button type="button" className={an ? "is-sort" : undefined} onClick={() => onSort(spalte)} title={titel} data-testid={`spielerprofil-leistung-sort-${testId}-${spalte}`}>
        <span>{children}</span>
        {an ? <i aria-hidden="true">{sort.richtung === 1 ? "▴" : "▾"}</i> : null}
      </button>
    </span>
  );
}
