"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Platz im Regieband für den ⓘ-Knopf (07.12.). Die Shell setzt das Ziel (`InfoSlotTarget`), Seiten lassen ihren Knopf per
 * `SeitenInfo` hineinreichen. Ohne Shell (Tests, Einzelseite) bleibt der Platz leer und es wird nichts gezeichnet.
 */
const InfoSlotContext = createContext<{ element: HTMLElement | null; setElement: (el: HTMLElement | null) => void }>({
  element: null,
  setElement: () => {},
});

export function InfoSlotProvider({ children }: { children: ReactNode }) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  return <InfoSlotContext.Provider value={{ element, setElement }}>{children}</InfoSlotContext.Provider>;
}

export function InfoSlotTarget() {
  const { setElement } = useContext(InfoSlotContext);
  return <span className="fb-info-slot" data-testid="foundation-info-slot" ref={setElement} />;
}

export function InfoSlot({ children }: { children: ReactNode }) {
  const { element } = useContext(InfoSlotContext);
  return element ? createPortal(children, element) : null;
}
