"use client";

/**
 * Band „Die Rechnung“ (Entwurf §5): warum der Spieler wächst. Eigener Baustein, damit es sich mit einer Zeile in `TabEntwicklung.tsx`
 * wieder entfernen lässt (Chris, 22.12.). Zahlen in Punkten im Attribut-Schnitt (12 Attributpunkte = 1 Punkt).
 */
import type { ReactNode } from "react";

import { LERNTEMPO_WORT, alterGrund, potenzialGrund } from "@/lib/training/wachstums-rechnung";
import { WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { Tipp, de, vz, type TippZeile } from "./bausteine";
import type { EntwicklungsModell } from "./entwicklung-modell";

function Block({ name, wert, wie, art, titel, zeilen, text }: { name: string; wert: ReactNode; wie: ReactNode; art?: string; titel: string; zeilen?: TippZeile[]; text?: string }) {
  return (
    <Tipp titel={titel} zeilen={zeilen} text={text} className={`ew-fb ${art ?? ""}`}>
      <span className="ew-gk">{name}</span>
      <span className="ew-fb__w">{wert}</span>
      <span className="ew-fb__wie">{wie}</span>
    </Tipp>
  );
}

const faktorText = (f: number) => `× ${de(f, 2)}`;

export function RechnungBand({ modell, name }: { modell: EntwicklungsModell; name: string }) {
  const r = modell.rechnung;
  const alt = modell.alt;
  if (!modell.eigen) {
    return (
      <div className="ew-rech" data-testid="entwicklung-rechnung">
        <h2>
          Die Rechnung<small>nur bei eigenen Spielern</small>
        </h2>
        <div className="ew-hinweis">
          <span className="ew-gk">Fremder Spieler</span>
          <b>Training, Lerntempo und Potenzial eines fremden Spielers kennt nur sein Klub.</b>
        </div>
      </div>
    );
  }
  if (!r && !alt) {
    return (
      <div className="ew-rech" data-testid="entwicklung-rechnung">
        <h2>Die Rechnung</h2>
        <div className="ew-hinweis">
          <b>Für {name} gibt es gerade kein Trainingsziel, darum keine Prognose.</b>
        </div>
      </div>
    );
  }
  const von = modell.staerkeStart;
  const ende = modell.staerkeEnde;
  const ergebnis = von != null && ende != null ? ende - von : null;
  const bisher = von != null && modell.staerkeJetzt != null ? modell.staerkeJetzt - von : null;
  const erg = (
    <Tipp
      titel="Ergebnis der Saison"
      zeilen={[
        ["Attribut-Schnitt zum Saisonstart", de(von)],
        ["heute", de(modell.staerkeJetzt)],
        ["Prognose Saisonende", de(ende)],
      ]}
      text="Der Attribut-Schnitt ist das Mittel der zwölf Attribute, dieselbe Skala wie auf der Trainingsseite."
      className={`ew-fb is-erg${ergebnis != null && ergebnis < -0.05 ? " is-minus-erg" : ""}`}
    >
      <span className="ew-gk">Attribut-Schnitt diese Saison</span>
      <span className="ew-fb__w">
        {vz(ergebnis)} <small>bisher {vz(bisher)}</small>
      </span>
      <span className="ew-fb__wie">
        von {de(von)} auf {de(ende)} zum Saisonende
      </span>
    </Tipp>
  );

  if (r) {
    const beiAlter = WACHSTUMS_FORMEL.alter.regel.map(([a, f]): TippZeile => [`bis ${a} Jahre`, faktorText(f)]);
    return (
      <div className="ew-rech" data-testid="entwicklung-rechnung">
        <h2>
          Die Rechnung<small>so entsteht die Veränderung</small>
        </h2>
        <div className="ew-formel">
          <span className="ew-kl">(</span>
          <Block name="Training" art="is-t" wert={de(r.training / 12, 2)} wie={modell.trainingGrund} titel="Training" text="Was das Training in dieser Saison bringt, vor Alter, Lerntempo und Potenzial." />
          <span className="ew-op">+</span>
          <Block
            name="Leistung"
            art="is-l"
            wert={de(r.leistung / 12, 2)}
            wie={`${r.einsaetze} ${r.einsaetze === 1 ? "Einsatz" : "Einsätze"} bisher${r.rang ? ` · Rang ${r.rang.rang} von ${r.rang.von}` : ""}`}
            titel="Leistung"
            text="Kommt aus den Einsätzen. Wer in seiner Marktwert-Klasse vorne steht, bekommt mehr."
          />
          <span className="ew-op">+</span>
          <Block name="Grundentwicklung" art="is-g" wert={de(r.grund / 12, 2)} wie="wächst von allein mit" titel="Grundentwicklung" text="Die wächst jeder Spieler, auch ohne Einsatz." />
          <span className="ew-kl">)</span>
          <span className="ew-op">×</span>
          <Block name="Alter" art="is-f" wert={faktorText(r.alter)} wie={alterGrund(r.alterJahre, r.alter, r.verlaufWort)} titel="Alter (normaler Verlauf)" zeilen={beiAlter} text="Frühblüher und Spätzünder haben eine andere Kurve." />
          <span className="ew-op">×</span>
          <Block
            name="Lerntempo"
            art="is-f"
            wert={faktorText(r.lerntempo)}
            wie={LERNTEMPO_WORT[r.lerntempoTyp]}
            titel="Lerntempo"
            zeilen={(Object.keys(WACHSTUMS_FORMEL.lerntempo) as Array<keyof typeof LERNTEMPO_WORT>).map((k): TippZeile => [LERNTEMPO_WORT[k], faktorText(WACHSTUMS_FORMEL.lerntempo[k])])}
          />
          <span className="ew-op">×</span>
          <Block
            name="Potenzial"
            art="is-f"
            wert={faktorText(r.potenzial)}
            wie={potenzialGrund(r.staerke, r.potenzialWert, r.potenzialHeute)}
            titel="Potenzialbremse"
            text={`Ab ${WACHSTUMS_FORMEL.potenzialSpanne} Punkten Luft keine Bremse, je näher am Potenzial, desto weniger kommt an.`}
          />
          <span className="ew-op">=</span>
          {erg}
          {Math.abs(r.abbau) >= 0.05 || Math.abs(r.grenze) >= 0.05 || r.sonstiges ? (
            <Tipp
              titel="Was noch abgeht"
              zeilen={[
                ["Tempo- und Obergrenze", vz(r.grenze / 12, 2)],
                ["Abbau", vz(-r.abbau / 12, 2)],
                ...(r.sonstiges ? [["Sonstiges", vz(r.sonstiges / 12, 2)] as TippZeile] : []),
              ]}
              text="Darum ist das Ergebnis kleiner als die Rechnung davor."
              className="ew-ab"
            >
              <span className="ew-gk">und noch</span>
              <b className="is-minus">{vz((r.grenze - r.abbau + r.sonstiges) / 12, 2)}</b>
            </Tipp>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="ew-rech" data-testid="entwicklung-rechnung">
      <h2>
        Die Rechnung<small>alte Wachstumsregel</small>
      </h2>
      <div className="ew-formel">
        <Block name="Training" art="is-t" wert={de(alt!.training / 12, 2)} wie={modell.trainingGrund} titel="Training" text="Gebucht und Prognose. Alter und Potenzial sind in diesem Spielstand schon in der Menge enthalten." />
        <span className="ew-op">+</span>
        <Block name="Leistung" art="is-l" wert={de(alt!.leistung / 12, 2)} wie={`${modell.einsaetze} ${modell.einsaetze === 1 ? "Einsatz" : "Einsätze"} bisher`} titel="Leistung" text="Kommt aus den Einsätzen." />
        <span className="ew-op">−</span>
        <Block name="Abbau" art="is-g" wert={de(alt!.abbau / 12, 2)} wie="Alter und allgemeiner Abbau" titel="Abbau" />
        <span className="ew-op">=</span>
        {erg}
        <div className="ew-ab is-text">Die neue Rechnung mit Alter, Lerntempo und Potenzial gilt erst in neuen Spielen.</div>
      </div>
    </div>
  );
}
