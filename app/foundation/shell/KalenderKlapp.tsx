"use client";

/**
 * „Woche x / y“ in der Kopfzeile mit dem Aufklapp-Kalender: Zeigen öffnet, Klick hält offen, Esc oder Klick daneben schließt.
 * Das Fenster wird erst beim Öffnen gebaut.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const ZU_NACH_MS = 250;
const AUF_NACH_MS = 120;

export default function KalenderKlapp({ knopf, fenster }: { knopf: (schalter: { umschalten: () => void; offen: boolean }) => ReactNode; fenster: (schliessen: () => void) => ReactNode }) {
  const [offen, setOffen] = useState(false);
  const [fest, setFest] = useState(false);
  const [oben, setOben] = useState(0);
  const wurzel = useRef<HTMLDivElement>(null);
  const halter = useRef<HTMLDivElement>(null);
  const uhr = useRef<number | null>(null);

  const stoppe = () => {
    if (uhr.current != null) window.clearTimeout(uhr.current);
    uhr.current = null;
  };
  const oeffne = () => {
    setOben(wurzel.current?.getBoundingClientRect().bottom ?? 0);
    setOffen(true);
  };
  const schliesse = useCallback(() => {
    stoppe();
    setOffen(false);
    setFest(false);
  }, []);
  useEffect(() => stoppe, []);

  useEffect(() => {
    if (!offen) return undefined;
    // Im Fang-Durchlauf: Esc schließt nur den Kalender, nicht auch noch die Seite darunter.
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      schliesse();
    };
    const klick = (e: PointerEvent) => {
      const ziel = e.target as Node;
      if (!wurzel.current?.contains(ziel) && !halter.current?.contains(ziel)) schliesse();
    };
    window.addEventListener("keydown", taste, true);
    window.addEventListener("pointerdown", klick, true);
    return () => {
      window.removeEventListener("keydown", taste, true);
      window.removeEventListener("pointerdown", klick, true);
    };
  }, [offen, schliesse]);

  const rein = () => {
    stoppe();
    if (!offen) uhr.current = window.setTimeout(oeffne, AUF_NACH_MS);
  };
  const raus = () => {
    stoppe();
    if (!fest) uhr.current = window.setTimeout(() => setOffen(false), ZU_NACH_MS);
  };
  const umschalten = () => {
    stoppe();
    if (fest) return schliesse();
    oeffne();
    setFest(true);
  };

  return (
    <div className="fb-kalender" ref={wurzel} onPointerEnter={(e) => e.pointerType === "mouse" && rein()} onPointerLeave={(e) => e.pointerType === "mouse" && raus()}>
      {knopf({ umschalten, offen })}
      {offen
        ? createPortal(
            <div
              ref={halter}
              style={{ position: "fixed", top: oben + 4, left: "50%", transform: "translateX(-50%)", zIndex: "var(--z-dialog)" }}
              onPointerEnter={stoppe}
              onPointerLeave={(e) => e.pointerType === "mouse" && raus()}
              data-testid="kalender-klapp"
            >
              {fenster(schliesse)}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
