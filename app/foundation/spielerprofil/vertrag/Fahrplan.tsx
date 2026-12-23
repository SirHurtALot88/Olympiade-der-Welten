"use client";

import { Fragment } from "react";

import type { BahnArt, Fahrplan as FahrplanDaten } from "@/lib/foundation/spielerprofil-vertrag-modell";
import { Tipp } from "./Tipp";

const istTag = (k: string) => /^\d+$/.test(k);
const breite = (k: string) => (istTag(k) ? 1 : k === "wf" ? 1.7 : k.startsWith("sw") ? 2 : k === "nach" ? 3 : 3.4);
const ARTKLASSE: Record<BahnArt, string> = {
  geht: "is-geht",
  gezahlt: "is-gezahlt",
  offen: "is-offen",
  fenster: "is-fenster",
  vor: "is-vor",
  andere: "is-andere",
  zu: "is-zu",
  ende: "is-ende",
  kost: "is-kost",
  "kost-wert": "is-kost is-wert",
  "kost-fern": "is-kost is-fern",
};

export function Legende() {
  return (
    <div className="vtg-fpl" aria-label="Farben im Fahrplan">
      <span><i className="is-geht" />geht</span>
      <span><i className="is-fenster" />Transferfenster</span>
      <span><i className="is-vor" />vorher einigen</span>
      <span><i className="is-andere" />andere Klubs</span>
      <span><i className="is-zu" />geht nicht</span>
    </div>
  );
}

/** Eine Zeile je Weg, eine Spalte je Spieltag; Fenster und spaetere Saisons breiter. */
export function Fahrplan({ daten }: { daten: FahrplanDaten }) {
  const { spalten, bahnen, heute, spieltage } = daten;
  const spalte = (k: string) => spalten.indexOf(k) + 2;
  const vorbei = (k: string) => istTag(k) && heute != null && Number(k) < Number(heute);
  return (
    <div
      className="vtg-fp"
      data-testid="spielerprofil-fahrplan"
      style={{ gridTemplateColumns: `11.5em ${spalten.map((k) => `minmax(0,${breite(k)}fr)`).join(" ")}` }}
    >
      {spalten.map((k) => (
        <span
          key={`kp-${k}`}
          className={`vtg-fp__kp${vorbei(k) || (heute == null && istTag(k)) ? " is-vorbei" : ""}${k === "wf" || k.startsWith("sw") || k === "nach" ? " is-breit" : ""}${k.startsWith("S") ? " is-sais" : ""}`}
          style={{ gridColumn: spalte(k), gridRow: 1 }}
        >
          {k === "wf" ? <>Winter-<br />fenster</> : k.startsWith("sw") ? <>Saison-<br />wechsel</> : k === "nach" ? "danach" : k.startsWith("S") ? `Saison ${k.slice(1)}` : k}
        </span>
      ))}
      {bahnen.map((bahn, r) => (
        <Fragment key={bahn.name}>
          <Tipp<HTMLSpanElement> daten={bahn.tip}>
            {(p) => (
              <span {...p} className="vtg-fp__lb" style={{ gridRow: r + 2 }}>
                {bahn.name}
              </span>
            )}
          </Tipp>
          {spalten.map((k) => (
            <i key={`z-${k}`} className={`vtg-fp__zl${k === "wf" || k.startsWith("sw") ? " is-fen" : ""}`} style={{ gridColumn: spalte(k), gridRow: r + 2 }} />
          ))}
          {bahn.segmente.map((seg, i) => (
            <Tipp<HTMLSpanElement> key={`${seg.von}-${i}`} daten={seg.tip}>
              {(p) => (
                <span {...p} className={`vtg-fp__sg ${ARTKLASSE[seg.art]}`} style={{ gridColumn: `${spalte(seg.von)} / ${spalte(seg.bis) + 1}`, gridRow: r + 2 }} data-bahn={bahn.name}>
                  <span>{seg.text}</span>
                </span>
              )}
            </Tipp>
          ))}
        </Fragment>
      ))}
      {heute != null && Number(heute) <= spieltage ? (
        <span className="vtg-fp__heute" style={{ gridColumn: spalte(heute), gridRow: `1 / span ${bahnen.length + 1}` }}>
          <em>heute</em>
        </span>
      ) : null}
    </div>
  );
}
