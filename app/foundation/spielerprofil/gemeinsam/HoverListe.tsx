import type { ReactNode } from "react";

/** Eine Zeile der Auflistung: Name links, Wert rechts; `summe` = Summenzeile. */
export type HoverZeile = { name: ReactNode; wert?: ReactNode; summe?: boolean };

/**
 * Inhalt für `HoverKarte` (Chris, 22.12.: „immer mit dem Hovern dann so eine Auflistung, was dahinter steckt“):
 *   <HoverKarte inhalt={<HoverListe titel="…" zeilen={[…]} />}>{(p) => <span {...p}>…</span>}</HoverKarte>
 */
export function HoverListe({ titel, zeilen = [], fuss }: { titel: ReactNode; zeilen?: ReadonlyArray<HoverZeile>; fuss?: ReactNode }) {
  return (
    <div className="spg-hl">
      <div className="bc-hk__kopf">
        <b>{titel}</b>
      </div>
      {zeilen.map((zeile, i) => (
        <div key={i} className={`spg-hl__z${zeile.summe ? " is-summe" : ""}`}>
          <span>{zeile.name}</span>
          <b>{zeile.wert}</b>
        </div>
      ))}
      {fuss ? <p className="spg-hl__fuss">{fuss}</p> : null}
    </div>
  );
}
