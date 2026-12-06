"use client";

import { useEffect } from "react";

import { meldeBrowserFehler } from "@/lib/bug-report/auto-meldung-client";

/**
 * Fehlergrenze für alle Seiten außerhalb von `/foundation` (dort gilt `app/foundation/error.tsx`).
 * Meldet den Fehler ins automatische Fehlerprotokoll und bietet einen neuen Versuch an.
 */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    meldeBrowserFehler(error, "react-boundary");
  }, [error]);

  return (
    <div className="foundation-error-boundary" role="alert" aria-live="assertive">
      <div className="foundation-error-card">
        <h1 className="foundation-error-title">Diese Seite konnte nicht geladen werden</h1>
        <p className="foundation-error-copy">Ein unerwarteter Fehler ist aufgetreten. Meist hilft ein neuer Versuch.</p>
        <div className="foundation-error-actions">
          <button type="button" className="foundation-error-btn is-primary" onClick={() => reset()}>
            Erneut versuchen
          </button>
        </div>
        {error?.digest ? <code className="foundation-error-digest">Ref: {error.digest}</code> : null}
      </div>
    </div>
  );
}
