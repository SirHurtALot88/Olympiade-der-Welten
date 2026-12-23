"use client";

import type { ReactNode } from "react";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";

/** Kleine Bausteine der Karriereseite (22.12.): Zahlenschrift, Hover mit Auflistung, Disziplin-Zeichen. */

export const de = (x: number | null | undefined, stellen = 1): string =>
  x == null || !Number.isFinite(x) ? "–" : x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

export const Nix = () => <span className="kr-nix">–</span>;

/** Jede Zahl mit Inhalt dahinter bekommt diese Hover-Karte. Ohne Inhalt bleibt es ein normales Element. */
export function Tipp({ inhalt, children, klasse, ausrichtung = "mitte", seitlich }: { inhalt: ReactNode | null; children: ReactNode; klasse?: string; ausrichtung?: "links" | "rechts" | "mitte"; seitlich?: "rechts" | "links" }) {
  if (inhalt == null) return <span className={klasse}>{children}</span>;
  return (
    <HoverKarte<HTMLSpanElement> inhalt={inhalt} ausrichtung={ausrichtung} klasse="kr-hk" seitlich={seitlich}>
      {(p) => (
        <span {...p} className={klasse ? `kr-tipp ${klasse}` : "kr-tipp"} tabIndex={0}>
          {children}
        </span>
      )}
    </HoverKarte>
  );
}

export type Eintrag = { vor?: ReactNode; text: ReactNode; rechts?: ReactNode };

/**
 * Inhalt einer Hover-Karte: Titel, Liste, Erklärung. Die Karte nimmt keine Maus an (kein Scrollen darin), darum stehen lange
 * Listen in zwei Spalten und werden am Ende gezählt gekürzt („+7 weitere“).
 */
export function Liste({ titel, schild, eintraege = [], hinweis, hoechstens = 24 }: { titel: ReactNode; schild?: ReactNode; eintraege?: Eintrag[]; hinweis?: ReactNode; hoechstens?: number }) {
  const sichtbar = eintraege.slice(0, hoechstens);
  const rest = eintraege.length - sichtbar.length;
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{titel}</b>
        {schild ? <span>{schild}</span> : null}
      </div>
      {sichtbar.length > 0 ? (
        <div className={`kr-liste${sichtbar.length > 10 ? " is-zwei" : ""}`}>
          {sichtbar.map((e, i) => (
            <div key={i} className="kr-le">
              {e.vor != null ? <span className="kr-le__vor">{e.vor}</span> : null}
              <span className="kr-le__text">{e.text}</span>
              {e.rechts != null ? <span className="kr-le__rechts">{e.rechts}</span> : null}
            </div>
          ))}
        </div>
      ) : null}
      {rest > 0 ? <div className="kr-le__rest">+{rest} weitere</div> : null}
      {hinweis ? <div className="bc-hk__klein kr-hinweis">{hinweis}</div> : null}
    </>
  );
}

export function DiszZeichen({ id, label }: { id: string; label: string }) {
  const src = getDisciplineIconSrc(id, label);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="kr-di" src={src} alt="" /> : <span className="kr-di" aria-hidden="true" />;
}

/** „ST 3, ST 7, ST 12“ */
export const spieltageText = (tage: number[]): string => tage.map((t) => `ST ${t}`).join(", ");

export const SCHWERE: Record<string, string> = { leicht: "leicht", mittel: "mittel", schwer: "schwer", sehr_schwer: "sehr schwer" };
