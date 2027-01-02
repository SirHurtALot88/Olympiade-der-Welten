"use client";

/** Die Zeile „Was ansteht“ ganz oben auf beiden Startseiten; jeder Eintrag springt direkt zur Sache. */
import type { WasAnstehtEintrag, WasAnstehtZiel } from "@/lib/foundation/was-ansteht";

import "./was-ansteht.css";

export default function WasAnsteht({ eintraege, onZiel }: { eintraege: readonly WasAnstehtEintrag[]; onZiel: (ziel: WasAnstehtZiel) => void }) {
  return (
    <nav className="was-ansteht" data-testid="was-ansteht" aria-label="Was ansteht">
      <h2>Was ansteht</h2>
      {eintraege.length === 0 ? <p>Nichts Dringendes. Weiter geht es mit der Aufstellung.</p> : null}
      {eintraege.map((e) => (
        <button type="button" key={e.id} className={e.rot ? "is-rot" : ""} data-testid={`was-ansteht-${e.id}`} onClick={() => onZiel(e.ziel)}>
          <b>{e.titel}</b>
          <span>{e.text}</span>
          <i aria-hidden="true">›</i>
        </button>
      ))}
    </nav>
  );
}
