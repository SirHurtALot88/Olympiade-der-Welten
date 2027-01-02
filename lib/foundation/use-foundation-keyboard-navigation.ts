"use client";

import { useEffect } from "react";

import { dialogSichtbarOffen } from "@/lib/foundation/seiten-tasten";

type FoundationKeyboardNavigationOptions = {
  enabled?: boolean;
  onBack: () => void;
  canBack?: () => boolean;
};

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function useFoundationKeyboardNavigation({
  enabled = true,
  onBack,
  canBack,
}: FoundationKeyboardNavigationOptions) {
  useEffect(() => {
    if (!enabled) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) return;
      // Die Arena-Engine hat die Taste schon verbraucht (Regel-Blatt oder Spielerkarte schließen): nicht zugleich zurücknavigieren.
      if ((event as KeyboardEvent & { arenaVerbraucht?: boolean }).arenaVerbraucht) return;

      if (event.key === "Escape" || event.key === "Backspace") {
        // Let an open dialog/drawer/menu handle the key itself — don't hijack
        // it into a back-navigation and strand the overlay open.
        if (dialogSichtbarOffen()) return;
        if (canBack && !canBack()) return;
        event.preventDefault();
        onBack();
        return;
      }

      if (event.key === "BrowserBack") {
        // preventDefault: sonst geht der Browser selbst noch einen Schritt zurueck (Doppelsprung neben `onBack`).
        event.preventDefault();
        onBack();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canBack, enabled, onBack]);
}
