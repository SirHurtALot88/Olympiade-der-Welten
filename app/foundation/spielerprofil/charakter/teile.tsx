"use client";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { CSSProperties, ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { getPlayerClassColor } from "@/lib/lineups/legacy-lineup-modifiers";
import { KlasseIkon } from "@/app/foundation/ClassIcon";

/** Hover-Inhalt: Titel, Zeilen „links: rechts“ und darunter eine Erklaerung. Erklaerungen stehen NUR hier, nie fest in der Seite. */
export type HoverInhalt = { titel: string; zeilen?: Array<[ReactNode, ReactNode]>; fuss?: string };

export function hoverKnoten({ titel, zeilen = [], fuss }: HoverInhalt): ReactNode {
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{titel}</b>
      </div>
      {zeilen.map(([links, rechts], i) => (
        <div key={i} className="chk-hk__zeile">
          <span>{links}</span>
          <b>{rechts}</b>
        </div>
      ))}
      {fuss ? <div className="bc-hk__klein">{fuss}</div> : null}
    </>
  );
}

/** Ein Element mit Hover. `tag` bestimmt das Element; es ist mit der Tastatur erreichbar. */
export function Hv({
  h,
  className,
  style,
  children,
  testId,
  onClick,
  seitlich,
}: {
  h: HoverInhalt | null;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  testId?: string;
  onClick?: () => void;
  seitlich?: "rechts" | "links";
}) {
  return (
    <HoverKarte<HTMLElement> inhalt={h ? hoverKnoten(h) : null} breite={260} klasse="chk-hk" seitlich={seitlich}>
      {(p) =>
        onClick ? (
          <button type="button" {...(p as object)} ref={p.ref as never} className={className} style={style} data-testid={testId} onClick={onClick}>
            {children}
          </button>
        ) : (
          <div {...(p as object)} ref={p.ref as never} className={className} style={style} data-testid={testId} tabIndex={h ? 0 : undefined}>
            {children}
          </div>
        )
      }
    </HoverKarte>
  );
}

const FARB_VAR: Record<string, string> = { red: "var(--spr-pow)", green: "var(--spr-spe)", blue: "var(--spr-men)", yellow: "var(--spr-soc)" };

/** Name mit Klassensymbol in Klassenfarbe (Klassen immer in Klassenfarbe). */
/** Kleines Portraet vor einem Spielernamen (Chris 23.12.); ohne Bild bleibt der Kreis leer, damit die Namen buendig stehen. */
export function Gesicht({ bild }: { bild: string | null }) {
  return (
    <span className="chk-gesicht" aria-hidden="true">
      {bild ? <OptimizedMediaImage className="chk-gesicht__bild" src={bild} alt="" /> : null}
    </span>
  );
}

export function KlassenName({ name, klasse, bild }: { name: string; klasse: string | null; bild?: string | null }) {
  const farbe = klasse ? getPlayerClassColor({ className: klasse } as never) : null;
  return (
    <span className="chk-name" style={farbe ? { color: FARB_VAR[farbe] } : undefined}>
      {bild !== undefined ? <Gesicht bild={bild} /> : null}
      <KlasseIkon klasse={klasse} size="1.05em" />
      {name}
    </span>
  );
}

export function Kachel({
  titel,
  wert,
  unter,
  h,
  testId,
}: {
  titel: string;
  wert: ReactNode;
  unter: ReactNode;
  h: HoverInhalt | null;
  testId?: string;
}) {
  return (
    <Hv h={h} className="chk-kachel" testId={testId}>
      <span className="chk-kachel__kopf">
        <b className="chk-kachel__titel">{titel}</b>
        <span className="chk-kachel__wert">{wert}</span>
      </span>
      <span className="chk-kachel__unter">{unter}</span>
    </Hv>
  );
}

/** Zeile „Bezeichnung … Wert“ in Karten und Listen, mit Hover. */
export function Wirk({ name, wert, ton, h }: { name: ReactNode; wert: ReactNode; ton?: "gut" | "schlecht" | "neutral" | ""; h: HoverInhalt | null }) {
  return (
    <Hv h={h} className="chk-wirk">
      <span>{name}</span>
      <b className={ton === "gut" ? "is-plus" : ton === "schlecht" ? "is-minus" : ""}>{wert}</b>
    </Hv>
  );
}

export const vz = (n: number, stellen = 0) => {
  const t = Math.abs(n).toLocaleString("de-DE", { maximumFractionDigits: stellen });
  return n > 0 ? `+${t}` : n < 0 ? `−${t}` : "±0";
};

export const de = (n: number, stellen = 0) => n.toLocaleString("de-DE", { maximumFractionDigits: stellen, minimumFractionDigits: 0 });

/** Verdecktes: ein gestrichelter Kasten, nie eine Zahl. */
export function Verdeckt({ text = "verdeckt" }: { text?: string }) {
  return <span className="chk-zu">{text}</span>;
}

/** Sortierbarer Tabellenkopf (alle Tabellen sind sortierbar). */
export type Sortierung = { spalte: string; ab: boolean } | null;

export function SortKopf({ spalte, sortierung, onWahl, children }: { spalte: string; sortierung: Sortierung; onWahl: (s: Sortierung) => void; children: ReactNode }) {
  const an = sortierung?.spalte === spalte;
  return (
    <button
      type="button"
      className={`chk-sort${an ? " is-an" : ""}`}
      aria-pressed={an}
      onClick={() => onWahl(!an ? { spalte, ab: true } : sortierung!.ab ? { spalte, ab: false } : null)}
    >
      {children}
      {an ? <i aria-hidden="true">{sortierung!.ab ? "▼" : "▲"}</i> : null}
    </button>
  );
}
