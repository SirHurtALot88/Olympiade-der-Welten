"use client";

/**
 * HINWEIS DER ASSISTENTIN IM DRAFT (Chris, 02.01.): nach dem Draft gibt es Vereinslose ohne Ablöse gegen Handgeld, man muss also
 * nicht jeden Platz füllen. Keine Aussage darüber, wie schnell die Besten weg sind (ungeprüft). Wegklickbar je Spielstand.
 */
import { useEffect, useState } from "react";

const schluessel = (saveId: string) => `oly-draft-hinweis-vereinslos:${saveId}`;

export function DraftVereinslosHinweis({ saveId, bild }: { saveId: string; bild: string | null }) {
  const [zeigen, setZeigen] = useState(false);
  useEffect(() => {
    try {
      setZeigen(window.localStorage.getItem(schluessel(saveId)) !== "1");
    } catch {
      setZeigen(true);
    }
  }, [saveId]);
  if (!zeigen) return null;
  return (
    <div className="drf-vhin" data-testid="draft-vereinslos-hinweis" title="Vereinslose kosten keine Ablöse, nur Gehalt und ein Handgeld. Du kannst sie nach dem Draft verpflichten.">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {bild ? <img src={bild} alt="" /> : null}
      <span><b>Du musst nicht jeden Platz füllen:</b> nach dem Draft gibt es Vereinslose ohne Ablöse, gegen ein Handgeld.</span>
      <button
        type="button"
        aria-label="Hinweis schließen"
        onClick={() => {
          setZeigen(false);
          try {
            window.localStorage.setItem(schluessel(saveId), "1");
          } catch {
            /* ohne Speicher erscheint er beim nächsten Laden wieder */
          }
        }}
      >
        ×
      </button>
    </div>
  );
}
