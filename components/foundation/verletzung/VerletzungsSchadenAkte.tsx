import "./verletzungs-schaden.css";

import { punkteZahl, type SchadenAnsicht } from "@/lib/verletzung/verletzungs-schaden-anzeige";

/** Block in der Akte (Reiter Karriere, bei den Verletzungen): was eine Verletzung gekostet hat, was zurueckkommt, was bleibt. */
export function VerletzungsSchadenAkte({ schaeden, saetze = [] }: { schaeden: SchadenAnsicht[]; saetze?: string[] }) {
  if (!schaeden.length && !saetze.length) return null;
  return (
    <div className="vschaden" data-testid="verletzungs-schaden-akte">
      <h4>{schaeden.length ? "Verlorene Werte" : "Potenzial"}</h4>
      {saetze.map((satz) => (
        <p key={satz} className="vschaden__potenzial">{satz}</p>
      ))}
      {schaeden.slice(0, 3).map((s) => (
        <div key={s.id} className="vschaden__fall">
          <div className="vschaden__kopf">
            <b>{s.titel}</b>
            <em>{s.schwereName} · {s.stand}</em>
          </div>
          <table>
            <thead>
              <tr>
                <th>Attribut</th>
                <th>verloren</th>
                <th>kommt zurück</th>
                <th>bleibt</th>
                <th>fehlt heute</th>
              </tr>
            </thead>
            <tbody>
              {s.attribute.map((a) => (
                <tr key={a.attribut}>
                  <td>{a.name}</td>
                  <td className="is-minus">−{punkteZahl(a.verloren)}</td>
                  <td className="is-plus">+{punkteZahl(a.kommtZurueck)}</td>
                  <td className="is-minus">−{punkteZahl(a.bleibt)}</td>
                  <td>{a.heute > 0 ? `−${punkteZahl(a.heute)}` : "0"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.potenzial ? <p className="vschaden__potenzial">{s.potenzial}</p> : null}
        </div>
      ))}
    </div>
  );
}
