"use client";

import { useCallback, useId, useRef, useState, type ElementType, type ReactNode } from "react";
import { createPortal } from "react-dom";

import "./hover-karte.css";

/**
 * HOVER MIT INHALT (19.12., Chris: „Kacheln, Erklaerungen als Hover“): eine kleine Karte mit Kopfzeile und Zeilen (Name, Wert, optional Balken),
 * die beim Darueberfahren oder Fokussieren erscheint. Sie haengt per Portal am Dokument und steht `position: fixed`, damit weder `clip-path` der
 * Kacheln noch `overflow` der Tafeln sie abschneiden. Eigenes CSS ohne Seiten-Variablen (`hover-karte.css`), gilt in Team-Seite, Profil und Markt.
 */
export type HoverZeile = {
  name: string;
  wert: ReactNode;
  /** Farbe des Werts: gut (gruen), warn (rot), leise (gedaempft). */
  ton?: "gut" | "warn" | "leise";
  /** Balken Wert von Max (z. B. Ruf-Teile). */
  balken?: { wert: number; max: number };
  /** Kleine Zeile darunter (Grund). */
  grund?: string;
};

type Lage = { left: number; top?: number; bottom?: number };

export function HoverKarte({
  kopf,
  kopfTon,
  zeilen,
  fuss,
  children,
  className,
  as: Tag = "span",
  testId,
}: {
  kopf: string;
  kopfTon?: "gut" | "warn";
  zeilen: HoverZeile[];
  fuss?: string;
  children: ReactNode;
  className?: string;
  as?: ElementType;
  testId?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLElement | null>(null);
  const [lage, setLage] = useState<Lage | null>(null);

  const zeige = useCallback(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const r = el.getBoundingClientRect();
    const breite = 340;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - breite - 8));
    // Unter dem Ausloeser, bei zu wenig Platz darueber.
    if (r.bottom + 260 > window.innerHeight && r.top > 260) setLage({ left, bottom: window.innerHeight - r.top + 6 });
    else setLage({ left, top: r.bottom + 6 });
  }, []);
  const verstecke = useCallback(() => setLage(null), []);

  return (
    <>
      <Tag
        ref={ref}
        className={className}
        tabIndex={0}
        aria-describedby={lage ? id : undefined}
        onMouseEnter={zeige}
        onMouseLeave={verstecke}
        onFocus={zeige}
        onBlur={verstecke}
        data-testid={testId}
      >
        {children}
      </Tag>
      {lage && typeof document !== "undefined"
        ? createPortal(
            <div id={id} role="tooltip" className="hk" style={{ left: lage.left, top: lage.top, bottom: lage.bottom }} data-testid={testId ? `${testId}-hover` : undefined}>
              <div className={`hk-kopf${kopfTon ? ` ${kopfTon}` : ""}`}>{kopf}</div>
              {zeilen.map((z) => (
                <div key={z.name} className="hk-zeile">
                  <span className="hk-n">{z.name}</span>
                  <b className={`hk-w${z.ton ? ` ${z.ton}` : ""}`}>{z.wert}</b>
                  {z.balken ? (
                    <span className="hk-balken" aria-hidden="true">
                      <i style={{ width: `${Math.max(0, Math.min(100, (z.balken.wert / z.balken.max) * 100))}%` }} />
                    </span>
                  ) : null}
                  {z.grund ? <small className="hk-g">{z.grund}</small> : null}
                </div>
              ))}
              {fuss ? <div className="hk-fuss">{fuss}</div> : null}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
