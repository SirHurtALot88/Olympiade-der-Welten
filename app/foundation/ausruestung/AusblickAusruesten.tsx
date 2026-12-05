"use client";

/**
 * AUSRUESTUNG › AUSBLICK „AUSRUESTEN“ (Phase 2, 05.12.). Eine Skizze, kein Spielzustand: Ausruesten am Spieler und die Wirkung folgen nach
 * eigenem Mockup. Echt ist nur der Kader des aktiven Teams (Namen); Plaetze, Gegenstaende und Zahlen der Skizze sind Beispiele und so beschriftet.
 */
import { useState, type CSSProperties } from "react";

import "./ruhm-truhen.css";

const SLOTS: Array<{
  ort: string;
  name: string;
  aff: string;
  st: "standard" | "selten" | "episch";
}> = [
  { ort: "Kopf", name: "Eiserner Helm", aff: "+6 Willenskraft", st: "selten" },
  {
    ort: "Körper",
    name: "Plattenpanzer",
    aff: "+9 Gesundheit · −3 Ausdauer",
    st: "episch",
  },
  { ort: "Hände", name: "Lederhandschuhe", aff: "+4 Geschick", st: "standard" },
  { ort: "Füße", name: "Läuferschuhe", aff: "+5 Tempo", st: "selten" },
  { ort: "Umhang", name: "Windumhang", aff: "+3 Ausdauer", st: "standard" },
  { ort: "Hals", name: "Amulett des Mutes", aff: "+7 Mut", st: "episch" },
];

export default function AusblickAusruesten({
  kader,
  teamName,
}: {
  kader: string[];
  teamName: string;
}) {
  const [spieler, setSpieler] = useState(0);
  const [an, setAn] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const name = kader[spieler] ?? "Spieler";
  const belegt = an.filter(Boolean).length;
  return (
    <div className="rr-work phase2" data-testid="ausblick-ausruesten">
      <section className="pan">
        <div className="pk">
          <h2>Kader</h2>
          <span className="hin">{teamName}</span>
        </div>
        <div className="tl">
          {kader.slice(0, 8).map((n, i) => (
            <button
              key={n + i}
              type="button"
              className={`sz${i === spieler ? " gew" : ""}`}
              onClick={() => setSpieler(i)}
              style={{ gridTemplateColumns: "minmax(0,1fr)" }}
            >
              <span>
                <b>{n}</b>
                <small>
                  {i === spieler
                    ? `${belegt} von 6 Plätzen belegt`
                    : "nichts angelegt"}
                </small>
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="pan">
        <div className="banner">
          <span className="marke aus">Ausblick</span>
          <span>
            <b>Phase 2 folgt direkt nach dem Ruhm-Umbau.</b> Diese Ansicht ist
            eine Skizze: Plätze, Namen und Zahlen sind Beispiele, gebaut wird
            sie erst nach eigenem Mockup.
          </span>
        </div>
        <div
          className="puppe"
          style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}
        >
          {[SLOTS.slice(0, 3), SLOTS.slice(3)].map((seite, k) => (
            <div key={k} className="seite">
              {seite.map((s, j) => {
                const i = k * 3 + j;
                return (
                  <button
                    key={s.ort}
                    type="button"
                    className={`slot${an[i] ? " an" : ""}`}
                    style={{ "--sf": `var(--s-${s.st})` } as CSSProperties}
                    onClick={() =>
                      setAn((a) => a.map((x, m) => (m === i ? !x : x)))
                    }
                  >
                    <span className="ort">
                      {s.ort} · {an[i] ? "angelegt" : "frei, anklicken"}
                    </span>
                    <span className="was">
                      <b>{s.name}</b>
                    </span>
                    <span className="aff">{s.aff}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="kf">
          <span>
            Platz anklicken: Beispiel-Gegenstand anlegen oder ablegen · {name}
          </span>
        </div>
      </section>
      <section className="pan">
        <div className="pk">
          <h2>So soll es wirken</h2>
          <span className="hin">obendrauf, wie Form und Formkarte</span>
        </div>
        <div className="kb" style={{ padding: 0 }}>
          <div className="kette">
            <div className="glied fest">
              <span>
                Eignung des Spielers
                <small>
                  aus der Matrix, bleibt gesperrt. Dagegen wird die Rangtreue
                  gemessen (mindestens 0,75).
                </small>
              </span>
              <strong>Basis</strong>
            </div>
            <div className="plusz">+</div>
            <div className="glied">
              <span>
                Form, Moral, Formkarte<small>gibt es schon</small>
              </span>
              <strong>On-top</strong>
            </div>
            <div className="plusz">+</div>
            <div className="glied neu">
              <span>
                Ausrüstung<small>noch ohne Wirkung</small>
              </span>
              <strong>On-top · neu</strong>
            </div>
            <div className="plusz">=</div>
            <div className="glied fest">
              <span>
                Leistung im Spiel
                <small>
                  Ein schwächerer Spieler mit guter Ausrüstung darf einen
                  stärkeren schlagen.
                </small>
              </span>
              <strong>gezeigt = gebucht</strong>
            </div>
          </div>
          <div className="offen">
            <h4>Entscheidet erst das Mockup zu Phase 2</h4>
            <ul>
              <li>Wie viele Plätze je Spieler</li>
              <li>Obergrenze für den Gesamtbonus</li>
              <li>Ob Gegenstände zwischen Spielern wandern dürfen</li>
              <li>Was die KI-Teams anlegen</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
