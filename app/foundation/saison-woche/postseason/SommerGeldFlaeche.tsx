"use client";

/** SOMMERGELD, Postseason Woche 2 (Mockup 1-geld): links die Abrechnung, in der Mitte, was jetzt zum Einkaufen frei ist. */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { sommerGeldDaten } from "@/lib/foundation/saison-woche/sommer-geld-modell";

import "../sommer-geld.css";
import { c, vz } from "../sommer-format";

export default function SommerGeldFlaeche({
  daten,
  vorstandBild,
  zumMarkt,
  zumGebaeude,
  liegenLassen,
}: {
  daten: NonNullable<ReturnType<typeof sommerGeldDaten>>;
  vorstandBild: string;
  zumMarkt: () => void;
  zumGebaeude: () => void;
  liegenLassen: () => void;
}) {
  const geliefert = daten.uebrig > 0;
  return (
    <>
      <section className="dwo-t" data-testid="sommer-abrechnung">
        <header>
          <h2>Die Saison ist bezahlt</h2>
        </header>
        <ul className="dsg-zeilen">
          {daten.zeilen.map((zeile) => (
            <li key={zeile.id} className={zeile.betrag > 0.004 ? "is-plus" : undefined}>
              <span>{zeile.titel}</span>
              <b className="dsg-c">{Math.abs(zeile.betrag) < 0.05 ? "keine" : vz(zeile.betrag)}</b>
            </li>
          ))}
          <li className="is-summe">
            <span>Bleibt übrig</span>
            <b className="dsg-c">{c(daten.uebrig)}</b>
          </li>
        </ul>
        <p className="dsg-konto">
          Vorher lagen {c(daten.kasseVorher)} auf dem Konto. Jetzt sind es {c(daten.kasseNachher)}.
        </p>
      </section>

      <section className="dwo-t dsg-mitte" data-testid="sommer-geld">
        <div className="dsg-rechnung">
          <span>
            <small>Bleibt übrig</small>
            <b className="dsg-c">{c(daten.uebrig, false)}</b>
          </span>
          <i aria-hidden="true">×</i>
          <span>
            <small>Dein Vorstand gibt frei</small>
            <b className="dsg-c">{Math.round(daten.satz * 100)} %</b>
          </span>
          {daten.rest > 0.04 ? (
            <>
              <i aria-hidden="true">+</i>
              <span>
                <small>Noch nicht verbraucht</small>
                <b className="dsg-c">{c(daten.rest, false)}</b>
              </span>
            </>
          ) : null}
        </div>
        <h2>Zum Einkaufen</h2>
        <strong className="dsg-gross dsg-c" data-testid="sommer-frei">{c(daten.frei)}</strong>
        <p>{daten.ausgegeben > 0.04 ? `${c(daten.ausgegeben)} sind schon ausgegeben.` : "Ab sofort. Ohne Puffer, ohne Abzug."}</p>
        <div className="dsg-wort">
          <OptimizedMediaImage className="dsg-gesicht" src={vorstandBild} alt="Der Vorstand" fallbackLabel="V" loading="eager" />
          <p>
            „{geliefert ? "Ihr habt geliefert, also gebt es aus." : "Viel ist nicht geblieben. Was da ist, ist eures."} Wenn die neue Saison beginnt, setzen wir uns
            zusammen. Was bis dahin weg ist, ist weg. Das hole ich mir nicht zurück.“
          </p>
        </div>
        <div className="dsg-knoepfe">
          <button type="button" className="dwo-kn" onClick={zumMarkt}>
            Zum Markt
          </button>
          <button type="button" className="dwo-kn" onClick={zumGebaeude}>
            Lieber ein Gebäude
          </button>
          <button type="button" className="dwo-kn" onClick={liegenLassen}>
            Liegen lassen
          </button>
        </div>
      </section>
    </>
  );
}
