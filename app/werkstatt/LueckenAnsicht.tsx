"use client";

/** „Was fehlt uns?“ wie im Mockup: die Ecken mit Lücken und wie voll die Ecke jeder Werkstatt-Figur ist. */
import { useEffect, useState } from "react";

import type { Luecken } from "@/lib/werkstatt/luecken";

export function LueckenAnsicht({ onFigur }: { onFigur: (id: string) => void }) {
  const [daten, setDaten] = useState<Luecken | null>(null);
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    fetch("/api/werkstatt/luecken", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { ok: boolean; luecken?: Luecken }) => (j.ok && j.luecken ? setDaten(j.luecken) : setFehler(true)))
      .catch(() => setFehler(true));
  }, []);

  if (!daten) return <div className="ww-leer">{fehler ? "Die Zahlen konnten nicht geladen werden." : "Zählt …"}</div>;
  return (
    <div className="ww-fehlt" data-testid="werkstatt-luecken">
      <p className="ww-fehlt-kopf">{daten.kopf}</p>
      <div className="ww-karten">
        {daten.karten.map((k) => (
          <article key={k.titel} className="ww-box ww-karte">
            <h2>{k.titel}</h2>
            <p>{k.text}</p>
            <div className="ww-bsp">
              {k.bilder.map((b) => (
                <span key={b.name} title={b.name}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.url ? <img src={b.url} alt="" loading="lazy" /> : <i>{b.name.slice(0, 1)}</i>}
                  <small>{b.name}</small>
                </span>
              ))}
            </div>
            <div className="ww-zc">
              {k.chips.map((c) => <span key={c.t}>{c.t} <b>{c.n}</b></span>)}
            </div>
          </article>
        ))}
      </div>
      {daten.eigene.length ? (
        <article className="ww-box ww-karte">
          <h2>So passen eure neuen Figuren dazu</h2>
          <div className="ww-passt">
            {daten.eigene.map((e) => (
              <button key={e.id} type="button" title={e.text} onClick={() => onFigur(e.id)}>
                <span className="ww-pic" style={e.bildUrl ? { backgroundImage: `url(${e.bildUrl})` } : undefined}>{e.bildUrl ? null : e.name.slice(0, 1)}</span>
                <span>
                  <b>{e.name}</b> <span className={`ww-chip ww-c-${e.farbe}`}>{e.stufe}</span>
                  <small>{e.text}</small>
                </span>
              </button>
            ))}
          </div>
        </article>
      ) : null}
    </div>
  );
}
