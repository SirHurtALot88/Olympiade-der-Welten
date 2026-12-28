"use client";

/** SOMMERGELD, Postseason Woche 2 (Mockup 1-geld): links die Abrechnung, in der Mitte, was jetzt zum Einkaufen frei ist. */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { sommerGeldDaten } from "@/lib/foundation/saison-woche/sommer-geld-modell";

import "../sommer-geld.css";
import { c, vz } from "../sommer-format";

/** Der Satz des Vorstands passt zur Lage: leere Kasse, Abstieg oder ein gutes Jahr. */
export function sommerGeldSpruch(daten: { uebrig: number; frei: number; kasseNachher: number; ausgegeben: number }, abgestiegen: boolean) {
  const vorweg = abgestiegen ? "Der Abstieg tut weh. " : "";
  if (daten.frei < 0.05 && daten.ausgegeben <= 0.04) {
    const kasse = daten.kasseNachher < -0.04 ? "Die Kasse ist im Minus." : "Die Kasse gibt nichts her.";
    return `${vorweg}${kasse} Zum Einkaufen ist nichts da. Erst muss Geld rein, zum Beispiel durch Verkäufe.`;
  }
  const lage = !abgestiegen && daten.uebrig > 0 && daten.kasseNachher > 0 ? "Ihr habt geliefert, also gebt es aus." : "Viel ist nicht geblieben. Was da ist, ist eures.";
  return `${vorweg}${lage} Wenn die neue Saison beginnt, setzen wir uns zusammen. Was bis dahin weg ist, ist weg. Das hole ich mir nicht zurück.`;
}

export default function SommerGeldFlaeche({
  daten,
  vorstandBild,
  zumMarkt,
  zumGebaeude,
  liegenLassen,
  abgestiegen = false,
}: {
  daten: NonNullable<ReturnType<typeof sommerGeldDaten>>;
  vorstandBild: string;
  zumMarkt: () => void;
  zumGebaeude: () => void;
  liegenLassen: () => void;
  abgestiegen?: boolean;
}) {
  const spruch = sommerGeldSpruch(daten, abgestiegen);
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
        <p>{daten.ausgegeben > 0.04 ? `${c(daten.ausgegeben)} sind schon ausgegeben.` : daten.frei < 0.05 ? "Gerade ist nichts frei." : "Ab sofort. Ohne Puffer, ohne Abzug."}</p>
        <div className="dsg-wort">
          <OptimizedMediaImage className="dsg-gesicht" src={vorstandBild} alt="Der Vorstand" fallbackLabel="V" loading="eager" />
          <p>„{spruch}“</p>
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
