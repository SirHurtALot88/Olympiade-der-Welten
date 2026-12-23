"use client";

import type { ReactNode } from "react";

import { HoverKarte, type HoverKarteAusloeser } from "@/components/foundation/broadcast/HoverKarte";

export type TippDaten = {
  titel: string;
  zeilen?: Array<[ReactNode, ReactNode]>;
  /** Freie Bloecke unter den Zeilen (z. B. die Rechnung „Gehalt aus der Lage“). */
  extra?: ReactNode;
  hinweis?: ReactNode;
};

/** Der Hover des Reiters: Titel, Zeilen mit Wert, ein Satz dazu. Feste Erklaertexte gibt es auf der Seite nicht (Chris: Erklaerungen als Hover). */
export function Tipp<T extends HTMLElement = HTMLDivElement>({ daten, children }: { daten: TippDaten | null | undefined; children: (p: Partial<HoverKarteAusloeser<T>> & { tabIndex?: number }) => ReactNode }) {
  if (!daten) return <>{children({})}</>;
  return (
    <HoverKarte<T>
      klasse="vtg-hk"
      inhalt={
        <div data-testid="vertrag-hover">
          <div className="bc-hk__kopf">
            <span>{daten.titel}</span>
          </div>
          {daten.zeilen?.map(([name, wert], i) => (
            <div key={i} className="vtg-hk__z">
              <span>{name}</span>
              <b>{wert}</b>
            </div>
          ))}
          {daten.extra}
          {daten.hinweis ? <div className="bc-hk__klein">{daten.hinweis}</div> : null}
        </div>
      }
    >
      {(p) => children({ ...p, tabIndex: 0 })}
    </HoverKarte>
  );
}
