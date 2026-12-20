"use client";

import { useCallback, useLayoutEffect, useRef, useState, type FocusEventHandler, type MouseEventHandler, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";

import "./broadcast.css";

/**
 * HOVER-KARTE (Chris 18.12.): EIN Muster für Hover mit Inhalt (Liste, Balken, Farben), wo der Text-Tooltip (`data-bc-tip`)
 * nicht reicht. Die Karte hängt als `position: fixed` an der Seitenwurzel (`.bc`), wird also nie von `overflow: hidden`
 * einer Tafel oder dem `clip-path` einer Kachel abgeschnitten, und bleibt im Bild (unter dem Auslöser, sonst darüber;
 * seitlich eingeklemmt). Der Auslöser kommt als Funktion, damit Knopf, Zelle oder Zahl selbst der Auslöser sind:
 *
 *   <HoverKarte inhalt={<>…</>}>{(p) => <button {...p}>…</button>}</HoverKarte>
 *
 * Inhalt baut man mit den Klassen `bc-hk__kopf`, `bc-hk__zeile` (broadcast.css). Ohne Inhalt (`null`) entfällt die Karte.
 */
export type HoverKarteAusloeser<T extends HTMLElement> = {
  ref: Ref<T>;
  onMouseEnter: MouseEventHandler<T>;
  onMouseLeave: MouseEventHandler<T>;
  onFocus: FocusEventHandler<T>;
  onBlur: FocusEventHandler<T>;
};

type Lage = { links: number; oben: number };

export function HoverKarte<T extends HTMLElement = HTMLElement>({
  inhalt,
  children,
  ausrichtung = "links",
  breite,
  klasse,
  seitlich,
}: {
  inhalt: ReactNode | null;
  children: (auslöser: HoverKarteAusloeser<T>) => ReactNode;
  /** Kante des Auslösers, an der die Karte anliegt: `links` (Standard), `rechts` oder `mitte`. */
  ausrichtung?: "links" | "rechts" | "mitte";
  /** Mindestbreite der Karte in px (sonst nach Inhalt). */
  breite?: number;
  /** Zusatzklasse an der Karte (z. B. für Farben, wo die Karte außerhalb von `.bc` hängt). */
  klasse?: string;
  /** Karte neben den Auslöser statt darunter (für Listen am Bildrand, deren andere Einträge sie sonst verdecken würde): `rechts` heißt rechts vom Auslöser, `links` links davon. */
  seitlich?: "rechts" | "links";
}) {
  const ausloeser = useRef<T | null>(null);
  const karte = useRef<HTMLDivElement | null>(null);
  const [offen, setOffen] = useState(false);
  const [lage, setLage] = useState<Lage | null>(null);
  const [wurzel, setWurzel] = useState<HTMLElement | null>(null);

  const auf = useCallback(() => {
    setWurzel((ausloeser.current?.closest(".bc") as HTMLElement | null) ?? document.body);
    setOffen(true);
  }, []);
  const zu = useCallback(() => {
    setOffen(false);
    setLage(null);
  }, []);

  useLayoutEffect(() => {
    if (!offen || !ausloeser.current || !karte.current) return;
    const a = ausloeser.current.getBoundingClientRect();
    const k = karte.current.getBoundingClientRect();
    const rand = 8;
    let links = ausrichtung === "rechts" ? a.right - k.width : ausrichtung === "mitte" ? a.left + a.width / 2 - k.width / 2 : a.left;
    links = Math.max(rand, Math.min(links, window.innerWidth - k.width - rand));
    let oben = a.bottom + 7;
    if (seitlich) {
      links = seitlich === "rechts" ? a.right + 8 : a.left - k.width - 8;
      links = Math.max(rand, Math.min(links, window.innerWidth - k.width - rand));
      oben = Math.max(rand, Math.min(a.top, window.innerHeight - k.height - rand));
    } else if (oben + k.height > window.innerHeight - rand) oben = Math.max(rand, a.top - k.height - 7);
    setLage({ links, oben });
  }, [offen, ausrichtung, seitlich, inhalt]);

  return (
    <>
      {children({
        ref: ausloeser as Ref<T>,
        onMouseEnter: auf as MouseEventHandler<T>,
        onMouseLeave: zu as MouseEventHandler<T>,
        onFocus: auf as FocusEventHandler<T>,
        onBlur: zu as FocusEventHandler<T>,
      })}
      {offen && inhalt != null && wurzel
        ? createPortal(
            <div
              ref={karte}
              className={klasse ? `bc-hk ${klasse}` : "bc-hk"}
              role="tooltip"
              style={{ left: lage?.links ?? 0, top: lage?.oben ?? 0, visibility: lage ? "visible" : "hidden", minWidth: breite }}
            >
              {inhalt}
            </div>,
            wurzel,
          )
        : null}
    </>
  );
}
