"use client";

import { useEffect } from "react";

import { meldeBrowserFehler } from "@/lib/bug-report/auto-meldung-client";

/**
 * Globaler Fänger für unerwartete Browserfehler (`window.onerror`, `unhandledrejection`).
 * Rendert nichts. Sitzt im Root-Layout neben der Flagge, damit er auf jeder Seite wirkt.
 */
export function FehlerFaenger() {
  useEffect(() => {
    const beiFehler = (event: ErrorEvent) => {
      meldeBrowserFehler(event.error ?? event.message, "error", {
        fundstelle: event.filename ? `at ${event.filename}:${event.lineno}:${event.colno}` : null,
      });
    };
    const beiAblehnung = (event: PromiseRejectionEvent) => {
      meldeBrowserFehler(event.reason, "unhandledrejection");
    };
    window.addEventListener("error", beiFehler);
    window.addEventListener("unhandledrejection", beiAblehnung);
    return () => {
      window.removeEventListener("error", beiFehler);
      window.removeEventListener("unhandledrejection", beiAblehnung);
    };
  }, []);
  return null;
}
