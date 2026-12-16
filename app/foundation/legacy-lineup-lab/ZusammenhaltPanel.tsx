"use client";

import type { ZusammenhaltAnzeige } from "@/lib/beziehungen/beziehungen-anzeige";
import "./zusammenhalt.css";

/**
 * ZUSAMMENHALT in der Einsatzliste (Scheibe B3, 16.12.; Mockup `public/mockups/beziehungen-15-12.html`, Reiter 2: Karte „Zusammenhalt“ und „Was daraus folgt“).
 * Zeigt die deutlichen Paare (Freund/Bund, Reibung/Rivale/Erzfeind) unter den Spielern DER GEWÄHLTEN SEITE. Nur ein Hinweis: die Aufstellung bleibt die
 * Entscheidung des Managers, nichts wird gesperrt oder erzwungen. Stufe als Wort, keine Zahl. Reine Anzeige.
 */
export function ZusammenhaltPanel({ anzeige, disziplin }: { anzeige: ZusammenhaltAnzeige; disziplin: string | null }) {
  return (
    <div className="zh-panel" data-testid="elm-zusammenhalt">
      <h3 className="zh-titel">Zusammenhalt{disziplin ? <small> · {disziplin}</small> : null}</h3>
      <dl className="zh-zahlen">
        <div>
          <dt>Freundespaare</dt>
          <dd className="is-freund" data-testid="zh-freunde">{anzeige.freundespaare}</dd>
        </div>
        <div>
          <dt>Reibung im Team</dt>
          <dd className="is-reibung" data-testid="zh-reibung">{anzeige.reibungspaare}</dd>
        </div>
      </dl>
      {anzeige.paare.length === 0 ? (
        <p className="zh-leer">In dieser Aufstellung stehen keine Spieler mit deutlicher Freundschaft oder Reibung zusammen.</p>
      ) : (
        <ul className="zh-paare">
          {anzeige.paare.map((p) => (
            <li key={`${p.a}-${p.b}`} style={{ borderLeftColor: p.farbe }} data-testid={`zh-paar-${p.a}-${p.b}`}>
              <span className="zh-namen">
                <b>{p.aName}</b> und <b>{p.bName}</b>
              </span>
              <span className="zh-stufe" style={{ color: p.farbe }}>
                {p.stufeName}
                {p.einseitig ? <small> · einseitig</small> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      {anzeige.folgen.length > 0 ? (
        <>
          <h4 className="zh-unter">Was daraus folgt</h4>
          <ul className="zh-folgen">
            {anzeige.folgen.map((f, index) => (
              <li key={index} className={`is-${f.ton}`}>
                <b>{f.titel}</b>
                <span>{f.text}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="zh-hinweis">
        Nur ein Hinweis. <b>Die Aufstellung bleibt deine Entscheidung</b>, nichts wird gesperrt oder erzwungen. Wirkung nur als Neigung bei echter Nähe, höchstens ±0,3 auf eine Entscheidung, im TDM und in der Zeitfahren-Rundfahrt.
      </p>
    </div>
  );
}
