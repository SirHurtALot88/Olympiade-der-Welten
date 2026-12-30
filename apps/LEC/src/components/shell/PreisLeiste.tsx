"use client";

import { entferneAuftrag, eur, usePreisAuftraege } from "./preisAuftraege";

/** Leiste unten rechts: laufende Preis-Aufträge und Fehler mit Grund (siehe preisAuftraege.ts). Ohne Aufträge unsichtbar. */
export function PreisLeiste() {
  const alle = usePreisAuftraege();
  if (alle.length === 0) return null;
  const laufend = alle.filter((a) => a.zustand === "laeuft");
  return (
    <div className="preis-leiste" role="status" aria-live="polite">
      {laufend.length > 0 && (
        <div className="preis-leiste-kopf">
          {laufend.length === 1 ? "1 Preis wird bei eBay gesetzt …" : `${laufend.length} Preise werden bei eBay gesetzt …`}
        </div>
      )}
      {alle.map((a) => (
        <div key={a.id} className={`preis-leiste-zeile ${a.zustand}`}>
          <span className="preis-leiste-name" title={a.name}>
            {a.name}
          </span>
          <b>{eur(a.preis)}</b>
          <span className="preis-leiste-text">{a.zustand === "laeuft" ? (a.text ?? "wird gesetzt …") : a.zustand === "ok" ? "✓ gesetzt" : a.text}</span>
          {a.zustand !== "laeuft" && (
            <button type="button" className="preis-leiste-zu" aria-label="Meldung schließen" onClick={() => entferneAuftrag(a.id)}>
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
